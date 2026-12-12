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
  const metres = m => m === null ? "necunoscută" : String(m).replace(".", ",") + " m";
  const relayLabel = n => n === 1 ? "1 releu" : n + " relee";
  const validDistance = m => typeof m === "number" && Number.isInteger(m * 10) && m > 0 && m < 1000;
  const validSignal = dbm => Number.isInteger(dbm) && dbm >= -127 && dbm < 0;

  function configuration({ relays, firstM, m, table, size, cold }) {
    const label = relayLabel(relays) + (cold ? " · Căutare la pornire" : "");
    if (table) return label + " · Pe masă";
    // În vechea interfață, aceeași opțiune acoperea orice distanță nemăsurată.
    const legacy = !size && m === null ? " (format vechi)" : "";
    if (relays === 1) return label + " · " + (m === null ? "Distanță necunoscută" + legacy : metres(m));
    return label + " · De la telefon\nPrima Sunmi · " + metres(firstM ?? null) +
      "\nUltima Sunmi · " + metres(m) + legacy;
  }

  // Cel mult 127 de valori distincte, chiar dacă primim multe citiri identice.
  function addReading(counts, dbm, n = 1) {
    counts[dbm] = (counts[dbm] || 0) + n;
  }

  function signalStats(readings) {
    const n = Object.values(readings).reduce((total, count) => total + count, 0);
    if (!n) return { count: "0 citiri", median: "—", min: "—", max: "—" };
    const count = n === 1 ? "1 citire" : n + " citiri";
    const sorted = Object.keys(readings).map(Number).sort((a, b) => a - b);
    function at(index) {
      for (const dbm of sorted) {
        if (index < readings[dbm]) return dbm;
        index -= readings[dbm];
      }
    }
    const middle = (at(Math.floor((n - 1) / 2)) + at(Math.floor(n / 2))) / 2;
    return { count, median: String(middle).replace(".", ","), min: sorted[0], max: sorted[sorted.length - 1] };
  }

  function signalDetail(readings) {
    const { count, median, min, max } = signalStats(readings);
    if (min === "—") return count;
    if (min === max) return count + " · " + median + " dBm";
    return count + " · mediană " + median + " dBm · min " + min + " · max " + max;
  }

  function validReadings(readings) {
    if (!readings || typeof readings !== "object" || Array.isArray(readings)) return false;
    return Object.entries(readings).every(([key, n]) => validSignal(Number(key)) && key === String(Number(key)) &&
      Number.isInteger(n) && n > 0 && n <= 0xffffffff);
  }

  function readSample(sample) {
    // Păstrăm sensul inițial al lui m (telefon – ultimul releu).
    const { relays = 1, m, result, ms } = sample ?? {};
    if (!relayCounts.includes(relays) || (m !== null && !validDistance(m)) ||
        !Number.isInteger(ms) || ms < 0 || ms > limit || !Object.keys(outcomes).includes(result)) return null;
    const base = { relays, m, result, ms };
    const { firstM, table, size, attempt, sentMs, replyMs, lost, rssi } = sample;
    if (firstM === undefined && size === undefined && table === undefined) return base;
    const elapsed = t => Number.isInteger(t) && t >= 0 && t <= ms;
    if ((firstM !== null && !validDistance(firstM)) || (relays === 1 && firstM !== m) ||
        typeof table !== "boolean" || (table && (firstM !== null || m !== null)) ||
        ![5, 10].includes(size) || !Number.isInteger(attempt) || attempt < 1 || attempt > size ||
        (sentMs !== null && !elapsed(sentMs)) ||
        (replyMs !== null && (sentMs === null || !elapsed(replyMs) || replyMs < sentMs)) ||
        typeof lost !== "boolean" || !validReadings(rssi)) return null;
    const { cold, foundMs } = sample;
    if (cold !== undefined && (cold !== true || (foundMs !== null &&
        (!Number.isSafeInteger(foundMs) || foundMs < 0)))) return null;
    return { ...base, firstM, table, size, attempt, sentMs, replyMs, lost, rssi,
      ...(cold ? { cold, foundMs } : {}) };
  }

  function readHistory(warn) {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(stored)) throw new Error();
    const recent = stored.slice(-capacity);
    const history = recent.map(readSample).filter(Boolean);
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

  function attempts(samples) {
    return samples.map(({ result, ms, sentMs, replyMs, lost, rssi }) => {
      const timing = [];
      if (sentMs === null) timing.push("Netrimisă");
      else if (sentMs !== undefined) {
        timing.push("Până la trimitere " + sentMs + " ms");
        if (replyMs === null) timing.push("Fără răspuns de la stație");
        else {
          timing.push("Până la răspuns " + (replyMs - sentMs) + " ms");
          if (result === "ok") timing.push("Retur " + (ms - replyMs) + " ms");
          else timing.push("Retur neconfirmat");
        }
        if (lost) timing.push("Legătură întreruptă");
      }
      return `<li><div><span>${outcomes[result]}</span><b>${ms} ms</b></div>
        <small>RSSI · ${rssi ? signalDetail(rssi) : "neînregistrat"}</small>
        ${timing.length ? `<p class="fine">${timing.join(" · ")}</p>` : ""}</li>`;
    }).join("");
  }

  function discovery(foundMs) {
    return foundMs == null ? "Nicio legătură înregistrată" : "Prima legătură după " + foundMs + " ms";
  }

  function historyDetails(samples) {
    const runs = [], legacy = [];
    for (const sample of samples) {
      if (!sample.size) {
        legacy.push(sample);
        continue;
      }
      // Numărul probei reîncepe la 1. Nu avem nevoie de identificatori sau ore.
      const run = runs[runs.length - 1];
      if (run && run[0].size === sample.size && run[run.length - 1].attempt + 1 === sample.attempt) {
        run.push(sample);
      } else runs.push([sample]);
    }
    const rows = runs.reverse().map((run, i) => {
      const { attempt, size } = run[0];
      const readings = {};
      for (const sample of run) {
        for (const [dbm, n] of Object.entries(sample.rssi)) addReading(readings, dbm, n);
      }
      const label = i === 0 ? "Ultima serie" : "Seria " + (runs.length - i);
      const partial = attempt > 1 ? " · început șters" : "";
      return `<details><summary>${label} · ${run.length} din ${size} probe${partial}
          <small>RSSI · ${signalDetail(readings)}</small></summary>
        ${run[0].cold ? '<p class="fine">' + discovery(run[run.length - 1].foundMs) + '</p>' : ""}
        ${metrics(run)}
        <ol class="rp-results" start="${attempt}">${attempts(run)}</ol></details>`;
    });
    if (legacy.length) rows.push(`<details><summary>Probe vechi · fără delimitarea seriilor</summary>
      <ol class="rp-results">${attempts(legacy)}</ol></details>`);
    return rows.join("");
  }

  function mount({ root, send, radio, deferred = false }) {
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
        <p id="rp-discovery" class="fine" hidden></p>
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
        <div class="rp-actions" id="rp-next" hidden>
          <button id="rp-change">Altă distanță</button><button id="rp-repeat"></button>
        </div>
        <details id="rp-attempts" hidden>
          <summary>Detalii pe probe</summary>
          <ol class="rp-results" id="rp-results"></ol>
        </details>
      </div>
      <div id="rp-setup" class="card">
        <div class="rp-relays" role="group" aria-labelledby="rp-relays-label">
          <span id="rp-relays-label">Relee declarate de tine</span>
          ${relayCounts.map(n => `<button data-relays="${n}" aria-pressed="${n === 1}">${relayLabel(n)}</button>`).join("")}
        </div>
        <label for="rp-input">
          <span id="rp-first-label">Telefon → Sunmi (m)</span>
          <input id="rp-input" placeholder="Nu știu" inputmode="decimal" autocomplete="off"
            spellcheck="false" aria-describedby="rp-hint rp-invalid">
        </label>
        <div class="rp-presets" role="group" aria-labelledby="rp-first-label">${presets.map(m =>
          `<button data-metres="${m}">${metres(m)}</button>`).join("")}</div>
        <label id="rp-last-label" for="rp-last" hidden>
          Telefon → ultima Sunmi (m)
          <input id="rp-last" placeholder="Nu știu" inputmode="decimal" autocomplete="off"
            spellcheck="false" aria-describedby="rp-hint rp-invalid">
        </label>
        <p id="rp-invalid" role="alert" hidden>Scrie între 0,1 și 999,9 m, cu cel mult o zecimală, sau lasă câmpul gol.</p>
        <button id="rp-table" aria-pressed="false">Pe masă · fără distanțe</button>
        <div class="rp-actions">
          <button class="main" id="rp-five">Pornește <span>5 probe</span></button>
          <button class="main" id="rp-ten">Pornește <span>10 probe</span></button>
        </div>
        <button id="rp-cold" aria-pressed="false" hidden>Caută doar când pornesc seria</button>
      </div>
      <p class="fine" id="rp-hint">Distanțe aproximative de la telefon. Lasă gol ce nu știi. Butoanele în metri aleg distanța până la prima Sunmi.</p>
      <p class="rp-rule">10 s pe probă · 1 s pauză</p>
      <p>Tu declari configurația. Confirmarea primirii nu dovedește prin ce relee a trecut alerta.</p>
      <details id="rp-help">
        <summary>Cum fac proba?</summary>
        <p>Exercițiu BLE fără IP. Participantul și stația de probă sunt pe Motorola. Cronometrăm primirea confirmată, fără preluare de către operator.</p>
        <p>Pregătește un releu Sunmi sau configurează separat lanțul, cu „Măsoară” pe ultima tabletă. Alege aici câte relee ai pregătit. Selecția doar etichetează probele.</p>
        <p>La un releu, prima și ultima Sunmi sunt aceeași tabletă. Pentru un lanț, estimează separat distanțele în linie dreaptă de la telefon la prima și la ultima tabletă. Alege „Pe masă” doar pentru acest montaj. Ține aplicația deschisă.</p>
        <p>„Caută doar când pornesc seria” închide legătura de probă. Mergi la reper și apasă „Pornește 5 probe”. Prima încercare include căutarea. Următoarele folosesc legătura găsită. La final legătura se închide.</p>
        <p>RSSI arată puterea semnalului pe care Motorola îl primește de la primul releu. Cu cât valoarea e mai aproape de zero, cu atât semnalul e mai puternic. Nu indică distanța, traseul sau primirea alertei.</p>
        <p>Sus vezi ultima citire și vechimea ei. În istoric intră doar citirile din timpul încercărilor pe legătura folosită. O probă scurtă poate avea zero citiri.</p>
        <p>Cele 10 s includ așteptarea legăturii. Procentul include expirările și exclude probele oprite. p50 și p95 arată timpii pentru 50% și 95% dintre primirile confirmate.</p>
        <p>În detalii separăm așteptarea până la trimitere, timpul de la trimitere până când stația pregătește răspunsul și returul până la verificarea lui pe telefon.</p>
        <p>Resetare închide legătura. Istoricul se șterge separat. Oprește releul pe fiecare Sunmi.</p>
      </details>
      <div class="rp-heading"><h2 id="rp-history-title">Istoric local</h2><button class="link" id="rp-clear">Șterge istoricul</button></div>
      <p id="rp-storage" role="alert" hidden></p>
      <div id="rp-history"></div>
    </section>`;
    const panel = root.firstElementChild;
    const el = name => panel.querySelector("#rp-" + name);
    const input = el("input"), lastInput = el("last");
    const choices = panel.querySelectorAll("[data-metres]");
    const relayButtons = panel.querySelectorAll("[data-relays]");
    let relays = 1;
    let history = [], connected = false, blocked = false, closed = false, table = false;
    let readable = true;
    let series = null, active = null, timer, pause = false, nextAt;
    let signalTimer;
    let cold = typeof radio === "function" && deferred;
    let standby = cold;
    el("cold").hidden = typeof radio !== "function";
    el("cold").setAttribute("aria-pressed", String(cold));

    function setRadio(enabled) {
      standby = !enabled;
      link(0, enabled ? "dial" : "idle");
      radio(enabled, cold);
    }

    function storageError(message) {
      el("storage").hidden = false;
      el("storage").textContent = message;
    }

    function showHistory() {
      const groups = new Map();
      for (const sample of history) {
        const key = configuration(sample);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(sample);
      }
      el("history").innerHTML = history.length
        ? `<p class="fine">Ultimele ${capacity} de probe, grupate după relee și distanțele de la telefon. Deschide o serie pentru timpi și RSSI de la prima Sunmi.</p>` +
          [...groups.values()].sort(([a], [b]) => a.relays - b.relays ||
            (a.relays === 1 ? 0 : (a.firstM ?? 0) - (b.firstM ?? 0)) || a.m - b.m).map(samples =>
            `<article><h3>${configuration(samples[0])}</h3>${metrics(samples)}${historyDetails(samples)}</article>`).join("")
        : "<p>Încă nu ai probe salvate.</p>";
      el("clear").disabled = !history.length && el("storage").hidden;
    }

    function distance(field) {
      const value = field.value.trim().replace(",", ".");
      const m = /^\d{1,3}(\.\d)?$/.test(value) ? Number(value) : NaN;
      const invalid = value !== "" && !validDistance(m);
      field.setAttribute("aria-invalid", String(invalid));
      return value === "" ? null : m;
    }

    function settings() {
      const firstM = distance(input);
      const m = relays === 1 ? firstM : distance(lastInput);
      const invalid = [firstM, m].some(value => value !== null && !validDistance(value));
      el("table").setAttribute("aria-pressed", String(table));
      el("invalid").hidden = !invalid;
      choices.forEach(button => button.setAttribute("aria-pressed", String(firstM === Number(button.dataset.metres))));
      el("five").disabled = el("ten").disabled = el("repeat").disabled = invalid || blocked;
      return invalid ? null : { relays, firstM, m, table };
    }

    function selectRelays(count) {
      if (count !== relays) lastInput.value = "";
      relays = count;
      relayButtons.forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.relays) === relays)));
      el("first-label").textContent = relays === 1 ? "Telefon → Sunmi (m)" : "Telefon → prima Sunmi (m)";
      el("last-label").hidden = relays === 1;
      settings();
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
      if (!connected || !validSignal(dbm)) return;
      const at = now();
      clearTimeout(signalTimer);
      el("dbm").textContent = dbm + " dBm";
      showAge(at);

      // O citire poate fi utilă pe ecran chiar și între probe sau după termen.
      // Doar cadrele și cronometrul probei pot schimba rezultatul ei.
      if (!active?.sent || active.lost || at - active.start >= limit) return;
      addReading(active.readings, dbm);
      addReading(series.readings, dbm);
      renderSignalStats(series.readings);
    }

    function link(mask, status) {
      if (closed || (standby && status !== "idle")) return;
      const required = (1 << participant) | (1 << station);
      connected = status === "ready" && (mask & required) === required;
      blocked = ["unsupported", "disabled", "permission"].includes(status);
      const hint = {
        idle: "Căutare la pornirea seriei",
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
      settings();
      if (series?.cold && blocked) {
        stop("Serie oprită. " + hint[status]);
        return;
      }
      if (connected && series?.cold && series.foundMs === null && series.searchStart !== undefined) {
        series.foundMs = Math.floor(now() - series.searchStart);
        el("discovery").textContent = discovery(series.foundMs);
      }
      if (active?.sent && !connected) {
        active.lost = true;
        el("phase").textContent = "Traseu întrerupt";
      }
      if (connected && active) transmit(active);
    }

    function renderSeries() {
      const { samples, size } = series;
      el("distance").textContent = configuration(series);
      el("discovery").hidden = !series.cold;
      el("discovery").textContent = series.cold ? discovery(series.foundMs) : "";
      el("progress").textContent = active
        ? `Proba ${samples.length + 1} din ${size}` : `${samples.length} din ${size}`;
      el("bar").max = size;
      el("bar").value = samples.length;
      el("stats").innerHTML = metrics(samples);
      el("attempts").hidden = !samples.length;
      el("results").innerHTML = attempts(samples);
    }

    function record(result, ms) {
      clearTimeout(timer);
      const { relays, firstM, m, table, size } = series;
      const sample = {
        relays, firstM, m, table, size, attempt: series.samples.length + 1,
        result, ms: Math.floor(ms), sentMs: active.sentMs, replyMs: active.replyMs,
        lost: !!active.lost, rssi: active.readings,
        ...(series.cold ? { cold: true, foundMs: series.foundMs } : {})
      };
      series.samples.push(sample);
      active = null;
      history.push(sample);
      if (history.length > capacity) history.shift();
      try {
        if (readable) localStorage.setItem(storageKey, JSON.stringify(history));
      } catch {
        storageError("Nu putem salva istoricul. Rezultatele noi rămân pe ecran până la ieșire.");
      }
      renderSeries();
    }

    function stop(message) {
      if (!series) return;
      clearTimeout(timer);
      if (active) {
        const ms = active.start === undefined ? 0 : now() - active.start;
        if (ms >= limit) record(active.sent ? "expired" : "offline", limit);
        else record("stopped", ms);
      }
      const size = series.size;
      series = null;
      if (cold && !closed && !standby) setRadio(false);
      el("time").textContent = "";
      el("phase").textContent = message;
      el("actions").hidden = true;
      el("next").hidden = false;
      el("repeat").textContent = "Repetă " + size + " probe";
      el("repeat").onclick = () => start(size);
      el("setup").hidden = false;
      el("history-title").textContent = "Istoric local";
      if (!closed) showHistory();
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
      const at = now();
      if (!inTime(probe, at) || !connected || probe.sent) return;
      probe.sent = true;
      probe.sentMs = Math.floor(at - probe.start);
      el("phase").textContent = "Așteptăm primirea";
      try {
        send(participant, participant, probe.request);
      } catch {
        stop("Serie oprită. Trimiterea BLE a eșuat.");
      }
    }

    async function attempt() {
      if (!series || pause || active) return;
      const probe = { readings: {}, sentMs: null, replyMs: null };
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
        if (series?.cold && series.searchStart === undefined) {
          series.searchStart = probe.start;
          setRadio(true);
        }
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
          const at = now();
          if (!reply || !inTime(probe, at) || probe.lost) return;
          probe.replyMs = Math.floor(at - probe.start);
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
      const config = settings();
      if (closed || series || blocked || !config) return;
      series = { ...config, size, samples: [], readings: {}, cold, foundMs: null };
      renderSignalStats(series.readings);
      pause = false;
      el("attempts").open = false;
      el("setup").hidden = el("next").hidden = true;
      el("run").hidden = el("actions").hidden = false;
      // Salvăm după fiecare încercare. Lista celor anterioare rămâne stabilă până la final.
      el("history-title").textContent = "Serii anterioare";
      el("clear").disabled = true;
      attempt();
      panel.scrollIntoView({ block: "start" });
    }

    relayButtons.forEach(button => {
      button.onclick = () => {
        el("next").hidden = true;
        selectRelays(Number(button.dataset.relays));
      };
    });
    function editDistances() {
      el("next").hidden = true;
      table = false;
      settings();
    }
    input.oninput = lastInput.oninput = editDistances;
    el("table").onclick = () => {
      el("next").hidden = true;
      table = !table;
      input.value = lastInput.value = "";
      settings();
    };
    choices.forEach(button => {
      button.onclick = () => {
        input.value = button.dataset.metres;
        editDistances();
      };
    });
    el("cold").onclick = () => {
      if (closed || series || typeof radio !== "function") return;
      cold = !cold;
      el("next").hidden = true;
      el("cold").setAttribute("aria-pressed", String(cold));
      setRadio(!cold);
    };
    el("change").onclick = () => el("setup").scrollIntoView({ block: "start" });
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
      renderSignalStats({});
      el("results").replaceChildren();
      try {
        localStorage.removeItem(storageKey);
        readable = true;
      } catch {
        storageError("Nu am putut șterge istoricul de pe dispozitiv. Încearcă din nou.");
      }
      showHistory();
    };

    function visibility() {
      if (document.hidden) {
        stop("Serie oprită la ieșirea din prim-plan.");
        // The native host closes its GATT when leaving the foreground.
        if (!standby && typeof radio === "function") link(0, "dial");
      }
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
    catch {
      readable = false;
      storageError("Nu putem citi istoricul. Probele noi rămân pe ecran până la ieșire. Pentru a salva din nou, șterge istoricul.");
    }
    const previous = history[history.length - 1];
    if (previous?.size) {
      selectRelays(previous.relays);
      table = previous.table;
      input.value = String(previous.firstM ?? "").replace(".", ",");
      if (relays > 1) lastInput.value = String(previous.m ?? "").replace(".", ",");
    }
    showHistory();
    link(0, standby ? "idle" : "dial");
    document.addEventListener("visibilitychange", visibility);
    return { link, frame, signal, close };
  }

  return { mount };
})();
