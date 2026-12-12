// Exercițiu de laborator. Consola adevărată și două dispozitive ADB.
// Niciun cod de participant, identificator USB sau pachet nu se scrie în raport.
import { execFileSync, spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";
import { openSimulator } from "../ui/chrome.mjs";

const ids = [process.env.MOTOROLA, process.env.SUNMI];
if (ids.some(id => !id) || ids[0] === ids[1]) throw new Error("Definește MOTOROLA și SUNMI.");
const role = s => s ? "B" : "A";
const active = [false, false];
const cleanups = [];
const start = performance.now();

function log(text) {
  console.log((0.001 * (performance.now() - start)).toFixed(2) + " s · " + text);
}
function adb(slot, ...args) {
  try {
    return execFileSync("adb", ["-s", ids[slot], ...args], {
      encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 10000
    });
  } catch {
    throw new Error("Nu am putut comunica prin ADB cu " + role(slot));
  }
}
function inApp(slot) {
  if (!/mCurrentFocus=.*ro\.voost\.mesh\//.test(adb(slot, "shell", "dumpsys", "window"))) {
    throw new Error("Voost trebuie să fie în prim-plan pe " + role(slot));
  }
}
const service = spawn("python3", ["-B", "network/server.py", "--port", "0", "--console-port", "0"],
  { stdio: ["ignore", "pipe", "inherit"] });
const lines = createInterface({ input: service.stdout });
const addresses = [];
const cli = createInterface({ input: process.stdin });
// Start listening before Chrome is ready, including for a piped smoke test.
const commands = cli[Symbol.asyncIterator]();
const stop = () => cli.close();
process.once("SIGINT", stop);
process.once("SIGTERM", stop);
const devicePort = "tcp:18787";
const endpoint = "http://127.0.0.1:18787";

function wire(slot, enabled) {
  if (active[slot] === enabled) return;
  if (enabled) adb(slot, "reverse", "--no-rebind", devicePort, "tcp:" + addresses[1].port);
  else adb(slot, "reverse", "--remove", devicePort);
  active[slot] = enabled;
  log("USB " + role(slot) + (enabled ? " disponibil" : " întrerupt"));
}

try {
  for await (const line of lines) {
    const url = new URL(line.match(/http:\/\/127\.0\.0\.1:[0-9]+/)[0]);
    addresses.push(url);
    if (addresses.length === 2) break;
  }
  if (addresses.length !== 2) throw new Error("Stația nu a pornit.");
  const screen = await openSimulator({ after: cb => cleanups.push(cb) },
    { width: 1366, height: 768, mobile: false }, addresses[0].href);
  for (let i = 0; i < 50; i++) {
    if (await screen.evaluate(() => document.getElementById("code1").textContent.length === 19)) break;
    await pause(100);
  }
  if (!await screen.evaluate(() => ["code0", "code1"].every(id =>
    document.getElementById(id).textContent.length === 19))) throw new Error("Consola nu este pregătită.");
  let last = "";
  async function show() {
    const status = await screen.evaluate(() => ({
      cases: [...document.querySelectorAll("article.case")].map(c => [
        c.querySelector("h3").textContent.slice(4, 5), c.classList.contains("taken"),
        c.querySelector(".fine").textContent, c.querySelector(".location").textContent,
        c.classList.contains("taken") ? c.querySelector(".good").textContent : null
      ]),
      totals: document.getElementById("totals").textContent,
      error: Boolean(document.getElementById("error").textContent)
    }));
    const current = JSON.stringify(status);
    if (last !== current) {
      log(current);
      last = current;
    }
  }
  await show();
  log("Stație pe loopback · comenzi cu A/B · code, address, connect, disconnect, take, show, save, quit");
  const timer = setInterval(() => show().catch(() => cli.close()), 500);
  cleanups.push(() => clearInterval(timer));
  for await (const input of commands) {
    const line = input.trim();
    if (line === "quit") break;
    try {
      if (line === "show") { last = ""; await show(); continue; }
      if (line === "save") {
        if (!await screen.evaluate(() => ["code0", "code1"].every(id =>
          document.getElementById(id)?.closest("details")?.open === false))) {
          throw new Error("Închide codurile înainte de captură.");
        }
        await mkdir("build", { recursive: true });
        await writeFile("build/station.png", await screen.capture());
        log("Captură locală a consolei, codurile pliate.");
        continue;
      }
      if (!/^(code|address|connect|disconnect|take) [AB]$/.test(line)) {
        log("Comandă necunoscută.");
        continue;
      }
      const [action, letter] = line.split(" ");
      const slot = Number(letter === "B");
      if (action === "connect" || action === "disconnect") {
        wire(slot, action === "connect");
      } else if (action === "take") {
        const accepted = await screen.evaluate(label => {
          const button = [...document.querySelectorAll("article.case button")]
            .find(b => b.textContent.startsWith("Preiau cazul " + label));
          button?.click();
          return Boolean(button);
        }, letter);
        log(accepted ? "Operatorul a preluat " + letter : "Caz indisponibil");
      } else {
        inApp(slot);
        let value = endpoint;
        if (action === "code") {
          value = await screen.evaluate(index => document.getElementById("code" + index)
            .textContent.replace(/\s/g, ""), slot);
          if (!/^[12]\d{15}$/.test(value)) throw new Error("Lipsește codul rundei.");
        }
        adb(slot, "shell", "input", "text", value);
        log((action === "code" ? "Cod de exercițiu introdus" : "Adresă de probă introdusă") + " pe " + letter);
      }
    } catch (error) {
      log(error.message);
    }
  }
} finally {
  for (const slot of [0, 1]) {
    try { wire(slot, false); } catch { log("Verifică portul de probă " + devicePort); }
  }
  service.kill();
  for (const cleanup of cleanups.reverse()) await cleanup();
  cli.close();
}
