// Run from the project root after npm run build. Never opens a real microphone or network session.
const { build } = require("esbuild");
const { _electron } = require("playwright-core");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
async function test() {
  const dir = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "scubadive-faults-"),
  );
  for (const f of ["ui.js", "style.css", "index.html", "preload.cjs"])
    fs.copyFileSync("dist/" + f, path.join(dir, f));
  await build({
    entryPoints: ["apps/desktop/main.ts"],
    outfile: path.join(dir, "main.cjs"),
    bundle: true,
    platform: "node",
    external: ["electron"],
    plugins: [
      {
        name: "faults",
        setup(b) {
          b.onResolve({ filter: /^@google\/genai$/ }, () => ({
            path: "fake",
            namespace: "test",
          }));
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            contents: `
 export const Type={},Modality={};
 export class GoogleGenAI{
 constructor({apiKey}){this.live={connect:async()=>{throw Error(apiKey==='limit'?'429 RESOURCE_EXHAUSTED':'offline')}}}
 }`,
          }));
        },
      },
    ],
  });
  const app = await _electron.launch({
    args: [
      path.join(dir, "main.cjs"),
      "--user-data-dir=" + path.join(dir, "profile"),
    ],
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(5000);
    await w.waitForSelector("form");
    await w.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw Error("no microphone");
      };
    });
    await w.locator("footer button").first().click();
    await w.getByText(/Microphone unavailable/).waitFor();
    console.log("PASS Microphone failure");
    await w.evaluate(() => window.dive.send("text", "https://example.com"));
    await w.getByText("Allow once").waitFor();
    await w.locator("footer button").last().click();
    await w.getByText(/Stopped\./).waitFor();
    assert.equal(await w.getByText("Allow once").count(), 0);
    console.log("PASS Stop cancels approval");
    for (const [key, re] of [
      ["offline", /Gemini unavailable/],
      ["limit", /Gemini quota reached/],
    ]) {
      await w.evaluate((k) => {
        window.dive.send("key", k);
        window.dive.send("start");
      }, key);
      await w.getByText(re).waitFor();
      console.log("PASS simulated", key);
    }
    await w.evaluate(() => window.dive.send("start"));
    await w.getByText(/Try again after reset/).waitFor();
    console.log("PASS quota lock");
  } finally {
    await app.close();
  }
}
test()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
