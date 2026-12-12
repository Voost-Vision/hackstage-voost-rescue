// Grila XYZ a dalelor OSM, cu originea în nord-vest.
function mercator([lon, lat]) {
  const rad = Math.PI / 180
  return [0.5 + lon / 360, 0.5 - Math.asinh(Math.tan(lat * rad)) / (2 * Math.PI)]
}

// P9 și P32 au același X local. Coordonatele geografice din Atlas includ
// deja operația EPSG:15995. Folosim o aproximare afină în jurul incintei.
function osmFrame(data) {
  if (data.geodesy.operation !== 'EPSG:15995') throw Error('Lipsește reperul WGS84')
  const [p, q] = data.parcel.local[8]
  const height = q - data.parcel.local[31][1]
  const endpoints = data.geodesy.parcel_P9_P32_lonlat
  const [[u, v], [s, t]] = endpoints.map(mercator)
  const du = (u - s) / height, dv = (v - t) / height

  // În Web Mercator, un metru spre nord ocupă puțin mai mult decât
  // unul spre est. Compensăm diferența înaintea rotației cu 90°.
  const latitude = (endpoints[0][1] + endpoints[1][1]) * Math.PI / 360
  const ratio = 1 + ((1 - 1 / 298.257223563) ** -2 - 1) * Math.cos(latitude) ** 2
  const det = -dv * dv / ratio - du * du * ratio
  function local(x, y) {
    return [p + (dv * x - du * y) / det, q + (-du * ratio * x - dv * y / ratio) / det]
  }
  return {u, v, origin: [p, q], east: local(2 ** -17, 0), south: local(0, 2 ** -17)}
}

// Imaginea este un pătrat unitar. Coloanele matricei sunt cele două
// laturi proiectate pe ecran, inclusiv în vederea ortografică oblică.
function matrix(project, origin, right, bottom) {
  const [x, y] = project(...origin)
  const [r, s] = project(...right), [t, u] = project(...bottom)
  return [r - x, s - y, t - x, u - y, x, y]
}

function raster(data, {mode, edition, project}) {
  if (mode === 'satellite') {
    const {image, local} = data.satellite
    return {url: image, transform: matrix(project, ...local.slice(0, 3))}
  }
  const key = edition === 'festival' || edition === 'bpmap' ? 'bpmap' : 'nbmap'
  const {image, factor: [a, b], origin_m: [x, y]} = data.registration[key]
  const [w, h] = image.size
  // factor × (coloană − i × linie) + origine, în pixelii imaginii integrale.
  return {url: image.url, size: image.size, transform: matrix(project,
    [x, y], [x + a * w, y + b * w], [x + b * h, y - a * h])}
}

// Testul de intersecție folosește toate cele patru axe separatoare.
// Mai întâi limităm indicii în grila OSM, apoi verificăm axele ecranului.
// Astfel nu cerem colțurile invizibile ale unei vederi rotite.
function visibleTiles(frame, {project, width, height}) {
  const [a, b, c, d, x, y] = matrix(project, frame.origin, frame.east, frame.south)
  const det = a * d - b * c
  if (!Number.isFinite(det) || Math.abs(det) < 1e-8) return []
  const corners = [[0, 0], [width, 0], [0, height], [width, height]]
  const cols = corners.map(([i, j]) => ((i - x) * d - (j - y) * c) / det)
  const rows = corners.map(([i, j]) => ((j - y) * a - (i - x) * b) / det)
  // 256 px CSS pe dală. Coborâm nivelul în vederile foarte largi sau razante.
  const zoom = Math.min(19, Math.max(0, 17 + Math.round(Math.log2(Math.sqrt(Math.abs(det)) / 256))))
  for (let z = zoom; z >= 0; z--) {
    const n = 2 ** z, scale = 2 ** (17 - z)
    const col = frame.u * n, row = frame.v * n
    const left = Math.max(0, Math.floor(col + Math.min(...cols) / scale))
    const right = Math.min(n, Math.ceil(col + Math.max(...cols) / scale))
    const top = Math.max(0, Math.floor(row + Math.min(...rows) / scale))
    const bottom = Math.min(n, Math.ceil(row + Math.max(...rows) / scale))
    if ((right - left) * (bottom - top) > 512) continue
    const tiles = []
    const dx = (Math.abs(a) + Math.abs(c)) * scale / 2
    const dy = (Math.abs(b) + Math.abs(d)) * scale / 2
    for (let j = top; j < bottom; j++) {
      for (let i = left; i < right; i++) {
        const tx = x + ((i - col) * a + (j - row) * c) * scale
        const ty = y + ((i - col) * b + (j - row) * d) * scale
        const cx = tx + (a + c) * scale / 2, cy = ty + (b + d) * scale / 2
        if (cx + dx <= 0 || cx - dx >= width || cy + dy <= 0 || cy - dy >= height) continue
        tiles.push({
          url: `https://tile.openstreetmap.org/${z}/${i}/${j}.png`,
          transform: [a * scale, b * scale, c * scale, d * scale, tx, ty],
          distance: Math.hypot(cx - width / 2, cy - height / 2)
        })
      }
    }
    if (tiles.length <= 48) return tiles.sort((l, r) => l.distance - r.distance)
  }
  return []
}

export function createGround(canvas, data, notify) {
  const ctx = canvas.getContext('2d')
  // Doar imaginile din cadru. La revenire browserul gestionează cache-ul HTTP.
  const images = new Map()
  let items = [], frame, mode, dpi, timer, status

  function paint() {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    if (mode === 'none') return
    let pending = false, failed = !items.length
    ctx.imageSmoothingEnabled = mode !== 'satellite'
    for (const {url, transform} of items) {
      const entry = images.get(url)
      if (entry?.state === 'ready') {
        ctx.setTransform(...transform.map(value => value * dpi))
        ctx.drawImage(entry.image, 0, 0, 1, 1)
      } else if (entry?.state === 'error') failed = true
      else pending = true
    }
    const next = failed ? 'error' : pending ? 'loading' : 'ready'
    if (next !== status) {
      status = next
      notify(next)
    }
  }

  function load() {
    if (timer != null) return
    let active = 0
    for (const entry of images.values()) if (entry.state === 'loading') active++
    for (const {url, size} of items) {
      if (active >= 4) break
      if (images.has(url)) continue
      const image = new Image()
      const entry = {image, state: 'loading'}
      images.set(url, entry)
      active++
      function finish(ok) {
        if (images.get(url) !== entry || entry.state !== 'loading') return
        clearTimeout(entry.timeout)
        entry.state = ok ? 'ready' : 'error'
        image.onload = image.onerror = null
        if (!ok) image.removeAttribute('src')
        paint()
        load()
      }
      image.onload = () => finish(!size || (image.naturalWidth === size[0] && image.naturalHeight === size[1]))
      image.onerror = () => finish(false)
      image.referrerPolicy = 'strict-origin-when-cross-origin'
      entry.timeout = setTimeout(() => finish(false), 20000)
      image.src = url
    }
  }

  return function draw(view) {
    const previous = items
    mode = view.mode
    dpi = view.dpi
    items = []
    if (mode !== 'none' && view.width > 0 && view.height > 0) {
      try {
        items = mode === 'osm' ? visibleTiles(frame ??= osmFrame(data), view) : [raster(data, view)]
        if (items.some(item => !item.url || !item.transform.every(Number.isFinite))) items = []
      } catch {
        // Un atlas incomplet nu trebuie să blocheze vizorul 3D.
        items = []
      }
    }
    const visible = new Set(items.map(item => item.url))
    for (const [url, entry] of images) {
      if (visible.has(url)) continue
      images.delete(url)
      clearTimeout(entry.timeout)
      entry.image.onload = entry.image.onerror = null
      if (entry.state === 'loading') entry.image.removeAttribute('src')
    }
    const changed = previous.length !== items.length || previous.some(item => !visible.has(item.url))
    if (changed) {
      clearTimeout(timer)
      timer = null
    }
    if (mode === 'none') status = undefined
    if (changed && mode === 'osm' && items.length > images.size) {
      timer = setTimeout(() => { timer = null; load() }, 120)
    }
    paint()
    load()
  }
}
