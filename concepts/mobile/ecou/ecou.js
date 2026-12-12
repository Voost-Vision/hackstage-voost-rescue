"use strict";

const conversation = document.querySelector("main");
const messages = document.querySelector("#history");
const replies = document.querySelector(".replies");
const response = document.querySelector("#response");
const buttons = document.querySelectorAll("button[data-action]");

// Doar comenzile locale ale demonstrației încheie așteptarea.
const transitions = {
  ready: { send: "waiting", other: "waiting" },
  waiting: { receive: "received", expire: "unconfirmed" },
  received: { take: "taken" },
  taken: {},
  unconfirmed: { retry: "waiting" }
};

const responses = {
  waiting: {
    sender: "Ecou", icon: "wave",
    title: "Așteptăm confirmarea",
    detail: "Încercăm să trimitem alerta. Încă nu știm dacă a ajuns la dispecerat."
  },
  received: {
    sender: "Dispecerat", icon: "check",
    title: "Primire confirmată",
    detail: "Alerta a ajuns la dispecerat. Încă nu știm dacă un operator a preluat cazul."
  },
  taken: {
    sender: "Operator", icon: "operator",
    title: "Am preluat cazul tău.",
    detail: "Preluarea nu confirmă sosirea unei echipe."
  },
  unconfirmed: {
    sender: "Ecou", icon: "clock",
    title: "Încercarea a expirat",
    detail: "Nu avem confirmarea primirii. Nu știm dacă alerta a ajuns la dispecerat."
  }
};

function showControls(state) {
  document.body.dataset.state = state;
  replies.hidden = state !== "ready";
  for (const button of buttons) {
    const { action } = button.dataset;
    button.hidden = action !== "reset" && !Object.hasOwn(transitions[state], action);
  }
}

function appendResponse(state) {
  const { sender, icon, title, detail } = responses[state];
  const bubble = response.content.firstElementChild.cloneNode(true);
  bubble.classList.add(state);
  bubble.querySelector("use").setAttribute("href", "#" + icon);
  bubble.querySelector(".sender span").textContent = sender;
  bubble.querySelector("h2").textContent = title;
  bubble.querySelector("p").textContent = detail;
  messages.append(bubble);
  bubble.focus({ preventScroll: true });
}

function act(button) {
  const { action } = button.dataset;
  if (action === "reset") {
    messages.replaceChildren();
    showControls("ready");
    conversation.focus({ preventScroll: true });
    conversation.scrollTop = 0;
    return;
  }

  const next = transitions[document.body.dataset.state][action];
  if (!next) return;
  if (next === "waiting") {
    const outgoing = document.createElement("p");
    outgoing.className = "outgoing";
    outgoing.textContent = action === "retry" ? "Retrimit aceeași alertă." : button.textContent.trim();
    messages.append(outgoing);
  }
  showControls(next);
  appendResponse(next);
  conversation.scrollTop = conversation.scrollHeight;
}

for (const button of buttons) {
  button.addEventListener("click", () => act(button));
}
