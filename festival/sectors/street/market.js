import { finish } from './atlas.js'
import { shops } from './shops.js'

// Numerele sunt pentru verificarea acoperirii legendei, fără identificarea
// comercianților. Repartizarea celor 18 vitrine din film este convențională.
export const food='Mâncare', cafe='Cafenea sau bar', fashion='Modă'
const existing=[49,55,18,19,20,51,21,41,42,43,48,52,44,45,46,47,40,53]
export const front=shops.map((shop,i)=>({
  ...shop, number:existing[i], kind:existing[i]>48?cafe:food
}))

export const north='Curțile de nord', lane='Aleea modei'
export const crescent='Terasele de pe arc', south='Piața mirodeniilor'
const names={
  [food]:[
    'FULG DE TEI','GOGOAȘA MOV','FAGURI AURII','ROȘII PE VATRĂ','MASA VERII',
    'CHIFLA ROȘIE','GRÂU CU MAC','CROCANT DE MAI','CARTOFI CU UNT','JAR MIC',
    'COLȚUNAȘI','FARFURIA VERDE','TĂIȚEI DE GRÂU','ROATA CU BUSUIOC',
    'CUPTOR DE LUT','LIPII ȘI MENTĂ','VATRA DE VIS',
    // 18–21 se află deja pe promenadă.
    null,null,null,null,'COȘULEȚ','PASTE CU DOR','BUNĂ SEARA','LIPIA CALDĂ','JAR DE FAG',
    'PIPER ROZ','PÂINICI','VAFE ȘI UNT','PIERSICĂ','SPIRALA DULCE','MIERE ȘI NUCĂ',
    'GRANATĂ','CARAMEL SĂRAT','MERE COAPTE','BUMBAC ROZ','CHIFLĂ CU JAR','ZAHĂR ARS','BÂLCI DE VARĂ'
  ],
  [cafe]:{50:'BOABE DE NOR',54:'CEAI ȘI CĂRȚI',56:'AMURG DE MĂTASE'},
  [fashion]:[
    'PÂNZĂ VIE','FIR RĂSUCIT','CATIFEA','POȘETE DE LUNĂ','PAPUCI CU ARIPI',
    'IN CU SOARE','ZI DE IN','MIROS DE MAI','SCHIȚA','FIR DE SARE',
    'ACUL MOV','CROIALA','URZEALĂ','PÂNZĂ DE VÂNT','FUNDE ȘI ACE','TIV DE VARĂ',
    'CĂMAȘA VERDE','PLIURI','ȘNUR AURIU','UMBRĂ DE IN','FIR DE ARGINT','DALIA DE FIR',
    'ATELIER DE NORI','SUD DE VARĂ','OCHELARI DE APĂ','CUTE','MĂTASE MATĂ'
  ]
}
const {rose,ice,lilac,honey,amber}=finish
const palettes={
  [food]:[
    [0x963c32,0xfa9955,amber],[0xf5c686,0x275557,ice],[0xe77354,0x722f41,rose],
    [0x215460,0x57b8ae,honey],[0xe4ab66,0xa84137,honey]
  ],
  [fashion]:[
    [0xd6bddf,0x724b8a,lilac],[0x244662,0x63c7c9,ice],[0xf6d8b8,0xd66f83,rose],
    [0x45858d,0xc0ebe1,ice],[0x30345a,0xb889c3,lilac]
  ],
  [cafe]:[[0x76504a,0xcf9259,honey],[0x124b50,0xe29b52,amber]]
}

export const market=[]
// (x,z) e mijlocul fațadei. Unghiul în grade rotește fața dinspre +Z.
function place(zone,kind,number,x,z,degrees,width,depth) {
  const tones=palettes[kind]
  const [wall,trim,neon]=tones[(number*3+Math.floor(number/4))%tones.length]
  market.push({
    zone,kind,number,x,z,width,depth,wall,trim,neon,angle:degrees*Math.PI/180,
    name:kind===cafe?names[kind][number]:names[kind][number-1],
    id:front.length+market.length
  })
}

// Pe latura lungă, capetele șirurilor lasă deschise trecerile dintre curți.
for(const [i,x] of [-72,-53,-34].entries()) place(north,food,i+1,x,-129.2,180,13,8.4)
for(const [i,x] of [-33,-17,-1,15,60,78,96,114,132,148].entries())
  place(north,food,i+4,x,-165+(i%3)*.8,0,14+i%3*.45,11)
for(const [i,x] of [-6,14,66,85].entries()) place(north,food,i+14,x,i===1?-128.02:-129.2,180,15,i===1?7.41:8.4)
place(north,cafe,54,106,-128.4,180,16,8.5)
place(north,fashion,1,25,-128.02,180,6,7)
place(north,fashion,2,122,-129,180,10,7)

// Două fronturi în jurul curții textile. Capetele urmează cotul aleii.
for(let i=0;i<14;i++) place(lane,fashion,6+i,58+i*7.72,i<6?-61.85:-57.2,180,7.26,6.6)
for(let i=0;i<8;i++) place(lane,fashion,27-i,77+i*6.67,-79.2+.08*(i-3)**2,0,6.21,7.45)
place(lane,cafe,56,63,-79,0,14,10)
place(lane,fashion,3,135.2,-74.7,-23,10.6,6.9)
for(const [i,[x,z,a]] of [[185,-78,-8],[200,-74,-19],[213,-69,-28],[225,-62,-36],[236,-54,-46]].entries())
  place(crescent,food,22+i,x,z,a,10.8,9)
place(crescent,food,27,246,-29,-90,12,5)
place(crescent,food,28,246,-13,-90,12,5)
place(crescent,cafe,50,207,4,0,14,8)
place(crescent,fashion,4,225,4,0,12,8)
place(crescent,fashion,5,243,1,-90,10,7)
for(let i=0;i<4;i++) place(crescent,food,29+i,243,12+9.3*i,-90,8.7,7)
for(let i=0;i<4;i++) place(crescent,food,33+i,230-i*9.65,37.5,180,9.1,8)
for(let i=0;i<3;i++) place(south,food,37+i,194,8+i*11.6,90,10.8,8)

// Citiri de culoare orientative în jurul cotului din survol, fără grafică de marcă.
for(const shop of market){
  if(shop.zone!==lane)continue
  if(shop.z< -65){
    const tones=shop.x<92?[0x28272d,0x473d35]:shop.x<127?[0xc8be2f,0xf0f0d8]:[0x39343a,0xcdab85]
    shop.wall=tones[0]
    shop.trim=tones[1]
  }else if(shop.x<119){
    shop.wall=0x5ca7a9
    shop.trim=shop.number%4===2?0xa9d1c6:0xededdb
  }else if(shop.x>124&&shop.x<155){
    shop.wall=shop.number%2?0xb33e63:0x61b2b5
    shop.trim=0x312c34
  }
}
