// Exercițiu · Reconstrucție 3D. Măsurăm vârfurile efective în spațiul local al scenei.
import assert from 'node:assert/strict'
import * as T from 'three'
import { create } from './index.js'

function positions(root, name) {
  const pos = root.getObjectByName(name).geometry.attributes.position
  return Array.from({length: pos.count}, (_, i) =>
    [pos.getX(i), pos.getY(i), pos.getZ(i)].map(n => +n.toFixed(5)))
}

const sorted = values => [...new Set(values)].sort((a, b) => a - b)

// Păstrăm compact cele 108 vârfuri numai după verificarea fiecărui eșantion.
function ring(vertices) {
  const rx = Math.max(...vertices.map(p => p[0]))
  const y = vertices.map(p => p[1])
  const ry = (Math.max(...y) - Math.min(...y)) / 2
  const cy = Math.max(...y) - ry
  const z = vertices[0][2]
  const shape = [rx, ry, cy, z].map(n => +n.toFixed(5))
  for (const [x, y, z] of contour(shape)) {
    assert.ok(vertices.some(p => Math.hypot(p[0] - x, p[1] - y, p[2] - z) < 0.00002))
  }
  return shape
}

export function contour([rx, ry, cy, z]) {
  return Array.from({length: 108}, (_, i) => {
    const a = i * Math.PI / 54
    return [rx * Math.cos(a), cy + ry * Math.sin(a), z]
  })
}

export function landmarks() {
  const root = new T.Group()
  create({root, edit() {}, rng: () => 0.5})
  const arena = {}, central = {}
  const wings = positions(root, 'Aripi în cascadă')
  const heights = sorted(wings.map(p => p[1]))
  assert.equal(heights.length, 6)
  for (const [level, y] of heights.entries()) {
    for (const side of ['L','R']) {
      const row = wings.filter(p => p[1] === y && (p[0] < 0) === (side === 'L'))
      const xs = sorted(row.map(p => Math.abs(p[0])))
      assert.equal(xs.length, 3)
      for (const [i, x] of xs.entries()) {
        const name = side + Math.floor(level / 2) + 'IKO'[i] + 'BT'[level % 2]
        arena[name] = row.find(p => Math.abs(p[0]) === x)
      }
    }
  }
  arena.D = ring(positions(root, 'Ecran circular'))
  if (root.getObjectByName('Coroană metalică')) {
    const shell = positions(root, 'Coroană metalică')
    const front = Math.max(...shell.map(p => p[2]))
    arena.C = ring(shell.filter(p => p[2] === front))
  } else {
    // În 76b3792, coroana făcea parte din geometria comasată a structurii.
    const body = positions(root.getObjectByName('Arena · Eclipsă'), 'Construcție')
    arena.C = ring(body.filter(([x,y,z]) => z === -3 && Math.abs(Math.hypot(x, y - 19) - 16.35) < 0.00002))
  }

  const screen = positions(root, 'Fâșii de apus')
  // 13 dreptunghiuri, apoi segmentele frontonului de la stânga la dreapta.
  for (let i = 0; i < 13 * 4; i += 4) {
    const corners = screen.slice(i, i + 4)
    const x = Math.abs((corners[0][0] + corners[1][0]) / 2)
    if (x < 10) continue
    const code = x < 12 ? 'P' : x < 19 ? 'M' : 'S'
    for (const [j, p] of corners.entries()) {
      const side = p[0] < 0 ? 'L' : 'R'
      const edge = Math.abs(p[0]) > x ? 'O' : 'I'
      central[side + code + edge + (j < 2 ? 'B' : 'T')] = p
    }
  }
  assert.equal(Object.keys(central).length, 24)
  const roof = screen.slice(13 * 4)
  central.arc = [roof[3], ...roof.filter((_, i) => i % 4 === 2)]
  central.LA = central.arc[0]
  central.RA = central.arc.at(-1)
  return {arena, central}
}

if (import.meta.main) {
  const data = JSON.stringify(landmarks(), null, 2)
  console.log(data.replace(/\[\s+([-\d.,\s]+)\s+\]/g, (_, numbers) => '[' + numbers.replace(/\s/g, '') + ']'))
}
