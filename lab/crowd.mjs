import { pathToFileURL } from "node:url";
import "./network.js";

const { wave, advance, random } = LabNetwork;
const station = "O";

// Every tenth person sends one alert. Only people at most two Bluetooth hops
// from that origin can form a path to the internet in this ring.
function sector(people, origin) {
  const graph = { [station]: [] };
  const local = [];
  for (let offset = -4; offset <= 4; offset++) {
    const id = (origin + offset + people.length) % people.length;
    if (people[id].app) {
      graph[id] = [];
      local.push({ id, offset });
    }
  }
  for (const { id, offset } of local) {
    for (const other of local) {
      if (id !== other.id && Math.abs(offset - other.offset) <= 2) {
        graph[id].push({ from: id, to: other.id, via: "Bluetooth" });
      }
    }
    if (people[id].internet) {
      graph[id].push({ from: id, to: station, via: "Internet" });
      graph[station].push({ from: station, to: id, via: "Internet" });
    }
  }
  return graph;
}

export function crowd(size, { seed = 42, loss = 20, apps = 50, ticks = 12, capacity = 20 } = {}, observe) {
  if (![1000, 2000].includes(size) ||
      ![seed, loss, apps, ticks, capacity].every(n => Number.isSafeInteger(n) && n >= 0) ||
      seed > 4294967295 || loss > 100 || apps > 100 || ticks < 1) {
    throw new RangeError("Verifică parametrii întregi pentru mulțime, seed, procente, pași și capacitate.");
  }
  const distribution = { seed };
  const stream = { seed: (seed ^ 0x98765432) >>> 0 };
  const people = Array.from({ length: size }, (_, id) => {
    const participant = id % 10 === 0;
    const app = participant || random(distribution) * 100 < apps;
    const internet = random(distribution) < 0.25 && !participant;
    return { app, internet, participant };
  });
  const sessions = [];
  for (let origin = 0; origin < size; origin += 10) {
    sessions.push({ origin, graph: sector(people, origin), batch: wave(origin), received: false });
  }
  const stats = {
    size, seed, loss, apps, ticks, capacity, withoutApp: people.filter(p => !p.app).length,
    alerts: sessions.length, cases: 0, confirmed: 0, copiesAtDesk: 0, attempts: 0, lost: 0,
    deferred: 0, forwarded: 0, forwardedWithoutApp: 0,
  };

  for (let t = 0; t < ticks; t++) {
    let budget = capacity;
    for (let i = 0; i < sessions.length; i++) {
      const session = sessions[(i + t * capacity) % sessions.length];
      if (!session.batch) continue;
      const target = session.received ? session.origin : station;
      const events = advance(session.batch, session.graph, target, edge => {
        if (edge.to === station || edge.from === station) {
          if (!budget) {
            stats.deferred++;
            return "deferred";
          }
          budget--;
        }
        stats.attempts++;
        if (edge.from !== station && edge.from !== session.origin) {
          stats.forwarded++;
          if (!people[edge.from].app) stats.forwardedWithoutApp++;
        }
        if (observe) observe(edge, people);
        if (random(stream) * 100 < loss) {
          stats.lost++;
          return "lost";
        }
        return "sent";
      });
      const arrivals = events.filter(event => event.result === "arrived").length;
      if (!arrivals) continue;
      if (session.received) {
        stats.confirmed++;
        session.batch = null;
      } else {
        stats.cases++;
        stats.copiesAtDesk += arrivals - 1;
        session.received = true;
        session.batch = wave(station);
      }
    }
  }
  return { ...stats, unconfirmed: stats.alerts - stats.confirmed };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = {};
  for (const arg of process.argv.slice(2)) {
    const match = /^--(seed|apps|loss|ticks|capacity)=(\d+)$/.exec(arg);
    if (!match) throw new Error("Folosește --seed=42 --apps=50 --loss=20 --ticks=12 --capacity=20");
    args[match[1]] = Number(match[2]);
  }
  for (const size of [1000, 2000]) console.log(JSON.stringify(crowd(size, args)));
}
