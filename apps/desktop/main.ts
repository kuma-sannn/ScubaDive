import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  safeStorage,
  session,
} from "electron";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { browser } from "../../packages/browser";
import { desktop } from "../../packages/desktop-agent";
import { Action, local, validate, quota } from "../../packages/core";
import { connect } from "../../packages/voice";
app.setName("ScubaDive");
if (!app.requestSingleInstanceLock()) app.quit();
else
  app
    .whenReady()
    .then(async () => {
      const dir = app.getPath("userData"),
        bin = join(app.isPackaged ? process.resourcesPath : __dirname, "bin");
      const db = new DatabaseSync(join(dir, "preferences.db"));
      db.exec(
        "CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY, token BLOB)",
      );
      const web = browser(bin, dir),
        pc = desktop(bin, dir);
      const w = new BrowserWindow({
        width: 464,
        height: 416,
        transparent: true,
        frame: false,
        resizable: false,
        alwaysOnTop: true,
        webPreferences: {
          preload: join(__dirname, "preload.cjs"),
          sandbox: true,
          contextIsolation: true,
        },
      });
      const send = (op: string, v?: any) => {
        if (!w.isDestroyed()) w.webContents.send("event", op, v);
      };
      const message = (v: string) => send("message", v);
      const status = (v: string) => send("status", v);
      let epoch = 0,
        busy: AbortController | undefined,
        sessionLive: Awaited<ReturnType<typeof connect>> | undefined;
      let prompt: { id: number; resolve: (ok: boolean) => void } | undefined,
        count = 0,
        blocked = false;
      function interrupt() {
        busy?.abort();
        busy = undefined;
        prompt?.resolve(false);
        prompt = undefined;
        send("confirm", null);
      }
      function stop() {
        epoch++;
        interrupt();
        sessionLive?.close();
        sessionLive = undefined;
        send("end");
        status("Ready");
        message("Stopped. Check any action already in progress.");
      }
      async function run(a: Action) {
        validate(a);
        if (busy) throw Error("Wait for the current action");
        const task = (busy = new AbortController());
        status("Working");
        const approve = async (label: string) => {
          task.signal.throwIfAborted();
          const id = ++count;
          const ok = await new Promise<boolean>((resolve) => {
            prompt = { id, resolve };
            send("confirm", { id, label });
          });
          task.signal.throwIfAborted();
          if (!ok) throw Error("Denied");
        };
        try {
          const result = await (
            ["open", "look", "read", "click", "fill"].includes(a.op) ? web : pc
          )(a, task.signal, approve);
          task.signal.throwIfAborted();
          message(result.summary);
          return result;
        } finally {
          if (task === busy) {
            busy = undefined;
            status(sessionLive ? "Listening" : "Ready");
          }
        }
      }
      async function start() {
        if (blocked) {
          stop();
          message("Quota reached. Try again after reset.");
          return;
        }
        const row = db.prepare("SELECT token FROM settings WHERE id=1").get();
        if (!row) {
          stop();
          send("setup");
          return;
        }
        const id = ++epoch;
        status("Connecting");
        const current = () => id === epoch;
        const fail = (reason: string) => {
          if (!current()) return;
          blocked = quota(String(reason));
          stop();
          message(
            blocked
              ? "Gemini quota reached. No paid fallback."
              : "Gemini unavailable. Check connection, key and model access.",
          );
        };
        try {
          const s = await connect(
            safeStorage.decryptString(Buffer.from(row.token as Uint8Array)),
            current,
            send,
            run,
            interrupt,
            fail,
          );
          if (!current()) {
            s.close();
            return;
          }
          sessionLive = s;
          send("online");
          status("Listening");
          message("Voice active. Say “open Notepad”.");
        } catch (e) {
          fail(String(e));
        }
      }
      ipcMain.on("cmd", async (e, op, v) => {
        if (e.sender !== w.webContents) return;
        const id = epoch;
        try {
          if (op === "start") return await start();
          if (op === "micError") {
            stop();
            message("Microphone unavailable. Check Windows privacy settings.");
          }
          if (op === "stop") stop();
          if (op === "quit") w.close();
          if (op === "min") w.minimize();
          if (op === "key") {
            stop();
            if (v)
              db.prepare("INSERT OR REPLACE INTO settings VALUES(1,?)").run(
                safeStorage.encryptString(v),
              );
            else db.exec("DELETE FROM settings");
            message(
              v
                ? "Key stored on this PC. Start voice when ready."
                : "Key removed.",
            );
          }
          if (op === "answer" && prompt && prompt.id === v[0]) {
            prompt.resolve(v[1] === true);
            prompt = undefined;
            send("confirm", null);
          }
          if (op === "audio")
            sessionLive?.sendRealtimeInput({
              audio: {
                data: Buffer.from(v).toString("base64"),
                mimeType: "audio/pcm;rate=16000",
              },
            });
          if (op === "text") {
            const action = local(v);
            if (v.toLowerCase() === "send link to notepad") {
              const page = await run({ op: "read" });
              const link = page.summary.split("\n")[0];
              validate({ op: "open", target: link });
              const controls = await run({ op: "inspect", target: "notepad" });
              const ref = controls.summary.match(/(@s\w+:e\d+) textfield/)?.[1];
              if (!ref) throw Error("No Notepad editor found");
              await run({ op: "type", target: ref, text: link });
              message("Link entered in Notepad.");
            } else if (action) await run(action);
            else if (sessionLive) sessionLive.sendRealtimeInput({ text: v });
            else
              message(
                "Start voice for natural language, or try open notepad, open calculator, inspect, read, send link to notepad, or an HTTPS URL.",
              );
          }
        } catch (err) {
          if (id === epoch)
            message(err instanceof Error ? err.message : "Command failed");
        }
      });
      session.defaultSession.setPermissionRequestHandler((wc, p, cb, details) =>
        cb(
          wc === w.webContents &&
            p === "media" &&
            "mediaTypes" in details &&
            details.mediaTypes?.join() === "audio",
        ),
      );
      w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      w.webContents.on("will-navigate", (e) => e.preventDefault());
      w.on("close", () => {
        stop();
        globalShortcut.unregisterAll();
        db.close();
      });
      await w.loadFile(join(__dirname, "index.html"));
      const toggle = () => {
        w.show();
        send("toggle");
      };
      if (process.argv.includes("--setup")) send("setup");
      if (!globalShortcut.register("Alt+Space", toggle))
        message("Alt+Space unavailable. Use Start voice.");
      if (!globalShortcut.register("Control+Alt+X", stop))
        message("Stop shortcut unavailable. Use Stop.");
      app.on("second-instance", () => w.show());
    })
    .catch((e) => {
      console.error(e);
      app.quit();
    });
app.on("window-all-closed", () => app.quit());
