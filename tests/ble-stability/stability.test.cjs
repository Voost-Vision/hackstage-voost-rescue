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

for (const [mode, title] of Object.entries({
  transient: "API 33 · ocupat o dată la abonare, înregistrare ori unul dintre cele opt fragmente",
  refused: "refuz definitiv, permisiuni, callback de eroare, roluri vechi și API 31",
  deadline: "ocupat repetat, callback lipsă la 12 s și revenire prin alt releu",
  disconnect: "închidere sau pierdere în pauză, scanare temporizată și același releu",
  renew: "SOS și poziție alternante, reabonare și fragment refuzate pe rând",
  alternative: "numai verdictul pentru slotul corect anulează schimbarea între cadre",
  cold: "pornire la rece · identificatori noi și eșecuri după 5 s, 100 ms și 6 s pe A și B",
  fallback: "pornire la rece · prioritatea alternativei, lipsa callbackului, limita de 30 s și închiderea",
  rediscovery: "o singură decalare la B între două înregistrări, cu prioritate pentru alternativa recentă",
  rotated: "după primirea unui ready, două eșecuri la identificatori noi decalează numai B"
})) test(title, () => {
  execFileSync(tool("java"), [...args, mode], { stdio: "inherit" });
});
