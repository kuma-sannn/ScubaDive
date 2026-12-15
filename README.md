# ScubaDive

**Your computer, controlled by your voice.** A Windows x64 assistant inspired by [Skydive](https://openai.com/index/meet-skydive/), built independently with React, Electron and TypeScript.

> [Download the Windows x64 preview](https://github.com/kuma-sannn/ScubaDive/releases/tag/v0.1.0). The installer is unsigned. The installed app was tested with synthetic speech through Gemini Live. Start with a blank sample document.

![Typed command transferring the active test URL to a Notepad document](assets/demo.gif)

## Try it

For source builds, install Node.js 24 on Windows x64. Have Chrome or Edge installed in its standard Program Files location. Run the following from the repository root.

```powershell
npm ci
npm start
```

To build the per-user installer, run `npm run package` and open the setup executable in `release`. Check the publisher and source before installing. After installation, use the floating window's gear to manage a Gemini key. **No key is needed for the commands below.**

1. Type `https://example.com`. Check the address and allow the browser to open.
2. Type `open notepad` and prepare an empty, disposable note. Notepad can restore existing documents.
3. Type `send link to notepad`. Inspect the window title, then check the proposed text. Approve only when both match. Keep the target window still during input.
4. Try `read`, `inspect` or `open calculator`. Press **Ctrl+Alt+X** to stop. Use **Alt+Space** for voice if the shortcut is available on your PC.

## Talk to it

After configuring an unbilled project, choose **Start voice** and wait for **Listening**. Try “Open Calculator, then tell me a story about the ocean.” Interrupt with “Stop. Just say okay.” Stop the session with the footer button or Ctrl+Alt+X. If the microphone is unavailable, check Windows microphone permissions for desktop apps.

## Local and cloud features

| Capability | Typed local mode | Gemini Live |
|---|---|---|
| Launch Notepad and Calculator | Yes | Tool calls |
| Read the dedicated browser | Yes | Tool calls |
| Copy the current link into Notepad | Built-in command | Multi-step tool calls |
| Follow conversational instructions | No | Requires a key and internet |
| Share a browser screenshot | No | With approval |

Use [Google AI Studio](https://aistudio.google.com/projects) with a **dedicated unbilled project**. Confirm eligibility and [pricing](https://ai.google.dev/gemini-api/docs/pricing) before starting. ScubaDive cannot determine a key's billing tier. A billed key may incur charges from the first request. The app has no paid fallback. A recognized quota error blocks voice until restart. Wait for quota reset before restarting. Free-tier data may be used by Google to improve its services.

## How it works

```mermaid
flowchart LR
  UI[Electron panel] --> C[Local coordinator]
  UI --> G[Gemini Live via main process]
  G --> C
  C --> A[Approval and cancellation]
  A --> B[agent-browser]
  A --> W[agent-desktop]
  A --> N[Native app launch]
```

The local coordinator accepts a fixed set of actions. Browser references come from the current snapshot. Windows controls are scoped to Notepad and Calculator. Input may move focus. Check the visible results. Stopping cannot undo delivered input. The assistant has no general shell tool.

## Privacy and development

Microphone audio goes to Google during voice sessions. The model can receive page text and control labels. Screenshot sharing is limited to the dedicated browser. Windows protects the saved key through Electron safeStorage. Preferences and the browser profile are local. Browser cookies can persist after the app closes. See [security notes](SECURITY.md) for limitations.

Run `npm test`, `npx tsc`, then `npm run build` and `node tests/faults.cjs` to check local behavior. See [validation](docs/validation.md) and [contributing](CONTRIBUTING.md).

MIT licensed. [Third-party notices](docs/NOTICES.txt) and [Apache 2.0](docs/Apache-2.0.txt). Inspiration includes [Eric Tech's Jarvis](https://github.com/EricTechPro/jarvis). ScubaDive is independent of OpenAI, Google and Vercel.

