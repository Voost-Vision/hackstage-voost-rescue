import { art, finish, ink, menu, sign } from './atlas.js'
import { tau } from './mesh.js'

const {wood,plaster,flute,tile,window:glass,linen,brick,amber,ice,rose,lilac,honey}=finish
const W=0xffffff, iron=0x20333c, cedar=0xb06d44, brass=0xcb8954, bone=0xffedc9

// Pivot în mijlocul pragului, fațada nordică privind spre sud.
export const shops = [
  [17,-73,16,2,0xe4b77b,0x275754,amber,'NISIP FIN','CAFEA'],
  [14,-40,20,1,0x386577,0xf49365,ice,'VAL DE SEARĂ','LIMONADĂ'],
  [62,-39,15,3,0xa54e3f,0xfcc879,honey,'JAR ȘI SARE','GRĂTAR'],
  [83,-38.8,18,0,0xffd7a1,0xed684a,rose,'CAISĂ','ÎNGHEȚATĂ'],
  [105,-40,12,2,0x90b9aa,0x255665,ice,'MAREA MICĂ','PEȘTE'],
  [125,-39,16,1,0x243650,0x69979c,lilac,'ORA ALBASTRĂ','CEAI RECE'],
  [152,-38.6,16,0,0xffb797,0x2d726b,honey,'FRUNZĂ','SALATE'],
  [175,-39,19,3,0x38615b,0xb98551,amber,'COAJĂ','PÂINE'],
  [205,-40,20,2,0xe99879,0x743c41,honey,'SÂMBURE','FRUCTE'],
  [231,-39,13,1,0x344c61,0xe6a28d,rose,'LUNĂ PLINĂ','CLĂTITE'],
  [19,16,21,3,0xd58459,0x622e35,amber,'FOC DOMOL','CUPTOR'],
  [21,-17.8,15,0,0x569990,0xfea052,ice,'ROUĂ','SUCURI'],
  [65,-17.2,19,1,0x275365,0xff865a,honey,'FELIE DE SOARE','PIZZA'],
  [94,-17,18,2,0xe6976e,0x3f4358,lilac,'VIOREA','PRĂJITURI'],
  [123,-18,17,0,0xffcd88,0xbb5142,rose,'ZORI DE ZI','GOGOȘI'],
  [147,-17,16,3,0x885149,0x3e5557,amber,'CIMBRU','PLĂCINTE'],
  [184,-17.5,18,1,0x525676,0xeba268,ice,'STROP','SORBET'],
  [215,-17,22,2,0xf4dfa9,0x458578,honey,'SPUMĂ DE MARE','BĂUTURI']
].map(([x,z,width,style,wall,trim,neon,name,food],id)=>
  ({x,z,width,style,wall,trim,neon,name,food,id}))

function counter({base:b,detail:d}, {width:w,trim,neon,id}, rng) {
  const size=Math.min(8.5,w*.55)
  const half=size/2
  // Nișă deschisă, perete cu rafturi, tejghea cu plintă retrasă.
  b.box(0,1.58,-2.62,size,3.16,.22,iron,tile)
  b.box(0,1.53,-2.19,size-.3,1,.48,cedar,wood)
  b.box(0,.52,-.3,size,.98,.85,trim,flute)
  b.box(0,.095,-.26,size+.06,.19,.9,iron)
  b.box(0,1.04,-.23,size+.32,.1,1.12,bone,wood)
  b.panel(0,.91,.135,size,.039,W,neon)
  b.panel(0,2.01,-2.49,size-.25,1.77,W,glass)
  for(const s of [-1,1]) {
    const x=s*half
    b.box(x,1.54,-1.15,.22,3.08,2.45,trim,flute)
    b.box(x,1.5,.068,.25,3,.18,cedar,wood)
    b.panel(x,1.65,.17,.047,2.3,W,honey)
    b.box(s*(half-.64),2.14,-.96,1.15,1.59,.08,iron)
    b.panel(s*(half-.64),2.14,-.908,1.06,1.5,W,menu(id))
    // Corpuri suspendate, cu abajur și cablu.
    d.post(s*1.04,2.5,-.4,.014,.61,iron,4)
    d.trunk(s*1.04,2.44,-.4,.26,s*1.04,2.69,-.4,.085,brass,10)
    d.box(s*1.04,2.42,-.4,.31,.06,.31,W,honey)
  }
  for(const y of [1.32,1.82,2.32]) {
    d.box(0,y,-2.12,size-.5,.064,.47,cedar,wood)
    d.panel(0,y-.045,-1.88,size-.55,.033,W,amber)
    for(let i=0;i<15;i++) {
      const bottle=[0x345759,0xaf492f,0x84834c,0x774230,0xe19340][Math.floor(rng()*5)]
      const x=(i-7)*(size-1)/15
      const h=.29+rng()*.09
      // Două fețe în V pentru sticlele pe raft, cu spatele la perete.
      for(const s of [-1,1]) {
        const a=x+s*.079
        d.face([x,y+.035,-2],[a,y+.035,-2.12],[a,y+h,-2.12],[x,y+h,-2],bottle)
      }
      d.panel(x,y+.18,-1.994,.119,.126,bone)
    }
  }
  // Vitrină, cupe, aparat de cafea și casă de marcat.
  d.box(-.87,1.24,-.15,1.91,.3,.76,iron)
  d.box(-.87,1.395,-.15,1.98,.034,.78,brass)
  d.panel(-.87,1.24,.24,1.77,.25,W,glass)
  for(let i=0;i<5;i++){
    d.post(i*.324-1.52,1.42,-.13,.14,.08,[0xffd277,0xf89186,0xbadf9c,0xf6ebdf,0x7d4239][i],7)
  }
  d.box(1.31,1.36,-.33,1.14,.55,.72,iron,flute)
  d.box(1.31,1.62,-.3,1.17,.09,.75,brass)
  d.panel(1.31,1.42,.041,1,.058,W,neon)
  for(let i=0;i<3;i++) {
    d.trunk(.92+i*.26,1.67,-.23,.071,.92+i*.26,1.83,-.23,.092,bone,7)
  }
  d.box(.33,1.22,.024,.095,.34,.11,iron)
  d.box(.33,1.42,.016,.42,.29,.082,iron)
  d.panel(.33,1.42,.062,.36,.25,W,glass)
}

// Un adăpost textil cu feston pe fiecare fâșie, ancorat în două console.
function awning({base:b,detail:d},w,trim) {
  const count=Math.floor(w*1.7)
  for(let i=0;i<count;i++){
    const l=w*(i/count-.5),r=l+w/count,m=(l+r)/2
    const c=i%2?bone:trim
    b.face([l,2.74,1.88],[r,2.74,1.88],[r,3.23,.055],[l,3.23,.055],c,linen)
    b.face([l,2.61,1.88],[r,2.61,1.88],[r,2.74,1.88],[l,2.74,1.88],c,linen)
    b.face([l,2.61,1.88],[m,2.518,1.88],[r,2.61,1.88],null,c)
  }
  d.box(0,2.7,1.82,w,.068,.06,iron)
  for(const s of [-1,1]) d.beam([s*w*.49,2.25,0],[s*w*.49,2.71,1.82],.07,iron)
}

function deck({base:b,detail:d},{width:w,wall,trim,neon}) {
  // Etaj retras, vitrat pe latura terasei, cu lamele pentru umbrire.
  b.box(0,4.96,-5.7,w-.93,3.03,5.25,wall,flute)
  b.panel(0,4.94,-3.05,w-1.5,2.41,W,glass)
  b.box(0,6.53,-5.19,w-.22,.22,6.68,trim,flute)
  b.box(0,6.67,-5.19,w-.37,.07,6.54,W,neon)
  for(let i=-5;i<=5;i++) {
    b.box(i*(w-1.35)/10,4.99,-2.95,.114,2.99,.23,iron)
    d.box(i*(w-1.35)/10,4.04,-.21,.06,1.16,.06,iron)
  }
  b.box(0,4.58,-.21,w-.64,.094,.1,brass)
  b.panel(0,3.83,-.21,w-.61,.66,trim,flute)
  for(const s of [-1,1]){
    for(let i=0;i<5;i++) d.box(s*(w/2-.63-i*.4),5.02,-2.58,.13,2.93,.7,cedar,wood)
    b.box(s*(w/2-.44),4,-1.55,.14,1.18,2.88,trim)
  }
}

function arcade({base:b,detail:d},{width:w,wall,trim,neon}) {
  const bay=w/3
  b.box(0,4.86,-4.24,w,3.29,8.48,wall,brick)
  b.box(0,6.53,-4.24,w+.39,.26,8.83,bone)
  for(let i=-1;i<=1;i++) {
    const x=i*bay, r=bay*.39
    b.panel(x,4.29,.013,r*2,1.58,W,glass)
    const p=(a,rad,z)=>[x+Math.cos(a)*rad,5.08+Math.sin(a)*rad*.43,z]
    for(let j=0;j<12;j++) {
      const a=j*tau/24,c=(j+1)*tau/24
      b.face([x,5.08,.013],p(a,r,.013),p(c,r,.013),null,iron)
      b.face(p(a,r,.036),p(a,r+.23,.036),p(c,r+.23,.036),p(c,r,.036),bone)
      d.face(p(a,r-.085,.044),p(a,r-.022,.044),p(c,r-.022,.044),p(c,r-.085,.044),W,neon)
    }
    for(const s of [-1,1]){
      b.box(x+s*(r+.09),4.24,.049,.21,1.7,.14,bone)
      d.box(x+s*r*.36,4.3,.07,.07,1.62,.08,trim)
    }
    b.box(x,3.83,.21,r*2+.44,.66,.45,trim,flute)
  }
}

// Trei frontoane de lemn cu muchii iluminate.
function gables({base:b,detail:d},{width:w,trim,neon}) {
  const span=w/3
  for(let i=-1;i<=1;i++){
    const x=i*span, peak=i?4.7:5.75
    for(const z of [.02,-8.56]){
      b.face([x-span/2,3.34,z],[x+span/2,3.34,z],[x,peak,z],null,cedar,flute)
    }
    for(const s of [-1,1]){
      const e=x+s*span/2
      b.face([e,3.34,1.51],[x,peak,1.51],[x,peak,-8.68],[e,3.34,-8.68],trim,flute)
      b.beam([e,3.34,1.51],[x,peak,1.51],.23,iron)
      d.beam([e,3.33,1.65],[x,peak,1.65],.055,W,neon)
      d.beam([e,3.42,.2],[x,peak,.2],.155,bone)
    }
  }
}

// Semn circular perpendicular, vizibil din mers pe ambele fețe.
function emblem({base:b,detail:d},x,neon) {
  b.box(x,3.04,.93,.1,.1,1.94,iron)
  d.box(x,2.89,1.34,.075,.36,.075,brass)
  b.at(x,2.23,1.34,tau/4,g=>{
    for(let i=0;i<18;i++){
      const p=(j,r)=>[Math.cos(tau*j/18)*r,Math.sin(tau*j/18)*r,0]
      g.face([0,0,0],p(i,.46),p(i+1,.46),null,iron)
      g.face(p(i,.46),p(i,.51),p(i+1,.51),p(i+1,.46),W,neon)
    }
    for(const s of [-1,1]){
      for(let j=0;j<3;j++) g.panel(0,-.2+j*.092,s*.012,.47-j*.066,.043,W,neon)
      for(let i=0;i<8;i++){
        const p=j=>[Math.cos(tau*j/16)*.226,.07+Math.sin(tau*j/16)*.226,s*.012]
        g.face([0,.07,s*.012],p(i),p(i+1),null,W,amber)
      }
    }
  })
}

export function buildShop(block,shop,rng) {
  const {base:b,detail:d}=block
  const {width:w,wall,trim,neon,id,style}=shop
  const inner=Math.min(8.5,w*.55)/2, side=w/2-inner
  const color=ink[neon-9]
  b.box(0,1.65,-5.58,w,3.3,5.92,wall,style===2?brick:flute)
  b.box(0,3.23,-4.1,w+.32,.39,9.01,trim,wood)
  b.box(0,3.02,-.52,w,.065,1.65,iron)
  b.panel(0,2.986,.313,w-.2,.045,W,neon)
  for(const s of [-1,1]){
    const x=s*(inner+side/2)
    b.box(x,1.53,-1.32,side,3.06,2.64,wall,style===3?wood:plaster)
    b.box(x,.195,.026,side,.39,.117,iron,tile)
    b.box(x,1.67,.048,side-.73,2.49,.136,trim)
    const shopWindow=s===1||style===2
    b.panel(x,1.67,.122,side-.92,2.29,W,shopWindow?glass:art(id+1))
    if(shopWindow){
      b.box(x,1.63,.153,.083,2.5,.102,iron)
      d.box(x,2.51,.155,side-.79,.091,.11,iron)
      for(const q of [-1,1]) d.box(x+q*.161,1.39,.242,.043,.48,.087,brass)
    }
    d.box(x,.416,.172,side-.63,.119,.32,bone)
    b.box(s*(w/2-.138),1.6,.057,.287,3.2,.26,trim,flute)
    // Finisaj lateral până în spatele standului.
    b.at(s*(w/2+.011),0,-4.41,s*tau/4,g=>{
      g.panel(0,1.66,0,6.48,2.32,W,style%2?art(id):glass)
      for(let i=-1;i<=1;i++) g.box(i*2.88,1.53,.022,.18,3,.16,trim)
    })
  }
  counter(block,shop,rng)
  if(style===0){
    b.box(0,3.84,-4.13,w-.36,.99,8.45,wall,flute)
    b.box(0,4.44,-4.13,w-.2,.19,8.51,trim)
    b.panel(0,4.45,.14,w-.21,.06,W,neon)
    awning(block,w+.11,trim)
  } else if(style===1) {
    deck(block,shop)
    b.box(0,3.21,.84,w+.72,.44,1.8,iron)
    b.panel(0,3.16,1.75,w+.7,.102,W,neon)
  } else if(style===2) {
    arcade(block,shop)
    awning(block,w*.59,trim)
  } else gables(block,shop)
  const signZ=[.31,1.83,.57,1.81][style]
  const signY=[3.96,3.77,3.72,3.58][style]
  const sw=Math.min(6.76,w*.47)
  b.box(0,signY,signZ-.111,sw+.16,sw*.211,.219,brass)
  b.panel(0,signY,signZ+.012,sw,sw*.19,W,sign(id))
  for(const s of [-1,1]) d.box(s*sw*.36,signY-.25,signZ-.21,.097,1.2,.14,iron)
  emblem(block,w/2-.58,neon)
  // Aeratoare vizibile din plonjon.
  const top=[4.55,6.71,6.69,3.49][style]
  if(style!==3) {
    b.box(-w*.26,top+.265,-5.46,2.18,.53,1.34,0x807d70,flute)
    for(const x of [-.54,.54]) d.post(-w*.26+x,top+.53,-5.46,.44,.049,iron,10)
    d.box(w*.3,top+.173,-6.49,1.63,.35,1.54,0x625e55,flute)
  }
  block.contact(0,-4.14,w*1.26,16.9)
  block.contact(0,-.17,w*1.24,2.44)
  block.pool(0,.36,w*1.14,12.7,color)
  block.pool(0,.9,7.36,5.64,0xffb665)
  block.halo(0,signY,signZ+.04,3.18,color)
  for(const s of [-1,1]) block.halo(s*1.04,2.43,-.23,1.35,0xffbf79)
}
