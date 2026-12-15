export const actions = [
  "open",
  "read",
  "click",
  "fill",
  "look",
  "launch",
  "inspect",
  "select",
  "type",
] as const;
export type Action = {
  op: (typeof actions)[number];
  target?: string;
  text?: string;
};
export function validate(a: Action) {
  if (!a || !actions.includes(a.op)) throw Error("Unknown action");
  const { target = "", text = "" } = a;
  if (
    typeof target !== "string" ||
    typeof text !== "string" ||
    target.length > 2048 ||
    text.startsWith("-") ||
    text.length > 3000 ||
    /[\0]/.test(target + text)
  )
    throw Error("Invalid input");
  if (a.op === "open") {
    const u = new URL(target);
    if (u.protocol !== "https:" || u.username || u.password)
      throw Error("Use HTTPS without credentials");
  }
  if (["click", "fill"].includes(a.op) && !/^e\d+$/.test(target))
    throw Error("Read page first");
  if (["select", "type"].includes(a.op) && !/^@s[a-z0-9]+:e\d+$/.test(target))
    throw Error("Inspect app first");
  if (
    ["launch", "inspect"].includes(a.op) &&
    !["notepad", "calc"].includes(target)
  )
    throw Error("Choose notepad or calc");
  return a;
}

export const quota = (s: string) => /429|quota|resource.exhausted/i.test(s);
export const local = (s: string): Action | undefined => {
  const m = /^(?:open |launch )?(notepad|calculator|calc)[.!]?$/i.exec(
    s.trim(),
  );
  if (m)
    return {
      op: "launch",
      target: m[1].toLowerCase() === "notepad" ? "notepad" : "calc",
    };
  if (/^https:\/\//i.test(s)) return { op: "open", target: s };
  if (s === "read") return { op: "read" };
  if (s === "inspect") return { op: "inspect", target: "notepad" };
};
