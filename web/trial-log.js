"use strict";

// Jurnal opțional pentru un singur participant. Starea SOS rămâne la gazdă.
globalThis.TrialLog = (() => {
  const key = "voost.trial-log.1";
  const limit = 20;
  const eventLimit = 16;
  const labels = {
    down: "Legătură Bluetooth întreruptă",
    up: "Legătură Bluetooth restabilită",
    pause: "Pauză · înapoi la SOS",
    retry: "Reluarea aceleiași alerte",
    stop: "Oprire · fără confirmare",
    stopReceived: "Oprire · fără preluare confirmată",
    timeout: "Termen expirat · fără confirmare",
    timeoutReceived: "Termen expirat · fără preluare confirmată"
  };
  const fixLabels = {
    included: "telefonul a inclus poziția",
    off: "partajarea poziției era oprită",
    cancelled: "partajare oprită",
    preparing: "telefonul căuta încă poziția",
    denied: "permisiune de localizare refuzată",
    expired: "poziția sau acordul a expirat",
    unavailable: "poziție indisponibilă",
    invalid: "date de poziție nevalide",
    unknown: "poziție lipsă · motiv necunoscut"
  };
  const searchLabels = {
    denied: "permisiune refuzată",
    unavailable: "poziție indisponibilă",
    expired: "timpul de căutare a expirat",
    cancelled: "căutare oprită"
  };
  const validFixOutcome = value => typeof value === "string" && Object.prototype.hasOwnProperty.call(fixLabels, value);
  const validSearchEnd = value => typeof value === "string" && Object.prototype.hasOwnProperty.call(searchLabels, value);
  let rows;
  let sendingTrial = null;
  let warning = "";
  let panel, heading, body;

  const time = value => Number.isSafeInteger(value) && value >= 0 && Number.isFinite(new Date(value).getTime());

  function validTimes({ sent, received, taken, until }) {
    return time(sent) && (received === null || (time(received) && received >= sent)) &&
      (taken === null || (time(taken) && received !== null && taken >= received && until === null)) &&
      (until === null || (time(until) && until > sent));
  }

  // Termenul limitează pregătirea punctului. Răspunsul poate reveni mai târziu.
  function validReady(at, sent) {
    return time(at) && at >= sent && at - sent < 30000;
  }

  function validConfirmation(at, ready, received) {
    return time(at) && received !== null && at >= received && at >= ready;
  }

  function validRow(row) {
    const hasOutcome = row && Object.prototype.hasOwnProperty.call(row, "fixOutcome");
    const hasLate = row && Object.prototype.hasOwnProperty.call(row, "lateGeoReady");
    const hasEnd = row && Object.prototype.hasOwnProperty.call(row, "searchEnd");
    return row && Object.keys(row).length === (hasOutcome ? 11 : 10) + (hasLate ? 2 : 0) + (hasEnd ? 1 : 0) &&
      (!hasOutcome || validFixOutcome(row.fixOutcome)) && validTimes(row) &&
      (!hasEnd || (!hasLate && row.fixOutcome === "preparing" && Array.isArray(row.searchEnd) &&
        row.searchEnd.length === 2 && validSearchEnd(row.searchEnd[0]) &&
        time(row.searchEnd[1]) && row.searchEnd[1] >= row.sent)) &&
      (!hasLate || (hasOutcome && row.fixOutcome !== "included" && validReady(row.lateGeoReady, row.sent) &&
        (row.lateGeoConfirmed === null || validConfirmation(row.lateGeoConfirmed, row.lateGeoReady, row.received)))) &&
      Number.isSafeInteger(row.n) && row.n > 0 && row.n < Number.MAX_SAFE_INTEGER &&
      Number.isSafeInteger(row.stopCount) && row.stopCount >= 0 &&
      typeof row.trimmed === "boolean" && typeof row.lateReceipt === "boolean" &&
      typeof row.lateTake === "boolean" && (!row.lateTake || row.taken !== null) &&
      (!row.lateReceipt || row.received !== null) && Array.isArray(row.events) && row.events.length <= eventLimit &&
      row.events.every(pair => Array.isArray(pair) && pair.length === 2 &&
        typeof pair[0] === "string" && Object.prototype.hasOwnProperty.call(labels, pair[0]) &&
        time(pair[1]) && pair[1] >= row.sent && (row.taken === null || pair[1] <= row.taken));
  }

  function load() {
    if (rows) return;
    rows = [];
    let raw;
    try {
      raw = sessionStorage.getItem(key);
    } catch {
      warning = "Jurnal disponibil doar în memorie.";
      return;
    }
    if (raw === null) return;
    try {
      const saved = raw.length <= 32768 && JSON.parse(raw);
      if (Array.isArray(saved) && saved.length <= limit &&
          saved.every((row, i) => validRow(row) && (!i || row.n === saved[i - 1].n + 1))) {
        rows = saved;
        return;
      }
    } catch { /* Jurnal deteriorat. */ }
    warning = "Am ignorat jurnalul salvat. Datele nu sunt valide.";
    clearStorage();
  }

  function clearStorage() {
    try { sessionStorage.removeItem(key); }
    catch { warning = "Nu am putut șterge copia salvată a jurnalului."; }
  }

  function save() {
    try {
      // Nu ocupăm spațiul localStorage de care depinde trimiterea SOS.
      sessionStorage.setItem(key, JSON.stringify(rows));
    } catch {
      clearStorage();
      warning = "Jurnal disponibil doar în memorie. La reîncărcare se pot pierde probe.";
    }
    render();
  }

  function add(row, kind, at) {
    if (row.events.length === eventLimit) {
      row.events.shift();
      row.trimmed = true;
    }
    row.events.push([kind, at]);
  }

  function fixOutcome(state, event) {
    // Telefonul știe dacă pachetul a inclus punctul, inclusiv după reîncărcare.
    if (state.geo || state.hadFix === true) return "included";
    if (event === "send") {
      try {
        const outcome = globalThis.SosFix?.lastOutcome?.();
        if (validFixOutcome(outcome) && outcome !== "included") return outcome;
      } catch { /* Păstrăm proba chiar dacă motivul lipsește. */ }
    }
    return "unknown";
  }

  function position(state, event, old) {
    const result = {};
    if (old?.fixOutcome) result.fixOutcome = old.fixOutcome;
    else if (!old && state.place === null) result.fixOutcome = fixOutcome(state, event);
    if (old?.searchEnd) result.searchEnd = old.searchEnd;
    if (old?.lateGeoReady != null) {
      result.lateGeoReady = old.lateGeoReady;
      result.lateGeoConfirmed = old.lateGeoConfirmed;
    }
    if (event !== "sync" || state.place !== null || state.geo || state.hadFix === true ||
        result.fixOutcome === "included" || !validReady(state.lateGeoReady, state.sent) ||
        (old?.lateGeoReady != null && old.lateGeoReady !== state.lateGeoReady)) return result;

    // O fișă veche poate primi dovada fără să mai știm motivul inițial.
    result.fixOutcome ??= "unknown";
    delete result.searchEnd;
    result.lateGeoReady = state.lateGeoReady;
    result.lateGeoConfirmed ??= validConfirmation(state.lateGeoConfirmed, state.lateGeoReady, state.received)
      ? state.lateGeoConfirmed : null;
    return result;
  }

  // Căutarea se poate încheia și după preluare, fără o nouă salvare a alertei.
  function watchSearch({ n, sent }) {
    globalThis.SosFix?.onSearchEnd?.(reason => {
      const last = rows[rows.length - 1];
      const at = Date.now();
      if (last?.n !== n || last.sent !== sent || last.fixOutcome !== "preparing" ||
          last.searchEnd || last.lateGeoReady != null || !validSearchEnd(reason) || !time(at) || at < sent) return;
      last.searchEnd = [reason, at];
      save();
    });
  }

  function observe(state, event = "sync") {
    try {
      load();
      if (!state) return;
      const last = rows[rows.length - 1];
      const now = Date.now();
      if (event === "down" || event === "up") {
        // Evenimentele de legătură nu pot crea probe sau confirmări.
        if (!last || last.sent !== state.sent || last.until === null ||
            !time(now) || now < last.sent || now >= last.until) return;
        const previous = last.events[last.events.length - 1];
        const disconnected = previous?.[0] === "down";
        if (event === "up" ? !disconnected : disconnected) return;
        add(last, event, now);
        save();
        return;
      }
      if (event !== "sync" && event !== "send") return;
      const { sent, received, taken, until, stops } = state;
      if (!validTimes({ sent, received, taken, until }) || !Array.isArray(stops)) return;
      if (event === "send" && (received !== null || until === null || stops.length)) return;
      if (event === "sync" && last && sent < last.sent) return;
      const old = event === "sync" && last?.sent === sent ? last : null;
      const fix = position(state, event, old);
      if (old) {
        if (old.taken !== null && (old.taken !== taken || old.stopCount !== stops.length)) return;
        if (old.stopCount > stops.length) return;
        if (old.received !== null && old.received !== received) return;
        if (old.until === until && old.received === received &&
            old.taken === taken && old.stopCount === stops.length &&
            old.lateGeoReady === fix.lateGeoReady && old.lateGeoConfirmed === fix.lateGeoConfirmed) return;
      }

      const stopped = stops.length > (old?.stopCount ?? 0);
      // Dacă răspunsul ajunge înaintea verificării periodice, oprirea și
      // confirmarea târzie pot apărea în aceeași salvare a telefonului.
      const late = !!old && (stopped || old.until === null);
      const row = {
        n: old ? old.n : (last?.n ?? 0) + 1,
        sent, received, taken, until, stopCount: stops.length,
        events: old ? old.events.slice() : [],
        trimmed: !!old?.trimmed || stops.length > eventLimit,
        lateReceipt: !!old?.lateReceipt || (late && old.received === null && received !== null),
        lateTake: !!old?.lateTake || (late && old.taken === null && taken !== null),
        ...fix
      };
      for (let i = Math.max(old?.stopCount ?? 0, stops.length - eventLimit); i < stops.length; i++) {
        const stop = stops[i];
        if (!time(stop.at) || stop.at < sent || typeof stop.received !== "boolean") return;
        const kind = old?.until === stop.at ? "timeout" : "stop";
        add(row, kind + (stop.received ? "Received" : ""), stop.at);
      }
      if (old && time(now) && now >= sent) {
        if (old.until === null && until !== null) add(row, "retry", now);
        if (old.until !== null && until === null && !stopped && taken === null && received !== null) {
          add(row, "pause", now);
        }
      }
      if (old) rows.pop();
      rows.push(row);
      if (rows.length > limit) rows.shift();
      save();
      if (event === "send" && row.fixOutcome === "preparing") watchSearch(row);
    } catch { /* O eroare de diagnostic nu trebuie să oprească SOS. */ }
  }

  // Only the live page knows it has handed a point to the bridge. Do not
  // persist this indication or infer a delivery from it.
  function sending(state, active) {
    try {
      const last = rows?.at(-1);
      if (!last || last.sent !== state.sent || last.lateGeoReady == null) return;
      const next = active ? last.n : null;
      if (next === sendingTrial) return;
      sendingTrial = next;
      render();
    } catch { /* Jurnalul nu poate întrerupe alerta. */ }
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  const pad = n => String(n).padStart(2, "0");
  function clock(at) {
    const date = new Date(at);
    return [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(":") +
      "," + String(date.getMilliseconds()).padStart(3, "0");
  }
  const seconds = ms => String(ms / 1000).replace(".", ",") + " s";

  function display(row) {
    const { sent, received, taken, until, events } = row;
    const card = element("article", "", "case");
    const date = new Date(sent);
    card.append(element("h3", "Proba " + row.n + " · " + pad(date.getDate()) + "." + pad(date.getMonth() + 1)),
      element("p", "Trimitere · " + clock(sent), "stamp"));
    if (row.fixOutcome) card.append(element("p", "La trimiterea inițială · " + fixLabels[row.fixOutcome], "fine"));
    function line(label, at, tag = "p") {
      card.append(element(tag, label + " · " + clock(at) + " (+" + seconds(at - sent) + ")", "stamp"));
    }
    if (row.trimmed) card.append(element("small", "Doar ultimele " + eventLimit + " schimbări."));
    // La egalitate, oprirea fără răspuns precedă prima confirmare. Telefonul
    // păstrează explicit ce știa la oprire, chiar la limita de 120 s.
    const timeline = events.slice();
    if (received !== null) {
      const index = events.findIndex(([kind, at]) => at > received ||
        (at === received && kind !== "stop" && kind !== "timeout"));
      timeline.splice(index < 0 ? timeline.length : index, 0, ["receipt", received]);
    }
    if (taken !== null) timeline.push(["take", taken]);
    if (row.searchEnd) timeline.push(["searchEnd", row.searchEnd[1]]);
    if (row.lateGeoReady != null) {
      timeline.push(["ready", row.lateGeoReady]);
      if (row.lateGeoConfirmed !== null) timeline.push(["confirmed", row.lateGeoConfirmed]);
    }
    if (row.searchEnd || row.lateGeoReady != null) timeline.sort((a, b) => a[1] - b[1]);
    for (const [kind, at] of timeline) {
      if (kind === "receipt") line(row.lateReceipt ? "Primire confirmată târziu" : "Primire confirmată", at, "strong");
      else if (kind === "take") line(row.lateTake ? "Preluare confirmată târziu" : "Preluare confirmată", at, "strong");
      else if (kind === "searchEnd") line("Localizare după SOS · " + searchLabels[row.searchEnd[0]], at);
      else if (kind === "ready") line("Poziție după SOS · pregătită pe telefon", at);
      else if (kind === "confirmed") line("Poziție după SOS · confirmată de dispecerat", at, "strong");
      else line(labels[kind], at);
    }
    if (row.lateGeoConfirmed === null) {
      const progress = row.n === sendingTrial ? "trimitere în curs · " : "";
      card.append(element("p", "Poziție după SOS · " + progress + "fără confirmare de la dispecerat", "fine"));
    }
    if (taken === null) {
      const pending = received === null ? "Fără confirmare" : "Fără preluare confirmată";
      const active = until !== null;
      const paused = events[events.length - 1]?.[0] === "pause" || (!events.length && received !== null);
      const state = active ? "În așteptare" : paused ? "În pauză" : "Încercare oprită";
      card.append(element("strong", state + " · " + pending, "stamp"));
      if (active) card.append(element("p", "La consultare · " + seconds(Math.max(0, Date.now() - sent)), "fine"));
    }
    return card;
  }

  function render() {
    if (!panel) return;
    const unit = rows.length === 1 ? " probă" : rows.length === 20 ? " de probe" : " probe";
    heading.textContent = "Jurnal SOS · " + rows.length + unit;
    body.replaceChildren();
    if (!panel.open) return;
    if (warning) body.append(element("p", warning, "wait"));
    body.append(element("p", "Exercițiu · ultimele 20 de probe din sesiune. Orele sunt ale telefonului. " +
      "Duratele pornesc de la prima trimitere.", "fine"));
    if (!rows.length) body.append(element("p", "Nicio probă înregistrată."));
    for (let i = rows.length - 1; i >= 0; i--) body.append(display(rows[i]));
  }

  function mount(root) {
    try {
      if (!root || panel?.parentNode === root) return;
      load();
      panel = element("details");
      heading = element("summary");
      body = element("div", "", "stack");
      panel.append(heading, body);
      panel.addEventListener("toggle", render);
      root.replaceChildren(panel);
      render();
    } catch { /* Jurnalul se poate folosi și fără panou. */ }
  }

  function reset() {
    rows = [];
    sendingTrial = null;
    warning = "";
    clearStorage();
    try {
      if (panel) panel.open = false;
      render();
    } catch { /* Resetarea gazdei continuă și dacă panoul lipsește. */ }
  }

  return { mount, observe, sending, reset };
})();
