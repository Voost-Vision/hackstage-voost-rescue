// Plan local al platoului, apoi aproximare tangentă. Vezi SURSE.md pentru incertitudini.
const site={lat:43.9618116,lon:28.645624};
const en=([lat,lon])=>[(lon-site.lon)*80270,(lat-site.lat)*111110];
const a=en([43.9653407216,28.6472065953]);
const b=[-32.6700116,12.3130364];
const direction=Math.atan2(a[0]-b[0],a[1]-b[1]);
const sin=Math.sin(direction),cos=Math.cos(direction);
export const bearing=direction*180/Math.PI;
export const referenceLength=Math.hypot(a[0]-b[0],a[1]-b[1]);
export function coordinates(x,z){
  const east=(a[0]+b[0])/2+(x-260)*cos-z*sin;
  const north=(a[1]+b[1])/2-(x-260)*sin-z*cos;
  return {lat:site.lat+north/111110,lon:site.lon+east/80270};
}
