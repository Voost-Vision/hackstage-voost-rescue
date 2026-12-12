import * as T from '../../festival/node_modules/three/build/three.module.js'

export const studies=['site','bpmap','nbmap','zoning','catalog','retail','garden','plaza']
export const names={nbmap:'Amplasare parc',bpmap:'Amplasare BP',markers:'Simboluri comerciale',fronturi:'Corpuri comerciale',activitati:'Atracții ilustrate',garden:'Grădina Arenei',plaza:'Space Theater',zoning:'PUZ · interpretare',project:'Amplasament DTAC',mapping:'Cartografiere OSM',retail:'Magazin · studiu',catalog:'Catalog de volume'}
export const info={
  bpmap:['HARTA BEACH, PLEASE!   /   2026','Amplasare estimată · BP','Poziții citite din planul ilustrat. Abaterea mediană la patru repere suplimentare este de 3,0 m față de traseele OSM.'],
  nbmap:['HARTA NIBIRU   /   2026','Amplasare estimată · parc','Pe cele patru repere suplimentare, abaterea mediană este de 3,6 m. Cele 83 de coduri comerciale au 85 de marcaje.'],
  garden:['ELIS PAVAJE   /   E0 + E4','Grădina din fața Arenei','Două vederi dau circa 30 m între centrele rondurilor. Scara depinde de discul de 18,6 m. Origine locală sub disc.'],
  plaza:['ELIS PAVAJE   /   E6','Opt benzi concentrice','Rază exterioară estimată la 12,4 m dacă ecranul măsoară 33 m pe arc. Forma este izolată de amenajările temporare.'],
  zoning:['AGORAPOLIS   /   25 FEB 2026','201.413 m² propuși','Trei zone și șapte fronturi. Interpretare pe grila din iunie, cu două colțuri deduse. Verde închis pentru limita DTAC.'],
  site:['GRIDPOLIS   /   DTAC 2026','200.510,52 m² din contur','124 de vârfuri în Stereo 70. Bilanțul dă 200.499 m². Pavajul ocru cu 18 insule, peluzele și traseele provin din OpenStreetMap.'],
  catalog:['GRIDPOLIS   /   PP. 9–11','67 de corpuri · parter','Pătrate cu aria și înălțimea maximă din tabel. Ordinea este numerică. Pozițiile și forma clădirilor lipsesc.'],
  retail:['ARHI-TEM   /   PP. 2, 6','Hală de 1.211,60 m²','Studiu de formă. Panta de 32,5 % și cele șase anexe sunt documentate. Lățimea și montajul sunt ipoteze.']
}
export const views=[
 ['Scena principală',-140,136,182,12,'festival'],
 ['Planete',-108,42,148,5,'park'],
 ['Arena',54,149,137,12],
 ['Promenadă',104,-30,225,2],
 ['Roată',-152.516,-47.244,44,12],
 ['Padel',-20,-73,40,2],
 ['Fântână',242,178,35,3],
 ['Litoral',320,1860,5500,0]
]
const links={
  bpmap:'Beach, Please! · Hartă ilustrată 2026',
  nbmap:'NIBIRU · Hartă ilustrată 2026',
  memoriu:'GRIDPOLIS · Memoriu DTAC, iunie 2026',
  decizie:'DJM Constanța · Decizia 220 din 20 iulie',
  pavaj:'Elis Pavaje · Imagini din timpul amenajării',
  propunere:'Primăria Costinești · PUZ, 25 februarie · p. 3',
  festival:'Primăria Costinești · HCL 47 din 7 iulie',
  fantana:'bluConcept · Fântâna de la intrare',
  arena:'Kran · Montajul Arenei',
  urbanism:'Agora Polis · Documentația PUZ preliminară',
  magazin:'Arhi-Tem · Memoriul magazinului',
  decizie_magazin:'DJM Constanța · Decizia 116 din 20 aprilie',
  satellite:'Sentinel-2B · 10 iulie 2026 · Copernicus',
  pavaj_osm:'OpenStreetMap · Pavajul cu 18 insule',
  osm:'© OpenStreetMap contributors · ODbL 1.0'
}
export function attachSources(node,data){
  for(const [key,value] of Object.entries(links)){
    const a=document.createElement('a')
    a.href=key==='satellite'?data.satellite.catalog:key==='osm'?data.osm.license:data.project.sources[key]
    a.textContent=value+' ↗'
    a.target='_blank';a.rel='noopener noreferrer'
    node.append(a)
  }
}

export function paint({over,sat,alpha,canvas,w,h,dpi,camera,edition,data,selected,showPlot,showParcel,osm,px,flat,isolated}){
  const c=canvas.getContext('2d')
  c.setTransform(dpi,0,0,dpi,0,0)
  c.clearRect(0,0,w,h)
  const pos=(x,y,z=0)=>{
    const point=new T.Vector3(x,z,-y).project(camera)
    return [(1+point.x)*w/2,(1-point.y)*h/2]
  }
  function path(pts,width,color,dash=[]){
    c.beginPath()
    for(const p of pts)c.lineTo(...pos(...p))
    c.lineJoin='round';c.lineCap='round';c.setLineDash(dash)
    c.strokeStyle='rgba(255,255,255,.82)';c.lineWidth=width+1.6;c.stroke()
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
    c.setLineDash([])
  }
  function text(t,x,y,size,color,align='center'){
    if(x<-60||y<0||x>w+60||y>h)return
    c.font='600 '+size+'px Arial';c.textAlign=align;c.textBaseline='middle'
    c.lineWidth=3.5;c.strokeStyle='#ffffffde';c.strokeText(t,x,y)
    c.fillStyle=color;c.fillText(t,x,y)
  }
  if(sat?.naturalWidth){
    const [[x,y],[a,b],[d,e]]=data.satellite.local.slice(0,3).map(p=>pos(...p))
    c.save()
    c.globalAlpha=alpha
    c.imageSmoothingEnabled=false
    c.transform(a-x,b-y,d-x,e-y,x,y)
    c.drawImage(sat,0,0,1,1)
    c.restore()
    text('Sentinel-2B   ·   10.07.2026   ·   10 m/px', w<600?w/2:w/2+45, w<600?120:18,10,'#143734')
  }
  if(osm&&!isolated){
    const rel=data.osm.paving
    c.fillStyle='#ffae3640'
    c.lineWidth=1.1
    c.strokeStyle='#935909'
    c.beginPath()
    for(const id of [rel.outer,...rel.inner]){
      const [first,...rest]=data.osm.ways.find(w=>w.id===id).local
      c.moveTo(...pos(...first))
      for(const q of rest)c.lineTo(...pos(...q))
      c.closePath()
    }
    c.fill('evenodd');c.stroke()
    text('© OpenStreetMap contributors',w-15,w<600?146:12,10,'#315959','right')
  }
  if(over.length){
    c.fillStyle='#ed215455'
    c.strokeStyle='#98112d'
    c.lineWidth=.85
    for(const entry of over)for(const poly of entry.outline){
      c.beginPath()
      for(const ring of poly){
        const [start,...rest]=ring
        c.moveTo(...pos(...start))
        for(const point of rest)c.lineTo(...pos(...point))
        c.closePath()
      }
      c.fill('evenodd');c.stroke()
    }
  }
  if(showPlot&&(!isolated||over.length)){
    const color='#007766'
    path(data.project.local,2.1,color)
    if(flat&&px>1.25){
      const seen=[]
      for(let i=0;i<124;i++){
        const [u,v]=pos(...data.project.local[i])
        if(u<0||v<0||u>w||v>h) continue
        c.beginPath();c.arc(u,v,px>3?2.45:1.55,0,2*Math.PI);c.fillStyle=color;c.fill()
        if((edition==='site'||px>4)&&!seen.some(([a,b])=>Math.abs(u-a)<30&&Math.abs(v-b)<17)){
          text('P'+(i+1),u+5,v-8,10,color,'left');seen.push([u,v])
        }
      }
    }
  }
  if(showParcel&&!isolated)path(data.parcel.local,1.9,'#bb2343',[6,3])
  if(osm&&!isolated){
    for(const way of data.osm.ways)if(way.layer==='walk')path(way.local,1.5,'#6054bf')
  }
  if(edition==='zoning'&&!isolated){
    for(const z of data.zoning.parts){
      const [x,y]=pos(...z.label)
      if(px>1||z.type==='FTA')text(z.id,x,y,10,'#143734')
    }
    for(const [key,xy] of Object.entries(data.zoning.inferred)){
      const [x,y]=pos(...xy)
      c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fillStyle='#be3048';c.fill()
      text(key,x+10,y-9,11,'#be3048')
    }
  }
  if(edition==='catalog'){
    for(const g of data.studies.catalog){
      if(isolated&&selected?.id!==g.id)continue
      const [x,z,,,d,h]=g.parts[0].args
      const r=data.project.buildings[Number(g.id.split('-c')[1])-1]
      const [u,v]=pos(x,-z,h+.05)
      text(g.name.split(' ')[0],u,v,px>3?13:10,'#143734')
      if(r&&px>3.5)text(r.AC_m2.replace('.',',')+' m²',u,v+16,11,'#143734')
    }
  }
  if(['bpmap','nbmap'].includes(edition)&&!isolated){
    text('© OpenStreetMap contributors',w-15,w<600?146:12,10,'#315959','right')
  }
  if(edition==='site'&&!isolated){
    const u=data.project.local[3],v=data.project.local[64]
    if(showPlot&&!sat&&px>.65&&px<=1.25){
      text('GRIDPOLIS   /   DTAC',...pos(-98,-34),12,'#086050')
      text('P4',...pos(u[0]+7,u[1]+6),10,'#086050')
      text('P65',...pos(v[0],v[1]-8),10,'#086050')
    }
    text('© OpenStreetMap contributors',w-15,w<600?146:12,10,'#315959','right')
  }
}
