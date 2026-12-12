"use strict";

(() => {
  const { sources, relays, station, scenarios, pairs, network, routes } = LabNetwork;
  const { Experiment } = MeshLab;
  const $ = id => document.getElementById(id);
  const storageKey = "voost.rescue.lab.v1";
  let lab, timer, selected = 0;
  let queue = Promise.resolve();
  let saved = true;

  function element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function showWarning(text) {
    $("warning").hidden = false;
    $("warning").textContent = text;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(lab.state));
      saved = true;
    } catch {
      saved = false;
      showWarning("Stocarea locală nu este disponibilă. Reîncărcarea poate pierde progresul.");
    }
  }

  function perform(action) {
    queue = queue.then(async () => {
      await action();
      save();
      render();
    }).catch(() => {
      pause();
      showWarning("Acțiunea nu s-a încheiat. Verifică dacă Web Crypto este disponibil sau resetează simularea.");
    });
  }

  function pause() {
    clearInterval(timer);
    timer = null;
    $("play").textContent = "Pornește";
  }

  function settings() {
    for (const [name, title] of Object.entries(scenarios)) $("scenario").add(new Option(title, name));
    $("scenario").add(new Option("Personalizat", ""));
    $("scenario").lastChild.disabled = true;
    $("scenario").onchange = event => {
      const name = event.target.value;
      perform(() => { lab.scenario(name); sync(); });
    };
    for (const id of [...sources, ...relays, station]) {
      const row = element("tr");
      const title = element("th");
      const label = element("label", id);
      title.append(label);
      row.append(title);
      for (const key of ["enabled", "internet", "wifi", "group", "bt"]) {
        if (key === "enabled" && !relays.includes(id)) continue;
        const field = element(key === "group" ? "select" : "input");
        if (key === "group") {
          for (const group of ["Verde", "Mov"]) field.add(new Option(group, group));
        } else {
          field.type = "checkbox";
          field.className = "toggle";
        }
        field.id = id + "-" + key;
        const names = { enabled: "Releu activ", internet: "Internet", wifi: "Wi-Fi", group: "Rețea", bt: "Bluetooth" };
        field.setAttribute("aria-label", names[key] + " " + id);
        if (key === "enabled") label.append(field);
        else {
          const cell = element("td");
          cell.append(field);
          row.append(cell);
        }
        field.onchange = () => {
          const value = key === "group" ? field.value : field.checked;
          change(id + " · " + names[key], value, config => { config.devices[id][key] = value; });
        };
      }
      $("devices").append(row);
    }
    for (const pair of pairs) {
      const button = element("button", pair.replace("-", " ↔ "));
      button.id = pair;
      button.onclick = () => {
        const on = !lab.state.config.neighbors.includes(pair);
        change("Vecini " + pair, on, config => {
          config.neighbors = on ? [...config.neighbors, pair] : config.neighbors.filter(p => p !== pair);
        });
      };
      $("neighbors").append(button);
    }
    for (const key of ["endpoint", "desk"]) {
      $(key).onchange = () => {
        const on = $(key).checked;
        change(key === "desk" ? "Legături dispecerat" : "Serviciu internet", on, config => { config[key] = on; });
      };
    }
    for (const id of ["loss", "seed"]) {
      $(id).onchange = () => {
        if (!$("loss").reportValidity() || !$("seed").reportValidity()) return;
        const loss = $("loss").valueAsNumber, seed = $("seed").valueAsNumber;
        perform(() => lab.conditions(loss, seed));
      };
    }
  }

  function change(label, value, apply) {
    perform(() => {
      apply(lab.state.config);
      lab.state.scenario = "";
      lab.log(null, label + " · " + (typeof value === "string" ? value : value ? "da" : "nu"));
      sync();
    });
  }

  function sync() {
    const { scenario, config, seed, loss } = lab.state;
    $("scenario").value = scenario;
    $("loss").value = loss;
    $("seed").value = seed;
    $("endpoint").checked = config.endpoint;
    $("desk").checked = config.desk;
    for (const [id, device] of Object.entries(config.devices)) {
      for (const [key, value] of Object.entries(device)) {
        const field = $(id + "-" + key);
        if (!field) continue;
        if (key === "group") field.value = value;
        else field.checked = value;
        field.disabled = key !== "enabled" && !device.enabled;
      }
    }
    for (const pair of pairs) $(pair).setAttribute("aria-pressed", config.neighbors.includes(pair));
  }

  function describe(path) {
    return path.length ? path[0].from + path.map(h => " → " + h.via + " → " + h.to).join("") : "";
  }

  function lane(start, end, title, delivered, at, batch, possible, active) {
    const section = element("div", "", "lane");
    const held = batch?.copies.reduce((best, copy) => copy.path.length > best.length ? copy.path : best, []);
    const path = delivered || possible[0] || held || [];
    const arrived = Boolean(delivered);
    const caption = arrived ? "Prima sosire la " + at / 1000 + " s"
      : !possible.length ? "Fără traseu complet"
      : active ? "În curs" : "Traseu posibil";
    const line = element("div", "", "heading");
    line.append(element("b", title), element("span", caption, !arrived && !possible.length ? "blocked" : ""));
    const strip = element("div", "", "strip" + (arrived ? " complete" : ""));
    function node(id) {
      strip.append(element("strong", id, relays.includes(id) ? "relay" : "terminal"));
    }
    node(start);
    for (const hop of path) {
      strip.append(element("span", hop.via, "connection"));
      node(hop.to);
    }
    if (path.at(-1)?.to !== end) {
      strip.append(element("span", "întrerupt", "connection broken"));
      node(end);
    }
    section.append(line, strip);
    if (!arrived && held?.length) {
      section.append(element("small", "Copie păstrată la " + held.at(-1).to + " · " + describe(held)));
    }
    return section;
  }

  function renderRoutes() {
    const { flows, phones, cases, config } = lab.state;
    const source = sources[selected];
    const phone = phones[selected];
    const entry = cases.find(c => c.slot === selected);
    const flow = flows[selected];
    const graph = network(config, source);
    const out = routes(graph, source, station);
    const back = routes(graph, station, source);
    const taken = entry?.taken != null;
    const kind = taken ? "taken" : "received";
    const active = phone?.until != null;
    $("lanes").replaceChildren(
      lane(source, station, "Dus · alertă", flow.receipts.alert, entry?.received, flow.out, out, active),
      lane(station, source, taken ? "Retur · preluare" : "Retur · primire", flow.receipts[kind],
        phone?.[kind], flow.reply, back, active && !!flow.reply)
    );
    $("metrics").textContent = "Salturi încercate " + flow.attempts + "  ·  Pierdute " + flow.lost +
      "  ·  Sosiri la O " + flow.arrivals;
    $("possibilities").textContent = "Trasee disponibile acum · " + out.length;
    $("paths").replaceChildren();
    if (!out.length) $("paths").append(element("p", "Verifică releele, vecinii sau conexiunea dispeceratului."));
    for (const path of out) $("paths").append(element("p", describe(path)));
    if (out.length) $("paths").append(element("p", "Aceleași legături sunt disponibile și în sens invers."));
    for (const tab of document.querySelectorAll("[data-focus]")) {
      tab.setAttribute("aria-pressed", Number(tab.dataset.focus) === selected);
    }
  }

  function actionButton(action, slot, label) {
    const button = element("button", label, "primary");
    button.dataset.action = action;
    button.dataset.slot = slot;
    return button;
  }

  function replaceIfChanged(id, content) {
    if (!$(id).firstChild?.isEqualNode(content)) $(id).replaceChildren(content);
  }

  function renderEndpoints() {
    const { phones, cases } = lab.state;
    const people = element("div"), desk = element("div");
    for (const [slot, phone] of phones.entries()) {
      const id = sources[slot];
      const row = element("div", "", "row");
      const status = !phone ? "Pregătit de exercițiu" : phone.taken !== null ? "Preluare confirmată"
        : phone.received !== null ? "Primire confirmată" : "Livrare neconfirmată";
      const info = element("div");
      info.append(element("strong", "Telefon " + id), element("p", status, phone?.received != null ? "yes" : ""));
      row.append(info);
      if (!phone) row.append(actionButton("send", slot, "Trimite " + id));
      else if (phone.taken === null && phone.until === null) {
        info.append(element("small", "Încercare încheiată"));
        row.append(actionButton("resume", slot, "Reia " + id));
      } else if (phone.taken !== null) row.append(element("span", "✓", "check"));
      people.append(row);
    }
    $("count").textContent = cases.length + (cases.length === 1 ? " caz" : " cazuri");
    if (!cases.length) desk.append(element("p", "Nicio alertă primită.", "empty"));
    for (const entry of cases) {
      const { slot, place, reason, received, taken } = entry;
      const row = element("div", "", "row");
      const info = element("div");
      info.append(element("strong", "Caz " + sources[slot] + " · " + Mesh.places[place]),
        element("p", Mesh.reasons[reason]), element("small", "Primit la " + received / 1000 + " s"));
      row.append(info);
      if (taken === null) row.append(actionButton("take", slot, "Preia " + sources[slot]));
      else row.append(element("strong", "Preluat la " + taken / 1000 + " s", "yes"));
      desk.append(row);
    }
    replaceIfChanged("phones", people);
    replaceIfChanged("cases", desk);
  }

  function renderTimes() {
    const phone = lab.state.phones[selected];
    const entry = lab.state.cases.find(c => c.slot === selected);
    $("times-title").textContent = "Cronologie · " + sources[selected];
    $("times").replaceChildren();
    const rows = [
      ["Trimitere", phone?.sent],
      ["Primire la dispecerat", entry?.received],
      ["Primire confirmată pe telefon", phone?.received],
      ["Acțiunea operatorului", entry?.taken],
      ["Preluare confirmată pe telefon", phone?.taken],
    ];
    for (const [name, time] of rows) {
      $("times").append(element("dt", name), element("dd", time == null ? "—" : (time - phone.sent) / 1000 + " s"));
    }
    let note = "Timpi de la trimitere. Linia indică un eveniment încă neobservat.";
    if (phone) {
      note = "Observare de la trimitere · " + (lab.state.time - phone.sent / 1000) + " s.";
      if (phone.until !== null) note += " Încercare activă încă " + (phone.until / 1000 - lab.state.time) + " s.";
      if (entry?.taken != null) note += " Reacție operator · " + (entry.taken - entry.received) / 1000 + " s.";
      if (phone.taken !== null) note += " Retur preluare · " + (phone.taken - entry.taken) / 1000 + " s.";
    }
    $("observation").textContent = note;
  }

  function render() {
    const { time, log } = lab.state;
    $("clock").textContent = [Math.floor(time / 60), time % 60].map(n => String(n).padStart(2, "0")).join(":");
    $("storage").textContent = saved ? "Progres salvat în acest browser." : "Progres doar în memorie.";
    renderRoutes();
    renderEndpoints();
    renderTimes();
    const events = element("div");
    if (!log.length) events.append(element("p", "Trimite o alertă de pe A sau B pentru a începe.", "empty"));
    for (const event of log) {
      const row = element("div", "", "event" + (event.lost ? " loss" : ""));
      row.append(element("span", event.time + " s"), element("b", sources[event.slot] ?? "·"),
        element("span", event.message), element("span", describe(event.path)));
      events.append(row);
    }
    replaceIfChanged("events", events);
  }

  document.addEventListener("click", event => {
    const { focus, action, slot, steps } = event.target.dataset;
    if (focus !== undefined) {
      selected = Number(focus);
      render();
    } else if (action) {
      perform(async () => {
        selected = Number(slot);
        await lab[action](selected);
      });
    } else if (steps) {
      pause();
      perform(async () => {
        for (let n = 0; n < Number(steps); n++) await lab.step();
      });
    }
  });

  $("play").onclick = () => {
    if (timer) return pause();
    $("play").textContent = "Pauză";
    timer = setInterval(() => perform(() => lab.step()), 1000);
  };
  $("restart").onclick = () => { pause(); $("reset").showModal(); };
  $("cancel").onclick = () => $("reset").close();
  $("clear").onclick = () => {
    $("reset").close();
    perform(() => {
      lab = new Experiment();
      selected = 0;
      $("warning").hidden = true;
      sync();
    });
  };

  try {
    lab = new Experiment(JSON.parse(localStorage.getItem(storageKey)) ?? undefined);
  } catch {
    lab = new Experiment();
    showWarning("Nu am putut restaura simularea. O sesiune nouă pornește de la zero.");
  }
  settings();
  sync();
  save();
  render();
})();
