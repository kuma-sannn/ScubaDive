import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
const { send, listen } = (window as any).dive;
let mic: MediaStream | undefined,
  ctx: AudioContext | undefined,
  next = 0,
  epoch = 0;
const playing = new Set<AudioBufferSourceNode>();
function silence() {
  for (const src of playing) src.stop();
  playing.clear();
  next = 0;
}
function end() {
  epoch++;
  silence();
  mic?.getTracks().forEach((t) => t.stop());
  mic = undefined;
  ctx?.close();
  ctx = undefined;
}
async function start() {
  if (ctx) return;
  const id = ++epoch;
  ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    if (epoch !== id) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    mic = stream;
    const source = ctx!.createMediaStreamSource(stream),
      node = ctx!.createScriptProcessor(2048, 1, 1);
    source.connect(node);
    node.connect(ctx!.destination);
    node.onaudioprocess = (e) => {
      const x = e.inputBuffer.getChannelData(0);
      const pcm = Int16Array.from(x, (v) =>
        Math.max(-32768, Math.min(32767, v * 32767)),
      );
      send("audio", pcm.buffer);
    };
    stream.getTracks()[0].onended = () => send("stop");
    send("start");
  } catch {
    end();
    send("micError");
  }
}
function play(b64: string) {
  if (!ctx) return;
  const pcm = new Int16Array(
    Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer,
  );
  const buf = ctx.createBuffer(1, pcm.length, 24000);
  buf.copyToChannel(
    Float32Array.from(pcm, (v) => v / 32768),
    0,
  );
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.connect(ctx.destination);
  next = Math.max(next, ctx.currentTime);
  s.start(next);
  next += buf.duration;
  playing.add(s);
  s.onended = () => playing.delete(s);
}
function App() {
  const [state, status] = useState("Ready"),
    [message, show] = useState("Open a site or launch a Windows app."),
    [active, set] = useState(false),
    [ask, confirm] = useState<any>(),
    [settings, setup] = useState(false),
    [value, input] = useState(""),
    [key, secret] = useState("");
  useEffect(
    () =>
      listen((op: string, v: any) => {
        if (op === "status") status(v);
        if (op === "message") show(v);
        if (op === "confirm") confirm(v);
        if (op === "setup") setup(true);
        if (op === "toggle") ctx ? send("stop") : start();
        if (op === "online") set(true);
        if (op === "audio") play(v);
        if (op === "silence") silence();
        if (op === "end") {
          end();
          set(false);
          confirm(null);
        }
      }),
    [],
  );
  return (
    <main>
      <header className="flex justify-between items-center">
        <strong>
          <span>≋</span> ScubaDive
        </strong>
        <div>
          <button
            aria-label="Settings"
            onClick={() => {
              secret("");
              setup(!settings);
            }}
          >
            ⚙
          </button>
          <button aria-label="Minimize" onClick={() => send("min")}>
            −
          </button>
          <button aria-label="Close" onClick={() => send("quit")}>
            ×
          </button>
        </div>
      </header>
      {settings ? (
        <section>
          <h2>Connect Gemini Live</h2>
          <p>
            Use an unbilled AI Studio project only. Google may use voice, text
            and shared screen data to improve its services. A paid key can incur
            charges.
          </p>
          <input
            type="password"
            placeholder="Gemini API key"
            value={key}
            onChange={(e) => secret(e.target.value)}
          />
          <button
            className="primary"
            disabled={!key.trim()}
            onClick={() => {
              send("key", key.trim());
              secret("");
              setup(false);
            }}
          >
            I verified free tier · Save
          </button>{" "}
          <button
            onClick={() => {
              send("key", "");
              setup(false);
              secret("");
            }}
          >
            Forget key
          </button>
        </section>
      ) : (
        <>
          <section className="flex flex-col items-center">
            <div className={"wave " + (active ? "live" : "")}>
              {Array.from({ length: 53 }, (_, i) => (
                <i
                  key={i}
                  style={{
                    height:
                      4 +
                      Math.sin((i / 52) * Math.PI) ** 2 *
                        (18 + 36 * Math.sin(i * 3.96) ** 2),
                    animationDelay: -i * 0.12 + "s",
                  }}
                />
              ))}
            </div>
            <h2>{ask ? "Allow this action?" : state}</h2>
            <p role="status">{ask ? ask.label : message}</p>
          </section>
          {ask ? (
            <div className="flex justify-center gap-3">
              <button onClick={() => send("answer", [ask.id, false])}>
                Deny
              </button>
              <button
                className="primary"
                onClick={() => send("answer", [ask.id, true])}
              >
                Allow once
              </button>
            </div>
          ) : (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (value.trim()) send("text", value.trim());
                input("");
              }}
            >
              <input
                value={value}
                onChange={(e) => input(e.target.value)}
                placeholder="Try “open notepad” or https://…"
              />
              <button className="primary" aria-label="Run">
                ↑
              </button>
            </form>
          )}
        </>
      )}
      <footer className="flex items-center justify-between">
        <button onClick={() => (ctx ? send("stop") : start())}>
          {active ? "End voice" : "Start voice"} <small>Alt + Space</small>
        </button>
        <button
          onClick={() => {
            end();
            send("stop");
          }}
        >
          ■ Stop <small>Ctrl Alt X</small>
        </button>
      </footer>
    </main>
  );
}
createRoot(document.getElementById("app")!).render(<App />);
