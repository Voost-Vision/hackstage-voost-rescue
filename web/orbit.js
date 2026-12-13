"use strict";

// Orbită is a view over the same participant as the multi-role exercise.
// It never stores or advances an alert and never creates a receipt.
globalThis.Orbit = (() => {
  const $ = id => document.getElementById(id);
  const icon = (path, size = 24) => '<svg class="orbit-icon" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' + path + '</svg>';
  const signs = {
    waiting: '<circle cx="24" cy="24" r="3" fill="currentColor"/><path d="M15.5 15.5a12 12 0 0 0 0 17m17 0a12 12 0 0 0 0-17M10 10a20 20 0 0 0 0 28m28 0a20 20 0 0 0 0-28"/>',
    unconfirmed: '<circle cx="24" cy="24" r="19"/><path d="M24 13v12l7 4"/>',
    received: '<path d="M6 38h36M14 38l10-25 10 25M18 29h12M16 7a11 11 0 0 0 0 14M32 7a11 11 0 0 1 0 14M10 2a18 18 0 0 0 0 24M38 2a18 18 0 0 1 0 24"/><circle cx="24" cy="13" r="3" fill="currentColor"/>',
    taken: '<circle cx="21" cy="15" r="9"/><path d="M24 41H5a16 16 0 0 1 21-14m2 8 5 5 11-13"/>'
  };
  const phases = {
    ready: ["Ai nevoie de ajutor?", "Chiar și fără semnal mobil, telefoanele din jur pot transmite alerta ta."],
    waiting: ["Aștept confirmarea", "Telefonul reîncearcă automat. Încă nu știm dacă alerta a ajuns la dispecerat."],
    unconfirmed: ["Fără confirmare", "Încercarea s-a oprit. Nu știm dacă alerta a ajuns. Poți relua aceeași alertă."],
    received: ["Alertă primită", "Alerta a ajuns la dispecerat. Încă nu ai confirmarea preluării de către un operator."],
    taken: ["Alertă preluată", "Un operator a preluat cazul. Acest mesaj nu confirmă sosirea unei echipe."]
  };
  const dial = `<svg class="dial" viewBox="0 0 340 340" aria-hidden="true" fill="none">
    <circle class="edge" cx="170" cy="170" r="164"/>
    <circle class="ticks" cx="170" cy="170" r="152" pathLength="120" stroke-dasharray=".19 .81"/>
    <circle class="notches" cx="170" cy="170" r="151" pathLength="24" stroke-dasharray=".058 .942"/>
    <circle class="edge" cx="170" cy="170" r="135"/>
    <path class="poles" d="M170 11v16m0 286v16M11 170h16m286 0h16"/>
    <circle class="rim" cx="170" cy="170" r="119"/>
    <circle class="progress" cx="170" cy="170" r="119" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" transform="rotate(-90 170 170)"/>
  </svg>`;
  const pin = `<svg class="orbit-map" viewBox="0 0 150 106" aria-hidden="true" fill="none">
    <defs><linearGradient id="fade"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".46" stop-color="#fff"/></linearGradient>
      <mask id="east"><rect width="150" height="106" fill="url(#fade)"/></mask></defs>
    <g mask="url(#east)">
      <path fill="#233248" d="M0 0h150v106H0z"/>
      <path stroke="#354860" stroke-width="1.5" d="m-4 14 46 12 23-38m-9 5-33 53-30-9m4 49 37-8 9 35m-35-10 5-19m2-59L17 4M4 33l52 23M37 24l48 32m-32 5 45 52m-4-38 29 38M79 16l12 12 16-9 36 42m-24-36 35-20m-16-8-20 15-6-10m4 48 40 36m-12-9 11-17m-36 1-11 20m11 10 34-1m-76-3-15 19"/>
      <path d="M-20 63c46 4 53-4 86 0s43 11 68-15l28-28M38 121 62 37l27-43" stroke="#51647c" stroke-width="4"/>
      <path d="m132 113-7-19c-6-13-3-36 18-51l15-9" stroke="#296896" stroke-width="7"/>
      <path d="M90 45l8 8-8 8-8-8z" fill="#fff" stroke="#1b3251" stroke-width="2"/>
      <g id="orbitMarker">
        <circle id="orbitHalo" r="30" stroke="#6bacff" stroke-opacity=".75" fill="#4899ff" fill-opacity=".2"/>
        <circle r="16" fill="#66b6ff" fill-opacity=".25"/><circle r="8" stroke="white" stroke-width="3" fill="#459af8"/>
      </g>
    </g></svg>`;

  function preview(place, reason, point) {
    if (!$("orbitPlace")) return;
    $("orbitPlace").textContent = Mesh.places[place];
    $("orbitReason").textContent = Mesh.reasons[reason];
    $("orbitFix").textContent = point ? Mesh.fixes[point.quality] : "Doar reperul";
    $("orbitMarker").setAttribute("visibility", point ? "visible" : "hidden");
    if (point) {
      $("orbitMarker").setAttribute("transform", "translate(" + (90 + (point.x - 16) * 1.65) + " " + (53 + (point.y - 16) * 1.65) + ")");
      $("orbitHalo").setAttribute("r", [0, 20, 32, 48][point.quality]);
    }
  }

  const twoSteps = `<button id="alternative" type="button" aria-label="Trimite în doi pași" aria-controls="orbitSheet">
      ${icon('<path d="M6.5 11a6 6 0 1 1 10-4M10 15V7.5a1.6 1.6 0 1 1 3.2 0V12l4.8 1.3a3 3 0 0 1 2 3.3L19 22h-9l-5-6a1.6 1.6 0 0 1 2.3-2.2L10 16"/>')}
      Trimite în doi pași ${icon('<path d="m9 6 6 6-6 6"/>')}
    </button>
    <dialog id="orbitSheet" aria-labelledby="orbitConfirm" aria-describedby="orbitDetail">
      <small>Exercițiu · <span id="orbitMode"></span></small>
      <h2 id="orbitConfirm">Trimiți alerta de exercițiu?</h2>
      <p id="orbitDetail" role="status" aria-atomic="true"></p>
      <button id="orbitSubmit" class="primary">Trimite alerta SOS</button>
      <button id="orbitCancel">Renunță</button>
    </dialog>`;

  let cancel = () => {};
  const holdLabel = automatic => automatic ? "Ține 2 s" : "Ține apăsat 2 s";
  function dismiss() {
    cancel();
    cancel = () => {};
    if ($("orbitSheet")?.open) $("orbitSheet").close();
  }

  function bind(send, detail, automatic) {
    const button = $("sos");
    const sheet = $("orbitSheet");
    const fix = $("fixStatus");
    const refresh = () => {
      $("orbitDetail").textContent = detail();
      if (fix) $("orbitDetail").dataset.status = fix.dataset.status;
    };
    if (fix) {
      for (const action of [button, $("alternative")])
        action.setAttribute("aria-describedby", automatic ? "fixStatus fixPrivacy" : "fixStatus");
      fix.addEventListener("fixchange", () => { if (sheet.open) refresh(); });
    }
    let pointer, holdTimer;
    const stop = (event, completed = false) => {
      if (pointer == null || (event && event.pointerId !== pointer)) return;
      clearTimeout(holdTimer);
      const id = pointer;
      pointer = undefined;
      if (automatic && !completed) SosFix.abandon();
      if (button.hasPointerCapture(id)) button.releasePointerCapture(id);
      button.parentElement.classList.remove("holding");
      $("orbitHold").textContent = holdLabel(automatic);
    };
    cancel = stop;
    // SOS can disappear while the finger is still down. Don't synthesize a click
    // on the next screen when it lifts. Keyboard activation still uses click.
    button.ontouchstart = event => {
      if (event.cancelable) event.preventDefault();
    };
    button.onpointerdown = event => {
      if (!event.isTrusted || event.button !== 0 || !event.isPrimary || pointer != null || button.disabled || sheet.open || document.hidden) return;
      pointer = event.pointerId;
      button.setPointerCapture(pointer);
      if (automatic) SosFix.begin(event);
      if (pointer == null) return;
      $("orbitHold").textContent = automatic ? "Menține" : "Menține apăsat";
      button.parentElement.classList.add("holding");
      const timer = setTimeout(() => {
        if (timer !== holdTimer || pointer == null) return;
        if (document.hidden || !button.isConnected || button.disabled) return stop();
        stop(null, true);
        send(button);
      }, 2000);
      holdTimer = timer;
    };
    button.onpointermove = event => {
      if (event.pointerId !== pointer) return;
      const rect = button.getBoundingClientRect();
      if (Math.hypot(event.clientX - rect.x - rect.width / 2, event.clientY - rect.y - rect.height / 2) > rect.width / 2 + 8) stop();
    };
    button.oncontextmenu = event => event.preventDefault();
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = stop;
    function openSheet(event) {
      if (sheet.open || button.disabled || !button.isConnected || document.hidden || (automatic && !event.isTrusted)) return;
      stop();
      $("orbitMode").textContent = $("mode").textContent;
      refresh();
      sheet.showModal();
      $("orbitCancel").focus({preventScroll: true});
    }
    button.onclick = event => { if (event.detail === 0) openSheet(event); };
    $("alternative").onclick = openSheet;
    $("orbitCancel").onclick = () => sheet.close();
    $("orbitSubmit").onclick = event => {
      if (!sheet.open || document.hidden || !button.isConnected || button.disabled || (automatic && !event.isTrusted)) return;
      if (automatic) SosFix.begin(event);
      sheet.close();
      send(button);
    };
  }
  window.addEventListener("blur", () => cancel());
  window.addEventListener("pagehide", () => cancel());
  document.addEventListener("visibilitychange", () => cancel());

  // A web view may deliver the next tap without a compatibility click after SOS.
  // Handle a stationary tap on Back once, through the normal button action.
  const back = $("overview");
  let tappingBack = false;
  back.ontouchstart = event => { tappingBack = event.touches.length === 1; };
  back.ontouchmove = back.ontouchcancel = () => { tappingBack = false; };
  back.ontouchend = event => {
    const tap = tappingBack;
    tappingBack = false;
    if (!tap || back.hidden || event.touches.length || !event.cancelable || event.defaultPrevented) return;
    event.preventDefault();
    back.click();
  };

  function draw({root, phone, fields, time, seconds, send, detail, geo = false}) {
    dismiss();
    const s = phone.state, i = phone.slot;
    const active = s && s.until !== null;
    const phase = !s ? "ready" : s.taken !== null ? "taken" : s.received !== null ? "received" :
      active ? "waiting" : "unconfirmed";
    const [title, note] = phases[phase];
    root.dataset.phase = phase;
    const included = !!s?.geo || s?.hadFix === true;
    const automatic = geo && globalThis.SosFix?.automatic;
    const position = geo ? `<div class="fix-receipt" data-included="${included}">
        <strong id="fixReceipt">${included ? "Locație inclusă la SOS" : "SOS fără locație"}</strong>
        <p id="lateStatus" role="status" hidden></p>
        <button id="fixStop" type="button" aria-describedby="lateStatus" hidden>Oprește localizarea</button>
        <span>${s ? Mesh.reasons[s.reason] : ""}</span></div>` : `<div class="orbit-address">${pin}
        <small>Poziție fictivă</small><strong id="orbitPlace"></strong>
        <span id="orbitFix"></span><span id="orbitReason"></span>
        ${s ? "" : '<b>Modifică</b>'}
      </div>`;
    function line(owner, label, at) {
      return `<li class="${at !== null ? "confirmed" : ""}"><i></i><strong>${owner}</strong>
        <div>${label} ${at === null ? "neconfirmată" : 'confirmată<small>' + time(at) + ' · după ' + seconds(at - s.sent) + '</small>'}</div></li>`;
    }
    const route = s ? `${geo ? position : ""}<ol id="orbitRoute">
      ${line("Dispecerat", "Primire", s.received)}
      ${line("Operator", "Preluare", s.taken)}
      </ol><p class="fine">Trimitere inițiată la ${time(s.sent)}</p>
      ${active ? '<p class="fine" id="timer'+ i +'"></p><button data-stop="'+ i +'">Oprește încercarea</button>' :
        s.taken !== null ? "" : '<p class="fine">Încercare oprită. Dacă a fost primit, cazul rămâne la dispecerat.</p><button class="primary" data-resume="'+ i +'">Reia aceeași alertă</button>'}
      ${s.stops.map(stop => '<small>Oprire anterioară · ' + (stop.received ? "Fără preluare confirmată" : "Fără răspuns") +
        " după " + seconds(stop.at - s.sent) + " de la trimitere.</small>").join("")}
      ${geo ? "" : position + '<p class="fine">' + Mesh.locationLabel(s) + '</p>'}` : `
        ${automatic ? `<section class="share-fix sos-location">
          <div id="fixStatus" role="status" aria-atomic="true"><strong></strong></div>
          <p id="fixPrivacy"></p>
          <button id="fixToggle" type="button" aria-describedby="fixStatus fixPrivacy"></button>
          <button id="fixChoice" type="button" aria-describedby="fixStatus"></button>
        </section>` : geo ? `<section class="share-fix">
          <div id="fixStatus" role="status" aria-atomic="true"><strong></strong> <span></span></div>
          <button id="fixToggle" type="button" aria-describedby="fixStatus fixPrivacy">Include locația</button>
          <p id="fixPrivacy">Doar la acest SOS. Punctul rămâne la dispecerat până la resetare.</p>
        </section>` : ""}
        ${twoSteps}
        ${geo ? '<div class="fix-reason">' + fields + '</div>' :
          '<details class="orbit-editor"><summary>' + position + '</summary><div class="stack">' + fields + '</div></details>'}
        <p class="orbit-note">${icon('<path d="M5 5 12 2l7 3v6q0 7-7 11-7-4-7-11Z"/><path d="m8 12 3 3 5-6"/>')} Mesaj criptat. Releul nu îi poate citi conținutul.</p>`;
    root.innerHTML = `<div class="orbit-message" role="status" aria-atomic="true">
        <h1 tabindex="-1" id="orbitTitle">${title}</h1><p>${note}</p></div>
      <div class="orb">${dial}
        ${s ? '<div class="orbit-badge">' + icon(signs[phase], 48) + '</div>' :
          `<button id="sos" type="button" aria-label="Ține apăsat 2 secunde pentru SOS sau apasă Enter pentru confirmare"><strong>SOS${automatic ? ' <em id="fixMode"></em>' : ""}</strong><span id="orbitHold">${holdLabel(automatic)}</span></button>`}
      </div>${route}`;
    if (!s) bind(send, detail, automatic);
    else if (geo) $("orbitTitle").setAttribute("aria-describedby", "fixReceipt");
    else preview(s.place, s.reason, s.point);
  }
  return { draw, preview, dismiss, cancelGesture: () => cancel() };
})();
