import {equipment} from './devices.js';
import {routes,white,coral,amber,cyan,mint,ease,clamp} from './routes.js';
const W=1920,H=1080;
function canvas(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
const master=canvas(W,H),c=master.getContext('2d',{alpha:false,willReadFrequently:true});
const soft=canvas(480,270),s=soft.getContext('2d',{alpha:false,willReadFrequently:true});
const glow=canvas(480,270),gctx=glow.getContext('2d',{alpha:false,willReadFrequently:true});
let gear,report;
async function decode(url){
  const image=new Image();image.src=url;await image.decode();return image;
}
window.init=async({files,events})=>{
  const surfaces={};
  for(const [name,url] of Object.entries(files))surfaces[name]=await decode(url);
  gear=equipment(surfaces,events.boxes);report=events.report;
};
function state(t,index){
  const phase=report.filter(e=>e.t<=t).at(-1)?.states[index][0];
  const letter=index?'B':'A';
  if(phase==='taken')return 'taken';
  if(phase==='received')return 'got'+letter+(t<29?'':Math.floor(t));
  if(t>=(index?12:10))return 'wait'+letter+(Math.floor(t)===(index?12:10)?'':Math.floor(t));
  if(index)return 'submit';
  return t>=8?'hold':'ready';
}
function fill(color){c.fillStyle=color;c.fillRect(0,0,W,H)}
function shade(x1,y1,x2,y2,opacity){
  const g=c.createLinearGradient(x1,y1,x2,y2);
  g.addColorStop(0,'rgba(3,8,21,'+opacity+')');g.addColorStop(.55,'rgba(3,8,21,'+opacity*.75+')');
  g.addColorStop(1,'rgba(3,8,21,0)');fill(g);
}
function text(str,x,y,size,color=white,align='left',spacing=-.035,bold=700,max=1850){
  c.save();
  c.font=bold+' '+size+'px "Liberation Sans",sans-serif';
  c.textAlign=align;c.fillStyle=color;c.letterSpacing=size*spacing+'px';
  c.shadowColor='#030616bd';c.shadowBlur=size*.22;c.shadowOffsetY=3;
  const w=c.measureText(str).width;
  if(w>max*1.08)throw Error('Rând prea lung '+str+' ('+Math.round(w)+')');
  c.fillText(str,x,y,max);c.restore();
}
function box(x,y,w,h,r,fill,stroke){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(stroke){c.lineWidth=1.5;c.strokeStyle=stroke;c.stroke()}
}
function signature(x,y,size){
  c.save();c.translate(x,y);c.scale(size/42,size/42);
  c.beginPath();c.moveTo(4,8);c.lineTo(15,28);c.lineTo(30,4);c.moveTo(23,27);c.lineTo(37,4);
  c.lineWidth=6;c.lineCap='round';c.lineJoin='round';c.strokeStyle='#ff7555';c.stroke();
  c.restore();
}
function badge(){
  box(54,41,390,56,28,'#070e1bf9','#becfea54');
  box(74,61,15,15,7.5,'#ffb071');
  text('EXERCIȚIU · SIMULARE 3D',105,77,23,white,'left',.041,700,322);
  box(1507,41,357,56,28,'#070e1bed','#becfea38');
  text('Fără transmisii radio reale',1685,77,23,'#d4e4f6','center',.006,700,321);
}
function group(x,y,alpha,move,fn){
  if(alpha<=0)return;
  c.save();c.globalAlpha=clamp(alpha);c.translate(x,y+move*(1-alpha));fn();c.restore();
}
function story(x,y,tag,lines,note,tone,alpha=1,center=false,size=82,limit=880){
  group(x,y,alpha,26,()=>{
    const align=center?'center':'left';
    text(tag,0,0,27,tone,align,.093,700,limit);
    lines.forEach((v,i)=>text(v,0,46+size*.81+i*size,size,white,align,-.045,700,limit));
    const base=46+size*lines.length+51;
    note.forEach((v,i)=>text(v,0,base+i*46,38,'#e1e9f6',align,-.016,400,limit));
  });
}
function atmosphere(img,blur,dark){
  c.drawImage(img,0,0);
  s.drawImage(img,0,0,480,270);
  c.save();c.globalAlpha=blur;c.drawImage(soft,-8,-5,1936,1090);c.restore();
  gctx.filter='blur(5px) brightness(1.13) saturate(1.4)';gctx.drawImage(soft,0,0);
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=.24;
  c.drawImage(glow,-8,-5,1936,1090);c.restore();
  const g=c.createRadialGradient(960,482,235,960,489,1160);
  g.addColorStop(0,'#02051400');g.addColorStop(1,'#02071bbb');fill(g);
  fill('rgba(3,9,23,'+dark+')');
}
function opener(t){
  const a=ease((t+.1)/.6)*ease((5.65-t)/.8);
  shade(0,H,0,476,.80*a);
  group(110,757,a,28,()=>{
    text('BEACH, PLEASE!   /   RECONSTRUCȚIE 3D',0,-14,26,amber,'left',.105);
    signature(0,36,118);
    text('Voost Rescue Mesh',147,114,118,white,'left',-.055);
    text('Cum ajunge o alertă fără semnal mobil?',6,193,49,'#eff5ff','left',-.02,400);
  });
}
function first(t){
  shade(W,0,536,0,.92);
  const a=ease((t-6)/.48),h=ease((t-7.7)/.6);
  gear.show(0,state(t,0),458+(a-1)*435,580+38*(1-a),1.066+.051*h,-.28+.18*a+.052*Math.sin(t*1.4),.065-.055*h,t);
  gear.draw(c);
  story(875,402,'TELEFONUL A   /   ARCUL DE MENTĂ',['Fără semnal','mobil.'],['Țin apăsat SOS două secunde.'],coral,a,false,103,920);
}
function two(t){
  const enter=ease((t-10)/.48),second=ease((t-10.3)/.6);
  const close=t>=36,waiting=t<14;
  const bounce=close?Math.sin(Math.PI*clamp((t-36)/.64)):0;
  const g=c.createLinearGradient(0,0,W,0);
  g.addColorStop(0,'#040c2019');g.addColorStop(.34,'#040c2091');g.addColorStop(.5,'#040c20bf');
  g.addColorStop(.66,'#040c2091');g.addColorStop(1,'#040c2019');fill(g);
  const x=waiting?458-122*enter:330;
  gear.show(0,state(t,0),x,578-7*bounce,1.076+.008*Math.cos(t*2)+.024*bounce,
    .1+.033*Math.sin(t*1.7),.015*Math.sin(t),t);
  if(second>0)gear.show(1,state(t,1),1588+(1-second)*640,573,1.076+.008*Math.cos(t*2),
    -.1-.03*Math.cos(t*1.7),-.015*Math.sin(t),t,t<12?['submit',12]:null);
  gear.draw(c);
  if(t<12){
    story(960,434,'TELEFONUL B',['B trimite','în doi pași.'],['A încă așteaptă.'],coral,enter,true,76,680);
  }else if(waiting){
    story(960,434,'FĂRĂ RELEU',['Două alerte','în așteptare.'],['Telefoanele reîncearcă automat.'],amber,1,true,73,675);
  }else if(t<30){
    story(960,433,'01   /   PRIMIRE',['Ambele alerte','au ajuns.'],['Dispeceratul confirmă primirea.'],cyan,1,true,73,685);
  }else if(t<32){
    story(960,433,'LEGĂTURĂ ÎNTRERUPTĂ',['Releul','se oprește.'],['Preluarea rămâne neconfirmată.'],amber,1,true,73,685);
  }else{
    story(960,405,'02   /   PRELUARE',['Doar A primește','a doua confirmare.'],
      ['Pe B rămâne afișată','doar primirea.'],mint,1,true,69,723);
  }
}
function relay(t){
  shade(0,0,1180,0,.89);
  const a=ease((t-14)/.49);
  gear.show(0,t<16?'relayOff':'relayOn',1480+560*(1-a),823,1.57,-.17+.048*(t-14),-.038+.009*(t-14),t,['relay',16]);
  gear.draw(c);
  story(110,366,'BLUETOOTH   /   FĂRĂ ASOCIERE',['Un necunoscut','pornește releul.'],
    ['Telefonul lui transmite mesajele','criptate, fără să le poată citi.'],mint,a,false,85,922);
}
function station(t){
  const selected=t>=34;
  const k=t<28?t-23:t-32;
  const rise=ease(k/.38);
  shade(0,0,1115,0,.9);
  gear.show(2,selected?'chosen':'desk',1380+465*(1-rise),573,1.45+.03*rise,-.1+.043*k,-.004,t,['take',34]);
  gear.draw(c);
  if(t<28)story(104,373,'DISPECERAT',['Au sosit','două alerte.'],['Telefoanele încă așteaptă','confirmarea primirii.'],amber,rise,false,91,790);
  else story(104,371,'RELEU OPRIT',['Operatorul preia','doar cazul A.'],['Pe telefoane nu se schimbă','nimic deocamdată.'],selected?mint:amber,rise,false,83,806);
}
function route(t){
  shade(0,0,0,290,.76);
  shade(0,H,0,752,.84);
  routes(c,t);
  const retry=t>34,reply=t>=25.5&&t<28;
  const tone=retry?mint:reply?cyan:amber;
  const line=retry?'Releul revine. Telefoanele reîncearcă.':reply?'Confirmările se întorc prin releu.':
    t<20?'Două telefoane. Un singur releu.':'Releul transmite alertele către dispecerat.';
  text(line,85,1003,retry?47:52,white,'left',-.034,700,1160);
  box(86,926,72,7,3,tone);
  text('Poziții fictive',1832,160,25,'#ebf2ff','right',.015,400);
}
function ending(t){
  shade(0,H,0,80,.72);
  group(960,600,ease((t-40)/.44),24,()=>{
    signature(-580,-59,108);
    text('Voost Rescue Mesh',70,12,116,white,'center',-.053);
    text('Preluarea nu confirmă sosirea unei echipe.',0,107,48,'#ecf5ff','center',-.016,400);
  });
  group(960,971,ease((t-40)/.55),8,()=>{
    text('Decor estimativ Beach, Please!  ·  Date de fundal © ESA WorldCover project 2021 v200, CC BY 4.0  ·  © contributorii OpenStreetMap, ODbL',0,0,22,'#d2daee','center',.003,400);
    text('Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. Contains modified Copernicus Sentinel data (2026).',0,36,21,'#c9d4e9','center',0,400);
  });
}
window.frame=async({i,jpeg})=>{
  const t=i/24;
  const img=await decode(jpeg);
  if(img.width!==W||img.height!==H)throw Error('Format incorect');
  gear.reset();
  const mapped=(t>=18&&t<23)||(t>=25.5&&t<28)||(t>=34.75&&t<36);
  const wide=t<6||t>=40;
  atmosphere(img,wide?.015:mapped?.03:.68,wide?.035:mapped?.14:.24);
  if(t<6)opener(t);
  else if(t<10)first(t);
  else if(t<14)two(t);
  else if(t<18)relay(t);
  else if(mapped)route(t);
  else if(t<25.5||(t>=32&&t<34.75))station(t);
  else if(t<40)two(t);
  else ending(t);
  for(const cut of [6,10,14,18,23,25.5,28,32,34.75,36,40]){
    const f=clamp(1-Math.abs(t-cut)/.18);
    if(f>0)fill('rgba(118,184,255,'+.134*f*f+')');
  }
  if(t<.5)fill('rgba(3,7,18,'+(.7*(1-ease(t/.5)))+')');
  if(t>43.35)fill('rgba(3,7,18,'+ease((t-43.35)/.65)+')');
  badge();
  return master.toDataURL('image/jpeg',.98).split(',')[1];
};
