"use strict";

const assert = require("node:assert/strict");
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  rmSync, symlinkSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

// The topology bridge resolves sources relative to itself. Give it a private
// driver and point it back to the original product and Android doubles.
module.exports = function radio() {
  const temp = mkdtempSync(join(__dirname, ".moving-"));
  const clean = () => rmSync(temp, { recursive: true, force: true });
  const base = join(__dirname, "../topology");
  const work = join(temp, "chain/tests/topology");
  const radioDir = join(work, "radio");
  try {
    mkdirSync(radioDir, { recursive: true });
    mkdirSync(join(temp, "android"));
    symlinkSync(join(__dirname, "../../../android/src"), join(temp, "android/src"));
    symlinkSync(join(__dirname, "../../src"), join(temp, "chain/src"));
    for (const name of ["app", "android.cjs"]) symlinkSync(join(base, name), join(work, name));
    copyFileSync(join(base, "bridge.cjs"), join(work, "bridge.cjs"));
    for (const file of readdirSync(join(base, "radio"))) {
      if (file !== "Driver.java") symlinkSync(join(base, "radio", file), join(radioDir, file));
    }
    symlinkSync(join(__dirname, "../path-quality/Mobility.java"), join(radioDir, "Mobility.java"));

    let driver = readFileSync(join(base, "radio/Driver.java"), "utf8");
    function replace(anchor, body) {
      assert.equal(driver.split(anchor).length, 2, "Verifică Driver.java la " + anchor);
      driver = driver.replace(anchor, body);
    }
    // All five instances run API 33. Remove the fixed graph before startup.
    replace('"LMR".contains(name) ? 25 : 33', "33");
    replace('case "start":', `
                case "edge":
                    android.bluetooth.Mobility.update(device, devices.get(cmd[2]), Integer.parseInt(cmd[3]));
                    break;
                case "start":`);
    writeFileSync(join(radioDir, "Driver.java"), driver);
    const lab = require(join(work, "bridge.cjs"))();
    return {
      step: lab.step,
      async close() {
        try { await lab.close(); } finally { clean(); }
      }
    };
  } catch (error) {
    clean();
    throw error;
  }
};
