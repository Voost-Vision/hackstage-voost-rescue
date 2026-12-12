import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Original filming prop, in the unallocated strip between the wheel and the street.
export function create({root,edit}) {
  const gate=new T.Group();
  gate.position.set(-51.5,0,-72);
  root.add(gate);edit('Portalul Mareelor',gate);
  const stone=new T.MeshStandardMaterial({color:0x746e6b,roughness:.7});
  const bronze=new T.MeshStandardMaterial({color:0x745143,roughness:.38,metalness:.28});
  const tile=new T.MeshStandardMaterial({color:0xbfae98,roughness:.75});
  const bands=[0xff783a,0xffbf6c,0x8ffaff,0x31bfdc].map(color=>new T.MeshBasicMaterial({color}));
  const source=bands.map(b=>b.color.clone()),bins=new Map();
  function add(g,m){if(!bins.has(m))bins.set(m,[]);bins.get(m).push(g)}
  add(new T.BoxGeometry(21,.24,47).translate(0,.1,0),stone);
  for(let i=0;i<58;i++)add(new T.BoxGeometry(16,.05,.763).translate(0,.243,i*.8-22.8),tile);
  for(let k=0;k<23;k++){
    const z=k*1.78-19.58,s=k*.26;
    const curve=new T.CatmullRomCurve3(Array.from({length:31},(_,i)=>{
      const a=i/30*Math.PI;
      return new T.Vector3((7.3+Math.sin(s+a*2))*Math.cos(a),
        .25+(10+2.55*Math.cos(s+a))*Math.sin(a),z+.34*Math.sin(2*a+s));
    }));
    add(new T.TubeGeometry(curve,48,.215,8,false),bronze);
    add(new T.TubeGeometry(curve,48,.09,6,false).translate(0,0,-.17),bands[Math.floor(k/6)]);
    for(const side of [-1,1]){
      add(new T.BoxGeometry(.8,.85,.85).translate(side*(7.3+Math.sin(s)),.49,z),stone);
      add(new T.BoxGeometry(.84,.055,.9).translate(side*(7.3+Math.sin(s)),.88,z),bands[k%4]);
    }
  }
  for(const [m,gs] of bins){
    const mesh=new T.Mesh(mergeGeometries(gs),m);
    mesh.castShadow=mesh.receiveShadow=!m.isMeshBasicMaterial;gate.add(mesh);
    gs.forEach(g=>g.dispose());
  }
  return (time,state)=>bands.forEach((b,i)=>b.color.copy(source[i]).multiplyScalar(.98+state.night*(3.4+1.33*Math.sin(time*1.9-i))));
}
