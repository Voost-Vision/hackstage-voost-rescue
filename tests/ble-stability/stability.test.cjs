"use strict";

const { before, after, test } = require("node:test");
const { execFileSync } = require("node:child_process");
const { existsSync, mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const android = require("../RelayChoiceAndroid.cjs");

const root = join(__dirname, "../..");
const jdk = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
const tool = name => existsSync(join(jdk, "bin", name)) ? join(jdk, "bin", name) : name;
const classes = mkdtempSync(join(__dirname, ".classes-"));
const args = ["-ea", "-cp", classes, "ro.voost.mesh.Stability"];
after(() => rmSync(classes, { recursive: true, force: true }));

before(() => {
  let central = "android/src/Central.java";
  const ref = process.env.BLE_CENTRAL_REF;
  if (ref) {
    const git = (...options) => execFileSync("git", options, { cwd: root, encoding: "utf8" });
    const sha = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}").trim();
    console.log("Central.java din " + sha);
    central = join(classes, "Central.java");
    writeFileSync(central, git("show", sha + ":android/src/Central.java"));
  }
  execFileSync(tool("javac"), [
    "--release", "8", "-encoding", "UTF-8", "-d", classes, ...android(classes),
    ...["Frame", "Radio", "RelayChoice", "CentralChannel", "BleRelayProtocol"]
      .map(name => "android/src/" + name + ".java"),
    central, join(__dirname, "Stability.java")
  ], { cwd: root, stdio: "inherit" });
});

test("API 33 · ocupat o dată la abonare, înregistrare ori unul dintre cele opt fragmente", () => {
  execFileSync(tool("java"), [...args, "transient"], { stdio: "inherit" });
});
