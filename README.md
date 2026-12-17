# Easy Prompt ✨

Turn rough ideas into powerful, ready-to-use AI prompts. A light, fast Windows desktop app.

Type what you want in plain words, pick a type (General, Coding, Writing, Image, Video, Research, Business, Learning, System prompt), and Easy Prompt writes an expert-level prompt you can paste into ChatGPT, Claude, Gemini, Midjourney, or any other AI tool.

## Features

- **9 prompt types** with specialist guidance (for example, image prompts get subject, style, lighting, camera, a negative prompt and an aspect ratio).
- **Detail level**: Concise, Balanced, or Detailed.
- **More options**: prompt language (Auto, English, Bangla, Hindi, Arabic and more), tone, answer format, few-shot examples, step-by-step reasoning, and [placeholders].
- **Ask me questions first**: the AI asks 3–5 quick questions, then writes a more precise prompt.
- **One-click refine**: Shorter, More detailed, More specific, Add examples, More formal… or type your own instruction.
- **Test it**: run the prompt with the same model and preview the answer before you use it.
- **History** with search and stars, saved automatically on your PC.
- Copy, save to `.md` or `.txt`, edit the result directly.
- Light and dark themes (follows Windows by default).
- Global hotkey **Ctrl + Shift + Space** opens Easy Prompt from anywhere.
- Live streaming output; hides "thinking" from reasoning models (DeepSeek-R1, Qwen3…).

## AI providers (all usable for free)

| Provider | Cost | Best for | Setup |
|---|---|---|---|
| **Google Gemini** | Free tier | Best quality for free | Get a key at https://aistudio.google.com/apikey |
| **Groq** | Free tier | Extremely fast | Get a key at https://console.groq.com/keys |
| **Ollama (Local)** | Free, offline | Privacy, no internet | Install https://ollama.com/download then `ollama pull llama3.2` |
| **Ollama Cloud** | Free tier | Big open models, no GPU | Key at https://ollama.com/settings/keys |
| **OpenRouter** | Free models | Many models with one key | Key at https://openrouter.ai/keys (only `:free` models listed) |
| **Custom** | — | LM Studio, llama.cpp, vLLM, any OpenAI-compatible API | Enter the server URL |

**Recommendation:** start with **Google Gemini** (best free quality) or **Groq** (fastest). Use **Ollama Local** if you want everything to stay on your PC. A model of about 7–8B parameters or larger (e.g. `qwen3:8b`, `llama3.1:8b`, `gemma3:12b`) writes noticeably better prompts than tiny models.

API keys are encrypted with Windows DPAPI (Electron `safeStorage`). They are stored only on your PC and sent only to the provider you choose.

## Run from source

Requires Node.js 20 or newer.

```powershell
npm install
npm start
```

## Build the Windows app

```powershell
npm run dist
```

Output goes to `dist/`:
- `Easy Prompt Setup 1.0.0.exe`: installer (Start menu and desktop shortcut)
- `EasyPrompt-1.0.0-portable.exe`: single file, no install needed

The app is not code-signed, so Windows SmartScreen may show "Windows protected your PC". Click **More info → Run anyway**.

## Project structure

```
main.js                  Electron main process: window, settings, encrypted keys, IPC
preload.js               Safe bridge between the UI and the main process
src/providers.js         Ollama and OpenAI-compatible streaming clients, model listing
renderer/index.html      UI layout
renderer/styles.css      Light and dark theme
renderer/app.js          UI logic: generate, clarify, refine, test, history, settings
renderer/prompt-engine.js  The "meta-prompt" that makes any LLM an expert prompt engineer
renderer/icons.js        Inline SVG icons
build/icon.png           App icon (regenerate with build/make-icon.ps1)
```

To tune how prompts are written, edit `renderer/prompt-engine.js`. Each prompt type has its own `guide` text, and `buildSystemPrompt()` assembles the final instructions.

## Keyboard shortcuts

| Keys | Action |
|---|---|
| Ctrl + Enter | Enhance prompt (or stop) |
| Ctrl + Shift + C | Copy enhanced prompt |
| Ctrl + N | New prompt |
| Ctrl + H | Toggle history |
| Ctrl + , | Settings |
| Esc | Stop generating / close dialog |
| Ctrl + Shift + Space | Show Easy Prompt from anywhere in Windows |
