"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const native = window.Voost;
  const storageKey = native ? "voost.local.1" : "voost.simulation.1";
  const name = slot => slot === 0 ? "A" : "B";
  const seconds = ms => (Math.max(0, ms) / 1000).toFixed(1).replace(".", ",") + " s";
  const time = ms => new Date(ms).toLocaleTimeString("ro-RO", { hour12: false });
  const symbol = path => '<svg width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 32 32" aria-hidden="true">' + path + '</svg>';
  const waves = symbol('<circle cx="16" cy="16" r="2"/><path d="M11 10a8 8 0 0 0 0 12m10-12a8 8 0 0 1 0 12M7 6a13 13 0 0 0 0 20M25 6a13 13 0 0 1 0 20"/>');
  const display = symbol('<rect x="3" y="5" width="26" height="18" rx="3"/><path d="M16 23v4m-6 0h12M9 15h4l2-4 3 8 2-4h3"/>');
  let session;
  let desk;
  let phones = [];
  let generation = 0;
  let linkEpoch = 0;
  let mask = 0;
  let count = 0;
  let status = "dial";
  let relay = false;
  let relayState = "disabled";
  let relayCount = 0;
  let relayBits = 0;
  let pendingOrigin = null;
  const canRelay = typeof native?.setRelay === "function";
  const canRoute = typeof native?.setRoute === "function";
  let hold = false;
  let first = null;
  let simulation = false;
  let grouped = false;
  let busy = [false, false];
  let orbitSlot = null;
  let panelTitle = "";
  let panelScroll = 0;
  let activeUntil = null;
  let radioEpoch = 0;
  let probe;
  let probeRadio = false;
  let probeEpoch = 0;
  function acceptsProbeEvent(epoch) {
    if (!probe) return epoch === undefined;
    return probeRadio && (typeof native.configureProbe === "function" ? epoch === probeEpoch : epoch === undefined);
  }

  function canRepeat() {
    const s = phones[orbitSlot]?.state;
    return session.role === "phone" && s?.taken != null && s.until === null;
  }

  function trialDepth() {
    return session.role === "phone" && !session.origin && session.trialRoute === 3 ? 3 : 0;
  }

  function trialControl() {
    const s = phones[orbitSlot]?.state;
    $("backSOS").hidden = session.role !== "phone" || !s || s.taken !== null ||
      (s.received === null && s.until !== null);
    $("previousReceipt").hidden = session.role !== "phone" || !!s || !session.previousReceipt;
    const enabled = trialDepth() === 3;
    const button = $("trialPath");
    button.hidden = session.role !== "phone" || typeof native?.setTrialDepth !== "function" ||
      !!session.origin || (s && (s.taken !== null || s.until !== null));
    $("trialOptions").hidden = button.hidden;
    $("trialSummary").textContent = enabled ? "Traseu fix · 3 POS-uri" : "Traseu Bluetooth · Automat";
    button.textContent = enabled ? "Revino la automat" : "Test cu exact 3 POS-uri";
    if (enabled && !button.hidden) $("trialOptions").open = true;
    button.setAttribute("aria-pressed", String(enabled));
  }

  function layout() {
    const visible = orbitSlot !== null;
    document.querySelector("html").classList.toggle("orbital", visible);
    $("overview").hidden = !grouped || !visible;
    trialControl();
    $("nextTrial").hidden = !canRepeat();
    $("reset").hidden = (grouped && visible) || (!session.role && !session.origin);
    $("reset").textContent = session.role === "phone" ? "Schimbă stația sau rolul" : "Resetare";
    $("title").textContent = visible ? "Telefon " + name(orbitSlot) : panelTitle;
  }

  function showPhone(next) {
    if (!grouped || (next !== null && !phones[next])) return;
    const prev = orbitSlot;
    if (next === prev) return;
    if (next !== null) panelScroll = window.scrollY;
    Orbit.dismiss();
    orbitSlot = next;
    layout();
    drawPhone(phones[next ?? prev]);
    window.scrollTo(0, next === null ? panelScroll : 0);
    const target = next === null ? document.querySelector('[data-orbit="' + prev + '"]') : $("orbitTitle");
    target?.focus({preventScroll: true});
  }


  function error(message) {
    $("error").hidden = !message;
    $("error").textContent = message || "";
  }

  function failure() {
    error("Nu am putut salva sau procesa mesajul. Verifică spațiul local și suportul Web Crypto. Nicio confirmare nouă.");
  }

  function persist(next) {
    // The participant retries the original sealed packet. The raw fix is only
    // needed in memory. Keep the indication on screen after a WebView restart.
    const forDisk = (key, value) => (key === "phone0" || key === "phone1" || key === "previousReceipt") && value?.geo
      ? { ...value, geo: null, hadFix: true } : value;
    localStorage.setItem(storageKey, JSON.stringify(next, forDisk));
    session = next;
  }

  function save(key, g) {
    return value => {
      if (generation !== g) throw new Error("Sesiune închisă");
      const participant = session.role === "phone" && key === "phone" + orbitSlot;
      const isNew = !session[key];
      persist({ ...session, [key]: value });
      if (participant) {
        try { globalThis.TrialLog?.observe(value, isNew ? "send" : "sync"); }
        catch { /* Jurnalul opțional nu poate anula salvarea SOS. */ }
      }
    };
  }

  function choose(role, code) {
    const next = { role };
    if (session.origin && ["phone", "relay"].includes(role)) next.origin = session.origin;
    if (canRelay && ["combined", "desk", "sim", "range"].includes(role)) native.setRelay(false);
    if (role === "phone") next.code = code;
    if (["desk", "combined", "sim"].includes(role)) next.codes = [Mesh.newCode(0), Mesh.newCode(1)];
    persist(next);
    window.scrollTo(0, 0);
    start();
  }

  function activate(phone, until) {
    if (session.role !== "phone" || !native?.setActive || activeUntil === until) return;
    // Taking a case can shorten the deadline to the remaining location
    // window without disconnecting the relay or losing its current mask.
    if (activeUntil === null || until === null) {
      radioEpoch++;
      mask = 0;
      status = "dial";
    }
    activeUntil = until;
    native.setActive(phone.slot, until !== null, until ?? 0);
    drawLink();
  }

  function radioUntil(phone) {
    return phone.state?.until ?? phone.lateGeoUntil ?? null;
  }

  function configure() {
    if (!native) return;
    let role = -1;
    if (session.role === "desk") role = 2;
    if (session.role === "relay") role = 3;
    if (session.role === "combined" || (session.role === "range" && probeRadio)) role = 4;
    if (session.role === "phone") role = Mesh.slotOf(session.code);
    if (canRoute) native.setRoute(session.origin || "");
    native.setTrialDepth?.(trialDepth());
    if (session.role === "range" && typeof native.configureProbe === "function") {
      native.configureProbe(probeRadio, ++probeEpoch);
    } else native.configure(role);
    activeUntil = null;
    if (session.role === "phone") {
      const phone = phones[role];
      const until = radioUntil(phone);
      if (until > Date.now()) activate(phone, until);
      else drawLink();
    }
  }

  function start() {
    Orbit.dismiss();
    globalThis.SosFix?.close();
    $("trialLog").hidden = session.role !== "phone";
    probe?.close();
    probe = null;
    generation++;
    radioEpoch++;
    activeUntil = null;
    linkEpoch++;
    mask = count = 0;
    hold = false;
    relay = false;
    pendingOrigin = null;
    first = desk = null;
    phones = [];
    busy = [false, false];
    status = "dial";
    simulation = session.role === "sim";
    grouped = simulation || session.role === "combined";
    orbitSlot = session.role === "phone" ? Mesh.slotOf(session.code) : null;
    panelTitle = "Alege rolul";
    document.querySelector(".headline").append($("reset"));
    layout();
    $("mode").textContent = simulation ? "Simulare" : session.origin ? "BLE + IP" : "Bluetooth";
    document.querySelector("main").classList.toggle("single", !grouped);
    error();
    if (!session.role) {
      $("title").textContent = "Alege rolul";
      $("app").innerHTML = `<div class="stack roles">
        <p>Bluetooth fără asociere. Pentru trimitere și dispecerat ține aplicația deschisă.</p>
        <button data-role="phone">Participant<small>Trimit o alertă de exercițiu.</small></button>
        ${canRelay ? '<button data-role="relay">Releu<small>Verific legătura și pachetele criptate.</small></button>' : ""}
        <button data-role="desk">Dispecerat<small>Văd alertele și aleg ce caz preiau.</small></button>
        ${native.ios ? "" : '<button data-role="combined">Probă cu două dispozitive<small>Participanți și dispecerat aici. Releu Bluetooth pe alt dispozitiv.</small></button>'}
        ${native.ios ? "" : '<button data-role="range">Măsoară distanța BLE<small>Verific răspunsul prin 1–3 relee, fără IP. Introduc distanța manual.</small></button>'}
        <button data-role="sim">Simulare locală<small>Toate rolurile pe ecran, fără radio.</small></button>
      </div>${options()}`;
      populateOptions();
      configure();
      return;
    }
    const g = generation;
    if (session.role === "range" && native && !native.ios) {
      $("title").textContent = "Probă de distanță";
      probeRadio = !session.waitForProbe;
      probe = RangeProbe.mount({
        root: $("app"),
        deferred: !probeRadio,
        radio(enabled, waitForProbe) {
          if (generation !== g || session.role !== "range") return;
          radioEpoch++;
          mask = 0;
          probeRadio = enabled;
          if (!!session.waitForProbe !== waitForProbe) {
            try { persist({ ...session, waitForProbe }); } catch { failure(); }
          }
          configure();
        },
        send(port, slot, packet) {
          if (generation === g && probeRadio && (mask & (1 << port))) native.send(port, slot, packet);
        }
      });
      configure();
      return;
    }
    if (session.codes) desk = new Mesh.Desk(session.codes, session.cases || [], save("cases", g));
    const codes = grouped ? session.codes : session.code ? [session.code] : [];
    for (const code of codes) {
      const slot = Mesh.slotOf(code);
      phones[slot] = new Mesh.Phone(code, session["phone" + slot] || null, save("phone" + slot, g));
    }
    if (session.role === "phone") {
      globalThis.TrialLog?.mount($("trialLog"));
      globalThis.TrialLog?.observe(phones[orbitSlot].state ?? session.previousReceipt);
    }
    panelTitle = ({
      sim: "A ajuns alerta mea?", desk: "Dispecerat", phone: "Alerta mea",
      relay: "Releu Bluetooth", combined: "Probă cu două dispozitive"
    })[session.role];
    layout();
    $("app").innerHTML = `
      ${session.role === "combined" ? '<p class="neutral">Roluri grupate pe acest ecran. Alerta și răspunsul trec prin celălalt dispozitiv, prin Bluetooth.</p>' : ""}
      <div id="link" aria-live="polite"></div>
      ${simulation || session.role === "relay" ? '<section id="relay" class="transport"></section>' : ""}
      <div class="${grouped ? "grid" : "stack"}">
        ${phones.map(p => '<section id="phone' + p.slot + '" class="card stack"></section>').join("")}
        ${desk ? '<section class="card stack desk"><div class="cardhead"><span class="mark">' + display +
          '</span><div><h2>Dispecerat</h2><p class="fine" id="total"></p></div></div><div id="cases" class="stack" aria-live="polite"></div><div id="codes"></div></section>' : ""}
      </div>
      ${simulation ? controls() : ["phone", "relay"].includes(session.role) ? options() : ""}`;
    populateOptions();
    if (session.role === "phone") $("app").after($("reset"));
    if (session.role === "desk") {
      $("codes").innerHTML = `<details open><summary>Coduri de participant</summary>
        <p class="fine">Arată fiecărui participant doar codul său. Releul nu are nevoie de coduri.</p>
        ${session.codes.map((code, i) => '<p class="codes">' + name(i) + ' · ' + code.match(/.{4}/g).join(" ") + '</p>').join("")}
      </details>`;
    }
    if (simulation || session.role === "relay") renderRelay();
    phones.forEach(drawPhone);
    if (desk) drawDesk();
    if (!simulation) drawLink();
    configure();
    tick();
  }

  function options() {
    const allow = canRelay && session.role !== "relay";
    return `${allow ? '<section class="card stack consent"><h2>Ajută prin Bluetooth</h2><p class="fine">Cu acordul tău, aplicația poate retransmite automat mesaje criptate, inclusiv în fundal. Consumă baterie. Poți opri oricând.</p><button id="optIn">Permite retransmiterea</button><p class="fine" id="background" role="status"></p></section>' : ""}
      ${canRoute ? '<details id="routes"><summary>Stație prin Wi-Fi sau internet</summary><div class="stack"><p class="fine">Opțional, încearcă și stația organizatorului, în paralel cu Bluetooth. Adresa se aplică și mesajelor retransmise. Lasă gol pentru proba exclusiv prin Bluetooth.</p><label>Adresă de exercițiu<input type="url" id="origin" maxlength="255" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="http://192.168.10.8:8787"></label><button id="saveRoute">Salvează adresa</button><button id="removeRoute">Doar Bluetooth</button><p class="fine" id="network" role="status"></p></div></details>' : ""}`;
  }

  function populateOptions() {
    if ($("origin")) $("origin").value = session.origin || "";
    if ($("routes") && session.origin) $("routes").open = true;
  }

  function setup() {
    $("title").textContent = "Telefon participant";
    $("app").innerHTML = `<div class="card stack">
      <label>Codul de la dispecerat<input id="code" inputmode="numeric" autocomplete="off" placeholder="0000 0000 0000 0000" maxlength="19"></label>
      <p class="fine">Folosește doar codul de exercițiu de 16 cifre. Nu îl arăta voluntarului.</p>
      <button class="main" id="join">Continuă</button><button id="back">Înapoi</button></div>`;
    $("code").focus();
  }

  function controls() {
    return `<details id="experiments"><summary>Testează o întârziere sau o copie</summary>
      <div class="actions">
        <button id="hold">Blochează răspunsurile</button>
        <button id="repeat" disabled>Retrimite alerta A</button>
        <button id="replay" disabled>Redă prima confirmare A</button>
        <button id="wrong" disabled>Trimite copia A spre B</button>
      </div><p id="feedback" aria-live="polite"></p></details>
      <details><summary>Demonstrație într-un minut</summary><ol>
        <li>Cu releul oprit, trimite A. Oprește încercarea și observă durata fără răspuns. Reia aceeași alertă.</li>
        <li>Pornește releul. Când vezi primirea pe A, oprește releul și preia cazul A la dispecerat.</li>
        <li>Verifică telefonul A. Pornește releul din nou. Preluarea se confirmă, rămâne un singur caz.</li>
        <li>Trimite B din același loc. Repetă alerta A și redă prima confirmare. B rămâne doar cu primirea confirmată.</li>
      </ol></details>`;
  }

  function drawLink() {
    if (!$("link") || simulation) return;
    if (session.role === "phone" && native?.setActive && activeUntil === null) {
      $("link").innerHTML = "";
      return;
    }
    const isRelay = session.role === "relay";
    if (isRelay && !relay) {
      $("link").innerHTML = '<p>Cu acordul tău, mesajele criptate pot fi retransmise automat și în fundal. Consumă baterie. Nu vezi repere, motive sau coduri.</p>' +
        (relayState === "permission" ? '<p class="hint">Acordă acces la Bluetooth pentru a porni.</p>' : "");
      return;
    }
    const bits = [0, 1, 2].filter(i => mask & (1 << i)).map(i => ["A", "B", "dispecerat"][i]);

    const hints = {
      disabled: "Pornește Bluetooth în setările dispozitivului.",
      dial: isRelay ? "Releul pornește…" : "Se caută releul Bluetooth…", listen: "Releul așteaptă conexiuni.",
      retry: "Legătură întreruptă. Încercăm din nou.",
      permission: "Este necesar accesul la dispozitivele din apropiere.",
      unsupported: isRelay ? "Acest dispozitiv nu poate anunța releul BLE." : "Clientul BLE necesită Android 12+ sau un iPhone compatibil.",
      ready: "Conectat la releu."
    };
    const text = isRelay || grouped
      ? (bits.length ? "Conectate prin releu · " + bits.join(", ") : hints[status])
      : mask ? hints.ready : hints[status];
    $("link").innerHTML = '<div class="' + (mask ? 'good' : 'hint') + '">' + (text || hints.dial) +
      (status === "permission" ? ' <button id="permission">Acordă acces</button>' : '') + '</div>' +
      (session.origin ? '<p class="fine">Rută IP configurată în paralel.</p>' : "");
  }

  function renderRelay() {
    const root = $("relay");
    root.classList.toggle("live", relay);
    root.innerHTML = `<div class="radio"><span class="symbol">${waves}</span><div>
      <h2>Releu ${!relay ? "oprit" : simulation || ["listen", "ready"].includes(relayState) ? "pornit" : "în așteptare"}</h2><p class="fine" id="relayInfo"></p>
      </div></div>${simulation ? '<div class="route" aria-hidden="true"><span>A + B</span><i></i><span>Releu</span><i></i><span>Dispecerat</span></div>' : ""}
      <button id="switch">${relay ? "Oprește" : "Pornește"} releul</button>`;
    updateCount();
  }

  function updateCount() {
    if ($("relayInfo")) $("relayInfo").textContent = relay ? count + (simulation ? " pachete criptate transmise" : " pachete criptate procesate") :
      (simulation ? "Nu există traseu direct către dispecerat." : "Transmiterea este oprită.");
    if (simulation) {
      $("repeat").disabled = !relay || !phones[0].state;
      $("replay").disabled = $("wrong").disabled = !relay || !first || hold;
    }
  }

  const choices = values => values.map((value, i) => '<option value="' + i + '">' + value + '</option>').join("");
  function locate(i) {
    const grid = $("grid" + i);
    const quality = Number($("fix" + i).value);
    grid.toggleAttribute("hidden", !quality);
    const point = quality ? { x: Number(grid.dataset.x), y: Number(grid.dataset.y), quality } : null;
    $("position" + i).textContent = quality ? "Poziție fictivă · " + Mesh.fixes[quality].split(" · ")[0] : "Doar reperul fictiv";
    $("point" + i).textContent = Mesh.locationLabel({ point });
    if (point) {
      $("dot" + i).setAttribute("cx", String(5 + point.x * 10));
      $("dot" + i).setAttribute("cy", String(5 + point.y * 10));
    }
    if (i === orbitSlot) Orbit.preview(Number($("place" + i).value), Number($("reason" + i).value), point);
    return point;
  }

  function positionForm(i) {
    return `<details class="location"><summary id="position${i}">Poziție fictivă</summary>
      <div class="stack">
        <label>Precizie la trimitere<select id="fix${i}" data-fix="${i}">${choices(Mesh.fixes)}</select></label>
        <svg id="grid${i}" class="gridmap" data-map="${i}" data-x="${i ? 12 : 21}" data-y="${i ? 19 : 10}"
            viewBox="0 0 320 320" role="group" aria-label="Poziție fictivă. Mută punctul prin atingere sau cu săgețile." tabindex="0">
          <defs><pattern id="cells${i}" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M40 0H0V40" fill="none" stroke="#88ac9c" stroke-width="1"/></pattern></defs>
          <rect width="320" height="320" fill="url(#cells${i})"/>
          <path d="M0 165H320M165 0V320" stroke="#65877b" stroke-dasharray="4 4"/>
          <path fill="#123d36" d="M165 151l14 14-14 14-14-14z"/>
          <path d="M32 36V12l-6 10m6-10 6 10" stroke="#123d36" stroke-width="3" fill="none"/>
          <text x="23" y="58" fill="#123d36" font-size="17">N</text>
          <circle id="dot${i}" cx="0" cy="0" r="10" fill="#bf4114" stroke="white" stroke-width="3"/>
        </svg>
        <p class="fine" id="point${i}" aria-live="polite"></p>
        <p class="fine">Atinge grila sau folosește săgețile. Rombul este reperul. Un pătrat are 8 m. Nu folosim GPS.</p>
      </div></details>`;
  }

  document.addEventListener("change", event => {
    const slot = event.target.dataset.fix ?? event.target.dataset.field;
    if (slot !== undefined) locate(Number(slot));
  });

  function movePoint(event) {
    const grid = event.target.closest("[data-map]");
    if (!grid) return;
    let x, y;
    if (event.type === "click") {
      const area = grid.getBoundingClientRect();
      x = Math.floor((event.clientX - area.left) * 32 / area.width);
      y = Math.floor((event.clientY - area.top) * 32 / area.height);
    } else {
      const shift = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
      if (!shift) return;
      event.preventDefault();
      x = Number(grid.dataset.x) + shift[0];
      y = Number(grid.dataset.y) + shift[1];
    }
    grid.dataset.x = Math.min(31, Math.max(0, x));
    grid.dataset.y = Math.min(31, Math.max(0, y));
    locate(Number(grid.dataset.map));
  }
  document.addEventListener("click", movePoint);
  document.addEventListener("keydown", movePoint);

  function step(label, at, s, index) {
    const confirmed = at !== null;
    const detail = confirmed ? time(at) + (index ? " · după " + seconds(at - s.sent) : "") : "Fără confirmare";
    return `<li class="${confirmed ? 'done' : ''}"><span class="tick">${confirmed ? "✓" : index + 1}</span>
      <div><strong>${label}</strong><small>${detail}</small></div></li>`;
  }

  function geographic() {
    return session.role === "phone" && !session.origin && !!globalThis.SosFix?.supported;
  }

  function drawPhone(phone) {
    const i = phone.slot;
    const s = phone.state;
    const root = $("phone" + i);
    const previous = !s && $("place" + i) ? {
      place: $("place" + i).value, reason: $("reason" + i).value,
      fix: $("fix" + i).value, x: $("grid" + i).dataset.x, y: $("grid" + i).dataset.y
    } : null;
    const geo = s ? s.place === null : geographic();
    const fields = s ? "" : geo ?
      `<label>Ce se întâmplă?<select id="reason${i}">${choices(Mesh.reasons)}</select></label>` :
      `<label>Reper fictiv<select id="place${i}" data-field="${i}">${choices(Mesh.places)}</select></label>
        <label>Ce se întâmplă?<select id="reason${i}" data-field="${i}">${choices(Mesh.reasons)}</select></label>
        ${positionForm(i)}`;
    const focused = orbitSlot === i;
    root.classList.toggle("orbit-view", focused);
    if (!focused) delete root.dataset.phase;
    let html = `<div class="cardhead"><span class="mark ${i ? 'b' : ''}">${name(i)}</span>
      <div><h2>Telefon ${name(i)}</h2><p class="fine">Scenariu · fără semnal mobil</p></div></div>
      <button data-orbit="${i}">Deschide Orbită · ${name(i)}</button>`;
    if (focused) {
      trialControl();
      $("nextTrial").hidden = !canRepeat();
      Orbit.draw({root, phone, fields, time, seconds, geo,
        send: button => sendAlert(phone, button).catch(failure),
        detail: () => geo
          ? Mesh.reasons[Number($("reason" + i).value)] + (SosFix.automatic ? "" : ". " + SosFix.description())
          : Mesh.places[Number($("place" + i).value)] + " · " +
          Mesh.reasons[Number($("reason" + i).value)] + ". " + Mesh.locationLabel({point: locate(i)})});
    } else if (!s) {
      html += `<div class="stack form">${fields}
        <button class="main" data-send="${i}">Trimite alerta ${name(i)}</button>
        <p class="fine">Mesajul este criptat. Voluntarul nu îi poate citi conținutul.</p></div>`;
    } else {
      const received = s.received !== null;
      const taken = s.taken !== null;
      const active = s.until !== null;
      const label = taken ? "Preluare confirmată" : received ? "Primire confirmată" : "Livrare neconfirmată";
      const note = taken ? "Un operator a preluat cazul. Sosirea ajutorului nu este confirmată." :
        received ? "Alerta a ajuns la dispecerat. Încă nu ai confirmarea preluării." :
        active ? "Telefonul reîncearcă automat. Caută un releu în apropiere." : "Poți relua aceeași alertă când ai un releu în apropiere.";
      html += `<div><strong>${Mesh.places[s.place]}</strong><p>${Mesh.reasons[s.reason]}</p><p class="fine location-text">${Mesh.locationLabel(s)}</p></div>
        <div class="${received ? "good" : "wait"}" role="status"><strong>${label}</strong><p>${note}</p></div>
        <ol class="timeline">
          ${step("Trimitere inițiată", s.sent, s, 0)}
          ${step("Primire la dispecerat", s.received, s, 1)}
          ${step("Preluare de către operator", s.taken, s, 2)}
        </ol>`;
      if (!taken) {
        html += active ? `<p class="fine" id="timer${i}"></p><button data-stop="${i}">Oprește încercarea</button>` :
          `<p class="fine">Încercare oprită. Cazul deja primit rămâne la dispecerat.</p><button class="main" data-resume="${i}">Reia aceeași alertă</button>`;
      }
      if (s.stops.length) {
        html += s.stops.map(stop => '<small>' + (stop.received ? "Fără preluare confirmată" : "Fără răspuns") +
          " după " + seconds(stop.at - s.sent) + " de la trimitere.</small>").join("");
      }
    }
    if (!focused) root.innerHTML = html;
    if (geo && s) globalThis.SosFix?.receipt(phone);
    if (geo && !s) SosFix.mount(i);
    if (session.role === "phone" && $("routes")) {
      $("routes").hidden = s?.place === null || session.previousReceipt?.place === null;
    }
    if (!s && !geo) {
      if (previous) {
        $("place" + i).value = previous.place;
        $("reason" + i).value = previous.reason;
        $("grid" + i).dataset.x = previous.x;
        $("grid" + i).dataset.y = previous.y;
      }
      $("fix" + i).value = previous?.fix ?? "1";
      locate(i);
    }
    timer(phone);
    updateCount();
  }

  function timer(phone) {
    const element = $("timer" + phone.slot);
    if (element && phone.state) element.textContent = "Verificăm răspunsul încă " +
      Math.max(0, Math.ceil((phone.state.until - Date.now()) / 1000)) + " s. Ține aplicația deschisă.";
  }

  function drawDesk() {
    const cases = desk.state;
    const taken = cases.filter(c => c.taken !== null).length;
    $("total").textContent = (cases.length === 1 ? "1 caz" : cases.length + " cazuri") +
      " · " + (taken === 1 ? "1 preluat" : taken + " preluate");
    $("cases").innerHTML = cases.length ? cases.map((c, i) => `<article class="case stack">
      <div class="row"><h3>Caz ${name(c.slot)}</h3><span class="fine">Primit la ${time(c.received)}</span></div>
      <div><strong>${c.place === null ? (c.geo ? "Locul SOS" : "") : Mesh.places[c.place]}</strong><p>${Mesh.reasons[c.reason]}</p><p class="fine location-text">${c.place === null && !c.geo && !c.lateGeo ? "" : Mesh.locationLabel(c)}</p></div>
      ${c.taken === null ? '<button class="main" data-take="' + i + '">Preiau cazul ' + name(c.slot) + '</button>' :
        '<div class="good"><strong>Preluat la ' + time(c.taken) + '</strong><small class="stamp">Reacție operator · ' +
        seconds(c.taken - c.received) + '</small></div>'}
      </article>`).join("") : `<div class="empty">${display}<h3>Nicio alertă primită</h3>
        <p class="fine">Cazurile apar aici după ce trec prin releu.</p></div>`;
  }

  // Every transfer crosses a transport boundary, including the return path.
  function transmit(port, slot, packet) {
    if (!simulation) {
      if ((mask & (1 << port)) || (session.origin && port === slot)) native.send(port, slot, packet);
      return;
    }
    if (!relay || (port === 2 && hold)) return;
    const epoch = linkEpoch;
    const destination = port === 2 ? slot : 2;
    setTimeout(() => {
      if (!relay || epoch !== linkEpoch || (port === 2 && hold)) return;
      count++;
      updateCount();
      window.meshFrame(destination, slot, packet);
    }, 140);
  }

  window.meshFrame = async (port, slot, packet, via, stamp) => {
    if (!acceptsProbeEvent(stamp)) return;
    if (probe) {
      if (via === "ble") await probe.frame(port, slot, packet);
      return;
    }
    const g = generation;
    const epoch = linkEpoch;
    const radio = radioEpoch;
    try {
      if (port === 2 && desk) {
        const before = desk.state;
        const reply = await desk.receive(slot, packet);
        if (!reply || g !== generation) return;
        if (desk.state !== before) drawDesk();
        if (simulation && slot === 0 && !first) first = reply;
        if (epoch === linkEpoch) transmit(2, slot, reply);
      } else if (port === slot && phones[slot]) {
        const phone = phones[slot];
        let firstReceipt = false;
        const changed = await phone.confirm(packet, () => {
          // Read immediately before Mesh commits, after decryption. Two
          // replies may have started while the same SOS was unconfirmed.
          firstReceipt = phone.state.received === null;
          if (via === "ble" && session.role === "phone" && activeUntil !== null &&
              g === generation && radio === radioEpoch && phone === phones[slot]) {
            native.confirmed?.(slot, packet);
          }
        });
        if (changed && g === generation) {
          globalThis.SosFix?.check(phone);
          activate(phone, radioUntil(phone));
          drawPhone(phone);
          if (firstReceipt && phone.state.received != null && phone.state.lateGeoReady != null &&
              phone.lateGeoUntil != null) attempt(phone);
        }
      }
    } catch {
      if (g === generation) {
        globalThis.SosFix?.stop("unavailable");
        failure();
      }
    }
  };

  window.meshRelay = (enabled, bits, packets, state) => {
    if (simulation || !canRelay) return;
    relay = enabled;
    relayState = state;
    relayBits = bits;
    relayCount = packets;
    if ($("optIn")) {
      $("optIn").textContent = enabled ? "Oprește retransmiterea" : "Permite retransmiterea";
      $("background").textContent = !enabled && state !== "permission" ? "" :
        (state === "permission" ? "Acordă acces la Bluetooth pentru a porni." :
        ["listen", "ready"].includes(state) ? "Releu activ · " + relayCount + " pachete procesate." :
        state === "unsupported" ? "Telefonul nu poate anunța un releu BLE." : "Releul așteaptă Bluetooth.");
    }
    if (session.role === "relay" && $("relay")) {
      mask = relayBits;
      count = relayCount;
      status = relayState;
      renderRelay();
      drawLink();
    }
  };

  window.meshNetwork = state => {
    if (simulation || !canRoute) return;
    if (state === "invalid" && pendingOrigin !== null) {
      pendingOrigin = null;
      if (session.role === "phone" && !phones[orbitSlot].state) drawPhone(phones[orbitSlot]);
      error("Folosește o adresă HTTPS sau un IP privat cu HTTP, fără cale, cont sau parametri.");
      return;
    }
    if (pendingOrigin !== null && state === (pendingOrigin ? "configured" : "off")) {
      persist({ ...session, origin: pendingOrigin, trialRoute: 0 });
      native.setTrialDepth?.(0);
      pendingOrigin = null;
      error();
      $("mode").textContent = session.origin ? "BLE + IP" : "Bluetooth";
      layout();
      if ($("origin")) $("origin").value = session.origin;
      if (session.role === "phone" && !phones[orbitSlot].state) {
        globalThis.SosFix?.close();
        drawPhone(phones[orbitSlot]);
      }
      drawLink();
      tick();
    }
    if ($("network")) $("network").textContent = !session.origin ? "" : ({
      off: "Ruta IP este oprită.", configured: "Adresă salvată. Conexiunea se verifică la trimitere.",
      ready: "Stația IP a răspuns. Confirmările apar separat pe telefon.", retry: "Încă nu avem un răspuns IP valid."
    })[state] || "";
  };

  window.meshSignal = (dbm, stamp) => {
    if (!acceptsProbeEvent(stamp)) return;
    if (mask && probe && Number.isInteger(dbm) && dbm >= -127 && dbm < 0) probe.signal?.(dbm);
  };

  window.meshLink = (bits, forwarded, state, stamp) => {
    if (simulation || !acceptsProbeEvent(stamp)) return;
    if (session.role === "phone" && native?.setActive && activeUntil === null) return;
    const changed = mask !== bits;
    if (changed) radioEpoch++;
    if (session.role === "phone" && activeUntil !== null && !!bits !== !!mask)
      globalThis.TrialLog?.observe(phones[orbitSlot]?.state, bits ? "up" : "down");
    mask = bits;
    if (probe) {
      if (!bits) probe.signal?.(null);
      return probe.link(bits, state);
    }
    status = state;
    count = forwarded;
    drawLink();
    updateCount();
    if (changed) tick();
  };

  function attempt(phone) {
    const active = phone.state && phone.state.until !== null;
    if (phone.state) globalThis.SosFix?.check(phone);
    const packet = phone.outgoing({ canSendLateGeo: !!(mask & (1 << phone.slot)) });
    activate(phone, radioUntil(phone));
    if (packet) {
      // Only a supplementary frame requires the live foreground grant.
      if (packet === phone.state.packet) transmit(phone.slot, phone.slot, packet);
      else if (geographic() && (mask & (1 << phone.slot))) SosFix.sendPoint(phone, packet);
    } else if (active) drawPhone(phone);
    timer(phone);
  }

  function locationChanged(phone, ready) {
    if (phones[phone.slot] !== phone || !phone.state) return;
    SosFix.receipt(phone);
    if (ready) attempt(phone);
    else {
      activate(phone, radioUntil(phone));
      globalThis.TrialLog?.sending?.(phone.state, false);
    }
  }

  function tick() {
    try { phones.forEach(attempt); } catch { failure(); }
  }

  async function sendAlert(phone, button) {
    const slot = phone.slot;
    const pending = busy;
    if (busy[slot] || phone.state || phone !== phones[slot] || !button.isConnected) return;
    if (pendingOrigin !== null) {
      error("Se schimbă traseul. Încearcă din nou după confirmarea setării.");
      return;
    }
    pending[slot] = button.disabled = true;
    const geo = geographic();
    const manual = geo && $("fixToggle");
    if (manual) manual.disabled = true;
    try {
      const reason = Number($("reason" + slot).value);
      const sent = geo
        ? await SosFix.send(phone, reason, ready => locationChanged(phone, ready))
        : await phone.send(Number($("place" + slot).value), reason, locate(slot));
      if (sent && phones[slot] === phone) {
        drawPhone(phone);
        attempt(phone);
        if (geo && activeUntil !== null) SosFix.follow(phone);
        if (orbitSlot === slot) {
          window.scrollTo(0, 0);
          $("orbitTitle").focus({preventScroll: true});
        }
      }
    } catch (problem) {
      if (phones[slot] === phone) {
        if (geo) SosFix.stop("unavailable");
        throw problem;
      }
    } finally {
      pending[slot] = button.disabled = false;
      if (geo && button.isConnected && !phone.state && phones[slot] === phone) {
        // Saving may have failed after the one-time position was consumed.
        if (manual) manual.disabled = false;
        SosFix.close();
        SosFix.mount(slot);
      }
    }
  }

  async function handle(button) {
    const data = button.dataset;
    const id = button.id;
    if (data.role) return data.role === "phone" ? setup() : choose(data.role);
    if (id === "back") return start();
    if (id === "join") {
      const code = $("code").value.replace(/\s/g, "");
      try { Mesh.slotOf(code); } catch (e) { error(e.message); return; }
      return choose("phone", code);
    }
    if (id === "permission") {
      if (geographic() && SosFix.automatic && activeUntil !== null)
        return native.setActive(orbitSlot, true, activeUntil);
      return configure();
    }
    if (id === "optIn") return native.setRelay(!relay);
    if (id === "saveRoute" || id === "removeRoute") {
      if (session.role === "phone" && (busy[orbitSlot] || pendingOrigin !== null)) return;
      if (id === "saveRoute" && $("origin").value.trim() &&
          (phones[orbitSlot]?.state?.place === null || session.previousReceipt?.place === null)) {
        error("Această alertă poate fi reluată doar prin Bluetooth. Păstrează traseul actual.");
        return;
      }
      pendingOrigin = id === "removeRoute" ? "" : $("origin").value.trim();
      if (session.role === "phone" && !phones[orbitSlot].state) {
        Orbit.dismiss();
        globalThis.SosFix?.close();
        for (const id of ["sos", "alternative", "fixToggle"]) {
          if ($(id)) $(id).disabled = true;
        }
      }
      native.setRoute(pendingOrigin);
      return;
    }
    if (id === "trialPath") {
      if ($("trialPath").hidden || session.role !== "phone" || session.origin || busy[orbitSlot] || pendingOrigin !== null) return;
      Orbit.cancelGesture();
      if (geographic() && !phones[orbitSlot].state) {
        SosFix.close();
        SosFix.mount(orbitSlot);
      }
      persist({ ...session, trialRoute: trialDepth() ? 0 : 3 });
      native.setTrialDepth(trialDepth());
      trialControl();
      return;
    }
    if (id === "backSOS" || id === "nextTrial" || id === "previousReceipt") {
      if (session.role !== "phone" || busy[orbitSlot] || pendingOrigin !== null || button.hidden) return;
      const phone = phones[orbitSlot];
      const state = phone.state;
      const next = { ...session };
      const key = "phone" + orbitSlot;
      // A supervised depth belongs to one exercise only. A new SOS always
      // starts on automatic routing, including after an older app install.
      delete next.trialRoute;
      delete next.three;
      $("trialOptions").open = false;
      if (id === "previousReceipt") {
        if (state || !session.previousReceipt) return;
        next[key] = session.previousReceipt;
        delete next.previousReceipt;
      } else {
        if (id === "backSOS") {
          if (!state || state.taken !== null || (state.received === null && state.until !== null)) return;
          next.previousReceipt = { ...state, until: null };
        } else {
          if (!canRepeat()) return;
          delete next.previousReceipt;
        }
        delete next[key];
      }
      globalThis.SosFix?.stop();
      persist(next);
      activate(phone, null);
      start();
      window.scrollTo(0, 0);
      $("orbitTitle")?.focus({preventScroll: true});
      return;
    }
    if (id === "reset") {
      const question = session.role === "phone"
        ? "Ștergi legătura cu stația și alerta de pe acest telefon? Va fi nevoie de o configurare nouă."
        : "Ștergi datele acestei runde de pe acest dispozitiv?";
      if (!confirm(question)) return;
      globalThis.SosFix?.close();
      if (canRelay) native.setRelay(false);
      if (canRoute) native.setRoute("");
      localStorage.removeItem(storageKey);
      globalThis.TrialLog?.reset();
      session = {};
      window.scrollTo(0, 0);
      return native ? start() : choose("sim");
    }
    if (id === "switch") {
      if (native && !simulation) return native.setRelay(!relay);
      relay = !relay;
      linkEpoch++;
      renderRelay();
      tick();
      return;
    }
    if (id === "hold") {
      hold = !hold;
      button.textContent = hold ? "Permite răspunsurile" : "Blochează răspunsurile";
      $("feedback").textContent = hold ? "Răspunsurile se opresc la releu." : "Răspunsurile circulă din nou.";
      updateCount();
      tick();
      return;
    }
    if (id === "repeat") {
      transmit(0, 0, phones[0].state.packet);
      $("feedback").textContent = "Aceeași alertă A a fost retrimisă. Verifică numărul de cazuri.";
      return;
    }
    if (id === "replay" || id === "wrong") {
      const destination = id === "wrong" ? 1 : 0;
      const accepted = await phones[destination].confirm(first);
      if (accepted) drawPhone(phones[destination]);
      $("feedback").textContent = "Telefon " + name(destination) + (accepted ? " · confirmare primită." : " · copie ignorată.");
      return;
    }
    if (data.take !== undefined) {
      const c = desk.state[Number(data.take)];
      if (c && desk.take(c.id, c.slot)) drawDesk();
      return;
    }
    if (id === "overview") return showPhone(null);
    if (data.orbit !== undefined) return showPhone(Number(data.orbit));
    if (data.send !== undefined) return sendAlert(phones[Number(data.send)], button);
    if (data.stop !== undefined || data.resume !== undefined) {
      const phone = phones[Number(data.stop ?? data.resume)];
      globalThis.SosFix?.stop();
      if (data.stop !== undefined) phone.stop();
      else phone.resume();
      drawPhone(phone);
      attempt(phone);
    }
  }

  document.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (button && !button.disabled) handle(button).catch(failure);
  });
  setInterval(tick, 1500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });
  try {
    if (!crypto.subtle) throw new Error("Web Crypto");
    session = JSON.parse(localStorage.getItem(storageKey) || "{}");
    // Discard the old persistent switch without changing the paired station
    // or the active alert. New supervised tests have an explicit control.
    delete session.three;
    if (session.role === "phone" &&
        (session["phone" + Mesh.slotOf(session.code)]?.place === null || session.previousReceipt?.place === null))
      delete session.origin;
    if (!native && !session.role) choose("sim");
    else start();
  } catch {
    $("reset").hidden = false;
    failure();
  }
})();
