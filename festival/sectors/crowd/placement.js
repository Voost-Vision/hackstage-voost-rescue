import {strideLength} from './gait.js'

// Coordonatele sunt relative la pivotul de pe sol. +Z este înaintea figurii.
const tau = 2 * Math.PI

function person(rng, x, z, yaw, style) {
  const scale = 0.9 + (rng() + rng()) * 0.1
  const shade = 0.69 + rng() * 0.46
  return {
    x, z, yaw, style, scale, width: scale * (0.9 + rng() * 0.22),
    r: shade * (0.74 + rng() * 0.53), g: shade, b: shade * (0.78 + rng() * 0.47),
    phase: tau * rng(), rate: ((rng() < 0.25 ? 3.1 : 6.2) + rng() * 0.6) * (style < 14 ? 0.36 : 1),
    track: null, near: false, distance: 0,
  }
}

function audience(rng, width, depth, count, stageX, stageZ, main = false) {
  const people = []
  const gap = 0.65
  const size = gap / Math.SQRT2
  const stride = Math.ceil(width / size) + 4
  const cells = new Array(stride * (Math.ceil(depth / size) + 4))
  const columns = [-2, -1, 0, 1, 2]

  // Mai mulți spectatori către rampă, cu margini neregulate și spații între grupuri.
  candidates: for (let n = 0; n < count * 30 && people.length < count; n++) {
    const x = (rng() - 0.5) * (width - 2)
    const z = (rng() - 0.5) * (depth - 2)
    if (main && (Math.abs(x) < 8 || (Math.abs(x) < 14 && z > -7 && z < 13))) continue
    // Peluza din spate are un rond și două alei spre zona minerală.
    if (!main && stageZ === 44.5) {
      if ((Math.abs(x)-28)**2 + (z+19.5)**2 < 6**2) continue
      if (Math.abs(x)<4.4 && Math.abs(z+13)<3.8) continue
    }
    if (main && z < -4) {
      const px = x - 52, pz = z + 43
      if (px*px + pz*pz < 12*12) continue
      if ((Math.abs(pz + px*.51) < 3 || Math.abs(pz - px*.61) < 3) && rng() < .9) continue
      if (z < -14 && rng() < .66) continue
    }
    const front = 0.5 + Math.sign(stageZ) * z / depth
    const center = 1 - (2 * x / width) ** 2
    const pockets = 0.7 + 0.3 * Math.sin(x * 0.32 + z * 0.17) * Math.sin(z * 0.46)
    if (rng() > (0.13 + front ** 1.5) * (0.35 + center) * pockets) continue
    const cell = Math.floor((z + depth / 2) / size) * stride + Math.floor((x + width / 2) / size)
    for (let i = cell - 2 * stride; i <= cell + 2 * stride; i += stride) {
      for (const dx of columns) {
        const p = cells[i + dx]
        if (p && (p.x - x) ** 2 + (p.z - z) ** 2 < gap ** 2) continue candidates
      }
    }
    const yaw = Math.atan2(stageX - x, stageZ - z) + (rng() - 0.5) * (rng() < 0.1 ? 3 : 0.7)
    const cheers = rng() < 0.1 + front * 0.38
    const p = person(rng, x, z, yaw, cheers ? 14 + Math.floor(rng() * 10) : Math.floor(rng() * 14))
    people.push(p)
    cells[cell] = p
  }
  return people
}

// Două circuite concentrice, întoarceri în semicerc și perechi oprite pe margini.
function promenade(rng, sections, vertical, narrow = false) {
  const people = []
  for (const [start, end] of sections) {
    for (const radius of [1.05, narrow ? 2.6 : 2.85]) {
      const length = end - start
      const lap = 2 * length + tau * radius
      const speed = radius === 1.05 ? 1.36 : 1.09
      const slots = Math.floor(lap / 1.5)
      for (let i = 0; i < slots; i++) {
        if (rng() < 0.52) continue
        const p = person(rng, 0, 0, 0, 24 + Math.floor(rng() * 6))
        p.track = {start, end, radius, length, lap, speed, vertical, drift: rng() * 0.62 - 0.31, offset: (i + rng() * 0.43) * lap / slots}
        if (narrow) p.track.drift *= 0.5
        p.rate = tau * speed / (strideLength(p.style) * p.scale)
        people.push(p)
      }
    }
    if (narrow) continue
    for (const side of [-1, 1]) {
      for (let a = start + 2; a < end - 2; a += 5 + rng() * 11) {
        for (const sign of [-1, 1]) {
          const u = a + sign * 0.52, v = side * (4.38 + rng() * 0.48)
          const yaw = (vertical ? 0 : Math.PI / 2) + (sign > 0 ? Math.PI : 0) + (rng() - 0.5) * 0.68
          people.push(person(rng, vertical ? v : u, vertical ? u : v, yaw, Math.floor(rng() * 8)))
        }
      }
    }
  }
  // Amestecul păstrează ambele sensuri și ambele tronsoane la densitate mică.
  for (let i = people.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = people[i]
    people[i] = people[j]
    people[j] = tmp
  }
  return people
}

export function walk(p, time) {
  const {start, end, radius, length, lap, speed, vertical, offset, drift} = p.track
  const distance = ((offset + speed * time) % lap + lap) % lap
  const back = distance >= lap / 2
  const d = back ? distance - lap / 2 : distance
  const angle = Math.max(0, d - length) / radius
  const clearance = Math.min(1, Math.max(0, Math.min(d, length - d) / 2))
  const wave = p.track.spread ? .32 * Math.sin(.122 * (back ? end - d : start + d) + .48 * time + p.phase) : 0
  const lane = radius + clearance * (drift + 0.19 * Math.sin(time * 0.47 + p.phase) + wave)
  const along = Math.min(d, length) + lane * Math.sin(angle)
  const u = back ? end - along : start + along
  const v = (back ? lane : -lane) * Math.cos(angle)
  p.x = vertical ? v : u
  p.z = vertical ? u : v
  p.yaw = (vertical ? angle : Math.PI / 2 - angle) + (back ? Math.PI : 0)
}

// Două cercuri de conversație, cu participanții întorși spre interior.
function friends(rng) {
  return Array.from({length: 7}, (_, i) => {
    const side = i % 2 ? -1 : 1
    const angle = tau * Math.floor(i / 2) / (side < 0 ? 3 : 4) + rng() * 0.31
    const radius = 0.83 + rng() * 0.24
    return person(rng, radius * Math.sin(angle), side * 1.87 + radius * Math.cos(angle),
      angle + Math.PI + (rng() - 0.5) * 0.48, Math.floor(rng() * 14))
  })
}

export function zones(seed) {
  // Un singur eșantion din secvența comună, independent de câte încercări cere plasarea.
  let value = 1 + Math.floor(seed() * 2147483646)
  const rng = () => (value = value * 16807 % 2147483647) / 2147483647
  const areas = [
    {label: 'Publicul scenei principale', x: -140, z: 48, temporary: true,
      people: audience(rng, 164, 156, 12200, 0, 94, true)},
    {label: 'Publicul din Arenă', x: 54, z: 110.5, people: audience(rng, 74, 65, 2350, 0, 44.5)},
    {label: 'Publicul scenei centrale', x: 195.5, z: -116, people: audience(rng, 37, 18, 320, 21, -22)},
    {label: 'Pietoni pe promenada lungă', x: 105, z: -29, people: promenade(rng, [[-125, 125]], false)},
    {label: 'Pietoni pe promenada transversală', x: 43.5, z: -51.5,
      people: promenade(rng, [[-95.5, 11.5], [34.5, 95.5]], true)},
    {label: 'Publicul de la Eclipse', x:229, z:-87, people:audience(rng, 13, 9.5, 65, 0, -10)},
    {label: 'Publicul pergolei', x:-92, z:-143, people:audience(rng, 8, 10, 35, 0, -9)},
    {label: 'Publicul berăriei', x:-227.5, z:-122, people:audience(rng, 19, 5, 39, 0, 7)},
    {label: 'Publicul de la piațetă', x:145, z:5.4, people:audience(rng, 8, 9, 33, -12, 0)},
    {label: 'Pietoni între curțile de nord', x:35, z:-143,
      people:promenade(rng,[[-84,-62],[-30,-5],[17,63],[78,88]],false)},
    {label:'Pietoni în piața de jocuri', x:224.25, z:134, people:promenade(rng,[[-12,12]],true)},
    {label:'Publicul traseului gonflabil', x:178, z:152, people:audience(rng,51,9,142,1,-7)},
    {label:'Publicul cinematografului', x:135.8, z:18, people:audience(rng,12,10,70,-14,-7)},
  ]

  // Generăm completările după cele 13 grupuri, fără a le decala distribuțiile.
  areas[9].park = {label: 'Pietoni pe aleea de vară', x: -31.5, z: -107,
    people: promenade(rng, [[-18.5, 18.5]], false, true)}
  areas[3].park = {label: 'Prieteni la capătul promenadei', x: -30.5, z: -43, people: friends(rng)}
  return areas
}

// Grupuri suplimentare de vară, cu trasee sintetice în culoarele pavate.
// Rotația ultimului grup urmează diagonala aleii între globuri.
export function summerLanes(){
  let value=15019
  const rng=()=>(value=value*16807%2147483647)/2147483647
  const groups=[
    {label:'Trecători între pânze',x:77,z:-109.6,
      people:promenade(rng,[[-72,-46],[-22,1],[14,34],[47,73]],false,true)},
    {label:'Pietoni între terenuri și pavilioane',x:-68.9,z:-74,
      people:promenade(rng,[[-19,15]],true,true)},
    {label:'Vizitatori între globuri',x:-41-64/Math.hypot(1,.8),z:-3+51.2/Math.hypot(1,.8),
      yaw:Math.atan(.8),people:promenade(rng,[[-49,49]],false,true)}
  ]
  // Lățime variabilă pe partea lungă, fără schimbarea razelor la întoarceri.
  for(const p of groups[0].people){
    p.track.drift*=2.38
    p.track.spread=true
  }
  // Grupuri fictive, în afara traseelor de mers. Nicio poziție din film.
  const margin=[]
  for(const [x,z,n] of [[5,-115,3],[14,-104.3,4],[25,-115,3],[34,-105,3],[61,-104.3,4],[67,-114.7,3],
      [80,-104.6,4],[87,-114.6,4],[105,-104.6,5],[120,-114.9,3],[128,-104.8,2],[145,-104.6,3],
      [158,-100,4],[151,-93,4],[163,-93,5],[159,-84,3],[169,-85,5],[175,-69,3],[176,-76,4],
      [166,-90,3],[156,-103,3],[94,-74,3],[113,-92,2],[91,-94,4],[116,-72.6,2]]){
    for(let i=0;i<n;i++){
      const a=i*tau/n+rng()*.16,r=.73+.46*rng()
      margin.push(person(rng,x-109+r*Math.sin(a),z+96+r*Math.cos(a),a+Math.PI+(rng()-.5)*.49,Math.floor(rng()*8)))
    }
  }
  groups.push({label:'Grupuri pe marginea bulevardului',x:109,z:-96,people:margin})
  return groups
}
