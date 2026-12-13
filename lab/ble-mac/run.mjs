import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const [budget, ...picks] = process.argv.slice(2)
if (!/^[1-9][0-9]{3,5}$/.test(budget) || Number(budget) > 120000 ||
    picks.length < 1 || picks.length > 8 || picks.some(p => p !== 'A' && p !== 'B')) {
  console.error('Utilizare · node run.mjs 20000 A B   (1000–120000 ms, 1–8 alegeri A sau B)')
  process.exit(2)
}

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
process.umask(0o077)
const app = fileURLToPath(new URL('build/VoostHopLab.app', import.meta.url))
if (process.platform !== 'darwin' || !existsSync(app)) {
  console.error('Compilează mai întâi cu ./build.sh pe macOS.')
  process.exit(2)
}
const dir = mkdtempSync('build/run-')
const log = fileURLToPath(new URL(dir + '/result.jsonl', import.meta.url))
console.error('EXERCIȚIU BLE · A și B fictive · acceptă dialogul Bluetooth pentru Voost Hop Lab.')
console.error('Jurnal privat în %s/result.jsonl', dir)
const launch = spawnSync('/usr/bin/open', ['-n', '-W', app, '--args', log, budget, ...picks], {
  timeout: picks.length * (Number(budget) + 400) + 10000, killSignal: 'SIGKILL', stdio: 'ignore'
})

const phases = ['pornire', 'scanare', 'conectare', 'serviciu', 'caracteristici', 'mască',
  'abonare', 'înregistrare', 'schimb BLE', 'RSSI']
const results = ['complet', 'timp expirat', 'permisiune refuzată', 'Bluetooth oprit',
  'Bluetooth indisponibil', 'legătură pierdută', 'eroare GATT', 'eroare cadru', 'radio resetat']

function participant(row, slot) {
  if (row['taken' + slot + '_ms'] >= 0) return 'Alertă preluată'
  if (row['receipt' + slot + '_ms'] >= 0) return 'Alertă primită'
  return 'Fără confirmare'
}

try {
  const rows = readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line))
  let failed = false
  for (const [i, row] of rows.entries()) {
    if (failed || i >= picks.length || !Object.values(row).every(Number.isSafeInteger) ||
        row.round !== i + 1 || row.warm !== Number(i > 0) || row.timeout_ms !== Number(budget) ||
        row.pick !== Number(picks[i] === 'B') || !phases[row.phase] || !results[row.result]) throw Error()
    const other = row.pick ? 'A' : 'B'
    if (row.result === 0 && !(row.cases === 2 && row.receipts === 2 && row.taken === 1 &&
        row.writes === 20 && row.returns === 5 && row.receiptA_ms >= 0 && row.receiptB_ms >= 0 &&
        row['taken' + picks[i] + '_ms'] >= 0 && row['taken' + other + '_ms'] === -1)) throw Error()
    console.log(JSON.stringify(row))
    const result = row.result === 1 && row.phase === 1 ? 'releu neobservat' : results[row.result]
    console.error('%s · %s (%s) · %d cazuri · %d primiri · %d preluări confirmate',
      i ? 'La cald' : 'La rece', result, phases[row.phase], row.cases, row.receipts, row.taken)
    console.error('A · %s    B · %s', participant(row, 'A'), participant(row, 'B'))
    failed = row.result !== 0
  }
  if (launch.error || launch.status !== 0 || (!failed && rows.length !== picks.length)) throw Error()
  if (failed && rows.length < picks.length) console.error('Restul rundelor la cald nu au pornit.')
  process.exitCode = failed ? 1 : 0
} catch {
  console.error('Observație lipsă sau incompletă. Verifică lansarea aplicației și dialogul macOS.')
  process.exitCode = 2
}
