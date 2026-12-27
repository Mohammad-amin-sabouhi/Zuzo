#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const cfgmod = require('./config');
const logger = require('./logger');
const cli = require('./cli');
const { getHelpText } = require('./commands');

logger.init(cfgmod.LOGS_DIR);

function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) { out.flags[key] = next; i++; }
      else out.flags[key] = true;
    } else out._.push(a);
  }
  return out;
}

function printConfig() {
  const cfg = cfgmod.loadConfig();
  const redacted = {
    ...cfg,
    providers: cfg.providers.map(p => cfgmod.redactProvider(p)),
    telegram: { ...cfg.telegram, token: cfgmod.getTelegramToken() ? cfgmod.maskSecret(cfgmod.getTelegramToken()) : '' },
  };
  console.log(JSON.stringify(redacted, null, 2));
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = (args._[0] || '').toLowerCase();
  if (cmd === 'help' || cmd === '--help' || cmd === '-h' || args.flags.help) {
    console.log(getHelpText());
    return;
  }
  if (cmd === 'version' || cmd === '--version' || cmd === '-v' || args.flags.version) {
    console.log('Zuzo Server ' + cfgmod.VERSION);
    return;
  }
  if (cmd === 'menu' || (cmd === '' && args.flags.menu)) {
    await cli.mainMenu();
    return;
  }
  if (cmd === '') {
    await cli.agentChat({ withServer: !args.flags['no-web'], host: args.flags.host, port: args.flags.port ? Number(args.flags.port) : undefined });
    return;
  }
  if (cmd === 'serve' || cmd === 'start' || cmd === 'gateway') {
    await cli.serveCommand({ host: args.flags.host, port: args.flags.port ? Number(args.flags.port) : undefined, open: !!args.flags.open });
    return;
  }
  if (cmd === 'setup') {
    if (args.flags.auto) {
      const flag = (k) => (args.flags[k] && args.flags[k] !== true ? String(args.flags[k]) : '');
      await cli.setupAuto({ host: flag('host'), port: flag('port') });
    } else await cli.setupWizard();
    return;
  }
  if (cmd === 'network' || cmd === 'net') {
    const flag = (k) => (args.flags[k] && args.flags[k] !== true ? String(args.flags[k]) : '');
    await cli.networkCommand({
      expose: !!args.flags.expose,
      localOnly: !!args.flags.local,
      publicUrl: args.flags['public-url'] !== undefined ? flag('public-url') : undefined,
      json: !!args.flags.json,
    });
    return;
  }
  if (cmd === 'providers' || cmd === 'provider') {
    await cli.providersMenu();
    return;
  }
  if (cmd === 'models' || cmd === 'local') {
    await cli.modelsMenu();
    return;
  }
  if (cmd === 'telegram' || cmd === 'bot') {
    await cli.telegramMenu();
    return;
  }
  if (cmd === 'mcp') {
    await cli.mcpMenu();
    return;
  }
  if (cmd === 'agent' || cmd === 'chat') {
    await cli.agentChat({ withServer: !args.flags['no-web'], host: args.flags.host, port: args.flags.port ? Number(args.flags.port) : undefined });
    return;
  }
  if (cmd === 'config') {
    if (args._[1] === 'show' || !args._[1]) { printConfig(); return; }
    await cli.configMenu();
    return;
  }
  if (cmd === 'doctor' || cmd === 'check') {
    await cli.doctor();
    return;
  }
  if (cmd === 'status') {
    await cli.statusCommand();
    return;
  }
  if (cmd === 'pair' || cmd === 'connect') {
    const flag = (k) => (args.flags[k] && args.flags[k] !== true ? String(args.flags[k]) : '');
    await cli.pairCommand({
      list: !!args.flags.list,
      revoke: flag('revoke'),
      revokeAll: !!args.flags['revoke-all'],
      label: flag('label') || args._[1] || '',
      url: flag('url'),
      local: !!args.flags.local,
    });
    return;
  }
  if (cmd === 'token') {
    if (args.flags.rotate) {
      const t = cfgmod.rotateServerToken();
      console.log('New API token: ' + t);
    } else {
      console.log(cfgmod.getServerToken());
    }
    return;
  }
  if (cmd === 'logs') {
    const n = Number(args.flags.lines || 200);
    const file = path.join(cfgmod.LOGS_DIR, 'server.log');
    try {
      const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean);
      console.log(lines.slice(-Math.max(1, Math.min(2000, n))).join('\n'));
    } catch {
      console.log('No log file yet at ' + file);
    }
    return;
  }
  if (cmd === 'commands') {
    console.log(getHelpText());
    return;
  }
  console.error('Unknown command: ' + cmd + '\n');
  console.log(getHelpText());
  process.exitCode = 1;
}

process.on('unhandledRejection', (e) => {
  logger.error('Unhandled rejection', e && (e.stack || e.message || String(e)));
});
process.on('uncaughtException', (e) => {
  logger.error('Uncaught exception', e && (e.stack || e.message || String(e)));
  console.error('Fatal error: ' + (e && (e.message || String(e))));
  process.exitCode = 1;
});

main().then(() => {
  if (!process.argv.includes('serve') && !process.argv.includes('start')) cli.closeRl();
}).catch((e) => {
  console.error('Error: ' + (e && (e.message || String(e))));
  cli.closeRl();
  process.exitCode = 1;
});
