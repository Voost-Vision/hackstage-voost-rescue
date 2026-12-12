// Ceasul probei e în milisecunde. Geometria și întârzierile sunt fictive.
// Nu folosim date geografice, radio, servicii sau dispozitive.
export const maxCases = 8;
export const stepLength = 28;
export const inside = ({x,z}) => Number.isFinite(x) && Number.isFinite(z) && Math.abs(x)<=260 && Math.abs(z)<=200;
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const point = p => ({x:p.x,z:p.z});
const key = (x,z) => x+','+z;

// Instantaneu al figuranților. Un singur candidat pentru fiecare celulă,
// independent de cameră și nivelul de detaliu al randării.
export function sample(people, support) {
  const cells=new Map();
  for(const p of people){
    if(!inside(p))continue;
    const id=key(Math.floor(p.x/8),Math.floor(p.z/8));
    if(!cells.has(id))cells.set(id,{...point(p),kind:'public'});
  }
  if(support){
    for(let x=-250;x<=250;x+=20)for(let z=-190;z<=190;z+=20){
      const id=key(Math.floor(x/8),Math.floor(z/8));
      if(!cells.has(id))cells.set(id,{x,z,kind:'sprijin'});
    }
  }
  return [...cells.values()];
}

// Explorare pe niveluri. La același număr de legături preferăm traseul
// mai scurt. Primul intermediar e obligatoriu inclusiv lângă un cort.
export function route(origin, nodes, destinations) {
  if(!destinations.length)return null;
  const bins=new Map(),cell=v=>Math.floor(v/stepLength);
  for(const p of nodes){
    const k=key(cell(p.x),cell(p.z));
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push(p);
  }
  const visited=new Set();
  let layer=[{p:origin,length:0}];
  while(layer.length){
    const next=new Map();
    let best;
    for(const entry of layer){
      const {p,length,prev}=entry;
      if(prev)for(const station of destinations){
        const d=distance(p,station);
        if(d<=stepLength && (!best||length+d<best.length))
          best={p:station,length:length+d,prev:entry};
      }
      if(best)continue;
      for(let x=cell(p.x)-1;x<=cell(p.x)+1;x++)for(let z=cell(p.z)-1;z<=cell(p.z)+1;z++){
        for(const node of bins.get(key(x,z))||[]){
          if(visited.has(node))continue;
          const d=distance(node,p);
          if(d<.01 || d>stepLength || distance(node,origin)<.01)continue;
          if(!next.has(node)||length+d<next.get(node).length)
            next.set(node,{p:node,length:length+d,prev:entry});
        }
      }
    }
    if(best){
      const path=[];
      for(let cur=best;cur;cur=cur.prev)path.push({...point(cur.p),kind:cur.p.kind});
      return {id:best.p.id,path:path.reverse()};
    }
    for(const node of next.keys())visited.add(node);
    layer=[...next.values()];
  }
  return null;
}

export class Exercise {
  constructor(stations) {
    this.stations=stations.map(s=>({...s,active:true}));
    this.cases=[];
    this.link=true;
    this.time=0;
    this.events=[];
  }
  station(id){return this.stations.find(s=>s.id===id)}
  record(event,id){this.events.push({time:this.time,event,id})}
  send(origin,people,{target='',delay=650,support=true}={}) {
    if(!inside(origin)||this.cases.length>=maxCases||target&&!this.station(target)||
      !Number.isFinite(delay)||delay<100||delay>5000)return;
    const c={id:String.fromCharCode(65+this.cases.length),origin:point(origin),
      target,delay,support,at:this.time,forward:0,back:0,answer:0,
      received:null,receipt:null,taken:null,confirmed:null,teams:[],route:null,
      nodes:sample(people,support)};
    this.cases.push(c);
    this.choose(c);
    return c;
  }
  choose(c){
    const available=this.stations.filter(s=>s.active&&(!c.target||s.id===c.target));
    c.route=route(c.origin,c.nodes,available);
    c.forward=0;
    c.reason=c.route?'':!available.length?'Niciun dispecerat activ':'Fără lanț de relee';
    c.duration=c.route?(c.route.path.length-1)*c.delay:0;
  }
  setLink(on){
    if(this.link!==on){this.link=on;this.record(on?'releu pornit':'releu oprit')}
  }
  toggle(id){
    const s=this.station(id);
    if(!s)return;
    s.active=!s.active;
    this.record(s.active?'activat':'oprit',id);
    for(const c of this.cases){
      if(c.received===null && (!c.route || c.route.id===id))this.choose(c);
    }
  }
  locked(id){
    return this.cases.some(c=>c.route?.id===id||c.teams.some(t=>t.id===id));
  }
  move(id,p){
    const s=this.station(id);
    if(!s||this.locked(id)||!inside(p)||Math.abs(p.x)>256||Math.abs(p.z)>196||
      this.stations.some(o=>o!==s&&distance(o,p)<9))return false;
    Object.assign(s,point(p));
    for(const c of this.cases)if(!c.route)this.choose(c);
    return true;
  }
  take(c){
    if(!this.cases.includes(c)||c.received===null||c.taken!==null||!this.station(c.route.id).active)return false;
    c.taken=this.time;
    return true;
  }
  assign(c,id){
    if(!this.cases.includes(c)||c.taken===null||!this.station(c.route.id).active||
       !this.station(id)?.active||c.teams.some(t=>t.id===id))return false;
    c.teams.push({id,at:this.time});
    return true;
  }
  advance(now){
    if(!Number.isFinite(now)||now<=this.time)return;
    const elapsed=now-this.time;
    this.time=now;
    if(!this.link)return;
    for(const c of this.cases){
      if(!c.route||!this.station(c.route.id).active)continue;
      let budget=elapsed;
      if(c.received===null){
        const spent=Math.min(c.duration-c.forward,budget);
        c.forward+=spent;
        budget-=spent;
        if(c.forward<c.duration)continue;
        c.received=now-budget;
        c.nodes=[]; // Le păstrăm numai până la primire, pentru alegerea unui alt punct.
      }
      // Confirmările circulă separat pe același lanț. Păstrăm momentul
      // exact și dacă randarea a sărit peste mai multe tranziții.
      for(const [progress,end] of [['back','receipt'],['answer','confirmed']]){
        if(c[end]!==null||progress==='answer'&&c.taken===null)continue;
        const remaining=c.duration-c[progress];
        c[progress]+=Math.min(remaining,budget);
        if(c[progress]>=c.duration)c[end]=now-budget+remaining;
      }
    }
  }
  reset(){
    this.cases=[];
    this.events=[];
    this.time=0;
    this.link=true;
  }
  report(){
    return {title:'Voost Rescue Mesh · Exercițiu · Simulare SOS · Fără date radio',
      units:'milisecunde de simulare, metri locali fictivi',stepLength,
      observedUntil:this.time,link:this.link,stations:this.stations,events:this.events,
      cases:this.cases.map(({nodes,...c})=>({...c,
        observedFor:this.time-c.at,
        toDispatch:c.received===null?null:c.received-c.at,
        toReceipt:c.receipt===null?null:c.receipt-c.at,
        reaction:c.taken===null?null:c.taken-c.received,
        toConfirmation:c.confirmed===null?null:c.confirmed-c.at}))};
  }
}
