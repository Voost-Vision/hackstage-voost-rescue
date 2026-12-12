import {peTeren,dinAer} from './fotometrie.js';
import {reference,cameras,flight,alongFlight} from './perspectiva.js';
import {shots as coastShots} from './sectors/terrain/shots.js';
import {bearing} from './geo.js';
import {Vector3,CatmullRomCurve3,MathUtils} from 'three';
export const views={
  'Survol':[-341,172,-301,-15,2,7,49],
  'Scenă':[-190,17,-6,-137,14,140,48],
  'Arenă':[29,8,66,56,11,152,50],
  'Roată':[-123,8,-84,-153,12,-47,42],
  'Alee':[95,1.7,-28,78,2.47,-37.4,53],
  'Sport':[-12,23,-104,-33,1,-73,58],
  'Portal':[-60.5,2.1,-102,-50,5,-83,54],
  'Litoral':[-422,282,260,5,0,-12,48],
  'Nord':[Math.sin(bearing*Math.PI/180),740,Math.cos(bearing*Math.PI/180),0,0,0,50]
};
export const tour=[
  [676,216,-161,-37,6,-45,46],
  [315,148,-224,-51,9,-14,48],
  [6,88,-156,-106,20,60,54],
  [-88,68,-65,-150,22,121,55],
  [-126,39,12,-139,19,141,54],
  [-164,20,65,-138,15,144,61]
];
export const walk=[
  [102,1.7,-29,82,2.7,-35,58],
  [94,1.71,-29,77,2.5,-37,55],
  [86,1.69,-29,67,2.6,-36,53],
  [78,1.70,-29,55,2.7,-32,56]
];
export function pathAt(steps,t) {
  if(steps.length<2)return steps[0];
  const u=MathUtils.clamp(t,0,1),q=steps===flight?alongFlight(u):u;
  // A single spline parameter keeps the gaze and the eye in sync at keyframes.
  const part=k=>new CatmullRomCurve3(steps.map(a=>new Vector3().fromArray(a,k)),false,'centripetal').getPoint(q).toArray();
  const i=Math.min(steps.length-2,Math.floor(q*(steps.length-1)));
  const p=part(0);
  p[1]=Math.max(.5,p[1]);
  const blend=k=>MathUtils.lerp(steps[i][k]??0,steps[i+1][k]??0,q*(steps.length-1)-i);
  return [...p,...part(3),blend(6),...(steps[i].length>7||steps[i+1].length>7?[blend(7)]:[])];
}

// Selecția unei scene sezoniere deschide configurația în care ea există.
// Coordonate locale XYZ, punct vizat XYZ și unghi vertical, în grade.
export const places=[
  ['Ansamblu și scară',[
    ['ansamblu','Întregul ansamblu',[-620,516,-445,-82,0,-66,50]],
    ['festival','Beach, Please! · vedere aeriană',views.Survol,'festival'],
    ['parc','NIBIRU · vedere aeriană',[-290,166,235,-18,2,-23,54],'park'],
    ['plan','Incinta de sus · 520 × 400 m',[0,545,1,0,0,0,53]],
    ['nord','Nord geografic',views.Nord]
  ]],
  ['Scene',[
    ['main','Beach, Please! Stage',views['Scenă'],'festival'],
    ['essence','Essence Stage · iulie',[174,9,-104,221,7,-142,49],'festival'],
    ['central','Scena Centrală · vară',[189,6,-107,221,6,-142,51],'park'],
    ['arena','NIBIRU Arena',views['Arenă']],
    ['comedie','The Fool · comedie',[145,8.5,14,155,4.2,42,45]],
    ['berarie','Berăria · scena în aer liber',[-234,4.5,-152,-226,4,-117,50]]
  ]],
  ['Muzică și promenadă',[
    ['eclipse','Eclipse Music Spot',[224,3.2,-84,229,3.8,-97,51]],
    ['mitroi','Domeniile Mitroi',[-89,3.2,-139,-92,2.7,-152,47]],
    ['bus','The Bus',[-103,4.2,-20,-111,3.67,-33,45]],
    ['piateta','Piațeta Nibiru',[151,4.7,10.5,131.35,2.375,6,51]],
    ['pizzerie','Punct muzical · nr. 17',[90,2.1,-137,85,2,-129.2,51],'park'],
    ['food','Food Corner',[67,2.1,-145,78,3.535,-163.048,54]],
    ['moda','Fashion Street',[122,2,-72.6,113.5,3.535,-57.552,52]],
    ['terase','Terasele de pe arc',[180,42,5,222,2,-24,61]],
    ['promenada','La pas · 1,70 m',views.Alee]
  ]],
  ['Atracții și sport',[
    ['roata','Roata panoramică',views['Roată']],
    ['tren','Trenulețul promenadei',[212,2.15,61,201,1.04,53,35],'park'],
    ['vele','Pavilionul cu vele',[-108,3.8,-7,-92,3.9,-26,40],'park'],
    ['arcada','Arcada dinspre atracții',[-235,3.5,-224,-221,5.5,-194,42]],
    ['carusel','Leagăne și pendul',[-142,21,-88,-138,16,-147,52]],
    ['planete','Muzeul Planetelor',[-24,14,-21,-81,1.8,28,44],'park'],
    ['jocuri','Hype Play · jocuri și cupolă',[253,47,181,190,2,109,57]],
    ['pante','Rampele la apus',[188.5,1.8,117,166.65,.39,72,42.55]],
    ['piste','Piste · la nivelul ochilor',[164.44,1.75,116.75,163.77,5.84,76.75,30.64]],
    ['portaluri','Portalurile gonflabile',[179,2.4,155,179,3.8,141,52]],
    ['rodeo','Șa și incintă',[225,3.4,105,212,1.9,100,39]],
    ['tobogane','Piste și rampe colorate',[192,10,109,166,6.6,81,48]],
    ['gonflabile','Parcurs gonflabil',[221,15,155,178,3,136,42]],
    ['escalada','Turn de escaladă',[190,5.2,125,200,6.6,110,56]],
    ['umbrare','Umbrare și piața de jocuri',[202,1.7,166,181,4.35,154,61]],
    ['fantana','Fântâna sferică',[250,6,188,239,4.5,169,50]],
    ['cupola','Sub cupola de jocuri',[233,2.1,87,232,1.1,80,74]],
    ['cinema','Space Theater · ecran de 33 m',[148,6,24,121,5.1,13,44]],
    ['ateliere','Jocuri, terarii și ateliere',[-197,6,-9,-175,2.6,-33,51]],
    ['tiroliana','Tiroliana de pe peluză',[-38,26,-67,-57,8,-9,55],'festival'],
    ['apus','Apus · axul umbrarelor',cameras.find(c=>c.frame===180).shot,'park'],
    ['terasa','Pavilionul argintiu',[41,4.2,-114,27,3.8,-100,47],'park'],
    ['lamele','Galeria cu lamele',[18,2.1,-110,10,3.15,-100,45],'park'],
    ['pergola','Pergola portocalie',[34,11.3,-116,25,4,-132,44],'park'],
    ['nocturna','Nocturnă · verificare de sus',dinAer,'park'],
    ['fileu','Nocturnă · la fileu',peTeren,'park'],
    ['martor','Survol · control optic',reference,'park'],
    ['sport','Padel și baschet',views.Sport],
    ['terenuri','Terenurile de vară',[-5.3,9,-91,-26,1,-73,53],'park'],
    ['role','Pista cu role',[-205,12,4,-224,0,-18,52],'park'],
    ['fotbal','Minifotbal',[-108,17,150,-90,0,127,53],'park']
  ]],
  ['Costinești și Schitu',[
    ['statiune','Costinești din aer',[945,505,2675,103,0,1957,56]],
    ...coastShots.map(([,shot,label],i)=>[['epava','obelisc','lac','pod','carusele','forum'][i],label,shot]),
    ['schitu','Schitu · sudul stațiunii',[1061,265,3666,464,0,3265,55]],
    ['sud','Capătul sudic · două turle',[1193,55,4585,1099,9,4498,47]],
    ['coasta','De la epavă la lac',[1627,1140,1551,146,0,1303,58]]
  ]],
  ['Dincolo de incintă',[
    ['corturi','Glamping · aspect orientativ',[-204,3.8,-311.5,-177,1.47,-311.4,57],'festival'],
    ['camping','Camping',[-168,36,-388,-43,0,-279,53],'festival'],
    ['parcare','Parcarea de vest',[-488,92,155,-403,0,-84,52]],
    ['autocare','Autocare și platformă',[-333,48,-250,-405,0,-310,55]],
    ['magazin','Magazinul sezonier',[278,14,-72,260,5,-122,48]],
    ['litoral','Spre mare',views.Litoral]
  ]]
];

export const circuit=[
  places[0][1][0][2],
  [-472,198,-311,-220,2,-257,56],
  [-264,107,-387,-78,2,-192,57],
  [-110,75,-250,-112,10,-87,54],
  [41,61,-178,127,6,-6,57],
  [192,56,-93,150,8,47,61],
  [172,42,29,60,8,146,58],
  [70,23,82,52,15,155,59],
  [33,52,64,-106,12,93,61],
  [-98,39,17,-141,13,143,53]
];

// Turul pornește din sud. Pozițiile dintre cadre sunt interpolate în spațiu,
// iar privirea înaintează spre următorul reper fără a teleporta camera.
export const coast=[
  [1380,218,4675,1014,0,4260,51],
  [1170,289,4120,624,0,3670,51],
  [935,228,3570,480,0,3070,53],
  [852,165,2940,474,6,2510,53],
  [688,136,2500,221,4,2163,53],
  [368,155,2275,117,6,2017,57],
  [175,155,2060,274,1,1676,54],
  [459,180,1670,53,4,1245,52],
  [606,202,1190,130,0,705,52],
  [772,165,704,493,0,254,51],
  [816,112,313,530,2,114,52],
  [626,171,44,74,0,16,50],
  [284,113,-146,-102,11,52,55],
  [1,88,-73,-123,15,113,53],
  [-110,45,2,-140,16,144,55]
];

// Turul pornește dinspre bazin și urcă deasupra copertinelor.
export const detailsTour=[
  [251,10.7,193,240,4.7,167,48],
  [234,13.7,167,213,3.8,137,53],
  [218,16.3,146,197,4.4,116,54],
  [208,19.5,124,184,5,92,55],
  [195,23,105,159,6.6,87,52],
  [166,28,108,116,6,112,54],
  [128,34,103,63,7.2,147,55],
  [92,24,94,52,10,151,53],
  [67,12,100,54,10,154,54]
];
