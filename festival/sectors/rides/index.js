import * as T from 'three'
import { finishes, group, sides, coral, teal, amber } from './geometry.js'
import { wheel } from './wheel.js'
import { pendulum, swings, bumperCars } from './machines.js'
import { plaza } from './plazas.js'
import { planets, tent } from './park.js'

export function create({ root, edit, rng }) {
  const closeups = []
  const mat = {
    ...finishes(rng), rng,
    detail(object, distance) { closeups.push({ object, distance }) }
  }
  const park = group(root, 'Exclusiv în parc')
  park.visible = false
  function place(name, x, z, parent = root, visible = true) {
    const object = group(parent, name, x, 0, z)
    object.visible = visible
    edit(name, object)
    return object
  }

  mat.pave(root, -135, -72, 140, 54)
  const turnWheel = wheel(place('Roata panoramică', -141, -71), mat)
  const terraces = plaza(place('Terasele roții', -135, -72), mat)
  for (const x of [-47, 42]) {
    terraces.festoon(x-10, -14, 10, 0, 2)
    terraces.festoon(x-10, 14, 10, 0, 2)
    for (const s of sides) {
      terraces.planter(x+s*12, 0)
      for (const k of sides) terraces.umbrella(x+s*6, k*7, s === k ? coral : teal)
    }
  }
  terraces.finish()

  mat.pave(root, -144.5, -147, 109, 86)
  const swing = pendulum(place('Pendulul cu disc', -166, -137), mat)
  const spin = swings(place('Caruselul cu leagăne', -113, -129), mat)
  const drive = bumperCars(place('Mașinuțele electrice', -119, -171.3), mat)
  const north = plaza(place('Jocurile din nord', -171, -178), mat)
  north.stalls(0, 0, 1, 5)
  north.festoon(-18, 8, 12, 0, 3)
  for (const s of sides) north.planter(22*s, 5)
  north.finish()

  mat.pave(root, 188.5, 121.5, 117, 123)
  const games = plaza(place('Pavilioanele de jocuri', 188.5, 121.5), mat)
  for (const s of sides) {
    games.arcade(34*s, 0)
    // Lăsăm libere toboganele, cupola albă și fântâna de la est.
    games.stalls(s > 0 ? 0 : -14, 42*s, -s, s > 0 ? 9 : 7)
    games.festoon(-42, 30*s, 14, 0, s > 0 ? 6 : 4)
    games.festoon(15*s, -24, 0, 12, 4)
    for (const k of sides) {
      if(s<0 || k>0) games.planter(44*s, 42*k)
      games.planter(22*s, 18*k)
      games.umbrella(9*s, 21*k, s === k ? amber : teal)
    }
  }
  const turnCups = games.cups()
  games.finish()

  mat.pave(park, -137.5, 75, 231, 234, true)
  const turnPlanets = planets(place('Muzeul Planetelor', -140, 23, park), mat)
  const flag = tent(place('Cortul circular', -181, 134, park, false), mat)

  // Small contact cards contribute little at altitude or across the site.
  const contacts = []
  root.traverse(object => {
    if (object.name === 'Contact' && object.material === mat.contact) contacts.push(object)
  })
  const eye = new T.Vector3(), center = new T.Vector3()
  function update(time, state) {
    const inPark = state.edition === 'park'
    park.visible = inPark
    mat.light(state.night)
    turnWheel(time)
    swing(time)
    spin(time)
    drive(time)
    turnCups(time)
    state.camera.getWorldPosition(eye)
    if (inPark) {
      turnPlanets(time, state, eye)
      flag(time)
    }
    for (const card of contacts) {
      card.visible = card.getWorldPosition(center).distanceToSquared(eye) < 173**2
    }
    for (const { object, distance } of closeups) {
      object.visible = state.quality === 'high' &&
        object.getWorldPosition(center).distanceToSquared(eye) < distance**2
    }
  }

  // Valid initial transforms for inspection and static export before frame one.
  turnWheel(0)
  swing(0)
  spin(0)
  drive(0)
  turnCups(0)
  mat.light(0)
  return update
}
