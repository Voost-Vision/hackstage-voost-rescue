import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Test the exact script embedded in the portable page.
const html = readFileSync(new URL("index.html", import.meta.url), "utf8");
const source = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const { discover, itinerary } = runInNewContext(source + "\n({ discover, itinerary })");
const orders = ["123","132","213","231","312","321"];
const pairs = ["01","02","03","12","13","23"];

test("6 așezări × 64 de seturi de legături × (3 capete automate + ordine fixă)", () => {
  // Independent oracle: enumerate all simple paths instead of propagating announcements.
  for (const code of orders) {
    const order = [0, ...[...code].map(Number)];
    for (let mask = 0; mask < 64; mask++) {
      const links = new Set(pairs.filter((_, i) => mask & (1 << i)));
      const connected = (a,b) => links.has([order.indexOf(a),order.indexOf(b)].sort().join(""));
      const valid = path => path.slice(1).every((id,i) => connected(path[i],id));
      for (const end of [1,2,3,0]) {
        const fixed = !end;
        const { cap, paths, route } = discover({ order, links, end: end || 1, fixed });
        const context = [code, mask, end].join("/");
        assert.equal(cap, end || 3, context);
        for (const start of order) {
          const candidates = fixed ? ["0123".slice(start)] :
            orders.map(p => (start ? "" : "0") + p).filter(p => p[0] == start)
              .map(p => p.slice(0, p.indexOf(cap) + 1));
          const options = candidates.map(p => [...p].map(Number)).filter(valid);
          const chosen = Array.from(paths.get(start) ?? []);
          if (!options.length) {
            assert.equal(paths.has(start), false, context);
          } else {
            assert.ok(options.some(p => p.join() === chosen.join()), context);
            assert.equal(chosen.length, Math.min(...options.map(p => p.length)), context);
            if (chosen.length > 1) {
              assert.deepEqual(chosen.slice(1), Array.from(paths.get(chosen[1])), context);
            }
          }
        }
        assert.deepEqual(Array.from(route), Array.from(paths.get(0) ?? []), context);
      }
    }
  }
});

test("Când două căi sunt la fel de scurte contează ordinea desenată, indiferent de ordinea activării", () => {
  for (const code of orders) {
    const order = [0,...[...code].map(Number)];
    const set = ["01","13","02","23"];
    for (const links of [new Set(set), new Set(set.reverse())]) {
      const { route } = discover({ order, end: order[3], links });
      assert.deepEqual(Array.from(route), [0,order[1],order[3]]);
    }
  }
});

test("Cererea și răspunsul merg pe aceeași ramură, cu retur dublu numai la ecou", () => {
  for (const code of orders) {
    for (const length of [0,1,2,3]) {
      const route = length ? [0,...[...code.slice(0,length)].map(Number)] : [];
      for (const ip of [false,true]) for (const silent of [false,true]) {
        const steps = Array.from(itinerary(route, { ip, silent }));
        const back = route.toReversed();
        const request = ip ? [...route,4] : [...route,...back.slice(1)];
        const reply = ip ? [4,...back] : request;
        const track = (path, response) => path.slice(1).map((id,i) => [path[i],id,response]);
        const expected = [...track(request,false), ...silent ? [] : track(reply,true)];
        assert.deepEqual(steps.map(s => [s.from,s.to,s.reply]), expected);
      }
    }
  }
});
