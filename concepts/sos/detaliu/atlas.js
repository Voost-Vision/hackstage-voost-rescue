"use strict";

// Plan topografic fictiv. Ambele scări se desenează în același sistem local de metri.
globalThis.Atlas = (() => {
  const TAU = Math.PI * 2;
  const ways = [
    [9, "M-108 -6 Q-55 1 0 0 C22 0 31 16 53 12 S93 10 151 36"],
    [10, "M-15 115 Q-9 49 9 18 T16 -25 L15 -98"],
    [6, "M-85 68 C-29 46 -20 16 8 15 S38 31 53 84"],
    [5, "M-82 29 C-37 18 -48 -37 -5 -40 S42 -38 48 -20 Q56 -1 34 9"],
    [4, "M-75 -69 Q-21 -31 -22 -12 Q-20 1 -11 9 L-1 16"],
    [4.5, "M35 10 Q44 8 43 -9 Q42 -23 20 -21 Q-20 -19 -42 6"],
    [4, "M-72 74 Q0 32 33 42 Q81 60 136 47"],
    [5, "M104 -84 C111 -18 66 -21 74 34 L80 106"],
    [3, "M-9 43 Q-38 39 -56 21 T-79 -38"],
    [4, "M-24 109 Q-47 50 -75 32 L-102 -22"],
    [4, "M104 79 Q96 11 109 -23 L88 -85"],
    [3, "M-68 5 Q-53 -20 -10 -10 Q-2 -8 0 0"]
  ].map(([width, data]) => ({ width, path: new Path2D(data) }));
  const river = new Path2D("M53 -98 C105 -46 71 -28 60 -1 S26 32 80 75 L101 116");
  const plazas = [
    [16,-19,18,11], [-22,-10,8,6], [1,0,9,7], [-8,27,15,10],
    [16,8,15,11], [33,-6,9,6], [-47,14,9,6], [-36,-29,9,6], [89,1,13,9]
  ];

  function setup(canvas, camera) {
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d", { alpha: false });
    const { x, y, scale } = camera;
    ctx.setTransform(scale * ratio, 0, 0, scale * ratio, (width / 2 - x * scale) * ratio, (height / 2 - y * scale) * ratio);
    return ctx;
  }

  function landscape(ctx, small) {
    let seed = 155;
    function random() {
      seed = seed * 16807 % 2147483647;
      return seed / 2147483647;
    }
    function box(x, y, w, h, fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, w, h);
    }
    function oval(x, y, rx, ry, fill) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
      ctx.fill();
    }
    function glow(x, y, r, color) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, color.slice(0, 7) + "00");
      box(x-r, y-r, 2*r, 2*r, g);
    }
    function stroke(path, color, width, dash = []) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.stroke(typeof path === "string" ? new Path2D(path) : path);
      ctx.setLineDash([]);
    }
    function local(x, y, angle, draw) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      draw();
      ctx.restore();
    }

    box(-500,-500,1000,1000,"#192d31");
    for (let i=0; i<270; i++) {
      const x = random()*240-105, y = random()*170-80;
      oval(x,y,random()*7+1,random()*6+1, i%2 ? "#213938" : "#1d3335");
    }
    // Borduri, alei principale și piațete.
    for (const {width,path} of ways) {
      stroke(path, "#0e1e29", width+1.6);
      stroke(path, "#526066", width+0.65);
    }
    for (const {width,path} of ways) stroke(path, small ? "#586570" : "#374451", width);
    for (const [x,y,w,h] of plazas) oval(x,y,w,h,small ? "#586570" : "#374451");
    if (!small) {
      for (const {width,path} of ways) if (width >= 5) stroke(path,"#82909a55",.12,[1.1,1]);
      ctx.save();
      ctx.globalAlpha = .26;
      for (let i=0; i<4600; i++) box(random()*172-75,random()*121-55,.11,.09,i%2 ? "#99afae" : "#0c1419");
      ctx.restore();
      for (const [x,y,a] of [[-13,0,0],[6,22,-1.12],[13,-11,1.52],[38,12,.1],[-32,0,-.045],[16,39,.2]]) {
        local(x,y,a,() => {
          for (let i=-3; i<=3; i++) box(-1,i*.91-.25,2,.48,"#77818a88");
        });
      }
    }

    stroke(river, "#102731", 15);
    stroke(river, "#476372", 13.3);
    stroke(river, "#12384b", 12.5);
    stroke(river, "#174155", 9.5);
    stroke(river, "#17465c", 6.8);
    if (!small) {
      ctx.save();
      ctx.resetTransform();
      ctx.lineWidth=11;
      for (let i=0; i<800; i++) {
        const x = 38 + random()*45, y = random()*134-67;
        if (ctx.isPointInStroke(river,x,y)) box(x, y, random()*1.5+.25, .085, "#61acc047");
      }
      ctx.restore();
    }

    // Întâi alegem locurile în coordonate de plan, independent de mărire.
    const trees = [];
    ctx.save();
    ctx.resetTransform();
    for (let i=0; i<1750; i++) {
      const x=random()*202-90, y=random()*142-67, r=.58+random()*1.18;
      if (plazas.some(([a,b,w,h]) => ((x-a)/(w+r))**2 + ((y-b)/(h+r))**2 < 1)) continue;
      ctx.lineWidth = 13+2*r;
      if (ctx.isPointInStroke(river,x,y)) continue;
      if (ways.some(({width,path}) => {
        ctx.lineWidth = width+2*r;
        return ctx.isPointInStroke(path,x,y);
      })) continue;
      trees.push([x,y,r]);
    }
    ctx.restore();

    for (const [x,y,r] of trees.sort((a,b) => a[1]-b[1])) {
      if (small) {
        oval(x,y,r,r,"#254741");
        continue;
      }
      const green = random()>.5;
      oval(x+.48*r,y+.58*r,r*1.12,r*.9,"#0a161c88");
      oval(x,y,r,r,"#112a2c");
      oval(x-.09*r,y-.16*r,r*.91,r*.88, green ? "#28514a" : "#214244");
      oval(x-.27*r,y-.34*r,r*.65,r*.57, green ? "#316154" : "#2a514d");
      oval(x+.34*r,y-.11*r,r*.44,r*.45, green ? "#275449" : "#224848");
      oval(x-.29*r,y-.66*r,r*.3,r*.2,"#59917b56");
    }

    // Reperele ocupă aceleași locuri în planul de ansamblu.
    function lamp(x,y, color="#ffcc7e") {
      if (small) return;
      glow(x,y,2.1,color+"44");
      glow(x,y,.62,color+"9e");
      oval(x,y,.14,.14,"#fff4c9");
    }
    function deck(x,y,w,h,angle) {
      local(x,y,angle,()=>{
        box(-w/2,-h/2+.5,w,h,"#0a1720");
        box(-w/2,-h/2,w,h,"#645451");
        if (!small) for (let i=0; i<w; i+=.43) box(i-w/2,-h/2,.32,h,"#836e60");
        for (const v of [-h/2,h/2]) {
          box(-w/2,v-.13,w,.26,"#d4ba91");
          for (let i=0; i<=w; i+=w/6) lamp(i-w/2,v);
        }
      });
    }
    deck(53,12.2,17,5.6,-.18);
    deck(61,56,22,4,.78);
    function tent(x,y,angle,shade,light,size=1) {
      local(x,y,angle,()=>{
        ctx.scale(size,size);
        box(-1.5,-1.46,4.36,4.3,"#0e1924a6");
        box(-2,-2,4,4,shade);
        ctx.fillStyle=light;
        ctx.fill(new Path2D("M-2 -2H2L0 -.2 -2 2Z"));
        ctx.fillStyle="#101e324d";
        ctx.fill(new Path2D("M-2 2 0 -.2 2 2Z"));
        box(-2,1.96,4,.27,"#35404c");
        box(-.12,-.32,.24,.24,"#ffffffaa");
      });
    }
    for (const [x,y,angle] of [[-8,27,.16],[-47,14,.5],[-36,-29,-.24],[89,1,.2]]) {
      local(x,y,angle,() => {
        for (let i=-1; i<=1; i++) {
          tent(i*4.85,-3,0,"#a7744c","#edad72");
          tent(i*4.85,3.8,0,"#a45d49","#db8a64");
        }
        for (const t of [-1.12,1.4]) {
          stroke("M-8 "+t+"q4 1.6 8 0t8 0","#132330",.1);
          for (let i=0; i<=16; i++) lamp(i-8,t+.75*Math.sin(i*Math.PI/8));
        }
      });
    }
    // Corturi medicale și copertine.
    for (const x of [-25.8,-21.6,-17.4]) tent(x,-10,-.04,"#94a5b2","#d3dfed",.96);
    box(-22.07,-11.45,.93,2.6,"#d64152");
    box(-22.91,-10.61,2.6,.93,"#d64152");
    glow(-21.6,-9,6,"#3ce3d524");
    for (let i=0;i<5;i++) tent(33.8+i*2.08,-25+i*1.48,.57,"#64588a","#9b88c9",.58);

    // Scenă și panouri luminoase.
    local(17,-29,.02,()=>{
      glow(0,2,18,"#8060ed45");
      box(-12,-5.7,24,10.8,"#131830");
      box(-11,-5.3,22,9.2,"#464660");
      box(-10.6,-5,21.2,8.35,"#27213f");
      box(-8.4,-3.9,16.8,6.6,"#584586");
      for (let i=-8; i<8; i+=.42) box(i,-3.9,.18,6.6,"#342856");
      if (!small) {
        box(-6.8,-3.3,13.6,4.7,"#29204d");
        for (let i=-15; i<=15; i++) {
          const h = .46 + .74*(1+Math.cos(i*.43)) + 1.13*Math.sin(i*3.94)**2;
          box(i*.42-.15,.96-h,.3,h,"#9f7afd");
          box(i*.42-.15,.96-h,.3,.28,"#eeaeff");
        }
        for(const y of [-5.2,-4.75]) box(-10.6,y,21.2,.15,"#9184b3");
        for(let i=0; i<10; i++) {
          const x = -10.6+i*2.1;
          stroke("M"+x+" -4.7l1 -.5 1 .5","#9184b3",.12);
        }
      }
      box(-8.52,2.25,17,.42,"#c0a0ff");
      box(-7,4.2,14,.92,"#59597a");
      for (const dir of [-1,1]) {
        box(dir*10-1.6,.6,3.2,5.2,"#14192c");
        box(dir*10-1.3,1,2.6,4.1,"#625399");
        box(dir*10-1,1.2,2,3.7,"#232b42");
        for(let i=0;i<3;i++) box(dir*10-1,1.4+i*1.15,2,.24,"#8977c9");
      }
      for(let i=-8;i<=8;i+=2) {
        glow(i,2.8,3,"#9868ff94");
        lamp(i,2.8,"#c68bff");
      }
      for (let i=-4;i<=4;i++) {
        const x=i*2.68;
        stroke("M"+x+" 6.8v.42h2.3v-.42","#96a2b8",.15);
      }
    });

    // Poarta de referință. Baza centrului arcului este (0, 0).
    glow(0,0,7,"#59ffd644");
    box(-4.2,-1.1,8.4,2.2,"#245257");
    for (const x of [-3.35,3.35]) {
      box(x-1,-1.26,2,2.5,"#122a39");
      box(x-.8,-1.1,1.6,1.8,"#91e0be");
      lamp(x,.68,"#65f9cc");
    }
    const arch = "M-3.35 0v-2.2a3.35 3.35 0 1 1 6.7 0V0";
    stroke(arch,"#153342",1.58);
    stroke(arch,"#2d8d80",1.08);
    stroke(arch,"#8effd5",.56);
    stroke(arch,"#eaffee",.18);
    lamp(0,-5.6,"#71ffd8");

    if (small) return;
    for (const [x,y,angle] of [[-28,6,0],[-12,-5,0],[6,-13,.5],[28,-15,.3],[44,6,-.9],[16,21,.14],
      [-26,17,-.37],[-28,-22,-.7],[29,25,.5],[2,34,-1.35],[65,17,-.1],[38,-14,.75],[6,-5,.1]]) {
      local(x,y,angle,()=>{
        for (const z of [-2,1]) {
          box(z+.24,.25,2,.86,"#0c19238a");
          box(z,0,2,.72,"#715344");
          box(z,0,2,.19,"#bd9566");
        }
        lamp(.55,.28);
      });
    }
    for (const [x,y] of [[-21,5.3],[-13,5.3],[-6,5.3],[-7,-5.25],[-31,-5.4],[-37,4],
      [10,-6],[22,-8],[27,1.5],[35,5.6],[41,7.6],[30,17],[35,20],[23,21],[14,24],[9,32],
      [7,39],[3,-19],[31,-19],[-3,18],[-13,18],[-26,24],[52,-12],[48,-1],[-34,-14],
      [61,-14],[68,6],[-39,18],[-56,-18],[5,-34],[29,-34],[42,37],[34,40]]) lamp(x,y);
  }

  function plan(canvas, camera, view, cases, slot) {
    const ctx = setup(canvas, camera);
    landscape(ctx,false);
    const { width:w, height:h } = canvas.getBoundingClientRect();
    const spanX = w/camera.scale, spanY = h/camera.scale;
    const mini = { x: 14, y: 1, scale: Math.min(
      view.clientWidth/Math.max(195,spanX+2*Math.abs(camera.x-14)+10),
      view.clientHeight/Math.max(116,spanY+2*Math.abs(camera.y-1)+10)
    ) };
    const inset = setup(view,mini);
    landscape(inset,true);
    const unit = 1/mini.scale;
    const frame = [camera.x-spanX/2, camera.y-spanY/2, spanX, spanY];
    inset.fillStyle = "#b5d3f114";
    inset.fillRect(...frame);
    inset.lineWidth = 1.3*unit;
    inset.strokeStyle = "#e2edfa";
    inset.strokeRect(...frame);
    for (const i of [1-slot,slot]) {
      const pt = cases[i];
      if (!pt) continue;
      inset.beginPath();
      inset.arc(pt.x,pt.y,(i===slot ? 9 : 7.5)*unit,0,TAU);
      inset.fillStyle=i===slot ? "#fe5a54" : "#19232e";
      inset.fill();
      inset.strokeStyle="#fff";
      inset.stroke();
      inset.fillStyle="#fff";
      inset.textAlign="center";
      inset.textBaseline="middle";
      inset.font="bold "+(10.5*unit)+"px Inter, sans-serif";
      inset.fillText(Exercise.letters[i],pt.x,pt.y+.5*unit);
    }
  }

  return { plan };
})();
