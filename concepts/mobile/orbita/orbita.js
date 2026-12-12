(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const all = selector => document.querySelectorAll(selector);
  const phones = { A: null, B: null };
  const station = new Map();
  let selected = "A";
  let serial = 0;
  let holdTimer;
  let pointer;

  const copy = {
    ready: ["Disponibil", $("#title").textContent, $("#subtitle").textContent],
    waiting: ["În așteptare", "Aștept confirmarea", "Alerta caută un telefon care să o transmită. Primirea nu e confirmată.", "#radio"],
    received: ["Primită", "Alertă primită", "Alerta a ajuns la dispecerat. Încă aștepți confirmarea unui operator.", "#station"],
    taken: ["Preluată", "Alertă preluată", "Un operator a preluat cazul. Acest mesaj nu confirmă sosirea unei echipe.", "#person"],
    unconfirmed: ["Neconfirmată", "Fără confirmare", "Încercarea a expirat. Nu știm dacă alerta a ajuns la dispecerat.", "#clock"]
  };

  function state(phone) {
    return phone?.state ?? "ready";
  }

  // The station stores a case once. A phone learns only about matching receipts.
  function deliver(id) {
    const phone = Object.values(phones).find(item => item?.id === id);
    if (phone && !phone.paused && station.has(id)) phone.state = station.get(id);
  }

  function act(action) {
    const phone = phones[selected];
    switch (action) {
      case "send":
        if (phone) return;
        phones[selected] = { id: selected + "·" + (++serial), state: "waiting", paused: false };
        break;
      case "receive":
        if (phone?.state !== "waiting") return;
        if (!station.has(phone.id)) station.set(phone.id, "received");
        deliver(phone.id);
        break;
      case "take":
        if (!phone || station.get(phone.id) !== "received") return;
        station.set(phone.id, "taken");
        deliver(phone.id);
        break;
      case "pause":
        if (phone?.state !== "received") return;
        phone.paused = true;
        break;
      case "resume":
        if (!phone?.paused) return;
        phone.paused = false;
        deliver(phone.id);
        break;
      case "expire":
        if (phone?.state !== "waiting") return;
        phone.state = "unconfirmed";
        break;
      case "retry":
        if (phone?.state !== "unconfirmed") return;
        phone.state = "waiting";
        break;
      case "reset":
        if (phone) station.delete(phone.id);
        phones[selected] = null;
        break;
      default:
        return;
    }
    render();
  }

  function render() {
    cancelHold();
    const phone = phones[selected];
    const phase = state(phone);
    const ready = phase === "ready";
    const taken = phone && station.get(phone.id) === "taken";
    const paused = phone?.paused;
    document.body.dataset.state = phase;
    $("#device").textContent = selected;
    $("#title").textContent = copy[phase][1];
    $("#subtitle").textContent = copy[phase][2];
    $("#sos").hidden = $("#alternative").hidden = $(".note").hidden = !ready;
    $(".badge").hidden = $("#sim").hidden = $("#route").hidden = ready;
    $("#status-icon").setAttribute("href", copy[phase][3] ?? "#radio");
    $("#case").textContent = phone ? "· " + phone.id : "";
    const rows = all("#route div");
    const received = phase === "received" || phase === "taken";
    rows[0].classList.toggle("confirmed", received);
    rows[0].querySelector("span").textContent = received ? "Primire confirmată" : "Primire neconfirmată";
    rows[1].classList.toggle("confirmed", phase === "taken");
    rows[1].querySelector("span").textContent = phase === "taken" ? "Preluare confirmată" : "Preluare neconfirmată";
    const visible = {
      receive: phase === "waiting",
      expire: phase === "waiting",
      take: phase === "received" && !taken,
      pause: phase === "received" && !paused,
      resume: paused,
      retry: phase === "unconfirmed",
      reset: !ready
    };
    for (const [action, show] of Object.entries(visible)) {
      $('[data-action="' + action + '"]').hidden = !show;
    }
    $(".receipt").hidden = !visible.take;
    $("#pending").hidden = !paused;
    $("#pending").textContent = taken
      ? "La stație, cazul este preluat. Confirmarea așteaptă reconectarea."
      : "Retur întrerupt. Telefonul păstrează ultima confirmare.";
    $("#title").focus({preventScroll: true});
    window.scrollTo(0, 0);
  }

  const sheet = $("#sheet");
  function openSheet(section, title) {
    cancelHold();
    for (const node of all("#sheet section")) node.hidden = node.id !== section;
    for (const node of all("[data-device]")) {
      const device = node.dataset.device;
      node.setAttribute("aria-pressed", String(selected === device));
      node.querySelector("span").textContent = copy[state(phones[device])][0];
    }
    $("#heading").textContent = title;
    $("#close").textContent = section === "confirm" ? "Renunță" : "Închide";
    sheet.showModal();
    sheet.scrollTop = 0;
    $("#close").focus({preventScroll: true});
  }

  $("#about").onclick = () => openSheet("guide", "Cum funcționează?");
  $("#switch").onclick = () => openSheet("change", "Alege telefonul");
  $("#alternative").onclick = () => openSheet("confirm", "Trimiți alerta de exercițiu?");
  $("#close").onclick = () => sheet.close();
  $("#reset-both").onclick = () => {
    station.clear();
    phones.A = phones.B = null;
    selected = "A";
    sheet.close();
    render();
  };
  for (const button of all("[data-device]")) {
    button.onclick = () => {
      selected = button.dataset.device;
      sheet.close();
      render();
    };
  }
  for (const button of all("[data-action]")) {
    button.onclick = () => {
      if (sheet.open) sheet.close();
      act(button.dataset.action);
    };
  }

  const sos = $("#sos");
  function cancelHold(event) {
    if (event?.pointerId != null && event.pointerId !== pointer) return;
    clearTimeout(holdTimer);
    pointer = undefined;
    $(".orb").classList.remove("holding");
    $("#hold").textContent = "Ține apăsat 2 s";
  }
  sos.onpointerdown = event => {
    if (event.button !== 0 || !event.isPrimary || pointer != null) return;
    pointer = event.pointerId;
    sos.setPointerCapture(pointer);
    $("#hold").textContent = "Menține apăsat";
    $(".orb").classList.add("holding");
    holdTimer = setTimeout(() => {
      if (pointer != null && !document.hidden) act("send");
    }, 2000);
  };
  sos.onpointermove = event => {
    if (event.pointerId !== pointer) return;
    const rect = sos.getBoundingClientRect();
    const distance = Math.hypot(event.clientX - rect.x - rect.width / 2, event.clientY - rect.y - rect.height / 2);
    if (distance > rect.width / 2 + 12) cancelHold();
  };
  sos.oncontextmenu = event => event.preventDefault();
  sos.onpointerup = sos.onpointercancel = sos.onlostpointercapture = cancelHold;
  // Keyboard activation and assistive clicks go through the two-step path.
  sos.onclick = event => {
    if (event.detail === 0 && !phones[selected]) $("#alternative").click();
  };
  window.addEventListener("blur", cancelHold);
  document.addEventListener("visibilitychange", cancelHold);
})();
