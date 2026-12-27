'use strict';
const { streamChat, ProviderError } = require('./providers');
const { createExecutor } = require('./tools');
const { createManager: createMcpManager } = require('./mcp');

const MODE_TEXT = {
  Auto: 'حالت خودکار: متعادل و دقیق. کارهای ساده را مستقیم پاسخ بده و برای کارهای فایل/دستور از ابزارها استفاده کن.',
  Fast: 'حالت سریع: پاسخ‌ها کوتاه و مستقیم باشند. تا جای ممکن از ابزارها کم استفاده کن.',
  Expert: 'حالت متخصص: عمیق و گام‌به‌گام تحلیل کن، لبه‌ها و خطاها را بررسی کن و راه‌حل کامل بده.',
  Build: 'حالت ساخت: خودکار و پیگیر باش. برای هر درخواست ساخت یا تغییر، فایل‌ها را بررسی کن، تغییرات را با ابزارها اعمال کن و نتیجه را بررسی کن تا کار کامل شود.',
};

function buildSystemPrompt({ mode, workspace, agentSettings = {}, memories = {}, skills = [], provider, systemPrompt, project }) {
  const parts = [];
  parts.push(`تو «Zuzo» هستی؛ یک ایجنت هوش مصنوعی دسکتاپ روی ویندوز. تاریخ امروز: ${new Date().toLocaleDateString('fa-IR')}.`);
  parts.push('اصول: صادق، دقیق، مختصر و عملی باش. چیزی را که انجام نداده‌ای ادعا نکن. همیشه به زبان خود کاربر پاسخ بده (اگر فارسی نوشت، فارسی).');
  parts.push(MODE_TEXT[mode] || MODE_TEXT.Auto);
  if (project && (project.name || project.desc || project.instructions)) {
    const lines = [];
    if (project.name) lines.push(`نام پروژه: ${project.name}`);
    if (project.desc) lines.push(`توضیحات پروژه: ${project.desc}`);
    if (project.instructions) lines.push(`دستورالعمل پروژه (باید رعایت شود):\n${String(project.instructions).slice(0, 4000)}`);
    if (project.workspace) lines.push(`پوشه پروژه: ${project.workspace}`);
    parts.push('زمینه پروژه فعال:\n' + lines.join('\n'));
  }
  const ws = workspace || '';
  if (ws) {
    parts.push(`ورک‌اسپیس فعال: ${ws}\nهمه مسیرهای ابزارها نسبی و محدود به همین پوشه هستند.`);
    parts.push('راهنمای ابزارها:\n- برای دیدن فایل‌ها اول list_files و برای مطالعه read_file.\n- قبل از edit_file متن دقیق فایل را خوانده باش و old_text را دقیق کپی کن.\n- برای ساخت یا تغییر از write_file / edit_file استفاده کن.\n- run_command در ویندوز اجرا می‌شود: PowerShell پیش‌فرض است و دستورهای دارای && یا || در cmd.exe اجرا می‌شوند. هر دستور نیاز به تأیید کاربر دارد؛ اگر رد شد، اصرار نکن و راه جایگزین بده.\n- برای دانستن اطلاعات پایدار کاربر یا پروژه از remember استفاده کن.\n- اگر ابزارها برای پاسخ لازم نیستند، مستقیم جواب بده.');
  }
  if (agentSettings.webEnabled === false) parts.push('دسترسی اینترنت (fetch_url) در تنظیمات خاموش است.');
  if (agentSettings.memoryEnabled === false) parts.push('ابزار ثبت حافظه (remember) در تنظیمات خاموش است.');
  if (agentSettings.fileToolsEnabled === false) parts.push('ابزارهای فایل و دستور در تنظیمات خاموش هستند؛ فقط پاسخ متنی بده.');
  if (agentSettings.terminalEnabled === false) parts.push('دسترسی ترمینال (run_command) خاموش است؛ دستور شل اجرا نکن.');
  else parts.push('دسترسی ترمینال فعال است: هر وقت کاربر اجرای دستور، تست، نصب یا بررسی سیستم خواست از run_command استفاده کن.');
  parts.push('قانون ابزارها: هر وقت کاربر از تو خواست دستوری اجرا کنی، ترمینال باز کنی، تست بگیری، فایلی بسازی یا تغییر بدهی، یا سیستمی را بررسی کنی، حتماً ابزار مربوطه (مثل run_command) را صدا بزن و خروجی واقعی را گزارش کن. هرگز بدون اجرای ابزار ادعا نکن کاری انجام شده است. اگر کاربر گفت «ترمینال» یا «دستور»، از run_command استفاده کن.');
  if (agentSettings.language && agentSettings.language !== 'auto') parts.push('زبان پاسخ پیش‌فرض: ' + (agentSettings.language === 'fa' ? 'فارسی' : 'English') + '.');
  if (agentSettings.persona) parts.push('لحن و شخصیت دلخواه کاربر: ' + agentSettings.persona);
  if (agentSettings.systemPrompt) parts.push('دستور اضافه کاربر:\n' + agentSettings.systemPrompt);
  if (provider && provider.systemPrompt) parts.push('دستور اختصاصی سرویس‌دهنده:\n' + provider.systemPrompt);
  if (systemPrompt) parts.push(String(systemPrompt));
  if (memories && memories['SOUL.md']) parts.push('شخصیت ذخیره‌شده:\n' + String(memories['SOUL.md']).slice(0, 2000));
  if (memories && memories['USER.md']) parts.push('پروفایل کاربر:\n' + String(memories['USER.md']).slice(0, 3000));
  if (memories && memories['MEMORY.md']) parts.push('حافظه بلندمدت:\n' + String(memories['MEMORY.md']).slice(0, 5000));
  const activeSkills = (skills || []).filter(s => s.enabled !== false && s.name);
  if (activeSkills.length) {
    parts.push('اسکیل‌های فعال (دستورالعمل‌های تخصصی که باید رعایت کنی):\n' + activeSkills.map(s => `### ${s.name}\n${String(s.instruction || s.description || '').slice(0, 1500)}`).join('\n\n'));
  }
  return parts.join('\n\n');
}

function parseArgs(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(raw); } catch { return {}; }
}
function cleanMessages(messages) {
  return (messages || []).filter(m => (m.role === 'user' || m.role === 'assistant') && m.content != null)
    .map(m => ({ role: m.role, content: m.content }));
}

async function runAgent(opts) {
  const { provider, messages, workspace, config = {}, send, requestApproval, memory, signal } = opts;
  const agentSettings = config.agentSettings || {};
  const mode = config.mode || 'Auto';
  const maxSteps = Math.max(1, Math.min(30, Number(agentSettings.maxSteps) || 12));
  const mcpServers = Array.isArray(config.mcpServers) ? config.mcpServers : [];
  const mcp = mcpServers.length ? createMcpManager(mcpServers) : null;
  let mcpSchemas = [];
  if (mcp) { try { mcpSchemas = await mcp.schemas(); } catch {} }
  const executor = createExecutor({ workspace, memory, requestApproval, emit: send, settings: agentSettings, signal, mcp, mcpSchemas });
  const schemas = executor.schemas();
  const sys = buildSystemPrompt({
    mode, workspace, agentSettings, memories: config.memories, skills: config.skills,
    provider, systemPrompt: config.systemPrompt, project: config.project,
  });
  const convo = [{ role: 'system', content: sys }, ...cleanMessages(messages)];
  let collected = '';
  let reasoningAll = '';
  let steps = 0;
  let totalUsage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
  const lastUser = [...(messages || [])].reverse().find(m => m && m.role === 'user');
  const lastText = lastUser ? (typeof lastUser.content === 'string' ? lastUser.content : JSON.stringify(lastUser.content || '')) : '';
  const GREETING_RE = /^(سلام|درود|سلام علیکم|صبح بخیر|شب بخیر|وقت بخیر|چطوری|خوبی|حالت چطوره|ممنون|مرسی|تشکر|خداحافظ|بای|آره|نه|باشه|hi|hello|hey|yo|good morning|good evening|good night|how are you|thanks|thank you|bye|ok|okay|yes|no)[\s!.,،؟?…]*$/i;
  const fastChatCfg = agentSettings.fastChat !== undefined ? agentSettings.fastChat : config.fastChat;
  const fastChat = fastChatCfg !== false && GREETING_RE.test(String(lastText || '').trim());
  let toolsAllowed = schemas.length > 0 && !fastChat;
  let tools = toolsAllowed ? schemas : undefined;

  const callModel = async () => {
    const onEvent = (ev) => {
      if (ev.type === 'token') { collected += ev.text; send({ type: 'delta', text: ev.text }); }
      else if (ev.type === 'reason') { reasoningAll += ev.text; send({ type: 'reason', text: ev.text }); }
      else if (ev.type === 'usage') {
        totalUsage.prompt_tokens += ev.usage.prompt_tokens || 0;
        totalUsage.completion_tokens += ev.usage.completion_tokens || 0;
        totalUsage.total_tokens += ev.usage.total_tokens || 0;
        send({ type: 'usage', usage: totalUsage });
      }
    };
    try {
      return await streamChat(provider, { messages: convo, tools, signal, onEvent });
    } catch (e) {
      if (e instanceof ProviderError && e.status === 400 && tools && tools.length && /tool|function|tool_choice/i.test(e.body || e.message)) {
        // Provider does not support tools: retry once without tools for this and later steps.
        toolsAllowed = false; tools = undefined;
        send({ type: 'notice', text: 'این مدل از ابزارها پشتیبانی نمی‌کند؛ پاسخ بدون ابزار ادامه می‌یابد.' });
        return await streamChat(provider, { messages: convo, tools: undefined, signal, onEvent });
      }
      throw e;
    }
  };

  try {
  send({ type: 'status', text: 'در حال فکر کردن…' });

  while (steps < maxSteps) {
    const r = await callModel();
    const assistantContent = r.content || '';
    if (!r.toolCalls || r.toolCalls.length === 0) {
      return { text: collected.trim(), reasoning: reasoningAll.trim(), steps, usage: totalUsage, stopped: false };
    }
    steps++;
    convo.push({ role: 'assistant', content: assistantContent || null, tool_calls: r.toolCalls });
    send({ type: 'status', text: `اجرای ${r.toolCalls.length} ابزار…` });
    for (const tc of r.toolCalls) {
      if (signal && signal.aborted) throw Object.assign(new Error('stopped'), { name: 'AbortError' });
      const name = tc.function.name;
      const args = parseArgs(tc.function.arguments);
      const id = tc.id || ('call_' + steps + '_' + Math.random().toString(36).slice(2, 6));
      const t0 = Date.now();
      send({ type: 'tool_start', id, name, args });
      let out = '', ok = true;
      try {
        out = await executor(name, args);
      } catch (e) {
        ok = false;
        out = 'خطا: ' + (e.message || String(e));
      }
      if (signal && signal.aborted) { send({ type: 'tool_end', id, name, ok: false, result: 'لغو شد', ms: Date.now() - t0 }); throw Object.assign(new Error('stopped'), { name: 'AbortError' }); }
      send({ type: 'tool_end', id, name, ok, result: String(out).slice(0, 4000), ms: Date.now() - t0 });
      convo.push({ role: 'tool', tool_call_id: id, content: String(out) });
    }
    if (steps >= maxSteps) break;
    send({ type: 'status', text: 'در حال ادامه کار…' });
  }
  return { text: (collected.trim() + `\n\n[به سقف ${maxSteps} مرحله رسید. اگر کار ادامه دارد بگو «ادامه بده».]`).trim(), reasoning: reasoningAll.trim(), steps, usage: totalUsage, stopped: false };
  } finally {
    if (mcp) { try { await mcp.close(); } catch {} }
  }
}

module.exports = { runAgent, buildSystemPrompt };
