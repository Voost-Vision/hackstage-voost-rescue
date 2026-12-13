"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const key = "voost.network.1";
  const native = window.webkit?.messageHandlers?.voostRadio;
  // This route deliberately has no IP fallback, even if the native radio is unavailable.
  const onlyBLE = location.hash === "#bluetooth";
  const time = ms => new Date(ms).toLocaleTimeString("ro-RO", { hour12: false });
  let station, displayed, relay, fast;
  // Mesh înlocuiește obiectul la completare. Păstrăm fișa și butonul
  // pentru aceeași pereche telefon–alertă, inclusiv în timpul unei comenzi.
  const rows = new Map();
  let busy = false;
  let resetRequested = false;

  async function post(action, answers) {
    const response = await fetch("/v1/desk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, answers }),
      signal: AbortSignal.timeout(4000)
    });
    if (!response.ok) throw new Error();
    return response.json();
  }

  function error(message) {
    $("error").hidden = !message;
    $("error").textContent = message;
  }

  function save(data) {
    // O decriptare începută înainte de oprirea releului se poate încheia în timpul resetării.
    if (resetRequested) throw new Error("Resetare în curs");
    localStorage.setItem(key, JSON.stringify(data));
  }

  function showLocation(card, c) {
    const late = c.place === null && c.geo === null && c.lateGeo;
    if (c.place === null) card.voostFix = c.geo ?? null;
    if (late) card.voostLateFix = late;
    card.querySelector("strong").textContent = c.place !== null ? Mesh.places[c.place] :
      c.geo ? "Locul SOS" : late ? "Poziție după SOS" : "";
    const label = card.voostFix === null && !late ? "" : Mesh.locationLabel?.(c) ?? "";
    card.querySelector(".location").textContent = late ? label.replace(/^Poziție după SOS · /, "") : label;
  }

  function draw() {
    const cases = station.desk.state;
    if (displayed === cases) return;
    displayed = cases;
    const taken = cases.filter(c => c.taken !== null).length;
    const totals = (cases.length === 1 ? "1 caz" : cases.length + " cazuri") +
      " · " + (taken === 1 ? "1 preluat" : taken + " preluate");
    if ($("totals").textContent !== totals) $("totals").textContent = totals;
    if (!cases.length) return;
    const order = cases.map((c, i) => ({c, i}));
    // Keep case numbers stable while a new exercise reaches the top of the desk.
    if (onlyBLE) order.sort((a, b) => Number(a.c.taken !== null) - Number(b.c.taken !== null) || b.i - a.i);
    const cards = order.map(({c, i}) => {
      const id = c.slot + ":" + c.id;
      const existing = rows.get(id);
      if (existing) {
        if (i !== cases.length - 1) delete existing.dataset.latest;
        if (existing.voostFix === null && !existing.voostLateFix && c.lateGeo) showLocation(existing, c);
        if (c.taken === null || existing.classList.contains("taken")) return existing;
      }
      const card = existing || $("case").content.firstElementChild.cloneNode(true);
      rows.set(id, card);
      if (i === cases.length - 1) card.dataset.latest = "true";
      const label = (c.slot ? "B" : "A") + " · #" + (i + 1);
      card.querySelector("h3").textContent = "Caz " + label;
      card.querySelector(".fine").textContent = "Primit la " + time(c.received);
      showLocation(card, c);
      card.querySelector("p").textContent = Mesh.reasons[c.reason];
      const button = card.querySelector("button");
      if (c.taken === null) {
        button.textContent = "Preiau cazul " + label;
        button.onclick = () => {
          try {
            if (resetRequested || !station.take(c)) return;
            void fast?.afterTake(c);
            draw();
            sync();
          } catch {
            error("Nu am putut salva preluarea. Verifică stocarea locală și încearcă din nou.");
          }
        };
      } else {
        card.classList.add("taken");
        button.remove();
        const note = card.querySelector(".good");
        note.hidden = false;
        const seconds = (Math.max(0, c.taken - c.received) / 1000).toFixed(1).replace(".", ",");
        note.textContent = "Preluat la " + time(c.taken) + " · Reacție operator " + seconds + " s";
      }
      return card;
    });
    const list = $("cases");
    if (cards.some((card, i) => list.children[i] !== card)) list.replaceChildren(...cards);
  }

  async function receiveRadio(slot, packet) {
    if (resetRequested) return null;
    try {
      const reply = await (fast || station.desk).receive(slot, packet);
      draw();
      return reply;
    } catch {
      if (!resetRequested) relay.stop("storage");
      return null;
    }
  }

  function radioStatus(state, delay) {
    if (state !== "connected") fast?.clear();
    const messages = {
      idle: onlyBLE ? "Bluetooth · Deconectat" : "Bluetooth opțional · Deconectat",
      selecting: "Alege releul Bluetooth în fereastra browserului.",
      cancelled: "Nu ai selectat un releu Bluetooth.",
      denied: "Acces refuzat. Verifică permisiunile Bluetooth.",
      unsupported: "Bluetooth indisponibil în acest browser.",
      connecting: "Se conectează releul Bluetooth…",
      connected: "Bluetooth · Releu conectat",
      retrying: `Bluetooth întrerupt. Reîncercăm în ${delay} s.`,
      storage: "Releu oprit. Verifică stocarea locală și reconectează releul."
    };
    const status = $("bluetooth");
    status.textContent = messages[state];
    status.className = state === "connected" ? "good" :
      ["denied", "retrying", "storage"].includes(state) ? "hint" : "neutral";
    const button = $("relay");
    const stop = {
      connecting: "Anulează conectarea",
      connected: "Deconectează releul",
      retrying: "Oprește reconectarea"
    }[state];
    button.hidden = state === "unsupported";
    button.disabled = button.hidden || resetRequested || state === "selecting";
    button.textContent = stop || "Conectează releul";
    button.onclick = stop ? () => relay.stop() : () => relay.choose();
  }

  function setupNative() {
    let running = false, generation = -1, connected = false;
    relay = {
      choose() {
        if (running || resetRequested) return;
        running = true;
        radioStatus("connecting");
        native.postMessage({ action: "start" });
      },
      send(slot, packet) {
        if (!running || !connected || resetRequested) return false;
        native.postMessage({ action: "send", generation, slot, packet });
        return true;
      },
      stop(reason = "idle") {
        if (running) native.postMessage({ action: "stop" });
        running = connected = false;
        generation = -1;
        radioStatus(reason);
      }
    };
    window.voostRadio = async data => {
      if (!data || !running || resetRequested || !Number.isSafeInteger(data.generation)) return;
      if (typeof data.state === "string") {
        if (data.generation <= generation) return;
        fast?.clear();
        generation = data.generation;
        connected = data.state === "Conectat";
        radioStatus(connected ? "connected" : "connecting");
        if (!connected) {
          $("bluetooth").textContent = "Bluetooth · " + data.state;
          $("bluetooth").className = "hint";
        }
        return;
      }
      const { slot, packet } = data;
      if (!connected || generation !== data.generation || (slot !== 0 && slot !== 1) ||
          typeof packet !== "string" || !/^[A-Za-z0-9+/]{62}==$/.test(packet)) return;
      const reply = await receiveRadio(slot, packet);
      if (reply && generation === data.generation) relay.send(slot, reply);
    };
    radioStatus("idle");
    window.addEventListener("pagehide", () => relay.stop());
  }

  function setupRadio() {
    if (native?.postMessage) return setupNative();
    try {
      if (!navigator.bluetooth?.requestDevice || !globalThis.DesktopBLE?.Relay) {
        return radioStatus("unsupported");
      }
      relay = new DesktopBLE.Relay(navigator.bluetooth, receiveRadio, radioStatus);
      radioStatus("idle");
      window.addEventListener("pagehide", () => relay.stop());
    } catch {
      radioStatus("unsupported");
    }
  }

  async function sync() {
    if (busy) return;
    busy = true;
    try {
      if (resetRequested) {
        try {
          if (!onlyBLE) await station.reset();
          localStorage.removeItem(key);
          location.reload();
        } catch {
          resetRequested = false;
          $("reset").disabled = false;
          if (relay) radioStatus("idle");
          error("Resetarea a eșuat. Verifică serviciul și stocarea locală, apoi reîncearcă.");
        }
        return;
      }
      if (onlyBLE) {
        $("status").className = "good";
        $("status").textContent = "Doar Bluetooth · traseul IP este oprit";
        return;
      }
      await station.sync();
      if ($("status").className !== "good") {
        $("status").className = "good";
        $("status").textContent = "IP · Serviciu local conectat";
      }
    } catch {
      $("status").className = "hint";
      $("status").textContent = "Răspunsuri IP suspendate. Verifică serviciul și stocarea locală. Reîncercăm automat.";
    } finally {
      draw();
      busy = false;
    }
  }

  async function run(lock) {
    if (!lock) return error("Consola este deschisă deja. Închide cealaltă filă și reîncarcă pagina.");
    if (!crypto.subtle || !AbortSignal.timeout) throw new Error();
    const previous = JSON.parse(localStorage.getItem(key) || "null");
    station = new Station(previous, save, post);
    if (globalThis.FastBLE) fast = new FastBLE(station.desk, (slot, packet) => relay?.send?.(slot, packet) ?? false);
    await Promise.all(station.desk.keys);
    station.codes.forEach((code, slot) => {
      $("code" + slot).textContent = code.match(/.{4}/g).join(" ");
    });
    $("reset").disabled = false;
    $("reset").onclick = () => {
      if (!confirm("Ștergi cazurile, codurile și pachetele acestei runde? Resetează și telefoanele.")) return;
      $("reset").disabled = resetRequested = true;
      fast?.clear();
      relay?.stop();
      sync();
    };
    draw();
    sync();
    if (!onlyBLE) setInterval(sync, 500);
    if (onlyBLE) {
      document.querySelector(".labels span").textContent = native ? "Mac · BLE" : "BLE";
      $("pair-help").textContent =
        "Arată fiecărui participant doar codul său de 16 cifre.";
    }
    setupRadio();
    return new Promise(() => {}); // Păstrăm exclusivitatea până la închiderea filei.
  }

  function unavailable() {
    error("Consola nu a pornit. Folosește un browser modern cu stocare locală, Web Crypto și Web Locks activate.");
  }
  if (navigator.locks) navigator.locks.request(key, { ifAvailable: true }, run).catch(unavailable);
  else unavailable();
})();
