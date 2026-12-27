# Zuzo

Zuzo is a desktop AI agent for Windows with a Persian RTL interface and an English option, plus **Zuzo Server** — a self-hosted agent gateway inspired by Hermes Agent. The desktop app can connect to Zuzo Server to use providers, local models, Telegram and the agent runtime running on a server or VPS.

## What is included

### Zuzo Desktop (Electron)

- Persian RTL UI with an English language option.
- Chat, projects, Zuzo Bots, group rooms, library, Live voice, Mouse (DeskDive) and local models.
- OpenAI-compatible providers plus Anthropic native support, streaming replies, tool calls and command approval.
- Memory files (`MEMORY.md`, `USER.md`, `SOUL.md`), skills, workspace tools and file attachments.
- Preset backgrounds, character avatars, themes and a lightweight glass look tuned for performance.
- **Server connection**: Settings → Server → enter the server URL and API token → Connect. Chat requests, tools, approvals and local models then run on the server. Disconnect at any time to return to local providers.

### Zuzo Server (Node.js 18+, zero dependencies)

- English terminal menu and command-line interface.
- HTTP API + Server-Sent Events streaming + a clean web dashboard.
- Providers: OpenAI, OpenRouter, Anthropic (native Messages API), Google Gemini, DeepSeek, Groq, Mistral, xAI, Together, Fireworks, Perplexity, Ollama, LM Studio and any custom OpenAI-compatible endpoint.
- Agent runtime with streaming, tool calls, retries, fallback provider, context trimming, command approvals, memory, skills and sessions.
- Telegram bot with a step-by-step setup wizard, allowed-user pairing, slash commands and command approvals.
- Local models on the server: Ollama detection, hardware check, model recommendations, pull/delete and LM Studio detection. Desktop clients can use these models through the server.
- Scheduled tasks (cron-style) with Telegram delivery or stored results.
- One-command startup, doctor checks, logs, token rotation and command help.

## Quick start — Desktop

```bash
npm install
npm start
```

Build the Windows installer and portable app:

```bash
build-zuzo.bat
```

Outputs are copied to `dist/` (`Zuzo-Setup-<version>.exe` and `Zuzo-Portable-<version>.exe`).

## Quick start — Zuzo Server

Requirements: Node.js 18 or newer. No npm install is needed for the server itself.

```bash
# Windows: double-click start-server.bat, or run:
node server/index.js

# Linux / macOS:
./start-server.sh
```

The first run opens the English terminal menu. From there you can run the setup wizard, configure providers, set up Telegram, pull local models, chat with the agent, or start the server.

Start the server directly:

```bash
node server/index.js serve
# or
npm run server:serve
```

The server prints the dashboard URL, API URL and API token. Open the dashboard in a browser, or paste the URL and token into **Zuzo Desktop → Settings → Server**.

Useful commands:

```bash
node server/index.js setup      # full setup wizard
node server/index.js providers  # add/test/remove providers
node server/index.js models     # local models (Ollama / LM Studio)
node server/index.js telegram   # step-by-step Telegram bot wizard
node server/index.js agent      # chat with the agent in the terminal
node server/index.js config     # server settings
node server/index.js doctor     # diagnose configuration
node server/index.js token      # show API token (add --rotate to rotate)
node server/index.js logs       # recent logs
node server/index.js help       # full command reference
```

Server data is stored in `~/.zuzo-server` by default (`%USERPROFILE%\.zuzo-server` on Windows). Set `ZUZO_SERVER_HOME` to use another folder. API keys and tokens live in `secrets.json` with restricted permissions; they are never returned by the API.

## Connecting the desktop app to the server

1. Start Zuzo Server (`node server/index.js serve`) and copy the printed token.
2. Open Zuzo Desktop → **Settings → Server**.
3. Enter the server URL (for example `http://127.0.0.1:8787` or your VPS address) and the API token.
4. Click **Test connection**, then **Connect**.
5. Optionally choose a server provider/model for desktop chats, or leave it on the server default. You can also enable **Auto-connect on startup**.
6. Send a message in chat. Tool calls and command approvals are handled through the desktop approval dialog.
7. Click **Disconnect** to stop using the server and return to local providers.

The same Server settings page shows server status, providers, local models, Telegram status/setup and the server command reference.

## Telegram bot setup (step by step)

1. In Telegram, open **@BotFather** and send `/newbot`.
2. Choose a name and a username ending in `bot`.
3. Copy the token BotFather gives you.
4. Run `node server/index.js telegram` (or use the Server settings page / dashboard) and paste the token.
5. Send `/start` to your new bot in Telegram. The wizard can detect your Telegram user ID automatically; otherwise enter it manually.
6. Start the server. Send `/help` to the bot to see commands such as `/new`, `/status`, `/model`, `/provider`, `/models`, `/stop`, `/memory`, `/skills`, `/cron`, `/workspace`, `/approve` and `/deny`.

## Local models on the server

- Install Ollama on the server machine and keep it running on `http://127.0.0.1:11434` (or change the URL in server settings).
- Run `node server/index.js models` to see hardware recommendations, pull models and delete models.
- The desktop Server settings page can also pull a model on the server and list available local models.
- To use a local model for desktop chats, pick `ollama:<model>` or `lmstudio:<model>` in the server provider selector, or set it as the server default.

## API overview

All `/api/*` routes except `/api/health` require `Authorization: Bearer <token>` (or `X-Zuzo-Token`).

- `GET /api/health`, `GET /api/status`, `GET /api/commands`, `GET /api/logs`
- `GET/POST /api/providers`, `POST /api/providers/:id/test`, `GET /api/providers/:id/models`, `DELETE /api/providers/:id`, `POST /api/default`
- `GET /api/local/status`, `POST /api/local/pull` (SSE progress), `DELETE /api/local/models/:name`, `GET /api/hardware`
- `GET/POST /api/sessions`, `GET/DELETE /api/sessions/:id`, `POST /api/sessions/:id/clear`
- `POST /api/chat` (JSON or SSE with `stream: true`), `POST /api/chat/stop`
- `GET /api/approvals`, `POST /api/approvals/:id`
- `GET/POST /api/memory`, `GET/POST /api/skills`, `DELETE /api/skills/:id`
- `GET/POST /api/cron`, `POST /api/cron/:id/run`, `DELETE /api/cron/:id`
- `GET /api/telegram/status`, `POST /api/telegram/setup|start|stop|test|detect`

## Project layout

```
src/                 Electron desktop app (renderer, preload, main process)
src/main/            Desktop main-process modules (providers, agent, tools, local models, server client)
server/              Zuzo Server (CLI, HTTP API, dashboard, agent, providers, Telegram, local models)
assets/              Icons, fonts, backgrounds and avatars used by the desktop app
build/               Installer resources
resources/deskdive/  Mouse agent runtime (deskdive.exe is kept local and ignored by git)
wallpaper/, character/  Source images for preset backgrounds and avatars
```

## Security notes

- Keep the API token private. The server binds to `127.0.0.1` by default; use a reverse proxy with TLS if exposing it to the internet.
- Shell commands require approval unless auto-approve is explicitly enabled. Review commands before approving.
- API keys are stored on the server in `secrets.json` and are redacted from API responses.
- The desktop app stores its own state locally; server tokens are only sent to the configured server URL.

## فارسی

- **دسکتاپ Zuzo**: رابط فارسی راست‌به‌چپ با گزینه انگلیسی، چت، پروژه‌ها، بات‌ها، اتاق‌ها، کتابخانه، Live، Mouse، مدل‌های لوکال و اتصال به سرور.
- **نسخه سرور Zuzo**: منوی ترمینال انگلیسی، داشبورد وب، API، پرووایدرها، ربات تلگرام با ویزارد مرحله‌به‌مرحله، مدل‌های لوکال روی سرور، حافظه، اسکیل‌ها، کارهای زمان‌بندی‌شده و تأیید دستورها.
- **راه‌اندازی سرور**: `node server/index.js` یا `start-server.bat`؛ سپس در دسکتاپ از **تنظیمات ← سرور Zuzo** آدرس و توکن را وارد و وصل شوید. برای قطع اتصال دکمه «قطع اتصال» را بزنید.
- **راهنمای دستورات**: `node server/index.js help` یا گزینه ۹ در منوی ترمینال.
