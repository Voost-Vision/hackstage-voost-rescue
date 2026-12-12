"use strict";

(() => {
  const $ = id => document.getElementById(id);
  async function exchange(state) {
    const controller = new AbortController();
    const timeout = 1400;
    const deadline = performance.now() + timeout;
    let timer;
    // Întrerupem și așteptarea, chiar dacă fetch sau citirea JSON nu răspunde
    // la anulare. Numai rezultatul primit la timp poate declanșa o preluare.
    const expired = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(Error());
        controller.abort();
      }, timeout);
    });
    async function request() {
      const response = await fetch("/screen", {
        method: "POST", headers: { "Content-Type": "application/json", "X-Voost-Format": "geo-1" },
        body: JSON.stringify(state), signal: controller.signal
      });
      if (!response.ok || controller.signal.aborted) throw Error();
      return response.json();
    }
    try {
      const result = await Promise.race([request(), expired]);
      if (performance.now() >= deadline) throw Error();
      return result;
    } finally {
      clearTimeout(timer);
    }
  }

  if (location.pathname === "/mentor") {
    if (!window.webkit?.messageHandlers?.voostRadio || location.hash !== "#bluetooth") return;
    const ids = new WeakMap();
    async function publish() {
      try {
        const buttons = new Map();
        const cards = [...document.querySelectorAll("article.case")].map(el => {
          if (!ids.has(el)) ids.set(el, crypto.randomUUID());
          const id = ids.get(el);
          const text = sel => el.querySelector(sel)?.textContent || "";
          const button = el.querySelector("button");
          if (button) buttons.set(id, button);
          const row = [id, text("h3"), text(".fine"), text("strong"), text(".location"),
            text("p"), text("button"), text(".good"), el.dataset.latest || ""];
          if (el.voostFix !== undefined) row.push(el.voostFix);
          return row;
        });
        if ($("status").classList.contains("good") && !$("error").textContent) {
          const {take} = await exchange({view: {
            radio: $("bluetooth").textContent, ready: $("bluetooth").classList.contains("good"),
            total: $("totals").textContent, cards
          }});
          const target = buttons.get(take);
          if (target?.isConnected && !target.disabled) target.click();
        }
      } catch { /* Stația Bluetooth funcționează și când Chrome lipsește. */ }
      setTimeout(publish, 120);
    }
    publish();
    return;
  }

  $("reset").hidden = $("relay").hidden = true;
  const map = document.createElement("a");
  map.href = "/harta#bluetooth";
  map.textContent = "Hartă SOS";
  map.className = "board-link";
  document.querySelector(".headline").append(map);
  document.querySelector(".labels span").textContent = "Mac · BLE";
  $("status").textContent = "Aștept stația locală…";
  $("bluetooth").textContent = "Bluetooth · În așteptare";
  const empty = $("cases").firstElementChild.cloneNode(true);
  let previous, sending = false, waiting = "", deadline = 0;
  function show(view) {
    if (!view) throw Error();
    $("bluetooth").textContent = view.radio;
    $("bluetooth").className = view.ready ? "good" : "hint";
    $("status").textContent = "Doar Bluetooth · MacBook";
    $("status").className = "good";
    $("totals").textContent = view.total;
    if (waiting && (performance.now() > deadline || !view.cards.some(c => c[0] === waiting && c[6]))) {
      waiting = "";
      previous = null;
    }
    const key = JSON.stringify(view.cards);
    if (key === previous) return;
    previous = key;
    const cards = view.cards.map(([id, name, stamp, place, location, reason, action, note, latest]) => {
      const card = $("case").content.firstElementChild.cloneNode(true);
      for (const [selector, value] of [["h3",name],[".fine",stamp],["strong",place],
            [".location",location],["p",reason],[".good",note]])
        card.querySelector(selector).textContent = value;
      if (latest) card.dataset.latest = latest;
      const button = card.querySelector("button");
      if (action) {
        button.textContent = action;
        button.onclick = async () => {
          if (sending || waiting || !button.isConnected) return;
          sending = true;
          waiting = id;
          deadline = performance.now() + 1800;
          button.disabled = true;
          button.textContent = "Se confirmă…";
          try { await exchange({take: id}); }
          catch { waiting = ""; previous = null; }
          finally { sending = false; }
        };
      } else {
        card.classList.add("taken");
        card.querySelector(".good").hidden = false;
        button.remove();
      }
      return card;
    });
    $("cases").replaceChildren(...(cards.length ? cards : [empty]));
  }
  async function refresh() {
    try { show(await exchange({})); }
    catch {
      $("bluetooth").textContent = "Bluetooth · Stare necunoscută";
      $("status").textContent = "Aștept stația locală…";
      $("status").className = $("bluetooth").className = "hint";
      $("cases").querySelectorAll("button").forEach(b => b.disabled = true);
      previous = null;
    }
    setTimeout(refresh, 150);
  }
  refresh();
})();
