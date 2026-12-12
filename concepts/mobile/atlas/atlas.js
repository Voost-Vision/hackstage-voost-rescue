"use strict";

const select = selector => document.querySelector(selector);
const actions = document.querySelectorAll("[data-action]");
const heading = select("h1");
const explanation = select(".message p");
const progress = select(".progress");
const steps = progress.querySelectorAll("li");
const track = select(".track");
const thumb = select(".thumb");

// O singură alertă în această pagină. Doar controalele de simulare aduc confirmări.
const states = {
  ready: {
    title: heading.textContent,
    text: explanation.textContent,
    next: { send: "waiting" }
  },
  waiting: {
    title: "Alertă în așteptare",
    text: "Încercăm să trimitem alerta prin Bluetooth. Primirea la dispecerat nu e confirmată.",
    next: { receive: "received", expire: "unconfirmed" }
  },
  received: {
    title: "Alertă primită",
    text: "Dispeceratul a primit alerta. Încă nu ai confirmarea preluării de către un operator.",
    next: { take: "taken" }
  },
  taken: {
    title: "Alertă preluată",
    text: "Un operator a preluat alerta. Preluarea nu confirmă sosirea unei echipe.",
    next: {}
  },
  unconfirmed: {
    title: "Fără confirmare",
    text: "Încercarea a expirat. Nu știm dacă alerta a ajuns la dispecerat. Poți încerca din nou.",
    next: { retry: "waiting" }
  }
};

function act(action) {
  const current = states[document.body.dataset.state];
  const next = action === "reset" ? "ready" : current.next[action];
  if (!next) return;

  endDrag();
  closeGuide();
  const state = states[next];
  document.body.dataset.state = next;
  heading.textContent = state.title;
  explanation.textContent = state.text;
  select("#sending").hidden = next !== "ready";
  progress.hidden = next === "ready" || next === "unconfirmed";
  steps.forEach((step, index) => {
    const confirmed = next === "taken" || (next === "received" && index === 0);
    step.setAttribute("aria-label", step.textContent + (confirmed ? ", confirmată" : ", neconfirmată"));
  });
  actions.forEach(button => {
    const name = button.dataset.action;
    button.hidden = name !== "reset" && !(name in state.next);
  });

  heading.focus({ preventScroll: true });
  const main = select("main");
  main.scrollTop = next === "ready" ? 0 : main.scrollHeight;
}

actions.forEach(button => button.addEventListener("click", () => act(button.dataset.action)));

// Doar eliberarea spre capătul din dreapta trimite alerta.
let drag;
const text = select(".slide-text");
const hint = select(".hint");

function endDrag() {
  if (!drag) return;
  const { id } = drag;
  drag = undefined;
  if (thumb.hasPointerCapture(id)) thumb.releasePointerCapture(id);
  track.classList.remove("dragging");
  thumb.style.transform = "";
  text.style.opacity = "";
  hint.style.opacity = "";
}

thumb.addEventListener("pointerdown", event => {
  if (drag || !event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  thumb.setPointerCapture(event.pointerId);
  drag = {
    id: event.pointerId,
    start: event.clientX,
    distance: track.clientWidth - thumb.offsetWidth - 14
  };
  track.classList.add("dragging");
});

thumb.addEventListener("pointermove", event => {
  if (event.pointerId !== drag?.id) return;
  const offset = Math.max(0, Math.min(drag.distance, event.clientX - drag.start));
  thumb.style.transform = "translateX(" + offset + "px)";
  text.style.opacity = Math.max(0, 1 - offset / 60);
  hint.style.opacity = Math.min(1, (drag.distance - offset) / 80);
});

thumb.addEventListener("pointerup", event => {
  if (event.pointerId !== drag?.id) return;
  const completed = event.clientX - drag.start >= drag.distance * .85;
  endDrag();
  if (completed) act("send");
});
for (const type of ["pointercancel", "lostpointercapture"]) {
  thumb.addEventListener(type, event => {
    if (event.pointerId === drag?.id) endDrag();
  });
}
window.addEventListener("blur", endDrag);
window.addEventListener("resize", endDrag);

// Repere și distanțe aproximative din desen, față de centrul cercului albastru.
const places = {
  stage: ["Scena Lunei · 40 m spre nord", "Mergi drept înainte spre scena cu semilună, dincolo de aleea curbată."],
  camp: ["Camping · 60 m spre est", "Ia aleea din dreapta până la corturile cu stegulețe."],
  aid: ["Prim ajutor · 60 m spre sud-vest", "Urmează aleea spre stânga. La bifurcație, coboară spre cortul alb cu verde."],
  gate: ["Intrare · 45 m spre sud", "Urmează aleea în jos, cu pădurea în stânga, până la poarta cu două steaguri."],
  here: ["Poziție fictivă · ±18 m", "Cercul arată precizia estimată acum 12 s. Apasă pe un reper pentru indicații."]
};
const guide = select("#guide");
let selected;

function closeGuide() {
  if (!selected) return;
  selected.setAttribute("aria-expanded", "false");
  selected = undefined;
  guide.hidden = true;
}

document.querySelectorAll("[data-place]").forEach(button => {
  button.addEventListener("click", () => {
    const wasOpen = selected === button;
    closeGuide();
    if (wasOpen) return;

    selected = button;
    selected.setAttribute("aria-expanded", "true");
    const place = button.dataset.place;
    const [title, directions] = places[place];
    guide.classList.toggle("above", place === "gate" || place === "aid");
    guide.hidden = false;
    select("#guide strong").textContent = title;
    select("#guide p").textContent = directions;
  });
});

function dismissGuide() {
  selected?.focus({ preventScroll: true });
  closeGuide();
}
select("#guide button").addEventListener("click", dismissGuide);
select(".map").addEventListener("click", event => {
  if (!event.target.closest("button, #guide")) closeGuide();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    endDrag();
    dismissGuide();
  }
});
