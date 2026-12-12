export function distribution(name, values, precision = 2) {
  const valid = values.filter(x => x !== null).sort((a, b) => a - b);
  const percentile = p => valid.length ?
    Number(valid[Math.ceil(valid.length * p) - 1].toFixed(precision)) : null;
  return {
    [name + "_n"]: valid.length,
    [name + "_p50_ms"]: percentile(0.5),
    [name + "_p95_ms"]: percentile(0.95),
  };
}

export function printCsv(rows) {
  const columns = Object.keys(rows[0]);
  console.log(columns.join(","));
  for (const row of rows) console.log(columns.map(key => row[key]).join(","));
}

export function summarize(rounds) {
  const metrics = { rounds: rounds.length };
  for (const name of ["first", "desk", "receipt", "taken", "confirmed", "delay"]) {
    Object.assign(metrics, distribution(name, rounds.flatMap(row => row[name])));
  }
  for (const key of ["cases", "duplicateCases", "wrong", "lost", "full"]) {
    metrics[key] = rounds.reduce((sum, row) => sum + row[key], 0);
  }
  for (const key of ["setups", "requests", "repeated", "replies", "pushes", "unchanged",
    "writes", "notifications", "operations", "bytes"]) {
    const total = rounds.reduce((sum, row) => sum + row[key], 0);
    metrics[key + "_mean"] = Number((total / rounds.length).toFixed(2));
  }
  metrics.max_wait_ms = Math.max(...rounds.map(row => row.maxWait));
  return metrics;
}
