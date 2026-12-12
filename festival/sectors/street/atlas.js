// Planșă comună pentru firme, meniuri, finisaje și lumină. Coordonate
// în pixeli, de sus în jos. Nu depinde de fonturi, DOM sau fișiere externe.
import * as T from 'three'

const W = 2048, H = 1536
export const finish = {
  wood: 0, plaster: 1, flute: 2, tile: 3, window: 4, linen: 5, brick: 6, mural: 7,
  perforated: 32, slats: 33, white: 8, amber: 9, ice: 10, rose: 11, lilac: 12, honey: 13,
  // După cele 65 de vitrine suplimentare și cele două titluri.
  grille: 122, screen: 123, bar: 124, aluminium: 125
}
const extra = 55
export const sign = i => i < 18 ? 14 + i : extra + i - 18
export const menu = i => 34 + i
export const art = i => [finish.mural,52,53,54][i%4]
export const ink = ['#ffda88', '#8af6ff', '#ff9778', '#dda0ff', '#fff4cd']

function rect(id) {
  if (id < 8) return [(id % 8) * 256, 672, 256, 256]
  if (id < 14) return [(id - 8) * 96, 928, 96, 96]
  if (id < 34) return [(id - 14) % 4 * 512, Math.floor((id - 14) / 4) * 96, 512, 96]
  if (id < 52) return [(id - 34) * 112, 480, 112, 192]
  if (id < extra) return [576+(id-52)*480,928,480,96]
  return [(id-extra)%8*256,1024+Math.floor((id-extra)/8)*56,256,56]
}

export const uv = Array.from({length: extra+72}, (_, i) => {
  const [x,y,w,h] = rect(i)
  const d = 3
  return [(x+d)/W, (y+h-d)/H, (x+w-d)/W, (y+d)/H]
})

// Alfabet de tuburi curbate la capete. Fiecare pereche este un punct
// pe grila 6 × 8. Spațiul ridică penița.
const letters = {
  A:'083068 1555', B:'08005061625304 045364675808', C:'6150100107185867',
  D:'08004062664808', E:'60000868 0454', F:'600008 0454',
  G:'610011072858676434', H:'0008 6068 0464', I:'3038',
  J:'6067481817', K:'0008 600568', L:'000868', M:'0800346068',
  N:'08006860', O:'105061675818070110', P:'08005061635404',
  R:'08005061635404 3468', S:'60100103145465675808',
  T:'0060 3038', U:'000718586760', V:'003860', X:'0068 6008',
  Z:'00600868', '·':'34', ' ':''
}
const accents = {'Ă':'A','Â':'A','Î':'I','Ș':'S','Ț':'T'}
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16))

function texture(bytes, w, h, repeat = false) {
  const map = new T.DataTexture(bytes,w,h)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  if (repeat) map.wrapT = map.wrapS = T.RepeatWrapping
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}

// Păstrăm numele inventate numai drept identificatori în editor.
export function caption({name,food,kind}) {
  return food || (kind ? kind.toUpperCase() : name)
}

// Canalele verde și albastru din aceeași hartă liniară descriu rugozitatea
// și caracterul metalic. Păstrăm un singur material pentru fiecare pivot.
function surfaces() {
  const w=W/4, h=H/4, map=new Uint8Array(w*h*4)
  for(let i=0;i<map.length;i+=4) {
    map[i]=map[i+3]=255
    map[i+1]=189
  }
  for(const [id,rough,metal] of [
    [finish.wood,.62,0],[finish.slats,.57,0],[finish.flute,.48,.12],
    [finish.window,.28,0],[finish.linen,.94,0],[finish.perforated,.53,.09],
    [finish.grille,.54,.32],[finish.screen,.35,0],[finish.aluminium,.37,.58]
  ]) {
    const [x,y,a,b]=rect(id).map(v=>v/4)
    for(let j=y;j<y+b;j++) for(let i=x;i<x+a;i++){
      const k=(j*w+i)*4
      map[k+1]=Math.round(rough*255)
      map[k+2]=Math.round(metal*255)
    }
  }
  const data=texture(map,w,h)
  data.colorSpace=T.NoColorSpace
  return data
}

export function storefronts(shops, rng) {
  const day = new Uint8ClampedArray(W*H*4)
  const lit = new Uint8ClampedArray(W*H*4)
  function pixel(x,y,c,light=0,tone=1) {
    const j = (y*W+x)*4
    for (let k=0;k<3;k++) {
      day[j+k] = c[k]*tone
      lit[j+k] = c[k]*light
    }
    day[j+3] = lit[j+3] = 255
  }
  function fill(id,c,light) {
    const [x,y,w,h] = rect(id)
    for (let v=0;v<h;v++) for(let u=0;u<w;u++) pixel(x+u,y+v,c,light)
  }
  // Rasterizare cu antialias pe distanța până la secțiunea tubului.
  function stroke(x0,y0,x1,y1,r,c,light) {
    const dx=x1-x0, dy=y1-y0
    const l=dx*dx+dy*dy || 1
    for(let y=Math.floor(Math.min(y0,y1)-r);y<=Math.max(y0,y1)+r;y++){
      for(let x=Math.floor(Math.min(x0,x1)-r);x<=Math.max(x0,x1)+r;x++){
        const t=Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/l))
        const a=Math.min(1,r+.5-Math.hypot(x-x0-dx*t,y-y0-dy*t))
        if (a<=0) continue
        const j=(y*W+x)*4
        for(let k=0;k<3;k++){
          day[j+k]+=(c[k]-day[j+k])*a
          lit[j+k]+=(c[k]*light-lit[j+k])*a
        }
      }
    }
  }
  function write(text,x,y,width,height,c,power) {
    const sx=Math.min(height/8,width/(text.length*9-3)), sy=height/8
    let pen=x-(text.length*9-3)*sx*.5
    for(const ch of text) {
      const path=letters[accents[ch] || ch]
      const line=(u,v,a,b) => stroke(pen+sx*u,y+sy*v,pen+sx*a,y+sy*b,
        .6*Math.min(sx,sy)+.18,c,power)
      for (const part of path.split(' ')) {
        if(part.length===2) line(+part[0],+part[1],+part[0],+part[1])
        for(let i=2;i<part.length;i+=2) line(+part[i-2],+part[i-1],+part[i],+part[i+1])
      }
      if(ch==='Ă') {line(1,-2.8,3,-2);line(3,-2,5,-2.8)}
      if(ch==='Î'||ch==='Â') {line(1,-2,3,-3.3);line(3,-3.3,5,-2)}
      if(ch==='Ț'||ch==='Ș') line(3.4,10,2.6,11.3)
      pen+=sx*9
    }
  }
  shops.forEach((shop,i)=>{
    const {food,neon}=shop
    const label=caption(shop)
    const glow = rgb(ink[neon-9])
    const panel = rgb(['#142631','#112338','#411f2a','#202039','#1d3438'][neon-9])
    const cream = rgb('#fff0cb')
    const [x,y]=rect(sign(i))
    fill(sign(i),panel,.18)
    if(i>=18) {
      write(label,x+128,y+17,226,21,glow,1)
      for(const row of [6,49]) stroke(x+12,y+row,x+244,y+row,1,glow,.54)
      return
    }
    write(label,x+256,y+28,428,39,glow,1)
    for(const u of [25,487]){
      stroke(x+u-7,y+48,x+u+7,y+48,1.8,glow,.9)
      stroke(x+u,y+41,x+u,y+55,1.8,glow,.9)
    }
    const [mx,my]=rect(menu(i))
    fill(menu(i),panel,.15)
    write(food,mx+56,my+21,92,12,glow,1)
    for(let row=0;row<5;row++){
      const v=my+56+row*25
      stroke(mx+12,v,mx+37+rng()*32,v,1.6,cream,.56)
      stroke(mx+85,v,mx+99,v,1.6,glow,.75)
      for(let u=12;u<65;u+=6) stroke(mx+u,v+7,mx+u+3,v+7,.7,cream,.3)
    }
    stroke(mx+13,my+43,mx+99,my+43,.7,glow,.7)
  })
  // Două panouri de 11 coloane în cei 506 × 90 px utili ai texturii.
  const [left,top]=rect(finish.perforated)
  const [sx,sy]=rect(finish.slats)
  for(let y=0;y<96;y++) for(let x=0;x<512;x++){
    const dx=((x-2.5)/23)%1-.5, dy=((y-2.5)/22.5)%1-.5
    const distance=Math.hypot(dx,dy)
    const lip=distance<.255 ? (dy<0?.77:1.07) : 1
    pixel(left+x,top+y,distance<.213?[49,47,48]:[237,235,226],0,lip)
    const lamella=Math.floor((y-3)/5)
    const grain=.915+.045*Math.sin(x*.039+lamella*4)+.04*Math.sin(lamella*7)
    const profile=[.46,1.08,1,.95,.8][(y+2)%5]
    pixel(sx+x,sy+y,[255,246,232],0,grain*profile)
  }
  const [gx,gy]=rect(finish.grille), [ex,ey]=rect(finish.screen)
  const [ax,ay]=rect(finish.aluminium)
  for(let y=0;y<56;y++) for(let x=0;x<256;x++){
    const wire=x%5===0 || y%5===0
    const brace=Math.abs(Math.abs((x%125)-62.5)-y*.55)<2.8
    pixel(gx+x,gy+y,brace?[129,135,140]:wire?[92,94,99]:[37,36,41])
    const led=y%3===0 || x%3===0 ? .8 : 1
    pixel(ex+x,ey+y,[47,41,46],.15,led)
    pixel(ax+x,ay+y,[247,251,253],0,.95+.045*Math.cos(x*.024))
  }
  const [bx,by]=rect(finish.bar)
  fill(finish.bar,[34,27,42],0)
  write('BAR DE VARĂ',bx+128,by+19,238,20,[255,94,168],1)
  fill(finish.white,[255,255,255],0)
  ink.forEach((c,i)=>fill(9+i,rgb(c),1))
  const white=[255,255,255]
  for(let y=0;y<256;y++) for(let x=0;x<256;x++){
    const grain=rng()*.09
    const put=(n,t,c=white,p=0)=>pixel(n*256+x,672+y,c,p,t+grain)
    const u=x/256, v=y/256, stripe=(x-2.5)*16/250*2*Math.PI
    put(0,.82+.075*Math.sin(y*.95+Math.sin(x*.027+y*.22))+((y%32)<2?-.35:0))
    put(1,.9+.024*Math.cos(x*.17)*Math.sin(y*.14))
    put(2,.84+.11*Math.cos(stripe)-.055*Math.sin(2*stripe))
    put(3,(x%32<2 || y%32<2) ? .45:.87+.07*Math.sin((x>>5)*2+(y>>5)*3))
    const across=(u+.25*v)
    const reflection=across>.38 && across<.61 || across>.65 && across<.68
    const warm= (x>14 && x<241 && y>25 && y<220 && y%92>5 && x%82>6)
    put(4,.46+(reflection ? .25:0)+.26*(1-v),warm?[185,153,124]:[85,120,139],
      warm ? .18+.66*(1-v):.08)
    put(5,.905-.062*(y%4<1)-.048*(x%4<1)+.031*Math.sin(u*19+Math.sin(v*7)))
    put(6,((x+((y>>4)%2)*32)%64<2||y%16<2) ? .58:.78+.13*Math.cos(y>>4))
    const bands = Math.floor((v+.13*Math.sin(u*6.28))*8)
    const sun = (u-.66)**2+(v-.35)**2 < .049
    const paint = sun?[255,192,87]:bands<3?[19,54,78]:
      [[246,118,90],[255,215,155],[44,136,137],[15,64,76]][bands%4]
    put(7,.92,paint,sun ? .5:.23)
  }
  const palette=[[18,51,67],[255,196,104],[232,110,80],[59,153,151],[255,231,173]]
  for(let y=0;y<96;y++) for(let x=0;x<480;x++){
    const u=x/480,v=y/96
    const fan=Math.floor(11*Math.hypot(u-.5,v-.78))%5
    const waves=Math.floor(8*(v+.08*Math.sin(u*11)+.13))%5
    const sails=u<v*.63?3:u<.55+v*.45?(v>.68?1:0):2
    for(const [j,n] of [fan,waves,sails].entries()) {
      pixel(576+j*480+x,928+y,palette[n],.27,.89+.1*rng())
    }
  }
  const surface=surfaces()
  return new T.MeshStandardMaterial({
    vertexColors:true, side:T.DoubleSide, roughness:1, metalness:1,
    roughnessMap:surface, metalnessMap:surface, emissive:0xffffff,
    polygonOffset:true, polygonOffsetUnits:-2,
    map:texture(new Uint8Array(day.buffer),W,H),
    emissiveMap:texture(new Uint8Array(lit.buffer),W,H)
  })
}

// Dală 80 × 40 cm, rost decalat, pietricele și două muchii teșite.
export function paving(rng) {
  const size=1024, map=new Uint8ClampedArray(size*size*4)
  const tones=Array.from({length:128},()=>.89+rng()*.16)
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    const a=(x+64*((y>>6)%2))%size, u=a%128, v=y%64
    const edge=(u<2||v<2) ? .53:(u===2||v===2)?1.15:(u===127||v===63) ? .77:1
    const speck=rng()<.015?-.18:0
    const t=(tones[(y>>6)*8+(a>>7)]+speck+(rng()-.5)*.11+.018*Math.sin(.11*x+.08*y))*edge
    const i=4*(y*size+x)
    map[i]=225*t
    map[i+1]=222*t
    map[i+2]=213*t
    map[i+3]=255
  }
  return new T.MeshStandardMaterial({map:texture(new Uint8Array(map.buffer),size,size,true),
    vertexColors:true, roughness:.82, polygonOffset:true, polygonOffsetUnits:-2})
}

export function falloff() {
  const data=new Uint8Array(128*128*4).fill(255)
  for(let v=0;v<128;v++) for(let u=0;u<128;u++) {
    const r=Math.hypot(u-63.5,v-63.5)/63.5
    data[(v*128+u)*4+3]=Math.round(255*Math.max(0,1-r*r)**3)
  }
  return texture(data,128,128)
}
