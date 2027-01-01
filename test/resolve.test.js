import { test } from "node:test";
import assert from "node:assert/strict";
import worker, { resolve } from "../src/index.js";

const CURL = "curl/8.5.0";
const PS = "Mozilla/5.0 (Windows NT; Windows NT 10.0; es-ES) WindowsPowerShell/5.1.26100";
const sh = (agent) => ({ agent, scriptFile: "install.sh" });
const ps1 = (agent) => ({ agent, scriptFile: "install.ps1" });

test("without an agent it is still Nexus", () => {
  assert.deepEqual(resolve("/", CURL), sh("nexus"));
  assert.deepEqual(resolve("/", PS), ps1("nexus"));
  assert.deepEqual(resolve("/linux", CURL), sh("nexus"));
  assert.deepEqual(resolve("/windows", PS), ps1("nexus"));
  assert.deepEqual(resolve("/windows", CURL), ps1("nexus"));
});

test("every agent has its own address", () => {
  for (const a of ["nexus", "oxipulse", "ferrosentry", "cromoforge", "cupraflow", "titanvault"]) {
    assert.deepEqual(resolve(`/${a}`, CURL), sh(a));
    assert.deepEqual(resolve(`/${a}/`, PS), ps1(a));
    assert.deepEqual(resolve(`/${a}/linux`, PS), sh(a));
    assert.deepEqual(resolve(`/${a}/windows`, CURL), ps1(a));
    assert.deepEqual(resolve(`/${a}/install.ps1`, CURL), ps1(a));
  }
  assert.deepEqual(resolve("/OxiPulse", CURL), sh("oxipulse"));
});

test("unknown paths are never an installer", () => {
  for (const p of ["/oxipulze", "/oxipulse/foo", "/oxipulse/linux/x", "/linux/oxipulse", "/constructor", "/oxipulse/toString"]) {
    assert.equal(resolve(p, CURL), null, p);
  }
});

test("errors are 404 and only contain a comment", async () => {
  const res = await worker.fetch(new Request("https://install.securyblack.com/nope"), {});
  assert.equal(res.status, 404);
  assert.match(await res.text(), /^# [^\n]*\n$/);
});

test("counts in the dataset of the agent", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response("echo ok\n"));
  const seen = [];
  const env = { INSTALLS_TITANVAULT: { writeDataPoint: (p) => seen.push(p) } };
  const req = new Request("https://install.securyblack.com/titanvault", { headers: { "User-Agent": CURL } });
  assert.equal(await (await worker.fetch(req, env)).text(), "echo ok\n");
  assert.deepEqual(seen[0].blobs, ["install.sh", "curl", "", "install.securyblack.com"]);
});
