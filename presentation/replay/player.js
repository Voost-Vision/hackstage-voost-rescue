"use strict";

(() => {
  const $ = selector => document.querySelector(selector);
  const number = n => String(n).padStart(2, "0");
  const demo = [0, 3, 2, 1, 4, 1, 2, 3, 0];
  const simulation = {
    order: [3, 2, 1],
    steps: demo.slice(1).map((node, i) => ({ node, from: demo[i], blue: i >= 4 }))
  };
  const speeds = [1, 1.5, 2, .5];
  let speed = 0, index = 0, start = 0, timer, playing;
  let data, frame, route, devices;
  const label = n => Scene.names[n];
  const ms = r => r.ms === -1 ? "lipsă" : r.ms + " ms";

  function caption(step) {
    if (!step.r && data) return frame ? "Fără recepție observată" : "Fără cadre în jurnal";
    return (step.blue ? "Retur pe " : "Mesaj pe ") + label(step.node);
  }

  function render() {
    const current = route.steps[index];
    const { r, blue, node } = current;
    document.body.classList.toggle("blue", blue);
    document.body.classList.toggle("neutral", node === null);
    $("#kicker").textContent = data ? (frame ? "Cadru " + number(+$("#frame").value + 1) +
      (route.ambiguous ? " · observații separate" : " · ordine logică") : "TraceLog v1") :
      (blue ? "02 / Răspuns de exercițiu" : "01 / Mesaj de exercițiu");
    $("#title").textContent = caption(current);
    if (node !== null) {
      const arrow = document.createElement("b");
      arrow.textContent = blue ? " ←" : " →";
      $("#title").append(arrow);
    }
    const segment = current.from === null ? "Legătură nedovedită" :
      label(current.from) + " → " + label(node);
    const duration = current.sent ? (current.sent.event === "write" ? "scriere " : "notificare ") +
      label(current.from) + " " + ms(current.sent) : r ? "durată " + ms(r) : "";
    $("#subtitle").textContent = data ? (r ?
      segment + " · t local " + label(node) + " +" + r.t + " ms · " + duration :
      "Lipsesc observațiile de sosire. Verifică probele locale.") :
      "Motorola " + (blue ? "← T3 ← T2 ← T1 ← MacBook" : "→ T3 → T2 → T1 → MacBook");
    $("#count").textContent = number(index + 1) + " / " + number(route.steps.length);
    $("#timing").textContent = data ? "Ceasuri locale separate · timp total necunoscut" : "Ritm ilustrativ · fără timpi măsurați";
    const nodes = [0, ...route.order, 4];
    devices.forEach((element, i) => {
      const n = nodes[i];
      element.className = "device";
      const rail = element.querySelector(".rail");
      if (rail) rail.className = "rail";
      const hasFrame = frame?.rows.some(row => row.node === n);
      element.querySelector("span").textContent = data ?
        (!data.nodes.has(n) ? "Fără jurnal" : hasFrame ? "În jurnal" : "Fără cadru") :
        ["Participant", "Releu Sunmi", "Releu Sunmi", "Releu Sunmi", "Dispecerat"][n];
    });
    // Do not carry illumination across separate observations in a replay.
    for (let i = data ? index : (blue ? 4 : 0); i <= index; i++) {
      const step = route.steps[i];
      if (step.node === null) continue;
      const to = nodes.indexOf(step.node);
      const from = nodes.indexOf(step.from);
      const device = devices[to];
      device.classList.add("lit");
      if (step.blue) device.classList.add("reply");
      if (i === index) device.classList.add("current");
      device.querySelector("span").textContent = step.blue ? "← Retur" : "Mesaj →";
      if (from >= 0 && Math.abs(from - to) === 1) {
        const rail = devices[Math.max(from, to)].querySelector(".rail");
        rail.classList.add("live");
        if (from > to) rail.classList.add("reverse");
        if (step.blue) rail.classList.add("reply");
        if (i === index && playing) rail.classList.add("moving");
      }
    }
    // Keep an arbitrarily long sequence navigable, even on a narrow screen.
    const first = Math.max(0, Math.min(index - 4, route.steps.length - 9));
    if (start !== first || !$("#timeline").children.length) {
      start = first;
      $("#timeline").replaceChildren(...route.steps.slice(start, start + 9).map((step, i) => {
        const button = document.createElement("button");
        button.title = (i + start + 1) + " · " + caption(step);
        button.setAttribute("aria-label", button.title);
        button.onclick = () => seek(i + start);
        return button;
      }));
    }
    [...$("#timeline").children].forEach((button, i) => {
      const step = route.steps[start + i];
      button.className = (start + i <= index && step.node !== null ? "done" : "") + (step.blue ? " reply" : "");
      if (start + i === index) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
  }

  function run(enabled) {
    clearTimeout(timer);
    playing = enabled && route.steps.length > 1;
    const action = playing ? "Pauză" : "Redă";
    $("#play").title = action + " (Spațiu)";
    $("#play").setAttribute("aria-label", action);
    $("#icon").setAttribute("d", playing ? "M6 4h4v16H6zm8 0h4v16h-4z" : "M6 3l15 9-15 9Z");
    render();
    if (playing) timer = setTimeout(() => {
      if (data && index === route.steps.length - 1) return run(false);
      index = (index + 1) % route.steps.length;
      run(true);
    }, 2550 / speeds[speed]);
  }
  function seek(target) {
    index = (target + route.steps.length) % route.steps.length;
    run(false);
  }

  function load() {
    frame = data?.frames[+$("#frame").value];
    route = data ? Trace.project(frame) : simulation;
    devices = Scene.mount(route.order);
    index = 0;
    $("#timeline").replaceChildren();
    for (const id of ["play", "back", "next", "speed"]) $("#" + id).disabled = route.steps.length < 2;
    run(!data && !matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function reset(next) {
    data = next;
    document.body.classList.toggle("imported", !!data);
    $("#mode").textContent = data ? "RELUARE EXERCIȚIU" : "SIMULARE EXERCIȚIU";
    $("#demo").hidden = $("#picker").hidden = !data;
    $("#ledger").replaceChildren();
    const picker = $("#frame");
    picker.replaceChildren();
    if (data) {
      const list = document.createDocumentFragment();
      data.frames.forEach((f, i) => list.append(new Option(number(i + 1) +
        " · " + (f.auto ? "Automat" : "Fix " + f.size) + " · slot " + f.slot, i)));
      if (!data.frames.length) list.append(new Option("Fără cadre", ""));
      picker.append(list);
      picker.disabled = data.frames.length < 2;
      $("#summary").textContent = data.nodes.size + "/3 Sunmi · cadre distincte " + data.frames.length +
        " · discontinuități " + data.gaps;
    }
    load();
  }

  function dialog(title, message) {
    run(false);
    $("#dialogMode").textContent = $("#mode").textContent;
    $("#detail").textContent = title;
    $("#help").textContent = message;
    $("#ledger").replaceChildren();
    $("dialog").showModal();
  }
  $("#inspect").onclick = () => {
    dialog("Observații locale", "Fișiere F în ordinea selecției, linii L și sesiuni S. " +
      "Ordinea din scenă este ilustrativă. Timpul t pornește separat pe fiecare sesiune. " +
      "Durata ms este cea consemnată local. Un retur în coadă nu dovedește livrarea.");
    const note = document.createElement("p");
    note.textContent = "Discontinuități " + data.gaps + " · rânduri goale " + data.blanks +
      " · copii identice omise " + data.duplicates + ". " +
      (route.ambiguous ? "Rută incertă sau încercări multiple. Legăturile rămân stinse." :
        "O linie aprinsă cere un cadru la ambele capete ale segmentului.") +
      " În modul automat numerele T sunt etichete. Motorola și MacBook sunt repere de scenariu.";
    $("#ledger").append(note);
    if (!frame) return;
    const table = document.createElement("table");
    const row = (items, tag) => {
      const tr = table.insertRow();
      for (const value of items) {
        const cell = document.createElement(tag);
        cell.textContent = value;
        tr.append(cell);
      }
    };
    row(["Sursă", "Nod", "Mod", "Pas", "Cod", "Port", "t local", "Durată", "Rută"], "th");
    for (const r of frame.rows) {
      row([r.source, label(r.node) + " S" + r.session, r.mode, r.side + "/" + r.event,
        r.code, r.port < 0 ? "—" : r.port, "+" + r.t + " ms", ms(r),
        r.routeSource ? "depth_" + r.depth + " · " + r.routeSource :
        r.mode === "auto_hop" ? "lipsă" : frame.auto ? "capăt" : "fixă"], "td");
    }
    $("#ledger").append(table);
  };

  let generation = 0;
  $("#import").onclick = () => {
    run(false);
    $("#files").click();
  };
  $("#files").onchange = async event => {
    const files = [...event.target.files];
    event.target.value = "";
    if (!files.length) return;
    const request = ++generation;
    if (files.length > 3 || files.some(f => f.size > Trace.maxBytes)) {
      dialog("Import refuzat", "Alege 1–3 exporturi TraceLog v1 de cel mult 8 MiB + 128 KiB fiecare.");
      return;
    }
    let texts;
    try {
      texts = await Promise.all(files.map(async file =>
        new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer())));
    } catch {
      if (generation === request) dialog("Import refuzat", "Nu pot citi un export UTF-8 complet.");
      return;
    }
    if (generation !== request) return;
    let parsed;
    try { parsed = Trace.read(texts); }
    catch (error) {
      dialog("Import refuzat", error.message + " Redarea anterioară rămâne selectată.");
      return;
    }
    reset(parsed);
  };
  $("#demo").onclick = () => { generation++; reset(null); };
  $("#frame").onchange = load;
  $("#play").onclick = () => {
    if (data && !playing && index === route.steps.length - 1) index = 0;
    run(!playing);
  };
  $("#back").onclick = () => seek(index - 1);
  $("#next").onclick = () => seek(index + 1);
  $("#speed").onclick = () => {
    speed = (speed + 1) % speeds.length;
    $("#speed").textContent = String(speeds[speed]).replace(".", ",") + "×";
    run(playing);
  };
  $("#full").onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { dialog("Ecran complet indisponibil", "Folosește comanda de ecran complet din browser."); }
  };
  document.onfullscreenchange = () => {
    const action = document.fullscreenElement ? "Ieși din ecran complet" : "Ecran complet";
    $("#full").setAttribute("aria-label", action);
    $("#full").title = action + " (F)";
  };
  document.onkeydown = event => {
    if ($("dialog").open || event.target.matches("select,input") ||
        event.altKey || event.metaKey || event.ctrlKey) return;
    const key = { " ": "play", ArrowLeft: "back", ArrowRight: "next", f: "full", F: "full" }[event.key];
    if (key) {
      event.preventDefault();
      $("#" + key).click();
    }
  };
  reset(null);
})();
