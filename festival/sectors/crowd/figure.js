import * as T from 'three'
import {footPose} from './gait.js'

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

// Păstrăm culorile de la picioare, umeri și cap când silueta ocupă doar câțiva pixeli.
export const distantColors = tops.map((shirt, style) => {
  const skin = new T.Color(tones[style % tones.length])
  const hair = new T.Color(hairstyles[style % hairstyles.length])
  const trousers = new T.Color(bottoms[(style * 3) % bottoms.length])
  const shoes = trousers.lerp(skin, style % 3 ? 0.14 : 0).multiplyScalar(0.39)
  const shoulders = shirt.clone().lerp(skin, style % 4 ? 0.11 : 0.24).multiplyScalar(0.83)
  const crown = style % 4 === 2 ? shirt.clone() : hair
  const head = crown.lerp(skin, style >= 14 && style < 24 ? 0.54 : 0.28).multiplyScalar(0.84)
  return [shoes, shoulders, head, shoulders]
})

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

function pose(style, frame) {
  const phase = frame * tau / 8
  const feet = []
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
    const fabrics = Array.isArray(color) ? color : null
    for (let j = 1; j < rings.length; j++) {
      const a = rings[j - 1], b = rings[j]
      const fabric = fabrics ? fabrics[j - 1] : color
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n
        triangle(fabric, a[i], a[k], b[i])
        triangle(fabric, b[i], a[k], b[k])
      }
    }
    for (let i = 1; i < n - 1; i++) {
      triangle(fabrics ? fabrics[0] : color, first[0], first[i + 1], first[i])
      triangle(fabrics ? fabrics.at(-1) : color, last[0], last[i], last[i + 1])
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
  const trim = new T.Color(style % 3 ? 0xf3ebd7 : 0x292a42)
  const beat = Math.sin(phase)
  const cross = Math.cos(phase)
  const shift = walking ? -0.023 * cross : 0.016 * beat
  const lean = shift + (walking ? 0.009 * beat : beat * (excited ? 0.049 : 0.017))
  const forward = walking ? 0.046 : 0.012 * Math.sin(phase + style)
  const drop = -(beat ** 2) * (walking ? 0.051 : excited ? 0.042 : 0.012)
  const hip = 0.917 + drop, shoulder = 1.443 + drop
  const bust = fitted ? 0.187 : 0.219
  const waist = fitted ? 0.134 : 0.186
  const hem = hip + (fitted ? 0.109 : 0.009)
  const tank = style % 4 === 0

  loft(pants, ring(shift, hip + 0.132, 0, 0.161, 0.119), ring(shift, hip, 0, 0.188, 0.128),
    ring(shift, hip - 0.078, 0, 0.17, 0.102))
  const collar = ring(lean, shoulder + 0.05, forward, 0.102, 0.086)
  const shoulders = ring(lean, shoulder, forward, bust + 0.012, 0.115)
  const chest = ring(lean * 0.6, shoulder - 0.155, 0.014 + forward * 0.7, bust, 0.136)
  const waistline = ring(shift, hip + 0.198, 0, waist, 0.12)
  const edgeHem = ring(shift, hem, 0, waist + 0.027, 0.135)
  if (style % 5 === 3) {
    // Bandă contrastantă pe piept și pe spate, fără suprafețe suprapuse.
    loft([shirt, shirt, trim, shirt, shirt], collar, shoulders, chest,
      ring(lean * 0.55, shoulder - 0.205, 0.011 + forward * 0.55, bust - 0.008, 0.134), waistline, edgeHem)
  } else {
    loft([tank ? trim : shirt, shirt, shirt, style % 4 === 1 ? pants : shirt],
      collar, shoulders, chest, waistline, edgeHem)
  }
  if (style % 5 === 1) {
    // Borsetă cu fermoar și curea oblică mulată pe tricou.
    const bagX = shift + 0.042
    loft(ink, ring(lean - 0.114, shoulder + 0.023, forward + 0.063, 0.024, 0.014, 0, 4),
      ring(lean * 0.6 - 0.051, shoulder - 0.15, forward * 0.7 + 0.15, 0.023, 0.01, 0, 4),
      ring(bagX, hip + 0.176, 0.128, 0.024, 0.014, 0, 4))
    loft([ink, band, ink], ring(bagX, hip + 0.218, 0.133, 0.124, 0.048),
      ring(bagX, hip + 0.185, 0.135, 0.132, 0.068), ring(bagX, hip + 0.173, 0.135, 0.132, 0.068),
      ring(bagX, hip + 0.083, 0.138, 0.103, 0.049))
  } else if (style % 5 === 4) {
    loft([pants, pants, ink], ring(lean, shoulder - 0.037, forward - 0.125, 0.116, 0.067),
      ring(lean, shoulder - 0.105, forward - 0.164, 0.165, 0.106),
      ring(shift, hip + 0.216, -0.164, 0.176, 0.113), ring(shift, hip + 0.14, -0.145, 0.151, 0.086))
    for (const side of [-1, 1]) {
      loft(ink, ring(lean + side * 0.124, shoulder + 0.029, forward, 0.029, 0.078, 0, 4),
        ring(lean + side * 0.117, shoulder - 0.133, forward * 0.7 + 0.117, 0.026, 0.019, 0, 4),
        ring(shift + side * 0.161, hip + 0.241, 0, 0.024, 0.034, 0, 4))
    }
  }

  for (const side of [-1, 1]) {
    const foot = footPose(style, frame, side)
    const {x: fx, z: stride, y: lift, tilt} = foot
    feet.push(foot)
    const thigh = shift + side * 0.092
    const shin = (thigh + fx) * 0.5
    const rootZ = walking ? side * beat * 0.031 : 0
    const ankle = lift + 0.09
    const dy = hip - ankle, dz = stride - rootZ
    const reach = Math.hypot(dy, dz)
    // Genunchiul în fața segmentului șold–gleznă, cu două oase de 42 cm.
    const bend = Math.sqrt(Math.max(0, 0.42 ** 2 - (reach / 2) ** 2)) / reach
    const knee = (hip + ankle) * 0.5 + dz * bend
    const kneeZ = (rootZ + stride) * 0.5 + dy * bend
    const cuffY = shorts ? 0.098 + 0.033 * (style % 4) : 0.059
    const midZ = kneeZ + (rootZ - kneeZ) * cuffY / (hip - knee)
    const hemWidth = shorts && !fitted ? 0.102 : 0.082
    loft([pants, shorts && style % 2 ? trim : pants],
      ring(thigh, hip + 0.02, rootZ, 0.099, 0.116),
      ring(shin, knee + cuffY + 0.018, midZ, hemWidth, 0.093),
      ring(shin, knee + cuffY, midZ, hemWidth, 0.093))
    const leg = shorts ? skin : pants
    loft([leg, leg, shorts && style % 4 === 2 ? trim : leg],
      ring(shin, knee + cuffY + 0.012, midZ, 0.076, 0.083),
      ring(shin, knee, kneeZ, 0.061, 0.063),
      ring((shin + fx) * 0.5, (knee + ankle) * 0.5, (kneeZ + stride) * 0.5, 0.065, 0.068),
      ring(fx, ankle - 0.018, stride, shorts ? 0.044 : 0.059, shorts ? 0.047 : 0.065))
    loft([shoe, shoe, style % 3 ? pants : trim],
      ring(fx, lift + 0.117, stride, 0.056, 0.083, tilt),
      ring(fx, lift + 0.061, stride + 0.055, 0.071, 0.145, tilt),
      ring(fx, lift + 0.024, stride + 0.055, 0.074, 0.147, tilt),
      ring(fx, lift, stride + 0.055, 0.074, 0.147, tilt))

    const raised = excited && (style >= 20 || side === (style % 2 ? 1 : -1))
    const swing = walking ? -side * beat * (0.32 + style % 3 * 0.06) : 0.13 * Math.sin(phase + side)
    const wave = Math.sin(phase + side * (style % 3) * 0.64)
    const upper = raised ? 2.32 + (style % 3) * 0.13 + 0.21 * wave : -0.12 + swing
    const talking = !walking && !excited && (style + side) % 4 === 0
    const lower = raised ? 3.08 + 0.41 * wave : upper + (talking ? 1.54 + 0.28 * cross : 0.42)
    const sx = lean + side * (bust - 0.013)
    const sy = shoulder - 0.024 + side * (walking ? 0.012 : 0.018) * cross
    const sz = forward - (walking ? side * beat * 0.035 : 0)
    const ex = sx + side * (raised ? 0.118 : 0.071)
    const ey = sy - 0.303 * Math.cos(upper), ez = sz + 0.303 * Math.sin(upper)
    const wx = ex + side * (raised ? 0.103 * wave : talking ? -0.135 : -0.03)
    const wy = ey - 0.267 * Math.cos(lower), wz = ez + 0.267 * Math.sin(lower)
    const elbow = ring(ex, ey, ez, 0.053, 0.055, (upper + lower) / 2)
    const cuff = ring((sx + ex) / 2, (sy + ey) / 2, (sz + ez) / 2, 0.067, 0.072, upper)
    const sleeve = ring(sx, sy + 0.014, sz, 0.08, 0.085, upper)
    if (tank) loft(skin, sleeve, cuff)
    else loft([shirt, style % 3 === 0 ? trim : shirt], sleeve,
      ring(sx * 0.6 + ex * 0.4, sy * 0.6 + ey * 0.4, sz * 0.6 + ez * 0.4, 0.077, 0.08, upper), cuff)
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
  const x = lean * 1.2, y = shoulder + 0.197 + (excited ? 0.011 * cross : 0)
  loft(skin, ring(x, y - 0.041, forward, 0.063, 0.062), ring(lean, shoulder, forward, 0.073, 0.07))
  const head = positions.length
  loft(skin, ring(x, y + 0.071, 0.018, 0.088, 0.092, 0, 8),
    ring(x, y - 0.022, 0.025, 0.098, 0.105, 0, 8),
    ring(x, y - 0.11, 0.049, 0.064, 0.072, 0, 8))
  const cap = style % 4 === 2
  loft(hair, ring(x, y + (cap ? 0.072 : 0.127), 0.006, 0.054, 0.075, 0, 8),
    ring(x, y + (cap ? 0.055 : 0.073), 0.011, 0.108, 0.126, 0, 8),
    ring(x, y - 0.01, -0.012, 0.111, 0.133, 0.52, 8))
  if (style % 4 === 0) {
    loft(hair, ring(x, y + 0.04, -0.04, 0.116, 0.082),
      ring(x - lean * 0.6, y - 0.212, -0.082, 0.145, 0.077))
  } else if (style % 4 === 1) {
    loft(hair, ring(x, y + 0.089, -0.102, 0.046, 0.038),
      ring(x, y + 0.038, -0.135, 0.066, 0.067),
      ring(x + 0.037 * cross, y - 0.142, -0.166, 0.041, 0.046))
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
  const tinted = style % 3 === 1
  if (tinted) {
    loft(ink, ring(x, y + 0.006, 0.129, 0.029, 0.009, 0, 4),
      ring(x, y - 0.003, 0.129, 0.025, 0.009, 0, 4))
  }
  for (const side of [-1, 1]) {
    const size = tinted ? 0.047 : 0.011
    loft(skin, ring(x + side * 0.093, y + 0.005, 0, 0.02, 0.026, 0, 4),
      ring(x + side * 0.089, y - 0.044, 0, 0.019, 0.022, 0, 4))
    const cx = x + side * 0.039
    loft(ink, ring(cx, y + size * 0.48, 0.116, size, 0.014, 0, 4),
      ring(cx, y - size * 0.72, 0.117, size * 0.89, 0.016, 0, 4))
  }
  // Rotirea privirii în jurul gâtului păstrează ochelarii și coafura solidare.
  const gaze = 0.17 * Math.sin(phase + style) + (style % 3 - 1) * (excited ? 0.05 : 0.18)
  const ca = Math.cos(gaze), sa = Math.sin(gaze)
  for (let i = head; i < positions.length; i += 3) {
    const dx = positions[i] - x, dz = positions[i + 2]
    positions[i] = x + dx * ca + dz * sa
    positions[i + 2] = forward + dz * ca - dx * sa
  }
  return {feet, positions: Float32Array.from(positions), colors: Float32Array.from(colors), accents: Uint8Array.from(accents)}
}

export function figures() {
  return tops.map((_, style) => Array.from({length: 8}, (_, i) => pose(style, i)))
}
