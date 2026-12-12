import assert from "node:assert/strict";
import { makeLab, PHASES, profiles, SETUP } from "./simulate.mjs";
import { policies } from "./prototype.mjs";
import { printCsv, summarize } from "./report.mjs";

const raw = process.argv[2] === "--raw";
const run = await makeLab();
const rows = [];
for (const relays of [1, 2, 3]) {
  for (const [link, setupMs] of [["warm", 0], ["cold", SETUP]]) {
    for (const [scenario, profile] of Object.entries(profiles)) {
      for (const [variant, policy] of Object.entries(policies)) {
        const rounds = [];
        const group = { relays, link, scenario, variant };
        for (let phase = 0; phase < PHASES; phase++) {
          for (const selected of [0, 1]) {
            const row = await run({ relays, setupMs, profile, policy, selected, phase });
            rounds.push(row);
            if (raw) console.log(JSON.stringify({ ...group, ...row }));
          }
        }
        const metrics = summarize(rounds);
        rows.push({ ...group, ...metrics });
        assert.equal(metrics.cases, 2 * rounds.length);
        assert.equal(metrics.taken_n, rounds.length);
        if (profile.loss === "blackout") {
          assert.equal(metrics.receipt_n, 0);
          assert.equal(metrics.confirmed_n, 0);
        } else {
          assert.equal(metrics.receipt_n, 2 * rounds.length);
          assert.equal(metrics.confirmed_n, rounds.length);
        }
      }
    }
  }
}
if (!raw) printCsv(rows);
