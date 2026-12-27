'use strict';
const cfgmod = require('./config');
const sessions = require('./sessions');
const { runAgent } = require('./agent');
const log = require('./logger');

class CronScheduler {
  constructor(opts = {}) {
    this.getBot = opts.getBot || (() => null);
    this.timer = null;
    this.running = new Set();
    this.tickMs = Math.max(5000, Number(opts.tickMs) || 30000);
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => { this.tick().catch(e => log.error('Cron tick failed', e.message || String(e))); }, this.tickMs);
    if (this.timer.unref) this.timer.unref();
    this.tick().catch(() => {});
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  async tick() {
    const now = Date.now();
    const jobs = sessions.listCron();
    for (const job of jobs) {
      if (!job.enabled) continue;
      if (this.running.has(job.id)) continue;
      if (!job.nextRun || job.nextRun > now) continue;
      this.running.add(job.id);
      this.runJob(job).catch(e => log.error('Cron job failed: ' + job.id, e.message || String(e))).finally(() => this.running.delete(job.id));
    }
  }

  async runJob(job) {
    const cfg = cfgmod.loadConfig();
    const provider = cfgmod.resolveProvider(cfg.defaultProvider, cfg.defaultModel);
    const memories = sessions.readAllMemory();
    const skills = sessions.listSkills();
    const started = Date.now();
    let text = '';
    try {
      const result = await runAgent({
        provider,
        messages: [{ role: 'user', content: job.prompt }],
        workspace: cfg.workspace,
        config: {
          mode: cfg.agent.mode,
          memories,
          skills,
          mcpServers: cfg.mcpServers || [],
          platform: 'cron',
          agentSettings: { ...cfg.agent, autoApproveCommands: false },
        },
        send: () => {},
        requestApproval: null,
        memory: { append: (fact) => sessions.appendMemory(fact) },
      });
      text = result.text || '(empty result)';
    } catch (e) {
      text = 'Error: ' + (e.message || String(e));
    }
    const nextRun = Date.now() + Math.max(1, Number(job.intervalMinutes) || 60) * 60000;
    try {
      sessions.updateCron(job.id, { lastRun: started, nextRun, lastResult: text.slice(0, 4000) });
    } catch {}
    const bot = this.getBot();
    if (job.platform === 'telegram' && job.chatId && bot && bot.running) {
      try { await bot.sendMessage(job.chatId, `⏰ ${job.name}\n\n${text}`); } catch (e) { log.warn('Cron Telegram delivery failed', e.message || String(e)); }
    }
    log.info(`Cron job ran: ${job.id} (${job.name})`);
    return { ok: true, text, nextRun };
  }
}

module.exports = { CronScheduler };
