# Zuzo Server

Self-hosted AI agent gateway for Zuzo Desktop, Telegram and the browser. Zero runtime dependencies — only Node.js 18+.

## Start

```bash
node server/index.js            # English terminal menu
node server/index.js serve      # start API + dashboard + Telegram gateway
node server/index.js setup      # full setup wizard
node server/index.js doctor     # diagnose configuration
node server/index.js help       # command reference
```

Windows users can double-click `start-server.bat` in the repository root. Linux/macOS users can run `./start-server.sh`.

The server listens on `http://127.0.0.1:8787` by default. Change host/port with `node server/index.js config` or `node server/index.js serve --port 8788 --host 0.0.0.0`.

## Terminal menu

The terminal UI is English-only so it renders correctly in Windows cmd, PowerShell, Git Bash and Linux terminals.

1. Start server
2. Setup wizard
3. Providers & models
4. Telegram bot
5. Local models (Ollama / LM Studio)
6. Agent chat (terminal)
7. Server settings
8. Status & doctor
9. Commands & help
0. Exit

If the server is stopped, run `node server/index.js serve` to start it again, or `node server/index.js agent` to enter the agent environment directly.

## Data and security

- Data directory: `~/.zuzo-server` (override with `ZUZO_SERVER_HOME`).
- `config.json` stores non-secret settings.
- `secrets.json` stores the API token, provider keys and Telegram token with restricted file permissions.
- `data/sessions/` stores conversations; `data/memory/` stores `MEMORY.md`, `USER.md`, `SOUL.md`; `data/logs/` stores logs.
- The API requires `Authorization: Bearer <token>` (or `X-Zuzo-Token`). `/api/health` is public.
- The default bind address is loopback. If you expose the server publicly, put it behind HTTPS (reverse proxy / tunnel) and keep the token secret.
- Shell commands require approval by default. Approvals can be answered from the desktop dialog, the dashboard, Telegram (`/approve <id>` / `/deny <id>`) or the terminal chat. Auto-approve can be enabled in server settings for trusted machines.

## Providers

Supported presets: OpenAI, OpenRouter, Anthropic (native Messages API), Google Gemini, DeepSeek, Groq, Mistral, xAI, Together, Fireworks, Perplexity, Ollama, LM Studio and custom OpenAI-compatible endpoints.

Add a provider from the menu (`3`), the dashboard (Providers), or the API. API keys are stored in `secrets.json` and redacted from API responses. The default provider/model is used for API, Telegram, cron and desktop chats unless a request overrides it.

## Agent runtime

- Streaming responses over SSE (`POST /api/chat` with `stream: true`).
- Tools: `list_files`, `read_file`, `write_file`, `edit_file`, `search_files`, `run_command`, `remember`, `fetch_url`, `web_search`, `get_time`.
- Retries on transient provider errors, optional fallback provider, context trimming and tool-support fallback.
- Memory files and active skills are injected into the system prompt.
- Sessions are persisted and searchable; `/api/sessions` lists them.
- Cron-style scheduled tasks run the agent on an interval and can deliver results to Telegram.

## Telegram bot

Run `node server/index.js telegram` for the step-by-step wizard:

1. Create a bot with @BotFather (`/newbot`) and copy the token.
2. Paste the token; the wizard validates it with `getMe`.
3. Send `/start` to the bot; the wizard detects your Telegram user ID (or enter it manually).
4. Start the server; the bot polls for messages and routes them to the agent.

Commands: `/start`, `/help`, `/new`, `/reset`, `/status`, `/model`, `/provider`, `/models`, `/stop`, `/memory`, `/skills`, `/cron`, `/workspace`, `/approve`, `/deny`, `/id`.

## Local models

- Ollama: detected at `http://127.0.0.1:11434`; models can be listed, pulled and deleted from the menu, dashboard or API.
- LM Studio: detected at `http://127.0.0.1:1234/v1`.
- Hardware check uses CPU/RAM/GPU detection and recommends models by RAM tier.
- Desktop clients can use server local models by selecting `ollama:<model>` or `lmstudio:<model>` in the server provider selector.

## API

See the root README for the endpoint list. The dashboard is served at `/` and uses the same API token.

## Desktop connection

In Zuzo Desktop open **Settings → Server**, enter the server URL and API token, test, then connect. The desktop app routes chat, tools, approvals and local-model operations to the server. Disconnect at any time to return to local providers.
