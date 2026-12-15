import { execFileSync, spawn } from "node:child_process";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { cli } from "../core/process";
import { Action } from "../core";
export function desktop(bin: string, dir: string) {
  const home = join(dir, "agent");
  mkdirSync(home, { recursive: true });
  const system = join(process.env.SystemRoot!, "System32");
  const sid = execFileSync(
    join(system, "whoami.exe"),
    ["/user", "/fo", "csv", "/nh"],
    { windowsHide: true, encoding: "utf8" },
  ).match(/S-1-[0-9-]+/)![0];
  execFileSync(
    join(system, "icacls.exe"),
    [home, "/inheritance:r", "/grant:r", "*" + sid + ":(OI)(CI)F"],
    { windowsHide: true },
  );
  const env = { ...process.env, AGENT_DESKTOP_HOME: home };
  let win: any,
    controls = new Map<string, string>();
  return async (
    a: Action,
    signal: AbortSignal,
    approve: (s: string) => Promise<void>,
  ) => {
    const call = (...args: string[]) =>
      cli(bin, "agent-desktop", args, signal, env);
    const id = a.target || "";
    const windows = () => call("list-windows");
    if (a.op === "launch") {
      signal.throwIfAborted();
      const child = spawn(join(system, id + ".exe"), [], {
        detached: true,
        stdio: "ignore",
      });
      await new Promise<void>((resolve, reject) => {
        child.once("spawn", resolve);
        child.once("error", reject);
      });
      child.unref();
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 250));
        if ((await windows()).some((w: any) => matches(w, id)))
          return { summary: id + " window available" };
      }
      throw Error("Launch requested. Window not verified.");
    }
    if (a.op === "inspect") {
      win = (await windows()).find((w: any) => matches(w, id));
      if (!win) throw Error("Open the app first");
      await approve("Inspect visible controls in " + win.title + "?");
    } else {
      if (!controls.has(id) || !win) throw Error("Inspect the window again");
      await approve(
        [a.op, controls.get(id), "in", win.title, a.text].join(" "),
      );
      if (
        !(await windows()).some(
          (w: any) =>
            w.id === win.id && w.pid === win.pid && w.title === win.title,
        )
      )
        throw Error("Window changed");
      const action = await call(
        a.op === "type" ? "type" : "click",
        id,
        ...(a.op === "type" ? [a.text || "", "--headed"] : []),
      );
      if (
        a.op === "type" &&
        action.disposition?.delivery !== "delivered_verified"
      )
        throw Error("Typing unverified. Check the window.");
    }
    controls.clear();
    const shot = await call("snapshot", "--window-id", win.id, "-i");
    function visit(n: any) {
      if (n.ref_id)
        controls.set(n.ref_id, [n.role, n.name].join(" ").slice(0, 100));
      n.children?.forEach(visit);
    }
    for (const root of [shot.tree].flat()) visit(root);
    return {
      summary:
        win.title +
        "\n" +
        Array.from(controls, (entry) => entry.join(" "))
          .join("\n")
          .slice(0, 4500),
    };
  };
}
function matches(w: any, id: string) {
  return (
    w.visible &&
    (id === "notepad"
      ? /^notepad\.exe$/i
      : /^(calculatorapp|calculator|calc)\.exe$/i
    ).test(w.app_name)
  );
}
