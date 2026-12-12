"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const key = "voost.network.1";
  const time = ms => new Date(ms).toLocaleTimeString("ro-RO", { hour12: false });
  let station, displayed, relay;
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

  function draw() {
    const cases = station.desk.state;
    if (displayed === cases) return;
    displayed = cases;
    const taken = cases.filter(c => c.taken !== null).length;
    $("totals").textContent = (cases.length === 1 ? "1 caz" : cases.length + " cazuri") +
      " · " + (taken === 1 ? "1 preluat" : taken + " preluate");
    if (!cases.length) return;
    $("cases").replaceChildren();
    cases.forEach((c, i) => {
      const card = $("case").content.firstElementChild.cloneNode(true);
      const label = (c.slot ? "B" : "A") + " · #" + (i + 1);
      card.querySelector("h3").textContent = "Caz " + label;
      card.querySelector(".fine").textContent = "Primit la " + time(c.received);
      card.querySelector("strong").textContent = Mesh.places[c.place];
      card.querySelector(".location").textContent = Mesh.locationLabel?.(c) ?? "";
      card.querySelector("p").textContent = Mesh.reasons[c.reason];
      const button = card.querySelector("button");
      if (c.taken === null) {
        button.textContent = "Preiau cazul " + label;
        button.onclick = () => {
          try {
            if (resetRequested || !station.take(c)) return;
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
      $("cases").append(card);
    });
  }

  async function receiveRadio(slot, packet) {
    if (resetRequested) return null;
    try {
      const reply = await station.desk.receive(slot, packet);
      draw();
      return reply;
    } catch {
      if (!resetRequested) relay.stop("storage");
      return null;
    }
  }

  function radioStatus(state, delay) {
    const messages = {
      idle: "Bluetooth opțional · Deconectat",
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

  function setupRadio() {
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
          await station.reset();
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
    await Promise.all(station.desk.keys);
    station.codes.forEach((code, slot) => {
      $("code" + slot).textContent = code.match(/.{4}/g).join(" ");
    });
    $("reset").disabled = false;
    $("reset").onclick = () => {
      if (!confirm("Ștergi cazurile, codurile și pachetele acestei runde? Resetează și telefoanele.")) return;
      $("reset").disabled = resetRequested = true;
      relay?.stop();
      sync();
    };
    draw();
    sync();
    setInterval(sync, 500);
    setupRadio();
    return new Promise(() => {}); // Păstrăm exclusivitatea până la închiderea filei.
  }

  function unavailable() {
    error("Consola nu a pornit. Folosește un browser modern cu stocare locală, Web Crypto și Web Locks activate.");
  }
  if (navigator.locks) navigator.locks.request(key, { ifAvailable: true }, run).catch(unavailable);
  else unavailable();
})();
