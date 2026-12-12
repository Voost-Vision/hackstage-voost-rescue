import * as T from 'three'
import repere from '../../analiza/repere.json' with {type:'json'}
import { finishes, group, sides, coral, teal } from './geometry.js'
import { wheel } from './wheel.js'
import { pendulum, swings, bumperCars } from './machines.js'
import { playground } from '../../playground.js'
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
  // Păstrăm proporțiile măsurate local și scalăm întregul ansamblu la cota butucului.
  const [wx,wy,wz] = repere.butuc.xyz
  const support=place('Roata panoramică',wx,wz)
  support.scale.setScalar(wy/21.7)
  const turnWheel=wheel(support,mat)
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
  playground(place('Pavilioanele de jocuri', 188.5, 121.5), mat)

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
  mat.light(0)
  return update
}
