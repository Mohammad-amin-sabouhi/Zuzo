'use strict';
const { streamChat, ProviderError } = require('./providers');
const { createExecutor } = require('./tools');
const { proxyFetch } = require('./http');
const { createManager: createMcpManager } = require('./mcp');

const MODE_TEXT = {
  Auto: 'Automatic mode: balanced and precise. Answer simple questions directly and use tools for file, command, web or project work.',
  Fast: 'Fast mode: keep replies short and direct. Avoid unnecessary tool calls.',
  Expert: 'Expert mode: analyze deeply step by step, check edge cases and errors, and give a complete solution.',
  Build: 'Build mode: be autonomous and persistent. Inspect files, apply changes with tools, run checks and verify the result until the task is complete.',
};

function buildSystemPrompt({ mode, workspace, agentSettings = {}, memories = {}, skills = [], provider, systemPrompt, project, platform }) {
  const parts = [];
  parts.push(`You are Zuzo, an AI agent running on a Zuzo server${platform ? ` (${platform})` : ''}. Current date/time: ${new Date().toISOString()}.`);
  parts.push('Principles: be honest, accurate, concise and practical. Never claim you did something you did not do. Always reply in the user\'s language (if they write Persian, reply in Persian).');
  parts.push(MODE_TEXT[mode] || MODE_TEXT.Auto);
  if (project && (project.name || project.desc || project.instructions)) {
    const lines = [];
    if (project.name) lines.push(`Project name: ${project.name}`);
    if (project.desc) lines.push(`Project description: ${project.desc}`);
    if (project.instructions) lines.push(`Project instructions (must follow):\n${String(project.instructions).slice(0, 4000)}`);
    if (project.workspace) lines.push(`Project workspace: ${project.workspace}`);
    parts.push('Active project context:\n' + lines.join('\n'));
  }
  const ws = workspace || '';
  if (ws) {
    parts.push(`Active workspace: ${ws}\nAll tool paths are relative to this folder and restricted to it.`);
    parts.push('Tool guide:\n- Use list_files to inspect and read_file to read.\n- Read a file before edit_file and copy old_text exactly.\n- Use write_file / edit_file to create or change files.\n- run_command runs shell commands; commands may require user approval. If denied, do not insist; explain or suggest an alternative.\n- Use remember for durable facts about the user or project.\n- Use web_search / fetch_url for public web information.\n- If tools are not needed, answer directly.');
  }
  if (agentSettings.webEnabled === false) parts.push('Internet access (fetch_url, web_search) is disabled in settings.');
  if (agentSettings.memoryEnabled === false) parts.push('The remember tool is disabled in settings.');
  if (agentSettings.fileToolsEnabled === false) parts.push('File tools are disabled in settings; answer with text only.');
  if (agentSettings.terminalEnabled === false) parts.push('Terminal access (run_command) is disabled; do not run shell commands.');
  else parts.push('Terminal access is enabled: use run_command when the user asks to run, test, install or inspect something.');
  if (agentSettings.language && agentSettings.language !== 'auto') parts.push('Default reply language: ' + (agentSettings.language === 'fa' ? 'Persian' : 'English') + '.');
  if (agentSettings.persona) parts.push('User-requested tone/persona: ' + agentSettings.persona);
  if (agentSettings.systemPrompt) parts.push('Additional user instructions:\n' + agentSettings.systemPrompt);
  if (provider && provider.systemPrompt) parts.push('Provider-specific instructions:\n' + provider.systemPrompt);
  if (systemPrompt) parts.push(String(systemPrompt));
  if (memories && memories['SOUL.md']) parts.push('Stored persona:\n' + String(memories['SOUL.md']).slice(0, 2000));
  if (memories && memories['USER.md']) parts.push('User profile:\n' + String(memories['USER.md']).slice(0, 3000));
  if (memories && memories['MEMORY.md']) parts.push('Long-term memory:\n' + String(memories['MEMORY.md']).slice(0, 5000));
  const activeSkills = (skills || []).filter(s => s.enabled !== false && s.name);
  if (activeSkills.length) {
    parts.push('Active skills (special instructions you must follow):\n' + activeSkills.map(s => `### ${s.name}\n${String(s.instruction || s.description || '').slice(0, 1500)}`).join('\n\n'));
  }
  return parts.join('\n\n');
}

function parseArgs(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}

function cleanMessages(messages) {
  return (messages || [])
    .filter(m => (m.role === 'user' || m.role === 'assistant') && m.content != null)
    .map(m => ({ role: m.role, content: m.content }));
}

function trimMessages(messages, maxChars) {
  const limit = Math.max(8000, Number(maxChars) || 90000);
  let total = messages.reduce((n, m) => n + String(m.content || '').length, 0);
  if (total <= limit) return messages;
  const out = messages.slice();
  while (out.length > 2 && total > limit) {
    const removed = out.shift();
    total -= String(removed.content || '').length;
  }
  return out;
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function isRetryable(e) {
  if (!e) return false;
  if (e.name === 'AbortError') return false;
  if (e instanceof ProviderError) return e.status === 0 || e.status === 408 || e.status === 409 || e.status === 429 || e.status >= 500;
  return /ECONNRESET|ETIMEDOUT|fetch failed|network/i.test(String(e.message || ''));
}

async function runAgent(opts) {
  const { provider, messages, workspace, config = {}, send, requestApproval, memory, signal } = opts;
  const safeSend = (ev) => { try { if (typeof send === 'function') send(ev); } catch {} };
  const agentSettings = config.agentSettings || {};
  const mode = config.mode || agentSettings.mode || 'Auto';
  const maxSteps = Math.max(1, Math.min(30, Number(agentSettings.maxSteps) || 12));
  const mcpServers = Array.isArray(config.mcpServers) ? config.mcpServers : [];
  const mcp = opts.mcp || (mcpServers.length ? createMcpManager(mcpServers, { fetch: proxyFetch }) : null);
  let mcpSchemas = [];
  if (mcp) { try { mcpSchemas = await mcp.schemas(); } catch {} }
  const executor = createExecutor({ workspace, memory, requestApproval, emit: safeSend, settings: agentSettings, signal, mcp, mcpSchemas });
  const schemas = executor.schemas();
  const sys = buildSystemPrompt({
    mode, workspace, agentSettings, memories: config.memories, skills: config.skills,
    provider, systemPrompt: config.systemPrompt, project: config.project, platform: config.platform,
  });
  const history = trimMessages(cleanMessages(messages), agentSettings.maxContextChars);
  const convo = [{ role: 'system', content: sys }, ...history];
  let collected = '';
  let reasoningAll = '';
  let steps = 0;
  let totalUsage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
  const lastUser = [...(messages || [])].reverse().find(m => m && m.role === 'user');
  const lastText = lastUser ? (typeof lastUser.content === 'string' ? lastUser.content : JSON.stringify(lastUser.content || '')) : '';
  const needsTools = /(فایل|پوشه|کد|برنامه|پروژه|دستور|ترمینال|شل|اجرا|بساز|درست|تغییر|ویرایش|حذف|اضافه|نصب|باز کن|بخوان|بنویس|جستجو|جست‌وجو|وب|سایت|لینک|دانلود|ذخیره|file|folder|code|command|terminal|shell|run|build|create|edit|write|read|search|web|http|url|install|project|fix|bug|test|deploy|git)/i.test(lastText);
  const fastChatCfg = agentSettings.fastChat !== undefined ? agentSettings.fastChat : config.fastChat;
  const fastChat = fastChatCfg !== false && lastText.length < 140 && !needsTools;
  let toolsAllowed = schemas.length > 0 && !fastChat;
  let tools = toolsAllowed ? schemas : undefined;
  let activeProvider = provider;
  let usedFallback = false;
  const fallbackProvider = opts.fallbackProvider || null;
  const retryAttempts = Math.max(0, Math.min(5, Number(agentSettings.retryAttempts) || 0));

  const callModel = async () => {
    let emitted = false;
    const onEvent = (ev) => {
      if (ev.type === 'token') { emitted = true; collected += ev.text; safeSend({ type: 'delta', text: ev.text }); }
      else if (ev.type === 'reason') { emitted = true; reasoningAll += ev.text; safeSend({ type: 'reason', text: ev.text }); }
      else if (ev.type === 'usage') {
        totalUsage.prompt_tokens += ev.usage.prompt_tokens || 0;
        totalUsage.completion_tokens += ev.usage.completion_tokens || 0;
        totalUsage.total_tokens += ev.usage.total_tokens || 0;
        safeSend({ type: 'usage', usage: totalUsage });
      }
    };
    const attempt = async (prov, withTools) => {
      try {
        return await streamChat(prov, { messages: convo, tools: withTools ? tools : undefined, signal, onEvent });
      } catch (e) {
        if (e instanceof ProviderError && e.status === 400 && withTools && tools && tools.length && /tool|function|tool_choice/i.test(e.body || e.message)) {
          toolsAllowed = false; tools = undefined;
          safeSend({ type: 'notice', text: 'This model does not support tools; continuing without tools.' });
          return await streamChat(prov, { messages: convo, tools: undefined, signal, onEvent });
        }
        throw e;
      }
    };
    let lastErr = null;
    for (let attemptNo = 0; attemptNo <= retryAttempts; attemptNo++) {
      if (signal && signal.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
      try {
        return await attempt(activeProvider, toolsAllowed);
      } catch (e) {
        lastErr = e;
        if (e && e.name === 'AbortError') throw e;
        if (emitted || !isRetryable(e) || attemptNo >= retryAttempts) break;
        const wait = Math.min(6000, 700 * Math.pow(2, attemptNo));
        safeSend({ type: 'notice', text: `Provider error; retrying in ${(wait / 1000).toFixed(1)}s…` });
        await sleep(wait);
      }
    }
    if (!emitted && fallbackProvider && !usedFallback && activeProvider && fallbackProvider.id !== activeProvider.id) {
      usedFallback = true;
      safeSend({ type: 'notice', text: `Switching to fallback provider: ${fallbackProvider.name || fallbackProvider.id}` });
      activeProvider = fallbackProvider;
      try { return await attempt(activeProvider, toolsAllowed); }
      catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('Provider request failed.');
  };

  try {
  safeSend({ type: 'status', text: 'Thinking…' });

  while (steps < maxSteps) {
    if (signal && signal.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
    const r = await callModel();
    const assistantContent = r.content || '';
    if (!r.toolCalls || r.toolCalls.length === 0) {
      return { text: collected.trim(), reasoning: reasoningAll.trim(), steps, usage: totalUsage, stopped: false, provider: activeProvider && activeProvider.id, model: activeProvider && activeProvider.model };
    }
    steps++;
    convo.push({ role: 'assistant', content: assistantContent || null, tool_calls: r.toolCalls });
    safeSend({ type: 'status', text: `Running ${r.toolCalls.length} tool${r.toolCalls.length > 1 ? 's' : ''}…` });
    for (const tc of r.toolCalls) {
      if (signal && signal.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
      const name = tc.function.name;
      const args = parseArgs(tc.function.arguments);
      const id = tc.id || ('call_' + steps + '_' + Math.random().toString(36).slice(2, 6));
      const t0 = Date.now();
      safeSend({ type: 'tool_start', id, name, args });
      let out = '', ok = true;
      try {
        out = await executor(name, args);
      } catch (e) {
        ok = false;
        out = 'Error: ' + (e.message || String(e));
      }
      if (signal && signal.aborted) {
        safeSend({ type: 'tool_end', id, name, ok: false, result: 'Stopped', ms: Date.now() - t0 });
        throw Object.assign(new Error('stopped'), { name: 'AbortError' });
      }
      safeSend({ type: 'tool_end', id, name, ok, result: String(out).slice(0, 4000), ms: Date.now() - t0 });
      convo.push({ role: 'tool', tool_call_id: id, content: String(out) });
    }
    if (steps >= maxSteps) break;
    safeSend({ type: 'status', text: 'Continuing…' });
  }
  return {
    text: (collected.trim() + `\n\n[Reached the ${maxSteps}-step limit. Say "continue" if more work is needed.]`).trim(),
    reasoning: reasoningAll.trim(), steps, usage: totalUsage, stopped: false,
    provider: activeProvider && activeProvider.id, model: activeProvider && activeProvider.model,
  };
  } finally {
    if (mcp) { try { await mcp.close(); } catch {} }
  }
}

module.exports = { runAgent, buildSystemPrompt, trimMessages };
