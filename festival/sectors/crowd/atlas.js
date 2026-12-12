import * as T from 'three'

// Aceleași triunghiuri ca în prim-plan, proiectate ortografic la inițializare.
// 8 direcții × 6 înclinații, ultima exact la verticală. Pietonii au patru pași.
export const views = 8, levels = 6, rows = 24 + 6 * 4
export const pivot = 1.05, span = 1.28
const width = 32, height = width * 2, pixels = width / span
const columns = views * levels
const angle = 2 * Math.PI / views
export const pitchStep = Math.PI / 2 / (levels - 1)

function project(pose, azimuth, pitch, data, depth, offset) {
  const {positions, colors} = pose
  const ca = Math.cos(azimuth), sa = Math.sin(azimuth)
  const cp = Math.cos(pitch), sp = Math.sin(pitch)
  const stride = columns * width
  depth.fill(-Infinity)
  const points = new Float32Array(9)
  for (let i = 0; i < positions.length; i += 9) {
    for (let j = 0; j < 9; j += 3) {
      const x = positions[i + j], y = positions[i + j + 1] - pivot, z = positions[i + j + 2]
      const forward = x * sa + z * ca
      points[j] = width / 2 - 0.5 + (x * ca - z * sa) * pixels
      points[j + 1] = height / 2 - 0.5 + (y * cp - forward * sp) * pixels
      points[j + 2] = forward * cp + y * sp
    }
    const ax = points[0], ay = points[1], az = points[2]
    const bx = points[3], by = points[4], bz = points[5]
    const cx = points[6], cy = points[7], cz = points[8]
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    if (area <= 0.00001) continue
    const left = Math.max(0, Math.ceil(Math.min(ax, bx, cx)))
    const right = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)))
    const bottom = Math.max(0, Math.ceil(Math.min(ay, by, cy)))
    const top = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)))
    for (let y = bottom; y <= top; y++) {
      for (let x = left; x <= right; x++) {
        const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area
        const v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area
        if (u < 0 || v < 0 || u + v > 1) continue
        const distance = az + u * (bz - az) + v * (cz - az)
        const k = x + y * width
        if (distance <= depth[k]) continue
        depth[k] = distance
        const target = 4 * (offset + x + y * stride)
        data[target] = colors[i / 3] * 255
        data[target + 1] = colors[i / 3 + 1] * 255
        data[target + 2] = colors[i / 3 + 2] * 255
        data[target + 3] = 255
      }
    }
  }
}

// Filtrarea liniară amestecă și culoarea texelilor transparenți. Extindem
// doar RGB cu un pixel, ca să evităm o margine neagră pe umeri sau pe șapcă.
function softenEdges(data) {
  const line = columns * width * 4
  for (let i = line; i < data.length - line; i += 4) {
    if (data[i + 3]) continue
    const source = data[i - 1] ? i - 4 : data[i + 7] ? i + 4 :
      data[i - line + 3] ? i - line : data[i + line + 3] ? i + line : -1
    if (source < 0) continue
    data[i] = data[source]
    data[i + 1] = data[source + 1]
    data[i + 2] = data[source + 2]
  }
}

export function atlas(figures) {
  const data = new Uint8ClampedArray(columns * width * rows * height * 4)
  const depth = new Float32Array(width * height)
  for (let row = 0; row < rows; row++) {
    const pose = row < 24 ? figures[row][0] : figures[24 + Math.floor((row - 24) / 4)][(row % 4) * 2]
    for (let column = 0; column < columns; column++) {
      const offset = (row * height * columns + column) * width
      project(pose, (column % views) * angle, Math.floor(column / views) * pitchStep, data, depth, offset)
    }
  }
  softenEdges(data)
  const map = new T.DataTexture(new Uint8Array(data.buffer), columns * width, rows * height)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
