import { finish } from './atlas.js'
import { grove, seating } from './garden.js'
import { tau } from './mesh.js'

const {wood,linen,amber}=finish
const W=0xffffff, iron=0x203440, ivory=0xf2dda7
const plaster=[0xd7815c,0x537a78,0xcab197,0x354865,0xe6b981]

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

function row(block,xs,z,rng) {
  for(const [i,x] of xs.entries()) grove(block,x,z,rng,i%3===0)
}

function tables(block,xs,z) {
  for(const [i,x] of xs.entries()) seating(block,x,z,i%2?0xb54b39:0x307576)
}

export function northCourt(block,rng) {
  row(block,[-77,-48,-32,-11,11,30,56,78,100,124,148],-155,rng)
  row(block,[-69,-37,-16,9,29,55,72,93,123,150],-132,rng)
  tables(block,[-72,-57,-38,-26,-4,20,58,74,89,113,139],-151)
  tables(block,[-65,-49,-32,-9,16,65,84,108,119],-135.5)
  for(const x of [-63,-13,82,135]) canopy(block,x,-143,Math.abs(x)%5)
  canopy(block,-61,-168,1)
  canopy(block,140,-119,2)
}

export function textileCourt(block,rng) {
  row(block,[8,31,55,84,119,155,188,216,240],-94,rng)
  row(block,[33,54,76,108,137,163,187],-68,rng)
  tables(block,[59,65,72,176],-72)
  for(const x of [88,97,125,151]) seating(block,x,-69,0x7d5993)
  canopy(block,17,-59,1)
  // Fâșii de pânză și fanioane peste curtea dintre vitrine.
  const {base:b}=block
  for(const x of [82,102,122,142,149]){
    const p=(j,drop)=>[x+j*.16,4.72-.81*Math.sin(j*Math.PI/12)-drop,-64.35-j*1.12]
    for(const j of [0,12]){
      const [u,h,v]=p(j,0)
      b.box(u,h/2,v,.093,h,.093,iron)
    }
    for(let i=0;i<12;i++){
      b.face(p(i,0),p(i+1,0),p(i+1,.04),p(i,.04),iron)
      b.face(p(i+.09,.03),p(i+.91,.03),p(i+.5,.57),null,
        [0x338c99,ivory,0xdf7056,0xb672ac][i%4],linen)
    }
  }
}

export function eastCourt(block,rng) {
  row(block,[195,210],-57,rng)
  row(block,[200,218,237],11,rng)
  row(block,[203,231],30,rng)
  tables(block,[202,207,229,234],20)
  tables(block,[210,217,224],29)
  canopy(block,218,20,0)
}

export function gardens(block,rng) {
  // Între aleile în diagonală rămân peluze în formă de triunghi.
  const {base:b}=block
  const p=(x,z)=>[x,.009,z]
  const lawn=(a,c,d)=>{
    const middle=a.map((v,i)=>(v+c[i]+d[i])/3)
    const inset=point=>point.map((v,i)=>.92*v+.08*middle[i])
    for(const [u,v] of [[a,c],[c,d],[d,a]]){
      b.face(u,v,inset(v),inset(u),0xadbb72)
      b.face(inset(u),inset(v),middle,null,0x819749,finish.plaster)
    }
  }
  lawn(p(57,-1),p(83,15),p(57,36))
  lawn(p(66,-2),p(108,-2),p(89,12))
  lawn(p(66,40),p(89,20),p(114,40))
  lawn(p(119,36),p(95,16),p(119,-1))
  b.post(89,0,16,3.61,.14,ivory,24)
  b.post(89,.14,16,3.24,.04,0x538957,24)
  grove(block,89,16,rng,true)
  row(block,[62,85,110,128,180],42,rng)
  row(block,[69,97,115,171],2,rng)
  row(block,[6,31],4,rng)
  row(block,[6,31],36,rng)
  for(const z of [-85,-49,18]) grove(block,33,z,rng,true)
  canopy(block,17,5,4)
  tables(block,[9,15,22,28],31)
  tables(block,[127,145,151,157,164,177],12)
  tables(block,[149,156,163,177],4)
  for(const x of [123,177]) grove(block,x,21,rng,false)
}
