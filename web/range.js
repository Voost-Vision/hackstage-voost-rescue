"use strict";

globalThis.RangeProbe = (() => {
  const storageKey = "voost.range.1";
  const limit = 10000, gap = 1000, capacity = 500;
  const participant = 0, station = 2;
  const presets = [2, 5, 10, 15, 20, 30, 40, 50];
  const relayCounts = [1, 2, 3];
  const outcomes = {
    ok: "Primire confirmată",
    expired: "Timp expirat",
    offline: "Expirată fără legătură",
    stopped: "Oprită"
  };
  const now = () => performance.now();
  const metres = m => m === null ? "Pe masă" : String(m).replace(".", ",") + " m";
  const relayLabel = n => n === 1 ? "1 releu" : n + " relee";
  const configuration = ({ relays, m }) => relayLabel(relays) + " · " + metres(m);
  const validDistance = m => typeof m === "number" && Number.isInteger(m * 10) && m > 0 && m < 1000;

  function signalStats(readings) {
    const n = readings.length;
    if (!n) return { count: "0 citiri", median: "—", min: "—", max: "—" };
    const count = n === 1 ? "1 citire" : n + " citiri";
    const sorted = [...readings].sort((a, b) => a - b);
    const middle = (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2;
    return { count, median: String(middle).replace(".", ","), min: sorted[0], max: sorted[n - 1] };
  }

  function signalDetail(readings) {
    const { count, median } = signalStats(readings);
    if (!readings.length) return count;
    return count + " · " + (readings.length > 1 ? "mediană " : "") + median + " dBm";
  }

  function readHistory(warn) {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(stored)) throw new Error();
    const recent = stored.slice(-capacity);
    const results = Object.keys(outcomes);
    const history = [];
    for (const sample of recent) {
      // În formatul inițial toate probele erau pentru un singur releu.
      const { relays = 1, m, result, ms } = sample ?? {};
      if (!relayCounts.includes(relays) || (m !== null && !validDistance(m)) ||
          !Number.isInteger(ms) || ms < 0 || ms > limit || !results.includes(result)) continue;
      history.push({ relays, m, result, ms });
    }
    if (history.length !== recent.length) warn("Unele probe din istoric au date nevalide și au fost omise.");
    return history;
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
      <div class="rp-link">
        <div><span id="rp-link" role="status"></span><small>RSSI · prima Sunmi</small></div>
        <div id="rp-signal" role="group" aria-label="Ultima citire RSSI pe Motorola de la prima Sunmi">
          <b id="rp-dbm"></b><small id="rp-age"></small>
        </div>
        <button id="permission" hidden>Acordă acces</button>
      </div>
      <div id="rp-run" hidden>
        <div class="rp-heading"><strong id="rp-distance"></strong><b id="rp-progress"></b></div>
        <progress aria-label="Probe terminate" id="rp-bar"></progress>
        <div class="rp-heading"><span role="status" id="rp-phase"></span><b id="rp-time"></b></div>
        <div id="rp-stats"></div>
        <div id="rp-series-signal">
          <div class="rp-heading">RSSI în serie (dBm)<b id="rp-count"></b></div>
          <div class="rp-numbers">
            <div><b id="rp-median"></b>Mediană</div>
            <div><b id="rp-min"></b>Minim</div>
            <div><b id="rp-max"></b>Maxim</div>
          </div>
        </div>
        <div class="rp-actions" id="rp-actions">
          <button id="rp-pause">Pauză</button><button id="rp-stop">Oprește</button>
        </div>
        <details id="rp-attempts" hidden>
          <summary>Detalii pe probe</summary>
          <ol id="rp-results"></ol>
        </details>
      </div>
      <div id="rp-setup" class="card">
        <div class="rp-relays" role="group" aria-labelledby="rp-relays-label">
          <span id="rp-relays-label">Relee declarate de tine</span>
          ${relayCounts.map(n => `<button data-relays="${n}" aria-pressed="${n === 1}">${relayLabel(n)}</button>`).join("")}
        </div>
        <label for="rp-input">
          <span>Distanță manuală (m)<small>Telefon – ultimul releu</small></span>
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
      <p>Tu declari configurația. Confirmarea primirii nu dovedește prin ce relee a trecut alerta.</p>
      <details id="rp-help">
        <summary>Cum fac proba?</summary>
        <p>Exercițiu BLE fără IP. Participantul și stația de probă sunt pe Motorola. Cronometrăm primirea confirmată, fără preluare de către operator.</p>
        <p>Pregătește un releu Sunmi sau configurează separat lanțul, cu „Măsoară” pe ultima tabletă. Alege aici câte relee ai pregătit. Selecția doar etichetează probele.</p>
        <p>Scrie distanța în linie dreaptă de la telefon la ultimul releu sau alege „Pe masă” dacă nu ai măsurat-o. Ține aplicația deschisă.</p>
        <p>RSSI arată puterea semnalului pe care Motorola îl primește de la primul releu. Cu cât valoarea e mai aproape de zero, cu atât semnalul e mai puternic. Nu indică distanța, traseul sau primirea alertei.</p>
        <p>Sus vezi ultima citire și vechimea ei. În serie numărăm doar citirile din timpul încercărilor pe legătura folosită. O probă scurtă poate avea zero citiri. Rezultatele RSSI rămân doar pe acest ecran.</p>
        <p>Cele 10 s includ așteptarea legăturii. Procentul include expirările și exclude probele oprite. p50 și p95 arată timpii pentru 50% și 95% dintre primirile confirmate.</p>
        <p>Resetare închide legătura. Istoricul se șterge separat. Oprește releul pe fiecare Sunmi.</p>
      </details>
      <div class="rp-heading"><h2>Istoric local</h2><button class="link" id="rp-clear">Șterge istoricul</button></div>
      <p id="rp-storage" role="alert" hidden></p>
      <div id="rp-history"></div>
    </section>`;
    const panel = root.firstElementChild;
    const el = name => panel.querySelector("#rp-" + name);
    const input = el("input");
    const choices = panel.querySelectorAll("[data-metres]");
    const relayButtons = panel.querySelectorAll("[data-relays]");
    let relays = 1;
    let history = [], connected = false, blocked = false, closed = false, table = false;
    let series = null, active = null, timer, pause = false, nextAt;
    let signalTimer;

    function storageError(message) {
      el("storage").hidden = false;
      el("storage").textContent = message;
    }

    function showHistory() {
      const groups = new Map();
      for (const sample of history) {
        const key = `${sample.relays}/${sample.m}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(sample);
      }
      el("history").innerHTML = history.length
        ? `<p class="fine">Păstrăm cel mult ${capacity} de probe, grupate după numărul de relee și distanță.</p>` +
          [...groups.values()].sort(([a], [b]) => a.relays - b.relays || a.m - b.m).map(samples =>
            `<article><h3>${configuration(samples[0])}</h3>${metrics(samples)}</article>`).join("")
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

    function showAge(at) {
      const seconds = Math.floor((now() - at) / 1000);
      el("age").textContent = seconds ? `acum ${seconds} s` : "acum";
      signalTimer = setTimeout(() => showAge(at), 1000);
    }

    function renderSignalStats(readings) {
      const stats = signalStats(readings);
      for (const key of ["count", "median", "min", "max"]) el(key).textContent = stats[key];
    }

    function signal(dbm) {
      if (closed) return;
      if (dbm === null) {
        clearTimeout(signalTimer);
        el("dbm").textContent = "Fără date";
        el("age").textContent = "";
        return;
      }
      if (!connected || !Number.isInteger(dbm) || dbm < -127 || dbm > -1) return;
      const at = now();
      clearTimeout(signalTimer);
      el("dbm").textContent = dbm + " dBm";
      showAge(at);

      // O citire poate fi utilă pe ecran chiar și între probe sau după termen.
      // Doar cadrele și cronometrul probei pot schimba rezultatul ei.
      if (!active?.sent || active.lost || at - active.start >= limit) return;
      active.readings.push(dbm);
      series.readings.push(dbm);
      renderSignalStats(series.readings);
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
      panel.querySelector(".rp-link").classList.toggle("rp-ready", connected);
      if (!connected) signal(null);
      el("signal").hidden = status === "permission";
      panel.querySelector("#permission").hidden = status !== "permission";
      distance();
      if (active?.sent && !connected) {
        active.lost = true;
        el("phase").textContent = "Traseu întrerupt";
      }
      if (connected && active) transmit(active);
    }

    function renderSeries() {
      const { samples, size } = series;
      el("distance").textContent = configuration(series);
      el("progress").textContent = active
        ? `Proba ${samples.length + 1} din ${size}` : `${samples.length} din ${size}`;
      el("bar").max = size;
      el("bar").value = samples.length;
      el("stats").innerHTML = metrics(samples);
      el("attempts").hidden = !samples.length;
      el("results").innerHTML = samples.map(({ result, ms, rssi }) =>
        `<li><div><span>${outcomes[result]}</span><b>${ms} ms</b></div>
          <small>RSSI · ${rssi}</small></li>`).join("");
    }

    function record(result, ms) {
      clearTimeout(timer);
      const sample = { relays: series.relays, m: series.m, result, ms: Math.floor(ms) };
      series.samples.push({ ...sample, rssi: signalDetail(active.readings) });
      active = null;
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
      const probe = { readings: [] };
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
      series = { relays, m, size, samples: [], readings: [] };
      renderSignalStats(series.readings);
      pause = false;
      el("attempts").open = false;
      el("setup").hidden = true;
      el("run").hidden = el("actions").hidden = false;
      el("clear").disabled = true;
      attempt();
      panel.scrollIntoView({ block: "start" });
    }

    relayButtons.forEach(button => {
      button.onclick = () => {
        relays = Number(button.dataset.relays);
        relayButtons.forEach(option => option.setAttribute("aria-pressed", String(option === button)));
      };
    });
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
      renderSignalStats([]);
      el("results").replaceChildren();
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
      clearTimeout(signalTimer);
      document.removeEventListener("visibilitychange", visibility);
      stop("Serie oprită");
      panel.remove();
    }

    try { history = readHistory(storageError); }
    catch { storageError("Nu am putut citi istoricul local."); }
    showHistory();
    link(0, "dial");
    document.addEventListener("visibilitychange", visibility);
    return { link, frame, signal, close };
  }

  return { mount };
})();
