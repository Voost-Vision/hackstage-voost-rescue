"use strict";

// Plan fictiv desenat în coordonate proprii. Aceeași sămânță fixează detaliile
// mărunte (copaci, reflexii, spectatori) la fiecare deschidere a exercițiului.
(() => {
  const svg = document.querySelector("#island");
  let seed = 134011;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const pick = colors => colors[Math.floor(random() * colors.length)];
  const n = value => Math.round(value * 10) / 10;
  const group = (x, y, contents, scale = 1) =>
    `<g transform="translate(${n(x)} ${n(y)}) scale(${scale})">${contents}</g>`;
  const use = (id, x, y, scale = 1) =>
    `<use href="#${id}" transform="translate(${n(x)} ${n(y)}) scale(${scale})"/>`;
  const spot = (x, y, width, height, color) =>
    `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${width}" ry="${height}" fill="url(#${color})"/>`;
  const glow = (id, color, alpha) =>
    `<radialGradient id="${id}"><stop stop-color="${color}" stop-opacity="${alpha}"/>
       <stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
  const beam = (id, color) =>
    `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity="0"/>
       <stop offset=".8" stop-color="${color}" stop-opacity=".7"/><stop offset="1" stop-color="white"/></linearGradient>`;
  const colors = ["#ffa567", "#77efdc", "#ff8fc1", "#afadff", "#ffecab"];
  const greens = [
    ["#12424a", "#22706a", "#13344a"],
    ["#0b3344", "#1a5863", "#10293d"],
    ["#123a49", "#298276", "#113451"],
    ["#14314a", "#24516b", "#142744"]
  ];

  function fir([shade, leaves, dark], i) {
    return `<g id="fir${i}">
      <ellipse cx="4" cy="0" rx="14" ry="5" fill="#060f24" opacity=".48"/>
      <path d="M-1 0v-10h3V0" fill="#614b50"/>
      <path d="M0-38 -13-7 -1-3 13-7Z" fill="${shade}"/>
      <path d="M0-38 -1-3 13-7Z" fill="${dark}"/>
      <path d="m0-38-11 23 10 4 11-4Z" fill="${shade}"/>
      <path d="M0-38 -11-15 -2-18 -1-11 0-19 8-20Z" fill="${leaves}"/>
      <path d="M0-38 -1-11 10-15Z" fill="${dark}" opacity=".72"/>
      <path d="M0-38 -7-22 -1-19 7-22Z" fill="${leaves}"/>
      <path d="M0-38 -1-19 7-22Z" fill="${shade}"/>
    </g>`;
  }

  const definitions = `<defs>
    ${glow("amber", "#ff963b", .62)}
    ${glow("rose", "#fa268d", .58)}
    ${glow("aqua", "#32ebe4", .36)}
    ${glow("uv", "#7054ff", .66)}
    ${beam("laser-pink", "#fd64ef")}
    ${beam("laser-blue", "#6cedff")}
    ${beam("laser-purple", "#a57bff")}
    <linearGradient id="depth" x2=".28" y2=".92">
      <stop stop-color="#113360"/><stop offset=".55" stop-color="#145379"/><stop offset="1" stop-color="#132f60"/>
    </linearGradient>
    <linearGradient id="stage" x2="0" y2="1">
      <stop stop-color="#312577"/><stop offset=".56" stop-color="#b744dc"/><stop offset="1" stop-color="#ff798c"/>
    </linearGradient>
    <linearGradient id="sun" x2="0" y2="1">
      <stop stop-color="#fff5a9"/><stop offset=".5" stop-color="#ff996d"/><stop offset="1" stop-color="#ff488d"/>
    </linearGradient>
    <pattern id="grass" width="100" height="90" patternUnits="userSpaceOnUse">
      <path d="m11 10 3 3 3-5m33 20 2 3 2-3M22 66l3 2 2-4m44-14 3 3 3-4m5 32 2 3 2-2" fill="none" stroke="#398f79" opacity=".46" stroke-linecap="round"/>
      <path d="M52 72h6M90 13h4M10 40h4" stroke="#061626" opacity=".5" stroke-linecap="round"/>
    </pattern>
    <pattern id="glints" width="107" height="88" patternUnits="userSpaceOnUse">
      ${repeat(28, () => `<path d="M${n(random()*94)} ${n(random()*88)}h${n(random()*12+1)}" stroke="${pick(["#49ccd0", "#91eaff", "#776cd8", "#051c46"])}" stroke-width="1.5" opacity="${n(random()*.4+.1)}" stroke-linecap="round"/>`)}
    </pattern>
    ${greens.map(fir).join("")}
    <g id="lamp">
      ${spot(0, -9, 23, 23, "amber")}
      <path d="M0 0v-10" stroke="#151d2b" stroke-width="2.5"/>
      <path d="M1 0v-8" stroke="#d88650"/>
      <circle cy="-11" r="3" fill="#ffc16b"/><circle cy="-11" r="2" fill="#fffada"/>
    </g>
    <g id="bush">
      <ellipse cy="1" rx="6" ry="3" fill="#0b1c2a"/>
      <path d="m-7 0 3-5 5-2 5 5-3 3Z" fill="#235555"/><path d="m-7 0 4-5 2 4 3-2-2 4Z" fill="#33786b"/>
    </g>
  </defs>`;

  // Câteva poieni sunt legate prin alei cu balize de ambele părți ale apei.
  const paths = [
    "M-80 54 Q70 110 94 196 C122 291 197 316 283 319 S419 365 458 357",
    "M-120 444 C56 451 88 336 170 345 S301 336 358 383 S309 583 173 599 Q52 613 28 825",
    "M107 369 C71 512 145 571 184 598 S330 640 441 820",
    "M-50 320 Q65 274 117 258 M96 -400 Q201 80 298 97 T358 225 Q312 320 284 319",
    "M546 344 C665 329 673 289 750 308 C868 337 937 205 945 149 Q947 66 1090 8",
    "M647 -380 C689 50 612 104 609 173 S650 221 675 304",
    "M608 325 C575 387 579 452 631 523 C706 629 901 598 952 474 Q990 386 1111 421",
    "M901 239 Q855 294 938 380 C1017 462 970 541 887 626 Q790 755 840 892",
    "M663 560 C741 639 585 680 633 838 M743 307 Q757 375 876 379 T1098 248",
    "M196 309 Q206 369 251 422 M756 320 Q692 357 727 446"
  ];
  const earth = `
    <rect x="-2000" y="-1800" width="5000" height="4100" fill="#112d39"/>
    <path d="M-300-60Q70-2 91 200T390 380Q337 484 240 590T-300 830Z M1094-120Q678-35 672 81T602 330Q640 560 830 551T1320-10Z" fill="#133b40"/>
    <path d="M-216 377Q33 395 50 473T325 596L514 920H-180Z M636 484Q780 577 957 402T1212 317V767H641Z" fill="#10353a"/>
    <rect x="-2000" y="-1800" width="5000" height="4100" fill="url(#grass)"/>
    <g fill="none" stroke-linecap="round">
      ${[["#0d2430", 26], ["#495975", 18], ["#313e59", 15]].map(([color,width]) =>
        `<path d="${paths.join(" ")}" stroke="${color}" stroke-width="${width}"/>`
      ).join("")}
      <path d="${paths.join(" ")}" stroke="#aeadc0" stroke-width="1.6" stroke-dasharray="4 7" opacity=".58"/>
      <g transform="translate(0 10)" stroke-dasharray=".1 26">
        <path d="${paths.slice(0,9).join(" ")}" stroke="#ffce73" stroke-width="3.3"/>
        <path d="${paths.slice(0,9).join(" ")}" stroke="#ff984b" stroke-width="9" opacity=".14"/>
      </g>
    </g>
  `;

  function grove(x, y, width, height, amount, size = 1) {
    const trees = [];
    for (let i = 0; i < amount; i++) {
      const t = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      const px = x + Math.cos(t) * width * r;
      const py = y + Math.sin(t) * height * r;
      const tree = random() > .2 ? "fir" + (i % 4) : "bush";
      trees.push({ py, shape: use(tree, px, py, n(size * (.44 + .91 * random()))) });
    }
    trees.sort((a, b) => a.py - b.py);
    return trees.map(tree => tree.shape).join("");
  }

  const woods = [
    [-33, 176, 100, 57, 55], [72, 50, 106, 57, 47], [34, 307, 74, 73, 27],
    [211, 135, 85, 32, 33], [141, 160, 37, 45, 16], [304, 166, 57, 57, 33],
    [334, 280, 49, 29, 10], [396, 222, 22, 75, 23], [295, 23, 131, 52, 39],
    [155, 387, 34, 26, 10], [43, 528, 56, 83, 40], [75, 620, 35, 40, 15],
    [314, 401, 40, 22, 12], [371, 554, 45, 50, 24], [407, 616, 59, 52, 28],
    [161, 696, 90, 60, 33], [280, 749, 100, 48, 37], [409, 424, 16, 57, 9],
    [533, 125, 45, 53, 26], [619, 57, 25, 55, 10], [826, 29, 106, 58, 42],
    [857, 145, 52, 61, 40], [893, 218, 26, 20, 7], [669, 140, 21, 47, 14],
    [1029, 236, 115, 77, 70], [595, 271, 44, 30, 15], [878, 349, 17, 26, 6],
    [639, 408, 31, 40, 12], [698, 389, 19, 16, 6], [811, 401, 35, 12, 9],
    [908, 462, 28, 54, 17], [1078, 567, 92, 80, 53], [927, 661, 44, 61, 25],
    [716, 715, 78, 64, 32], [568, 614, 38, 64, 22], [774, 629, 60, 21, 13],
    [-123, 632, 95, 220, 100], [1237, 180, 90, 235, 144]
  ].map(spec => grove(...spec)).join("");

  const channel = "M472-750 C740-180 272 22 482 178 C659 309 361 359 500 481 C615 582 322 694 527 845 S420 1150 492 1500";
  const water = `
    <g fill="none">
      <path d="${channel}" stroke="#071d2a" stroke-width="142"/>
      <path d="${channel}" stroke="#347577" stroke-width="130"/>
      <path d="${channel}" stroke="#134666" stroke-width="124"/>
      <path d="${channel}" stroke="#4296a5" stroke-width="113"/>
      <path d="${channel}" stroke="url(#depth)" stroke-width="110"/>
      <path d="${channel}" stroke="url(#glints)" stroke-width="116"/>
    </g>
    ${spot(495, 320, 110, 125, "aqua")}
    ${spot(465, 409, 52, 85, "uv")}
    ${repeat(13, i => `<path d="M${n(441 + random()*27)} ${381+i*5}h${n(random()*38)}" stroke="#baa7ff" stroke-width="2" stroke-linecap="round" opacity="${n(.82-i*.05)}"/>`)}
  `;

  function crowd(x, y, width, height, count) {
    return repeat(count, () => {
      const t = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      return group(x + Math.cos(t) * r * width, y + Math.sin(t) * r * height,
        `<ellipse rx="2.7" ry="1.5" fill="#121833"/>
         <path d="M0 -1V-5" stroke="${pick(colors)}" stroke-width="2.2" stroke-linecap="round"/>
         <circle cy="-6" r="1.6" fill="${pick(["#ffe0bb","#c78160","#e6a988"])}"/>`, n(.7 + random() * .4));
    });
  }

  function flags(x, y, length, drop, lights = false) {
    const count = Math.floor(length / (lights ? 10 : 14));
    return group(x, y, `
      <path d="M0 0Q${length/2} ${drop*2} ${length} 0" fill="none" stroke="#131d39" stroke-width="1.5"/>
      ${repeat(count, i => {
        const f = (i+.5) / count;
        return group(length * f, 4*f*(1-f)*drop, lights
          ? `${spot(0, 3, 10, 10, "amber")}<circle cy="3" r="2" fill="#fffdb1"/>`
          : `<path d="m-4 0 8 0-5 8Z" fill="${colors[i%colors.length]}"/>`);
      })}`);
  }

  const stage = group(235, 200, `
    <ellipse rx="123" ry="61" cy="18" fill="#1c2a44"/>
    <ellipse rx="103" ry="50" cy="18" fill="#313353" stroke="#785898" stroke-width="2" stroke-dasharray="5 6"/>
    ${spot(0, 5, 182, 152, "uv")}${spot(0, 9, 111, 77, "rose")}
    <g opacity=".92">
      <path d="M-71 6-192-150-128-155Z M36 9 54-160 111-161Z" fill="url(#laser-blue)"/>
      <path d="M-21 0-90-158-31-159Z M74 7 110-164 174-166Z" fill="url(#laser-pink)"/>
      <path d="M-60-30 47-153 90-152Z M68-14 3-151-31-152Z" fill="url(#laser-purple)"/>
    </g>
    <path d="M-93 17h186l-15 17H-76Z" fill="#352454" stroke="#080f24" stroke-width="5"/>
    <path d="M-94 16H94L76 30H-76Z" fill="#8260b9"/>
    <path d="M-78 32H78M-41 37H41" stroke="#ff98e4" stroke-width="3"/>
    <path d="M-86 14v-52l19-20 67-26 67 26 19 20v52Z" fill="#0f1531" stroke="#8552ee" stroke-width="3"/>
    <path d="M-68-47 0-75 68-47M-48-45 0-65 48-45" stroke="#ff86e7" stroke-width="3.3" fill="none"/>
    <path d="M-58 17v-55l58-20 58 20v55Z" fill="url(#stage)"/>
    <circle r="23" cy="-19" fill="url(#sun)"/>
    <path d="M-26-19h52m-52 5h52m-52 5h52m-52 5h52" stroke="#d64ebb" stroke-width="2"/>
    <path d="M-58 15v-25l21 8 9-7 19 16 28-14 8 4 22-13 9 14V15Z" fill="#3c246b" stroke="#faa6eb" stroke-width="1.3"/>
    <rect x="-24" y="6" width="48" height="13" rx="2" fill="#161c4a" stroke="#7985ff"/>
    ${repeat(12, i => `<path d="M${-21 + 3.8*i} 16v-${n(2+random()*7)}" stroke="#ec98ff" stroke-width="2"/>`)}
    <circle cy="-1" r="3" fill="#0e1831"/><path d="M-5 6v-4h10v4" fill="#0e1831"/>
    ${[-1, 1].map(side => `<g transform="scale(${side} 1)">
      <path d="M65 16v-59l13 6v53M58-38 76-51" stroke="#60e1ff" stroke-width="2.8" fill="none"/>
      <path d="M54 12 70-41 76 8M59-43 0-64" stroke="#c38aff" stroke-width="1.5" fill="none"/>
      <rect x="84" y="-35" width="11" height="53" rx="2" fill="#18152f" stroke="#ff83ee" stroke-width="1.5"/>
      ${repeat(4, i => `<circle cx="89.5" cy="${-27+i*12}" r="3.4" fill="#7e6cc5"/>`)}
      ${repeat(7, i => `<circle cx="${9+i*9}" cy="${-69+i*3.8}" r="2.1" fill="#fff4b1"/>`)}
      ${use("lamp", 99, 14)}${use("lamp", 73, 52, .8)}
    </g>`).join("")}
    ${crowd(0, 49, 73, 12, 65)}
    ${spot(0, 27, 105, 31, "rose")}
  `);

  function polar(angle, r) {
    return [n(r * Math.sin(angle)), n(-r * Math.cos(angle))];
  }

  const wheel = group(765, 174, `
    <ellipse rx="107" ry="33" cy="62" fill="#35344c" stroke="#675377" stroke-width="3"/>
    <ellipse rx="82" ry="26" cy="62" fill="#3b354b" stroke="#e2936a" stroke-width="1.1" stroke-dasharray="3 5"/>
    ${spot(0, 10, 155, 140, "rose")}${spot(0, 15, 97, 119, "amber")}
    <path d="M-47 61h91l8 13h-104Z" fill="#0e1931" stroke="#ff9d86" stroke-width="2"/>
    <g transform="skewY(-5) scale(.93 1)">
      <circle cx="13" cy="-2" r="64" stroke="#d268b9" stroke-width="4" fill="#271343" fill-opacity=".29"/>
      ${repeat(16, i => {
        const angle = i * Math.PI / 8;
        const [x,y] = polar(angle, 65);
        const [u,v] = polar(angle + Math.PI / 16, 48);
        return `<path d="M${x} ${y}l13-2M${x} ${y}L${u} ${v} 0 0Z" fill="none" stroke="#ffbb80" stroke-width="1.45"/>
          <path d="M0 0L${x} ${y}" stroke="#fffab4" stroke-width="2" stroke-linecap="round" stroke-dasharray=".1 6"/>`;
      })}
      <circle r="63" stroke="#ff9963" stroke-width="5" fill="none"/>
      <circle r="65" stroke="#fffdbd" stroke-width="2" fill="none"/>
      <circle r="58" stroke="#ffdea1" stroke-width="2.5" fill="none" stroke-dasharray="3 4"/>
      <circle r="45" stroke="#ff6fb7" stroke-width="3" fill="none"/>
      <circle r="43" stroke="#fff181" fill="none"/>
      <path d="M-25 64 0 0 22 69" stroke="#573956" stroke-width="10" fill="none"/>
      <path d="M-25 64 0 0 22 69" stroke="#ffcc78" stroke-width="4" fill="none"/>
      <circle r="12" fill="#ff807f" stroke="#ffcf72" stroke-width="3"/>
      <path d="M0-10 2-3 10 0 2 3 0 10-2 3-10 0-2-3Z" fill="#fffbbd"/>
      ${repeat(16, i => {
        const [x,y] = polar(i*Math.PI/8, 69);
        return group(x, y, `${spot(0,0,14,14,"amber")}
          <rect x="-6" y="-4" width="13" height="11" rx="4" fill="${colors[i%colors.length]}" stroke="#672955" stroke-width="1.6"/>
          <path d="M-4 0h9" stroke="#3c2850" stroke-width="3.2"/>
          <path d="M-4-4H5" stroke="#fff9ca" stroke-width="2.2"/>`);
      })}
    </g>
    ${use("lamp", -74, 61)}${use("lamp", 74, 61)}
    ${crowd(-52, 74, 28, 8, 16)}${crowd(52, 75, 28, 8, 10)}
  `);

  const tents = [
    ["#576deb", "#aab7ff", "#393e8d"], ["#e67d4a", "#ffe185", "#b45043"],
    ["#2fb7aa", "#76f3cb", "#166681"], ["#c2509b", "#ff8ad7", "#623b89"]
  ];
  function tent(x, y, palette, size) {
    const [main, light, shadow] = tents[palette];
    return group(x, y, `
      <ellipse cx="9" rx="35" ry="9" fill="#0a1d2b" opacity=".8"/>
      ${spot(-6, 0, 23, 12, "amber")}
      <path d="M-22 0 0-32 31-37 52-9 22 4Z" fill="${shadow}"/>
      <path d="M0-32 31-37 52-9 22 4Z" fill="${main}"/>
      <path d="M-22 0 0-32 22 4Z" fill="${light}"/>
      <path d="M-14 .5 -1-24 10 3Z" fill="#322347"/>
      <path d="M-14 .5 -1-24-5 2Z" fill="#ffc16b"/>
      <path d="M-26 3 0-32 30 5M0-32 31-37" stroke="#fff6c1" opacity=".75" stroke-width="1.2" fill="none"/>
      <path d="M12-33 34-1" stroke="${shadow}" stroke-width="2" opacity=".7"/>`, size);
  }

  const camp = group(232, 472, `
    <ellipse rx="128" ry="58" fill="#164748" stroke="#235750" stroke-width="4"/>
    ${spot(-30, 2, 135, 87, "aqua")}
    ${tent(-71, -18, 2, .92)} ${tent(-6, -29, 0, .87)} ${tent(55, -22, 1, .87)}
    ${tent(-95, 31, 1, .92)} ${tent(-33, 24, 3, 1.12)} ${tent(52, 25, 2, 1.04)}
    ${repeat(3, i => `<path d="M${i*107-107}-21v-56" stroke="#846155" stroke-width="3"/>`)}
    ${flags(-107, -77, 107, 17)}${flags(0, -77, 107, 17)}
    ${use("lamp", -110, -8)}${use("lamp", 0, -5, .76)}${use("lamp", 109, -6)}
    ${use("lamp", -57, 48, .82)}${use("lamp", 40, 45, .82)}
    ${crowd(36, 20, 7, 11, 6)}
  `);

  function stall(x, y, color) {
    return group(x, y, `
      ${spot(0, -4, 53, 38, "amber")}
      <path d="M-25 0v-30h50V0Z" fill="#8f4e42"/>
      <path d="M-21-26h42v16h-42Z" fill="#ffd47c" stroke="#ff9964" stroke-width="2"/>
      <path d="M-26-10h52M-23-1h46" stroke="#ffdd7d" stroke-width="3"/>
      <path d="M-15-11v-6m5 6v-8m18 8v-5m6 5v-6" stroke="#a26253" stroke-width="3"/>
      ${repeat(9, i => `<path d="M${-22.5 + 5*i}-42 h5l${(i-3.5)*1.5} 15q-3.25 9-6.5 0Z" fill="${i%2 ? "#fff3c9" : color}"/>`)}
      <path d="M-22-42h45" stroke="#ffe8be" stroke-width="2"/>
    `);
  }
  function umbrella(x, y, color) {
    return group(x, y, `
      <ellipse cx="4" rx="20" ry="6" fill="#161c32" opacity=".8"/>
      <ellipse rx="16" ry="6" cy="-6" fill="#e08e59"/>
      <path d="M0-29V-6" stroke="#ffdeb4" stroke-width="3"/>
      <g transform="translate(0 -25) scale(1 .56)">
        ${repeat(8, i => `<path d="M0 0 0-23 16-16Z" fill="${i%2 ? color : "#ffdaa0"}" transform="rotate(${i*45})" />`)}
        <circle r="4" fill="#fff5ce"/>
      </g>`);
  }

  const market = group(758, 478, `
    <ellipse rx="116" ry="60" fill="#383747" stroke="#725854" stroke-width="4"/>
    ${spot(0, 0, 169, 92, "amber")}
    ${stall(-68, -5, "#ee5973")}${stall(0, -22, "#368cca")}${stall(68, -5, "#dc496d")}
    ${umbrella(-68, 34, "#56d9c8")}${umbrella(2, 24, "#fd7275")}${umbrella(68, 34, "#9d81e7")}
    ${crowd(-31, 11, 12, 21, 14)}${crowd(39, 12, 11, 18, 12)}
    ${[-100, 0, 100].map(x => `<path d="M${x}-63v-32" stroke="#704755" stroke-width="3"/>${use("lamp",x,-79,.94)}`).join("")}
    ${flags(-100, -94, 100, 22, true)}${flags(0, -94, 100, 22, true)}
    ${use("lamp", -96, 29)}${use("lamp", 98, 29)}
    ${use("lamp", -32, 46, .74)}${use("lamp", 32, 46, .74)}
  `);

  const bridge = `<g transform="translate(500 352) rotate(-9)">
    ${spot(0, 0, 150, 88, "uv")}
    <rect x="-110" y="-13" width="220" height="51" rx="5" fill="#101d3c" opacity=".65"/>
    <rect x="-110" y="-24" width="220" height="49" rx="4" fill="#20244b" stroke="#b098ff" stroke-width="3"/>
    <path d="M-110 0H110" stroke="#67609b" stroke-width="36" stroke-dasharray="6 1"/>
    <path d="M-110-19H110M-110 18H110" stroke="#ffc8ec" stroke-width="3"/>
    <path d="M-110 24H110M-110-24H110" stroke="#8961fc" stroke-width="4"/>
    <path d="M-111 1H111" stroke="#fffbda" stroke-width="2" stroke-dasharray="3 8"/>
    ${repeat(7, i => use("lamp", -108+i*36, 20, .84) + use("lamp", -108+i*36, -21, .84))}
    ${[-108,108].map(x => use("lamp", x, -21, 1.65) + use("lamp", x, 20, 1.65)).join("")}
  </g>`;

  const fair = `
    ${crowd(320,329,46,9,10)}${crowd(100,300,44,12,8)}
    ${crowd(683,315,38,12,10)}${crowd(845,295,23,11,7)}
    ${crowd(231,586,32,8,7)}${crowd(744,595,34,7,9)}
    ${repeat(5, i => use("lamp", 595+i*38, 507+i*17, .76))}
    ${use("lamp", 97, 378)}${use("lamp", 312, 370)}
    ${use("lamp", 140, 573)}${use("lamp", 356, 489)}
    ${use("lamp", 838, 577)}${use("lamp", 943, 435)}
    ${use("lamp", 863, 264)}${use("lamp", 632, 222)}
    ${use("lamp", 123, 266)}${use("lamp", 342, 237)}
    ${grove(130, 261, 19, 17, 7, .78)}${grove(330, 260, 20, 11, 6, .76)}
    ${grove(699, 554, 20, 17, 6, .8)}${grove(853, 521, 14, 14, 6, .95)}
    ${grove(309, 528, 32, 13, 9, .88)}${grove(113, 493, 12, 18, 8, .97)}
  `;

  // Malurile urmăresc curbura apei. Păstrăm liberă zona podului.
  function banks() {
    const river = document.createElementNS(svg.namespaceURI, "path");
    river.setAttribute("d", channel);
    const length = river.getTotalLength();
    let stones = "";
    for (let d = 610; d < length - 540; d += 9) {
      const start = river.getPointAtLength(d);
      const next = river.getPointAtLength(d+1);
      const distance = (random()*15 + 59) * (random() > .5 ? 1 : -1);
      const x = start.x + distance * (next.y - start.y);
      const y = start.y - distance * (next.x - start.x);
      if (Math.abs(y-350) < 38) continue;
      stones += random() > .47
        ? use("bush", x, y, n(.58+random()*.97))
        : group(x, y, `<path d="M-9 1-3-7 6-5 9 2 0 5Z" fill="#192d47"/>
            <path d="M-9 1-3-7 6-5 1-1Z" fill="#375068"/>`, n(random()+.37));
    }
    return stones;
  }

  function lantern(x, y, size, light) {
    return group(x, y, `
      ${spot(0, -4, 33, 35, light)}
      <path d="M-7 0H7M-3 3H4M-5 7H2M-2 12H3M-3 16H0" stroke="#ffcd9b" stroke-linecap="round" stroke-width="1.7" opacity=".8"/>
      <path d="M-6-4 0-13 6-4 0-1Z" fill="#ffe790"/>
      <path d="M-6-4 0-1 0-13Z" fill="#fff9cc"/>
      <path d="M-8-4 0-1 9-4" stroke="#ff967e" stroke-width="1.5" fill="none"/>`, size);
  }

  const shore = banks() +
    lantern(456, 52, .69, "rose") + lantern(403, 104, .9, "amber") +
    lantern(461, 144, .68, "rose") + lantern(444, 158, .45, "amber") +
    lantern(515, 221, .98, "amber") + lantern(560, 248, .58, "rose") +
    lantern(477, 467, .66, "amber") + lantern(531, 503, .91, "rose") +
    lantern(497, 540, .57, "amber") + lantern(521, 577, .73, "amber") +
    lantern(463, 637, .93, "rose");

  svg.innerHTML = definitions + earth + woods + water + shore + stage + wheel + camp + market + fair + bridge;
})();
