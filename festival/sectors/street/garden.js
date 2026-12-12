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

function planter(block,x,z,h,isPalm,rng) {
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
    if(isPalm) palm(block,h,rng)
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

function bench({base:b,detail:d},x,z) {
  for(const s of [-1,1]) b.box(x+s*.87,.201,z,.173,.4,.522,iron)
  for(let i=0;i<4;i++) b.box(x,.446,z-.213+i*.143,2.54,.085,.134,timber,wood)
  for(const s of [-1,1]) d.box(x+s*.87,.608,z-.29,.069,.593,.069,iron)
  d.box(x,.797,z-.31,2.54,.232,.088,timber,wood)
}

// Ghirlande pe cabluri parabolice, paralele cu fiecare front.
function festoon(block,l,r,z,offset) {
  const {base:b}=block
  const spans=Math.ceil((r-l)/16), span=(r-l)/spans
  const cable=(x,y)=>[x,y,z]
  for(let i=0;i<=spans;i++){
    const left=l+i*span
    b.box(left,2.36,z,.133,4.72,.133,iron)
    b.box(left,.363,z,.273,.724,.273,dusk,flute)
    b.box(left,4.803,z,.19,.28,.19,W,ice)
    block.contact(left,z,1.54,1.22)
    block.pool(left,z,6.83,6.58,(i+offset)%3?0xffbe6e:0x72dafa)
    if(i===spans) break
    const node=j=>cable(left+span*j/12,4.62-3.63*j/12*(1-j/12))
    for(let j=0;j<12;j++){
      const [x,y]=node(j)
      const [nx,ny]=node(j+1)
      b.face(cable(x,y),cable(nx,ny),cable(nx,ny+.025),cable(x,y+.025),iron)
      if(!j) continue
      const cold=(j+offset)%4===0
      const delay=j%3===0 ? .34:.123
      b.panel(x,y-delay/2,z,.031,delay,iron)
      const center=y-delay-.091
      for(let k=0;k<4;k++){
        const edge=i=>[x+Math.cos(i*tau/4)*.083,center,z+Math.sin(i*tau/4)*.083]
        b.face([x,center+.112,z],edge(k+1),edge(k),null,W,cold?ice:honey)
        b.face([x,center-.092,z],edge(k),edge(k+1),null,W,cold?ice:honey)
      }
      block.halo(x,y-delay-.09,z+.075,.86,cold?0x87f6ff:0xffbd5a)
    }
  }
}

export function terraces(block,west,rng) {
  const l=west?5:52, r=west?34:241
  for(const z of [-35.74,-22.23]){
    festoon(block,l,r,z,z<-30?0:1)
  }
  // Coroanele arborilor rămân retrase față de culoarele publicului.
  for(const x of (west?[29]:[72.1,95.3,114.3,141,163.7,189,220,241])){
    planter(block,x,-39.55,4.9+rng()*1.72,true,rng)
  }
  for(const x of (west?[9,32]:[79,107.3,135,166,200,234])){
    planter(block,x,-18.63,4.97+rng()*1.88,false,rng)
  }
  for(const x of (west?[6,18,26]:[58,64,70,88,95,101,119,127,144,151,179,187,209,217,222,239])){
    const z=-20.43
    table(block,x,z,x%3?0xd66449:dusk,x%4!==0)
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
