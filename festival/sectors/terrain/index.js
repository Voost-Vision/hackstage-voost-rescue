import * as T from 'three'
import {land} from './land.js'
import {sea} from './sea.js'
import {rail, streets} from './roads.js'
import {town, farmyards} from './town.js'
import {grove} from './grove.js'
import {coastline} from './waterline.js'
import {promenade} from './promenade.js'
import {leisure} from './leisure.js'
import {districts} from './districts.js'

export function create({root, edit, rng}) {
  const editable = []
  function group(label, x, z) {
    const object = new T.Group()
    object.position.set(x, 0, z)
    object.name = label
    root.add(object)
    editable.push(object)
    return object
  }
  // Share the pivot across adjoining surfaces to keep their common seams closed.
  const base = group('Platou, faleză și mare', 0, 0)
  const rocks = land(base, rng)
  const waves = sea(base, rng)
  rail(group('Cale ferată', -285, 0), rng)
  const road = group('Rețea stradală', 278, 213)
  const lights = streets(road, rng)
  const resort = group('Stațiune de coastă', -70, 213)
  const buildings = town(resort, rng)
  farmyards(group('Ferme din nord', -172, -680))
  const vegetation = group('Perdele de vegetație', -298, 0)
  const trees = grove(vegetation, rng)
  const shore = coastline(base, rng)
  const walk = promenade(resort)
  const park = leisure(resort)
  const suburbs = districts(resort, road, vegetation, rng)
  const eye = new T.Vector3(), pivot = resort.position.clone()

  for (const object of editable) edit(object.name, object)

  return (time, {night, camera, quality}) => {
    const power = T.MathUtils.smoothstep(night, .24, .69)
    const detail = quality === 'high' && camera.position.y < 380
    waves(time, night)
    // Camera în coordonatele inițiale ale stațiunii, inclusiv după editarea pivotului.
    resort.worldToLocal(camera.getWorldPosition(eye)).add(pivot)
    const close = eye.z < 860
    const near = eye.z > 365 || eye.y > 485
    const central = Math.hypot(eye.x - 180, eye.z - 2110) < 1210
    rocks.visible = eye.z < 1750
    shore(power, detail && eye.x > -180)
    walk(power, near || eye.z > 250, central && eye.y < 540)
    park(power)
    suburbs(power, eye, quality === 'high')
    buildings(power, detail && close)
    lights(power)
    trees(eye.z, detail && camera.position.y < 60)
  }
}
