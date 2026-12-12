import * as T from 'three'
import {land} from './land.js'
import {sea} from './sea.js'
import {rail, streets} from './roads.js'
import {town, farmyards} from './town.js'
import {grove} from './grove.js'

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
  land(base, rng)
  const waves = sea(base, rng)
  rail(group('Cale ferată', -285, 0), rng)
  const lights = streets(group('Rețea stradală', 278, 213), rng)
  const buildings = town(group('Stațiune de coastă', -70, 213), rng)
  farmyards(group('Ferme din nord', -172, -680))
  const blades = grove(group('Perdele de vegetație', -298, 0), rng)

  for (const object of editable) edit(object.name, object)

  return (time, {night, camera, quality}) => {
    const power = T.MathUtils.smoothstep(night, .24, .69)
    const detail = quality === 'high' && camera.position.y < 380
    waves(time, night)
    buildings(power, detail)
    lights(power)
    blades.visible = detail && camera.position.y < 60
  }
}
