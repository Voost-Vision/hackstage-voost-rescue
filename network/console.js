"use strict";

(() => {
  const $ = id => document.getElementById(id);
  const key = "voost.network.1";
  const time = ms => new Date(ms).toLocaleTimeString("ro-RO", { hour12: false });
  let station, displayed;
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
          error("Resetarea a eșuat. Verifică serviciul și stocarea locală, apoi reîncearcă.");
        }
        return;
      }
      await station.sync();
      if ($("status").className !== "good") {
        $("status").className = "good";
        $("status").textContent = "Serviciu local conectat";
      }
    } catch {
      $("status").className = "hint";
      $("status").textContent = "Răspunsuri suspendate. Verifică serviciul și stocarea locală. Reîncercăm automat.";
    } finally {
      draw();
      busy = false;
    }
  }

  async function run(lock) {
    if (!lock) return error("Consola este deschisă deja. Închide cealaltă filă și reîncarcă pagina.");
    if (!crypto.subtle || !AbortSignal.timeout) throw new Error();
    const previous = JSON.parse(localStorage.getItem(key) || "null");
    station = new Station(previous, data => localStorage.setItem(key, JSON.stringify(data)), post);
    await Promise.all(station.desk.keys);
    station.codes.forEach((code, slot) => {
      $("code" + slot).textContent = code.match(/.{4}/g).join(" ");
    });
    $("reset").disabled = false;
    $("reset").onclick = () => {
      if (!confirm("Ștergi cazurile, codurile și pachetele acestei runde? Resetează și telefoanele.")) return;
      $("reset").disabled = resetRequested = true;
      sync();
    };
    draw();
    sync();
    setInterval(sync, 500);
    return new Promise(() => {}); // Păstrăm exclusivitatea până la închiderea filei.
  }

  function unavailable() {
    error("Consola nu a pornit. Folosește un browser modern cu stocare locală, Web Crypto și Web Locks activate.");
  }
  if (navigator.locks) navigator.locks.request(key, { ifAvailable: true }, run).catch(unavailable);
  else unavailable();
})();
