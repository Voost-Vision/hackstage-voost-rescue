import { frontCabins } from './etaje.js'
import { art, finish, ink, menu, sign } from './atlas.js'
import { tau } from './mesh.js'

const {wood,plaster,flute,tile,window:glass,brick,amber,ice,rose,lilac,honey}=finish
const W=0xffffff, iron=0x20333c, cedar=0xb06d44, brass=0xcb8954, bone=0xffedc9

// Pivot în mijlocul pragului, fațada nordică privind spre sud.
export const shops = [
  [17,-73,16,2,0xe4b77b,0x275754,amber,'NISIP FIN','CAFEA'],
  [14,-40,20,1,0x386577,0xf49365,ice,'VAL DE SEARĂ','LIMONADĂ'],
  [62,-39,15,3,0xd04b23,0xec6a27,honey,'JAR ȘI SARE','GRĂTAR'],
  [83,-38.8,18,0,0xf09b15,0xfab121,rose,'CAISĂ','ÎNGHEȚATĂ'],
  [105,-40,12,2,0xb9162b,0xd62935,ice,'MAREA MICĂ','PEȘTE'],
  [125,-39,16,1,0x243650,0x69979c,lilac,'ORA ALBASTRĂ','CEAI RECE'],
  [152,-38.6,16,0,0xffb797,0x2d726b,honey,'FRUNZĂ','SALATE'],
  [175,-39,19,3,0xba381f,0xec6e2d,amber,'COAJĂ','PÂINE'],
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

const opening=({width,style})=>style===1?Math.min(8.5,width*.55):width*.69

// Pereche de goluri sub terasa deschisă. Patru meniuri, mai apropiate
// la montantul comun, și o tejghea continuă cu profilul superior închis.
function doubleCounter(b,size,id) {
  b.box(0,.485,-.3,size,.87,.85,0x904c2e,finish.slats)
  b.box(0,.025,-.26,size+.06,.05,.9,iron)
  b.box(0,1.005,-.23,size+.32,.17,1.12,iron)
  for(const fraction of [.14,.46,.56,.96]) {
    const x=(fraction-.5)*size
    b.box(x,2.01,.094,size*.073,1.84,.119,iron)
    b.panel(x,2.01,.16,size*.069,1.81,W,menu(id))
  }
  b.box(.01*size,1.5,.233,.18,3,.238,0x596168)
}

function counter({base:b,detail:d}, shop, rng) {
  const {trim,neon,id,style}=shop
  const size=opening(shop)
  const half=size/2
  // Nișă deschisă, perete cu rafturi, tejghea cu plintă retrasă.
  b.box(0,1.58,-2.62,size,3.16,.22,iron,tile)
  b.box(0,1.53,-2.19,size-.3,1,.48,cedar,wood)
  if(style===3) doubleCounter(b,size,id)
  else {
    b.box(0,.52,-.3,size,.98,.85,style===1?trim:cedar,style===1?flute:wood)
    b.box(0,.095,-.26,size+.06,.19,.9,iron)
    b.box(0,1.04,-.23,size+.32,.1,1.12,iron)
    b.panel(0,.91,.135,size,.039,W,neon)
  }
  b.panel(0,2.01,-2.49,size-.25,1.77,W,glass)
  for(const s of [-1,1]) {
    const x=s*half
    b.box(x,1.54,-1.15,.22,3.08,2.45,trim,flute)
    b.box(x,1.5,.068,.25,3,.18,cedar,wood)
    b.panel(x,1.65,.17,.047,2.3,W,honey)
    if(style!==3) {
      b.box(s*(half-.64),2.14,-.96,1.15,1.59,.08,iron)
      b.panel(s*(half-.64),2.14,-.908,1.06,1.5,W,menu(id))
    }
    if(size>=10 && style!==3){
      // Meniuri verticale la montant, câte o deschidere de fiecare parte.
      const u=s*size*.218
      b.box(u,2.04,-.23,.81,1.91,.15,iron)
      b.panel(u,2.04,-.145,.74,1.79,W,menu(id))
      d.box(s*half,2.04,.22,.79,1.91,.1,iron)
      d.panel(s*half,2.04,.279,.72,1.79,W,menu(id))
    }
    // Corpuri suspendate, cu abajur și cablu.
    const lamp=s*(style===3 ? size*.242 : 1.04)
    d.post(lamp,2.5,-.4,.014,.61,iron,4)
    d.trunk(lamp,2.44,-.4,.26,lamp,2.69,-.4,.085,brass,10)
    d.box(lamp,2.42,-.4,.31,.06,.31,W,honey)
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
  const till=style===3 ? size*.224 : .33
  d.box(till,1.22,.024,.095,.34,.11,iron)
  d.box(till,1.42,.016,.42,.29,.082,iron)
  d.panel(till,1.42,.062,.36,.25,W,glass)
}

// Câmp plin cu 5 × 16 nervuri, apoi rama și lamelele unei a doua travei.
function fascia(b,half,trim) {
  b.box(-half/2,3.98,.49,half,1.92,.17,trim)
  for(let i=0;i<5;i++){
    b.panel((i-4.5)*half/5,3.98,.58,half/5,1.92,trim,flute)
  }
  b.box(half/2,3.39,.53,half,.12,.49,trim)
  b.box(half/2,4.87,.53,half,.14,.49,trim)
  for(let i=0;i<=8;i++) {
    const x=i*half/8
    b.beam([x,3.41,.7],[x-.22,4.82,.57],.088,trim)
  }
}

// Consolă plană, cu profil metalic subțire și lumină sub muchie.
function awning({base:b,detail:d},w,trim) {
  b.box(0,2.88,.97,w,.13,1.81,trim,flute)
  b.panel(0,2.88,1.884,w-.12,.048,W,honey)
  for(const s of [-1,1]) d.beam([s*w*.49,2.26,0],[s*w*.49,2.82,1.78],.07,iron)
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

// Etaj deschis. Cadrele dreptunghiulare se continuă cu o pergolă
// orizontală. Pe terasa retrasă rămâne liberă vederea printre traverse.
function roofTerrace({base:b,detail:d},{width:w,wall,trim,neon,style}) {
  const high=style===2, span=w-.36
  const height=high?6.48:5.82
  const frame=high?iron:trim
  b.box(0,3.8,-7.95,span,.76,.19,wall,flute)
  b.box(0,3.76,-.07,span,.73,.18,wall,flute)
  for(const z of [-8,.03]){
    b.box(0,height,z,span,.24,.21,frame)
    b.box(0,4.44,z,span,.075,.09,iron)
    for(const s of [-1,0,1]) b.box(s*(span/2-.1),(height+3.4)/2,z,.2,height-3.4,.2,frame)
  }
  for(const s of [-1,1]){
    const x=s*(span/2-.1)
    b.box(x,height,-4,.2,.24,8,frame)
    b.box(x,3.89,-4,.15,.96,7.8,wall,flute)
    if(high) b.box(s*span*.365,4.81,-6.49,span*.25,2.81,2.84,trim,flute)
  }
  for(let i=1;i<16;i++){
    const x=span*(i/16-.5)
    b.beam([x,height,-7.93],[x,height,-.04],.118,high?brass:iron)
    d.box(x,4.26,.03,.046,.33,.06,iron)
  }
  b.panel(0,height,.15,span,.055,W,neon)
  for(const x of [-.32,-.17,.17,.32]){
    b.post(x*span,3.42,-2.16,.058,.72,iron,4)
    b.post(x*span,4.14,-2.16,.49,.06,bone,8)
    for(const s of [-1,1]){
      d.box(x*span,3.67,-2.16+s*.81,.38,.48,.42,iron)
      d.box(x*span,4.02,-2.16+s*1.01,.38,.28,.05,trim)
    }
  }
}

export function buildShop(block,shop,rng) {
  const {base:b,detail:d}=block
  const {width:w,wall,trim,neon,id,style}=shop
  const inner=opening(shop)/2, side=w/2-inner
  const color=ink[neon-9]
  b.box(0,1.65,-5.58,w,3.3,5.92,wall,style===2?brick:flute)
  b.box(0,3.23,-4.1,w+.32,.39,9.01,trim,wood)
  b.box(0,3.02,-.52,w,.065,1.65,iron)
  b.panel(0,2.986,.313,w-.2,.045,W,neon)
  for(const s of [-1,1]){
    const x=s*(inner+side/2)
    b.box(x,1.53,-1.32,side,3.06,2.64,wall,style===1?plaster:flute)
    b.box(x,.195,.026,side,.39,.117,iron,tile)
    b.box(x,1.67,.048,side-.73,2.49,.136,trim)
    const shopWindow=s===1||style===2
    b.panel(x,1.67,.122,side-.92,2.29,W,shopWindow?glass:art(id+1))
    if(style===3 && s===-1){
      // Scară retrasă în golul de lângă tejghea, sub planșeul terasei.
      b.panel(x,1.67,.132,side-.92,2.29,iron)
      for(let j=0;j<10;j++){
        const u=x+(j/9-.5)*(side-.98)
        d.box(u,.56+j*.228,.31,(side-.98)/9,.056,.34,0x909a9d)
      }
      d.beam([x-side*.5+.49,.94,.46],[x+side*.5-.49,3,.46],.055,iron)
    } else if(shopWindow){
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
  const upper=id===2||id===3||id===4
  if(upper){
    frontCabins(block,shop)
    if(style===3) fascia(b,inner,trim)
    else awning(block,w-.2,iron)
  } else if(style===0){
    b.box(0,3.84,-4.13,w-.36,.99,8.45,wall,flute)
    b.box(0,4.44,-4.13,w-.2,.19,8.51,trim)
    b.panel(0,4.45,.14,w-.21,.06,W,neon)
    awning(block,w+.11,trim)
  } else if(style===1) {
    deck(block,shop)
    b.box(0,3.21,.84,w+.72,.44,1.8,iron)
    b.panel(0,3.16,1.75,w+.7,.102,W,neon)
  } else {
    roofTerrace(block,shop)
    if(style===3) fascia(b,inner,trim)
    else awning(block,w-.2,iron)
  }
  const signX=style===3 ? -inner/2 : 0
  const signZ=[.31,1.83,.57,.61][style]
  const signY=[3.96,3.77,3.72,4][style]
  const sw=style===3 ? .78*inner : Math.min(6.76,w*.47)
  b.box(signX,signY,signZ-.111,sw+.16,sw*.211,.219,brass)
  b.panel(signX,signY,signZ+.012,sw,sw*.19,W,sign(id))
  for(const s of [-1,1]) {
    const x=signX+s*sw*.36
    d.box(x,signY-.25,signZ-.21,.097,1.2,.14,iron)
    if(style>=2) b.box(x,signY,.5*signZ,.12,.13,signZ,iron)
  }
  // Aeratoare vizibile din plonjon.
  const top=style===0?4.55:6.71
  if(style<2&&!upper) {
    b.box(-w*.26,top+.265,-5.46,2.18,.53,1.34,0x807d70,flute)
    for(const x of [-.54,.54]) d.post(-w*.26+x,top+.53,-5.46,.44,.049,iron,10)
    d.box(w*.3,top+.173,-6.49,1.63,.35,1.54,0x625e55,flute)
  }
  block.contact(0,-4.14,w*1.26,16.9)
  block.contact(0,-.17,w*1.24,2.44)
  block.pool(0,.36,w*1.14,12.7,color)
  block.pool(0,.9,7.36,5.64,0xffb665)
  block.halo(signX,signY,signZ+.04,3.18,color)
  for(const s of [-1,1]) block.halo(s*(style===3 ? inner*.484 : 1.04),2.43,-.23,1.35,0xffbf79)
}
