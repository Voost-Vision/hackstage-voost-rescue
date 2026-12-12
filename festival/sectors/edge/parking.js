import { Batch, mesh, nearby, pose, repeat, tau } from './geometry.js';

const palette = [
  0xe9e5d7,0xbec5c8,0x596573,0xc3b9ab,0x42546c,0x668086,0x324452,
  0xe9e7df,0x374047,0xae4940,0x285578,0xd29654,0x546859,0x7d3940,
];

// Width runs across X. The hood faces +Z. One shared belt line joins the
// side glass to the body, even when the roof line changes between profiles.
function vehicle(group, m, cars, wagon) {
  const body = new Batch(), trim = new Batch(), lamps = new Batch();
  const back = wagon ? -1.94 : -1.52;
  const roof = wagon ? 1.64 : 1.44;
  const tail = wagon ? -1.63 : -0.83;
  const glass = [0x273b4d,0x273b4d,0x658495,0x658495];
  const side = [0x393e47,0x454954,0xe6e3da,0xe6e3da];
  const name = wagon ? 'Familiale' : 'Berline';
  body.floor(0xffffff,0,roof,(tail+0.58)/2,1.42,0.58-tail);
  for (const s of [-1,1]) {
    const z = s > 0 ? 1.38 : back, end = s*2.15, ridge = s > 0 ? 0.58 : tail;
    body.face(glass,[-0.88,0.94,z],[0.88,0.94,z],[0.71,roof,ridge],[-0.71,roof,ridge]);
    const shoulder = s > 0 ? 0.776 : 0.86;
    body.face(0xe4e5e3,[-0.88,0.94,z],[0.88,0.94,z],[0.839,shoulder,end],[-0.839,shoulder,end]);
    body.face(side,[-0.81,0.08,end],[0.81,0.08,end],[0.839,shoulder,end],[-0.839,shoulder,end]);
    const a = 0.88*s, b = 0.81*s;
    body.face(glass,[a,0.94,back],[a,0.94,1.38],[s*0.71,roof,0.58],[s*0.71,roof,tail]);
    body.face(side,[b,0.08,-2.15],[b,0.08,2.15],[a,0.94,1.38],[a,0.94,back]);
    body.face([side[1],side[2],side[2]],[b,0.08,2.15],[0.839*s,0.776,2.15],[a,0.94,1.38]);
    body.face([side[0],side[2],side[2]],[b,0.08,-2.15],[0.839*s,0.86,-2.15],[a,0.94,back]);
    trim.face(0x252731,[b,0.02,-1.47],[b,0.02,1.47],[0.84*s,0.23,1.8],[0.84*s,0.23,-1.8]);
    // Roof pillars, mirror, sills and lamps are confined to close passes.
    const dark = 0x18202b;
    for (const [low,high] of [[back,tail],[-0.1,-0.1],[1.38,0.58]]) {
      trim.beam(dark,[0.89*s,0.94,low],[0.715*s,roof,high],0.044);
    }
    trim.beam(0x89969a,[0.89*s,0.936,back],[0.89*s,0.936,1.38],0.022);
    trim.box(dark,s*0.94,1.016,0.98,0.215,0.108,0.15);
    for (const z of [-0.35,0.76]) trim.box(0x9ca5a5,s*0.877,0.845,z,0.031,0.036,0.165);
    lamps.face(0xdef0f5,[s*0.44,0.59,2.16],[s*0.8,0.61,2.16],[s*0.82,0.751,2.16],[s*0.38,0.73,2.16]);
    lamps.face(0xc03727,[s*0.48,0.6,-2.16],[s*0.8,0.56,-2.16],[s*0.82,0.79,-2.16],[s*0.44,0.77,-2.16]);
    lamps.face(dark,[-0.39,0.29,s*2.16],[0.39,0.29,s*2.16],[0.48,0.56,s*2.16],[-0.48,0.56,s*2.16]);
    for (const z of [-1.4,1.4]) {
      const axle = (r,a,w) => [w*s,0.318 + Math.cos(a)*r,z + Math.sin(a)*r];
      for (let i = 0; i < 10; i++) {
        const a = i*tau/10, b = (i+1)*tau/10;
        trim.face(0x181b1e,axle(0.318,a,0.76),axle(0.318,a,0.929),axle(0.318,b,0.929),axle(0.318,b,0.76));
        trim.face(0x24262a,axle(0.318,a,0.929),axle(0.198,a,0.935),axle(0.198,b,0.935),axle(0.318,b,0.929));
        trim.face(i%2 ? 0xb5b7b3 : 0x677278,axle(0.198,a,0.935),axle(0,0,0.951),axle(0.198,b,0.935));
      }
    }
  }
  repeat(group,name,body,m.paint,cars);
  const mid = nearby(group,name+' · faruri și grile',lamps,m.solid,cars,52,80);
  const close = nearby(group,name+' · jante și geamuri',trim,m.solid,cars,23,24);
  return (eye,high) => { mid(eye,high); close(eye,high); };
}

export function parking(group, m, rng) {
  const ground = new Batch(), paint = new Batch(), poles = new Batch();
  const lenses = new Batch(), light = new Batch(), contact = new Batch();
  const compact = [], wagons = [];
  ground.floor(0x635f59,0,0.023,0,430,132,5.6);
  for (const center of [-154,-52,52,154]) {
    for (let bank = 0; bank < 6; bank++) {
      const z = (bank-2.5)*20.5;
      paint.floor(0xbfb28d,center,0.027,z,89.6,0.1);
      // A paired row, a full driving aisle, and irregular empty spaces.
      const fill = 0.37 + 0.055*bank + rng()*0.09;
      let available = 64, remaining = Math.round(fill*available);
      for (let i = 0; i <= 32; i++) {
        paint.floor(0xb8b3a5,center+(i-16)*2.8,0.028,z,0.075,10.38);
        if (!i) continue;
        for (const side of [-1,1]) {
          const occupy = rng() < remaining/available;
          available--;
          if (!occupy) continue;
          remaining--;
          const x = center+(i-16.5)*2.8 + (rng()-0.5)*0.32;
          const depth = z+side*2.67+(rng()-0.5)*0.29;
          const yaw = (rng()<0.75 ? -side : side) > 0 ? 0 : Math.PI;
          const long = (rng()+i*0.618)%1 < 0.36;
          const scale = 0.91+rng()*0.15;
          const color = palette[Math.floor(rng()*palette.length)];
          const car = pose(x,0.025,depth,yaw+(rng()-0.5)*0.1,scale,scale,scale*(long ? 1.06 : 1),color);
          (long ? wagons : compact).push(car);
          contact.floor(0xffffff,x,0.035,depth,3.83*scale,7.36*scale);
        }
      }
    }
  }
  for (const x of [-205,-103,0,103,205]) for (const row of [-1,0,1]) {
    const z = row*41;
    poles.box(0xb5ac96,x,0.124,z,1.92,0.2,10.4,false);
    poles.box(0x6a685a,x,0.231,z,1.55,0.03,9.96,false);
    for (const s of [-1,1]) {
      poles.beam(0x697649,[x,0.22,z+s*2.7],[x,0.76,z+s*2.7],0.7,6,0.18);
      poles.beam(0x84914e,[x,0.22,z+s*3.6],[x,0.94,z+s*3.6],0.61,6,0.064);
    }
    poles.beam(0x404a4e,[x,0.23,z],[x,9.3,z],0.137,6,0.073);
    for (const s of [-1,1]) {
      poles.beam(0x626e70,[x,8.35,z],[x+1.62*s,9.37,z],0.069);
      poles.box(0x3e4949,x+s*1.71,9.37,z,0.87,0.17,0.54);
      lenses.box(0xffe1ae,x+s*1.71,9.282,z,0.8,0.08,0.49);
      light.floor(0xffc883,x+s*4.4,0.041,z,20,20);
    }
    contact.floor(0xffffff,x,0.034,z,4.7,17.4);
  }
  mesh(group,'Platformă minerală',ground,m.paving);
  mesh(group,'Marcaje de staționare',paint,m.leaf);
  mesh(group,'Insule și stâlpi',poles,m.solid);
  mesh(group,'Corpuri duble',lenses,m.lit);
  mesh(group,'Parcare · lumină pe sol',light,m.glow);
  mesh(group,'Parcare · contact',contact,m.shade);
  const a = vehicle(group,m,compact,false), b = vehicle(group,m,wagons,true);
  return (eye,high) => { a(eye,high); b(eye,high); };
}
