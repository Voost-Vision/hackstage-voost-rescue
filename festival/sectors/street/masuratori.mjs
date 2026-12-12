// Exercițiu · Reconstrucție 3D. Măsurători în pixelii fișierelor originale.
// Surse, repere vizuale și incertitudini în MASURATORI.md.
import assert from 'node:assert/strict'
import * as T from 'three'

const average=values=>values.reduce((a,b)=>a+b,0)/values.length
const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v)

function errors(points,targets) {
  assert.equal(points.length,targets.length)
  const px=points.map((p,i)=>distance(p,targets[i]))
  return {px,mean:average(px),max:Math.max(...px)}
}

// Omografie din pătratul unitate în cele patru colțuri, în sens orar,
// începând din stânga sus. Fiecare fotografie are propria perspectivă.
export function plane([[x,y],[a,b],[c,d],[e,f]]) {
  const dx=x-a+c-e, dy=y-b+d-f
  const det=(a-c)*(f-d)-(e-c)*(b-d)
  assert.ok(Math.abs(det)>1e-8,'Patrulater degenerat')
  const g=(dx*(f-d)-dy*(e-c))/det
  const h=(dy*(a-c)-dx*(b-d))/det
  return (u,v)=>{
    const w=1+g*u+h*v
    return [(x+((1+g)*a-x)*u+((1+h)*e-x)*v)/w,
      (y+((1+g)*b-y)*u+((1+h)*f-y)*v)/w]
  }
}

const wallViews=[
  {anchors:[[236.5,263.4],[1411.8,296.1],[1421.7,649.6],[228,651.1]],
    top:[[423,346],[1260,366]],edge:[565,419,1265]},
  {anchors:[[700,420.2],[1591.5,284.5],[1617,634.1],[697.2,671.6]],
    top:[[775,458],[1405,378]],edge:[660,772,1420]}
]

function screenError(wall,screen,{anchors,top,edge:[row,l,r]}) {
  const image=plane(anchors)
  // 6 panouri centrale a 11 coloane. Originea este centrul primei
  // perforații, ancorele opuse sunt la 65 și 20 de intervale.
  const project=(x,y)=>image(((x-wall.left)*110/wall.width-22.5)/65,
    ((wall.top-y)*34/wall.height-.5)/20)
  const sides=[screen.left,screen.right]
  const atTop=sides.map(x=>project(x,screen.top))
  const atRow=sides.map((x,i)=>{
    const [a,b]=atTop[i], [c,d]=project(x,screen.bottom)
    return [a+(c-a)*(row-b)/(d-b),row]
  })
  return {corners:errors(atTop,top),edges:errors(atRow,[[l,row],[r,row]])}
}

// Colțurile golului și ale celor patru meniuri. Rezultatele se referă
// numai la planul frontal, fără corecție pentru retragerea ramelor.
const storefront=plane([[465,249],[1530,205],[1530,489],[466,569]])
function menuError(menus) {
  const target=[
    [590,249],[671,248],[671,439],[590,443],
    [949,239],[1025,237],[1025,422],[949,426],
    [1055,235],[1126,234],[1126,417],[1055,420],
    [1462,221],[1526,218],[1526,389],[1462,394]
  ]
  const points=menus.sort((a,b)=>a.left-b.left).flatMap(({left,right,top,bottom})=>
    [[left,top],[right,top],[right,bottom],[left,bottom]].map(([x,y])=>storefront(x/10.35+.5,1-y/3)))
  return errors(points,target)
}

const day=[[62,174],[89,24],[722,11],[1044,156]]
const aerial=[[943,910],[960,880],[1041,870],[1110,890],[1078,925],[1012,931]]

// Camera ajustată o singură dată pe D. Originea 3D este centrul
// inelului. Cele două versiuni folosesc exact aceleași valori.
function dayPoint({x,y,z}) {
  const pitch=.006528834, roll=.007394015, yaw=.03022058
  const f=1926.92361, depth=15.6118082, u=550.83171, v=444.882241
  const across=-x*Math.cos(yaw)-z*Math.sin(yaw)
  const towards=-x*Math.sin(yaw)+z*Math.cos(yaw)
  const b=(y-3.98)*Math.cos(pitch)+towards*Math.sin(pitch)
  const d=depth+(y-3.98)*Math.sin(pitch)-towards*Math.cos(pitch)
  return [
    1000+((u-1000)*depth+f*(across*Math.cos(roll)-b*Math.sin(roll)))/d,
    666.5+((v-666.5)*depth-f*(across*Math.sin(roll)+b*Math.cos(roll)))/d
  ]
}

// P, aprox. ortografic. Din hexagon folosim direcția și comprimarea
// aparentă a axelor. Scara vine separat din înălțimea trunchiului.
function overheadError(tips) {
  const axes=aerial.map((_,i)=>[Math.cos(i*Math.PI/3),Math.sin(i*Math.PI/3)])
  const coeff=(i,j)=>aerial.reduce((s,p,k)=>s+p[i]*axes[k][j],0)/3
  const a=coeff(0,0),b=coeff(0,1),c=coeff(1,0),d=coeff(1,1)
  const p=Math.hypot(a+d,c-b), q=Math.hypot(a-d,c+b)
  const major=(p+q)/2, minor=Math.abs(p-q)/2
  const scale=80/3.98
  const k=scale/Math.sqrt(major**2-minor**2)
  const points=tips.map(({x,y,z})=>[1025+k*(a*x+b*z),949-scale*(y-3.98)+k*(c*x+d*z)])
  return errors(points,aerial)
}

// Se citesc atributele plaselor emise. Camera îndepărtată exclude
// detaliile opționale de la marginea golurilor în ambele versiuni.
function vertices(geometry,tile) {
  const {position,uv}=geometry.attributes
  const n=geometry.index.getX(geometry.drawRange.count-1)+1
  const data=[]
  const eps=1e-6
  for(let i=0;i<n;i++) {
    const u=uv.getX(i),v=uv.getY(i)
    if(tile && (u<tile[0]-eps || u>tile[2]+eps || v<tile[3]-eps || v>tile[1]+eps)) continue
    data.push({x:position.getX(i),y:position.getY(i),z:position.getZ(i),u,v})
  }
  return data
}

function bounds(points) {
  assert.ok(points.length)
  const xs=points.map(p=>p.x), ys=points.map(p=>p.y)
  const left=Math.min(...xs),right=Math.max(...xs),bottom=Math.min(...ys),top=Math.max(...ys)
  return {left,right,top,bottom,width:right-left,height:top-bottom}
}

function panels(geometry,tile) {
  const vs=vertices(geometry,tile), result=[]
  assert.equal(vs.length%4,0)
  for(let i=0;i<vs.length;i+=4) {
    const quad=vs.slice(i,i+4)
    result.push({...bounds(quad),start:quad[0],end:quad[2]})
  }
  return result
}

// Numărăm intervalele întunecate din atlas pe cele două axe. Un rând
// traversează toate panourile, o coloană traversează toate benzile.
function repetition(pieces,{data,width,height}) {
  function count({start,end},vertical) {
    const x0=Math.round(start.u*width),x1=Math.round(end.u*width)
    const y0=Math.round(end.v*height),y1=Math.round(start.v*height)
    const lines=new Uint8Array(vertical?y1-y0:x1-x0)
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
      if(data[4*(y*width+x)]<105) lines[vertical?y-y0:x-x0]=1
    }
    return lines.reduce((s,x,i)=>s+(x && !lines[i-1]?1:0),0)
  }
  const along=pieces.filter(p=>p.bottom<2 && p.top>=2)
  const down=pieces.filter(p=>p.left<.3 && p.right>=.3)
  return {
    columns:along.reduce((s,p)=>s+count(p,false),0),
    rows:down.reduce((s,p)=>s+count(p,true),0)
  }
}

// Pasul în metri între văile consecutive ale profilului mediu de culoare.
// La eșantionare se păstrează doar fața cea mai avansată a placării.
function period(stand,tile,vertical) {
  const {data,width,height}=stand.material.map.image
  const y=vertical ? .52 : 3.9
  const [panel]=panels(stand.geometry,tile).filter(p=>
    p.start.z===p.end.z && p.left< -2 && p.right> -2 && p.bottom<y && p.top>y)
    .sort((a,b)=>b.start.z-a.start.z)
  const [x0,y1,x1,y0]=tile.map((v,i)=>Math.round(v*(i%2?height:width)))
  const signal=new Float64Array(vertical?y1-y0:x1-x0)
  for(let j=y0;j<y1;j++) for(let i=x0;i<x1;i++) {
    signal[vertical?j-y0:i-x0]+=data[4*(j*width+i)]
  }
  const cut=(Math.min(...signal)+Math.max(...signal))/2
  const starts=[]
  signal.forEach((v,i)=>{if(v<cut && (i===0||signal[i-1]>=cut)) starts.push(i)})
  assert.ok(starts.length>1)
  return (starts.at(-1)-starts[0])/(starts.length-1)/signal.length*(vertical?panel.height:panel.width)
}

// Centrele zonelor R, raportate la golul de 10,35 × 3 m.
function periods(stand,{finish,uv}) {
  const ribs=period(stand,uv[finish.flute],false)
  const slats=period(stand,uv[finish.slats??finish.wood],true)
  const panels=[[.0592,-.5253,7.76],[.2231,-.511,7.47],[.3847,-.4969,6.98]]
  const wood=[[.0139,.8034,5.33],[.2643,.8095,5.15],[.4604,.8154,4.90],
    [.5741,.8196,4.91],[.7957,.8284,4.79]]
  const project=(spots,dx,dy,i)=>{
    const px=spots.map(([u,v])=>storefront(u+dx,v+dy)[i]-storefront(u,v)[i])
    return {px,meanError:average(px.map((x,j)=>Math.abs(x-spots[j][2])))}
  }
  return {ribs,slats,trim:project(panels,ribs/10.35,0,0),counter:project(wood,0,slats/3,1)}
}

function shadeMeasures(geometry,{finish,uv}) {
  const rings=id=>vertices(geometry,uv[id]).map(({x,y,z})=>
    ({x:x-82,y,z:z+19.54,r:Math.hypot(x-82,z+19.54)}))
  // Media colțurilor secțiunilor terminale ale celor șase profile.
  const ends=rings(finish.aluminium??finish.white).filter(p=>p.y>6 && p.r<4.2 && p.r>3)
  const tips=aerial.map((_,i)=>{
    const group=ends.filter(({x,z})=>(6+Math.round(Math.atan2(z,x)*3/Math.PI))%6===i)
    assert.equal(group.length,8)
    const mean=key=>average(group.map(p=>p[key]))
    return {x:mean('x'),y:mean('y'),z:mean('z')}
  })
  const radius=average(tips.map(({x,z})=>Math.hypot(x,z))),height=average(tips.map(p=>p.y))
  const collar=Math.min(...rings(finish.white).filter(p=>Math.abs(p.y-3.98)<1e-5 && p.r>.8).map(p=>p.r))
  const hem=rings(finish.linen).find(p=>Math.abs(p.x)<.001 && p.z>2.4 && p.z<3.2 && p.y>5.5)
  const [hemX,hemY]=dayPoint(hem)
  const videoRatio=(287-86)/(218-173)
  return {radius,height,collar,day:errors(tips.slice(0,4).map(dayPoint),day),aerial:overheadError(tips),
    hemX,hemY,hemError:Math.abs(hemY-88),
    videoRatio,ratio:radius/collar,videoDelta:Math.abs(radius/collar-videoRatio)}
}

export async function measure() {
  const {create}=await import('./index.js')
  const {finish,uv,menu}=await import('./atlas.js')
  const root=new T.Group(), camera=new T.PerspectiveCamera()
  let seed=123
  const update=create({root,edit:()=>{},rng:()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296})
  root.updateMatrixWorld(true)
  camera.position.set(95,250,-28)
  update(0,{night:0,crowd:0,edition:'park',camera,quality:'high'})
  const solids=name=>root.getObjectByName(name).getObjectByName('Volume și finisaje')
  const {geometry,material}=solids('Amfiteatrul The Fool')
  const grid=panels(geometry,uv[finish.perforated])
  const wall=bounds(grid.flatMap(p=>[p.start,p.end]))
  const screen=bounds(vertices(geometry).filter(p=>Math.abs(p.z+4.51)<1e-5))
  const stand=solids('Stand · JAR ȘI SARE')
  const menus=panels(stand.geometry,uv[menu(2)])
  return {
    wall,screen,holes:repetition(grid,material.map.image),
    theater:wallViews.map(view=>screenError(wall,screen,view)),
    restaurant:menuError(menus),periods:periods(stand,{finish,uv}),
    shade:shadeMeasures(solids('Terasele de est').geometry,{finish,uv})
  }
}

if(import.meta.main) {
  const old=process.argv.includes('--base')
  if(old) {
    // În procesul de referință, doar sursele sectorului provin din
    // commitul fixat. Aceeași instalare Three.js și aceeași probă.
    const {registerHooks}=await import('node:module')
    const {execFileSync}=await import('node:child_process')
    const cwd=new URL('.',import.meta.url)
    const revision='76b379246089aff20414ec0548b1bca43dd947ef'
    registerHooks({load(url,context,next) {
      const file=url.slice(cwd.href.length)
      if(!url.startsWith(cwd.href) || !/^[a-z]+\.js$/.test(file)) return next(url,context)
      const source=execFileSync('git',['show',revision+':festival/sectors/street/'+file],{cwd})
      return {format:'module',source,shortCircuit:true}
    }})
  }
  const {screen,holes,theater,restaurant,periods,shade}=await measure()
  const number=x=>x.toFixed(4).replace('.',',')
  const list=a=>a.map(number).join('  ')
  const line=(name,{mean,max,px})=>console.log(name,'· media',number(mean),
    '· maxim',number(max),'· abateri în px',list(px))
  console.log('Exercițiu · Reconstrucție 3D ·',old?'76b3792':'versiunea locală')
  console.log('Ecran în metri',list([screen.width,screen.height]),'· grila',holes.columns,'×',holes.rows)
  theater.forEach(({corners,edges},i)=>{
    line('F'+(3+i)+' · colțuri',corners)
    line('F'+(3+i)+' · muchii',edges)
  })
  line('R · meniuri',restaurant)
  for(const [name,step,projection] of [
    ['nervuri',periods.ribs,periods.trim],['lamele',periods.slats,periods.counter]
  ]) console.log('R ·',name,'· pas în m',number(step),'· în px',list(projection.px),
    '· eroare medie în px',number(projection.meanError))
  console.log('Umbrare · rază, înălțime și rază la inel în m',list([shade.radius,shade.height,shade.collar]))
  line('D · vârfuri',shade.day)
  line('P · vârfuri',shade.aerial)
  console.log('D · tiv în px',list([shade.hemX,shade.hemY]),'· abatere verticală',number(shade.hemError))
  console.log('V · raport observat, model, abatere',list([shade.videoRatio,shade.ratio,shade.videoDelta]))
}
