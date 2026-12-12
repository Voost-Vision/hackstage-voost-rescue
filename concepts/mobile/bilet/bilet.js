"use strict";

const states = {
  ready: {
    actions: { send: "waiting" },
    description: document.querySelector(".message p").textContent,
  },
  waiting: {
    actions: { receive: "received", expire: "unconfirmed" },
    stamp: "În așteptare",
    title: "Așteptăm confirmarea.",
    description: "Încă nu știm dacă alerta a ajuns la dispecerat.",
  },
  received: {
    actions: { take: "taken" },
    stamp: "Primită",
    title: "Alerta a ajuns la dispecerat.",
    description: "Preluarea de către un operator nu a fost confirmată.",
  },
  taken: {
    actions: {},
    stamp: "Preluată",
    title: "Un operator a preluat alerta.",
    description: "Preluarea nu confirmă sosirea unei echipe.",
  },
  unconfirmed: {
    actions: { retry: "waiting" },
    stamp: "Neconfirmată",
    title: "Încercarea a expirat.",
    description: "Nu știm dacă alerta a ajuns la dispecerat. Poți încerca din nou.",
  },
};

const page = document.querySelector(".page");
const stub = document.querySelector(".stub");
const paper = document.querySelector(".paper");
const stamp = document.querySelector(".stamp");
const message = document.querySelector(".message");
const title = message.querySelector("h2");
const buttons = document.querySelectorAll("button[data-action]");
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
let scrap;

function detach() {
  const { top, left, width } = stub.getBoundingClientRect();
  const copy = stub.cloneNode(true);
  if (!copy.animate) return;
  copy.inert = true;
  copy.setAttribute("aria-hidden", "true");
  for (const button of copy.querySelectorAll("button")) button.removeAttribute("data-action");
  Object.assign(copy.style, {
    position: "fixed", width: width + "px", top: top + "px", left: left + "px",
    transformOrigin: "top left", pointerEvents: "none", zIndex: "1",
  });
  page.append(copy);
  scrap = copy;
  const tear = copy.animate([
    { transform: "perspective(500px) rotateX(0) rotate(0) translateY(0)" },
    { transform: "perspective(500px) rotateX(-32deg) rotate(7deg) translateY(4%)", opacity: 1, offset: 0.35 },
    { transform: "perspective(500px) rotateX(-68deg) rotate(12deg) translateY(100%)", opacity: 0 },
  ], { duration: 360, easing: "ease-in" });
  tear.onfinish = () => {
    copy.remove();
    if (scrap === copy) scrap = null;
  };
  return top;
}

function act(action) {
  const current = states[document.body.dataset.state];
  const next = action === "reset" ? "ready" : current.actions[action];
  if (!next) return;
  scrap?.remove();
  const seam = next === "waiting" && motion.matches ? detach() : undefined;

  const state = states[next];
  document.body.dataset.state = next;
  for (const button of buttons) {
    const name = button.dataset.action;
    button.hidden = name !== "reset" && !state.actions[name];
  }
  stub.hidden = !(state.actions.send || state.actions.retry);
  stamp.hidden = !state.stamp;
  stamp.querySelector("span").textContent = state.stamp || "";
  if (state.stamp && motion.matches) {
    stamp.animate?.([{ opacity: 0, scale: "1.1" }, { opacity: 1, scale: "1" }],
      { duration: 230, easing: "ease-out" });
  }
  title.hidden = !state.title;
  title.textContent = state.title || "";
  message.querySelector("p").textContent = state.description;

  if (next === "ready") {
    document.querySelector('[data-action="send"]').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } else {
    message.focus({ preventScroll: true });
    message.scrollIntoView({ block: "nearest" });
    if (seam !== undefined) {
      const shift = seam - paper.getBoundingClientRect().bottom;
      paper.animate([{ transform: `translateY(${shift}px)` }, { transform: "translateY(0)" }],
        { duration: 330, easing: "ease-out" });
    }
  }
}

for (const button of buttons) {
  button.addEventListener("click", () => act(button.dataset.action));
}

// Textură repetabilă de hârtie, desenată o singură dată în memorie.
const grain = document.createElement("canvas");
grain.width = grain.height = 144;
const context = grain.getContext("2d");
const texture = context.createImageData(grain.width, grain.height);
let seed = 42;
for (let i = 0; i < texture.data.length; i += 4) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  texture.data[i + 3] = seed >>> 28;
}
context.putImageData(texture, 0, 0);
page.style.setProperty("--grain", "url(" + grain.toDataURL() + ")");
