"use strict";

(() => {
  const { Exercise, oldAfter, age, clock } = Panorama;
  const $ = id => document.getElementById(id);
  const el = selector => document.querySelector(selector);
  const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const letter = slot => "AB"[slot];
  const display = (id, value) => { $(id).textContent = value; };
  const confirmation = phone => phone.taken ? "Alertă preluată" : "Alertă primită";
  const expired = phone => !phone.taken && phone.until === null;
  let round, active = 0, level = 0, busy = true, hideToast;

  function message(text) {
    display("note", text);
    clearTimeout(hideToast);
    $("toast").hidden = !$("sim").hidden;
    if (!$("toast").hidden) {
      display("toast", text);
      hideToast = setTimeout(() => { $("toast").hidden = true; }, 4000);
    }
  }

  function showSimulation(open) {
    $("sim").hidden = !open;
    $("simulate").setAttribute("aria-expanded", String(open));
    el(".cases").hidden = open;
    $("toast").hidden = true;
    if (open) {
      $("sim").scrollTop = 0;
      $("dismiss").focus();
    } else {
      $("simulate").focus();
    }
  }

  function locate(node, point) {
    node.style.left = point.x / 16 + "%";
    node.style.top = point.y / 7.4 + "%";
  }

  // Mărim desenul, nu și etichetele. La margini păstrăm în cadru originea
  // selectată și ultima măsurare, chiar dacă sunt pe maluri diferite.
  function zoom() {
    if (!round) return;
    const origin = round.origins[active], report = round.latest[active] || origin;
    const { clientWidth: w, clientHeight: h } = $("map");
    const start = !$("sim").hidden && w >= 800 ? $("sim").getBoundingClientRect().right : 0;
    const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
    const gap = Math.abs(origin.x - report.x) / 1600;
    const side = Math.min(140, w * .1);
    const limit = gap ? (w - start - side - 45) / (gap * w) : 2;
    const scale = Math.max(1, Math.min(1 + level * .22, limit));
    const x = w * scale * origin.x / 1600, y = h * scale * origin.y / 740;
    const px = w * scale * report.x / 1600, py = h * scale * report.y / 740;
    const left = clamp((w + start) / 2 - x,
      Math.max(w - w * scale, start + side - x, start + 40 - px),
      Math.min(0, w - side - x, w - (report.side === "reverse" ? 40 : 230) - px));
    const top = clamp(h / 2 - y,
      Math.max(h - h * scale, 145 - y, 44 - py),
      Math.min(0, h - 58 - y, h - (report.side === "below" ? 110 : 48) - py));
    const scene = $("scene").style;
    scene.width = scene.height = (scale * 100) + "%";
    scene.left = (level ? left : 0) + "px";
    scene.top = (level ? top : 0) + "px";
    $("in").disabled = level === 3 || scale >= limit;
    $("out").disabled = level === 0;
    const other = round.origins[1 - active];
    const otherX = left + w * scale * other.x / 1600;
    $("pin" + active).hidden = false;
    $("pin" + (1 - active)).hidden = level > 0 && (otherX < start + 80 || otherX > w - 80);
  }
  window.addEventListener("resize", zoom);

  function drawCase(slot) {
    const origin = round.origins[slot];
    const phone = round.phones[slot].state;
    const entry = round.entry(slot);
    const name = letter(slot);
    const status = confirmation(phone);
    const pin = $("pin" + slot), row = $("row" + slot), reading = $("phone" + slot);
    const taken = entry.taken !== null;
    for (const button of [pin, row, reading]) button.setAttribute("aria-pressed", String(active === slot));
    const zone = !entry.point;
    pin.classList.toggle("zone", zone);
    pin.setAttribute("aria-label", `SOS ${name} · ${zone ? "Zona " : ""}${origin.name} · ${clock(origin.sent)} · ${taken ? "Preluat" : "De preluat"}`);
    locate(pin, origin);
    pin.innerHTML = `<span class="${zone ? "outline" : "dot"}"></span>
      <span class="tag"><strong>SOS${zone ? "<small>Zonă</small>" : ""}</strong><span>Caz ${name}<time>${clock(origin.sent)}</time></span></span>`;
    row.innerHTML = `<span class="letter">${name}</span><b>${origin.name}</b>
      <span class="state ${taken ? "done" : ""}" title="${taken ? "Preluat" : "De preluat"}">${taken ? icon("accept") : ""}</span>
      <small>${icon("cell")} ${status}</small>`;
    row.setAttribute("aria-label", `Caz ${name} · ${origin.name} · ${taken ? "Preluat" : "De preluat"}. Telefon ${name} · ${status}`);
    reading.innerHTML = `<b>Telefon ${name}</b><small>${status}</small><small>${clock(phone.taken || phone.received)}</small>`;
  }

  function drawPosition() {
    const point = round.latest[active], pin = $("fix");
    const elapsed = point && round.time - point.measured;
    const old = Boolean(point && elapsed >= oldAfter);
    pin.hidden = !point;
    $("stale").hidden = !old;
    el(".position").classList.toggle("old", old);
    display("where", point ? point.name : "Fără poziție");
    if (!point) {
      if (round.entry(active).point) {
        display("where", "Fără raport ulterior");
        display("details", "Rămâne poziția din SOS");
      } else display("details", "Doar reperul de la SOS");
      return;
    }
    const ageText = "acum " + age(elapsed);
    const accuracy = point.accuracy === null ? "precizie necunoscută" : "±" + point.accuracy + " m";
    display("details", [clock(point.measured), ageText, accuracy].join(" · "));
    locate(pin, point);
    pin.classList.toggle("old", old);
    pin.classList.toggle("reverse", point.side === "reverse");
    pin.classList.toggle("below", point.side === "below");
    el(".flag b").textContent = (old ? "Poziție veche" : "Ultima poziție") + " · " + letter(active);
    el(".flag small").textContent = clock(point.measured) + " · " + ageText;
  }

  function draw() {
    const entry = round.entry(active), phone = round.phones[active].state;
    const count = round.station.desk.state.filter(c => c.taken).length;
    const name = letter(active);
    const point = round.latest[active];
    display("count", round.station.desk.state.length + " cazuri");
    display("taken", count + (count === 1 ? " preluat" : " preluate"));
    display("clock", clock(round.time));
    const action = round.connected ? "Oprește releul" : "Pornește releul";
    display("switch", action);
    el("#link span").textContent = round.connected ? "Releu conectat" : "Releu oprit";
    $("link").title = action;
    $("link").setAttribute("aria-label", el("#link span").textContent + " · " + action);
    $("link").classList.toggle("off", !round.connected);
    drawCase(0);
    drawCase(1);
    drawPosition();
    zoom();

    display("case", "Caz " + name);
    display("status", entry.taken ? "Preluat" : "De preluat");
    $("status").classList.toggle("done", Boolean(entry.taken));
    display("reason", Mesh.reasons[entry.reason]);
    display("received", "Primit la " + clock(entry.received));
    display("place", Mesh.places[entry.place]);
    display("sent", clock(phone.sent) + (entry.point
      ? " · " + Mesh.fixes[entry.point.quality].replace("veche de ", "") + " la SOS"
      : " · doar zona reperului"));
    $("sent").title = Mesh.locationLabel(entry);
    const retry = expired(phone) && entry.taken;
    $("take").disabled = Boolean(entry.taken && !retry);
    $("take").innerHTML = retry
      ? icon("undo") + "Reia alerta " + name
      : icon("accept") + (entry.taken ? "Preluat la " + clock(entry.taken) : "Preiau cazul " + name);
    const waiting = entry.taken && !phone.taken;
    $("answer").classList.toggle("wait", Boolean(waiting));
    $("answer").innerHTML = icon("cell") + (waiting
      ? (retry ? "Încercare expirată pe " : "Confirmare în așteptare pe ") + name
      : "Telefon " + name + " · " + confirmation(phone));

    display("simTitle", "Simulare · " + name);
    $("late").disabled = !point;
    $("clear").disabled = !point && !round.pending[active].length;
    $("old").disabled = !point;
    $("repeat").disabled = !round.connected;
    const times = [
      ["SOS trimis", phone.sent],
      ["Primire la stație", entry.received],
      ["Primire confirmată pe " + name, phone.received],
      ["Preluare la stație", entry.taken],
      ["Preluare confirmată pe " + name, phone.taken],
      ["Poziție măsurată", point?.measured],
      ["Poziție primită", point?.received]
    ];
    $("timing").innerHTML = times.map(([title, time]) =>
      `<div>${title}<b>${time ? clock(time) : "—"}</b></div>`).join("");
  }

  async function reset() {
    round = await new Exercise().begin();
    active = level = 0;
    display("note", "Selectează un SOS pe hartă sau unul dintre telefoane.");
    el(".dock").hidden = false;
    $("toast").hidden = $("loading").hidden = true;
    $("rows").hidden = false;
    $("fold").setAttribute("aria-expanded", "true");
    el(".cases").hidden = !$("sim").hidden;
  }

  async function switchLink() {
    await round.toggle();
    const missed = round.phones.some(({ state }) => expired(state));
    message(!round.connected ? "Releu oprit. Telefoanele păstrează ultima confirmare."
      : missed ? "Releu conectat. După expirare, reia alerta pentru a afla preluarea."
      : "Releu reconectat. Verifică separat confirmările pe A și B.");
  }

  const actions = {
    simulate() { showSimulation($("sim").hidden); },
    dismiss() { showSimulation(false); },
    fold() {
      $("rows").hidden = !$("rows").hidden;
      $("fold").setAttribute("aria-expanded", String(!$("rows").hidden));
    },
    link: switchLink,
    switch: switchLink,
    reset,
    in() { level++; },
    out() { level--; },
    fit() { level = 0; },
    report() { level = 0; message(round.report(active)); },
    late() { message(round.report(active, true)); },
    clear() {
      round.clearReports(active);
      message("Rapoartele simulate pentru " + letter(active) + " au fost șterse. Reperul SOS rămâne fix.");
    },
    old() {
      round.advance(60);
      message("Ceasul a avansat cu un minut pentru ambele cazuri. Pragul de vechime este 60 s.");
    },
    async repeat() {
      await round.duplicate(active);
      message("Același SOS a sosit din nou. Au rămas " + round.station.desk.state.length + " cazuri.");
    },
    async take() {
      const phone = round.phones[active];
      if (round.entry(active).taken) {
        phone.resume();
        await round.retry(active);
      } else {
        await round.take(active);
      }
      const name = letter(active);
      message(phone.state.taken ? "Telefonul " + name + " a primit confirmarea preluării."
        : expired(phone.state) ? "Cele 120 s au expirat. Reia alerta " + name + " pentru a verifica preluarea."
        : "Cazul " + name + " este preluat. Telefonul așteaptă reconectarea.");
    }
  };

  function failed() {
    display("loading", "Exercițiul nu a putut continua. Deschide index.html în Chrome, din copia completă a proiectului.");
    $("loading").hidden = false;
  }

  document.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (busy || !button || button.disabled) return;
    busy = true;
    try {
      if (button.hasAttribute("data-slot")) {
        active = Number(button.dataset.slot);
        level = 0;
        $("toast").hidden = true;
        display("note", "Comenzile se aplică la cazul " + letter(active) + ". Releul și ceasul sunt comune.");
      } else await actions[button.id]();
      draw();
    } catch (error) {
      failed();
      console.error(error);
    } finally {
      busy = false;
    }
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("sim").hidden) showSimulation(false);
  });
  reset().then(() => { draw(); busy = false; }).catch(failed);
})();
