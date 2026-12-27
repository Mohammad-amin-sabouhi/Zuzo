'use strict';

const CLI_COMMANDS = [
  { cmd: 'zuzo-server', desc: 'Start the terminal-first agent (also starts the web dashboard; auto-configures a provider if needed)' },
  { cmd: 'zuzo-server agent', desc: 'Terminal-first agent chat; also starts the web dashboard unless --no-web is passed' },
  { cmd: 'zuzo-server menu', desc: 'Open the interactive English terminal menu' },
  { cmd: 'zuzo-server serve', desc: 'Start the API server, web dashboard and Telegram gateway (add --open to launch the browser)' },
  { cmd: 'zuzo-server setup', desc: 'Run the full setup wizard (provider, model, workspace, Telegram, local models)' },
  { cmd: 'zuzo-server setup --auto', desc: 'Non-interactive setup: bind all interfaces, detect public IP/proxy and print a connection code' },
  { cmd: 'zuzo-server network', desc: 'Detect server IPs, public IP, proxy settings and the recommended connection URL' },
  { cmd: 'zuzo-server network --expose', desc: 'Bind the server on 0.0.0.0 so remote desktops can connect (--local for loopback only)' },
  { cmd: 'zuzo-server providers', desc: 'List, add, test or remove model providers' },
  { cmd: 'zuzo-server models', desc: 'List, pull or delete local Ollama models' },
  { cmd: 'zuzo-server telegram', desc: 'Step-by-step Telegram bot setup wizard' },
  { cmd: 'zuzo-server mcp', desc: 'Add, test, enable or remove MCP servers (HTTP, stdio, Box by Simular)' },
  { cmd: 'zuzo-server agent', desc: 'Chat with the agent directly in the terminal' },
  { cmd: 'zuzo-server config', desc: 'Show or change server settings' },
  { cmd: 'zuzo-server doctor', desc: 'Check configuration, providers, Telegram and local services' },
  { cmd: 'zuzo-server token', desc: 'Show or rotate the API token used by the desktop app' },
  { cmd: 'zuzo-server pair', desc: 'Create a one-paste desktop connection code/token (no URL/token typing)' },
  { cmd: 'zuzo-server pair --list', desc: 'List desktop connection tokens (use --revoke <id> or --revoke-all)' },
  { cmd: 'zuzo-server logs', desc: 'Show recent server logs' },
  { cmd: 'zuzo-server help', desc: 'Show this command list' },
];

const AGENT_COMMANDS = [
  { cmd: '/help', desc: 'Show available commands' },
  { cmd: '/new', desc: 'Start a fresh conversation' },
  { cmd: '/reset', desc: 'Same as /new' },
  { cmd: '/status', desc: 'Show provider, model, session and workspace' },
  { cmd: '/web', desc: 'Show the web dashboard address' },
  { cmd: '/model [provider:model]', desc: 'Show or switch the model' },
  { cmd: '/provider [id]', desc: 'List or switch the provider' },
  { cmd: '/models [provider]', desc: 'List local or provider models' },
  { cmd: '/stop', desc: 'Stop the current run' },
  { cmd: '/memory [add text]', desc: 'View or add long-term memory' },
  { cmd: '/skills', desc: 'List active skills' },
  { cmd: '/cron', desc: 'List or create scheduled tasks' },
  { cmd: '/workspace', desc: 'Show the active workspace' },
  { cmd: '/approve <id>', desc: 'Approve a pending command' },
  { cmd: '/deny <id>', desc: 'Deny a pending command' },
  { cmd: '/id', desc: 'Show Telegram user and chat IDs' },
];

function getHelpText() {
  const lines = ['Zuzo Server — command reference', ''];
  lines.push('Terminal commands:');
  for (const c of CLI_COMMANDS) lines.push(`  ${c.cmd.padEnd(30)} ${c.desc}`);
  lines.push('');
  lines.push('Chat / Telegram commands:');
  for (const c of AGENT_COMMANDS) lines.push(`  ${c.cmd.padEnd(30)} ${c.desc}`);
  lines.push('');
  lines.push('Tip: run "zuzo-server" with no arguments to enter the terminal-first agent (it also starts the web dashboard). Use "zuzo-server menu" for the menu or "zuzo-server serve" for the web/API gateway only.');
  lines.push('Desktop connection: run "zuzo-server pair" (or open the dashboard → Desktop) and paste the code in Zuzo desktop → Settings → Zuzo Server → Quick connect.');
  lines.push('Network: run "zuzo-server network" to see local/public IPs, proxy settings and the recommended URL; use "--expose" to bind 0.0.0.0 or "--local" for loopback only.');
  return lines.join('\n');
}

module.exports = { CLI_COMMANDS, AGENT_COMMANDS, getHelpText };
