import {roles,projection} from './camera.mjs';
export const coral='#ff8567', amber='#ffc570', cyan='#82c4ff', mint='#68f3cf', white='#f7faff';
const tau=2*Math.PI;
export const clamp=x=>Math.min(1,Math.max(0,x));
export function ease(x){const a=clamp(x);return a*a*(3-2*a)}
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
function shine(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#ffffffce');g.addColorStop(.11,color+'cb');g.addColorStop(.45,color+'42');g.addColorStop(1,color+'00');
  circle(c,x,y,r,g);
}
function ribbon(c,project,from,to,progress,tone,lift,side=0){
  const a=roles[from],b=roles[to];
  const at=t=>project([a[0]+(b[0]-a[0])*t+side*2*Math.sin(Math.PI*t),
    a[1]+(b[1]-a[1])*t+lift*4*t*(1-t),a[2]+(b[2]-a[2])*t]);
  function line(lo,hi,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();
    for(let i=0;i<=60;i++)c.lineTo(...at(lo+(hi-lo)*i/60));
    c.stroke();
  }
  c.save();
  c.lineCap='round';
  line(0,1,'#051225af',6);
  c.setLineDash([6,12]);line(0,1,'#bcd6ee96',2);c.setLineDash([]);
  if(progress>0){
    const s=clamp(progress);
    c.globalCompositeOperation='lighter';
    for(const [w,a] of [[37,'0b'],[22,'19'],[10,'3d'],[4,'bd']])line(0,s,tone+a,w);
    line(0,s,'#fff7ef',1.8);
    if(progress<1.01){
      for(let j=0;j<20;j++){
        const f=j/20;
        const [x,y]=at(Math.max(0,s-.2*f));
        circle(c,x,y,8-6*f,tone+'51');
      }
      const [x,y]=at(s);
      shine(c,x,y,71,tone);circle(c,x,y,8,white);
      c.save();c.translate(x,y);c.scale(1,.057);shine(c,0,0,143,tone);c.restore();
    }
  }
  c.restore();
}
function beacon(c,project,id,t,tone){
  const origin=roles[id];
  const [x,y]=project(origin);
  const phase=(t*1.35+{A:0,B:.4,R:.1,D:.3}[id])%1;
  c.save();
  c.globalCompositeOperation='lighter';
  for(let n=0;n<3;n++){
    const f=(phase+n/3)%1;
    const r=1+3.1*f;
    c.globalAlpha=1-f;
    c.beginPath();
    for(let k=0;k<=60;k++){
      const a=tau*k/60;
      c.lineTo(...project([origin[0]+r*Math.cos(a),origin[1]-.3,origin[2]+r*Math.sin(a)]));
    }
    c.strokeStyle=tone;c.lineWidth=3.5-f*2;c.stroke();
  }
  c.globalAlpha=1;
  shine(c,x,y,63,tone);circle(c,x,y,10,white);
  c.restore();
  return [x,y];
}
function label(c,project,id,tone,text){
  const [x,y]=project(roles[id]);
  const offset={A:[-124,-18],B:[-122,-22],R:[0,97],D:[122,-61]}[id];
  const [cx,cy]=[x+offset[0],y+offset[1]];
  c.save();
  c.font='700 29px "Liberation Sans"';
  const w=c.measureText(text).width+44;
  c.beginPath();c.moveTo(x,y);c.lineTo(cx,cy);c.lineWidth=2;c.strokeStyle=tone;c.stroke();
  c.beginPath();c.roundRect(cx-w/2,cy-27,w,54,27);
  c.shadowBlur=15;c.shadowColor='#080c22';c.fillStyle='#071329f7';c.fill();c.shadowBlur=0;
  c.strokeStyle=tone;c.lineWidth=2;c.stroke();
  c.fillStyle=tone;c.textAlign='center';c.fillText(text,cx,cy+10);
  c.restore();
}
export function routes(c,t){
  const p=projection(t), back=t>=25.5&&t<28, resend=t>=34.75;
  let tone=back?cyan:resend?mint:amber;
  if(resend){
    const a=(t-34.75)/.55,b=(t-35.3)/.7;
    ribbon(c,p,'A','R',a*2.15,amber,12);
    ribbon(c,p,'B','R',a*2.15,amber,15);
    ribbon(c,p,'R','D',a*1.87-.87,amber,17);
    if(b>=0){
      ribbon(c,p,'D','R',b*2.1,mint,19);
      ribbon(c,p,'R','A',b*1.92-.92,mint,14);
    }
  }else if(back){
    ribbon(c,p,'D','R',(t-25.5)/1.16,tone,18);
    ribbon(c,p,'R','B',(t-26.66)/1.34,tone,12);
    ribbon(c,p,'R','A',(t-26.66)/1.34,tone,14);
  }else{
    ribbon(c,p,'A','R',(t-18.2)/1.8,tone,13);
    ribbon(c,p,'B','R',(t-18.5)/1.77,tone,11);
    ribbon(c,p,'R','D',(t-20)/3,tone,17);
    if(t>20.27)ribbon(c,p,'R','D',(t-20.27)/2.73,tone,13,1);
  }
  for(const id of ['A','B','R','D']){
    const col=resend&&id==='B'?cyan:tone;
    beacon(c,p,id,t,col);
    label(c,p,id,col,{A:'Telefon A',B:'Telefon B',R:'Releu',D:'Dispecerat'}[id]);
  }
}
