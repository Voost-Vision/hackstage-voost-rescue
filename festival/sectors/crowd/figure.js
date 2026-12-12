import * as T from 'three'

export const tops = [
  0x202136, 0xff694e, 0x117777, 0xd8c097, 0x232e44, 0x9972d8, 0xe9e3d7, 0x202029,
  0xb4304f, 0x4caeba, 0xe58732, 0x474777, 0x302a41, 0xc3aa76, 0x1d2945, 0xff8a66,
  0x074b55, 0x633362, 0xe7dcd3, 0x282736, 0x61cdc8, 0xf3b24e, 0x9f4586, 0x2d4463,
  0x703559, 0xedc480, 0x4e8494, 0xda423b, 0x172b3c, 0xe6e1d8,
].map(value => new T.Color(value))
const tones = [0xe8a580, 0x76412a, 0xc17a52, 0xf1ba90, 0x995937, 0xd28a66]
const hairstyles = [0x2d2026, 0xa15333, 0x241d24, 0x48322a, 0xcc9559, 0x3c2721, 0x181724]
const bottoms = [0x273148, 0x313137, 0x212933, 0x876b56, 0x44567a, 0x362441, 0x314553]
const tau = Math.PI * 2

// Modelează secțiuni eliptice în ordine de la cap către tălpi.
// Înclinarea secțiunii urmărește cotul și încheietura.
function ring(x, y, z, rx, rz, tilt = 0, sides = 6) {
  const points = []
  for (let i = 0; i < sides; i++) {
    const theta = (i + 0.5) * tau / sides
    const depth = Math.sin(theta) * rz
    points.push(new T.Vector3(x + Math.cos(theta) * rx, y + depth * Math.sin(tilt), z + depth * Math.cos(tilt)))
  }
  return points
}

function pose(style, phase) {
  const positions = [], colors = [], accents = []
  const edge = new T.Vector3(), normal = new T.Vector3()
  function triangle(c, a, b, d) {
    normal.subVectors(b, a).cross(edge.subVectors(d, a)).normalize()
    const shade = 0.74 + normal.y * 0.34 - normal.x * 0.16 + normal.z * 0.08
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z)
    colors.push(c.r * shade, c.g * shade, c.b * shade)
    accents.push(c === band ? 1 : 0)
  }
  function loft(color, ...rings) {
    const first = rings[0], last = rings.at(-1), n = first.length
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1], b = rings[j]
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n
        triangle(color, a[i], a[k], b[i])
        triangle(color, b[i], a[k], b[k])
      }
    }
    for (let i = 1; i < n - 1; i++) {
      triangle(color, first[0], first[i + 1], first[i])
      triangle(color, last[0], last[i], last[i + 1])
    }
  }

  const skin = new T.Color(tones[style % tones.length])
  const hair = new T.Color(hairstyles[style % hairstyles.length])
  const pants = new T.Color(bottoms[(style * 3) % bottoms.length])
  const band = new T.Color(style % 2 ? 0x84fcff : 0xffae38)
  const shoe = new T.Color(style % 3 ? 0xe0dcd2 : 0x292639)
  const ink = new T.Color(0x231e2b)
  const shirt = tops[style]
  const walking = style >= 24
  const excited = style >= 14 && !walking
  const shorts = style % 3 !== 0
  const fitted = style % 2 === 0
  const beat = Math.sin(phase)
  const lean = beat * (excited ? 0.063 : 0.027)
  const drop = walking ? -0.052 * beat ** 2 : (Math.cos(phase * 2) - 1) * (excited ? 0.021 : 0.006)
  const hip = 0.917 + drop, shoulder = 1.443 + drop
  const bust = fitted ? 0.187 : 0.219
  const waist = fitted ? 0.134 : 0.186
  const hem = hip + (fitted ? 0.109 : 0.009)

  loft(pants, ring(0, hip + 0.132, 0, 0.161, 0.119), ring(0, hip, 0, 0.188, 0.128),
    ring(0, hip - 0.078, 0, 0.17, 0.102))
  loft(shirt, ring(lean, shoulder + 0.05, 0, 0.102, 0.086),
    ring(lean, shoulder, 0, bust + 0.012, 0.115),
    ring(lean * 0.6, shoulder - 0.155, 0.014, bust, 0.136),
    ring(0, hip + 0.198, 0, waist, 0.12), ring(0, hem, 0, waist + 0.027, 0.135))
  if (style % 4 === 1) {
    loft(band, ring(0, hem + 0.032, 0, waist + 0.028, 0.136), ring(0, hem + 0.007, 0, waist + 0.031, 0.14))
  }

  for (const side of [-1, 1]) {
    const stride = walking ? side * beat * 0.326 : side * (0.03 + style % 4 * 0.018)
    const lift = walking ? Math.max(0, Math.cos(phase) * side) * 0.109 : 0
    const foot = side * (walking ? 0.093 : 0.124 + style % 3 * 0.019)
    const knee = 0.515 + (lift + drop) * 0.5
    const bend = stride * 0.5 + 0.033 + lift * 0.8 - drop
    const thigh = side * 0.092
    const shin = (thigh + foot) * 0.5
    loft(pants, ring(thigh, hip + 0.02, 0, 0.099, 0.116),
      ring(shin, knee + 0.085, bend, shorts ? 0.092 : 0.075, 0.086))
    loft(shorts ? skin : pants, ring(shin, knee + 0.1, bend, 0.07, 0.078),
      ring(shin, knee, bend, 0.061, 0.063), ring(foot, 0.3 + lift, stride * 0.79, 0.065, 0.068),
      ring(foot, 0.073 + lift, stride, 0.044, 0.047))
    loft(shoe, ring(foot, lift + 0.117, stride, 0.056, 0.083),
      ring(foot, lift + 0.056, stride + 0.055, 0.071, 0.145),
      ring(foot, lift, stride + 0.055, 0.074, 0.147))

    const raised = excited && (style >= 20 || side === (style % 2 ? 1 : -1))
    const swing = walking ? -side * beat * 0.42 : 0.13 * Math.sin(phase + side)
    const upper = raised ? 2.5 + 0.34 * swing + 0.19 * beat : -0.12 + swing
    const lower = raised ? 3.27 + side * beat * 0.32 : upper + (style % 3 || walking ? 0.45 : 1.37)
    const sx = lean + side * (bust - 0.013)
    const sy = shoulder - 0.024
    const ex = sx + side * (raised ? 0.118 : 0.071)
    const ey = sy - 0.303 * Math.cos(upper), ez = 0.303 * Math.sin(upper)
    const wx = ex + side * (raised ? 0.104 * beat : -0.03)
    const wy = ey - 0.267 * Math.cos(lower), wz = ez + 0.267 * Math.sin(lower)
    const elbow = ring(ex, ey, ez, 0.053, 0.055, (upper + lower) / 2)
    const cuff = ring((sx + ex) / 2, (sy + ey) / 2, ez / 2, 0.067, 0.072, upper)
    loft(style % 4 ? shirt : skin, ring(sx, sy + 0.014, 0, 0.08, 0.085, upper), cuff)
    const fingers = raised && style % 2 ? 0.097 : 0.151
    loft(skin, cuff, elbow, ring(wx, wy, wz, 0.035, 0.038, lower),
      ring(wx, wy - 0.067 * Math.cos(lower), wz + 0.067 * Math.sin(lower), 0.038, 0.051, lower),
      ring(wx, wy - fingers * Math.cos(lower), wz + fingers * Math.sin(lower), 0.021, 0.031, lower))
    if (side > 0) {
      loft(band, ring(wx, wy + 0.029 * Math.cos(lower), wz - 0.029 * Math.sin(lower), 0.047, 0.05, lower),
        ring(wx, wy, wz, 0.046, 0.049, lower))
    }
  }

  // Tâmple, mandibulă, ceafă și câteva siluete de păr sau șepci.
  const x = lean * 1.29, y = shoulder + 0.197
  loft(skin, ring(x, y - 0.041, 0, 0.068, 0.064), ring(lean, shoulder, 0, 0.073, 0.07))
  loft(skin, ring(x, y + 0.071, 0.018, 0.088, 0.092, 0, 8),
    ring(x, y - 0.022, 0.025, 0.098, 0.105, 0, 8),
    ring(x, y - 0.11, 0.049, 0.064, 0.072, 0, 8))
  const cap = style % 4 === 2
  loft(hair, ring(x, y + (cap ? 0.072 : 0.127), 0.006, 0.054, 0.075, 0, 8),
    ring(x, y + (cap ? 0.055 : 0.073), 0.011, 0.108, 0.126, 0, 8),
    ring(x, y - 0.01, -0.012, 0.107, 0.111, -0.49, 8))
  if (style % 4 === 0) {
    loft(hair, ring(x, y + 0.04, -0.04, 0.116, 0.082),
      ring(x - lean * 0.6, y - 0.212, -0.082, 0.145, 0.077))
  } else if (cap) {
    loft(shirt, ring(x, y + 0.141, 0, 0.104, 0.119),
      ring(x, y + 0.032, 0.012, 0.143, 0.143))
    loft(shirt, ring(x, y + 0.047, 0.129, 0.115, 0.073),
      ring(x, y + 0.031, 0.129, 0.112, 0.073))
  }
  loft(skin, ring(x, y - 0.008, 0.121, 0.013, 0.011, 0, 4),
    ring(x, y - 0.043, 0.128, 0.022, 0.021, 0, 4))
  loft(skin.clone().multiplyScalar(0.39), ring(x, y - 0.066, 0.122, 0.035, 0.009, 0, 4),
    ring(x, y - 0.074, 0.122, 0.03, 0.009, 0, 4))
  for (const side of [-1, 1]) {
    const tinted = style % 3 === 1, size = tinted ? 0.041 : 0.011
    const cx = x + side * 0.039
    loft(ink, ring(cx, y + size * 0.48, 0.116, size, 0.014, 0, 4),
      ring(cx, y - size * 0.72, 0.117, size * 0.89, 0.016, 0, 4))
  }
  return {positions: Float32Array.from(positions), colors: Float32Array.from(colors), accents: Uint8Array.from(accents)}
}

export function figures() {
  return tops.map((_, style) => Array.from({length: 8}, (_, i) => pose(style, i * tau / 8)))
}
