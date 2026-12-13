import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readRound } from '../report.mjs'

const absent = {
  round: 1, warm: 0, pick: 0, result: 1, phase: 1, timeout_ms: 5000,
  observed_ms: 5000, link_ms: -1, mask: -1, rssi_scan: 127, rssi_link: 127,
  sentA_ms: -1, sentB_ms: -1, deskA_ms: -1, deskB_ms: -1,
  receiptA_ms: -1, receiptB_ms: -1, action_ms: -1, reaction_ms: -1,
  takenA_ms: -1, takenB_ms: -1, return_ms: -1, cases: 0, receipts: 0, taken: 0,
  writes: 0, returns: 0, rejected: 0, duplicates: 0
}
const a = {
  ...absent, result: 0, phase: 9, observed_ms: 1200, link_ms: 200, mask: 7,
  rssi_scan: -55, rssi_link: -57, sentA_ms: 201, sentB_ms: 310, deskA_ms: 400, deskB_ms: 510,
  receiptA_ms: 600, receiptB_ms: 700, action_ms: 1000, reaction_ms: 300, takenA_ms: 1200,
  return_ms: 200, cases: 2, receipts: 2, taken: 1, writes: 20, returns: 5
}
const b = { ...a, round: 2, warm: 1, pick: 1, link_ms: 0, rssi_scan: 127, takenA_ms: -1, takenB_ms: 1200 }
const read = (row, index = 0, which = 'A') => readRound(JSON.stringify(row), index, which, 5000)
assert.equal(read(absent).result, 'releu neobservat')
assert.equal(read(absent).a, 'Fără confirmare')
assert.equal(read(absent).b, 'Fără confirmare')
assert.equal(read({ ...absent, result: 2, phase: 0, observed_ms: 200 }).result, 'permisiune refuzată')
assert.equal(read(a).a, 'Alertă preluată')
assert.equal(read(a).b, 'Alertă primită')
assert.equal(read(b, 1, 'B').a, 'Alertă primită')
assert.equal(read(b, 1, 'B').b, 'Alertă preluată')
const lost = { ...a, result: 1, phase: 8, observed_ms: 5000, takenA_ms: -1, taken: 0, returns: 4, return_ms: -1 }
assert.equal(read(lost).a, 'Alertă primită')
assert.equal(read(lost).b, 'Alertă primită')
for (const bad of [{}, { ...absent, observed_ms: 4999 }, { ...absent, writes: 1 },
  { ...a, extra: 1 }, { ...a, return_ms: '200' }, { ...a, writes: 19 },
  { ...a, takenB_ms: 1200 }, { ...a, takenA_ms: -1, takenB_ms: 1200 }, { ...lost, result: 0 }]) {
  assert.throws(() => read(bad))
}
assert.throws(() => readRound('', 0, 'A', 5000))
assert.throws(() => read(a, 0, 'B'))

// Keep the Linux fixtures aligned with the actual Mac fields and lab-only services.
const swift = readFileSync('main.swift', 'utf8')
const dictionary = swift.split('let values: [String: Int] = [')[1].split(']')[0]
assert.deepEqual([...dictionary.matchAll(/"(\w+)":/g)].map(m => m[1]).sort(), Object.keys(absent).sort())
const uuids = text => [...text.matchAll(/"([\da-f-]{36})"/g)].map(m => m[1])
assert.deepEqual(uuids(swift), uuids(readFileSync('../ble-hop/src/Ble.java', 'utf8')).slice(0, 3))
assert.match(swift, /Data\(\[0xf0, 4\]\)/)
console.log('OK · jurnal numeric · A/B, control fără releu, refuz, retur lipsă și date incomplete')
