import {Exercise,inside,maxCases,distance} from './releu.js';
import {stations,title,createMap} from './harta.js';
import {addPanel,icon} from './panou.js';
import {download} from '../exports.js';

const $=id=>document.getElementById(id);
const fmt=t=>t==null?'—':(t/1000).toFixed(2).replace('.',',')+' s';
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
const phone=c=>c.confirmed!==null?'Alertă preluată':c.receipt!==null?'Alertă primită':'Fără confirmare';

export function exercise({canvas,scene,camera,pose,current,resize,redraw,stop,names,notify,sync,state,enabled,people,recording}){
  addPanel();
  const sim=new Exercise(stations);
  let live=false,selected=null,station='',showStations=false,picking='',saved,edition;
  let previous=0,stamp='',map,shot='crowd';
  const cards=new Map(),caseButtons=new Map();
  function frameView(view){
    shot=view;
    const a=Math.max(.2,camera.aspect),festival=state.edition==='festival';
    if(view==='crowd'){
      const x=festival?-136:54,z=festival?67:100;
      const r=festival?Math.max(164,229/a):Math.max(111,149/a);
      pose([x-r*.08,r*.78,z-r*.79,x,1,z,51]);
    }else if(view==='plan'){
      pose([0,Math.max(570,625/a),.01,0,0,0,54]);
    }else if(view==='route'&&selected){
      const ps=selected.route?.path||[selected.origin];
      const xs=ps.map(p=>p.x),zs=ps.map(p=>p.z);
      const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
      const r=Math.max(65,(Math.max(...xs)-Math.min(...xs)+60)/a*1.35,(Math.max(...zs)-Math.min(...zs)+40)*1.65);
      pose([x,r*.92,z-r*.57,x,1,z,51]);
    }else if(sim.station(view)){
      const s=sim.station(view);
      const k=Math.max(1,.95/a);
      pose([s.x+4*k,4.2*k,s.z+10*k,s.x,2,s.z,46]);
    }
    redraw();
  }
  function choose(action){
    picking=action;
    document.body.classList.toggle('picking',!!action);
    $('sosChoose').hidden=!action;
    press('sosPlace',action==='sos');
    if(action)text('sosHint',action==='sos'?'Apasă pe hartă pentru a trimite SOS':'Alege locul cortului '+action);
  }
  function refresh(){
    stamp='';
    text('sosCount',String(sim.cases.length));
    text('sosActive',sim.stations.filter(s=>s.active).length+'/'+sim.stations.length);
    $('sosLink').setAttribute('aria-checked',String(sim.link));
    $('sosLink').setAttribute('aria-label',sim.link?'Oprește releul':'Pornește releul');
    $('sosReport').disabled=!sim.cases.length;
    $('sosPlace').disabled=$('sosQuick').disabled=sim.cases.length>=maxCases;
    $('sosAlerts').title=sim.cases.length>=maxCases?'Ai opt cazuri. Reia proba pentru altele.':'Alerte simulate';
    $('sosEmpty').hidden=!!selected;
    $('sosRoute').disabled=$('sosReceipt').hidden=$('sosLive').hidden=!selected;
    $('sosCases').hidden=showStations;
    $('sosStations').hidden=!showStations;
    press('sosAlerts',!showStations);
    press('sosPoints',showStations);
    for(const s of sim.stations){
      const card=cards.get(s.id);
      card.classList.toggle('selected',station===s.id);
      const toggle=card.querySelector('.tentToggle');
      toggle.setAttribute('aria-checked',String(s.active));
      toggle.setAttribute('aria-label',(s.active?'Oprește ':'Activează ')+title(s));
      toggle.firstChild.textContent=s.active?'Activ':'Oprit';
      const target=card.querySelector('.target');
      target.setAttribute('aria-pressed',String($('sosTarget').value===s.id));
      target.disabled=!s.active&&$('sosTarget').value!==s.id;
      card.querySelector('.move').disabled=sim.locked(s.id);
      card.querySelector('.move').title=sim.locked(s.id)?'Cort folosit în probă. Reia proba pentru a-l muta.':'Mută pe hartă';
      const opt=Array.from($('sosTarget').options).find(o=>o.value===s.id);
      opt.text=title(s)+(s.active?'':' · oprit');
    }
    for(const [c,{btn}] of caseButtons)btn.setAttribute('aria-pressed',String(c===selected));
    if(selected){
      const team=$('sosTeam'),last=team.value;
      team.replaceChildren();
      for(const s of sim.stations)if(s.active&&!selected.teams.some(t=>t.id===s.id))
        team.add(new Option(title(s),s.id));
      if(Array.from(team.options).some(o=>o.value===last))team.value=last;
      if(!team.length)team.add(new Option('Niciun alt punct activ',''));
      team.disabled=$('sosSendTeam').disabled=!team.value||!sim.station(selected.route?.id)?.active;
      text('sosTeams',selected.teams.length?'Alocat · '+selected.teams.map(t=>t.id).join(', '):'');
    }
    map?.refresh();
    redraw();update();
  }
  function tab(points,id=''){
    showStations=points;station=id;
    choose('');refresh();
    $('sosScroll').scrollTop=0;
  }
  function selectCase(c){
    selected=c;tab(false);frameView('route');
  }
  function selectStation(id){
    tab(true,id);
    const card=cards.get(id);
    if(card.offsetTop+card.offsetHeight>$('sosScroll').clientHeight)card.scrollIntoView({block:'nearest'});
  }
  function update(){
    const c=selected;
    if(!c){
      $('sosEmpty').querySelector('h2').textContent=sim.link?'Simulează un incident':'Releu oprit · mesajele așteaptă';
      return;
    }
    const s=sim.station(c.route?.id);
    const received=c.received!==null,taken=c.taken!==null,confirmed=c.confirmed!==null;
    const paused=!sim.link||!s?.active;
    const stateKey=[c.id,received,c.receipt!==null,taken,confirmed,sim.link,s?.active,c.route?.id,...sim.cases.map(phone)].join('/');
    if(stamp!==stateKey){
      stamp=stateKey;
      const phase=!c.route?c.reason:!s.active?'Dispecerat oprit':confirmed?'Preluare confirmată':
        paused&&(c.receipt===null||taken)?'Releu întrerupt':taken?'Confirmare pe drum':received?'Alertă primită':'Transmitere SOS';
      text('sosState',phase);
      $('sosState').classList.toggle('ok',received);
      text('sosTitle','SOS '+c.id+(s?'  →  '+title(s):'  ·  În așteptare'));
      text('sosPhase',c.id+' · '+(received?'Primire la '+s.id:paused?'Așteptare':'Transmitere'));
      text('sosReceived',received?fmt(c.received-c.at):'—');
      text('sosReceiptTime',c.receipt!==null?fmt(c.receipt-c.at):'—');
      text('sosOperator',taken?fmt(c.taken-c.received):'—');
      text('sosAnswer',confirmed?fmt(c.confirmed-c.at):'—');
      $('sosTake').disabled=!received||!s?.active;
      $('sosTake').hidden=taken;
      $('sosAssign').hidden=!taken;
      text('sosTake','Preiau cazul '+c.id);
      for(const [item,{status}] of caseButtons)status.textContent=phone(item);
      const count=c.route?c.route.path.length-2:0;
      const helpers=c.route?.path.filter(p=>p.kind==='sprijin').length;
      text('sosDetail',c.route?(count===1?'1 releu':count+' relee')+(helpers?' ('+helpers+' de sprijin)':'')+
        ' · '+fmt(c.delay)+' / legătură':c.target?'Destinație fixă · '+c.target:'Livrarea rămâne neconfirmată');
    }
    text('sosTime',fmt((c.received??sim.time)-c.at));
    const progress=$('sosProgress').firstElementChild;
    const ratio=c.duration?(taken?c.answer:c.forward)/c.duration:0;
    progress.style.transform='scaleX('+ratio+')';
    progress.style.background=received?'var(--mint)':'#ffb16b';
  }
  function tick(){
    if(!live)return;
    const now=performance.now();
    sim.advance(sim.time+Math.max(0,now-previous));previous=now;
    update();
  }
  function submit(origin,peopleAtSend){
    tick();
    const c=sim.send(origin,peopleAtSend,{target:$('sosTarget').value,delay:+$('sosDelay').value,support:$('sosSupport').checked});
    if(!c)return;
    const btn=document.createElement('button'),ph=document.createElement('button');
    btn.textContent='SOS '+c.id;btn.onclick=()=>selectCase(c);
    ph.innerHTML=icon('phone')+'Telefon '+c.id+'<span></span>';
    ph.onclick=()=>selectCase(c);
    $('sosList').append(btn);$('sosPhones').append(ph);
    caseButtons.set(c,{btn,status:ph.lastElementChild});
    selectCase(c);
  }
  function place(p){
    if(!p||!inside(p)){notify('Alege un loc în incinta de exercițiu.');return}
    if(picking==='sos')submit(p,people());
    else if(picking){
      if(!sim.move(picking,p)){notify('Lasă loc între corturi și față de margine.');return}
      choose('');refresh();
    }
  }
  function quick(){
    const festival=state.edition==='festival',side=sim.cases.length%2;
    const target={x:festival?(side?-184:-102):(side?33:70),z:(festival?83:105)+Math.floor(sim.cases.length/2)*6};
    const all=people();
    const area=all.filter(p=>p.zone===(festival?0:1)&&inside(p));
    if(!area.length){
      notify('Activează figurația și grupul publicului sau alege un loc pe hartă.');return;
    }
    const origin=area.reduce((best,p)=>distance(target,p)<distance(target,best)?p:best);
    submit(origin,all);
  }
  function reset(){
    sim.reset();previous=performance.now();
    selected=null;caseButtons.clear();
    $('sosList').replaceChildren();$('sosPhones').replaceChildren();
    tab(false);frameView('crowd');
  }
  function open(){
    if(live)return;
    if(recording()){notify('Oprește înregistrarea înainte de exercițiu.');return}
    saved={view:current(),crowd:state.crowd,visible:enabled.crowd,names:$('names').getAttribute('aria-pressed')==='true',
      clean:document.body.classList.contains('clean'),place:$('places').value};
    stop();names.show(false);
    document.body.classList.remove('clean');
    document.body.classList.add('exercise');
    $('sosMode').innerHTML=icon('back')+'<span>Studio 3D</span>';press('sosMode',true);
    if(!map)map=createMap({scene,camera,canvas,sim,selectStation,selectCase,place});
    live=true;previous=performance.now();
    if(edition&&edition!==state.edition)reset();
    edition=state.edition;
    map.root.visible=true;
    enabled.crowd=true;
    state.crowd=Math.round(100*(state.crowd||.8))/100;
    $('sosDensity').value=String(Math.round(state.crowd*100));
    text('sosDensityValue',$('sosDensity').value+' %');
    document.querySelector('header .division').textContent=edition==='festival'?'Festival 2026':'Parc 2026';
    $('sosHead').querySelector('small').textContent='SIMULARE · '+(edition==='festival'?'FESTIVAL':'PARC')+' · PUNCTE FICTIVE';
    resize();tab(false);frameView(selected?'route':'crowd');canvas.focus();
  }
  function close(){
    if(!live)return;
    tick();live=false;choose('');
    map.root.visible=false;
    document.body.classList.remove('exercise');
    document.body.classList.toggle('clean',saved.clean);
    document.querySelector('header .division').textContent='Studio 3D';
    $('sosMode').innerHTML=icon('sos')+'<span>Simulare SOS</span>';press('sosMode',false);
    enabled.crowd=saved.visible;state.crowd=saved.crowd;names.show(saved.names);
    $('places').value=saved.place;
    pose(saved.view);sync();resize();canvas.focus();
    if(location.hash==='#sos')history.replaceState(null,'',location.href.split('#')[0]);
  }
  $('sosMode').onclick=()=>live?close():open();
  $('sosQuick').onclick=quick;
  $('sosPlace').onclick=()=>choose(picking==='sos'?'':'sos');
  $('sosCancel').onclick=()=>choose('');
  $('sosCrowd').onclick=()=>frameView('crowd');
  $('sosPlan').onclick=()=>frameView('plan');
  $('sosRoute').onclick=()=>frameView('route');
  $('sosAlerts').onclick=()=>tab(false);
  $('sosPoints').onclick=()=>tab(true);
  $('sosReset').onclick=$('sosRestart').onclick=reset;
  $('sosTarget').onchange=refresh;
  $('sosShow').onclick=()=>{press('sosShow',$('sosShow').getAttribute('aria-pressed')!=='true');refresh()};
  $('sosPins').onchange=$('sosMedical').onchange=$('sosSecurity').onchange=refresh;
  $('sosLink').onclick=()=>{tick();sim.setLink(!sim.link);refresh()};
  $('sosTake').onclick=()=>{tick();if(sim.take(selected))refresh()};
  $('sosSendTeam').onclick=()=>{
    tick();
    if(sim.assign(selected,$('sosTeam').value)){
      refresh();frameView('plan');
    }
  };
  $('sosReport').onclick=()=>{
    tick();
    download(JSON.stringify({edition,...sim.report()},null,2),'exercitiu-sos.json','application/json');
  };
  $('sosDensity').oninput=()=>{
    state.crowd=+$('sosDensity').value/100;
    text('sosDensityValue',$('sosDensity').value+' %');
  };
  for(const s of sim.stations){
    $('sosTarget').add(new Option(title(s),s.id));
    const card=document.createElement('div');
    card.id='tent'+s.id;card.className='sosTent '+s.kind;
    card.innerHTML='<div class="tentHead">'+icon(s.kind)+title(s)+
      '<button class="tentToggle" role="switch">Activ<i></i></button></div>'+
      '<div class="tentBtns"><button class="target">Dispecerat</button><button class="focus">Apropie</button><button class="move">Mută</button></div>';
    card.querySelector('.tentToggle').onclick=()=>{tick();sim.toggle(s.id);station=s.id;refresh()};
    card.querySelector('.target').onclick=()=>{
      const dest=$('sosTarget');
      dest.value=dest.value===s.id?'':s.id;
      station=s.id;refresh();
      notify(dest.value?'Următorul SOS merge la '+s.id+'.':'Alegere automată pentru următorul SOS.');
    };
    card.querySelector('.move').onclick=()=>{station=s.id;frameView('plan');choose(s.id)};
    card.querySelector('.focus').onclick=()=>{
      station=s.id;press('sosShow',true);
      $(s.kind==='medical'?'sosMedical':'sosSecurity').checked=true;
      choose('');refresh();frameView(s.id);
    };
    $('sosStationList').append(card);cards.set(s.id,card);
  }
  canvas.addEventListener('pointerdown',()=>shot='');
  canvas.addEventListener('wheel',()=>shot='');
  window.addEventListener('resize',()=>{
    if(live&&shot)requestAnimationFrame(()=>{if(live&&shot)frameView(shot)});
  });
  return {open,close,get live(){return live},
    escape(){if(picking)choose('');else close()},
    paint(){
      if(!live)return;
      tick();map.draw(selected,station,state.night);
    }};
}
