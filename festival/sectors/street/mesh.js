import * as T from 'three'
import { finish, uv } from './atlas.js'

const {white} = finish
const full = [0,0,1,1]
export const tau = Math.PI * 2

// Un singur set de atribute indexate pe material și pivot. Detaliile sunt
// ultimele în lista de indici și se pot elimina din cadru fără reconstrucție.
export class Batch {
  constructor() {
    this.positions = []
    this.colors = []
    this.coords = []
    this.indices = []
    this.origin = new T.Matrix4()
    this.color = new T.Color()
  }
  at(x,y,z,angle,build) {
    const saved=this.origin
    this.origin=saved.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,y,z))
    build(this)
    this.origin=saved
  }
  face(a,b,c,d,paint,tex=white) {
    const [u,v,s,t]=typeof tex==='number'?uv[tex]:tex
    const base=this.positions.length/3, e=this.origin.elements
    const col=this.color.set(paint)
    const point=([x,y,z])=>{
      this.positions.push(e[0]*x+e[8]*z+e[12],y+e[13],e[2]*x+e[10]*z+e[14])
      this.colors.push(col.r,col.g,col.b)
    }
    point(a)
    point(b)
    point(c)
    this.coords.push(u,v,s,v,s,t)
    this.indices.push(base,base+1,base+2)
    if(d){
      point(d)
      this.coords.push(u,t)
      this.indices.push(base,base+2,base+3)
    }
  }
  // Fațada privește spre +Z. Un panou vertical este specificat prin centru.
  panel(x,y,z,w,h,color,tex) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2
    this.face([l,b,z],[r,b,z],[r,t,z],[l,t,z],color,tex)
  }
  floor(x,y,z,w,d,color,tex) {
    const l=x-w/2,r=x+w/2,b=z+d/2,t=z-d/2
    this.face([l,y,b],[r,y,b],[r,y,t],[l,y,t],color,tex)
  }
  box(x,y,z,w,h,depth,color,tex) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,n=z-depth/2,f=z+depth/2
    this.panel(x,y,f,w,h,color,tex)
    this.face([r,b,n],[l,b,n],[l,t,n],[r,t,n],color,tex)
    this.face([l,b,n],[l,b,f],[l,t,f],[l,t,n],color,tex)
    this.face([r,b,f],[r,b,n],[r,t,n],[r,t,f],color,tex)
    this.floor(x,t,z,w,depth,color,tex)
    this.face([l,b,n],[r,b,n],[r,b,f],[l,b,f],color,tex)
  }
  // Troncoane înclinate, baza și vârful rămân orizontale.
  trunk(x,y,z,r,x2,y2,z2,r2,color,n=8,cap=true) {
    for(let i=0;i<n;i++) {
      const a=i*tau/n, b=(i+1)*tau/n
      const p=[x+r*Math.cos(a),y,z+r*Math.sin(a)]
      const q=[x+r*Math.cos(b),y,z+r*Math.sin(b)]
      const u=[x2+r2*Math.cos(a),y2,z2+r2*Math.sin(a)]
      const v=[x2+r2*Math.cos(b),y2,z2+r2*Math.sin(b)]
      this.face(q,p,u,v,color)
      if(cap) this.face(u,[x2,y2,z2],v,null,color)
    }
  }
  post(x,y,z,r,h,color,n=8) {
    this.trunk(x,y,z,r,x,y+h,z,r,color,n)
  }
  // Grindă sau cablu cu secțiune pătrată, perpendiculară pe segment.
  beam(a,b,size,color,tex) {
    const start=new T.Vector3(...a), end=new T.Vector3(...b)
    const axis=end.clone().sub(start).normalize()
    const right=new T.Vector3(0,1,0)
    if(Math.abs(axis.y)>.96) right.set(1,0,0)
    right.cross(axis).setLength(size/2)
    const up=axis.clone().cross(right).setLength(size/2)
    const edge=(base,i)=>base.clone().addScaledVector(right,i<2?-1:1)
      .addScaledVector(up,(i===0||i===3)?1:-1).toArray()
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      this.face(edge(start,i),edge(start,j),edge(end,j),edge(end,i),color,tex)
    }
  }
  geometry(detail) {
    const geo=new T.BufferGeometry()
    const values=(key)=>detail?this[key].concat(detail[key]):this[key]
    geo.setAttribute('position',new T.Float32BufferAttribute(values('positions'),3))
    geo.setAttribute('color',new T.Float32BufferAttribute(values('colors'),3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(values('coords'),2))
    const offset=this.positions.length/3
    geo.setIndex(detail?this.indices.concat(detail.indices.map(i=>offset+i)):this.indices)
    geo.computeVertexNormals()
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    return geo
  }
}

export function effects(map) {
  const options={map,vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,
    polygonOffset:true,polygonOffsetUnits:-3}
  const shadow=new T.MeshBasicMaterial({...options,opacity:.58})
  const glow=new T.MeshBasicMaterial({...options,blending:T.AdditiveBlending,opacity:0})
  // Efectele sunt foi fără grosime. O singură trecere și pentru fețele duble.
  shadow.forceSinglePass=glow.forceSinglePass=true
  return {shadow,glow}
}

export class Block {
  base=new Batch()
  detail=new Batch()
  shadows=new Batch()
  lights=new Batch()

  at(x,z,angle,build) {
    this.base.at(x,0,z,angle,()=>this.detail.at(x,0,z,angle,()=>
      this.shadows.at(x,0,z,angle,()=>this.lights.at(x,0,z,angle,()=>build(this)))))
  }
  contact(x,z,w,d) {
    this.shadows.floor(x,.005,z,w,d,0x151428,full)
  }
  pool(x,z,w,d,color) {
    this.lights.floor(x,.009,z,w,d,color,full)
  }
  halo(x,y,z,size,color) {
    this.lights.panel(x,y,z,size,size,color,full)
  }
  mount(parent,materials,levels,{distance,cast=false}) {
    const {base,detail}=this
    const mesh=new T.Mesh(base.geometry(detail),materials.cladding)
    mesh.castShadow=cast
    mesh.receiveShadow=true
    mesh.name='Volume și finisaje'
    parent.add(mesh)
    const level={mesh,distance,count:base.indices.length}
    levels.push(level)
    for(const [batch,material,title] of [
      [this.shadows,materials.shadow,'Umbre de contact'],
      [this.lights,materials.glow,'Reflexe și halouri']
    ]){
      if(!batch.indices.length) continue
      const effect=new T.Mesh(batch.geometry(),material)
      if(batch===this.shadows) level.shadow=effect
      effect.name=title
      effect.userData.noExport=true
      effect.renderOrder=batch===this.shadows?1:2
      parent.add(effect)
    }
  }
}
