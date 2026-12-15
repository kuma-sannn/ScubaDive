import test from "node:test";
import assert from "node:assert/strict";
import { validate, local, quota } from "../packages/core";
test("allowlisted native launches only", () => {
  assert.equal(local("Open Calculator")?.target, "calc");
  assert.equal(local("powershell"), undefined);
  assert.throws(() => validate({ op: "launch", target: "cmd" }));
});
test("invalid locations and arguments rejected", () => {
  for (const target of [
    "file:///boot",
    "javascript:alert(1)",
    "https://me:pw@example.org",
    "--help",
  ])
    assert.throws(() => validate({ op: "open", target }));
  assert.throws(() => validate({ op: "click", target: "--debug" }));
  assert.throws(() => validate({ op: "type", target: "e1" }));
  assert.throws(() =>
    validate({ op: "type", target: "@s1:e1", text: "--help" }),
  );
});
test("quota is distinguished from connection failure", () => {
  for (const s of ["429", "Quota exceeded", "RESOURCE_EXHAUSTED"])
    assert.ok(quota(s));
  assert.equal(quota("offline"), false);
});
test("transfer command validates a secure URL", () => {
  assert.equal(validate(local("https://example.org")!).op, "open");
  assert.throws(() => validate({ op: "open", target: "http://example.org" }));
});
