// Exercițiu · Reconstrucție 3D. Numai măsurători proprii în pixeli.
// Fișa COMPARATIE.md descrie originea, convenția și limitele fiecărui șir.
import * as T from 'three'
import { registerHooks } from 'node:module'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const panorama = [
  [1747,200], [1796,213], [1839,243], [1874,285], [1897,339],
  [1905,396], [1896,452], [1873,498], [1837,536], [1794,556],
  [1745,560], [1697,543], [1655,514], [1624,470], [1604,420],
  [1596,365], [1604,311], [1624,264], [1657,228], [1699,206]
]
const film = [
  [655,30], [688,33], [721,47], [743,70], [754,101],
  [760,135], null, [743,196], [721,220], null,
  [668,241], null, null, [598,209], [584,185],
  [573,153], [575,120], [582,88], [603,60], [628,40]
]
const swingsFilm = [
  [551,417], [658,428], [739,496], [757,609], [689,726],
  [554,786], [422,752], [358,654], [373,546]
]
// Centrul suspensiei, lățimea plafonului și distanța până la baza coșului.
const gallery = [[1744,536,34,38],[1774,473,35,38],[1823,422,36,38],[1888,386,36,39]]
const about = [[1438,289,49,55],[1505,362,49,55],[1550,451,49,55]]
const distance = ([x,y],[u,v]) => Math.hypot(x-u,y-v)

function errors(d) {
  return {
    n: d.length,
    rms: Math.sqrt(d.reduce((s,x) => s+x*x,0)/d.length),
    max: Math.max(...d.map(Math.abs))
  }
}

// Baza proiectivă trimite cele trei axe în primele trei puncte și
// suma axelor în al patrulea. Elimină translația, scara și perspectiva
// planului comun fără a presupune o focală sau o poziție a camerei.
function basis([a,b,c,d]) {
  const m = new T.Matrix3().set(a[0],b[0],c[0], a[1],b[1],c[1], 1,1,1)
  const {x,y,z} = new T.Vector3(...d,1).applyMatrix3(m.clone().invert())
  return m.multiply(new T.Matrix3().set(x,0,0, 0,y,0, 0,0,z))
}

function project(source, target) {
  const h = basis(target).multiply(basis(source).invert())
  return ([u,v]) => {
    const {x,y,z} = new T.Vector3(u,v,1).applyMatrix3(h)
    return [x/z, y/z]
  }
}

const quarters = a => [0,1,2,3].map(i => a[i*a.length/4])

function wheelError(points, photo, anchors = quarters(photo)) {
  const transform = project(quarters(points), anchors)
  const predicted = points.map(transform)
  const held = photo.filter((p,i) => p && i%5 !== 0)
  return errors(held.map(p => Math.min(...predicted.map(q => distance(p,q)))))
}

// Fiecare coordonată de calibrare se deplasează independent cu ±2 px.
// Nu perturbăm și punctele verificate în aceeași probă.
function sensitivity(points) {
  const rms = []
  for (let mask = 0; mask < 256; mask++) {
    const anchors = quarters(panorama).map((p,i) =>
      p.map((v,j) => v + ((mask >> (2*i+j)) & 1 ? 2 : -2)))
    rms.push(wheelError(points,panorama,anchors).rms)
  }
  return [Math.min(...rms),Math.max(...rms)]
}

// Citim benzile de rază constantă din vârfurile celor două jante.
// Excludem zona butucului și inelul exterior folosit la calibrare.
function hoops(points, mesh) {
  const radius = Math.hypot(...points[0])
  const pos = mesh.geometry.attributes.position
  const radii = []
  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i),pos.getY(i))/radius
    if (r > .12 && r < .85) radii.push(r)
  }
  radii.sort((a,b) => a-b)
  const bands = []
  for (const r of radii) {
    if (!bands.length || r-bands.at(-1)[0] > .02) bands.push([r,r])
    else bands.at(-1)[1] = r
  }
  const rectify = project(quarters(panorama),quarters(points))
  const readings = [
    [[1746,345],[1716,377]],
    [[1746,320],[1801,385],[1746,442],[1694,375]],
    [[1747,265],[1848,390],[1746,495],[1649,370]]
  ]
  return {
    foto: readings.map(row => row.reduce((sum,p) => sum+Math.hypot(...rectify(p))/radius,0)/row.length),
    model: bands.map(([a,b]) => (a+b)/2)
  }
}

function armError(points) {
  const train = [0,2,5,7]
  const transform = project(train.map(i => points[i]), train.map(i => swingsFilm[i]))
  return errors([1,3,4,6,8].map(i => distance(transform(points[i]), swingsFilm[i])))
}

function cabinError(cabins, radius, photo) {
  const chords = photo.slice(1).map((p,i) => distance(p,photo[i]))
  const pitch = chords.reduce((s,v) => s+v,0)/chords.length
  // Aceeași scară pentru ambele versiuni, după cele 20 de intervale observate.
  const scale = pitch / (2*Math.sin(Math.PI/20)*radius)
  const size = new T.Box3()
  for (const mesh of cabins.parent.children) {
    if (!mesh.isInstancedMesh) continue
    mesh.geometry.computeBoundingBox()
    size.union(mesh.geometry.boundingBox)
  }
  return errors(photo.flatMap(([,,w,h]) => [(size.max.x-size.min.x)*scale-w, -size.min.y*scale-h]))
}

function tips(mesh) {
  // Vârfurile becurilor sunt punctele cele mai înalte ale coroanei.
  const attr = mesh.geometry.attributes.position
  mesh.geometry.computeBoundingBox()
  const top = mesh.geometry.boundingBox.max.y
  const xy = new Map()
  for (let i = 0; i < attr.count; i++) {
    if (attr.getY(i) !== top) continue
    const x = attr.getX(i), z = attr.getZ(i)
    xy.set(Math.atan2(x,z), [x,z])
  }
  return [...xy.entries()].sort(([a],[b]) => a-b).map(([,p]) => p)
}

// Dinspre poartă, comparăm ridicarea vârfurilor deasupra centurii de jos.
// Aproximație frontală. Înălțimea și lățimea nu sunt în același plan.
function crownError(root, arms) {
  const lights = root.getObjectByName('Lumini de carusel')
  const canopy = root.getObjectByName('Coroană și leagăne').geometry.attributes.position
  let base = Infinity
  for (let i = 0; i < canopy.count; i++) {
    if (Math.hypot(canopy.getX(i),canopy.getZ(i)) < 2) base = Math.min(base,canopy.getY(i))
  }
  const tip = lights.geometry.boundingBox.max.y-.146
  const halfWidth = (897-614)/2
  const rise = 201-(115+128)/2
  return (tip-base)*halfWidth/Math.hypot(...arms[0])-rise
}

// Cadrul inferior al băncilor la 45° în jurul axului. În fotografia
// din clip se văd colțurile de la x = 62, 203, 360 și 506.
function gapError(arm) {
  const mesh = arm.getObjectByName('Scaune și bare de sprijin')
  const pos = mesh.geometry.attributes.position
  mesh.geometry.computeBoundingBox()
  const bottom = []
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) === mesh.geometry.boundingBox.min.y) bottom.push([pos.getX(i),pos.getZ(i)])
  }
  // Măsurăm distanța dintre colțurile exterioare vizibile. Latura
  // dinspre centrul instalației ar da o altă deschidere.
  const radius = Math.max(...bottom.map(([x,z]) => Math.hypot(x,z)))
  const corners = bottom.filter(([x,z]) => Math.hypot(x,z) > radius-.001)
    .map(([x,z]) => Math.abs(x+z))
  return (506-62)*Math.min(...corners)/Math.max(...corners)-(360-203)
}

function pendulumError(arm, [p,j,c,left,right]) {
  const disc = arm.getObjectByName('Disc rotitor')
  const joint = arm.getObjectByName('Articulație')
  const length = -disc.position.y - (joint?.position.y ?? 0)
  const scale = distance(p,c)/length
  const box = new T.Box3().setFromObject(disc, true)
  const width = (box.max.x-box.min.x)*scale
  const fraction = joint && -joint.position.y/length
  return {
    lățime: width-distance(left,right),
    articulație: joint ? distance(j, p.map((v,i) => v+fraction*(c[i]-v))) : null
  }
}

export function measure({ wheel, pendulum, swings, finishes }) {
  const root = new T.Group()
  const mat = { ...finishes(() => .5), detail() {} }
  for (const build of [wheel,pendulum,swings]) build(root,mat)(0)
  root.updateMatrixWorld(true)
  const cabins = root.getObjectByName('Cabine suspendate')
  const points = Array.from({ length: cabins.count }, (_,i) => {
    const m = new T.Matrix4()
    cabins.getMatrixAt(i,m)
    return [m.elements[12], -m.elements[13]]
  })
  const radius = Math.hypot(...points[0])
  const arms = tips(root.getObjectByName('Lumini de carusel'))
  const arm = root.getObjectByName('Pendul')
  return {
    cabine: cabins.count,
    brațe: arms.length,
    roataFoto: wheelError(points,panorama),
    roataVideo: wheelError(points,film),
    sensibilitateFoto: sensitivity(points),
    cercuriRelative: hoops(points, root.getObjectByName('Coroane și spițe')),
    caruselVideo: armError(arms),
    coroanăPoartă: crownError(root,arms),
    conturGalerie: cabinError(cabins,radius,gallery),
    conturDespre: cabinError(cabins,radius,about),
    golBănciVideo: gapError(arm),
    pendulGalerie: pendulumError(arm, [[795,165],[906,411],[966,570],[846,558],[1080,554]]),
    pendulPoartă: pendulumError(arm, [[635,649],[502,707],[391,751],[360,691],[410,823]])
  }
}

if (import.meta.main) {
  // Opțional, citim numai cele trei module din revizia locală fixă.
  // Nu schimbăm fișierele de lucru și nu încărcăm fotografii.
  const baseline = process.argv.includes('--baza')
  const revision = '76b379246089aff20414ec0548b1bca43dd947ef'
  const dir = new URL('.',import.meta.url)
  const modules = new Map(['wheel.js','machines.js','geometry.js'].map(name => [new URL(name,dir).href,name]))
  if (baseline) registerHooks({
    load(url,context,next) {
      if (!modules.has(url)) return next(url,context)
      const path = revision+':festival/sectors/rides/'+modules.get(url)
      const source = execFileSync('git',['show',path],{cwd:fileURLToPath(dir)})
      return {format:'module',source,shortCircuit:true}
    }
  })
  const model = Object.assign({}, ...await Promise.all([...modules.keys()].map(url => import(url))))
  console.log('Exercițiu · Reconstrucție 3D ·', baseline ? revision : 'copia de lucru')
  console.log(JSON.stringify(measure(model), (_,v) => typeof v === 'number' ? +v.toFixed(3) : v, 2))
}
