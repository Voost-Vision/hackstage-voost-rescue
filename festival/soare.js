import {bearing} from './geo.js';
import profiles from './analiza/apus.json' with {type:'json'};

// Șase citiri în grila locală. Unghiul umbrei este măsurat dinspre +X spre +Z.
// Azimutul se raportează la nord. Elevația rămâne un parametru de regie.
const angles=Object.values(profiles).map(p=>p.angle).sort((a,b)=>a-b);
export const sunsetAzimuth=bearing+270+(angles[2]+angles[3])/2;
export function sunPosition(night,rotation=0){
  const n=Math.max(0,Math.min(1,night));
  const f=(a,b,c)=>n<.45?a+(b-a)*n/.45:b+(c-b)*(n-.45)/.55;
  const azimuth=f(138.65,sunsetAzimuth,310)+rotation;
  const height=f(60.16,8.7,-14.32);
  const a=(azimuth-bearing)*Math.PI/180,e=height*Math.PI/180;
  const x=Math.sin(a)*Math.cos(e),y=Math.sin(e),z=-Math.cos(a)*Math.cos(e);
  return {x,y,z,azimuth:(azimuth+720)%360,height};
}
