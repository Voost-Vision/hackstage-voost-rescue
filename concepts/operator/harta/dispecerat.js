"use strict";

(() => {
  const messages = [
    { id: "A", landmark: "Podul Iris", time: "21:14:08" },
    { id: "B", landmark: "Podul Iris", time: "21:14:26" }
  ];
  const cases = new Map();
  const confirmed = new Map();
  let connected;
  let replayed;

  const select = selector => document.querySelector(selector);
  const relay = select("#relay");
  const count = select("#count");
  const waiting = select("#waiting");
  const rows = new Map();

  // Fiecare mesaj revine cu același identificator, inclusiv după întrerupere.
  function receive(message) {
    if (!cases.has(message.id)) cases.set(message.id, { ...message, taken: false });
    sendConfirmation(message.id);
  }

  function sendConfirmation(id) {
    if (connected) confirmed.set(id, cases.get(id).taken ? "preluata" : "primita");
  }

  function take(id) {
    const incident = cases.get(id);
    if (incident.taken) return;
    incident.taken = true;
    sendConfirmation(id);
    render();
  }

  function toggleRelay() {
    connected = !connected;
    replayed = 0;
    if (connected) {
      for (const message of messages) {
        receive(message);
        replayed++;
      }
    }
    render();
  }

  function reset() {
    connected = true;
    replayed = 0;
    cases.clear();
    confirmed.clear();
    messages.forEach(receive);
    festivalMap.reset();
    render();
  }

  // Acțiunile dispecerului și confirmările afișate participanților au surse separate.
  function render() {
    let open = 0;
    let pending = 0;
    for (const [id, incident] of cases) {
      const { card, action, result, phone, pin } = rows.get(id);
      const delayed = incident.taken && confirmed.get(id) === "primita";
      if (!incident.taken) open++;
      if (delayed) pending++;

      const state = incident.taken ? "preluata" : "primita";
      card.dataset.state = pin.dataset.state = state;
      pin.setAttribute("aria-label", `Alerta ${id}, ${incident.landmark}, ${incident.taken ? "preluată" : "primită"}. Localizează pe hartă`);
      action.hidden = incident.taken;
      result.hidden = !incident.taken;
      result.dataset.pending = delayed;
      result.querySelector("small").textContent = delayed ? "Confirmare în așteptare" : "Confirmare transmisă";

      // Regiunile live anunță doar o schimbare confirmată pentru propriul telefon.
      if (phone.dataset.state === confirmed.get(id)) continue;
      const accepted = confirmed.get(id) === "preluata";
      phone.dataset.state = confirmed.get(id);
      phone.querySelector("use").setAttribute("href", accepted ? "#i-confirm" : "#i-check");
      phone.querySelector("[data-status]").textContent = accepted ? "Preluată" : "Primită";
      phone.querySelector("span").textContent = accepted ? "de operator" : "la dispecerat";
    }

    count.textContent = cases.size;
    waiting.textContent = open ? `${open} de preluat` : "Toate preluate";
    waiting.classList.toggle("all", !open);
    select(".relay").dataset.connected = connected;
    select(".signal use").setAttribute("href", connected ? "#i-signal" : "#i-off");
    select("#connection").textContent = connected ? "Releu conectat" : "Releu întrerupt";
    relay.querySelector("span").textContent = connected ? "Întrerupe releul" : "Reconectează";
    relay.querySelector("use").setAttribute("href", connected ? "#i-pause" : "#i-reset");
    let detail = "Legătură activă cu ambele telefoane";
    if (!connected) {
      if (pending === 0) detail = "Telefoanele păstrează ultima confirmare";
      if (pending === 1) detail = "O confirmare așteaptă reconectarea";
      if (pending === 2) detail = "Două confirmări așteaptă reconectarea";
    } else if (replayed) {
      detail = `${replayed} alerte retransmise · ${cases.size} cazuri distincte`;
    }
    select("#transmission").textContent = detail;
  }

  for (const { id, landmark, time } of messages) {
    const card = select("#case").content.firstElementChild.cloneNode(true);
    const phone = select("#phone").content.firstElementChild.cloneNode(true);
    const pin = select(`[data-id="${id}"]`);
    card.dataset.alert = phone.dataset.phone = id;
    card.querySelector(".letter").textContent = id;
    card.querySelector("strong").textContent = landmark;
    card.querySelector(".reception").textContent = `Primită la ${time}`;
    const locate = card.querySelector(".locate");
    locate.setAttribute("title", `Localizează alerta ${id}`);
    locate.setAttribute("aria-label", `Localizează alerta ${id}, ${landmark}, primită la ${time}`);
    locate.addEventListener("click", () => festivalMap.locate(pin));
    const action = card.querySelector(".take");
    action.dataset.take = id;
    action.querySelector("span").textContent = `Preia alerta ${id}`;
    action.addEventListener("click", () => {
      take(id);
      locate.focus({ preventScroll: true });
    });
    phone.querySelector("h3").textContent = `Telefon ${id}`;
    rows.set(id, { card, action, result: card.querySelector(".taken"), phone, pin });
    select("#cases").append(card);
    select("#phones").append(phone);
  }

  relay.addEventListener("click", toggleRelay);
  select("#reset").addEventListener("click", reset);
  reset();
})();
