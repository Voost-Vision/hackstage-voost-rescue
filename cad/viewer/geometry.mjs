import * as T from '../../festival/node_modules/three/build/three.module.js'
import {mergeGeometries} from '../../festival/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'

const y = new T.Vector3(0,1,0), z = new T.Vector3(0,0,1)
const xyz = ([x,z,h]) => new T.Vector3(x,h,z)
const circleSegments = r => r > 20 ? 96 : r > 2 ? 48 : r > .3 ? 24 : 12

// Păstrăm axele studioului și scara în metri pentru reprezentarea interactivă.
function extrude(points, base, depth, elevations = null, holes=[]) {
  const shape = new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
  for(const ring of holes)shape.holes.push(new T.Path(ring.map(([x,z])=>new T.Vector2(x,-z))))
  const mesh = new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false})
  mesh.rotateX(-Math.PI/2)
  if (elevations) {
    const attr=mesh.getAttribute('position')
    for(let i=0;i<attr.count;i++) {
      const px=attr.getX(i), pz=attr.getZ(i)
      const j=points.findIndex(([x,z])=>Math.hypot(x-px,z-pz)<.0002)
      if(j<0) throw new Error('Panou în afara conturului')
      attr.setY(i,attr.getY(i)+elevations[j])
    }
    mesh.computeVertexNormals()
  }
  return mesh.translate(0,base,0)
}

function primitives({kind,args}) {
  if(kind==='box'){
    const [x,z,h,w,d,height,angle]=args
    return [new T.BoxGeometry(w,height,d).rotateY(-angle*Math.PI/180).translate(x,h+height/2,z)]
  }
  if(kind==='ring'){
    const [x,t,h,r,inner,depth]=args
    const face=new T.Shape()
    face.absarc(0,0,r,0,2*Math.PI,false)
    const hole=new T.Path()
    hole.absarc(0,0,inner,0,2*Math.PI,true)
    face.holes.push(hole)
    return [new T.ExtrudeGeometry(face,{depth,bevelEnabled:false,curveSegments:96}).rotateX(-Math.PI/2).translate(x,h,t)]
  }
  if(kind==='cylinder'){
    const [x,z,h,r,height]=args
    return [new T.CylinderGeometry(r,r,height,circleSegments(r)).translate(x,h+height/2,z)]
  }
  if(kind==='perforated') return [extrude(args[0],args[2],args[3],null,args[1])]
  if(kind==='prism') return [extrude(...args)]
  if(kind==='panel') return [extrude(args[0],0,args[1],args[0].map(p=>p[2]))]
  if(kind==='sphere'){
    const [x,z,h,r,low,high]=args
    const n=circleSegments(r), first=Math.acos(high), last=Math.acos(low)
    const parts=[new T.SphereGeometry(r,n,Math.max(10,n/2),0,2*Math.PI,first,last-first).translate(x,h,z)]
    for(const [which,angle] of [[-1,low],[1,high]]){
      if(Math.abs(angle)<1){
        parts.push(new T.CircleGeometry(r*Math.sqrt(1-angle**2),n)
          .rotateX(-which*Math.PI/2).translate(x,h+angle*r,z))
      }
    }
    return parts
  }
  if(kind==='beam'){
    const [a,b,r]=args, p=xyz(a), q=xyz(b), v=q.clone().sub(p)
    const mid=p.lerp(q,.5)
    return [new T.CylinderGeometry(r,r,v.length(),circleSegments(r))
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(y,v.normalize())).translate(mid.x,mid.y,mid.z)]
  }
  if(kind==='hoop'){
    const [c,r,t,n]=args
    return [new T.TorusGeometry(r,t,10,Math.max(28,circleSegments(r)))
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(z,xyz(n).normalize()))
      .translate(c[0],c[2],c[1])]
  }
  throw new Error('Corp necunoscut '+kind)
}

export function makeMesh(group){
  const parts=[]
  for(const p of group.parts){
    const color=new T.Color(p.color)
    for(const geo of primitives(p)){
      geo.deleteAttribute('uv')
      geo.clearGroups()
      const n=geo.attributes.position.count
      if(!geo.index) geo.setIndex(Array.from({length:n},(_,i)=>i))
      const colors=new T.BufferAttribute(new Uint8Array(3*n),3,true)
      for(let i=0;i<n;i++) colors.setXYZ(i,color.r,color.g,color.b)
      geo.setAttribute('color',colors)
      parts.push(geo)
    }
  }
  const geo=mergeGeometries(parts)
  for(const p of parts) p.dispose()
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
  if(!Number.isFinite(geo.boundingSphere.radius)) throw new Error(group.id)
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.82,metalness:.015})
  const obj=new T.Mesh(geo,mat)
  obj.name=group.id
  obj.userData={title:group.name,edition:group.edition,sector:group.sector,
    evidence:group.confidence,source:group.source,solids:group.parts.length}
  obj.castShadow=group.sector!=='coast'
  obj.receiveShadow=true
  return obj
}
