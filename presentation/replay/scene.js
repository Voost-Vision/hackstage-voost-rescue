"use strict";

const Scene = (() => {
  const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join("");
  const names = ["Motorola", "T1", "T2", "T3", "MacBook"];
  const gradient = (id, stops, x = 1, y = 0) =>
    `<linearGradient id="${id}" x2="${x}" y2="${y}">${stops.map((color, i) =>
      `<stop offset="${i / (stops.length - 1)}" stop-color="${color}"/>`).join("")}</linearGradient>`;

  // A low wire landscape behind the five devices. The mesh is illustrative.
  function backdrop() {
    const point = (column, row) => {
      const x = 800 + (column - 80) * (12 + row * .31);
      const h = Math.sin(column / 8 + row / 12) * 28 + Math.cos(column / 14 - row / 5) * 14;
      const y = 178 + row * 4 + row * row * .13 + h * Math.min(1, Math.abs(x - 800) / 420 + .14);
      return Math.round(x) + " " + Math.round(y);
    };
    const contour = (n, fn) => `<path d="M${repeat(n, i => fn(i) + " ")}"/>`;
    document.querySelector("#landscape").innerHTML = `
      <defs>
        ${gradient("wire", ["#8169ff", "#43a6d9", "#3faea5", "#438ada", "#8173ff"])}
        ${gradient("edge", ["#bacbdf", "#40526c", "#1a2437", "#101526", "#58647d"], .5, 1)}
        ${gradient("shell", ["#526179", "#202a40", "#0c1123", "#29354d"], .6, 1)}
        ${gradient("glass", ["#304662", "#101c31", "#081428", "#152943"], .5, 1)}
        ${gradient("rim", ["#7187a0", "#172139", "#182135", "#8699bb", "#1b2b45"])}
        ${gradient("metal", ["#d9e6f4", "#667a95", "#bacbdb", "#5a6c85"])}
        ${gradient("amber", ["#ff995d", "#ff6928", "#bd3717"], .1, 1)}
        <radialGradient id="pool"><stop stop-color="currentColor" stop-opacity=".45"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
      </defs>
      <g fill="#cde3ff">${repeat(185, i =>
        `<circle cx="${i * 359 % 1600}" cy="${(i * i * 7 + i * 47) % 345}" r="${i % 5 ? .87 : 1.5}" opacity="${.13 + (i % 11) * .049}"/>`)}</g>
      <g fill="none" stroke="url(#wire)" stroke-width="1">
        <g opacity=".24">${repeat(43, j => contour(161, i => point(i, j)))}</g>
        <g opacity=".125">${repeat(161, i => contour(43, j => point(i, j)))}</g>
      </g>`;
  }

  function orbit() {
    return `<g transform="translate(160 290)">
      <ellipse class="aura" rx="157" ry="48" fill="url(#pool)"/>
      <ellipse rx="101" ry="22" fill="#060c19" stroke="currentColor" stroke-opacity=".44"/>
      <g stroke="currentColor" fill="none">
        <ellipse rx="120" ry="30" stroke-dasharray="2 7" opacity=".65"/>
        <ellipse rx="108" ry="25" stroke-width="2" stroke-dasharray="37 14 2 10 85 8" opacity=".7"/>
        <ellipse class="beacon" rx="91" ry="18" stroke-width="2.6"/>
        <ellipse rx="76" ry="13" opacity=".6"/>
      </g>
      <ellipse cy="-6" rx="70" ry="12" opacity=".85" fill="#020815"/>
    </g>`;
  }

  function screen(x, y, w, h, n) {
    return `<g transform="translate(${x} ${y})">
      <rect width="${w}" height="${h}" rx="7" fill="url(#glass)" stroke="#586985"/>
      <rect class="light" width="${w}" height="${h}" rx="7" fill="currentColor"/>
      <g class="ink" fill="currentColor">
        ${repeat(3, i => `<rect x="${8 + i * 3.6}" y="${12 - i * 2}" width="2.3" height="${3 + 2 * i}"/>`)}
        <rect x="${w - 20}" y="9" width="11" height="5" rx="1"/>
        <g transform="translate(${w/2} ${h/2})">
          ${repeat(3, i => `<circle r="${24 + 9 * i}" fill="none" stroke="currentColor" opacity="${.55 - i * .16}"/>`)}
          <g class="direction"><path d="M-15 -3H4l-7-7 5-5L17 0 2 15l-5-5 7-7h-19Z"/></g>
          <text y="${h/2 - 20}" font-size="${n ? 17 : 12}" font-weight="800" text-anchor="middle">${n ? names[n] : "SOS"}</text>
        </g>
      </g>
      <path d="M2 5Q2 1 7 1H${w - 5}L1 ${h *.68}Z" fill="#fff" opacity=".06"/>
    </g>`;
  }

  function phone() {
    return `<g transform="translate(101 42) skewY(-6) skewX(-4)">
      <rect x="-7" y="-2" width="120" height="230" rx="20" fill="url(#rim)" stroke="#c3d7e8" stroke-width="1.6"/>
      <rect x="-9" y="61" width="4" height="32" fill="#859fbe" rx="2"/>
      <rect x="-9" y="102" width="4" height="17" fill="#859fbe" rx="2"/>
      <rect width="115" height="229" rx="18" fill="#050c16" stroke="#71859d" stroke-width="2"/>
      ${screen(6, 8, 103, 210, 0)}
      <circle cx="57" cy="17" r="4" fill="#050d18"/><rect x="41" y="211" width="32" height="2" rx="1" fill="#9eaebf"/>
    </g>`;
  }

  function terminal(n) {
    return `<g transform="translate(102 44) skewY(-5) skewX(-3)">
      <path d="M-12 9Q-10 -2 0 -4L107 -4 131 15 125 219Q125 239 106 240L4 239Q-8 237 -9 222Z" fill="url(#edge)" stroke="#8ca0bc"/>
      <path d="M-10 55H121V225Q120 235 109 236H3Q-6 233 -6 218Z" fill="url(#amber)"/>
      <rect x="-4" y="12" width="133" height="224" rx="15" fill="url(#shell)" stroke="#070e1b" stroke-width="2"/>
      <rect x="0" y="8" width="127" height="226" rx="14" fill="#101a2d" stroke="#657790"/>
      <path d="M-9 10Q-9 -4 7 -5H111Q131 -5 134 14L132 51Q132 60 124 61H1Q-9 61 -9 53Z" fill="url(#amber)" stroke="#ff9760"/>
      <path d="M-4 9Q-2 0 8 0H112Q124 0 128 10L126 47Q126 53 119 53H4Q-4 52 -4 46Z" fill="url(#shell)" stroke="#2e384c"/>
      <path d="M0 9Q2 2 11 2H109Q122 2 124 10L123 20H-1Z" fill="url(#edge)"/>
      <path d="M4 23H120" stroke="#070910" stroke-width="5"/><path d="M9 26H116" stroke="#738095"/>
      ${repeat(28, i => `<path d="M${9+i*3.8} 22v2" stroke="#9299a1"/>`)}
      <text x="62" y="43" font-size="10" text-anchor="middle" fill="#e1eaff" font-weight="700" letter-spacing="2">SUNMI</text>
      <rect x="5" y="64" width="117" height="166" fill="#020912" rx="10"/>
      ${screen(11, 70, 105, 150, n)}
      <path d="M49 225h27" stroke="#6b7896" stroke-width="2" stroke-linecap="round"/>
      <rect x="-10" y="90" width="4" height="29" fill="#445067" rx="2"/>
    </g>`;
  }

  function laptop() {
    return `<g transform="translate(20 78) skewY(4)">
      <path d="M57 16Q57 6 67 6H258Q268 6 267 16L255 150H45Z" fill="url(#metal)" stroke="#dce8f4"/>
      <g transform="translate(59 8) skewX(-5)">
        <rect width="207" height="140" rx="8" fill="#040912"/>
        <rect x="7" y="7" width="193" height="122" fill="url(#glass)" rx="3"/>
        <rect x="7" y="7" width="193" height="122" fill="currentColor" class="monitor" rx="3"/>
        <path d="M9 29H196M69 29V128" stroke="#7787a0" opacity=".5"/>
        <circle cx="17" cy="18" r="3" fill="currentColor"/><path d="M25 18H57" stroke="#bccde2" stroke-width="3"/>
        ${repeat(5, i => `<path d="M15 ${42+i*17}h42m-42 5h28" stroke="#7f93aa" stroke-width="2"/>`)}
        <g transform="translate(134 79)" fill="none" stroke="currentColor">
          ${repeat(3, i => `<circle r="${14+12*i}" opacity="${1-i*.22}" stroke-width="1.4"/>`)}
          <path d="M-50 0h30l7-9 9 23 9-35 8 21h37" stroke-width="3"/>
        </g>
      </g>
      <path d="M45 150H255L234 195Q231 200 223 200H2Q-8 200 -7 192Z" fill="url(#metal)"/>
      <path d="M45 149H255L231 193H-7Z" fill="#899bb0"/>
      <g transform="translate(47 153) skewX(-40)">
        <rect width="194" height="23" fill="#2b384d"/>
        ${repeat(4, i => repeat(15, j => `<rect x="${2+j*12.7}" y="${1+i*5.6}" width="11" height="4.3" fill="#09101b" rx=".8"/>`))}
        <rect x="67" y="25" width="63" height="12" stroke="#64758e" fill="#9eafc5" rx="2"/>
      </g>
    </g>`;
  }

  function mount(order) {
    const stage = document.querySelector("#stage");
    stage.innerHTML = [0, ...order, 4].map((node, i) =>
      `<div class="device" data-node="${node}">
        <div class="model">
          ${i ? '<div class="rail"><i></i></div>' : ""}
          <svg viewBox="0 0 320 340" aria-hidden="true">
            ${orbit()}<g class="body">${node === 0 ? phone() : node === 4 ? laptop() : terminal(node)}</g>
          </svg>
        </div>
        <div class="label"><strong>${names[node]}</strong><span></span></div>
      </div>`).join("");
    return [...stage.children];
  }
  backdrop();
  return { mount, names };
})();
