import {Batch,mesh,tau} from './sectors/edge/geometry.js';

const navy=0x141937,ink=0x11151e,steel=0x59606c,blue=0x125ae1,
  yellow=0xffd321,magenta=0xf52185,red=0xda133a,cyan=0x00d3df,green=0x90ee44,
  ivory=0xf8f2e7,violet=0x501484,orange=0xff8522,ocean=0x006cc4,rose=0xffadc3;
const sides=[-1,1];
const pivot=[188.5,121.5];

function reset(...batches){
  for(const b of batches)b.frame(-pivot[0],-pivot[1]);
}

// Secțiuni [z, cotă, pantă]. Tangentele comune păstrează racordurile
// dintre paliere și pante și capetele orizontale din fotografia frontală.
function profile(knots){
  const sections=[knots[0].slice(0,2)];
  for(let i=1;i<knots.length;i++){
    const [z,y,m]=knots[i-1],[end,h,n]=knots[i],span=end-z;
    const steps=Math.max(2,Math.ceil(span/1.45));
    for(let j=1;j<=steps;j++){
      const t=j/steps,u=1-t;
      sections.push([z+span*t,y+(h-y)*t*t*(3-2*t)+span*t*u*(m*u-n*t)]);
    }
  }
  return sections;
}

// Fiecare element al secțiunii conține x, înălțimea și finisajul benzii
// care urmează. Punctele consecutive se întâlnesc exact pe aceeași muchie.
function slide(b,l,path,section,light){
  const point=([z,y],[x,r])=>[x,y+r,z];
  for(let i=1;i<path.length;i++){
    const a=path[i-1],d=path[i];
    for(let j=1;j<section.length;j++){
      const left=section[j-1],right=section[j],color=left[2];
      b.face(typeof color==='function'?color(i-1):color,
        point(a,left),point(d,left),point(d,right),point(a,right));
    }
    for(const j of [1,section.length-2]){
      const [x,y,z]=point(a,section[j]),p=point(d,section[j]);
      l.face(light,[x,y+.018,z],[p[0],p[1]+.018,p[2]],
        [p[0],p[1]+.082,p[2]],[x,y+.082,z]);
      if((i-1)%5===0 && y>1.6){
        b.beam(ink,[x,.04,z],[x,y,z],.086);
        if(i+5<path.length)b.beam(steel,[x,.12,z],point(path[i+4],section[j]),.052);
      }
    }
  }
  // Cadru la capătul ridicat al rampei, cu o traversă sub buză.
  const [z,y]=path.at(-1),left=section[0][0],right=section.at(-1)[0];
  if(y>3){
    b.box(ink,(left+right)/2,y-.21,z-.12,right-left,.23,.22);
    for(const x of [left+.11,right-.11]){
      b.box(ink,x,(y-.2)/2,z-.12,.13,y-.2,.13);
      b.beam(steel,[x,.04,z-2.95],[x,y-.23,z-.12],.06);
    }
  }
  // Muchia frontală închide secțiunea la ieșire.
  const end=path.at(-1),bottom=Math.max(.08,end[1]-.17);
  for(let i=1;i<section.length;i++){
    const a=point(end,section[i-1]),d=point(end,section[i]);
    if(d[0]===a[0])continue;
    b.face(ink,[a[0],bottom,a[2]],[d[0],bottom,d[2]],d,a);
  }
}

// Patru piste separate, două paliere intermediare și ieșire plată.
function waves(b,l){
  const path=profile([[69,9.95,0],[70,9.84,-.25],[74.6,7.36,-.16],
    [76,7.25,0],[77,7.18,-.16],[82.6,4.23,-.16],[84,4.12,0],
    [85.2,4.03,-.21],[91.7,.45,-.26],[94,.23,0],[98,.23,0]]);
  // Tonurile pornesc de la cele patru eșantioane din cadrul 04.
  const pink=[0xcb90a2,0xd398a1,0xe3b7b9,0xdeb2b4];
  const rails=[[160.63,-.04,ink],[160.69,1.26,0x522637],[160.91,1.26,ink],[160.99,.1,rose]];
  for(let i=0;i<4;i++){
    const x=160.8+1.6*i;
    rails.push([x+.25,0,pink[i]],[x+1.35,0,rose]);
    if(i!==3)rails.push([x+1.4,.065,ink],[x+1.47,.36,0x452a39],
      [x+1.53,.415,steel],[x+1.67,.415,0x452a39],[x+1.73,.36,ink],[x+1.8,.065,rose]);
  }
  rails.push([167.01,.1,ink],[167.09,1.26,0x522637],[167.31,1.26,ink],[167.37,-.04]);
  slide(b,l,path,rails,0x459bff);
  // Suport transversal sub cele cinci nervuri.
  for(const [z,y] of path.filter((_,i)=>i%5===0))b.box(ink,164,y-.127,z,6.45,.13,.11);
  b.box(ink,164,.124,100.1,6.76,.18,4.2);
  for(let i=0;i<4;i++){
    const x=161.6+i*1.6;
    b.box(red,x,.19,98.05,1.24,.088,.14);
    for(let j=0;j<3;j++)b.floor(j%2?0xa9d2ce:0x357272,x,.222,98.62+j*.33,1.03,.095);
  }
}

function rim(left,right,height,strips,c){
  const result=[[left-.14,-.07,c],[left-.12,height,c],[left+.04,height,c],[left+.12,0,strips[0]]];
  for(let j=1;j<strips.length;j++){
    result.push([left+.12+(right-left-.24)*j/strips.length,0,strips[j]]);
  }
  result.push([right-.12,0,c],[right-.04,height,c],[right+.12,height,c],[right+.14,-.07]);
  return result;
}

function chute(b,l,x,y,color,glint,run){
  const path=profile([[69,y,0],[70,y-.43,-.93],[76+run,3.54,-1.34],[78+run,1.52,-.58],
    [79.7+run,1.1,0],[81.3+run,1.62,.57]]);
  const section=[[x-1.11,-.05,ink],[x-1.09,.94,color],[x-.92,.94,color],
    [x-.87,.31,color],[x-.68,.035,color],[x+.68,.035,color],[x+.87,.31,color],
    [x+.92,.94,color],[x+1.09,.94,ink],[x+1.11,-.05]];
  slide(b,l,path,section,glint);
  for(const dx of [-.39,-.13,.13,.39]){
    for(let i=1;i<path.length;i++){
      const pt=(j,s)=>[x+dx+s*.026,path[j][1]+.051,path[j][0]];
      l.face(glint,pt(i-1,-1),pt(i,-1),pt(i,1),pt(i-1,1));
    }
  }
  // Coajă semicilindrică deschisă, cu inel frontal colorat.
  const mouth=(i,z,r)=>[x+r*Math.cos(i*tau/24),y+.88+r*Math.sin(i*tau/24),z];
  for(let i=0;i<12;i++){
    l.face(glint,mouth(i,69.01,.99),mouth(i,69.01,1.016),mouth(i+1,69.01,1.016),mouth(i+1,69.01,.99));
    b.face(color,mouth(i,67,1.08),mouth(i,69,1.08),mouth(i+1,69,1.08),mouth(i+1,67,1.08));
    b.face(color,mouth(i,69,.97),mouth(i,69,1.08),mouth(i+1,69,1.08),mouth(i+1,69,.97));
  }
  b.box(ink,x,y+1.16,66.94,2.52,2.34,.14);
  for(const s of sides)b.box(color,x+s,y+.45,68,.165,.92,2);
  b.box(color,x,.68,87.7+run,3.04,1.29,12.94);
  for(let i=0;i<9;i++){
    const z=82.3+run+i*1.35;
    b.beam(i%2?navy:0x263874,[x-1.51,1,z],[x+1.51,1,z],.69,8);
  }
}

// Canal turcoaz cu deschidere în buza cupei ridicate.
function bowl(b,l){
  const x=191.35,z=85;
  const path=profile([[69,12.2,0],[71,11.63,-.5],[78,5.25,-.68],[81.06,3.87,-.4]]);
  slide(b,l,path,rim(x-1.3,x+1.3,.97,[0x21e2cd],0x18b49c),0x51ffe0);
  const p=(j,r,y)=>[x+r*Math.cos(j*tau/24),y,z+r*Math.sin(j*tau/24)];
  const levels=[[.68,2.1],[2.5,2.69],[4.2,3.98],[4.45,4.7],[4.61,4.68],[4.36,3.86],[.68,1.94]];
  for(let j=0;j<24;j++){
    for(let k=1;k<levels.length;k++){
      if((j===17||j===18)&&k>=3&&k<=5)continue;
      const a=i=>p(i,...levels[k-1]),d=i=>p(i,...levels[k]);
      b.face(k===4?0x90f7eb:k>4?0x098485:0x15dac0,a(j),a(j+1),d(j+1),d(j));
    }
    if(j%4===0)b.beam(ink,p(j,2.5,.04),p(j,2.5,2.65),.14,5);
  }
}

function decks(b,l){
  const platforms=[[145.5,155.35,11.9],[155.35,160.55,12.3],[160.55,167.5,9.95],
    [167.5,172.6,14.4],[172.6,177,13.43],[177,186.64,13.8],[186.64,193.12,12.2]];
  for(const [a,d,y] of platforms){
    const w=d-a,x=(a+d)*.5;
    b.box(ink,x,y-.22,66.59,w,.42,4.8);
    for(const z of [64.3,68.7]){
      b.box(ink,a,(y+1.5)/2,z,.2,y+1.5,.2);
      b.beam(steel,[a,.14,z],[d,y-.35,z],.062);
      b.beam(steel,[a,y-.35,z],[d,.14,z],.062);
    }
    for(const h of [y+.58,y+1.43])b.box(ink,x,h,64.3,w,.08,.08);
    // Tije subțiri din două fețe în cruce, vizibile și din lateral.
    for(let i=0;i<w/.37;i++){
      const u=a+.07+i*.37;
      b.face(steel,[u-.024,y,64.3],[u+.024,y,64.3],[u+.024,y+1.44,64.3],[u-.024,y+1.44,64.3]);
      b.face(steel,[u,y,64.28],[u,y,64.32],[u,y+1.44,64.32],[u,y+1.44,64.28]);
    }
    if(a===155.35||a===160.55){
      for(const s of sides)b.box(ink,x+s*(w/2-.23),y+1.08,68.69,.2,2.16,.19);
      b.box(ink,x,y+2.17,68.69,w-.2,.67,.24);
      l.box(red,x,y+1.87,68.84,w-.61,.046,.054);
    }
  }
  for(const z of [64.3,68.7])b.box(ink,193.12,6.8,z,.2,13.6,.2);
  // Terasa laterală are două panouri albe în spate și o fâșie lungă la margine.
  for(const x of [132,141.55,145]){
    for(const z of [69.2,77.9,79.8,91.7]){
      b.box(steel,x,4.48,z,.19,8.96,.19);
      if(z===69.2||z===79.8)b.beam(ink,[x,.18,z],[x,4.1,z+(z===69.2?8.7:11.9)],.069);
    }
    for(const y of [5.1,5.4])b.box(steel,x,y,80,.075,.08,24);
  }
  b.box(ink,138.5,4.03,80,13.6,.32,24.5);
  for(const [z,d] of [[73.57,9],[85.57,12.4]]){
    b.box(ivory,136.72,8.92,z,9.75,.29,d);
    for(let j=0;j<6;j++)b.box(0xd1d2cd,136.72,9.09,z+d*((j+.5)/6-.5),9.7,.065,.09);
    for(const x of [133.7,138.9]){
      b.box(0x51382b,x,5.08,z,3.36,1.77,d-.27);
      l.box(0xffce84,x,5.89,z+d/2-.121,3.11,.062,.047);
    }
  }
  b.box(ivory,143.63,8.68,80,3.77,.27,24.5);
  for(let i=0;i<9;i++){
    const x=132.18+1.54*i;
    b.box(steel,x,4.84,92,.065,1.37,.066);
  }
  for(const y of [5.1,5.4])b.box(steel,138.5,y,92,13,.08,.08);
  for(let j=0;j<19;j++)b.box(ink,144.95,6.4,68.3+j*1.3,.076,4.43,.078);
}

export function flumes(b,l){
  function checks(a,d,h,light){
    const colors=Array.from({length:6},(_,j)=>i=>(Math.floor(i/2)+j)%2?ink:light);
    const section=rim(a,d,h,colors,ink);
    for(const p of section)p[1]+=.76*((2*p[0]-a-d)/(d-a))**2;
    return section;
  }
  slide(b,l,profile([[69,11.9,0],[77,9.42,-.33],[88,6.49,-.13],[93,6.27,0],[98,6.98,.25]]),
    checks(146.1,154.84,.85,yellow),0xafffcc);
  slide(b,l,profile([[69,12.3,0],[71,11.53,-.78],[81,2.74,-.32],[83,2.5,0],
    [87,3.65,0],[92,.64,0],[96,3.1,.62],[98,3.47,0]]),
    rim(155.75,159.88,.97,Array.from({length:12},(_,i)=>[red,rose,0xc4798c,0x824463][i%4]),red),magenta);
  waves(b,l);
  chute(b,l,171,14.4,red,0xffd483,1.4);
  chute(b,l,175.05,13.43,0x0674cf,0x99faff,0);
  slide(b,l,profile([[69,13.8,0],[71,12.95,-.81],[80,1.83,-.75],
    [84,.45,0],[89,4.05,1.32]]),checks(180.17,186.21,.72,ivory),0x3cffa7);
  bowl(b,l);
  decks(b,l);
}

// Volume elipsoidale cu poli închiși. Inelele înclinate au contur propriu,
// astfel încât rămân lizibile și privite de la nivelul pavajului.
function orb(b,color,x,y,z,r,depth=r,ring,tilt=.38){
  const n=r<1?8:10;
  const at=(i,j)=>{
    const a=tau*i/n,h=tau*j/10;
    return [x+r*Math.cos(a)*Math.cos(h),y+r*Math.sin(h),z+depth*Math.sin(a)*Math.cos(h)];
  };
  for(let i=0;i<n;i++){
    b.face(color,[x,y-r,z],at(i,-2),at(i+1,-2));
    b.face(color,[x,y+r,z],at(i+1,2),at(i,2));
    for(let j=-2;j<2;j++)b.face(color,at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j));
    if(ring){
      const p=(j,d)=>[x+1.23*r*Math.cos(tau*j/n),y+tilt*r*Math.cos(tau*j/n)+d*r,
        z+1.21*depth*Math.sin(tau*j/n)];
      b.face(ring,p(i,-.14),p(i,.14),p(i+1,.14),p(i+1,-.14));
      for(const s of sides)b.face(ring,[x,y+s*.14*r,z],p(i,s*.14),p(i+1,s*.14));
    }
  }
}

// Inele concentrice cu secțiune circulară, fără rosturi deschise pe boltă.
function arch(b,x,z,h,r,t,color,across=false){
  const point=(i,j)=>{
    const a=tau*i/24,u=tau*j/7;
    const d=(r+t*Math.cos(u))*Math.cos(a),e=t*Math.sin(u);
    return [x+(across?d:e),h+(r+t*Math.cos(u))*Math.sin(a),z+(across?e:d)];
  };
  for(let i=0;i<12;i++)for(let j=0;j<7;j++){
    b.face(color,point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1));
  }
  if(h>1.3)for(const s of sides){
    const p=y=>[x+(across?s*r:0),y,z+(across?0:s*r)];
    b.beam(color,p(.04),p(h+.04),t,8);
  }
}

function obstacles(b){
  // Două porticuri joase, o boltă verde și o sferă la capătul dinspre fântână.
  for(const z of [132.2,139.8]){
    for(const s of sides){
      const x=156+s*3.4;
      b.beam(ocean,[x,.9,z],[x,4.7,z],.83,8);
      b.beam(orange,[x,4.61,z],[156,5.78,z],.76,8,.76,true);
      b.beam(blue,[x,1.56,z],[x,1.56,z+3.1],.72,8);
    }
  }
  for(const z of [133.8,135.2,136.6])arch(b,158,z,1.62,3.54,.8,0x0cc698,true);
  orb(b,blue,158,6.51,134.25,1.72,1.72,magenta);
  for(const x of [146.1,151.7]){
    b.beam(0x07549b,[x,.12,143.63],[x,4.16,143.63],.56,8);
    orb(b,x===146.1?magenta:blue,x,4.69,143.63,.88,.88,x===146.1?cyan:green);
  }
  b.beam(ocean,[151,1,141],[151,3.78,141],1.2,8,.79);
  for(const s of sides){
    const p=i=>[151+s*(.2*i+.06*i*i),3.4+.68*i-.072*i*i,141-i*.24];
    for(let i=0;i<6;i++)b.beam(ocean,p(i),p(i+1),.59-i*.046,7,.55-i*.046);
    orb(b,s>0?yellow:magenta,...p(6),.61);
  }
  for(let j=0;j<5;j++)arch(b,164+2.06*j,135,1.12,2.18,.5,[blue,cyan,magenta,blue,yellow][j]);
  // Rampă în două culori cu palier în vârf.
  for(let i=0;i<10;i++){
    const x=172.9+i*.96,y=1.5+Math.min(i,7)*.48;
    b.beam(i%2?magenta:yellow,[x,y,129.8],[x,y,136.4],.64,8,.64,true);
    b.box(ocean,x,(y+.6)/2,133,.96,y-.6,6.42);
  }
  for(const z of [129.8,136.3]){
    for(let j=0;j<3;j++){
      const c=[blue,magenta,yellow][j];
      b.beam(c,[172.65,1.42+j*.64,z],[179.68,4.94+j*.64,z],.41,7);
      b.beam(c,[179.68,4.94+j*.64,z],[182.12,4.94+j*.64,z],.41,7,.41,true);
    }
  }
  for(let j=0;j<5;j++){
    const x=187+j*1.63,z=131+j*1.78;
    b.beam(j%2?cyan:magenta,[x,.94,z],[x+.61,4.26,z],.82,7,.69,true);
    orb(b,j%2?yellow:violet,x+.61,4.31,z,.73);
  }
  for(let j=0;j<5;j++)arch(b,198.4+1.16*j,135.9,4.76,5.92,.67,
    [yellow,magenta,ivory,ocean,green][j]);
  for(let j=0;j<4;j++)arch(b,205+j*1.82,139.8,1.14,2.63,.63,0x0ccb95);
  for(let j=0;j<7;j++){
    const x=204.2+j*1.31,y=7.21-j*.79;
    b.beam(j%2?magenta:ocean,[x,y,129.4],[x,y,135.6],.86,8,.86,true);
    b.box(blue,x,(y+.52)/2,132.5,1.31,y-.52,6.02);
  }
  orb(b,0x0bb489,204.7,7.9,132.5,1.42,1.42,orange);
  for(const s of sides){
    const x=210+1.46*s;
    b.beam(ocean,[x,1,129.36],[x,6.82-s*.84,129.36],.69,8);
    orb(b,s>0?yellow:magenta,x,6.82-s*.84,129.36,1.19);
  }
}

// Motiv propriu pentru panouri și turn. Stele cu patru raze inegale.
function sparkle(b,x,y,z,r,color){
  const at=i=>[x+r*Math.cos(i*tau/8)*(i%2?.28:1),y+1.3*r*Math.sin(i*tau/8)*(i%2?.28:1),z];
  for(let i=0;i<8;i+=2)b.face(color,[x,y,z],at(i-1),at(i),at(i+1));
}

function facade(b,l){
  // Panouri opace în trepte, întrerupte la intrare.
  const panels=[[146,166,3.9],[166,175,4.52],[175,183,7.25],[183,196,8.48],[196,214,5.52]];
  for(const [a,d,h] of panels){
    const open=a===175,base=open?4.7:.09;
    const z=a===146?127.3:145;
    // Fundalul violet din film, fără inscripții sau imagini imprimate.
    b.box(0x4c2b50,(a+d)/2,(h+base)/2,z,d-a,h-base,.28);
    for(const y of [base+.18,h-.27])b.box(steel,(a+d)/2,y,z+.17,d-a,.12,.17);
    const count=Math.floor((d-a)/2);
    for(let i=0;i<count;i++){
      const x=a+(i+.5)*(d-a)/count;
      const col=[cyan,magenta,0x7691ff,yellow][i%4];
      const y=base+.44+(h-base-1.6)*(.49+.45*Math.sin(i*1.34));
      if(open)continue;
      if(a===183||a===196){
        const curve=(u,r)=>[u,h*.5+.2*h*Math.sin((u-a)*.49)+r,z+.16];
        const from=a+i*(d-a)/count,to=from+(d-a)/count;
        for(let j=0;j<3;j++){
          const r=(j-1)*.43;
          b.face([magenta,0x732f80,cyan][j],curve(from,r),curve(to,r),curve(to,r+.31),curve(from,r+.31));
        }
        sparkle(l,x,h*(i%2?.22:.78),z+.2,.19+i%3*.08,col);
      }else b.beam(col,[x-.75,y,z+.23],[x+.63,y+1,z+.23],.22,5,.22,true);
      b.beam(ink,[x,.1,z+1.21],[x,h-.15,z+.16],.068);
      b.box(steel,x,.16,z+1.21,.68,.26,.42);
    }
  }
  for(const s of sides){
    const x=179+s*3.56;
    b.box(navy,x,2.4,145,.88,4.79,1.1);
    for(let j=0;j<3;j++)b.box([blue,magenta,yellow][j],x,3.81+j*.61,145.53,1.1,.57,.46);
    l.box(cyan,x-s*.41,2.49,145.64,.1,4.4,.11);
    orb(b,yellow,179+2.94*s,7.54,144.51,1.18);
  }
  // Rampă de acces sub grinda portalului.
  b.face(ocean,[175.91,.042,148.5],[182.09,.042,148.5],[182.09,1.05,144],[175.91,1.05,144]);
  for(const x of [175.91,182.09]){
    b.face(blue,[x,.042,148.5],[x,1.05,144],[x,.042,144]);
    b.beam(cyan,[x,.31,148.34],[x,1.28,144],.24,7,.24,true);
  }
  for(let j=0;j<12;j++)l.box(j%2?yellow:magenta,175.97+j*.55,5.76,145.36,.27,.39+.66*Math.cos(j*.55)**2,.09);
  for(const [x,c] of [[186.2,ocean],[192.34,yellow]]){
    b.beam(navy,[x,1,143.2],[x,9.52,143.2],1.21,8);
    orb(b,c,x,9.62,143.2,1.53,1.53,c===yellow?blue:undefined);
  }
  // Al doilea portal, în adâncime, și dungi în V la capăt.
  for(let i=0;i<4;i++)arch(b,185.3,121.8+i*1.76,6.11,3.9,1.13,[0x8687d6,ivory,0x6184e1,blue][i],true);
  b.face(ocean,[182.62,1.05,128],[187.98,1.05,128],[187.98,.042,121],[182.62,.042,121]);
  for(let j=0;j<7;j++){
    const y=.42+j*.76;
    b.beam(j%2?ivory:blue,[214,y,144],[214,y-1.9*j/7,136],.41,7);
    b.beam(j%2?ivory:blue,[214,y-1.9*j/7,136],[214,y,128],.41,7);
  }
  // Chioșc de colț, tejghea și copertină.
  b.box(magenta,218.5,1.74,137,6,3.4,4.7);
  b.box(ink,218.5,4.9,137,6.45,.38,5.15);
  b.box(navy,218.5,1.25,140,6.1,2.37,1.42);
  b.box(ocean,218.5,2.52,140,6.2,.17,1.65);
  for(const x of [215.62,221.38])b.box(ink,x,3.55,139.32,.19,2.43,.2);
  l.box(0xff3ab1,218.5,4.69,139.55,6,.086,.14);
}

function rodeo(b,x,z){
  const purple=0x9322ae;
  b.box(0x822779,x,.44,z,9.42,.8,8.14);
  for(let j=0;j<10;j++){
    const u=x-3.78+j*.84;
    b.beam(0xffac43,[u,.77,z-3.26],[u,.77,z+3.26],.47,8);
  }
  for(const s of sides){
    for(let j=0;j<6;j++){
      const u=x-4.5+j*1.5;
      b.beam(j%2?yellow:purple,[u,1.28,z+s*3.43],[u+1.5,1.28,z+s*3.43],.86,8,.86,j===0||j===5);
    }
    for(let j=0;j<5;j++){
      const v=z-3.5+j*1.4;
      b.beam(j%2?yellow:purple,[x+s*4,1.28,v],[x+s*4,1.28,v+1.4],.85,8,.85,j===0||j===4);
    }
  }
  // Spătar arcuit cu benzi de culoare.
  const arc=(i,r,off)=>[x-4+off,1.9+r*.79*Math.sin(tau*i/28),z+r*Math.cos(tau*i/28)];
  for(let i=0;i<14;i++){
    b.face(violet,arc(i,3.38,0),arc(i+1,3.38,0),[x-4,1.9,z]);
    for(let j=0;j<3;j++){
      const p=k=>arc(k,2.69+j*.31,.06);
      b.beam([magenta,cyan,yellow][j],p(i),p(i+1),.164,5);
    }
  }
  b.beam(orange,[x,.98,z],[x,1.68,z],.48,7);
  b.beam(0x271724,[x-1.25,2.05,z],[x+.89,2.05,z],.68,9,.55,true);
  orb(b,ink,x+1.12,2.15,z,.65);
  for(const s of sides)b.beam(ivory,[x+1.26,2.21,z+s*.4],[x+1.52,2.63,z+s*.96],.18,7,.026);
}

function inflatables(b,l){
  b.box(navy,180,.55,136,68,1,16);
  for(let j=0;j<6;j++){
    const c=[navy,ocean,magenta,ocean,magenta,ocean][j],y=.37+.61*j;
    b.beam(c,[146,y,128],[146,y,144],.34,8,.34,true);
    for(const [a,d,z] of [[146,182.56,128.31],[188.04,214,128.31],[146,175.38,143.69],[182.62,214,143.69]]){
      b.beam(c,[a,y,z],[d,y,z],.34,8,.34,true);
    }
  }
  obstacles(b);
  facade(b,l);
  for(const z of [100,111])rodeo(b,214,z);
}

function climb(b,l){
  // Două fețe cu prize inelare, două fețe cu trasee rectilinii.
  b.box(navy,200,6.6,111,4.4,13.2,4.4);
  for(let i=0;i<4;i++){
    for(const m of [b,l])m.frame(200-pivot[0],111-pivot[1],i*tau/4);
    const planets=i%2===0;
    for(let j=0;j<5;j++){
      const y=.18+j*2.45;
      const col=planets?[0x211448,0x45377f,0x56408e,0x404787,0x23356c,0x123762]:
        [0x076571,0x129382,0x13b094,0x33b4b1,0x54b1ae,0x3e858c];
      b.face([col[j],col[j],col[j+1],col[j+1]],[-1.78,y,2.25],[1.78,y,2.25],
        [1.78,y+2.45,2.25],[-1.78,y+2.45,2.25]);
    }
    for(const s of sides){
      l.box(cyan,1.8*s,6.15,2.24,.058,12.17,.056);
      b.box(steel,1.99*s,6.27,2.27,.06,12.54,.1);
    }
    if(planets){
      const route=j=>[.67*Math.sin(j*2.47),.47+j*1.03,2.27];
      const types=[[orange,0xffbb39,.37],[0x422184,0xb675dc,.36],
        [0x092876,cyan,.49],[orange,0xffbb39,.46]];
      const sequence=[0,1,0,3,1,2,0,3,1,2,0];
      for(let j=0;j<sequence.length;j++){
        b.beam(0xbde9ef,route(j),route(j+1),.033);
        const s=j%2?-1:1,x=s*.96,y=1+j*.99;
        const [c,ring,r]=types[sequence[j]];
        orb(b,c,x,y,2.26,r,.35,ring,s*.58);
        sparkle(b,-s*1.41,y+.14,2.273,j%3===0?.139:.079,ivory);
        const [u,v]=route(j);
        b.beam(0x302254,[u,v,2.26],[u,v,2.5],.178,7,.145,true);
      }
    }else{
      for(let j=0;j<11;j++){
        const s=j%2?-1:1,y=.62+j*1.03;
        b.box(ink,-s*.34,y,2.29,2.74,.104,.11);
        b.box(orange,-s*.34,y+.058,2.36,2.74,.054,.042);
        b.box(ink,-s*1.09,y+.32,2.29,.1,.56,.11);
        for(const x of [-.68,.64])b.beam(j%2?violet:yellow,[x,y+.5,2.25],[x,y+.5,2.48],.158,7,.121,true);
      }
    }
    // Cablul coboară în fața prizelor. Coroana rămâne deschisă în centru.
    b.beam(ink,[0,.47,2.81],[0,12.44,2.81],.024);
    b.box(ink,0,12.48,2.52,.46,.32,.78);
    b.box(0x292a37,0,13.18,2.46,5.51,1.67,.59);
    l.box(0x93dfff,0,13.97,2.77,5.43,.081,.13);
    for(let j=0;j<7;j++)l.box(0x93dfff,1.65-j*.55,13.17,2.77,.27,.15+.58*Math.sin(j*.92)**2,.09);
    b.box(0x51207a,0,.24,3.4,4,.48,2.39);
    for(const s of sides)for(let j=0;j<6;j++){
      const z=2.36+j*.38;
      b.beam(j%2?ink:yellow,[s*1.71,.49,z],[s*1.97,.49,z+.16],.067);
    }
  }
  reset(b,l);
}

export function playground(parent,mat){
  const b=new Batch(),l=new Batch(),shadow=new Batch(),glow=new Batch(),gloss=new Batch();
  reset(b,l,shadow,glow,gloss);
  inflatables(b,l);
  shadeCourt(b,l,shadow,glow);
  flumes(gloss,l);
  climb(b,l);
  for(const [x,z,w,d] of [[180,136,78,26],[200,111,15,14],[214,105,14,24],[164,83,60,40]]){
    shadow.floor(0x010108,x,.078,z,w,d);
    glow.floor(magenta,x,.084,z+3,w*.88,d);
  }
  mesh(parent,'Traseu gonflabil și turn de escaladă',b,mat.solid).castShadow=true;
  mesh(parent,'Piste și rampe',gloss,mat.enamel??mat.solid).castShadow=true;
  mesh(parent,'Contururi și prize',l,mat.lamp);
  mesh(parent,'Contact',shadow,mat.contact);
  mesh(parent,'Reflexii pe pavaj',glow,mat.reflected);
}

// Umbrare cu pânze ușor concave și tiranți. Plăcile de sol nu se exportă.
export function shadeCourt(b,l,shadow,glow){
  for(const [x,z] of [[144,111],[176,112],[187,160],[223,155],[229,110],[159,173],[199,80]]){
    const p=(i,r,y)=>[x+r*Math.cos(i*tau/6),y,z+r*Math.sin(i*tau/6)];
    b.beam(0xf6f5ea,[x,.04,z],[x,4.69,z],.41,8,.93,true);
    b.beam(steel,[x,4.7,z],[x,5,z],.96,8,.96,true);
    for(let i=0;i<6;i++){
      const c=p(i+.5,.89,4.8),u=p(i,5,7.88),v=p(i+1,5,7.88);
      const mid=p(i+.5,3.01,6.12);
      for(const end of [u,v]){
        b.beam(0xb7bdc2,c,end,.074,5);
        b.beam(steel,p(i+.5,.82,5.9),end,.042);
      }
      b.beam(steel,c,p(i+.5,.82,5.9),.064);
      const sail=i%2?0xffead3:0xf8e2b7;
      b.face(sail,c,u,mid);b.face(sail,c,mid,v);
      for(let j=0;j<4;j++){
        const edge=j=>u.map((a,k)=>a+(v[k]-a)*j/4-(k===1?.4*Math.sin(j*Math.PI/4):0));
        b.face(sail,mid,edge(j),edge(j+1));
      }
      l.beam(0xffbf6a,p(i,.99,4.65),p(i+1,.99,4.65),.058);
    }
    shadow.floor(0x000005,x,.084,z,10,10);
    glow.floor(0xffae41,x,.094,z,13,13);
  }
  // Insule triunghiulare în afara traseelor de mers.
  for(const [x,z,w,d] of [[135,154,26,23],[190,94,10,7],[210,160,17,18],[137,119,18,6]]){
    const p=[x,.29,z],q=[x+w,.29,z+d],r=[x,.29,z+d];
    b.face(0x426330,p,q,r);
    for(const [a,c] of [[p,q],[q,r],[r,p]]){
      const bottom=v=>[v[0],.04,v[2]];
      b.face(steel,a,c,bottom(c),bottom(a));b.beam(0xb5b7ac,a,c,.067);
    }
    for(let i=0;i<28;i++){
      const u=.1+.8*((i*.618)%1),v=.06+.87*u*((i*.347)%1);
      const a=x+w*v,c=z+d*u,h=i%8===0?4.7:.6+.58*Math.sin(i*18)**2;
      if(h>4)b.beam(0x593824,[a,.25,c],[a,h,c],.12,6,.081);
      for(let j=0;j<6;j++){
        const ang=j*tau/6+i,s=h>4?2:1;
        b.face([0x44662b,0x699534,0x274716],[a,h+.6*s,c],
          [a+s*Math.cos(ang),h-.23*s,c+s*Math.sin(ang)],
          [a+s*Math.cos(ang+.89),h-.1*s,c+s*Math.sin(ang+.89)]);
      }
      if(i%8===0)l.box(0xffdb94,a,.45,c,.24,.31,.25);
    }
  }
}
