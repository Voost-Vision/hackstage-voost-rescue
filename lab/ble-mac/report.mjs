const phases = ['pornire', 'scanare', 'conectare', 'serviciu', 'caracteristici', 'mască',
  'abonare', 'înregistrare', 'schimb BLE', 'RSSI']
const results = ['complet', 'timp expirat', 'permisiune refuzată', 'Bluetooth oprit',
  'Bluetooth indisponibil', 'legătură pierdută', 'eroare GATT', 'eroare cadru', 'radio resetat']

function participant(row, slot) {
  if (row['taken' + slot + '_ms'] >= 0) return 'Alertă preluată'
  if (row['receipt' + slot + '_ms'] >= 0) return 'Alertă primită'
  return 'Fără confirmare'
}

const fields = ('round warm pick result phase timeout_ms observed_ms link_ms mask rssi_scan rssi_link ' +
  'sentA_ms sentB_ms deskA_ms deskB_ms receiptA_ms receiptB_ms action_ms reaction_ms ' +
  'takenA_ms takenB_ms return_ms cases receipts taken writes returns rejected duplicates').split(' ')

// Validate before printing. A missing observation must never look like an absent relay.
export function readRound(line, index, pick, budget) {
  const row = JSON.parse(line)
  if (Object.keys(row).length !== fields.length || !fields.every(k => Number.isSafeInteger(row[k])) ||
      row.round !== index + 1 || row.warm !== Number(index > 0) || row.timeout_ms !== budget ||
      row.pick !== Number(pick === 'B') || !phases[row.phase] || !results[row.result]) throw Error()

  const count = key => ['A', 'B'].filter(slot => row[key + slot + '_ms'] >= 0).length
  const other = row.pick ? 'A' : 'B'
  const taken = row['taken' + pick + '_ms']
  if (row.cases !== count('desk') || row.receipts !== count('receipt') ||
      row.taken !== count('taken') || row['taken' + other + '_ms'] !== -1 ||
      row.returns !== row.cases + row.receipts + row.taken) throw Error()
  if (row.result === 0 && !(row.phase === 9 && row.link_ms >= 0 && row.returns === 5 &&
      row.writes === 20 && row.action_ms >= Math.max(row.receiptA_ms, row.receiptB_ms) + 300 &&
      taken >= row.action_ms && row.return_ms === taken - row.action_ms)) throw Error()

  const noRelay = row.result === 1 && row.phase === 1
  if (noRelay && (row.link_ms !== -1 || row.writes !== 0 || row.returns !== 0 ||
      row.observed_ms < budget)) throw Error()
  return { row, result: noRelay ? 'releu neobservat' : results[row.result],
    phase: phases[row.phase], a: participant(row, 'A'), b: participant(row, 'B') }
}
