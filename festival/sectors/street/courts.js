import { art, finish, ink } from './atlas.js'
import { grove, seating } from './garden.js'
import { tau } from './mesh.js'

const {wood,linen,flute,window:glass,amber,ice,rose,lilac,honey}=finish
const W=0xffffff, iron=0x203440, ivory=0xf2dda7
const plaster=[0xd7815c,0x537a78,0xcab197,0x354865,0xe6b981]
const lamps=[honey,ice,rose,lilac,amber]

// Galerii continue pentru planurile de fundal, cu parter retras sub logie.
function gallery(block,x,z,turn,width,variant) {
  const {base:b,detail:d}=block
  const wall=plaster[variant], strip=lamps[variant], tall=variant%2===1
  const height=tall?7.53:5.12
  const bays=Math.round(width/4), span=width/bays
  block.at(x,z,turn*tau/4,()=>{
    b.box(0,height*.5,-7.42,width,height,11.02,wall,flute)
    b.box(0,.085,-5.56,width+.26,.216,14.95,iron)
    b.box(0,3.83,-5.56,width+.33,.385,14.95,iron,wood)
    b.box(0,height+.09,-7.42,width+.465,.226,11.49,ivory)
    b.panel(0,3.85,1.936,width+.26,.107,W,strip)
    b.panel(0,height+.06,-1.658,width+.38,.079,W,strip)
    if(tall) {
      b.box(0,7.36,-.94,width+.4,.225,2.1,iron)
      b.box(0,4.49,.045,width,.849,.126,iron,flute)
      b.panel(0,4.79,.119,width,.061,W,strip)
    }
    for(let i=0;i<bays;i++) {
      const u=-width/2+i*span
      b.box(u+.129,1.9,1.081,.28,3.76,.471,ivory,flute)
      b.panel(u+span/2,1.864,-1.893,span-.39,3.09,W,(i+variant)%3?glass:art(i+variant))
      if(tall) b.panel(u+span/2,5.69,-1.893,span-.39,2.91,W,glass)
      b.panel(u+.13,2.72,1.325,.099,.89,W,honey)
      d.box(u+span/2,1.89,-1.861,.074,3.11,.092,iron)
      d.box(u+span/2,3.2,-1.82,span-.34,.088,.11,iron)
      if(tall) d.box(u,5.68,.083,.15,3.48,.33,wall,wood)
      block.pool(u+span*.49,1.16,span*1.72,6.63,ink[strip-9])
    }
    b.box(width/2-.133,1.9,1.081,.28,3.76,.471,ivory,flute)
    for(const s of [-1,1]){
      b.box(s*width*.42,height+.59,-7,2.5,.87,3.25,iron,flute)
      b.at(s*(width/2+.011),0,-7.32,s*tau/4,g=>{
        g.panel(0,2,0,9.43,3.15,W,art(variant))
        if(tall) g.panel(0,5.83,0,9.43,2.62,W,glass)
      })
    }
    block.contact(0,-5.62,width*1.2,16.3)
    block.contact(0,.86,width,4.1)
  })
}

// Pânze de umbrire din fâșii de pânză prinse în patru colțuri alternante.
function canopy(block,x,z,variant) {
  const {base:b,detail:d}=block
  const tone=plaster[variant]
  block.at(x,z,0,()=>{
    b.box(0,.016,0,14.9,.101,10.82,0xaf805c,wood)
    const p=(u,v)=>[u*(6.85-1.42*(1-v*v)),4.36+1.64*u*v+.51*(u*u+v*v),
      v*(4.84-1.04*(1-u*u))]
    for(let i=-4;i<4;i++) for(let j=-4;j<4;j++) {
      const u=i/4,v=j/4
      b.face(p(u,v),p(u,v+.25),p(u+.25,v+.25),p(u+.25,v),i%4?ivory:tone,linen)
    }
    for(const s of [-1,1]){
      for(const q of [-1,1]){
        const [u,h,v]=p(s,q)
        b.post(u,0,v,.099,h+.167,iron,6)
        b.box(u,h+.18,v,.19,.3,.19,W,amber)
        block.pool(u,v,5.46,5.46,0xffac56)
        d.beam([u,h,v],[u*.83,h-1.32,v],.082,iron)
      }
      b.box(4.78*s,.42,0,1.09,.73,7.54,tone,linen)
      b.box(5.18*s,.93,0,.32,.49,7.54,ivory,linen)
      b.box(2.94*s,.39,0,1.15,.66,3.28,iron,wood)
      block.contact(s*4.77,0,3.16,9.23)
    }
  })
}

export function north(block,rng) {
  for(const [x,w,k] of [[-60,31,2],[-20,35,3],[15,26,0],[79,35,1],[126,36,4]]){
    gallery(block,x,-157,0,w,k)
    gallery(block,x,-127,2,w-5,(k+2)%5)
  }
  for(const x of [-76,-44,-21,5,27,60,80,103,127,148]) {
    grove(block,x,-151.4,rng,true)
    grove(block,x,-132.6,rng,false)
    seating(block,x+1,-147.1,x%2?0xa64d39:0x36686a)
  }
  for(const x of [-49,4,91,137]) canopy(block,x,-178,Math.abs(x)%5)
}

// Insule de gazon între alei, cu margini frânte și pâlcuri de ierburi.
function lawn({base:b},x,z,w,rng) {
  const edge=(i,r)=>{
    const a=tau*i/20
    const arc=t=>Math.sign(t)*Math.pow(Math.abs(t),.4)
    return [x+w*.5*r*arc(Math.cos(a)),.013,z+8.94*r*arc(Math.sin(a))]
  }
  for(let i=0;i<20;i++){
    b.face([x,.013,z],edge(i+1,.962),edge(i,.962),null,0x809341,finish.plaster)
    b.face(edge(i,.962),edge(i+1,.962),edge(i+1,1),edge(i,1),0xb2ad6f)
    if(i%2) continue
    const [u,,v]=edge(i,.883)
    for(let j=0;j<15;j++){
      const dx=rng()*1.7-.85, dz=rng()*1.7-.85
      b.face([u+dx-.23,.014,v+dz],[u+dx+.23,.014,v+dz+.1],
        [u+1.29*dx,.39+rng()*.91,v+1.29*dz],null,[0x407459,0x56834b,0x9ca84b][j%3])
    }
  }
}

export function gardens(block,rng) {
  for(const z of [-65,6]) {
    for(const [x,w] of [[88,48],[164.5,55],[223,24]]) lawn(block,x,z,w,rng)
  }
  gallery(block,29,-74,1,34,1)
  gallery(block,58,-77,-1,32,2)
  gallery(block,29,21,1,35,4)
  gallery(block,58,22,-1,31,3)
  for(const [x,z,k] of [[-18,-84,1],[91,-86,4],[166,-86,3],[224,-86,0],
                         [92,30,1],[164,30,0],[224,30,2]]){
    gallery(block,x,z,z<0?0:2,Math.abs(x)>100&&x<200?38:24,k)
  }
  for(const x of [3,91,148,177,223]){
    canopy(block,x,-64,0)
    canopy(block,x,7,1)
  }
  for(const x of [33.23,54.1]){
    for(const z of [-96,-76,-55,0,21,42]) grove(block,x,z,rng,true)
  }
  for(const x of [7,79,105,141,166,189,214,238]){
    grove(block,x,-73,rng,false)
    grove(block,x,15,rng,true)
  }
  for(const x of [14,82,103,152,181,217,233]){
    seating(block,x,-79,0xc97047)
    seating(block,x,23,0x275461)
  }
}
