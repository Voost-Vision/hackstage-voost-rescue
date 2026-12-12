"use strict";

(() => {
  const $ = id => document.getElementById(id);
  let entries = [], selected = "", previous = "", pending = "", pendingUntil = 0;
  let connected = false;
  function normalize([key, name, stamp, site, detail, reason, action, note, latest, geo]) {
    if (geo !== undefined) {
      const fix = Streets.valid(geo) ? geo : null;
      return {key, name, stamp, reason, action, note, latest, geographic: true, geo: fix,
        site: fix ? "Poziție la SOS" : "Fără locație",
        detail: fix ? Streets.description(fix) : "Telefonul nu a trimis o poziție. Poți prelua cazul."};
    }
    // Older exercise cases contain a fictional landmark only. It never
    // becomes a coordinate or a marker on the operator's street map.
    return {key, name, stamp, reason, action, note, latest, geographic: false, geo: null,
      site: "Fără locație", detail: "Exercițiu anterior · fără coordonate geografice."};
  }

  function item(c) {
    const button = document.createElement("button");
    button.className = "item";
    button.setAttribute("aria-pressed", String(c.name === selected));
    const top = document.createElement("span");
    top.className = "itemTop";
    const time = document.createElement("time");
    time.textContent = c.stamp.replace(/^Primit la /, "");
    top.append(c.name, time);
    const place = document.createElement("strong");
    place.textContent = c.geo ? "Locul SOS · ±" + Math.ceil(c.geo.accuracy) + " m" : c.site;
    const reason = document.createElement("small");
    reason.textContent = c.reason;
    button.append(top, place, reason);
    button.onclick = () => {
      if (pending) return;
      selected = c.name;
      $("notice").hidden = true;
      showCase();
      if (matchMedia("(max-width: 840px)").matches) window.scrollTo(0, 0);
    };
    return button;
  }

  function showCase() {
    const c = entries.find(e => e.name === selected);
    document.querySelectorAll(".item").forEach(button => {
      button.setAttribute("aria-pressed", String(button.firstChild.firstChild.textContent === selected));
    });
    Streets.show(c, entries);
    $("caseName").textContent = c ? c.name : "Recepție";
    $("stamp").textContent = c?.stamp || "";
    $("landmark").textContent = c?.geo ? Streets.coordinates(c.geo) : c?.site || "Aștept o alertă";
    $("landmark").classList.toggle("coordinates", !!c?.geo);
    $("location").textContent = c ? c.detail.replace(/^Poziție fictivă · /, "") : "Locul trimiterii apare aici dacă telefonul transmite o poziție.";
    $("reason").textContent = c?.reason || "";
    $("taken").hidden = !c || !!c.action;
    $("taken").textContent = c?.note || "";
    // Bind one element to a single opaque identity. A press begun on a
    // different case cannot migrate to a new case arriving in the meantime.
    const action = $("take").cloneNode(false);
    $("take").replaceWith(action);
    action.hidden = !c?.action;
    action.disabled = !!pending || !connected;
    action.textContent = pending ? "Se confirmă…" : c?.action || "";
    action.onclick = async () => {
      if (!c?.action || pending || !connected || !action.isConnected || c.name !== selected) return;
      action.disabled = true;
      action.textContent = "Se confirmă…";
      $("notice").hidden = true;
      pending = c.name;
      pendingUntil = performance.now() + 2100;
      try { await exchange({take: c.key}); }
      catch { if (pending === c.name) uncertain(); }
    };
  }

  function uncertain() {
    pending = "";
    previous = "";
    $("notice").textContent = "Preluare neconfirmată. Verifică starea înainte de a reîncerca.";
    $("notice").hidden = false;
  }

  function display(view) {
    if (!view) throw Error();
    connected = true;
    $("radio").textContent = view.radio;
    $("radio").className = view.ready ? "ok" : "";
    const key = JSON.stringify(view.cards);
    if (pending && performance.now() >= pendingUntil) uncertain();
    if (previous === key) return;
    previous = key;
    const old = entries;
    entries = view.cards.map(normalize);
    const arrived = entries.find(c => c.latest && !old.some(e => e.name === c.name));
    if (pending && entries.some(c => c.name === pending && !c.action)) {
      pending = "";
      $("notice").hidden = true;
    }
    if (!pending && (arrived?.action || !entries.some(c => c.name === selected))) {
      // Completed exercise cards stay in history. Do not start a new shift
      // showing the fictional scene as the current operating area.
      selected = (arrived?.action ? arrived : entries.find(c => c.action) ?? entries.find(c => c.geographic))?.name || "";
      $("notice").hidden = true;
    }
    const open = entries.filter(c => c.action);
    const past = entries.filter(c => !c.action);
    const focused = document.activeElement?.classList.contains("item")
      ? document.activeElement.firstChild.firstChild.textContent : null;
    $("openCount").textContent = String(open.length);
    $("total").textContent = view.total;
    $("queue").replaceChildren(...open.map(item));
    $("past").replaceChildren(...past.map(item));
    $("history").hidden = !past.length;
    $("historyLabel").textContent = "Preluate · " + past.length;
    if (past.some(c => c.name === selected)) $("history").open = true;
    showCase();
    if (focused) [...document.querySelectorAll(".item")].find(b => b.firstChild.firstChild.textContent === focused)?.focus({preventScroll:true});
    if (arrived?.action) {
      document.querySelector("aside").scrollTop = 0;
      window.scrollTo(0, 0);
    }
  }

  async function exchange(data) {
    const response = await fetch("/screen", {
      method: "POST", headers: {"Content-Type": "application/json", "X-Voost-View": "harta", "X-Voost-Format": "geo-1"},
      body: JSON.stringify(data), signal: AbortSignal.timeout(1400)
    });
    if (!response.ok) throw Error();
    return response.json();
  }

  async function refresh() {
    try { display(await exchange({})); }
    catch {
      connected = false;
      previous = "";
      $("radio").className = "";
      $("radio").textContent = "Stație indisponibilă · ultima stare";
      $("take").disabled = true;
      if (pending && performance.now() >= pendingUntil) uncertain();
    }
    setTimeout(refresh, 150);
  }
  refresh();
})();
