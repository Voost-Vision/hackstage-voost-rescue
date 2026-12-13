"use strict";

(() => {
  const byId = id => document.getElementById(id);
  const simulated = new URLSearchParams(location.search).get("simulare") === "1";
  const letter = slot => ["A", "B"][slot];
  const number = index => "#" + String(index + 1).padStart(2, "0");
  const clock = new Intl.DateTimeFormat("ro-RO", { timeStyle: "medium", hour12: false });
  const date = new Intl.DateTimeFormat("ro-RO", { dateStyle: "short", timeStyle: "medium", hour12: false });
  function duration(ms) {
    if (ms < 0) return "ceas modificat";
    if (ms < 1000) return ms + " ms";
    return (ms / 1000).toFixed(1).replace(".", ",") + " s";
  }
  const connect = byId("connect");
  const stop = byId("stop");
  const dialog = byId("confirm");
  const filters = [...document.querySelectorAll(".filters button")];
  const phones = [];
  let station, relay, simulator, releaseLock, interval;
  let displayed = [], confirming = null;
  let filter = "all";
  let blocked = false;

  function status(state, delay) {
    const labels = {
      idle: ["Deconectat", "Pornește releul pe Android, apoi selectează-l din fereastra Bluetooth."],
      selecting: ["Alege releul", "Selectează dispozitivul în fereastra browserului."],
      cancelled: ["Niciun releu selectat", "Verifică dacă releul Android este pornit și încearcă din nou."],
      denied: ["Acces refuzat", "Verifică permisiunile Bluetooth în browser și în sistem."],
      unsupported: ["Bluetooth indisponibil", "Folosește Chrome sau Edge cu Web Bluetooth activ ori deschide testul simulat."],
      connecting: ["Se conectează…", "Se activează notificările și se înregistrează dispeceratul."],
      connected: ["Conectat", "Stația poate primi alerte și răspunde prin releu."],
      retrying: ["Legătură întreruptă", `Reîncercare automată în ${delay} s. Poți prelua cazurile primite și în pauză.`],
      blocked: ["Stație oprită", "Verifică mesajul de mai sus."]
    };
    if (simulated) {
      labels.idle = ["Oprit", "Trimite alerte de pe telefoanele simulate, apoi pornește releul."];
      labels.connected = ["Pornit", "Oprește releul după primire și preia un caz. Apoi pornește-l din nou."];
    }
    byId("radio").dataset.state = state;
    [byId("link").textContent, byId("hint").textContent] = labels[state];
    connect.disabled = ["selecting", "connecting", "unsupported", "blocked"].includes(state);
    connect.textContent = simulated ? (state === "connected" ? "Oprește releul" : "Pornește releul") :
      state === "connected" ? "Deconectează releul" :
      state === "retrying" ? "Reconectează acum" : "Conectează releul";
    stop.hidden = !["retrying", "connecting"].includes(state);
    stop.textContent = state === "connecting" ? "Anulează conectarea" : "Oprește reconectarea";
  }

  function block(message, canReset = false) {
    blocked = true;
    clearInterval(interval);
    station?.close();
    relay?.stop();
    if (dialog.open) dialog.close("cancel");
    byId("error").hidden = false;
    byId("error").textContent = message;
    byId("setup").hidden = true;
    byId("reset").disabled = !canReset;
    for (const button of document.querySelectorAll(".workspace button")) button.disabled = true;
    status("blocked");
  }

  function failed() {
    block(simulated ? "Simularea s-a oprit. Reîncarcă pagina pentru un test nou." :
      "Cazurile nu au putut fi salvate. Verifică spațiul și permisiunile de stocare, apoi reîncarcă pagina.");
  }

  function ask(title, description, label, action, danger = false) {
    byId("question").textContent = title;
    byId("description").textContent = description;
    byId("approve").textContent = label;
    byId("approve").className = danger ? "danger" : "primary";
    dialog.returnValue = "";
    dialog.onclose = () => {
      confirming = null;
      if (dialog.returnValue === "yes") action();
    };
    dialog.showModal();
  }

  function locationText(c) {
    if (c.place !== null) return [Mesh.places[c.place], c.point && Mesh.locationLabel(c)].filter(Boolean).join(" · ");
    return c.geo || c.lateGeo ? Mesh.locationLabel(c) : "";
  }

  function showLocation(item, c) {
    const place = item.querySelector(".place");
    const label = locationText(c);
    place.hidden = !label;
    place.querySelector("span").textContent = label;
  }

  function takeDescription(c) {
    return [Mesh.reasons[c.reason], locationText(c), date.format(c.received)].filter(Boolean).join(" · ") +
      "\n\nÎți asumi acest caz. Telefonul poate afla preluarea la următoarea cerere prin releu.";
  }

  function take(c, index) {
    const title = "Preiei cazul " + number(index) + " de la telefonul " + letter(c.slot) + "?";
    confirming = index;
    ask(title, takeDescription(c), "Confirmă preluarea", () => {
      if (blocked) return;
      try {
        if (!station.take(c.id, c.slot)) return;
        render();
        byId("notice").textContent = `Ai preluat cazul ${number(index)}. Verifică pe telefonul ${letter(c.slot)} dacă a ajuns confirmarea.`;
        byId("notice").focus();
      } catch { failed(); }
    });
  }

  function updateClock() {
    const now = Date.now();
    byId("clock").textContent = clock.format(now);
    for (const item of document.querySelectorAll("[data-since]")) {
      const ms = now - Number(item.dataset.since);
      item.textContent = ms < 0 ? "Ceas modificat" : "Așteptare " + Math.floor(ms / 1000) + " s";
    }
  }

  function render() {
    displayed = station.cases;
    const cases = displayed.map((c, i) => ({ c, i }));
    const pending = cases.filter(({ c }) => c.taken === null);
    const taken = cases.filter(({ c }) => c.taken !== null).sort((a, b) => b.c.taken - a.c.taken);
    const groups = { all: [...pending, ...taken], pending, taken };
    for (const button of filters) {
      button.setAttribute("aria-pressed", String(button.id === filter));
      button.querySelector("span").textContent = groups[button.id].length;
    }
    const empty = byId("empty");
    empty.hidden = groups[filter].length > 0;
    empty.querySelector("h3").textContent = {
      all: "Încă nu ai primit alerte", taken: "Niciun caz preluat", pending: "Nicio alertă în așteptare"
    }[filter];
    empty.querySelector("p").textContent = filter === "all" ?
      (simulated ? "Trimite o alertă simulată și pornește releul." :
        "Alertele primite prin releu apar aici, în ordinea primirii.") :
      "Alege „Toate” pentru a vedea lista completă.";

    const focus = document.activeElement.dataset.case;
    const list = byId("cases");
    list.replaceChildren();
    for (const { c, i } of groups[filter]) {
      const item = byId("case-template").content.firstElementChild.cloneNode(true);
      const done = c.taken !== null;
      const phone = "Telefon " + letter(c.slot);
      item.classList.toggle("done", done);
      item.querySelector(".number").textContent = number(i);
      item.querySelector(".phone-label").textContent = phone;
      item.querySelector(".state").textContent = done ? "Preluat" : "În așteptare";
      item.querySelector("h3").textContent = Mesh.reasons[c.reason];
      showLocation(item, c);
      const button = item.querySelector("button");
      button.hidden = done;
      button.dataset.case = i;
      button.setAttribute("aria-label", `Preia cazul ${number(i)}, ${phone}`);
      button.onclick = () => take(station.cases[i], i);
      const [received, taken] = item.querySelectorAll("time");
      received.textContent = date.format(c.received);
      taken.textContent = done ? date.format(c.taken) : "—";
      const timer = item.querySelector(".duration");
      if (done) timer.textContent = "Reacție " + duration(c.taken - c.received);
      else timer.dataset.since = c.received;
      list.append(item);
      if (focus === String(i) && !done) button.focus({ preventScroll: true });
    }
    updateClock();
  }

  async function receive(slot, packet) {
    if (blocked) return null;
    try {
      const reply = await station.receive(slot, packet);
      if (blocked) return null;
      const cases = station.cases;
      if (cases === displayed) return reply;
      if (confirming !== null && displayed[confirming] !== cases[confirming]) {
        byId("description").textContent = takeDescription(cases[confirming]);
      }
      if (cases.length > displayed.length) {
        const index = cases.length - 1;
        render();
        byId("notice").textContent = `Alertă nouă ${number(index)} de la telefonul ${letter(cases[index].slot)}.` +
          (filter === "taken" ? " Alege „În așteptare” pentru a o vedea." : "");
      } else {
        // Completarea nu schimbă ordinea, filtrul sau butonul apăsat.
        for (const item of byId("cases").children) {
          const i = item.querySelector("button").dataset.case;
          if (cases[i] !== displayed[i]) showLocation(item, cases[i]);
        }
        displayed = cases;
      }
      return reply;
    } catch {
      if (!blocked) failed();
      return null;
    }
  }

  function renderPhones() {
    simulator.phones.forEach(({ state: s }, i) => {
      const card = phones[i];
      const button = card.querySelector("button");
      const message = card.querySelector("p");
      const label = !s ? "Nicio alertă trimisă" : s.taken !== null ? "Preluare confirmată" :
        s.received !== null ? "Primire confirmată" : "Primire neconfirmată";
      if (message.textContent !== label) message.textContent = label;
      if (!s) return;
      const stopped = s.until === null;
      button.disabled = !stopped || s.taken !== null;
      button.textContent = s.taken !== null ? "Încheiat" : stopped ? "Reia trimiterea" : "Se repetă";
      const [sent, received, taken] = card.querySelectorAll("dd");
      sent.textContent = clock.format(s.sent);
      received.textContent = s.received === null ? "—" : duration(s.received - s.sent);
      taken.textContent = s.taken === null ? "—" : duration(s.taken - s.sent);
      const elapsed = (s.taken ?? (stopped ? s.stops.at(-1).at : Date.now())) - s.sent;
      const history = s.stops.map(stop => (stop.received ? "Fără preluare" : "Fără răspuns") +
        " la " + duration(stop.at - s.sent) + ". ").join("");
      card.querySelector("small").textContent = history + (stopped && s.taken === null ?
        "Trimitere oprită." : "Observare " + duration(elapsed));
    });
  }

  async function simulate(action) {
    try {
      await action();
      if (!blocked) renderPhones();
    } catch { failed(); }
  }

  function setupSimulation() {
    document.title = "SIMULARE · " + document.title;
    document.querySelector(".simulated").hidden = false;
    dialog.querySelector(".badge").textContent = "EXERCIȚIU · SIMULARE";
    byId("mode").textContent = "Consolă Bluetooth";
    byId("mode").href = location.pathname;
    byId("subtitle").textContent = "Simulare fără Bluetooth. Timpii arată cât a trecut de la trimitere până la fiecare confirmare pe telefon.";
    byId("radio-title").textContent = "Releu simulat";
    byId("storage").textContent = "Reîncărcarea încheie testul. Cazurile și codurile Bluetooth rămân neschimbate.";
    byId("setup").hidden = true;
    byId("phones").hidden = false;
    simulator = new Simulator(station.codes, receive);
    for (const slot of [0, 1]) {
      const card = byId("phone-template").content.firstElementChild.cloneNode(true);
      const name = "Telefon " + letter(slot);
      card.querySelector("h2").textContent = name;
      const button = card.querySelector("button");
      button.setAttribute("aria-description", name);
      button.onclick = () => simulate(() => simulator.send(slot));
      byId("phones").append(card);
      phones.push(card);
    }
    renderPhones();
    status("idle");
    connect.onclick = () => {
      simulator.toggle();
      status(simulator.connected ? "connected" : "idle");
      simulate(() => simulator.pulse());
    };
    interval = setInterval(() => simulate(() => simulator.pulse()), 1000);
  }

  function setupRadio() {
    byId("code-a").textContent = station.codes[0].match(/.{4}/g).join(" ");
    byId("code-b").textContent = station.codes[1].match(/.{4}/g).join(" ");
    if (!navigator.bluetooth?.requestDevice) return status("unsupported");
    relay = new DesktopBLE.Relay(navigator.bluetooth, receive, status);
    status("idle");
    byId("mode").onclick = event => {
      if (!["connected", "retrying", "connecting"].includes(byId("radio").dataset.state)) return;
      event.preventDefault();
      ask("Deschizi testul simulat?", "Legătura Bluetooth se va închide. Cazurile rămân salvate în acest profil.",
        "Deschide testul", () => { location.href = byId("mode").href; });
    };
    connect.onclick = () => {
      const state = byId("radio").dataset.state;
      if (state === "connected") relay.stop();
      else if (state === "retrying") relay.retry();
      else relay.choose();
    };
    stop.onclick = () => relay.stop();
  }

  function reset() {
    ask(simulated ? "Reiei simularea?" : "Resetezi dispeceratul?",
      simulated ? "Se șterg doar alertele celor două telefoane simulate." :
        "Se închide legătura și se șterg toate cazurile locale. Ambele telefoane vor avea nevoie de coduri noi. Această acțiune este definitivă.",
      simulated ? "Reia simularea" : "Șterge și schimbă codurile", () => {
        blocked = true;
        station?.close();
        relay?.stop();
        try {
          if (!simulated) new Station(localStorage, true);
          location.reload();
        } catch { failed(); }
      }, true);
  }

  for (const button of filters) {
    button.onclick = () => {
      filter = button.id;
      byId("notice").textContent = "";
      render();
    };
  }
  byId("reset").onclick = reset;
  byId("notice").tabIndex = -1;
  updateClock();
  setInterval(updateClock, 1000);

  function start() {
    try {
      station = new Station(simulated ? null : localStorage);
    } catch {
      block("Datele locale nu pot fi citite. Verifică stocarea sau resetează exercițiul pentru a porni cu alte coduri.", true);
      return;
    }
    byId("reset").disabled = false;
    if (simulated) setupSimulation();
    else setupRadio();
    render();
  }

  window.addEventListener("pagehide", () => {
    blocked = true;
    station?.close();
    relay?.stop();
    clearInterval(interval);
    releaseLock?.();
  });
  window.addEventListener("pageshow", e => { if (e.persisted) location.reload(); });
  if (!isSecureContext || !crypto.subtle || !globalThis.Mesh) {
    block("Lipsește Web Crypto sau modulul comun. Deschide consola de pe adresa locală indicată în ghid.");
  } else if (simulated) {
    start();
  } else {
    window.addEventListener("storage", event => {
      if (event.key === Station.key || event.key === null) {
        block("Datele locale s-au schimbat în altă filă. Reîncarcă pagina.");
      }
    });
    if (navigator.locks) {
      navigator.locks.request(Station.key, { ifAvailable: true }, lock => {
        if (!lock) return block("Dispeceratul e deschis în altă filă. Închide acea filă și reîncarcă pagina.");
        start();
        return new Promise(resolve => { releaseLock = resolve; });
      }).catch(() => block("Nu se poate rezerva stocarea locală. Verifică permisiunile browserului."));
    } else start();
  }
})();
