import * as T from 'three'
import { paving } from './atlas.js'
import { Batch, tau } from './mesh.js'

export const level=.025

export function plaza(root,rng) {
  const bed=new Batch()
  const sand=0xe0cdb2, grey=0x9ca4a7, shell=0xffedd6, bronze=0xc58b65, petrol=0x426370
  function pave(l,r,n,s,tone=sand) {
    bed.floor((l+r)/2,level,(n+s)/2,r-l,s-n,tone,[l/6.4,s/6.4,r/6.4,n/6.4])
  }
  // Tronsoane disjuncte. Rostul de 2 m dintre sectoare rămâne teren.
  function avenue(l,r,n,s,horizontal) {
    const offsets=[0,.58,.72,1.04,1.22]
    const tones=[grey,shell,petrol,bronze]
    const band=(a,b,c)=>horizontal?pave(l,r,a,b,c):pave(a,b,n,s,c)
    const start=horizontal?n:l, end=horizontal?s:r
    for(let i=0;i<tones.length;i++){
      band(start+offsets[i],start+offsets[i+1],tones[i])
      band(end-offsets[i+1],end-offsets[i],tones[i])
    }
    band(start+1.22,end-1.22,shell)
  }
  // Alei din cartierul de terase. Spațiile dintre brațe sunt grădini.
  for(const [n,s] of [[-100,-54],[-4,49],[-183,-102]]) {
    avenue(37,50,n,s,false)
    pave(24,37,n,s)
    pave(50,63,n,s)
  }
  for(const [l,r] of [[1,37],[50,249]]) {
    pave(l,r,-54,-35)
    avenue(l,r,-35,-23,true)
    pave(l,r,-23,-4)
  }
  for(const [l,r] of [[-84,24],[63,157]]){
    pave(l,r,-180,-155,grey)
    pave(l,r,-155,-134,shell)
    pave(l,r,-134,-109,sand)
  }
  for(const [l,r] of [[1,24],[63,251]]) {
    pave(l,r,-94,-83,grey)
    pave(l,r,-83,-67,shell)
    pave(l,r,-67,-54,sand)
    pave(l,r,-4,48,sand)
  }
  // Rozetă încastrată. Fiecare al șaselea sector ajunge exact într-un
  // colț al dreptunghiului. Nu există disc suprapus peste dale.
  const center=[43.5,level,-29]
  for(let i=0;i<48;i++){
    const p=(j,r)=>{
      const a=j*tau/48
      const scale=r ?? 1/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a)))
      return [43.5+6.5*scale*Math.cos(a),level,-29+6*scale*Math.sin(a)]
    }
    const a=i,b=i+1
    bed.face(center,p(b,.31),p(a,.31),null,bronze,[0,0,.4,.4])
    for(const [r1,r2,c] of [
      [.31,.35,petrol],[.35,.67,i%2?sand:shell],[.67,.7,bronze],
      [.7,.78,petrol],[.78,.81,bronze],[.81,null,shell]
    ]) bed.face(p(a,r1),p(b,r1),p(b,r2),p(a,r2),c,[0,0,.25,.5])
  }
  const mesh=new T.Mesh(bed.geometry(),paving(rng))
  mesh.name='Promenadă și piațetă cu rozetă'
  mesh.receiveShadow=true
  root.add(mesh)
}
