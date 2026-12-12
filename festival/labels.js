import {Vector3} from 'three';

// Etichetele urmăresc pivotul editabil. Folosim un singur lot de citiri
// de layout, fără a traversa geometria sau a o include în fotografia finală.
const sites=[
  ['main-1',31,'main','Beach, Please!'],
  ['arena-0',28,'arena','Arena'],
  ['arena-4',18,'essence','Essence','central','Scena Centrală'],
  ['street-22',9,'comedie','The Fool'],
  ['rides-7',8,'planete','Planete','planete','Planete',57,5],
  ['edge-1',10,'berarie','Berăria'],
  ['commons-8',8,'bus','The Bus'],
  ['commons-9',9,'eclipse','Eclipse'],
  ['commons-10',7,'mitroi','Mitroi'],
  ['street-23',7,'piateta','Piațeta'],
  ['rides-0',23,'roata','Roată'],
  ['rides-6',8,'jocuri','Hype Play'],
  ['commons-2',4,'camping','Camping'],
  ['edge-2',4,'parcare','Parcare']
];

export function markers(canvas,entries,visit) {
  const panel=document.getElementById('markers'),toggle=document.getElementById('names');
  const points=sites.map(([key,height,festival,title,park=festival,alternate=title,dx=0,dz=0])=>{
    const item=entries.find(e=>e.key===key);
    const button=document.createElement('button');
    button.onclick=()=>visit(button.value);
    panel.append(button);
    return {item,button,height,festival,title,park,alternate,dx,dz};
  });
  const point=new Vector3();
  let active=false;
  function show(visible){
    active=visible;
    panel.hidden=!active;
    toggle.setAttribute('aria-pressed',String(active));
  }
  toggle.onclick=()=>show(!active);
  function paint({camera,edition}){
    if(!active||document.body.classList.contains('clean'))return;
    const w=canvas.clientWidth,h=canvas.clientHeight,placed=[];
    for(const {item,button,height,festival,title,park,alternate,dx,dz} of points){
      let visible=!!item;
      for(let node=item?.node;node;node=node.parent)if(!node.visible)visible=false;
      if(visible){
        item.node.localToWorld(point.set(dx,0,dz));
        point.y+=height;
        point.project(camera);
        const x=(1+point.x)*w/2,y=(1-point.y)*h/2;
        const text=edition==='park'?alternate:title,half=12+text.length*3.5;
        visible=point.z>=-1 && point.z<=1 && x>half && x<w-half && y>42 && y<h-130 &&
          !(y<132&&x-half<360) && !(y<90&&x+half>w-229) &&
          placed.every(([a,b,c])=>Math.abs(x-a)>half+c+3||Math.abs(y-b)>33);
        if(visible){
          if(button.textContent!==text)button.textContent=text;
          button.value=edition==='park'?park:festival;
          button.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px) translate(-50%,-100%)';
          placed.push([x,y,half]);
        }
      }
      button.hidden=!visible;
    }
  }
  return {show,paint};
}
