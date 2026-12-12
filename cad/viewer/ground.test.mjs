import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createGround} from './ground.mjs'

// Repere Atlas 6c1ebba, suficiente și într-o copie fără exporturile CAD.
const data = {
  geodesy: {
    operation: 'EPSG:15995',
    parcel_P9_P32_lonlat: [[28.647544114740075, 43.965099905944136], [28.64555451855674, 43.96168160483094]]
  },
  parcel: {local: {8: [260, 206.1241039822854], 31: [260, -206.1241039822854]}},
  registration: {
    bpmap: {
      image: {url: 'bp.webp', size: [1600, 1304]},
      factor: [0.6156152690895512, 0.297698698612723], origin_m: [-843.6400563255906, 203.18655114195064],
      controls: [{pixel: [741, 754], local: [-163.00432317624006, -40.39262607954322]}]
    },
    nbmap: {
      image: {url: 'nb.webp', size: [3840, 2016]},
      factor: [0.281041502192573, 0.01592439817977367], origin_m: [-740.2603720754088, 289.0347228490602],
      controls: [{pixel: [1970, 1282], local: [-166.19353428957015, -39.88941854766426]}]
    }
  },
  satellite: {image: 'data:image/png;base64,test', local: [[-90, 60], [110, 110], [-40, -140]]}
}

const view = {
  mode: 'osm', edition: 'festival', width: 1600, height: 1060, dpi: 2,
  project: (x, y) => [800 + 0.8 * x + 0.6 * y, 530 + 0.36 * x - 0.48 * y]
}

function setup(t, model = data) {
  t.mock.timers.enable({apis: ['setTimeout']})
  const requests = [], states = [], drawings = []
  const old = globalThis.Image
  globalThis.Image = class {
    set src(url) { this.url = url; requests.push(this) }
    removeAttribute(key) { assert.equal(key, 'src'); this.cancelled = true }
    resolve([w, h] = [256, 256]) {
      this.naturalWidth = w
      this.naturalHeight = h
      this.onload()
    }
  }
  t.after(() => { if (old) globalThis.Image = old; else delete globalThis.Image })
  const ctx = {
    clearRect() { drawings.length = 0 },
    setTransform(...matrix) { this.matrix = matrix },
    drawImage(image, x, y, w, h) {
      const [a, b, c, d, e, f] = this.matrix
      drawings.push({url: image.url, point: (u, v) => [
        (a * (x + w * u) + c * (y + h * v) + e) / view.dpi,
        (b * (x + w * u) + d * (y + h * v) + f) / view.dpi
      ]})
    }
  }
  const draw = createGround({getContext: () => ctx}, model, state => states.push(state))
  return {draw: opts => draw({...view, ...opts}), requests, states, drawings}
}

function close([x, y], [a, b], tolerance = 1e-8) {
  assert.ok(Math.hypot(x - a, y - b) <= tolerance, `${x},${y} ≠ ${a},${b}`)
}

function checkOfficial(t, model) {
  const {draw, requests, states, drawings} = setup(t, model)
  for (const edition of ['festival', 'bpmap', 'park', 'nbmap', 'zoning', 'site']) {
    const reg = model.registration[['festival', 'bpmap'].includes(edition) ? 'bpmap' : 'nbmap']
    draw({mode: 'official', edition})
    const image = requests.at(-1)
    assert.equal(image.url, reg.image.url)
    const [w, h] = reg.image.size
    if (image.onload) image.resolve([w, h])
    for (const {pixel: [u, v], local} of [...reg.controls, ...(reg.locations || [])]) {
      close(drawings[0].point(u / w, v / h), view.project(...local))
    }
  }
  assert.equal(requests.length, 2)
  assert.deepEqual(states, ['loading', 'ready', 'loading', 'ready'])
}

test('Ambele ilustrații folosesc pixelii integrali și reperele propriei ediții', t => checkOfficial(t, data))

test('Sentinel urmează ultima proiecție. Anularea ignoră sosirile întârziate', t => {
  const {draw, requests, drawings, states} = setup(t)
  draw({mode: 'none'})
  assert.equal(requests.length, 0)
  draw({mode: 'official'})
  const late = requests[0].onload
  draw({mode: 'satellite'})
  assert.equal(requests[0].cancelled, true)
  assert.equal(requests[1].url, data.satellite.image)
  const project = (x, y) => [500 + x, 350 - y]
  draw({mode: 'satellite', project})
  requests[1].resolve([160, 160])
  late()
  assert.deepEqual(states, ['loading', 'ready'])
  close(drawings[0].point(0, 0), project(-90, 60))
  close(drawings[0].point(1, 1), project(160, -90))
  draw({mode: 'none'})
  assert.equal(drawings.length, 0)
})

test('Un fișier schimbat sau indisponibil nu afișează un fundal fals', t => {
  const {draw, requests, states, drawings} = setup(t)
  draw({mode: 'official'})
  requests[0].resolve([800, 600])
  draw({mode: 'official'})
  assert.equal(requests.length, 1)
  draw({mode: 'official', edition: 'park'})
  requests[1].onerror()
  assert.deepEqual(states, ['loading', 'error', 'loading', 'error'])
  assert.equal(drawings.length, 0)
})

test('O solicitare fără răspuns expiră și poate fi reluată la reactivare', t => {
  const {draw, requests, states} = setup(t)
  draw({mode: 'official'})
  t.mock.timers.tick(20000)
  assert.equal(requests[0].cancelled, true)
  draw({mode: 'none'})
  draw({mode: 'official'})
  requests[1].resolve([1600, 1304])
  assert.deepEqual(states, ['loading', 'error', 'loading', 'ready'])
})

function tile(url) {
  assert.match(url, /^https:\/\/tile\.openstreetmap\.org\/\d+\/\d+\/\d+\.png$/)
  return url.slice(0, -4).split('/').slice(-3).map(Number)
}

function checkMap(t, model, pairs) {
  const {draw, requests, states, drawings} = setup(t, model)
  draw()
  t.mock.timers.tick(80)
  draw()
  t.mock.timers.tick(40)
  assert.equal(requests.length, 4)
  for (const req of requests) {
    assert.equal(req.referrerPolicy, 'strict-origin-when-cross-origin')
    req.resolve()
  }
  assert.deepEqual(states, ['loading', 'ready'])
  assert.ok(requests.length <= 48)
  assert.equal(new Set(requests.map(r => r.url)).size, requests.length)
  const [z] = tile(drawings[0].url)
  for (const [[lon, lat], local, tolerance] of pairs) {
    const x = (lon + 180) * 2 ** z / 360
    const y = (1 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / Math.PI) * 2 ** (z - 1)
    const found = drawings.find(({url}) => {
      const [, i, j] = tile(url)
      return i === Math.floor(x) && j === Math.floor(y)
    })
    assert.ok(found, `Lipsește dala pentru ${lon},${lat}`)
    close(found.point(x % 1, y % 1), view.project(...local), tolerance)
  }
  for (const {point} of drawings) {
    const corners = [[0, 0], [1, 0], [0, 1], [1, 1]].map(p => point(...p))
    for (const [axis, max] of [view.width, view.height].entries()) {
      assert.ok(corners.some(p => p[axis] > 0) && corners.some(p => p[axis] < max))
    }
  }
}

test('P9, P32 și două vârfuri DTAC WGS84 coincid cu proiecția oblică pe dalele vizibile', t => {
  checkMap(t, data, [
    [data.geodesy.parcel_P9_P32_lonlat[0], data.parcel.local[8], 1e-6],
    [data.geodesy.parcel_P9_P32_lonlat[1], data.parcel.local[31], 1e-6],
    [[28.641141893047354, 43.966927279869324], [-292.642321540639, 194.18551458287763], 0.04],
    [[28.638722879209414, 43.962795136882185], [-293.7096018825805, -304.5828272042762], 0.04]
  ])
})

test('OSM renunță la cereri la navigare, fără reîncercări continue după eroare', t => {
  const {draw, requests, states, drawings} = setup(t)
  draw()
  draw({mode: 'none'})
  t.mock.timers.tick(200)
  assert.equal(requests.length, 0)
  draw()
  t.mock.timers.tick(200)
  const late = requests[1].onload
  requests[0].onerror()
  draw()
  assert.equal(states.at(-1), 'error')
  assert.equal(requests.length, 5)
  draw({mode: 'none'})
  late()
  t.mock.timers.tick(1000)
  assert.ok(requests.slice(1).every(req => req.cancelled))
  assert.equal(requests.length, 5)
  assert.equal(drawings.length, 0)
})

// CAD_ATLAS indică directorul care conține model.json și Proiect/.
if (process.env.CAD_ATLAS) {
  const read = file => JSON.parse(readFileSync(join(process.env.CAD_ATLAS, file), 'utf8'))
  const atlas = read('model.json')
  test('Atlas generat · toate reperele și amplasările ambelor ilustrații', t => checkOfficial(t, atlas))
  test('Atlas generat · toate vârfurile DTAC', t => {
    const ring = read('Proiect/amplasament.geojson').features[0].geometry.coordinates[0]
    checkMap(t, atlas, ring.map((ll, i) => [ll, atlas.project.local[i], 0.04]))
  })
  test('Atlas generat · toate coordonatele WGS84 ale traseelor OSM', t => {
    const raw = read('Proiect/osm.json').ways
    const pairs = atlas.osm.ways.flatMap(way => {
      const {lonlat} = raw.find(w => w.id === way.id)
      return way.local.map((point, i) => [lonlat[i], point, 0.09])
    })
    checkMap(t, atlas, pairs)
  })
}
