"use strict";

// Plan fictiv desenat într-o grilă de compoziție de 1600 × 740.
(() => {
  const ink = "#294e43";
  const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const group = (x, y, body, k = 1, angle = 0) =>
    `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${k})">${body}</g>`;
  const use = (id, x, y, k, angle) => group(x, y, `<use href="#${id}"/>`, k, angle);
  const label = (name, x, y, size = 22, angle = 0) =>
    group(x, y, `<text class="landmark" font-size="${size}">${name}</text>`, 1, angle);

  let seed = 127;
  function random() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  const grove = (cx, cy, width, height, count, scale = 1) => {
    const trees = [];
    for (let i = 0; i < count; i++) {
      const r = Math.sqrt(random()), a = random() * Math.PI * 2;
      trees.push([cx + Math.cos(a) * width * r, cy + Math.sin(a) * height * r,
        scale * (.65 + random() * .57), Math.floor(random() * 4)]);
    }
    return trees.sort((a, b) => a[1] - b[1]).map(([x, y, k, type]) =>
      use("tree" + type, Math.round(x), Math.round(y), k.toFixed(2))).join("");
  };

  function trail(d, w = 34, stripe = true) {
    return `<g fill="none" stroke-linejoin="round" stroke-linecap="round">
      <path d="${d}" stroke="#b6bc99" stroke-width="${w + 3}"/>
      <path d="${d}" stroke="#fff4d9" stroke-width="${w}"/>
      ${stripe ? `<path d="${d}" stroke="#ddcda8" stroke-dasharray="9 10" stroke-width="2.4"/>` : ""}
    </g>`;
  }

  function flags(x, y, length, angle = 0) {
    const n = Math.round(length / 16);
    return group(x, y, `<path d="M0 0 Q${length / 2} 26 ${length} 0" fill="none" stroke="#516353" stroke-width="1.8"/>
      ${repeat(n, i => {
        const f = (i + .5) / n;
        return group(length * f, f * (1 - f) * 52, `<path d="M-6 0H6L0 13Z" fill="${["#ed7548", "#ffcb54", "#509d90", "#fff4d9"][i % 4]}"/>`, 1, 21 - f * 42);
      })}`, 1, angle);
  }

  function wheel(x, y) {
    return group(x, y, `
      <ellipse cx="9" cy="85" rx="72" ry="12" fill="#6a8a68" opacity=".38"/>
      <circle r="71" fill="#fffce2" fill-opacity=".29" stroke="#476861" stroke-width="3"/>
      <circle r="61" fill="none" stroke="#527b76" stroke-width="2"/>
      ${repeat(16, i => group(0, 0, '<path d="M0 0V-71M0-61L14-70" stroke="#54796f" fill="none" stroke-width="1.8"/>', 1, 22.5 * i))}
      ${repeat(16, i => group(71 * Math.cos(i * Math.PI / 8), 71 * Math.sin(i * Math.PI / 8), `
        <path d="M-8 0L-5-7H5L8 0V6Q0 10-8 6Z" fill="${["#ef7849", "#ffd05a", "#78c8bb", "#fffaec"][i % 4]}" stroke-width="2.2"/>
        <path d="M-5-1L-3-5H3L5-1Z" fill="#f3f5d9" stroke="none"/>`))}
      <path d="M-40 83L0-6L40 83H30L0 13L-30 83Z" fill="#fbf4d0" stroke-width="3"/>
      <circle r="14" fill="#f5ba4a" stroke-width="3"/><circle r="6" fill="#fff9ee" stroke-width="2"/>
      <path d="M-54 78H54V88H-54Z" fill="#dd9c65" stroke-width="2.6"/>
      <path d="M-12 77V59H13V77" fill="#fdf1bf" stroke-width="2"/><path d="M-18 60L0 51L18 60Z" fill="#f48551" stroke-width="2"/>
    `);
  }

  function stage(x, y, canopy, trim, k = 1) {
    return group(x, y, `
      <ellipse cx="9" cy="7" rx="132" ry="24" fill="#8f9565" stroke="none" opacity=".36"/>
      <g stroke-width="2.8" stroke-linejoin="round">
        ${k < 1 ? `
          <path d="M-104-58L-99-103Q-64-64-42-90L0-127L40-85Q67-63 99-103L104-58Z" fill="${canopy}"/>
          <path d="M-99-103L-42-58L0-127L42-58L99-103L76-58H-76Z" fill="${trim}" stroke-width="1.8"/>
          <path d="M-13-86Q0-102 13-86Q0-70-13-86" fill="#fff1d2"/>
        ` : `
        <path d="M-98-60Q0-157 98-60V-13H-98Z" fill="${trim}"/>
        <path d="M-97-55L0-127L97-55Z" fill="${canopy}"/>
        <path d="M-94-55Q0-187 94-55Z" fill="${canopy}"/>
        <path d="M-94-55Q-60-101 0-121Q-43-91-50-55ZM94-55Q60-101 0-121Q43-91 50-55ZM-17-55L0-121L17-55Z" fill="${trim}" stroke-width="1.6"/>
        `}
        <path d="M0-121V-146" stroke-width="3"/><path d="M1-145L26-137L1-129Z" fill="${canopy}" stroke-width="2"/>
        <rect x="-92" y="-55" width="184" height="51" fill="#34564f"/>
        <path d="M-60-53L-39-5H5L-28-53M46-53L63-5H30L11-53" fill="#588075" opacity=".7" stroke="none"/>
        <path d="M-104-6H104L116 8H-116Z" fill="#eec384"/>
        <path d="M-116 8H116V16H-116Z" fill="#a47753"/>
        <path d="M-27 8H27L35 25H-35Z" fill="#ffe4af"/><path d="M-30 14H30M-32 19H32" stroke-width="1.7"/>
        ${[-1, 1].map(s => `<g transform="scale(${s} 1)">
          <path d="M79-64H94V0H79Z" fill="#e8e9c8"/>
          <path d="M79-64L94-49L79-34L94-18L79 0M94-64L79-49L94-34L79-18L94 0" fill="none" stroke-width="1.6"/>
          <rect x="99" y="-52" width="25" height="56" rx="3" fill="#28483f"/>
          <circle cx="111" cy="-38" r="7" fill="#608078"/><circle cx="111" cy="-13" r="10" fill="#608078"/>
          <path d="M85-64V-91" stroke-width="2"/><path d="M86-91L108-85L86-78Z" fill="${canopy}" stroke-width="2"/>
        </g>`).join("")}
        <rect x="-102" y="-63" width="204" height="11" rx="3" fill="#fff0bc"/>
        ${repeat(12, i => `<circle cx="${i * 16 - 88}" cy="-49" r="3.3" fill="#ffdb74" stroke-width="1.5"/>`)}
        <g fill="#fff3c7" stroke="none">${repeat(9, i => {
          const h = [10, 21, 14, 33, 18, 27, 11, 19, 8][i];
          return `<rect x="${i * 8 - 34}" y="${-27 - h / 2}" width="4.6" height="${h}" rx="2"/>`;
        })}</g>
      </g>`, k);
  }

  const river = "M1090-260C1070-46 1360 35 1247 230S1160 445 1295 598S1172 801 1264 1010";
  const walk = "M-90 540Q265 379 507 380C724 381 793 441 995 332Q1195 244 1412 480T1780 500";
  const south = "M370 860C399 594 634 545 799 527S1075 452 1210 791";
  const north = "M154-161C212 139 383 225 555 192S841 120 1026 222S1116 102 1052-75";
  const loop = "M-60 230C220 214 169 365 318 417S429 688 223 797";
  const outline = `stroke="${ink}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;

  document.getElementById("park").innerHTML = `
    <defs>
      <pattern id="grass" width="146" height="91" patternUnits="userSpaceOnUse">
        <path d="M19 11l-2-4m6 4l2-5m59 64l-1-3m5 3l2-4m45-27l-2-3m6 3l2-4" stroke="#77a17e" opacity=".4" stroke-width="2" stroke-linecap="round"/>
        <path d="M12 61h5M60 34h4M101 26h3M42 81h3" stroke="#8eb68a" stroke-width="2.5" opacity=".6" stroke-linecap="round"/>
        <path d="M38 43h4M90 10h4M115 58h4" stroke="#fffadf" stroke-width="3" opacity=".8" stroke-linecap="round"/>
      </pattern>
      <pattern id="ripples" width="82" height="94" patternUnits="userSpaceOnUse">
        <path d="M19 16q5 4 11 0t11 0m-8 46q7 4 13 0t13 0m-43-26h9m45 29h8" stroke="#d3f6eb" opacity=".72" fill="none" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M44 21h7M29 81h9M4 50h7" stroke="#479eae" opacity=".52" stroke-width="2.5" stroke-linecap="round"/>
      </pattern>
      ${["#73ac76", "#99bd68", "#4d9475", "#80b570"].map((fill, i) => `
        <g id="tree${i}">
          <ellipse cx="6" cy="-1" rx="15" ry="6" fill="#759b68" opacity=".44"/>
          <path d="M0-17V0" stroke="#517356" stroke-width="3.5" stroke-linecap="round"/>
          ${i === 2 ? `
            <path d="M0-42L-12-21H-9L-17-8Q0-3 17-8L9-21H12Z" fill="${fill}" stroke="#447c58" stroke-width="1.6"/>
            <path d="M0-39L-10-22H-6L-14-9L-3-12L0-26Z" fill="#abd69e" opacity=".58"/>
          ` : `
            <path d="M0-5C-21-5-21-24-11-29C-9-41 8-43 12-29C23-17 16-5 0-5" fill="${fill}" stroke="#54835b" stroke-width="1.55"/>
            <path d="M-13-16Q-15-23-8-27Q-7-36 2-35" stroke="#d6e798" fill="none" stroke-width="3.5" stroke-linecap="round" opacity=".57"/>
            <path d="M0-5C12-9 13-17 12-28C23-17 16-5 0-5" fill="#386e51" opacity=".29"/>
            <path d="M0-5V-21M0-12L-7-19M0-15L6-21" fill="none" stroke="#44714c" stroke-width="1.7" stroke-linecap="round"/>
          `}
        </g>`).join("")}
      <g id="tent" ${outline}>
        <ellipse rx="36" ry="7" cx="4" cy="1" fill="#93ad74" opacity=".6" stroke="none"/>
        <path d="M-31 0L-10-34H15L33 0Z" fill="#ed904f"/><path d="M-31 0L-10-34L10 0Z" fill="#ffda87"/>
        <path d="M-20 0L-10-24L1 0Z" fill="#526452"/><path d="M-14-39L-10-34L-6-39" fill="none"/>
      </g>
      <g id="booth" ${outline}>
        <rect x="-25" y="-29" width="50" height="32" fill="#f5ce92"/>
        <path d="M-19-24H19V-10H-19Z" fill="#518278"/><path d="M-27-8H27" stroke-width="4"/>
        <path d="M-28-20L-22-39H22L28-20Z" fill="#fff1d2"/>
        <path d="M-28-20L-22-39H-14L-17-20ZM-6-20L-4-39H4L6-20ZM17-20L14-39H22L28-20Z" fill="#f17451" stroke="none"/>
        <path d="M-28-20L-22-39H22L28-20Z" fill="none"/>
      </g>
      <g id="umbrella" ${outline}>
        <ellipse cx="5" cy="4" rx="19" ry="12" fill="#93ab72" opacity=".55" stroke="none"/>
        <path d="M0 3V-17" stroke-width="3"/>
        <path d="M-22-15L-15-22L0-27L15-22L22-15L14-7H-14Z" fill="#fff6de"/>
        <path d="M0-27L7-7H-7ZM0-27L-22-15L-14-7ZM0-27L22-15L14-7Z" stroke="none" fill="#f2ae3d"/>
      </g>
      <g id="bench" ${outline} stroke-width="1.6">
        <rect x="-15" y="-5" width="30" height="10" fill="#dfa171" rx="2"/>
        <path d="M-13-9H13M-13 9H13"/>
      </g>
      <g id="lamp" ${outline}>
        <ellipse rx="11" ry="3" cx="4" fill="#809456" opacity=".53" stroke="none"/>
        <path d="M-4 0H4M0 0V-22" stroke-width="2.7"/>
        <path d="M-5-21L-7-33H7L5-21Z" fill="#ffd46a"/>
        <path d="M-9-33L0-39L9-33Z" fill="#3c7867"/>
        <path d="M-3-30V-25" stroke="#fff4c2"/>
      </g>
      <g id="boat" ${outline}>
        <path d="M0-22Q16 0 0 22Q-16 0 0-22Z" fill="#fff9d6"/>
        <path d="M0-14Q9 0 0 14Q-9 0 0-14Z" fill="#e99159" stroke-width="1.4"/>
        <path d="M-6-2H6"/>
      </g>
      <path id="waterName" d="M1195 438Q1204 478 1288 589"/>
      <path id="walkName" d="M622 552Q781 523 944 494"/>
      <path id="northName" d="M610 183Q732 148 831 162"/>
    </defs>

    <rect x="-500" y="-400" width="2600" height="1700" fill="#d9e8c1"/>
    <g fill="#c2dbab">
      <path d="M-500-400H2300V33Q1550-70 1405 103T1110 80T830 84T581 43T286 90T-20 147H-500Z"/>
      <path d="M-500 264Q66 136 143 332T110 641T498 705T925 646T1197 703T1624 625L2120 1200H-500Z"/>
      <path d="M696 262Q733 184 826 226T954 236T936 351T712 364Z"/>
      <path d="M360 356Q334 235 391 240T517 246T430 338Z"/>
      <path d="M1445 109Q1428 174 1485 202T1784 289V-12Z"/>
    </g>
    <path d="M0 512Q100 453 212 492T485 494M1017-30Q1143 212 963 301M886 595Q1017 589 1099 697M1280 220Q1390 58 1660 80" fill="none" stroke="#94b781" opacity=".45" stroke-width="7" stroke-dasharray="3 5"/>
    <rect x="-500" y="-400" width="2600" height="1700" fill="url(#grass)"/>
    <g fill="#f1e4b7" stroke="#d2c995" stroke-width="2.6">
      <ellipse cx="265" cy="422" rx="156" ry="97"/>
      <ellipse cx="1428" cy="458" rx="126" ry="87"/>
      <ellipse cx="882" cy="160" rx="118" ry="75"/>
      <rect x="388" y="46" width="263" height="171" rx="49" transform="rotate(-6 519 130)"/>
    </g>
    ${trail(loop, 20, false)}
    ${trail("M734 925Q837 587 744 414T790-159", 23)}
    ${trail("M1279 336Q1383 289 1406 182T1762 152", 25)}
    ${trail("M-200 728C44 585 210 706 256 487S539 310 541 182S342 5 381-116", 24, false)}
    ${trail("M-91 132Q206 299 342 239T523 195", 22, false)}
    ${trail("M481 379Q591 436 568 563T550 890", 23, false)}
    ${trail("M1021 344C977 458 918 461 893 519S722 627 627 567", 21, false)}
    ${trail("M307 417Q487 552 375 697T306 947", 21, false)}
    ${trail("M1641 280Q1549 294 1462 502T1555 901", 25, false)}
    ${trail(north, 32)}
    ${trail(south, 34)}
    ${trail(walk, 45)}
    <g fill="none">
      <path d="${river}" stroke="#97bd89" stroke-width="168"/>
      <path d="${river}" stroke="#f4e3b4" stroke-width="150"/>
      <path d="${river}" stroke="#5ba8ac" stroke-width="131"/>
      <path d="${river}" stroke="#b0e1d7" stroke-width="126"/>
      <path d="${river}" stroke="#82ced6" stroke-width="109"/>
      <path d="${river}" stroke="url(#ripples)" stroke-width="122"/>
    </g>
    ${use("boat", 1226, 66, 1, -28)}${use("boat", 1273, 153, .86, 13)}
    ${use("boat", 1287, 618, 1, -31)}${use("boat", 1332, 678, .88, 14)}
    ${group(1205, 333, `
      <g ${outline}>
        <rect x="-106" y="-18" width="210" height="64" rx="4" fill="#387a78" opacity=".5" stroke="none"/>
        <rect x="-109" y="-32" width="218" height="63" rx="4" fill="#ebb479"/>
        ${repeat(24, i => `<path d="M${i * 9 - 103}-28v56" stroke="#ad7148" stroke-width="1.4"/>`)}
        ${[-29, 29].map(y => group(0, y, `
          <rect x="-112" y="-5" width="224" height="9" rx="2" fill="#67759c"/>
          ${repeat(7, i => `<rect x="${i * 36 - 113}" y="-8" width="10" height="13" fill="#9ea7c4" rx="2"/>`)}
        `)).join("")}
      </g>`, 1, 16)}
    ${grove(165, 141, 171, 90, 74)}
    ${grove(68, 355, 93, 79, 45)}
    ${grove(10, 667, 94, 139, 43)}
    ${grove(336, 50, 39, 93, 14)}
    ${grove(494, 258, 37, 22, 6, .76)}
    ${grove(682, 32, 54, 95, 29)}
    ${grove(1020, 73, 37, 83, 16)}
    ${grove(810, 315, 66, 45, 19, .9)}
    ${grove(1121, 84, 37, 84, 21)}
    ${grove(1061, 464, 54, 63, 22)}
    ${grove(661, 718, 62, 94, 21)}
    ${grove(439, 742, 52, 92, 22)}
    ${grove(428, 521, 53, 38, 13)}
    ${grove(1154, 606, 62, 66, 28)}
    ${grove(1401, 45, 85, 100, 33)}
    ${grove(1596, 288, 70, 98, 26)}
    ${grove(1569, 685, 92, 93, 33)}
    ${grove(1344, 237, 34, 54, 9)}
    ${grove(927, 710, 60, 53, 14)}
    <g ${outline}>
      ${stage(260, 428, "#ea7445", "#ffc457")}
      ${stage(1427, 474, "#8377b9", "#d0b9dc", .81)}
      ${wheel(887, 108)}
      ${group(526, 115, `
        ${[-72, 0, 72].map(x => use("booth", x, -12, 1.08)).join("")}
        ${[-87, -17, 52].map(x => use("bench", x, 35, .9)).join("")}
        ${[-58, 12, 82].map(x => use("umbrella", x, 40)).join("")}
      `, 1, -6)}
      ${group(175, 613, `
        ${use("tent", -62, -17)}${use("tent", 7, -28)}${use("tent", 70, -26, .86)}
        ${use("tent", -19, 14, 1.3)}${use("tent", 65, 14)}
      `)}
      ${group(1430, 254, `
        ${use("tent", -35, -8, .97)}${use("tent", 28, -12, 1.2)}${use("tent", 2, 13)}
      `)}
      ${group(493, 385, `
        <ellipse cx="12" cy="0" rx="63" ry="8" fill="#83956f" opacity=".4" stroke="none"/>
        <path d="M-50 0V-37A50 50 0 0 1 50-37V0H29V-37A29 29 0 0 0-29-37V0Z" fill="#4ab397" stroke-width="3"/>
        <path d="M-46-7V-37A46 46 0 0 1 46-37V-7" fill="none" stroke="#b2ecb9" stroke-width="4"/>
        <path d="M-38-11V-37A38 38 0 0 1 38-37V-11" fill="none" stroke="#fffac7" stroke-width="6" stroke-dasharray=".1 14"/>
        <path d="M-55-8H-25V2H-55ZM25-8H55V2H25Z" fill="#fff4ca"/>
        <path d="M-16-85L0-104L16-85L0-67Z" fill="#ffc959"/>
      `, .9)}
      ${group(1008, 320, `
        <ellipse rx="43" ry="24" fill="#fff7df"/><ellipse rx="35" ry="17" fill="#83d0d5"/>
        <path d="M0 5V-37M0-10Q-18-43-23-8M0-10Q18-43 23-8" stroke="#3b9eb1" stroke-width="4" fill="none"/>
        <path d="M0-4V-37M0-13Q-18-46-23-10M0-13Q18-46 23-10" stroke="#f8ffff" stroke-width="2" fill="none"/>
      `)}
      ${group(389, 244, `
        <path d="M-32 0V-32H32V0Z" fill="#fff9da"/>
        <path d="M-41-29L0-55L41-29Z" fill="#439688"/>
        <path d="M-11 0V-24H11V0Z" fill="#398979"/>
        <path d="M0-20V-6M-7-13H7" stroke="#fff" stroke-width="5" stroke-linecap="butt"/>
      `)}
      ${group(768, 695, `
        <path d="M-49 0V-63M49 0V-63" stroke-width="8"/>
        <path d="M-58-53H58V-29H-58Z" fill="#2e7668"/>
        <path d="M-49-65L-28-60L-49-55ZM49-65L70-60L49-55Z" fill="#ff9454"/>
        <path d="M-37-41H37" stroke="#ffdfa1" stroke-width="7" stroke-dasharray="1 13"/>
      `)}
      ${use("booth", 956, 633)}${use("booth", 1021, 634)}
      ${use("bench", 951, 665, 1, -10)}${use("bench", 1015, 665, 1, -10)}
      ${use("umbrella", 980, 665)}${use("umbrella", 1046, 665)}
      ${use("lamp", 616, 526, .84)}${use("lamp", 734, 507, .84)}
      ${use("lamp", 663, 587, .84)}${use("lamp", 780, 572, .84)}
      ${use("bench", 705, 464, .93, 8)}${use("bench", 827, 452, .93, -20)}
      ${use("bench", 721, 222, .91, -15)}${use("bench", 565, 627, .9, 75)}
    </g>
    ${flags(347, 329, 127, -6)}${flags(519, 314, 145, -13)}
    ${flags(378, 95, 111, -24)}${flags(1462, 362, 107, -13)}
    ${flags(55, 561, 145, -14)}${flags(1331, 621, 128, -15)}
    <g class="road">
      <text fill="#246d79"><textPath href="#waterName" startOffset="6%">RÂUL LUNII</textPath></text>
      <text><textPath href="#walkName" startOffset="2%">ALEEA FELINARELOR</textPath></text>
      <text><textPath href="#northName" startOffset="12%">ALEEA DE NORD</textPath></text>
    </g>
    ${label("Scena Licurici", 260, 485, 25)}
    ${label("Scena Mareei", 1422, 526, 23)}
    ${label("Arcul de Mentă", 539, 455, 24)}
    ${label("Podul Indigo", 1205, 426, 23)}
    ${label("Roata Soarelui", 891, 224, 21)}
    ${label("Piața Gustului", 507, 180, 21, -6)}
    ${label("Prim ajutor", 389, 272, 19)}
    ${label("Fântâna Azur", 990, 272, 19)}
    ${label("Poarta de Sud", 770, 727, 20)}
    ${label("Camping Vest", 163, 665, 22)}
    ${label("Camping Est", 1422, 303, 19)}
    ${label("Terase", 986, 697, 19)}
  `;
})();
