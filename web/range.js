"use strict";

globalThis.RangeProbe = (() => {
  const storageKey = "voost.range.1";
  const limit = 10000, gap = 1000, capacity = 500;
  const participant = 0, station = 2;
  const presets = [2, 5, 10, 15, 20, 30, 40, 50];
  const now = () => performance.now();
  const metres = m => m === null ? "Pe masă" : String(m).replace(".", ",") + " m";
  const validDistance = m => typeof m === "number" && Number.isInteger(m * 10) && m > 0 && m < 1000;

  function readHistory() {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(stored)) throw new Error();
    return stored.slice(-capacity).map(({ m, result, ms }) => {
      if ((m !== null && !validDistance(m)) || !Number.isInteger(ms) || ms < 0 ||
          ms > limit || !["ok", "expired", "offline", "stopped"].includes(result)) throw new Error();
      return { m, result, ms };
    });
  }

  function metrics(samples) {
    const times = samples.filter(s => s.result === "ok").map(s => s.ms).sort((a, b) => a - b);
    const stopped = samples.filter(s => s.result === "stopped").length;
    const offline = samples.filter(s => s.result === "offline").length;
    const total = samples.length - stopped;
    const rate = total ? String(Math.round(1000 * times.length / total) / 10).replace(".", ",") + "%" : "—";
    const count = total ? times.length + "/" + total : "0";
    const quantile = p => times.length ? times[Math.ceil(times.length * p) - 1] + " ms" : "—";
    return `<div class="rp-numbers">
      <div><strong>${rate}</strong>${count} primiri</div>
      <div><b>${quantile(.5)}</b>p50</div>
      <div><b>${quantile(.95)}</b>p95</div>
    </div>
    <p class="fine">Expirate ${total - times.length} (fără legătură ${offline}) · Oprite ${stopped}</p>`;
  }

  function mount({ root, send }) {
    root.innerHTML = `<section class="rp" aria-label="Exercițiu de distanță BLE">
      <div class="rp-link" role="status"><span id="rp-link"></span>
        <button id="permission" hidden>Acordă acces</button>
      </div>
      <div id="rp-run" hidden>
        <div class="rp-heading"><strong id="rp-distance"></strong><b id="rp-progress"></b></div>
        <progress aria-label="Probe terminate" id="rp-bar"></progress>
        <div class="rp-heading"><span role="status" id="rp-phase"></span><b id="rp-time"></b></div>
        <div id="rp-stats"></div>
        <div class="rp-actions" id="rp-actions">
          <button id="rp-pause">Pauză</button><button id="rp-stop">Oprește</button>
        </div>
      </div>
      <div id="rp-setup" class="card">
        <label for="rp-input">Distanță manuală (m)
          <input id="rp-input" value="2" inputmode="decimal" maxlength="5" autocomplete="off"
            spellcheck="false" aria-describedby="rp-invalid">
        </label>
        <p id="rp-invalid" role="alert" hidden>Scrie între 0,1 și 999,9 m, cu cel mult o zecimală.</p>
        <div class="rp-presets">${presets.map(m =>
          `<button data-metres="${m}">${metres(m)}</button>`).join("")}</div>
        <button id="rp-table" aria-pressed="false">Pe masă · distanță nemăsurată</button>
        <div class="rp-actions">
          <button class="main" id="rp-five">Pornește <span>5 probe</span></button>
          <button class="main" id="rp-ten">Pornește <span>10 probe</span></button>
        </div>
      </div>
      <p class="rp-rule">10 s pe probă · 1 s pauză</p>
      <p>Exercițiu BLE fără IP. Cronometrăm confirmarea primirii printr-un singur releu. Fără preluare de către operator.</p>
      <details>
        <summary>Cum fac proba?</summary>
        <p>Lasă Sunmi fixă, în modul Releu, fără adresă IP. Pe Motorola, alege sau scrie distanța și ține aplicația deschisă.</p>
        <p>Participantul și stația de probă sunt pe Motorola. Alerta fictivă și confirmarea trec fiecare prin Sunmi. Nu măsurăm distanța, puterea semnalului sau acoperirea sălii.</p>
        <p>Cele 10 s includ așteptarea legăturii. Procentul include expirările și exclude probele oprite. p50 și p95 arată timpii pentru 50% și 95% dintre primirile confirmate.</p>
        <p>Resetare închide legătura. Istoricul se șterge separat. Oprește și releul pe Sunmi.</p>
      </details>
      <div class="rp-heading"><h2>Istoric pe distanțe</h2><button class="link" id="rp-clear">Șterge istoricul</button></div>
      <p id="rp-storage" role="alert" hidden></p>
      <div id="rp-history"></div>
    </section>`;
    const panel = root.firstElementChild;
    const el = name => panel.querySelector("#rp-" + name);
    const input = el("input");
    const choices = panel.querySelectorAll("[data-metres]");
    let history = [], connected = false, blocked = false, closed = false, table = false;
    let series = null, active = null, timer, pause = false, nextAt;

    function storageError(message) {
      el("storage").hidden = false;
      el("storage").textContent = message;
    }

    function showHistory() {
      const groups = new Map();
      for (const sample of history) {
        if (!groups.has(sample.m)) groups.set(sample.m, []);
        groups.get(sample.m).push(sample);
      }
      el("history").innerHTML = history.length
        ? `<p class="fine">Păstrăm local cel mult ${capacity} de probe.</p>` +
          [...groups.keys()].sort((a, b) => a - b).map(m =>
            `<article><h3>${metres(m)}</h3>${metrics(groups.get(m))}</article>`).join("")
        : "<p>Încă nu ai probe salvate.</p>";
      el("clear").disabled = !!series || (!history.length && el("storage").hidden);
    }

    function distance() {
      const value = input.value.trim().replace(",", ".");
      const m = /^\d{1,3}(\.\d)?$/.test(value) ? Number(value) : NaN;
      const invalid = !table && !validDistance(m);
      el("table").setAttribute("aria-pressed", String(table));
      el("invalid").hidden = !invalid;
      input.setAttribute("aria-invalid", String(invalid));
      choices.forEach(button => button.setAttribute("aria-pressed", String(m === Number(button.dataset.metres))));
      el("five").disabled = el("ten").disabled = invalid || blocked;
      return table ? null : m;
    }

    function link(mask, status) {
      if (closed) return;
      const required = (1 << participant) | (1 << station);
      connected = status === "ready" && (mask & required) === required;
      blocked = ["unsupported", "disabled", "permission"].includes(status);
      const hint = {
        disabled: "Pornește Bluetooth pe telefon.",
        permission: "Permite accesul la Bluetooth.",
        retry: "Legătură pierdută. Căutăm releul…",
        unsupported: "Client BLE indisponibil. Este necesar Android 12 sau mai nou."
      };
      el("link").textContent = connected ? "Releu BLE conectat" : hint[status] || "Căutăm releul BLE…";
      el("link").parentElement.classList.toggle("rp-ready", connected);
      panel.querySelector("#permission").hidden = status !== "permission";
      distance();
      if (active?.sent && !connected) {
        active.lost = true;
        el("phase").textContent = "Traseu întrerupt";
      }
      if (connected && active) transmit(active);
    }

    function renderSeries() {
      const { samples, m, size } = series;
      el("distance").textContent = metres(m);
      el("progress").textContent = active
        ? `Proba ${samples.length + 1} din ${size}` : `${samples.length} din ${size}`;
      el("bar").max = size;
      el("bar").value = samples.length;
      el("stats").innerHTML = metrics(samples);
    }

    function record(result, ms) {
      clearTimeout(timer);
      active = null;
      const sample = { m: series.m, result, ms: Math.floor(ms) };
      series.samples.push(sample);
      history.push(sample);
      if (history.length > capacity) history.shift();
      try {
        localStorage.setItem(storageKey, JSON.stringify(history));
      } catch {
        storageError("Nu putem salva istoricul. Rezultatele noi rămân pe ecran până la ieșire.");
      }
      renderSeries();
      showHistory();
    }

    function stop(message) {
      if (!series) return;
      clearTimeout(timer);
      if (active) {
        const ms = active.start === undefined ? 0 : now() - active.start;
        if (ms >= limit) record(active.sent ? "expired" : "offline", limit);
        else record("stopped", ms);
      }
      series = null;
      el("time").textContent = "";
      el("phase").textContent = message;
      el("actions").hidden = true;
      el("setup").hidden = false;
      el("clear").disabled = false;
    }

    function between() {
      clearTimeout(timer);
      el("pause").textContent = pause ? "Continuă" : "Pauză";
      el("time").textContent = pause ? "Pauză" : "Pauză 1 s";
      if (!pause) timer = setTimeout(attempt, Math.max(0, nextAt - now()));
    }

    function finish(result, ms) {
      record(result, ms);
      const last = result === "ok" ? "Primire confirmată" : "Timp expirat";
      if (series.samples.length === series.size) {
        stop("Serie încheiată · " + last);
      } else {
        el("phase").textContent = last;
        nextAt = now() + gap;
        between();
      }
    }

    // Verificăm limita și după fiecare așteptare asincronă, chiar dacă
    // WebView nu a executat încă temporizatorul.
    function inTime(probe, at = now()) {
      if (probe !== active || probe.start === undefined) return false;
      if (at - probe.start < limit) return true;
      finish(probe.sent ? "expired" : "offline", limit);
      return false;
    }

    function countdown(probe) {
      const at = now();
      if (!inTime(probe, at)) return;
      const left = limit - (at - probe.start);
      el("time").textContent = Math.ceil(left / 1000) + " s";
      timer = setTimeout(() => countdown(probe), Math.min(250, left));
    }

    function transmit(probe) {
      if (!inTime(probe) || !connected || probe.sent) return;
      probe.sent = true;
      el("phase").textContent = "Așteptăm primirea";
      try {
        send(participant, participant, probe.request);
      } catch {
        stop("Serie oprită. Trimiterea BLE a eșuat.");
      }
    }

    async function attempt() {
      if (!series || pause || active) return;
      const probe = {};
      active = probe;
      renderSeries();
      el("pause").textContent = "Pauză după probă";
      el("phase").textContent = "Pregătim alerta…";
      el("time").textContent = "";
      try {
        const code = Mesh.newCode(participant);
        probe.phone = new Mesh.Phone(code);
        probe.desk = new Mesh.Desk([code]);
        await Promise.all([probe.phone.send(0, 0), ...probe.desk.keys]);
        if (active !== probe) return;
        probe.request = probe.phone.outgoing();
        if (!probe.request) throw new Error();
        probe.start = now();
        el("phase").textContent = "Așteptăm releul";
        countdown(probe);
        transmit(probe);
      } catch {
        if (active === probe) stop("Serie oprită. Nu am putut cripta alerta.");
      }
    }

    // Singura intrare pentru ambele terminale este cadrul întors de radio.
    async function frame(port, slot, packet) {
      const probe = active;
      if (!probe?.sent || !connected || probe.lost || slot !== participant || !inTime(probe)) return;
      try {
        if (port === station && packet === probe.request && !probe.receiving) {
          probe.receiving = true;
          const reply = await probe.desk.receive(slot, packet);
          if (!reply || !inTime(probe) || probe.lost) return;
          probe.reply = reply;
          el("phase").textContent = "Așteptăm returul";
          send(station, slot, reply);
        } else if (port === participant && probe.reply && packet === probe.reply) {
          const verified = await probe.phone.confirm(packet);
          const at = now();
          if (verified && inTime(probe, at) && !probe.lost && probe.phone.state.taken === null) {
            finish("ok", at - probe.start);
          }
        }
      } catch {
        if (active === probe) stop("Serie oprită. Eroare la procesarea răspunsului BLE.");
      }
    }

    function start(size) {
      const m = distance();
      if (closed || series || blocked || (!table && !validDistance(m))) return;
      series = { m, size, samples: [] };
      pause = false;
      el("setup").hidden = true;
      el("run").hidden = el("actions").hidden = false;
      el("clear").disabled = true;
      attempt();
      el("run").scrollIntoView({ block: "nearest" });
    }

    input.oninput = () => { table = false; distance(); };
    el("table").onclick = () => {
      table = !table;
      input.value = table ? "" : "2";
      distance();
    };
    choices.forEach(button => {
      button.onclick = () => {
        table = false;
        input.value = button.dataset.metres;
        distance();
      };
    });
    el("five").onclick = () => start(5);
    el("ten").onclick = () => start(10);
    el("stop").onclick = () => stop("Serie oprită");
    el("pause").onclick = () => {
      pause = !pause;
      if (active) el("pause").textContent = pause ? "Anulează pauza" : "Pauză după probă";
      else between();
    };
    el("clear").onclick = () => {
      if (series || !confirm("Ștergi toate măsurătorile de pe acest dispozitiv?")) return;
      history = [];
      el("run").hidden = el("storage").hidden = true;
      el("stats").replaceChildren();
      try {
        localStorage.removeItem(storageKey);
      } catch {
        storageError("Nu am putut șterge istoricul de pe dispozitiv. Încearcă din nou.");
      }
      showHistory();
    };

    function visibility() {
      if (document.hidden) stop("Serie oprită la ieșirea din prim-plan.");
    }

    function close() {
      if (closed) return;
      closed = true;
      document.removeEventListener("visibilitychange", visibility);
      stop("Serie oprită");
      panel.remove();
    }

    try { history = readHistory(); }
    catch { storageError("Nu am putut citi istoricul local."); }
    showHistory();
    link(0, "dial");
    document.addEventListener("visibilitychange", visibility);
    return { link, frame, close };
  }

  return { mount };
})();
