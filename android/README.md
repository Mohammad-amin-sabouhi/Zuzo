# Zuzo Android

A mobile-first Android app for Zuzo: a polished Persian/English RTL chat and voice companion built as a native Android WebView shell with native bridges for HTTP streaming, speech, TTS, camera/gallery, sharing, clipboard, haptics and system bars.

## Highlights

- **Muse-inspired mobile UI** — warm ink surfaces, aurora violet/pink accents, Vazirmatn typography, editorial serif accents, custom avatar/name, accent picker and light/dark/system themes.
- **Streaming chat** — OpenAI-compatible streaming, markdown rendering, RTL/LTR handling, message actions (copy, share, regenerate), side chats/history and image attachment with vision.
- **Live voice** — native Android speech recognition and text-to-speech with a hands-free call screen, streaming transcript and automatic listening after replies; browser speech fallback where native services are unavailable.
- **Studio** — image understanding, AI image generation and an artifacts library for saved images and created files.
- **Providers & models** — presets for OpenAI, OpenRouter, DeepSeek, Groq, xAI, Gemini (OpenAI-compatible endpoint), Mistral, Together, Ollama/LM Studio and custom endpoints; capability auto-detection (vision, images), model picker with capability badges, provider test and CRUD.
- **Personalization & memory** — identity/avatar/accent/persona/memory settings, reply language, auto-speak, TTS rate, haptics, Persian/English UI and local data clearing.
- **Mobile-native bridges** — direct HTTP/SSE streaming without CORS limits, Android `SpeechRecognizer`/`TextToSpeech`, camera capture through `FileProvider`, gallery picker, share sheet, clipboard, vibration and edge-to-edge insets with keyboard handling.
- **No desktop-only baggage** — Mouse desktop control, terminal/agent workspace, MCP/server management, auto-updater and installer/offline model management are intentionally excluded. LAN Ollama/LM Studio endpoints remain supported.

## Build

Requirements: JDK 17, Android SDK platform `android-36`, build-tools `36.0.0`, and Python 3 for icon generation. No Gradle is required.

```bash
bash android/build.sh
```

Output: `android/build/out/Zuzo-Android-1.3.9.apk` (package `com.zuzo.mobile`, version 1.3.9, minSdk 26, targetSdk 36).

The build signs with the local `android/zuzo-release.keystore`. The keystore, `android/keystore.properties` (store/key passwords and alias) and `android/build/` are ignored by git. Provide signing values with `KEYSTORE`, `KS_PASS`, `KEY_PASS`, `KEY_ALIAS` or a local `keystore.properties`, plus `JAVA_HOME`/`ANDROID_SDK` when needed. If you build elsewhere, create your own release keystore with `keytool` and pass its values.

A signed APK is copied to `dist/Zuzo-Android-1.3.9.apk` alongside the Windows installers.

## Install

1. Copy `Zuzo-Android-1.3.9.apk` to an Android 8.0+ phone.
2. Allow installation from unknown sources for your file manager/browser.
3. Open the app, complete onboarding with a provider and API key (or base URL), then start chatting or open Live.

## Architecture

```
android/
  AndroidManifest.xml          permissions, queries, single portrait activity
  java/com/zuzo/mobile/
    MainActivity.java          WebView shell + native bridges (HTTP, speech, TTS, pickers, share, insets)
    ZuzoFileProvider.java      camera capture FileProvider
  assets/www/
    index.html, app.css, app.js  mobile UI (no build step; works in a browser too)
    assets/                    avatars, Vazirmatn fonts, Zuzo mark
  res/                         launcher icon, theme, colors, strings
  build.sh                     manual aapt2/javac/d8/zipalign/apksigner build
```

The web UI runs in a browser for fast iteration; the native shell exposes `window.ZuzoNative` and callback hooks used by `app.js`.
