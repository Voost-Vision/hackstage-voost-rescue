import { art, finish, sign, uv } from './atlas.js'
import { tau } from './mesh.js'

const {wood,flute,linen,honey,ice,rose,perforated}=finish
const W=0xffffff, coal=0x1e2337, gold=0xeaa863, oak=0xb47448, cream=0xfbe0b8
const wine=0x812d52
export const titles=[
  {name:'SCENA DE COMEDIE',neon:rose},
  {name:'PIAȚETA',neon:ice}
]

// Coordonate locale, scena spre +Z. Fețele orizontale și contratreptele
// folosesc aceeași discretizare pentru a evita lumina între rânduri.
function arc(batch,from,to,n,r1,r2,bottom,top,face,rim,texture,meshHeight=0) {
  const p=(j,r,y)=>{
    const a=from+(to-from)*j/n
    return [r*Math.sin(a),y,r*Math.cos(a)]
  }
  for(let i=0;i<n;i++){
    const j=i+1
    batch.face(p(i,r2,top),p(j,r2,top),p(j,r1,top),p(i,r1,top),face,texture)
    batch.face(p(i,r1,bottom),p(i,r1,top),p(j,r1,top),p(j,r1,bottom),rim,texture)
    if(meshHeight) {
      const y=bottom-meshHeight
      batch.face(p(i,r1,y),p(j,r1,y),p(j,r1,bottom),p(i,r1,bottom),W,finish.grille)
    }
    batch.face(p(i,r2,bottom),p(j,r2,bottom),p(j,r2,top),p(i,r2,top),rim,texture)
  }
  for(const j of [0,n]) batch.face(p(j,r1,bottom),p(j,r2,bottom),p(j,r2,top),p(j,r1,top),rim)
}

function auditorium(block) {
  const {base:b}=block
  for(let row=0;row<8;row++){
    const r=8+row*1.65, h=.36*(row+1)
    for(const a of [-.9,-.3,.3,.9]) {
      const t=.3-.65/r
      arc(b,a-t,a+t,6,r,r+1.65,0,h,0x847e76,coal,flute)
      arc(b,a-t,a+t,6,r+.76,r+1.38,h+.32,h+.43,oak,0x985732,wood,.32)
      for(const side of [-1,1]){
        const angle=a+side*t*.64
        b.at(Math.sin(angle)*(r+1.07),0,Math.cos(angle)*(r+1.07),angle,g=>{
          g.box(0,h+.16,0,.088,.32,.49,0x999ea1)
        })
      }
    }
    for(const a of [-.6,0,.6]) for(let i=0;i<2;i++){
      const radius=r+i*.825, top=h-(1-i)*.18
      b.at(Math.sin(a)*(radius+.4125),0,Math.cos(a)*(radius+.4125),a,g=>{
        g.box(0,top/2,0,1.31,top,.825,0xffc521)
        g.floor(0,top+.004,-.36,1.3,.09,coal)
      })
    }
  }
  arc(b,-1.2,1.2,48,20.84,21.13,0,3.54,cream,0xe7e5df,flute)
  arc(b,-1.2,1.2,48,20.81,21.16,3.54,3.64,cream,cream)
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

// Mese joase și scaune pliante, între podium și prima treaptă.
function frontTables(block) {
  const {base:b,detail:d}=block
  for(const [i,x] of [-5.55,-3.33,-1.11,1.11,3.33,5.55].entries()) {
    const z=5.12-.039*x*x
    b.post(x,0,z,.06,.73,coal,5)
    b.post(x,.73,z,.48,.06,coal,10)
    for(const side of [-1,1]){
      const color=[0xbe372a,0x196779,coal][(i+side+1)%3]
      block.at(x+.71*side,z+.52,.53*side,()=>{
        b.box(0,.46,0,.47,.06,.46,color)
        for(const s of [-1,1]) {
          b.beam([s*.2,0,-.21],[s*.2,.87,.27],.035,coal)
          d.beam([s*.2,0,.22],[s*.2,.47,-.17],.035,coal)
        }
        for(const y of [.7,.84]) b.box(0,y,.24,.46,.107,.041,color)
      })
    }
    block.contact(x,z,2.77,2.31)
  }
}

// Pasul grilei este unitatea locală observată în fotografiile 3 și 4.
// Păstrăm deschiderea de 15 m, cota platformei și ținta camerei editorului.
function backdrop(b,signId) {
  const pitch=15/110, top=1.1+34*pitch
  const [u,v,s,t]=uv[perforated]
  b.box(0,4.17,-4.76,15,7.41,.4,0x222433)
  for(let i=0;i<10;i++) {
    const x=(i-4.5)*1.5
    const high=top-(i<2||i>7 ? .5*pitch : 0)
    for(let j=0;j<34;j+=4){
      const y=high-j*pitch
      const h=Math.min(4*pitch,y-1.1)
      b.panel(x,y-h/2,-4.54,1.492,h,W,[u,t+(v-t)*h/(4*pitch),(u+s)/2,t])
    }
  }
  // Titlul rămâne separat de ecran, pe banda întunecată de sus.
  b.panel(0,1.1+14.7*pitch,-4.51,46.2*pitch,29.4*pitch,W,finish.screen)
  b.panel(0,6.26,-4.41,4.7,.87,W,sign(signId))
  for(const x of [-7.36,0,7.36]) b.box(x,(top+7.86)/2,-4.48,.112,7.86-top,.127,cream)
  b.box(0,7.11,-4.39,14.95,.13,.14,cream)
}

// Fața exterioară văzută în fotografia de seară. Doar relief, între
// peretele din spate și buza platformei, fără un nou volum la sol.
function outside(block) {
  const {base:b,detail:d}=block
  block.at(0,-4.96,Math.PI,()=>{
    b.panel(0,6.115,.018,14.88,3.13,W,finish.bar)
    b.box(0,3.62,.075,14.84,1.62,.14,0xffbb68,linen)
    b.panel(0,1.94,.014,14.52,1.69,0xb47d53,flute)
    b.panel(0,1.77,.035,1.77,1.22,W,finish.window)
    for(const s of [-1,1]) {
      for(const [j,x] of [1.73,2.77,3.88].entries()){
        const height=j===0?1.31:1.04
        b.box(s*x,1.1+height/2,.07,.81,height,.089,coal)
        b.panel(s*x,1.1+height/2,.125,.69,height-.08,W,finish.window)
        b.panel(s*x,1.17+height,.123,.79,.12,W,j===1?rose:ice)
      }
      b.box(s*6.99,2.78,.139,.11,3.36,.1,cream)
    }
    b.box(0,1.135,.145,12.37,.07,.09,0x54283b,wood)
    for(let i=0;i<20;i++) {
      const end=j=>[(j-10)*.7,3.08+Math.pow((j-10)/10,2),.159]
      const [x,y,z]=end(i)
      d.beam(end(i),end(i+1),.018,coal)
      d.panel(x,y-.05,z,.084,.103,W,honey)
    }
    block.halo(0,5.55,.091,6.8,0xe74194)
  })
}

export function comedy(block,signId) {
  const {base:b,detail:d}=block
  auditorium(block)
  frontTables(block)
  b.box(0,.52,-.96,15,1.04,8.24,coal,flute)
  b.box(0,1.04,-.96,15.2,.12,8.39,oak,wood)
  b.panel(0,.93,3.17,14.95,.067,W,honey)
  backdrop(b,signId)
  outside(block)
  // Semn generic de microfon pe fondul închis.
  for(const s of [-1,1]){
    b.box(.39*s,3.91,-4.46,.06,1.1,.05,W,honey)
    for(let i=0;i<8;i++){
      const end=j=>[.39*Math.cos(j*tau/16),3.91+s*(.55+.39*Math.sin(j*tau/16)),-4.46]
      b.beam(end(i),end(i+1),.065,W,honey)
    }
  }
  for(let i=0;i<12;i++){
    const end=j=>[.65*Math.cos(j*tau/24),3.36-.65*Math.sin(j*tau/24),-4.46]
    b.beam(end(i),end(i+1),.072,W,rose)
  }
  b.panel(0,2.47,-4.46,.074,.5,W,rose)
  b.panel(0,2.22,-4.46,.86,.058,W,rose)
  // Fâșii de pânză întinsă, despărțite de fante de cer.
  for(const z of [-4.26,6.18]) {
    b.box(0,8.36,z,16.56,.14,.14,cream)
    for(const s of [-1,1]){
      const foot=z>0?2.45:z
      b.box(s*8.21,4.18,foot,.14,8.36,.14,cream)
      if(z>0) b.beam([s*8.21,6.45,foot],[s*8.21,8.36,z],.112,cream)
    }
  }
  for(const x of [-8.21,-4.1,0,4.1,8.21]) b.box(x,8.36,.96,.095,.09,10.36,cream)
  for(let i=0;i<4;i++){
    const p=(s,j)=>{
      const t=j/6, bow=Math.sin(t*Math.PI)
      return [(i-1.5)*4.1+s*(2-.41*bow),8.35-(.54+.19*s)*bow,-4.26+10.44*t]
    }
    for(let j=0;j<6;j++) b.face(p(-1,j),p(-1,j+1),p(1,j+1),p(1,j),0xeab976,linen)
  }
  for(const s of [-1,1]) {
    const x=7.23*s
    b.box(s*5.69,1.53,-2.62,1.35,.86,1.2,coal,flute)
    b.at(s*5.69,0,-2.62,-s*.2,g=>{
      for(let j=0;j<4;j++){
        const y=2.15+j*.38
        g.box(0,y,0,.98,.367,.74,0x181720)
        g.panel(0,y,.376,.92,.308,0x706976,finish.grille)
      }
    })
    for(let i=0;i<4;i++) b.box(x+s*(2.61-i*.6),.112*(i+1),.23,.6,.224*(i+1),2.3,oak,wood)
    for(let j=0;j<2;j++) {
      const u=s*(j+1)*4.1
      d.box(u,8.02,6.18,.08,.61,.09,coal)
      projector(block,u,7.56,6.18,honey,1.1)
    }
  }
  // Piedestal, microfon și taburet pe podium.
  b.post(0,1.1,1.26,.32,.052,coal)
  b.post(0,1.15,1.26,.031,1.49,gold)
  b.beam([0,2.63,1.26],[0,2.72,.94],.09,coal)
  b.box(0,2.72,.94,.13,.13,.17,cream)
  for(const x of [-1,1]) for(const z of [-1,1])
    b.beam([-1.88+x*.25,1.1,.6+z*.25],[-1.88+x*.16,1.8,.6+z*.16],.065,oak)
  b.floor(0,1.105,.65,4.85,3.03,wine,linen)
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
