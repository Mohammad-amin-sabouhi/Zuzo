# Zuzo

Zuzo is a desktop AI agent for Windows with a Persian RTL interface and an English option, plus **Zuzo Server** — a self-hosted agent gateway inspired by Hermes Agent. The desktop app can connect to Zuzo Server to use providers, local models, Telegram and the agent runtime running on a server or VPS.

## What is included

### Zuzo Desktop (Electron)

- Persian RTL UI with an English language option.
- Chat, projects, Zuzo Bots, group rooms, library, Live voice, Mouse (DeskDive) and local models.
- OpenAI-compatible providers plus Anthropic native support, streaming replies, tool calls and command approval.
- Memory files (`MEMORY.md`, `USER.md`, `SOUL.md`), skills, workspace tools and file attachments.
- Hermes-style floating sidebar: dark matte panel with subtle blur, 14px rounded corners, clean spacing, lighter active rows, tidy accordion sections and a separate profile footer. Fully synced with light/dark theme, accent colors, theme presets and icon styles.
- Floating rounded topbar and side panel (Files / Changes / Terminal) matching the sidebar, softer corners across menus and higher-contrast secondary text in dark, light and all theme presets.
- Mouse model picker is a clean installed-model list with a Settings link; endpoint, API key, Ollama install/start and suggested models live in Settings → Mouse.
- Live page simplified: companion chips and copy/clear row removed; provider, language, voice, companion and local model settings live in Settings → Live.
- Agent tool reliability: fast-chat only applies to greetings, so short requests still receive tools; the system prompt requires real tool execution and reporting actual output.
- Preset backgrounds, character avatars, themes and floating glass menus with a lightweight look tuned for performance.
- **Server connection**: Settings → Zuzo Server → paste a one-paste connection code in **Quick connect**, or click **Connect to local server** when the server runs on the same PC. Manual URL/token entry is still available. Chat requests, tools, approvals and local models then run on the server. Disconnect at any time to return to local providers.
- **MCP servers**: Settings → MCP servers adds real Model Context Protocol servers (Streamable HTTP or stdio), tests their tools, and exposes enabled tools to the desktop agent as `mcp__<server>__<tool>`. Includes a Box by Simular preset (`https://mcp.box.simular.ai/mcp` with a personal key from `box.simular.ai/access`).

### Zuzo Android (WebView shell)

- Mobile-first Persian/English RTL app in `android/` with a native Android WebView shell and no Gradle dependency.
- Muse-inspired mobile design: warm ink surfaces, aurora violet/pink palette, Vazirmatn typography, custom avatar/name, accent colors, light/dark/system themes and onboarding.
- Streaming chat with markdown, image attachment + vision, side chats/history, share/copy/regenerate actions and an artifacts library.
- Native Android Live voice (speech recognition + TTS) with a hands-free call screen, plus browser fallback; Studio image understanding and AI image generation.
- Native bridges for HTTP/SSE streaming, speech, TTS, camera (`FileProvider`), gallery, share sheet, clipboard, haptics and edge-to-edge insets/keyboard.
- OpenAI-compatible provider presets with capability detection, model picker badges, provider test/CRUD, persona/memory settings, Persian/English UI and local data clearing.
- Desktop-only features removed on mobile (Mouse desktop control, terminal/agent workspace, MCP/server management, auto-updater, offline installer); LAN Ollama/LM Studio endpoints still work.

### Zuzo Server (Node.js 18+, zero dependencies)

- English terminal menu and command-line interface.
- HTTP API + Server-Sent Events streaming + a clean web dashboard.
- Providers: OpenAI, OpenRouter, Anthropic (native Messages API), Google Gemini, DeepSeek, Groq, Mistral, xAI, Together, Fireworks, Perplexity, Ollama, LM Studio and any custom OpenAI-compatible endpoint.
- Agent runtime with streaming, tool calls, retries, fallback provider, context trimming, command approvals, memory, skills, sessions and MCP servers (Streamable HTTP + stdio, including Box by Simular).
- MCP management from the dashboard (**MCP servers**), the API (`/api/mcp`), and the CLI (`zuzo-server mcp`). Enabled MCP tools are available to API chat, Telegram, terminal agent and scheduled tasks.
- Telegram bot with a step-by-step setup wizard, allowed-user pairing, slash commands and command approvals.
- Local models on the server: Ollama detection, hardware check, model recommendations, pull/delete and LM Studio detection. Desktop clients can use these models through the server.
- Scheduled tasks (cron-style) with Telegram delivery or stored results.
- Automatic network detection: local IPs, public IP, proxy environment/local proxy ports, recommended public URL and automatic port fallback.
- Dedicated desktop pairing tokens with one-paste connection codes (`zuzo-server pair` or dashboard → Desktop), revocable independently.
- One-command install from GitHub (`install-server.sh` / `install-server.ps1`), non-interactive auto setup, one-command startup, doctor checks, logs, token rotation and command help.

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

## Quick start — Android

A signed APK is placed in `dist/Zuzo-Android-1.3.9.apk` beside the Windows installers. Install it on Android 8.0+ (allow unknown sources), then complete onboarding with a provider and API key.

Build from source (JDK 17 + Android SDK 36 + Python 3; no Gradle):

```bash
bash android/build.sh
```

Output: `android/build/out/Zuzo-Android-1.3.9.apk`. See [`android/README.md`](android/README.md) for signing, architecture and feature notes.

## Quick start — Zuzo Server

### One-command install from GitHub

Linux / macOS:

```bash
curl -fsSL https://raw.githubusercontent.com/Mohammad-amin-sabouhi/Zuzo/main/install-server.sh | bash
```

Windows PowerShell:

```powershell
irm https://raw.githubusercontent.com/Mohammad-amin-sabouhi/Zuzo/main/install-server.ps1 | iex
```

The installer downloads the latest code from GitHub, installs it under `~/.zuzo-server/app`, creates the `zuzo-server` command, runs `zuzo-server setup --auto` (binds `0.0.0.0`, detects the public IP/proxy and prints a connection code) and starts the server. Set `ZUZO_NO_START=1` to install without starting, or `ZUZO_MENU=1` to open the terminal menu after install. On Linux/macOS, if Node.js 18+ is missing, the installer downloads a portable Node.js runtime automatically.

### Run from a clone

Requirements: Node.js 18 or newer. No npm install is needed for the server itself.

```bash
# Windows: double-click start-server.bat, or run:
node server/index.js

# Linux / macOS:
./start-server.sh
```

The first run opens the terminal-first agent. It auto-configures a provider when possible (provider environment variables such as `OPENAI_API_KEY`, then a running local Ollama server, otherwise an interactive prompt) and also starts the web dashboard so the browser and desktop app can connect while you chat. Use `node server/index.js menu` for the English terminal menu.

Start the web/API gateway only:

```bash
node server/index.js serve --open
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
node server/index.js agent      # terminal-first agent (also starts the web dashboard; --no-web to skip)
node server/index.js menu       # English terminal menu
node server/index.js config     # server settings
node server/index.js doctor     # diagnose configuration
node server/index.js token      # show API token (add --rotate to rotate)
node server/index.js pair       # create a desktop connection code/token (uses detected public IP)
node server/index.js pair --list  # list desktop tokens (--revoke <id>, --revoke-all)
node server/index.js network    # show local IPs, public IP, proxy and recommended URL
node server/index.js network --expose  # bind 0.0.0.0 for remote desktops (--local for loopback)
node server/index.js setup --auto  # non-interactive setup + connection code
node server/index.js logs       # recent logs
node server/index.js help       # full command reference
```

Server data is stored in `~/.zuzo-server` by default (`%USERPROFILE%\.zuzo-server` on Windows). Set `ZUZO_SERVER_HOME` to use another folder. API keys and tokens live in `secrets.json` with restricted permissions; they are never returned by the API.

## Connecting the desktop app to the server

### Same PC (simplest)

1. Start Zuzo Server (`zuzo-server serve` or `node server/index.js serve`).
2. Open Zuzo Desktop → **Settings → Zuzo Server**.
3. Click **Connect to local server**. The desktop app reads the local connection file written by the server and connects automatically — no URL or token typing.

### Remote server / VPS (one-paste code)

1. Open the server dashboard → **Desktop** → **Generate connection code**, or run `zuzo-server pair --url https://your-domain`.
2. Copy the `zuzo://connect?...` code.
3. Open Zuzo Desktop → **Settings → Zuzo Server** → paste it in **Quick connect** → click **Quick connect**.
4. The desktop app fills the URL and dedicated token automatically and connects.

Each desktop gets its own revocable token. The dashboard **Desktop** page lists tokens and lets you revoke one or all of them. Manual URL/token entry is still available below Quick connect.

After connecting, optionally choose a server provider/model for desktop chats, or leave it on the server default. You can also enable **Auto-connect on startup**. Send a message in chat; tool calls and command approvals are handled through the desktop approval dialog. Click **Disconnect** to stop using the server and return to local providers.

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
- `GET/POST /api/pairing`, `DELETE /api/pairing/:id`, `POST /api/pairing/revoke-all` (dedicated desktop tokens and connection codes)
- `GET /api/network` (detected local/public IPs, proxy, recommended URL)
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
android/             Zuzo Android app (WebView shell, native bridges, mobile web UI)
src/                 Electron desktop app (renderer, preload, main process)
src/main/            Desktop main-process modules (providers, agent, tools, local models, server client)
server/              Zuzo Server (CLI, HTTP API, dashboard, agent, providers, Telegram, local models)
assets/              Icons, fonts, backgrounds and avatars used by the desktop app
build/               Installer resources
resources/deskdive/  Mouse agent runtime (deskdive.exe is kept local and ignored by git)
wallpaper/, character/  Source images for preset backgrounds and avatars
```

## Security notes

- Keep the API token private. The server binds to `0.0.0.0` by default so remote desktops can connect; use `zuzo-server network --local` for loopback-only mode, open the firewall port, and put the server behind HTTPS (reverse proxy/tunnel) when exposing it to the internet.
- Shell commands require approval unless auto-approve is explicitly enabled. Review commands before approving.
- API keys are stored on the server in `secrets.json` and are redacted from API responses.
- The desktop app stores its own state locally; server tokens are only sent to the configured server URL.

## فارسی

- **اندروید Zuzo**: نسخه موبایل با طراحی الهام‌گرفته از Muse، رابط فارسی/انگلیسی، چت استریمی، ارسال تصویر و ویژن، Live با تبدیل گفتار به متن و متن به گفتار نیتیو اندروید، استودیو (ساخت تصویر و آرتیفکت‌ها)، پراوایدرهای سازگار OpenAI با تشخیص قابلیت، آواتار/نام/شخصیت/حافظه، تم روشن/تاریک و حذف قابلیت‌های مخصوص دسکتاپ. APK امضاشده در `dist/Zuzo-Android-1.3.9.apk` و سورس در `android/` است؛ ساخت با `bash android/build.sh`.
- **دسکتاپ Zuzo**: رابط فارسی راست‌به‌چپ با گزینه انگلیسی، چت، پروژه‌ها، بات‌ها، اتاق‌ها، کتابخانه، Live، Mouse، مدل‌های لوکال و اتصال به سرور.
- **نسخه سرور Zuzo**: منوی ترمینال انگلیسی، داشبورد وب، API، پرووایدرها، ربات تلگرام با ویزارد مرحله‌به‌مرحله، مدل‌های لوکال روی سرور، حافظه، اسکیل‌ها، کارهای زمان‌بندی‌شده و تأیید دستورها.
- **راه‌اندازی سرور**: `node server/index.js` یا `start-server.bat`؛ نصب یک‌دستوری از گیت‌هاب: `curl -fsSL https://raw.githubusercontent.com/Mohammad-amin-sabouhi/Zuzo/main/install-server.sh | bash` (ویندوز: `irm .../install-server.ps1 | iex`). نصب‌کننده خودکار `setup --auto` را اجرا می‌کند، روی `0.0.0.0` گوش می‌دهد، IP عمومی و پروکسی را تشخیص می‌دهد و کد اتصال می‌سازد.
- **شبکه و پروکسی**: `zuzo-server network` آی‌پی‌های لوکال/عمومی، پروکسی‌های env و پورت‌های پروکسی محلی را نشان می‌دهد؛ درخواست‌های خروجی سرور از پروکسی‌های env و پورت‌های پروکسی اختصاصی محلی (مثل 7890/3128/8118) استفاده می‌کنند و در صورت اشغال بودن پورت، پورت بعدی آزاد خودکار انتخاب می‌شود.
- **اتصال ساده دسکتاپ**: اگر سرور روی همان سیستم است، در **تنظیمات ← سرور Zuzo** دکمه «اتصال به سرور همین سیستم» را بزنید. برای سرور ریموت، از داشبورد بخش **Desktop** یا دستور `zuzo-server pair` کد اتصال بگیرید و در بخش «اتصال سریع» بچسبانید؛ نیازی به وارد کردن آدرس و توکن نیست.
- **منوهای شیشه‌ای**: منوهای کشویی دسکتاپ شناور و شیشه‌ای شدند و پس‌زمینه مشکی آن‌ها حذف شد.
- **راهنمای دستورات**: `node server/index.js help` یا گزینه ۹ در منوی ترمینال.
