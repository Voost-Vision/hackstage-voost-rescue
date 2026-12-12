import { finish } from './atlas.js'
import { tau } from './mesh.js'

const {amber,honey,ice,linen,wood,flute} = finish
const W=0xffffff, iron=0x203040, bone=0xffebc8, timber=0xb36a40, dusk=0x245157
const leaf=[0x336d54,0x236059,0x55854f,0x79a64f,0x5f9245,0xa0ad63]

function palm({base:b,detail:d},h,rng) {
  const offset=rng()*.52-.26
  b.trunk(0,.44,0,.228,offset,h,0,.138,0x885739,8,false)
  for(let i=1;i<13;i+=2){
    const t=i/13
    d.trunk(t*offset,t*h,0,.245-.09*t,t*offset,t*h+.101,0,.218-.09*t,0xad8154,4,false)
  }
  // Fiecare frunză are o nervură arcuită și două jumătăți înclinate.
  for(let i=0;i<13;i++){
    const a=2.4*i, length=i<9?2.45+rng()*.62:1.55+rng()*.7
    const lift=i<9?-.76+rng()*.88:1.04+rng()*.7
    const point=(t,side)=>{
      const r=length*t, width=Math.sin(Math.PI*t)*.46*side
      return [offset+r*Math.cos(a)-width*Math.sin(a),
        h+lift*t+3.45*t*(1-t)-Math.abs(width)*.57,
        r*Math.sin(a)+width*Math.cos(a)]
    }
    const tone=leaf[i%leaf.length]
    for(const s of [-1,1]){
      b.face(point(0,0),point(.34,s),point(.34,0),null,tone)
      b.face(point(.34,0),point(.34,s),point(.7,s),point(.7,0),tone)
      b.face(point(.7,0),point(.7,s),point(1,0),null,tone)
      for(let j=0;j<3;j++) {
        const t=.28+j*.18
        d.face(point(t,.63*s),point(t+.19,1.52*s),point(t+.108,.6*s),null,leaf[(i+2)%6])
      }
    }
  }
}

function tree({base:b},h,rng) {
  b.trunk(0,.4,0,.24,0,h*.64,0,.13,0x654336,7,false)
  for(let i=0;i<6;i++){
    const a=i*2.4, r=i===5?0:1.18
    const x=r*Math.cos(a), z=r*Math.sin(a), y=h*(i===5 ? .95:.64+rng()*.17)
    b.trunk(0,h*.38,0,.093,x,y,z,.04,0x634733,4,false)
    const point=j=>[x+Math.cos(j*tau/5)*1.58,y+rng()*.48,z+Math.sin(j*tau/5)*1.58]
    let p=point(0)
    const first=p
    for(let j=0;j<5;j++){
      const q=j===4?first:point(j+1)
      b.face([x,y+1.26,z],q,p,null,leaf[2+(j+i)%4])
      b.face([x,y-.85,z],p,q,null,leaf[(i+j)%3])
      p=q
    }
  }
}

function planter(block,x,z,h,isPalm,rng,young=false) {
  const {base:b,detail:d}=block
  block.at(x,z,0,()=>{
    b.trunk(0,0,0,1.24,0,.44,0,1.39,0xccb497,9)
    for(let j=0;j<9;j++){
      const rim=i=>[1.19*Math.cos(i*tau/9),.458,1.19*Math.sin(i*tau/9)]
      b.face([0,.458,0],rim(j+1),rim(j),null,0x4a3726)
    }
    for(let j=0;j<16;j++){
      const a=j*2.4, r=.57+rng()*.63
      const x=Math.cos(a)*r,z=Math.sin(a)*r
      b.face([x-.15,.46,z+.06],[x+.15,.46,z-.1],[x*1.17,.71+rng()*.64,z*1.17],null,leaf[j%6])
      d.face([x+.12,.46,z+.19],[x-.1,.46,z-.11],[x*1.23,.86+rng()*.36,z*1.23],null,leaf[(j+2)%6])
    }
    if(young) sapling(b,h,rng)
    else if(isPalm) palm(block,h,rng)
    else tree(block,h,rng)
    block.contact(0,0,5.51,5.51)
    for(const s of [-1,1]) {
      d.box(s*1.41,.063,0,.179,.119,.253,iron)
      d.floor(s*1.41,.125,0,.149,.186,W,amber)
      block.pool(s*1.48,0,2.77,3.98,0xff9454)
    }
  })
}

function table({base:b,detail:d},x,z,color,canopy) {
  b.trunk(x,0,z,.064,x,.76,z,.064,iron,4,false)
  b.post(x,.76,z,.645,.084,bone,8)
  for(let i=0;i<3;i++){
    const a=i*tau/3+.33
    const u=x+Math.sin(a),v=z+Math.cos(a)
    b.trunk(u,.02,v,.238,u,.427,v,.18,iron,4,false)
    b.post(u,.427,v,.266,.078,color,5)
    d.at(u,0,v,a,g=>{
      g.box(0,.663,.238,.397,.354,.058,color,wood)
      g.panel(0,.813,.271,.429,.04,timber)
    })
  }
  d.post(x+.316,.842,z,.072,.191,dusk,5)
  d.post(x-.263,.842,z,.141,.032,bone,5)
  if(!canopy) return
  b.trunk(x,.84,z,.036,x,3.11,z,.036,iron,4,false)
  for(let i=0;i<12;i++){
    const p=(j,r,y)=>[x+r*Math.cos(j*tau/12),y,z+r*Math.sin(j*tau/12)]
    const tint=i%2?bone:color
    b.face([x,3.11,z],p(i+1,1.58,2.32),p(i,1.58,2.32),null,tint,linen)
    b.face(p(i,1.58,2.32),p(i+1,1.58,2.32),p(i+1,1.58,2.19),p(i,1.58,2.19),tint,linen)
    if(i%2===0) d.beam(p(i,1.54,2.3),[x,3.09,z],.024,iron)
  }
}

function border(block,x,z,rng) {
  const {base:b,detail:d}=block
  b.box(x,.233,z,2.44,.465,.81,0xdac6a4,flute)
  b.box(x,.458,z,2.54,.085,.88,bone)
  b.box(x,.504,z,2.41,.016,.754,0x302a2b)
  b.panel(x,.234,z+.408,2.3,.03,W,amber)
  for(let j=0;j<27;j++){
    const u=x+rng()*2.2-1.1, v=z+rng()*.59-.295
    const tip=[u+rng()*.46-.23,.77+rng()*.54,v+rng()*.39-.19]
    b.face([u-.125,.515,v],[u+.125,.515,v],tip,null,leaf[j%6])
    d.face([u,.514,v-.11],[u,.514,v+.11],tip,null,leaf[(j+2)%6])
    if(j%4===0) {
      const [a,y,c]=tip
      d.face([a-.085,y,c],[a+.09,y,c],[a,y+.145,c],null,j%8?0xff915d:0xf9cd7e)
    }
  }
  block.contact(x,z,4.6,1.66)
  block.pool(x,z+.69,3.8,2.19,0xffb36e)
}

function bench({base:b},x,z) {
  for(const s of [-1,1]) b.box(x+s*1.193,.201,z,.154,.4,.522,0xeae8df)
  b.box(x,.446,z,2.54,.106,.522,0xf5f3ed)
}

// Trunchi subțire și patru volume de frunziș pe frontul pietonal.
// Cele 27 de eșantioane păstrează secvența aleatoare a restului platoului.
function sapling(b,h,rng) {
  b.trunk(0,.44,0,.098,0,h*.74,0,.044,0x694e37,6,false)
  for(let i=0;i<4;i++){
    const a=2.4*i,r=i===3?0:.65
    const x=r*Math.cos(a),z=r*Math.sin(a),y=h*(i===3 ? .9 : .61+rng()*.16)
    b.beam([0,h*.45,0],[x,y,z],.052,0x694e37)
    const ring=Array.from({length:6},(_,j)=>
      [x+Math.cos(j*tau/6),y+rng()*.53,z+Math.sin(j*tau/6)])
    for(const [j,p] of ring.entries()){
      const q=ring[(j+1)%6]
      b.face([x,y+1.23,z],q,p,null,leaf[2+(i+j)%4])
      b.face([x,y-.74,z],p,q,null,leaf[(i+j)%3])
    }
  }
}

function lamp(block,x,z,side) {
  const {base:b}=block
  b.box(x,2.77,z,.105,5.54,.105,iron)
  b.box(x+.85*side,5.53,z,1.8,.084,.085,iron)
  b.box(x+1.48*side,5.52,z,.71,.13,.26,iron)
  b.floor(x+1.48*side,5.45,z,.63,.21,W,honey)
  block.halo(x+1.48*side,5.42,z,.88,0xffdb94)
  block.contact(x,z,1.54,1.22)
  block.pool(x+1.48*side,z,7.36,8.35,0xffce88)
}

// Pânza se strânge între prinderi. La capăt, tivul coboară și se
// retrage spre ax. Păstrăm fante între țesătură și profilele metalice.
function sail(b,d,angle) {
  const c=Math.cos(angle), s=Math.sin(angle)
  function p(t,u) {
    const bow=1-u*u
    const hem=t*t*bow
    const radius=.79+(3.75*Math.cos(tau/12)-.79)*t-.17*hem
    const side=1.875*u*t*(1-.18*Math.sin(t*Math.PI))
    const height=4.075+2.025*t-.19*hem-.092*Math.sin(t*Math.PI)
    return [c*radius-s*side,height,s*radius+c*side]
  }
  for(let i=0;i<4;i++){
    const a=i/2-1, e=a+.5
    b.face(p(0,0),p(.33,a),p(.33,e),null,0xffcb82,linen)
    for(const [t,u] of [[.33,.67],[.67,1]])
      b.face(p(t,a),p(u,a),p(u,e),p(t,e),0xffcb82,linen)
    const fold=u=>{
      const [x,y,z]=p(1,u)
      return [x,y-.025,z]
    }
    d.face(p(1,a),p(1,e),fold(e),fold(a),0xb7834b)
  }
}

function sunshade(block,x,z) {
  const {base:b,detail:d}=block
  block.at(x,z,0,()=>{
    const metal=0xc4d1d6
    const profile=(g,a,b,width)=>g.beam(a,b,width,metal,finish.aluminium)
    b.trunk(0,0,0,.44,0,3.98,0,.88,0xf5f4ed,6)
    b.post(0,3.98,0,.89,.074,metal,6)
    b.post(0,4.054,0,.41,.49,iron,6)
    const point=(i,r,y)=>[Math.cos(i*tau/6)*r,y,Math.sin(i*tau/6)*r]
    for(let i=0;i<6;i++) {
      const tip=point(i,3.9,6.25)
      profile(b,point(i,.87,4.05),tip,.079)
      d.beam(point(i,3.75,6.1),tip,.024,iron)
      profile(b,point(i,.87,5.03),point(i,2.14,4.97),.065)
      profile(b,point(i,.87,4.05),point(i,.87,5.03),.078)
      profile(b,point(i,.87,5.03),point(i+1,.87,5.03),.065)
      profile(d,point(i,.445,.03),point(i,.885,3.97),.024)
      d.beam(point(i,.38,4.53),point(i,.83,4.05),.09,iron)
      profile(d,point(i,.87,5.03),point(i,3.82,6.32),.054)
      profile(d,point(i,3.82,6.32),tip,.058)
      sail(b,d,(i+.5)*tau/6)
      // Proiectoare sub inelul de la capătul coloanei.
      b.at(0,0,0,tau/4-(i+.5)*tau/6,g=>{
        g.box(0,3.918,.817,.22,.115,.139,iron)
        g.floor(0,3.857,.817,.184,.128,W,finish.lilac)
      })
    }
    block.halo(0,4.03,.86,2.86,0xbc66ff)
    block.lights.at(0,0,0,Math.PI,()=>block.halo(0,4.03,.86,2.86,0xbc66ff))
    block.contact(0,0,3.22,3.22)
    block.pool(0,0,7,7,0xd990ff)
  })
}

export function terraces(block,west,rng) {
  for(const x of (west?[7,33]:[54,74,98,121,145,171,192,218,238])){
    lamp(block,x,-35.74,1)
    lamp(block,x,-22.23,-1)
  }
  if(!west) for(const x of [82,110,161,196]) sunshade(block,x,-19.54)
  // Coroanele arborilor rămân retrase față de culoarele publicului.
  for(const x of (west?[29]:[72.1,95.3,114.3,141,163.7,189,220,241])){
    planter(block,x,-39.55,4.1+rng()*1.33,false,rng,true)
  }
  for(const x of (west?[9,32]:[76.5,104.7,135,167,201.7,234])){
    planter(block,x,-18.63,4.97+rng()*1.88,false,rng)
  }
  for(const x of (west?[6,18,26]:[58,64,70,88,95,101,119,127,144,151,179,187,209,217,222,239])){
    const z=-20.43
    table(block,x,z,x%3?iron:dusk,false)
    if([58,64,88,119,144,179,209].includes(x)){
      table(block,x+2.8,z,iron,false)
      block.contact(x+2.8,z,4.53,4.65)
    }
    block.contact(x,z,4.53,4.65)
  }
  for(const x of (west?[7,13,22]:[61,68,76,90.68,101,118,146,170,182,214,224])) {
    border(block,x,-36.57,rng)
  }
  for(const x of (west?[10,27]:[57,78,88,105,122,131,152,177,200,210,231])){
    block.at(x,-36.23,0,()=>bench(block,0,0))
    block.contact(x,-36.23,4.4,1.43)
  }
}

export function grove(block,x,z,rng,palmTree) {
  planter(block,x,z,4.5+rng()*2.9,palmTree,rng)
}

export function seating(block,x,z,color) {
  table(block,x,z,color,true)
  block.contact(x,z,5,5)
}
