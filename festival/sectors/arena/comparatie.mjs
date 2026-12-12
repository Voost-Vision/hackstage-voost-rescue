// Exercițiu · Reconstrucție 3D. Proba e separată de modulul încărcat în studio.
import * as T from 'three'
import { frames } from './cadre.mjs'
import { contour, landmarks } from './repere.mjs'
import reference from './referinta-76b3792.json' with {type: 'json'}

const dot = (a, b) => a.reduce((total, x, i) => total + x * b[i], 0)

// Eliminare cu pivotare pe sistemul normal amortizat, 5 necunoscute.
function solve(rows) {
  const size = rows.length
  for (let i = 0; i < size; i++) {
    for (let j = i + 1; j < size; j++) {
      if (Math.abs(rows[j][i]) > Math.abs(rows[i][i])) [rows[i], rows[j]] = [rows[j], rows[i]]
    }
    const pivot = rows[i][i]
    if (Math.abs(pivot) < 1e-14) throw Error('Repere insuficiente pentru cameră')
    for (let k = i; k <= size; k++) rows[i][k] /= pivot
    for (let j = 0; j < size; j++) {
      if (j === i) continue
      const factor = rows[j][i]
      for (let k = i; k <= size; k++) rows[j][k] -= factor * rows[i][k]
    }
  }
  return rows.map(row => row[size])
}

// Transformarea din coordonate locale de scenă în coordonate de cameră.
export function lens({eye, width, height}, [x, z, yaw, pitch, roll], focal) {
  const rad = Math.PI / 180
  const rotation = new T.Euler(pitch * rad, yaw * rad, roll * rad, 'ZXY')
  const m = new T.Matrix4().makeRotationFromEuler(rotation)
  const p = new T.Vector3()
  return ([a,b,c]) => {
    p.set(a - x, b - eye, c - z).applyMatrix4(m)
    if (p.z >= 0) throw Error('Reper în spatele camerei')
    return [width / 2 - focal * p.x / p.z, height / 2 + focal * p.y / p.z]
  }
}

function fit(frame, model, focal) {
  const residuals = params => {
    const project = lens(frame, params, focal)
    return frame.anchors.flatMap(id => project(model[id]).map((v, j) => v - frame.points[id][j]))
  }
  let params = frame.start, damping = 0.01
  for (let step = 0; step < 100; step++) {
    const r = residuals(params)
    const columns = params.map((_, i) => {
      const probe = params.slice()
      probe[i] += 1e-5
      return residuals(probe).map((v, j) => (v - r[j]) / 1e-5)
    })
    const normal = columns.map((col, i) => [
      ...columns.map((other, j) => dot(col, other) * (i === j ? 1 + damping : 1)), -dot(col, r)
    ])
    const delta = solve(normal)
    const trial = params.map((v, i) => v + delta[i])
    const next = residuals(trial)
    if (dot(next, next) < dot(r, r)) {
      params = trial
      damping = Math.max(1e-9, damping / 3)
    } else damping *= 8
    if (Math.hypot(...delta) < 1e-6) break
  }
  return params
}

// Distanța la cel mai apropiat segment al conturului proiectat al frontonului.
function nearest(curve, [u, v]) {
  const distances = curve.slice(1).map(([x,y], i) => {
    const [a,b] = curve[i]
    const dx = x - a, dy = y - b
    const t = T.MathUtils.clamp(((u-a)*dx + (v-b)*dy) / (dx*dx + dy*dy), 0, 1)
    return [a + t*dx, b + t*dy]
  })
  const error = ([x,y]) => Math.hypot(u-x, v-y)
  return distances.reduce((a,b) => error(a) < error(b) ? a : b)
}

export function measure(frame, model, ratio = 0.8) {
  const focal = frame.width * ratio
  const pose = fit(frame, model, focal)
  const project = lens(frame, pose, focal)
  const groups = {}
  function point(group, id, actual, observed) {
    const residual = actual.map((v, i) => v - observed[i])
    const error = Math.hypot(...residual)
    const sample = {id, observed, actual, residual, error}
    const samples = groups[group] ??= []
    samples.push(sample)
  }
  for (const [id, observed] of Object.entries(frame.points)) {
    if (Array.isArray(observed)) {
      point(frame.anchors.includes(id) ? 'cameră' : 'colțuri', id, project(model[id]), observed)
    } else {
      const [type, border] = id
      const axis = 'LR'.includes(border) ? 0 : 1
      const values = contour(model[type]).map(p => project(p)[axis])
      const limit = 'LT'.includes(border) ? Math.min(...values) : Math.max(...values)
      point(type === 'D' ? 'disc' : 'coroană', id, [limit], [observed])
    }
  }
  if (frame.curve) {
    const arc = model.arc.map(project)
    for (const sample of frame.curve) point('arc', 'x' + sample[0], nearest(arc, sample), sample)
  }
  const scores = {}
  for (const [name, samples] of Object.entries(groups)) {
    const n = samples.length
    const rmse = Math.sqrt(samples.reduce((sum, p) => sum + p.error ** 2, 0) / n)
    scores[name] = {n, rmse, max: Math.max(...samples.map(p => p.error))}
  }
  return {focal, pose, scores, groups}
}

export function compare(current = landmarks(), ratio = 0.8) {
  return frames.map(frame => ({
    name: frame.name, scene: frame.scene, width: frame.width,
    before: measure(frame, reference[frame.scene], ratio),
    after: measure(frame, current[frame.scene], ratio)
  }))
}

// Fiecare colț contează o dată, inclusiv în cadrele unde eroarea crește.
export function cornerSummary(results, scene) {
  let n = 0, before = 0, after = 0
  for (const row of results) {
    if (row.scene !== scene) continue
    const a = row.before.scores.colțuri, b = row.after.scores.colțuri
    n += a.n
    before += a.n * (a.rmse / row.width) ** 2
    after += b.n * (b.rmse / row.width) ** 2
  }
  return {n, before: 100 * Math.sqrt(before / n), after: 100 * Math.sqrt(after / n)}
}

if (import.meta.main) {
  const current = landmarks()
  const ratios = process.argv.includes('--sensibilitate') ? [0.64, 0.8, 0.96] : [0.8]
  const results = ratios.flatMap(r => compare(current, r))
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(results, (_, v) => typeof v === 'number' ? +v.toFixed(5) : v, 2))
  } else {
    console.log('Exercițiu · Reconstrucție 3D · RMSE în pixeli, 76b3792 → versiunea locală')
    if (ratios.length === 1) {
      for (const [id, label] of [['arena','Arena'], ['central','Scena Centrală']]) {
        const {n, before, after} = cornerSummary(results, id)
        console.log(label, '·', n, 'colțuri ·', before.toFixed(2), '→', after.toFixed(2), '% din lățimea imaginii')
      }
    }
    for (const {name, before, after} of results) {
      console.log(name, 'f =', after.focal, 'px')
      for (const [group, {n, rmse, max}] of Object.entries(after.scores)) {
        const old = before.scores[group]
        console.log(' ', group, n, '·', old.rmse.toFixed(2), '→', rmse.toFixed(2), '· maxim local', max.toFixed(2))
      }
    }
  }
}
