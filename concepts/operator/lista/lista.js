"use strict";

const byId = id => document.getElementById(id);
const landmark = "Arcada Luma";
const sector = "Sector 3";
const alerts = [
  { id: "A", time: "21:14:08", message: "Mi-e rău și nu pot sta în picioare." },
  { id: "B", time: "21:14:26", message: "Am căzut și mă doare glezna." }
];

// La dispecerat, identitatea unei alerte se păstrează la fiecare retransmitere.
const cases = new Map();
const phones = new Map();
let connected;
let duplicates;

function retransmit() {
  duplicates = 0;
  for (const { id } of alerts) {
    if (cases.has(id)) duplicates++;
    else cases.set(id, "received");
  }
}

function deliver() {
  if (!connected) return;
  for (const [id, state] of cases) phones.set(id, state);
}

function setLabel(element, icon, text) {
  element.querySelector("use").setAttribute("href", "#" + icon);
  element.querySelector("span").textContent = text;
}

function createViews({ id, time, message }) {
  const card = byId("alert-template").content.firstElementChild.cloneNode(true);
  card.id = "alert-" + id;
  card.dataset.alert = id;
  card.querySelector(".badge").textContent = id;
  const title = card.querySelector("h2");
  title.id = "title-" + id;
  title.textContent = "Alerta " + id;
  card.setAttribute("aria-labelledby", title.id);
  card.querySelector("time").textContent = time;
  card.querySelector(".message").textContent = "„" + message + "”";
  card.querySelector(".place b").textContent = landmark;
  card.querySelector(".place span").textContent = sector;
  const take = card.querySelector(".take");
  take.id = "take-" + id;
  take.querySelector("span").textContent = "Preia " + id;
  take.addEventListener("click", () => claim(id));
  byId("alerts").append(card);

  const phone = byId("phone-template").content.firstElementChild.cloneNode(true);
  phone.id = "phone-" + id;
  phone.dataset.phone = id;
  phone.querySelector(".device").textContent = id;
  phone.querySelector("h3").textContent = "Telefon " + id;
  byId("phones").append(phone);
}

function render() {
  let taken = 0;
  let waiting = 0;
  for (const [id, state] of cases) {
    const claimed = state === "taken";
    const confirmed = phones.get(id) === "taken";
    if (claimed) taken++;
    if (claimed && !confirmed) waiting++;

    const card = byId("alert-" + id);
    card.dataset.state = state;
    setLabel(card.querySelector(".state"), claimed ? "done" : "clock", claimed ? "Preluată" : "De preluat");
    byId("take-" + id).hidden = claimed;
    const delivery = card.querySelector(".delivery");
    delivery.hidden = !claimed;
    if (claimed) {
      delivery.dataset.pending = String(!confirmed);
      setLabel(delivery, confirmed ? "received" : "clock",
        confirmed ? "Confirmare trimisă" : "Confirmare în așteptare");
    } else {
      delete delivery.dataset.pending;
      delivery.querySelector("span").textContent = "";
    }

    const phone = byId("phone-" + id);
    phone.dataset.state = phones.get(id);
    setLabel(phone.querySelector("p"), confirmed ? "done" : "received",
      confirmed ? "Preluată de operator" : "Primită la dispecerat");
  }
  byId("open-count").textContent = cases.size - taken;
  byId("taken-count").textContent = taken;
  byId("taken-label").textContent = taken === 1 ? "preluată" : "preluate";

  byId("link").dataset.connected = String(connected);
  byId("relay-title").textContent = connected ? "Releu conectat" : "Releu întrerupt";
  let detail = "Confirmările ajung la telefoane.";
  if (!connected) {
    detail = waiting === 0 ? "Confirmările sunt oprite." :
      waiting === 1 ? "O confirmare în așteptare." : "Două confirmări în așteptare.";
  } else if (duplicates) {
    detail = duplicates + " alerte retransmise, fără dubluri.";
  }
  byId("relay-detail").textContent = detail;
  setLabel(byId("relay"), connected ? "pause" : "play",
    connected ? "Întrerupe releul" : "Reconectează releul");
}

function announce(action) {
  const states = alerts.map(({ id }) =>
    "Telefon " + id + ". " + byId("phone-" + id).querySelector("p").textContent + ".");
  byId("announcement").textContent = [action, ...states].join(" ");
}

function claim(id) {
  if (cases.get(id) !== "received") return;
  const focused = document.activeElement === byId("take-" + id);
  cases.set(id, "taken");
  deliver();
  render();
  // Nu mutăm selecția pe cealaltă alertă la o apăsare repetată pe Enter.
  if (focused) byId("alert-" + id).focus({ preventScroll: true });
  announce("Ai preluat alerta " + id + "." + (connected ? "" : " Confirmare în așteptare."));
}

function reset() {
  cases.clear();
  phones.clear();
  connected = true;
  retransmit();
  deliver();
  render();
}

byId("relay").addEventListener("click", () => {
  connected = !connected;
  if (connected) {
    retransmit();
    deliver();
  }
  render();
  announce(byId("relay-title").textContent + ". " + byId("relay-detail").textContent);
});

byId("reset").addEventListener("click", () => {
  reset();
  announce("Simulare resetată. Releu conectat. Două alerte de preluat.");
});

document.addEventListener("keydown", event => {
  if (!byId("shortcuts").checked || event.altKey || event.ctrlKey || event.metaKey ||
      event.shiftKey || event.isComposing || event.repeat) return;
  const key = event.key.toUpperCase();
  if (key === "R") byId("relay").focus();
  if (cases.has(key)) {
    const button = byId("take-" + key);
    (button.hidden ? byId("alert-" + key) : button).focus();
  }
});

alerts.forEach(createViews);
reset();
