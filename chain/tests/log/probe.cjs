"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join, resolve } = require("node:path");
const { before, after } = require("node:test");

const root = resolve(__dirname, "../../..");
const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
let classes;

function run(tool, args, cwd, stage) {
  const path = join(jdk, "bin", tool);
  const proc = spawnSync(existsSync(path) ? path : tool, args,
    { cwd, timeout: 45000, killSignal: "SIGKILL", encoding: "utf8" });
  if (proc.error) throw proc.error;
  assert.equal(proc.status, 0, stage + " · " + (proc.signal || proc.stderr));
}

before(() => {
  classes = mkdtempSync(join(__dirname, ".log-"));
  const activity = readFileSync(join(root, "chain/src/ChainActivity.java"), "utf8");
  const show = activity.match(/^    private void showLog\(\) \{[\s\S]*?^    \}/m);
  assert.ok(show, "Nu am găsit metoda showLog din ChainActivity");
  const template = readFileSync(join(__dirname, "DialogProbe.java.in"), "utf8");
  const dialog = join(classes, "DialogProbe.java");
  writeFileSync(dialog, template.replace("    /* SHOW_LOG */", () => show[0]));
  run("javac", ["--release", "8", "-encoding", "UTF-8", "-d", classes, "-sourcepath", __dirname,
    join(root, "chain/src/TraceLog.java"), join(root, "android/src/Frame.java"), dialog, "LogProbe.java"],
  __dirname, "Compilare");
});
after(() => { if (classes) rmSync(classes, { recursive: true, force: true }); });

function tablet() {
  const dir = mkdtempSync(join(classes, "tablet-"));
  const read = name => readFileSync(join(dir, name));
  function start(action, ...packets) {
    run("java", ["-cp", classes, "ro.voost.mesh.LogProbe", action, ...packets], dir, action);
    return { data: read("export.jsonl"), recent: read("recent.txt").toString() };
  }
  return { dir, read, start };
}

function rows(data) {
  assert.ok(data.length, "Export gol");
  assert.equal(data.at(-1), 10, "Ultimul rând nu este terminat cu LF");
  const lines = new TextDecoder("utf-8", { fatal: true }).decode(data).slice(0, -1).split("\n");
  return lines.map((line, i) => {
    try { return JSON.parse(line); }
    catch { assert.fail("JSONL incomplet sau invalid la rândul " + (i + 1)); }
  });
}

module.exports = { tablet, rows };
