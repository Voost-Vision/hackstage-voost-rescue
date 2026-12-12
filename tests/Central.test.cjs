const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { existsSync, mkdirSync, mkdtempSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
require("../web/mesh.js");

const root = join(__dirname, "..");
const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
const binary = name => existsSync(join(jdk, "bin", name)) ? join(jdk, "bin", name) : name;

test("Central BLE · două alerte, operatorul preia doar A în pauza legăturii", async t => {
  mkdirSync(join(root, "build"), { recursive: true });
  const classes = mkdtempSync(join(root, "build", "central-"));
  t.after(() => rmSync(classes, { recursive: true, force: true }));
  execFileSync(binary("javac"), [
    "--release", "8", "-encoding", "UTF-8", "-d", classes, "android/src/Frame.java",
    "android/src/CentralChannel.java", "tests/CentralTest.java"
  ], { cwd: root });
  const run = (...args) => execFileSync(binary("java"), [
    "-ea", "-cp", classes, "ro.voost.mesh.CentralTest", ...args.map(String)
  ], { encoding: "utf8" });
  t.diagnostic(run().trim());

  // Each hop recreates the Java channels. Only the endpoints keep their cases.
  const codes = [Mesh.newCode(0), Mesh.newCode(1)];
  const [a, b] = codes.map(code => new Mesh.Phone(code));
  const desk = new Mesh.Desk(codes);
  const alert = phone => desk.receive(phone.slot, run(phone.slot, 2, phone.slot, phone.outgoing()));
  const reply = (phone, packet) => phone.confirm(run(2, phone.slot, phone.slot, packet));

  await Promise.all([a.send(1, 0), b.send(1, 0)]);
  const first = await alert(a);
  const second = await alert(b);
  assert.equal(await reply(a, first), true);
  assert.equal(await reply(b, second), true);
  assert.equal(desk.take(a.state.id, a.slot), true);
  assert.equal(a.state.taken, null);
  assert.equal(b.state.taken, null);

  const taken = await alert(a);
  assert.equal(run(2, 1, 0, taken), ""); // A's notification on B's link
  assert.equal(await reply(b, await alert(b)), false);
  assert.equal(await reply(a, taken), true);
  assert.equal(await reply(a, first), false);
  assert.notEqual(a.state.taken, null);
  assert.notEqual(b.state.received, null);
  assert.equal(b.state.taken, null);
  assert.equal(desk.state.length, 2);
});
