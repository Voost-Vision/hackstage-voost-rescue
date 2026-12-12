"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const modes = ["panorama", "detaliu", "simultan"];
  const number = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1 });
  const mode = () => document.body.dataset.mode;
  const liveMap = Cartografie(select);
  const simulation = globalThis.probaLocala;
  let cases = [], current, history = false, pending = null, uncertain = "";
  let online = false, lastView = "", toastTimer, lastRead = 0;
  let view = null;

  async function exchange(data) {
    if (simulation) return simulation.exchange(data);
    const response = await fetch("/screen", {
      method: "POST",
      headers: {"Content-Type":"application/json", "X-Voost-View":"harta", "X-Voost-Format":"geo-1"},
      body: JSON.stringify(data), signal: AbortSignal.timeout(1400)
    });
    if (!response.ok) throw Error();
    return response.json();
  }

  function normalize([key, name, stamp, , , reason, action, note, latest, point]) {
    const time = stamp.replace(/^Primit la /, "");
    const geo = globalThis.Mesh?.validGeo(point) ? point : null;
    const label = name.replace(/^Caz /, "");
    return {key, name, label, time, reason, action, note, latest, geo,
      id: name + "/" + time,
      accuracy: geo ? "±" + number.format(geo.accuracy) + " m" : "Indisponibilă",
      coords: geo ? geo.lat.toFixed(6) + ", " + geo.lon.toFixed(6) : "Coordonate indisponibile"};
  }

  function select(c) {
    if (!cases.includes(c)) return;
    current = c;
    history = !c.action;
    render(true);
    if (matchMedia("(max-width:880px),(max-height:595px)").matches) window.scrollTo(0, 0);
  }

  function queue() {
    const open = cases.filter(c => c.action);
    const taken = cases.length - open.length;
    $("group").textContent = history ? "Preluate" : "De preluat";
    $("count").textContent = history ? taken : open.length;
    $("history").textContent = history ? "De preluat · " + open.length : "Preluate · " + taken;
    $("history").disabled = !taken;
    $("history").setAttribute("aria-pressed", String(history));
    $("none").hidden = history || open.length > 0;
    $("none").textContent = online ? "Nu sunt alerte de preluat." : "Aștept legătura cu stația.";
    const visible = history ? cases.filter(c => !c.action) : open;
    const focus = document.activeElement?.dataset.case;
    const old = $("queue").scrollLeft;
    const rows = visible.map(c => {
      const row = $("row").content.firstElementChild.cloneNode(true);
      row.dataset.case = c.id;
      row.classList.toggle("done", !c.action);
      row.querySelector(".badge").textContent = c.label.split(" ")[0];
      row.querySelector("b").textContent = "SOS " + c.label;
      row.querySelector("time").textContent = c.time;
      row.querySelector(".summary").textContent = c.reason + (c.geo ? "" : " · Fără poziție");
      row.setAttribute("aria-pressed", String(current === c));
      row.onclick = () => select(c);
      return row;
    });
    $("queue").replaceChildren(...rows);
    $("queue").scrollLeft = old;
    rows.find(r => r.dataset.case === focus)?.focus({preventScroll:true});
  }

  function decision(c) {
    // Comanda este valabilă pentru o singură fișă a stației. Nu refolosim
    // elementul unei alerte după schimbarea selecției sau refacerea listei.
    const action = $("take").cloneNode(false);
    $("take").replaceWith(action);
    action.hidden = !c.action;
    action.disabled = !!pending || !online;
    const check = $("taken").firstElementChild.cloneNode(true);
    action.append(check, pending?.id === c.id ? "Se verifică preluarea…" : c.action);
    action.onclick = async () => {
      if (!online || pending || !action.isConnected || c !== current || !c.action) return;
      if (performance.now() - lastRead >= 2000) return offline();
      const request = { id:c.id, name:c.name, until:performance.now() + 2100 };
      pending = request;
      uncertain = "";
      render();
      try {
        await exchange({ take:c.key });
        // Doar noua stare publicată de stație poate confirma preluarea.
      } catch {
        if (pending === request) {
          unconfirmed();
          render();
        }
      }
    };
    $("taken").hidden = !!c.action;
    $("note").textContent = c.note || "Preluat la stație";
  }

  function detail(c) {
    $("empty").hidden = !!c;
    $("case").hidden = !c;
    if (!c) {
      $("take").disabled = true;
      $("standby").textContent = online ? "Aștept primul SOS" : "Aștept stația";
      $("waiting").textContent = online ? "Alertele apar aici în ordinea primirii." : "Recepția se conectează automat.";
      return;
    }
    $("case").classList.toggle("closed", !c.action);
    $("caseName").textContent = "SOS " + c.label;
    $("state").textContent = c.action ? "De preluat" : "Preluat";
    $("reason").textContent = c.reason;
    $("stamp").textContent = $("received").textContent = c.time;
    $("accuracy").textContent = c.accuracy;
    $("accuracy").classList.toggle("absent", !c.geo);
    $("coords").textContent = c.coords;
    $("copy").hidden = !c.geo;
    $("age").textContent = c.geo ? "Vechime la trimitere · " +
      (c.geo.ageMs < 1000 ? "sub 1" : number.format(Math.ceil(c.geo.ageMs / 100) / 10)) + " s"
      : c.action ? "Cazul poate fi preluat și fără poziție." : "Poziția nu a fost transmisă.";
    const [when, reaction] = c.note.split(" · ");
    $("next").textContent = c.action ? "În așteptarea preluării" : "Preluat de operator";
    $("operated").textContent = when.replace(/^Preluat la /, "");
    $("reaction").textContent = reaction || "";
    decision(c);
  }

  function render(frame = false) {
    document.body.dataset.online = String(online);
    document.body.dataset.radio = online && view.ready ? "ok" : "off";
    $("station").textContent = online ? (simulation ? "Stație simulată" : "Stație conectată") : view ? "Ultima stare cunoscută" : "Aștept stația";
    $("radio").textContent = online ? view.radio.replace(/^Bluetooth · /, "") : "Stație indisponibilă";
    $("totals").textContent = view?.total || "";
    $("totals").hidden = !view;
    const warning = !online && view ? "Stație indisponibilă. Datele nu se actualizează. Preluarea este suspendată."
      : uncertain ? uncertain + " · Preluare neconfirmată. Verifică starea înainte de a reîncerca."
      : pending && current?.id !== pending.id ? pending.name + " · Se verifică preluarea…"
      : online && !view.ready ? "Legătura radio este întreruptă. Poți prelua local. Confirmarea către telefon poate întârzia." : "";
    $("warning").hidden = !warning;
    $("warning").textContent = warning;
    queue();
    detail(current);
    liveMap.show(current, cases, mode(), frame);
    if (frame) {
      const active = $("queue").querySelector('[aria-pressed="true"]');
      if (active) {
        const rect = active.getBoundingClientRect(), panel = document.querySelector("aside");
        if (rect.left < 0 || rect.right > innerWidth) $("queue").scrollLeft += rect.left - $("queue").getBoundingClientRect().left;
        if (rect.bottom > panel.getBoundingClientRect().bottom || rect.top < panel.getBoundingClientRect().top)
          panel.scrollTop += rect.top - panel.getBoundingClientRect().top - 55;
      }
    }
  }

  function unconfirmed() {
    uncertain = pending.name;
    pending = null;
  }

  function display(next) {
    if (!next || !Array.isArray(next.cards)) throw Error();
    lastRead = performance.now();
    const fingerprint = JSON.stringify(next);
    const expired = pending && lastRead >= pending.until;
    if (online && lastView === fingerprint && !expired) return;
    const entries = next.cards.map(normalize);
    const known = new Map(cases.map(c => [c.id,c]));
    const arrived = entries.find(c => c.latest && c.action && !known.has(c.id));
    const previous = current?.id;
    const old = entries.find(c => c.id === previous);
    // O retransmitere a aceleiași cereri nu constituie o nouă măsurătoare.
    for (const entry of entries) {
      const first = known.get(entry.id);
      if (first) Object.assign(entry, {geo:first.geo, coords:first.coords, accuracy:first.accuracy});
    }
    current = arrived || old || entries.find(c => c.action) || entries[0];
    if (arrived || !old || (current && !current.action && known.get(current.id)?.action))
      history = !!current && !entries.some(c => c.action);
    if (!entries.some(c => !c.action)) history = false;
    cases = entries;
    if (pending && entries.some(c => c.id === pending.id && !c.action)) pending = null;
    else if (expired) unconfirmed();
    if (uncertain && !cases.some(c => c.name === uncertain && c.action)) uncertain = "";
    online = true;
    view = next;
    lastView = fingerprint;
    render(previous !== current?.id);
    if (arrived) window.scrollTo(0, 0);
  }

  function offline() {
    const expired = pending && performance.now() >= pending.until;
    if (expired) unconfirmed();
    if (!online && !expired && document.body.dataset.online) return;
    online = false;
    render();
  }

  async function refresh() {
    try { display(await exchange({})); }
    catch { offline(); }
    setTimeout(refresh, online ? 220 : 550);
  }

  $("history").onclick = () => {
    history = !history;
    queue();
    $("queue").scrollLeft = 0;
  };
  $("copy").onclick = async () => {
    const c = current;
    if (!c?.geo) return;
    try {
      await navigator.clipboard.writeText(c.coords);
      $("toast").textContent = "Coordonate copiate · " + c.name;
    } catch {
      $("toast").textContent = "Selectează coordonatele pentru a le copia.";
    }
    clearTimeout(toastTimer);
    $("toast").hidden = false;
    toastTimer = setTimeout(() => { $("toast").hidden = true; }, 2500);
  };
  function layout() {
    const name = location.hash.slice(1);
    document.body.dataset.mode = modes.includes(name) ? name : modes[0];
    for (const link of document.querySelectorAll("nav a")) {
      if (link.hash.slice(1) === mode()) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    render(true);
  }
  window.addEventListener("hashchange", layout);
  layout();
  function clock() {
    $("clock").textContent = new Date().toLocaleTimeString("ro-RO", {hour12:false});
    if (online && performance.now() - lastRead >= 2000) offline();
  }
  clock();
  setInterval(clock, 1000);
  if (simulation) $("sim").hidden = false;
  refresh();
})();
