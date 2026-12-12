import {sunPosition} from '../../soare.js'
import * as T from 'three'
import {atlas, levels, pitchStep, pivot, rows, span, views} from './atlas.js'
import {distantColors, figures} from './figure.js'
import {walk, zones, summerLanes} from './placement.js'

const tau = Math.PI * 2
const closeLimit = 40

function dynamic(geometry, name, size, count) {
  const attribute = new T.BufferAttribute(new Float32Array(count * size), size)
  geometry.setAttribute(name, attribute.setUsage(T.DynamicDrawUsage))
  return attribute.array
}

function batch(parent, material, count, name, cards = true) {
  const geometry = new T.BufferGeometry()
  const mesh = new T.Mesh(geometry, material)
  mesh.name = name
  mesh.frustumCulled = false // selecție individuală, înainte de umplerea bufferelor
  mesh.userData.noExport = true
  parent.add(mesh)
  const position = dynamic(geometry, 'position', 3, count)
  const color = material.vertexColors && dynamic(geometry, 'color', 3, count)
  let uv
  if (cards) {
    if (material.map) uv = dynamic(geometry, 'uv', 2, count)
    const indices = new Uint16Array(count / 4 * 6)
    for (let j = 0, v = 0; v < count; v += 4, j += 6) {
      indices[j] = v
      indices[j + 1] = v + 1
      indices[j + 2] = v + 2
      indices[j + 3] = v
      indices[j + 4] = v + 2
      indices[j + 5] = v + 3
    }
    geometry.setIndex(new T.BufferAttribute(indices, 1))
  }
  return {
    position, color, uv, size: 0,
    upload() {
      mesh.visible = this.size !== 0
      geometry.setDrawRange(0, cards ? this.size * 1.5 : this.size)
      for (const attr of Object.values(geometry.attributes)) {
        attr.clearUpdateRanges()
        if (mesh.visible) {
          attr.addUpdateRange(0, this.size * attr.itemSize)
          attr.needsUpdate = true
        }
      }
      this.size = 0
    },
  }
}

function contactMaterial() {
  const data = new Uint8Array(32 * 32 * 4)
  for (let i = 0; i < 1024; i++) {
    const radius = Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 16
    data[i * 4 + 3] = Math.max(0, 1 - radius * radius) ** 2 * 142
  }
  const map = new T.DataTexture(data, 32, 32)
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return new T.MeshBasicMaterial({map, transparent: true, depthWrite: false})
}

function contact(batch, x, z, w, h, sin = 0, cos = 1) {
  const {position, uv} = batch
  let k = batch.size * 3, t = batch.size * 2
  for (let i = 0; i < 4; i++) {
    const right = i === 1 || i === 2, top = i >= 2
    const across = right ? w : -w, along = top ? -h : h
    position[k++] = x + cos * across + sin * along
    position[k++] = 0
    position[k++] = z + cos * along - sin * across
    uv[t++] = right ? 1 : 0
    uv[t++] = top ? 1 : 0
  }
  batch.size += 4
}

// Plan general. Două triunghiuri colorate, fără eșantionare de textură sau
// umbră separată. Deschidem profilul în adâncime pentru vederea de sus.
function distant(batch, eye, p, phase, r, g, b) {
  const {position, color} = batch
  const dx = eye.x - p.x, dz = eye.z - p.z
  const flat = dx * dx + dz * dz
  const inverse = flat ? 1 / Math.sqrt(flat) : 0
  const sin = dx * inverse, cos = flat ? dz * inverse : 1
  const tilt = eye.y / Math.sqrt(flat + eye.y * eye.y)
  const cheering = p.style >= 14 && !p.track
  const width = ((cheering ? 0.36 : 0.30) + 0.097 * tilt) * p.width
  const sway = Math.sin(phase) * (cheering ? 0.065 : 0.029)
  const palette = distantColors[p.style]
  let k = batch.size * 3
  for (let i = 0; i < 4; i++) {
    const x = i === 0 ? 0 : sway + (i === 1 ? width : i === 3 ? -width : 0)
    const z = i === 0 ? (p.track ? 0.58 : 0.44) * tilt : i === 2 ? -0.30 * tilt : 0
    const shade = palette[i]
    position[k] = p.x + cos * x + sin * z
    position[k + 1] = p.scale * (i === 0 ? 0 : i === 2 ? (cheering ? 2.01 : 1.77) : 1.33)
    position[k + 2] = p.z + cos * z - sin * x
    color[k++] = shade.r * r
    color[k++] = shade.g * g
    color[k++] = shade.b * b
  }
  batch.size += 4
}

// Interpolăm opt posturi ale aceluiași corp. Timpul absolut permite montaj în ambele sensuri.
function closeUp(batch, shadows, frames, p, phase, r, g, b, night) {
  const f = phase * frames.length / tau
  const frame = Math.floor(f), blend = f - frame
  const a = frames[frame & 7], next = frames[(frame + 1) & 7]
  const sin = Math.sin(p.yaw), cos = Math.cos(p.yaw)
  const mix = 1 - blend
  for (let i = 0; i < 2; i++) {
    const foot = a.feet[i], end = next.feet[i]
    const x = foot.x * p.width, z = (foot.z * mix + end.z * blend + 0.055) * p.scale
    const weight = 1 - (foot.y * mix + end.y * blend) * 5
    contact(shadows, p.x + cos * x + sin * z, p.z + cos * z - sin * x,
      0.213 * p.width * weight, 0.318 * p.scale * weight, sin, cos)
  }
  const {position, color} = batch
  let k = batch.size * 3
  for (let i = 0; i < a.positions.length; i += 9) {
    const accent = a.accents[i / 9] * night * 1.15
    const c = i / 3
    const red = (a.colors[c] * mix + next.colors[c] * blend) * (r + accent)
    const green = (a.colors[c + 1] * mix + next.colors[c + 1] * blend) * (g + accent)
    const blue = (a.colors[c + 2] * mix + next.colors[c + 2] * blend) * (b + accent)
    for (let j = i; j < i + 9; j += 3) {
      const x = (a.positions[j] * mix + next.positions[j] * blend) * p.width
      const y = a.positions[j + 1] * mix + next.positions[j + 1] * blend
      const z = (a.positions[j + 2] * mix + next.positions[j + 2] * blend) * p.scale
      position[k] = p.x + cos * x + sin * z
      position[k + 1] = y * p.scale
      position[k + 2] = p.z + cos * z - sin * x
      color[k++] = red
      color[k++] = green
      color[k++] = blue
    }
  }
  batch.size = k / 3
}

function silhouette(batch, camera, p, phase, r, g, b) {
  const dx = camera.x - p.x, dz = camera.z - p.z
  const base = pivot * p.scale, dy = Math.max(0, camera.y - base)
  const flat = Math.sqrt(dx * dx + dz * dz)
  const yaw = Math.atan2(dx, dz)
  const pitch = Math.atan2(dy, flat)
  const level = Math.round(pitch / pitchStep)
  const direction = Math.round((yaw - p.yaw) * views / tau) & 7
  const column = level * views + direction
  const row = p.track ? 24 + (p.style - 24) * 4 + (Math.round(phase * 4 / tau) & 3) : p.style
  const sin = flat ? dx / flat : 0, cos = flat ? dz / flat : 1
  const length = Math.sqrt(flat * flat + dy * dy) || 1
  const up = flat / length, tilt = dy / length
  const halfWidth = span * p.width / 2
  // Fixăm pe sol proiecția originii din atlas, inclusiv între două elevații.
  const levelCos = Math.cos(level * pitchStep)
  const anchor = pivot * levelCos / span
  const beat = Math.sin(phase)
  const cheering = p.style >= 14 && !p.track
  const dip = p.track ? 0 : beat * beat * (cheering ? 0.023 : 0.007)
  const halfHeight = span * p.scale * (up + 0.3) / (levelCos + 0.3) * (1 - dip)
  const correction = anchor * halfHeight - base * up
  const sway = (p.track ? -0.016 * Math.cos(phase) : beat * (cheering ? 0.044 : 0.022)) * Math.cos(yaw - p.yaw)
  const x = p.x + cos * sway * anchor - sin * tilt * correction
  const z = p.z - sin * sway * anchor - cos * tilt * correction
  const ux = -sin * tilt * halfHeight + cos * sway
  const uz = -cos * tilt * halfHeight - sin * sway
  const uy = up * halfHeight
  const wx = cos * halfWidth, wz = -sin * halfWidth
  const {position, color, uv} = batch
  let k = batch.size * 3, t = batch.size * 2
  for (let i = 0; i < 4; i++) {
    const right = i === 1 || i === 2 ? 1 : -1, top = i >= 2 ? 1 : -1
    position[k] = x + wx * right + ux * top
    position[k + 1] = base + up * correction + uy * top
    position[k + 2] = z + wz * right + uz * top
    color[k++] = r
    color[k++] = g
    color[k++] = b
    uv[t++] = (column + (right + 1) / 2) / (views * levels)
    uv[t++] = (row + (top + 1) / 2) / rows
  }
  batch.size += 4
}

export function create({root, edit, rng, participantSource}) {
  const models = figures()
  const maxVertices = Math.max(...models.map(frames => frames[0].positions.length / 3))
  const farMaterial = new T.MeshBasicMaterial({map: atlas(models), alphaTest: 0.23, vertexColors: true})
  const nearMaterial = new T.MeshBasicMaterial({vertexColors: true})
  const shadowMaterial = contactMaterial()
  const castMaterial = shadowMaterial.clone()
  const sunVector = new T.Vector3(), localSun = new T.Vector3()
  const areas = []
  function register(area, owner) {
    const gate = new T.Group(), group = new T.Group()
    gate.add(group)
    gate.userData.noExport = true
    gate.visible = false
    group.name = area.label
    if (owner) {
      // Pivotul de editare rămâne cel existent, inclusiv în proiectele salvate.
      owner.group.add(gate)
      group.position.set(area.x - owner.x, 0, area.z - owner.z)
      area.owner = owner
    } else {
      root.add(gate)
      group.position.set(area.x, 0.04, area.z)
      edit(area.label, group)
    }
    if(area.yaw)group.rotation.y=area.yaw
    areas.push(area)
    area.gate = gate
    area.group = group
    area.eye = new T.Vector3()
    area.cards = batch(group, farMaterial, area.people.length * 4, 'Siluete la distanță')
    area.far = batch(group, nearMaterial, area.people.length * 4, 'Public în plan general')
    area.maxClose = Math.min(closeLimit, area.people.length)
    area.shadows = batch(group, shadowMaterial, (area.people.length + area.maxClose) * 4, 'Umbre de contact')
    if(area.people.length<600)
      area.projected=batch(group,castMaterial,area.people.length*4,'Umbre la soare')
    area.visible = []
    const extent = area.people.reduce((max, p) => Math.max(max,
      p.track ? Math.max(Math.abs(p.track.start), Math.abs(p.track.end)) + 5 : Math.hypot(p.x, p.z)), 0)
    area.bounds = new T.Sphere(new T.Vector3(0, pivot, 0), extent + 2)
  }
  const layout=zones(rng)
  for (const area of layout) {
    register(area)
    if (area.park) register(area.park, area)
  }
  const owner=layout[9]
  for(const area of summerLanes())register(area,owner)
  const frustum = new T.Frustum(), projection = new T.Matrix4(), matrix = new T.Matrix4()
  const sphere = new T.Sphere(new T.Vector3(), 1.4)
  const candidates = []

  // Instantaneu local la apăsare. Folosim același prefix și aceleași
  // transformări ca la desenare, inclusiv în afara cadrului camerei.
  participantSource?.((time,{crowd,edition})=>{
    const points=[],p=new T.Vector3()
    for (const [zone,area] of areas.entries()){
      if(!area.group.visible || (area.temporary && edition!=='festival') ||
        (area.owner && (edition!=='park'||!area.owner.group.visible)))continue
      area.group.updateWorldMatrix(true,false)
      const count=Math.round(crowd*area.people.length)
      for(let i=0;i<count;i++){
        const person=area.people[i]
        if(person.track)walk(person,time)
        p.set(person.x,0,person.z).applyMatrix4(area.group.matrixWorld)
        points.push({x:p.x,z:p.z,zone})
      }
    }
    return points
  })

  return (time, {camera, night, crowd, edition, quality, azimuth=0}) => {
    const sun=sunPosition(night,azimuth)
    sunVector.set(-sun.x,0,-sun.z).normalize()
    const length=1.63*Math.hypot(sun.x,sun.z)/Math.max(sun.y,.15)
    castMaterial.opacity=.64*T.MathUtils.smoothstep(sun.y,.02,.13)
    camera.updateWorldMatrix(true, false)
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const high = quality === 'high'
    const zoom = Math.min(3, camera.projectionMatrix.elements[5] / 1.92)
    const radius = (high ? 24 : 13) * zoom
    const horizon = (high ? 155 : 96) * zoom
    const sunset = night * (1 - night)
    const shadowRange = (high ? 98 : 53) * zoom
    candidates.length = 0
    for (const area of areas) {
      const {people, group, gate, eye, visible, bounds} = area
      const count = Math.round(crowd * people.length)
      gate.visible = count > 0 && (!area.temporary || edition === 'festival') &&
        (!area.owner || (edition === 'park' && area.owner.group.visible && area.owner.gate.visible))
      area.count = 0
      if (!gate.visible || !group.visible) continue
      group.updateWorldMatrix(true, false)
      eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(matrix.copy(group.matrixWorld).invert())
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(projection, group.matrixWorld))
      if (!frustum.intersectsSphere(bounds)) continue
      const full = frustum.planes.every(plane => plane.distanceToPoint(bounds.center) >= bounds.radius)
      // Din aer, într-un plan larg, evităm lista intermediară și testele individuale.
      area.overview = full && eye.y > horizon + 2
      if (area.overview) {
        area.count = count
        continue
      }
      for (let i = 0; i < count; i++) {
        const p = people[i]
        if (p.track) walk(p, time)
        sphere.center.set(p.x, pivot * p.scale, p.z)
        if (!full && !frustum.intersectsSphere(sphere)) continue
        p.near = false
        p.distance = eye.distanceToSquared(sphere.center)
        if (p.distance < radius * radius) candidates.push(p)
        visible[area.count++] = p
      }
    }
    candidates.sort((a, b) => a.distance - b.distance)
    const limit = Math.min(high ? closeLimit : 16, candidates.length)
    for (let i = 0; i < limit; i++) candidates[i].near = true

    for (const area of areas) {
      const {group, eye, shadows, cards, overview} = area
      const visible = overview ? area.people : area.visible
      if (!area.gate.visible || !group.visible) continue
      // Din dreptul ochilor se distinge conturul capului mai departe decât din aer.
      const cast=area.projected && castMaterial.opacity>0 && !overview
      if(cast)localSun.copy(sunVector).transformDirection(matrix.copy(group.matrixWorld).invert())
      const distanceLimit = horizon + Math.max(0, horizon - Math.abs(eye.y)) * 0.55
      for (let i = 0; i < area.count; i++) {
        const p = visible[i]
        if (overview && p.track) walk(p, time)
        const phase = p.phase + p.rate * time + (p.track || overview ? 0 : 0.47 * Math.sin(p.phase * 2 + time * 0.81))
        const glow = night && night * (0.5 + 0.5 * Math.sin(p.x * 0.18 + p.z * 0.1 - time * 0.91))
        const r = p.r * (1 - 0.88 * night + 0.38 * glow + 0.72 * sunset)
        const g = p.g * (1 - 0.63 * night - 0.17 * glow + 0.18 * sunset)
        const b = p.b * (1 - 0.32 * night - 0.33 * glow)
        if(cast && p.distance<225*225){
          const half=p.scale*length*.49
          contact(area.projected,p.x+localSun.x*half,p.z+localSun.z*half,
            .372*p.width,half+.39,localSun.x,localSun.z)
        }
        if (overview || p.distance > distanceLimit * distanceLimit) {
          distant(area.far, eye, p, phase, r, g, b)
        } else if (p.near) {
          area.close ??= batch(group, nearMaterial, maxVertices * area.maxClose, 'Figuri articulate', false)
          closeUp(area.close, shadows, models[p.style], p, phase, r, g, b, night)
        } else {
          silhouette(cards, eye, p, phase, r, g, b)
          if (p.distance < shadowRange * shadowRange) contact(shadows, p.x, p.z, p.width * 0.49, p.scale * 0.37)
        }
      }
      cards.upload()
      area.far.upload()
      area.close?.upload()
      shadows.upload()
      area.projected?.upload()
    }
  }
}
