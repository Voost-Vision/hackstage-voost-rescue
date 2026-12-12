import { art, finish, sign } from './atlas.js'
import { tau } from './mesh.js'

const {wood,flute,linen,honey,ice,rose,lilac}=finish
const W=0xffffff, coal=0x1e2337, gold=0xeaa863, oak=0xb47448, cream=0xfbe0b8
const wine=0x812d52
export const titles=[
  {name:'SCENA DE COMEDIE',neon:rose},
  {name:'PIAȚETA',neon:ice}
]

// Coordonate locale, scena spre +Z. Fețele orizontale și contratreptele
// folosesc aceeași discretizare pentru a evita lumina între rânduri.
function arc(batch,from,to,n,r1,r2,bottom,top,face,rim,texture) {
  const p=(j,r,y)=>{
    const a=from+(to-from)*j/n
    return [r*Math.sin(a),y,r*Math.cos(a)]
  }
  for(let i=0;i<n;i++){
    const j=i+1
    batch.face(p(i,r2,top),p(j,r2,top),p(j,r1,top),p(i,r1,top),face,texture)
    batch.face(p(i,r1,bottom),p(i,r1,top),p(j,r1,top),p(j,r1,bottom),rim,texture)
    batch.face(p(i,r2,bottom),p(j,r2,bottom),p(j,r2,top),p(i,r2,top),rim,texture)
  }
  for(const j of [0,n]) batch.face(p(j,r1,bottom),p(j,r2,bottom),p(j,r2,top),p(j,r1,top),rim)
}

function auditorium(block) {
  const {base:b,detail:d}=block
  for(let row=0;row<8;row++){
    const r=8+row*1.65, h=.36*(row+1)
    for(const a of [-.9,-.3,.3,.9]) {
      const t=.3-.65/r
      arc(b,a-t,a+t,6,r,r+1.65,0,h,oak,coal,wood)
      arc(b,a-t,a+t,6,r+.76,r+1.38,h,h+.43,row%2?wine:0xbd5051,wine,linen)
      for(let j=0;j<6;j++){
        const angle=a+t*(2*j-5)/6
        d.at(Math.sin(angle)*(r+1.38),0,Math.cos(angle)*(r+1.38),angle,g=>{
          g.box(0,h+.5,0,(r+1)*t*.31,.47,.12,coal,wood)
          g.panel(0,h+.64,.067,(r+1)*t*.28,.033,W,honey)
        })
      }
    }
    for(const a of [-.6,0,.6]) for(let i=0;i<2;i++){
      const radius=r+i*.825, top=h-(1-i)*.18
      b.at(Math.sin(a)*(radius+.4125),0,Math.cos(a)*(radius+.4125),a,g=>{
        g.box(0,top/2,0,1.31,top,.825,0x645359)
        g.panel(0,top-.054,-.419,1.15,.036,W,honey)
      })
    }
  }
  arc(b,-1.2,1.2,48,20.84,21.13,0,3.54,cream,coal,flute)
  arc(b,-1.2,1.2,48,20.81,21.16,3.54,3.64,W,W,lilac)
}

function projector(block,x,y,z,light,deck) {
  const {base:b}=block
  b.box(x,y,z,.51,.51,.77,coal)
  b.panel(x,y,z+.395,.39,.39,W,light)
  block.halo(x,y,z+.42,1.98,light===ice?0x8beeff:0xff9d64)
  block.lights.at(0,deck,0,0,()=>{
    block.pool(x*.71,.85,4.4,4.45,light===ice?0x67ccff:0xf88461)
  })
}

export function comedy(block,signId) {
  const {base:b,detail:d}=block
  auditorium(block)
  b.box(0,.52,-.96,15,1.04,8.24,coal,flute)
  b.box(0,1.04,-.96,15.2,.12,8.39,oak,wood)
  b.panel(0,.93,3.17,14.95,.067,W,honey)
  b.box(0,4.17,-4.76,15,7.41,.4,coal)
  b.panel(0,4.2,-4.51,10.6,6.12,W,art(1))
  b.box(0,8.03,-1,16.91,.54,9.7,coal,flute)
  b.panel(0,8.07,3.87,16.83,.14,W,rose)
  b.panel(0,6.26,-4.41,8.25,1.8,W,sign(signId))
  for(const s of [-1,1]) {
    const x=7.23*s
    for(const z of [-4.26,2.84]){
      b.box(x,4.22,z,.44,7.4,.48,coal)
      b.panel(x,4.24,z+.25,.13,7.06,W,rose)
      for(let j=0;j<9;j++) d.beam([x-.29,1.1+j*.73,z+.28],[x+.29,1.83+j*.73,z+.28],.059,gold)
    }
    for(let i=0;i<12;i++){
      const u=(4.61+i*.199)*s
      b.face([u,1.12,-4+i%2*.33],[u+.199*s,1.12,-4+(1-i%2)*.33],
        [u+.199*s,7.74,-4+(1-i%2)*.33],[u,7.74,-4+i%2*.33],i%2?wine:0xdc4556,linen)
    }
    for(let j=0;j<4;j++) b.box(x*.88,6.9-j*.54,2.87,.88,.48,.56,coal,flute)
    for(let i=0;i<4;i++) b.box(x+s*(2.61-i*.6),.112*(i+1),.23,.6,.224*(i+1),2.3,oak,wood)
    for(let j=0;j<3;j++) projector(block,s*(1+j*1.79),7.51,3.3,j===1?ice:honey,1.1)
  }
  // Piedestal, microfon și taburet pe podium.
  b.post(0,1.1,1.26,.32,.052,coal)
  b.post(0,1.15,1.26,.031,1.49,gold)
  b.beam([0,2.63,1.26],[0,2.72,.94],.09,coal)
  b.box(0,2.72,.94,.13,.13,.17,cream)
  b.post(-1.88,1.1,.6,.089,.69,coal)
  b.post(-1.88,1.78,.6,.36,.115,wine,12)
  block.contact(0,-.8,23,12)
}

export function square(block,signId) {
  const {base:b,detail:d}=block
  // Inel de piatră, intarsii în evantai și un podium în trepte.
  for(let i=0;i<32;i++){
    const a=tau*i/32, end=tau*(i+1)/32
    arc(b,a,end,1,7.8,8.46,0,.018,i%2?cream:0x3e8385,gold)
    arc(b,a,end,1,8.46,8.65,0,.021,gold,gold)
  }
  b.post(0,0,0,5.81,.26,coal,32)
  b.post(0,.26,0,5.23,.29,gold,32)
  b.post(0,.55,0,4.81,.27,oak,32)
  b.box(0,2.28,-1.9,5.74,2.92,.31,coal,flute)
  b.panel(0,2.28,-1.72,5.55,2.81,W,art(2))
  b.panel(0,2.35,-1.65,4.04,.89,W,sign(signId))
  for(let i=0;i<18;i++){
    const a=i*tau/18
    const p=(j,r,y)=>[Math.sin(j)*r,y,Math.cos(j)*r]
    const next=a+tau/18
    const h=j=>5.9+.74*Math.cos(j*3)
    b.face([0,7.2,0],p(a,6.06,h(a)),p(next,6.06,h(next)),null,i%2?0x278c96:cream,linen)
    b.beam(p(a,6.06,h(a)),p(next,6.06,h(next)),.1,W,ice)
    d.beam([0,7.19,0],p(a,6,h(a)-.08),.08,gold)
    if(i%3===0) {
      const [x,y,z]=p(a,5.98,h(a))
      b.post(x,0,z,.104,y,coal,6)
      block.pool(x,z,3.61,3.61,0xf7a360)
    }
  }
  for(const s of [-1,1]) {
    b.box(s*3.48,1.52,-.18,.92,1.4,.75,coal,flute)
    projector(block,s*2.35,5.85,2.1,honey,.82)
  }
  block.contact(0,0,15,15)
}
