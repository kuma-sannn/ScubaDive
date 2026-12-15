# Preview validation

On one Windows machine, the adapters passed 30 local trials. Ten opened and reread a public example page. Ten opened the same site and inspected a sample Notepad editor. Ten also typed its URL into the sample note. Each URL contained a unique trial number. Mean completion was 2.318 seconds. These measurements include tool execution, exclude human approval delays and used scripted approvals restricted to test fixtures.

A separate walkthrough used the Electron UI to open the example page, approve inspection and transfer its link, and cancel another pending navigation. The per-user NSIS installer was installed and launched. Automated fault tests use simulated offline and quota errors and a rejected microphone request.

## Gemini Live and interruption

A synthetic 16 kHz voice request to Gemini 3.8 Live produced a Calculator launch tool call 1,489 ms after the last input block and the first response audio block after 2,965 ms. The Live interruption signal arrived 382 ms after the first interrupting input block. These are single measurements of the service path. They exclude sound device latency.

The updated installer exited successfully. Its installed application bundle matched the build output. A separate smoke test routed a prerecorded synthetic request through Chromium's simulated microphone, observed the Calculator window, and scheduled 27 audio buffers with output muted. The second clip asked the assistant to stop and just say okay. The resulting transcript was “Okay.” Ctrl+Alt+X canceled a pending navigation in a separate installed-app check.

The physical microphone, room acoustics and audible speaker output have not been evaluated. Quota exhaustion was simulated. No real quota was deliberately depleted.
