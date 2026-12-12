import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {scene,measure,makeGLB} from './comparatie.mjs';

const group=await scene();
const objects=group.children.filter(o=>!o.userData.noExport);
const slides=group.getObjectByName('Piste și rampe');

function ray(start,direction,distance=Infinity,targets=objects){
  return new T.Raycaster(new T.Vector3(...start),new T.Vector3(...direction).normalize(),
    0,distance).intersectObjects(targets,false)[0];
}

test('Proiecțiile pe două vederi ale pistelor, aeriană și trei prim-planuri rămân reproductibile',async()=>{
  const results=await measure();
  for(const [id,n,rms,max] of [
    ['frontal',9,8,13],['lateral',12,7,12],['profilRelativ',10,10,15],['acoperiș',12,6,9],
    ['contur',23,12,24],['capăt',6,3,5],['prize07',4,6,9],['prize10',4,29,46]
  ]){
    const sample=results[id];
    assert.equal(sample.n,n,id);
    assert.ok(sample.rms<rms&&sample.max<max,id+' '+JSON.stringify(sample));
  }
  assert.equal(results.rulouri,6);
  assert.equal(results.acoperiș.colțuri,12);
});

test('Patru suprafețe roz continue, cu nervuri distincte, fără traverse ieșite prin rampă',()=>{
  function height(x,z){
    const hit=ray([x,17,z],[0,-1,0],Infinity,[slides]);
    assert.ok(hit,'Gol la '+[x,z]);
    return hit.point.y;
  }
  const shade=new T.Color();
  for(let i=0;i<145;i++){
    const z=69.07+i*.2;
    const floor=height(161.6,z);
    for(let j=0;j<4;j++){
      const x=161.6+j*1.6;
      const hit=ray([x,17,z],[0,-1,0],Infinity,[slides]);
      assert.ok(hit&&Math.abs(hit.point.y-floor)<.001);
      shade.fromBufferAttribute(slides.geometry.attributes.color,hit.face.a);
      assert.equal(shade.getHex(),[0xcb90a2,0xd398a1,0xe3b7b9,0xdeb2b4][j],'Pistă la '+[x,z]);
      if(j<3)assert.ok(height(x+.8,z)>floor+.39);
    }
  }
  for(const [z,y] of [[76,7.25],[84,4.12],[97.9,.23]])assert.ok(Math.abs(height(164.8,z)-y)<.001);
});

test('Intrările rămân deschise, cu rampă continuă și prag superior',()=>{
  for(const [x,z,dir,length] of [[179,148.5,-1,4.5],[185.3,121,1,7]]){
    for(const dx of [-1.6,0,1.6]){
      assert.ok(!ray([x+dx,2.4,z],[0,0,dir],length+1));
      for(let j=0;j<=15;j++){
        const t=(j+.5)/16;
        const hit=ray([x+dx,2.4,z+t*length*dir],[0,-1,0]);
        assert.ok(hit&&Math.abs(hit.point.y-(.042+1.008*t))<.002);
      }
    }
    const lintel=ray([x,2.4,z+dir*length*.8],[0,1,0],10);
    assert.ok(lintel&&lintel.point.y>4.5);
  }
});

test('Axele camerelor apropiate întâlnesc mai întâi pista, turnul și șaua',()=>{
  for(const [eye,target,depth] of [
    [[164.44,1.75,116.75],[163.77,5.84,76.75],[80,81]],
    [[192,10,109],[166,6.6,81],[78,80]],
    [[200,4.2,121],[200,6,111],[113.2,113.95]],
    [[225,3.4,105],[212,1.9,100],[100,101]]
  ]){
    const hit=ray(eye,target.map((v,i)=>v-eye[i]));
    assert.ok(hit&&hit.point.z>depth[0]&&hit.point.z<depth[1],String(eye));
  }
});

test('Fiecare triunghi are arie, culori normalizate și normale unitare',()=>{
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(const {geometry:{index,attributes:{position:p,color,normal}}} of group.children){
    assert.ok(color.array.every(v=>v>=0&&v<=1));
    assert.equal(normal.count,p.count);
    assert.equal(color.count,p.count);
    for(let i=0;i<p.count;i++)assert.ok(Math.abs(a.fromBufferAttribute(normal,i).length()-1)<1e-4);
    for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(p,index.getX(i));
      b.fromBufferAttribute(p,index.getX(i+1)).sub(a);
      c.fromBufferAttribute(p,index.getX(i+2)).sub(a);
      assert.ok(b.cross(c).lengthSq()>1e-12,'Triunghi degenerat la '+i/3);
    }
  }
});

test('GLB binar cu pivot, geometrie și materiale, fără plăcile de efect',async()=>{
  // În Node lipsește cititorul de Blob din browser.
  const reader=globalThis.FileReader;
  if(!reader)globalThis.FileReader=class{
    async readAsArrayBuffer(blob){
      this.result=await blob.arrayBuffer();
      this.onloadend();
    }
  };
  let data;
  try{
    data=await makeGLB({rides:group});
  }finally{
    if(!reader)delete globalThis.FileReader;
  }
  const header=new DataView(data);
  assert.equal(header.getUint32(0,true),0x46546c67);
  assert.equal(header.getUint32(4,true),2);
  assert.equal(header.getUint32(8,true),data.byteLength);
  const bytes=header.getUint32(12,true);
  const gltf=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,bytes)));
  assert.ok(gltf.nodes.some(n=>n.translation?.join(',')==='188.5,0,121.5'));
  assert.equal(gltf.meshes.length,objects.length);
  assert.equal(gltf.materials.length,3);
  assert.ok(!gltf.nodes.some(n=>['Contact','Reflexii pe pavaj'].includes(n.name)));
  for(const o of objects){
    const node=gltf.nodes.find(n=>n.name===o.name);
    const primitive=gltf.meshes[node.mesh].primitives[0];
    assert.equal(gltf.accessors[primitive.indices].count,o.geometry.index.count);
    for(const id of ['POSITION','NORMAL','COLOR_0']){
      assert.equal(gltf.accessors[primitive.attributes[id]].count,o.geometry.attributes.position.count);
    }
  }
});
