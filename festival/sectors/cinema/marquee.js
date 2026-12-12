import {ShapeUtils,Vector2} from 'three';

// Litere geometrice proprii pe un caroiaj de zece unități înălțime.
// Primul contur e exterior, celelalte sunt goluri.
const letters={
  C:[10,[[2,0],[8,0],[10,2],[10,4],[7,4],[7,2.5],[3,2.5],[3,7.5],[7,7.5],[7,6],[10,6],[10,8],[8,10],[2,10],[0,8],[0,2]]],
  I:[3,[[0,0],[3,0],[3,10],[0,10]]],
  N:[10,[[0,0],[3,0],[3,5.4],[7,0],[10,0],[10,10],[7,10],[7,4.6],[3,10],[0,10]]],
  E:[9,[[0,0],[9,0],[9,2.4],[3,2.4],[3,3.8],[8,3.8],[8,6.2],[3,6.2],[3,7.6],[9,7.6],[9,10],[0,10]]],
  M:[12,[[0,0],[3,0],[3,5.6],[5.3,2.7],[6.7,2.7],[9,5.6],[9,0],[12,0],[12,10],[9,10],[6,6],[3,10],[0,10]]],
  A:[11,[[0,0],[3,0],[3.6,2],[7.4,2],[8,0],[11,0],[7.5,10],[3.5,10]],[[4.2,4.5],[5.5,8],[6.8,4.5]]],
  R:[10,[[0,0],[3,0],[3,3],[5,3],[6.7,0],[10,0],[8,3.3],[9.6,5],[9.6,8],[7.6,10],[0,10]],
    [[3,5.4],[3,7.6],[6.5,7.6],[6.5,5.4]]],
  L:[9,[[0,0],[9,0],[9,2.7],[3,2.7],[3,10],[0,10]]],
  B:[10,[[0,0],[8,0],[10,2],[10,4],[8.6,5.2],[9.7,6.3],[9.7,8],[7.7,10],[0,10]],
    [[3,2.2],[3,3.9],[6.7,3.9],[6.7,2.2]],[[3,6.1],[3,7.8],[6.5,7.8],[6.5,6.1]]]
};

function sign(lit,point){
  const words='CINEMA ÎN AER LIBER';
  const glyph=c=>letters[c==='Î'?'I':c];
  const advance=c=>c===' '?5:glyph(c)[0]+2;
  const scale=30.8/([...words].reduce((n,c)=>n+advance(c),0)-2);
  let s=-15.4;
  function ink(outline,...holes){
    const vector=path=>path.map(([x,y])=>new Vector2(x,y));
    const triangles=ShapeUtils.triangulateShape(vector(outline),holes.map(vector));
    const vertices=[outline,...holes].flat().map(([x,y])=>point(s+x*scale,8.735+y*.139,.147));
    for(const [a,b,c] of triangles)lit.face(0xad0629,vertices[a],vertices[b],vertices[c]);
  }
  for(const c of words){
    if(c!==' ')ink(...glyph(c).slice(1));
    if(c==='Î')ink([[-1.4,10.5],[.2,10.5],[1.5,11.1],[2.8,10.5],[4.4,10.5],[2.6,11.7],[.4,11.7]]);
    s+=advance(c)*scale;
  }
}

export function marquee(lit,point,width,crown,top){
  // Cele două șine albastre încadrează o bandă opalină retrasă în casetă.
  const profile=[
    [crown,.04,0x231455],[8.31,.109,0x0b40bf],[8.42,.13,0x3e97ed],[8.52,.10,0x0741bb],
    [8.64,.07,0x614ab5],[8.93,.07,0xba659b],[9.46,.07,0xcfc0df],
    [9.94,.07,0xbd6c99],[10.38,.07,0x694aba],[10.45,.105,0x023abc],
    [10.60,.12,0x177cea],[top,.09,0x12348c]
  ];
  for(let i=0;i<24;i++){
    const l=width*(i/24-.5),r=l+width/24;
    for(let j=1;j<profile.length;j++){
      const [y,d,c]=profile[j-1], [h,e,k]=profile[j];
      lit.face([c,c,k,k],point(l,y,d),point(r,y,d),point(r,h,e),point(l,h,e));
    }
  }
  sign(lit,point);
}
