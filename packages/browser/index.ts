import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { cli } from "../core/process";
import { Action } from "../core";
export function browser(bin: string, dir: string, session = "scubadive") {
  const exe = [
    process.env.ProgramFiles + "\\Google\\Chrome\\Application\\chrome.exe",
    process.env["ProgramFiles(x86)"] +
      "\\Microsoft\\Edge\\Application\\msedge.exe",
  ].find(existsSync);
  const flags = [
    "--session",
    session,
    "--json",
    "--headed",
    "--profile",
    join(dir, "chrome"),
    ...(exe ? ["--executable-path", exe] : []),
  ];
  let refs: any = {},
    url = "";
  return async (
    a: Action,
    signal: AbortSignal,
    approve: (s: string) => Promise<void>,
  ) => {
    const call = (...args: string[]) =>
      cli(bin, "agent-browser", [...flags, ...args], signal);
    const id = a.target || "";
    if (a.op === "open") {
      await approve("Open " + id);
      await call("open", id);
    }
    if (a.op === "look") {
      await approve("Share a screenshot of the dedicated browser with Gemini?");
      const path = join(dir, "frame.jpg");
      try {
        await call("screenshot", path);
        return {
          image: readFileSync(path, "base64"),
          summary: "Browser image captured",
        };
      } finally {
        if (existsSync(path)) unlinkSync(path);
      }
    }
    if (a.op === "click" || a.op === "fill") {
      const r = refs[id];
      if (!r) throw Error("Read the page again");
      await call("highlight", "@" + id);
      await approve([a.op, r.role, r.name, url, a.text].join(" ").trim());
      if (
        (await call("get", "url")).url !== url ||
        JSON.stringify((await call("snapshot")).refs?.[id]) !==
          JSON.stringify(r)
      )
        throw Error("Page changed");
      await call(a.op, "@" + id, ...(a.op === "fill" ? [a.text || ""] : []));
    }
    url = (await call("get", "url")).url;
    const result = await call("snapshot");
    refs = result.refs || {};
    return { summary: url + "\n" + result.snapshot.slice(0, 5500) };
  };
}
