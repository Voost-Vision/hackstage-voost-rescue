"use strict";

const { execFileSync, spawn } = require("node:child_process");
const { once } = require("node:events");
const { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } = require("node:fs");
const { homedir } = require("node:os");
const { join, resolve } = require("node:path");
const { createInterface } = require("node:readline");
const android = require("./android.cjs");

const repo = resolve(__dirname, "../../..");
const home = process.env.JAVA_HOME || join(homedir(), ".local/opt/jdk-17.0.21+9");
function tool(name) {
  const local = join(home, "bin", name);
  return existsSync(local) ? local : name;
}

function javaFiles(dir) {
  return readdirSync(dir).filter(name => name.endsWith(".java")).map(name => join(dir, name));
}

module.exports = function bridge() {
  const temp = mkdtempSync(join(__dirname, ".topology-"));
  const clean = () => rmSync(temp, { recursive: true, force: true });
  const radio = join(temp, "radio");
  const apps = join(temp, "apps");
  const compile = (...args) => execFileSync(tool("javac"),
    ["--release", "8", "-encoding", "UTF-8", ...args], { timeout: 30000, stdio: "inherit" });
  try {
    mkdirSync(radio);
    mkdirSync(apps);
    android(temp);
    compile("-d", radio, ...javaFiles(temp), ...javaFiles(join(__dirname, "radio")));
    const classes = ["Central", "CentralChannel", "RelayChoice", "Radio", "Frame", "BleRelay", "BleRelayProtocol"];
    compile("-cp", radio, "-d", apps, ...javaFiles(join(__dirname, "app")),
      join(repo, "chain/src/ChainService.java"), ...classes.map(c => join(repo, "android/src", c + ".java")));
  } catch (error) {
    clean();
    throw error;
  }

  const jvm = spawn(tool("java"), ["-Xmx192m", "-cp", radio, "sim.Driver", apps],
    { stdio: ["pipe", "pipe", "inherit"] });
  const output = createInterface({ input: jvm.stdout })[Symbol.asyncIterator]();
  const exit = once(jvm, "close");
  return {
    async step(...commands) {
      const limit = setTimeout(() => jvm.kill(), 10000);
      const events = [];
      try {
        jvm.stdin.write(commands.join(",") + "\n");
        for (;;) {
          const line = await output.next();
          if (line.done) throw new Error("Simulatorul Java s-a oprit");
          const [device, event, ...data] = line.value.split(" ");
          if (device === "end") return { time: Number(event), events };
          events.push({ device, event, data });
        }
      } finally {
        clearTimeout(limit);
      }
    },
    async close() {
      try {
        jvm.stdin.end();
        const [code, signal] = await exit;
        if (code !== 0) throw new Error("Simulator Java " + (signal || code));
      } finally {
        clean();
      }
    }
  };
};
