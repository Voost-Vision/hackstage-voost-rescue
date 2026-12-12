import {bearing} from './geo.js';
import {Vector3,CatmullRomCurve3,MathUtils} from 'three';
export const views={
  'Survol':[-341,172,-301,-15,2,7,49],
  'Scenă':[-190,17,-6,-137,14,140,48],
  'Arenă':[29,8,66,56,11,152,50],
  'Roată':[-68,14,-37,-149,18,-77,46],
  'Alee':[95,1.7,-28,78,2.47,-37.4,53],
  'Sport':[-31,18,-48,-51,0,-72,54],
  'Portal':[-60.5,2.1,-102,-50,5,-83,54],
  'Litoral':[-422,282,260,5,0,-12,48],
  'Nord':[Math.sin(bearing*Math.PI/180),740,Math.cos(bearing*Math.PI/180),0,0,0,50]
};
export const tour=[
  [676,216,-161,-37,6,-45,46],
  [315,148,-224,-51,9,-14,48],
  [6,88,-156,-106,20,60,54],
  [-88,68,-65,-150,22,121,55],
  [-126,39,12,-139,19,141,54],
  [-164,20,65,-138,15,144,61]
];
export const walk=[
  [102,1.7,-29,82,2.7,-35,58],
  [94,1.71,-29,77,2.5,-37,55],
  [86,1.69,-29,67,2.6,-36,53],
  [78,1.70,-29,55,2.7,-32,56]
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
