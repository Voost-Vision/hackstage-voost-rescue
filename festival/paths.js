import {bearing} from './geo.js';
import {Vector3,CatmullRomCurve3,MathUtils} from 'three';
export const views={
  'Survol':[-341,172,-301,-15,2,7,49],
  'Scenă':[-190,17,-6,-137,14,140,48],
  'Arenă':[29,8,66,56,11,152,50],
  'Roată':[-68,14,-37,-149,18,-77,46],
  'Alee':[39,1.7,-41,42,3,-95,64],
  'Portal':[-60.5,2.1,-102,-50,5,-83,54],
  'Nord':[Math.sin(bearing*Math.PI/180),574,Math.cos(bearing*Math.PI/180),0,0,0,50]
};
export const tour=[
  [352,156,-227,-43,10,-16,48],
  [200,119,-227,-75,13,16,50],
  [6,88,-156,-106,20,60,54],
  [-88,68,-65,-150,22,121,55],
  [-126,39,12,-139,19,141,54],
  [-164,20,65,-138,15,144,61]
];
export const walk=[
  [43,1.7,-86,43,3,-44,61],
  [42,1.74,-70,45,2,-30,59],
  [41,1.72,-52,49,3,-29,60],
  [43,1.72,-33,81,3,-29,57]
];
export function pathAt(steps,t) {
  if(steps.length<2)return steps[0];
  const q=MathUtils.clamp(t,0,1);
  // A single spline parameter keeps the gaze and the eye in sync at keyframes.
  const part=k=>new CatmullRomCurve3(steps.map(a=>new Vector3().fromArray(a,k)),false,'centripetal').getPoint(q).toArray();
  const i=Math.min(steps.length-2,Math.floor(q*(steps.length-1)));
  const p=part(0);
  p[1]=Math.max(.5,p[1]);
  return [...p,...part(3),MathUtils.lerp(steps[i][6],steps[i+1][6],q*(steps.length-1)-i)];
}
