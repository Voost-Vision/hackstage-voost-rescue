"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const { Round, time, age, staleAfter } = Exercise;
  let round, notice, zoom = 0, busy = false;

  function feedback(message, error = false) {
    clearTimeout(notice);
    $("feedback").textContent = message;
    if (!error) notice = setTimeout(() => { $("feedback").textContent = ""; }, 4500);
  }

  function row(item) {
    const { id, origin, reason, latest, received, taken } = item;
    const active = id === round.selected;
    let hint = "";
    if (taken !== null) hint = `<span class="complete">${icon("check")} Preluat</span>`;
    else if (!origin.precision && !latest) hint = '<span class="muted">Doar reper</span>';
    else if (latest && round.now - latest.at >= staleAfter) hint = '<span class="warning">Poziție veche</span>';
    else if (active) hint = '<span class="current">Selectat</span>';
    return `<button class="row" data-pick="${id}" aria-pressed="${active}">
      <span class="letter">${id}</span>
      <span class="summary"><strong>${origin.name}</strong><span>${reason}</span></span>
      <span class="times"><time>${time(taken ?? received)}</time>${hint}</span>
    </button>`;
  }

  function phones() {
    for (const phone of round.phones) {
      const id = "AB"[phone.slot], { taken, until } = phone.state;
      const resume = taken === null && until === null;
      const state = taken === null ? "Alertă primită" : "Alertă preluată";
      $("phone" + id).innerHTML = `<span>${icon("phone")}Telefon ${id}</span>
        ${resume ? `<button data-resume="${phone.slot}" title="Reia aceeași alertă după expirare">Reia ${id}</button>` : ""}
        <strong class="${taken === null ? "" : "complete"}">${icon(taken === null ? "check" : "take")}${state}</strong>`;
    }
  }

  function detail() {
    const { id, origin, sent, latest, taken, received } = round.current;
    const position = (point, when) => {
      const accuracy = point.precision === null
        ? (point === origin ? "Doar reperul · fără coordonate" : "Precizie necunoscută")
        : "Precizie ±" + point.precision + " m";
      const meters = Math.round(Math.hypot(point.x - origin.x, point.y - origin.y) / 2);
      const distance = point === latest && origin.precision ? " · " + meters + " m de SOS" : "";
      return `<h3>${point.name}</h3>
        <p><time>${time(when)}</time> · acum ${age(round.now - when)}</p>
        <div class="precision">${accuracy}${distance}</div>`;
    };
    $("origin").innerHTML = `<h2>${icon("pin")}SOS inițial · ${id}</h2>${position(origin, sent)}`;
    const old = latest && round.now - latest.at >= staleAfter;
    const absence = origin.precision ? "Fără actualizări" : "Fără poziție";
    $("last").innerHTML = `<h2>${icon("target")}Ultima poziție · ${id} ${old ? '<span class="warning">Veche</span>' : ""}</h2>
      ${latest ? position(latest, latest.at) :
        `<h3>${absence}</h3><p>Doar datele din SOS</p><div class="precision">Niciun raport ulterior</div>`}`;
    const slot = "AB".indexOf(id);
    const pending = slot >= 0 && round.phones[slot].state.taken === null;
    const status = pending ? "Confirmare în așteptare" : slot >= 0 ? "Confirmat pe telefon" : "Înregistrat local";
    $("action").innerHTML = taken === null
      ? `<button id="take" data-id="${id}">${icon("take")}Preiau cazul ${id}</button>
          <p>Primit la ${time(received)}</p>`
      : `<strong>${icon("take")}${id} · Preluat la ${time(taken)}</strong><p>${status}</p>`;
  }

  function render() {
    const open = round.ordered(false), taken = round.ordered(true);
    $("openCases").innerHTML = open.map(row).join("") || '<p class="empty">Toate cazurile au fost preluate.</p>';
    $("takenCases").innerHTML = taken.map(row).join("") || '<p class="empty">Niciun caz preluat.</p>';
    $("count").textContent = round.cases.size;
    $("waiting").textContent = open.length;
    $("taken").textContent = taken.length;
    $("sort").classList.toggle("reverse", round.newestFirst);
    $("sort").title = round.newestFirst ? "Cele mai noi primele. Inversează ordinea" : "Cele mai vechi primele. Inversează ordinea";
    $("sort").setAttribute("aria-label", $("sort").title);
    $("pair").textContent = round.pairOnly ? "Toate cazurile" : "Probă A/B";
    $("relay").setAttribute("aria-checked", round.online);
    $("relay").querySelector("span").textContent = round.online ? "Releu activ" : "Releu oprit";
    $("relay").title = round.online ? "Oprește releul simulat" : "Pornește releul simulat";
    $("clock").textContent = time(round.now);
    $("add").disabled = !round.canAdd;
    $("add").title = round.canAdd ? "Adaugă un SOS în scenariu" :
      round.pairOnly ? "Proba A/B are exact două cazuri" : "Ambele SOS-uri au fost generate";
    phones();
    detail();
    ParkMap(round, zoom);
  }

  function dialog(html) {
    $("content").innerHTML = html;
    $("modal").showModal();
  }

  function history() {
    const log = round.log.map(entry => `<li><time>${time(entry.at)}</time>${entry.message}</li>`);
    dialog(`<h2>Jurnalul exercițiului</h2>
      <p>Timpul avansează la comenzi. Rapoartele de poziție sunt inventate separat de SOS. Nu există urmărire în timp real.</p>
      <p>Preluarea înseamnă că operatorul și-a asumat cazul. Sosirea ajutorului rămâne neconfirmată.</p>
      <ol>${log.join("")}</ol>`);
  }

  function restart(pairOnly) {
    const mode = pairOnly ? "proba cu două alerte" : "scenariul cu șase alerte";
    dialog(`<h2>Începi ${mode}?</h2>
      <p>Se șterg modificările și jurnalul rundei curente. Releul va fi activ.</p>
      <div class="choices"><button id="cancel">Renunță</button>
        <button id="confirm" data-pair="${pairOnly}">Începe din nou</button></div>`);
  }

  async function handle(button) {
    const { pick, resume } = button.dataset;
    const eventBefore = round.log[0];
    const focused = document.activeElement === button;
    if (pick) {
      round.selected = pick;
    } else if (resume !== undefined) {
      await round.resume(Number(resume));
    } else switch (button.id) {
      case "take": await round.take(button.dataset.id); break;
      case "relay": await round.toggle(); break;
      case "update": round.newReport(); break;
      case "late": round.newReport(true); break;
      case "add": round.add(); break;
      case "advance":
        round.advance(300000);
        round.note("Au trecut 5 min. Verifică pozițiile și telefoanele.");
        break;
      case "sort": round.newestFirst = !round.newestFirst; break;
      case "plus": zoom++; break;
      case "minus": zoom--; break;
      case "fit": zoom = 0; break;
      case "history": return history();
      case "pair": return restart(!round.pairOnly);
      case "reset": return restart(round.pairOnly);
      case "cancel":
      case "close": return $("modal").close();
      case "confirm":
        round = await Round.start(button.dataset.pair === "true");
        zoom = 0;
        $("queue").scrollTop = 0;
        $("modal").close();
        break;
      default: return;
    }
    const fromMap = button.classList.contains("marker");
    render();
    if (pick || ["sort", "take", "confirm", "add", "relay"].includes(button.id)) {
      const current = document.querySelector('.row[aria-pressed="true"]');
      current.scrollIntoView({ block: "nearest" });
      if (focused && (pick || button.id === "take")) {
        (fromMap ? document.querySelector('.marker.selected') : current).focus({ preventScroll: true });
      }
    }
    if (round.log[0] !== eventBefore && button.id !== "confirm") feedback(round.log[0].message);
    else feedback("");
  }

  document.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (busy || !round || !button || button.disabled) return;
    busy = true;
    try {
      await handle(button);
    } catch (error) {
      feedback("Acțiunea a eșuat. " + error.message, true);
    } finally {
      busy = false;
    }
  });

  Round.start().then(value => {
    round = value;
    render();
    new ResizeObserver(() => ParkMap(round, zoom)).observe($("map"));
  }).catch(() => feedback("Exercițiul necesită Web Crypto și fișierul local web/mesh.js. Deschide index.html în Chrome.", true));
})();
