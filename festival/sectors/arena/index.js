import * as T from 'three'
import { Batch } from './geometry.js'
import { buildGallery, palmModels } from './galleries.js'
import { animate, palette, projectors } from './light.js'
import { buildStage, festivalRail } from './stages.js'

const base = 0.025
const quarter = Math.PI / 2

// Dalele și brâurile sunt coplanare, cu muchii comune și fără plane suprapuse.
function plaza(root, m, name, x, z, width, depth, tint) {
  const tiles = new Batch()
  let w = width, d = depth
  for (const [step, color] of [[4, 0xdcd2bc], [0.5, 0x7d8786], [7, tint], [1, 0x696b69], [0.5, 0xe7dabc]]) {
    for (const s of [-1,1]) {
      tiles.floor(x, base, z + s * (d - step) / 2, w, step, color, 6)
      tiles.floor(x + s * (w - step) / 2, base, z, step, d - 2 * step, color, 6)
    }
    w -= step * 2
    d -= step * 2
  }
  tiles.floor(x, base, z, w, d, tint, 6)
  tiles.mount(root, name, m.ground).receiveShadow = true
}

export function create({root, edit, rng}) {
  const m = palette(rng)
  const trees = palmModels()
  const items = []
  plaza(root, m, 'Pavaj · Arena', 53.5, 124, 131, 136, 0x9ca5a7)
  plaza(root, m, 'Pavaj · Scena Centrală', 211, -143, 86, 80, 0xdac7ac)

  function section(name, x, z, yaw, build) {
    const group = new T.Group()
    group.name = name
    group.position.set(x, base, z)
    group.rotation.y = yaw
    root.add(group)
    const b = {body: new Batch(), detail: new Batch(), lights: new Batch(), shade: new Batch(), wash: new Batch()}
    const decorations = build(b, group)
    const structure = b.body.mount(group, 'Construcție', m.surface)
    structure.castShadow = structure.receiveShadow = true
    const detail = b.detail.mount(group, 'Detalii de aproape', m.surface)
    b.lights.mount(group, 'Lămpi și contururi', m.strips)
    b.shade.mount(group, 'Umbre de contact', m.shade, true)
    const wash = b.wash.mount(group, 'Reflexii pe pavaj', m.wash, true)
    wash.visible = false
    if (decorations.palms) decorations.palms[1].visible = false
    items.push({group, detail, wash, ...decorations})
    edit(name, group)
  }

  function stage(name, x, z, yaw, large) {
    section(name, x, z, yaw, (b, group) => {
      buildStage(b, group, m, large)
      return {sweep: projectors(group, b, m, large), rail: festivalRail(group, m.surface, large)}
    })
  }
  function gallery(name, x, z, yaw, bays, levels, accent, portal = false) {
    section(name, x, z, yaw, (b, group) => ({
      palms: buildGallery(b, group, m, trees, rng, {bays, levels, accent, portal})
    }))
  }

  // +Z local privește publicul. Aceeași infrastructură permanentă în ambele ediții.
  stage('Arena · Eclipsă', 54, 155, Math.PI, true)
  gallery('Arena · Galeria de vest', 1.5, 108, quarter, 10, 2, 0x5be1f7)
  gallery('Arena · Galeria de est', 106.5, 108, -quarter, 10, 2, 0xb082ff)
  gallery('Arena · Porticul de nord', 54, 64.6, 0, 8, 1, 0x71e6ff, true)

  stage('Scena Centrală · Maree', 221, -142, -quarter / 2, false)
  gallery('Scena Centrală · Terasa de vest', 177, -157.5, quarter, 4, 1, 0xff7959)
  gallery('Scena Centrală · Terasa de sud', 234, -111.6, Math.PI, 4, 1, 0xffbf55)

  const eye = new T.Vector3(), pivot = new T.Vector3()
  return (time, {night, edition, camera, quality}) => {
    const festival = edition === 'festival'
    animate(m, time, night, festival)
    camera.getWorldPosition(eye)
    for (const {group, detail, wash, palms, sweep, rail} of items) {
      const near = quality === 'high' && eye.distanceToSquared(group.getWorldPosition(pivot)) < 185 ** 2
      detail.visible = near
      wash.visible = night > 0.02
      if (palms) {
        palms[0].visible = near
        palms[1].visible = !near
      }
      if (rail) rail.visible = festival
      if (sweep) sweep(time, night, festival)
    }
  }
}
