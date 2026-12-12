import {Vector3,Vector2,Raycaster,Plane,Group} from 'three';
import {createTent} from './corturi/index.js';
import {icon} from './panou.js';

export const stations=[
  {id:'M1',kind:'medical',x:-34,z:57},
  {id:'S1',kind:'security',x:-235,z:34},
  {id:'M2',kind:'medical',x:90,z:54},
  {id:'S2',kind:'security',x:124,z:-88}
];
export const title=s=>(s.kind==='medical'?'Medical':'Securitate')+' · '+s.id;
const $=id=>document.getElementById(id);
export function createMap({scene,camera,canvas,sim,selectStation,selectCase,place}){
  const root=new Group();
  root.name='Exercițiu · Corturi fictive';
  root.visible=false;
  scene.add(root);
  const surface=$('sosNetwork'),g=surface.getContext('2d');
  const v=new Vector3(),ray=new Raycaster(),plane=new Plane(new Vector3(0,1,0),0);
  const dots=new Map(),tents=new Map();
  function pin(id,kind,label,click){
    const b=document.createElement('button');
    b.className='sosPin '+kind;
    b.innerHTML=icon(kind==='incident'?'sos':kind)+'<b>'+label+'</b><small></small>';
    b.onclick=click;
    b.hidden=true;
    $('sosMarkers').append(b);
    dots.set(id,b);
    return b;
  }
  for(const s of sim.stations){
    const b=pin(s.id,s.kind,s.id,()=>selectStation(s.id));
    b.setAttribute('aria-label',title(s)+' · alege cortul');
    const tent=createTent(s.kind);
    root.add(tent.root);
    tents.set(s.id,tent);
  }
  let w=0,h=0,showTents=true,showPins=true,down=null;
  function refresh(){
    showTents=$('sosShow').getAttribute('aria-pressed')==='true';
    showPins=$('sosPins').checked;
    for(const s of sim.stations){
      const {root}=tents.get(s.id),b=dots.get(s.id);
      root.visible=showTents&&$(s.kind==='medical'?'sosMedical':'sosSecurity').checked;
      root.position.set(s.x,.085,s.z);
      b.classList.toggle('off',!s.active);
      b.title=title(s)+(s.active?' · activ':' · oprit');
      b.querySelector('small').textContent=s.active?'':'oprit';
    }
    for(const [id,b] of dots){
      if(!tents.has(id)&&!sim.cases.some(c=>c.id===id)){b.remove();dots.delete(id)}
    }
    for(const c of sim.cases){
      const b=dots.get(c.id)??pin(c.id,'incident','SOS '+c.id,()=>selectCase(c));
      const ids=c.teams.map(t=>t.id).join(' · ');
      b.querySelector('small').textContent=ids;
      b.title=ids?'Echipaje alocate în exercițiu · '+ids:'Incident simulat · '+c.id;
    }
  }
  // Orbita și zoomul rămân disponibile. O tragere sau două degete nu trimit SOS.
  canvas.addEventListener('pointerdown',e=>{
    down=e.isPrimary&&e.button===0&&document.body.classList.contains('picking')?
      {x:e.clientX,y:e.clientY,id:e.pointerId}:null;
  });
  canvas.addEventListener('pointermove',e=>{
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down=null;
  });
  canvas.addEventListener('pointercancel',()=>down=null);
  canvas.addEventListener('pointerup',e=>{
    if(!root.visible||!down||down.id!==e.pointerId||!document.body.classList.contains('picking'))return;
    down=null;
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height),camera);
    const p=ray.ray.intersectPlane(plane,v);
    place(p?{x:p.x,z:p.z}:null);
  });
  function project(p,y){
    v.set(p.x,y,p.z).project(camera);
    if(v.z< -1||v.z>1||!Number.isFinite(v.x+v.y))return null;
    return {x:(1+v.x)*w/2,y:(1-v.y)*h/2};
  }
  function line(a,b,color,width,dash=[]){
    if(!a||!b)return;
    g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);
    g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dash);g.stroke();
  }
  function circle(p,r,color,outline=false){
    if(!p)return;
    g.beginPath();g.arc(p.x,p.y,r,0,Math.PI*2);
    if(outline){g.strokeStyle=color;g.lineWidth=2;g.setLineDash([]);g.stroke()}
    else {g.fillStyle=color;g.fill()}
  }
  function chain(c){
    const points=c.route.path.map((p,i)=>project(p,i===c.route.path.length-1?4:1.75));
    const n=points.length-1,forward=c.forward/c.delay;
    for(let i=0;i<n;i++){
      const a=points[i],b=points[i+1];
      line(a,b,'#08111cc4',5);
      line(a,b,forward>=i+1?'#6affe3':'#fcdd9a',2.5,forward<i+1?[5,4]:[]);
    }
    for(let i=1;i<n;i++){
      circle(points[i],5,'#132333');
      circle(points[i],3,forward>=i?'#62f9d4':'#ffce87');
    }
    function packet(t,color){
      if(t<0||t>=n)return;
      const i=Math.floor(t),a=points[i],b=points[i+1];
      if(!a||!b)return;
      const p={x:a.x+(b.x-a.x)*(t-i),y:a.y+(b.y-a.y)*(t-i)};
      circle(p,11,color+'66');circle(p,6,'#101523');circle(p,4,color);
    }
    if(c.received===null)packet(forward,'#ffb152');
    if(c.received!==null&&c.receipt===null)packet(n-c.back/c.delay,'#65ffc4');
    if(c.taken!==null&&c.confirmed===null)packet(n-c.answer/c.delay,'#abe3ff');
    for(const t of c.teams){
      const s=sim.station(t.id),p=project(s,4);
      if(!tents.get(s.id).root.visible)continue;
      // Doar o asociere vizuală. Fără traseu de intervenție.
      circle(p,19,'#ffffffaa',true);circle(p,16,s.kind==='medical'?'#23eece':'#83b1ff',true);
    }
  }
  function draw(selected,station,night){
    if(!root.visible)return;
    w=canvas.clientWidth;h=canvas.clientHeight;
    const scale=Math.min(1.5,devicePixelRatio);
    const rw=Math.round(w*scale),rh=Math.round(h*scale);
    if(surface.width!==rw||surface.height!==rh){
      surface.width=rw;surface.height=rh;g.setTransform(scale,0,0,scale,0,0);
    }
    g.clearRect(0,0,w,h);g.lineCap='round';
    if(selected?.route)chain(selected);
    const used=[];
    function drawPin(id,p,y,visible,active,color){
      const b=dots.get(id);
      const at=visible&&project(p,y);
      const small=w<560;
      const hw=b.offsetWidth/2||(small?36:50),spacing=small?39:45;
      if(!at||at.x<0||at.x>w||at.y<0||at.y>h){b.hidden=true;return}
      let x=Math.max(hw+3,Math.min(w-hw-3,at.x));
      let yy=at.y-15;
      const top=(w<709&&selected?85:55)+spacing;
      yy=Math.min(h-58,Math.max(top,yy));
      for(let j=0;j<12;j++){
        if(!used.some(q=>Math.abs(x-q.x)<hw*2+5&&Math.abs(yy-q.y)<spacing))break;
        if(yy-spacing>=top)yy-=spacing;
        else if(x+hw*3+9<w)x+=hw*2+7;
        else x-=hw*2+7;
      }
      if(x<hw||x>w-hw||yy>h-12){b.hidden=true;return}
      used.push({x,y:yy});
      b.hidden=false;
      b.classList.toggle('selected',active);
      b.style.transform='translate('+Math.round(x)+'px,'+Math.round(yy)+'px) translate(-50%,-100%)';
      line(at,{x,y:yy+6},'#001323ad',3);
      line(at,{x,y:yy+6},color,1.5);
      circle(at,5,'#08162a');circle(at,3.5,color);
      if(active){
        circle(at,12,color,true);
        circle(at,19,color+'99',true);
      }
    }
    if(selected)drawPin(selected.id,selected.origin,1.75,true,true,'#ff544d');
    for(const c of sim.cases)if(c!==selected)drawPin(c.id,c.origin,1.75,true,false,'#ff6458');
    for(const s of sim.stations){
      const tent=tents.get(s.id);
      tent.update(s.active,night);
      const active=station?station===s.id:selected?.route?.id===s.id;
      drawPin(s.id,s,4.2,showPins&&tent.root.visible,active,!s.active?'#d8dcdd':s.kind==='medical'?'#3efad0':'#81adff');
    }
  }
  return {root,refresh,draw};
}
