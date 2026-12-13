"use strict";

(() => {
  const $ = id => document.getElementById(id);
  let entries = [], selected = "", previous = "", pending = "", pendingUntil = 0;
  let connected = false;
  const age = ms => ms < 1000 ? "sub 1 s" : Math.ceil(ms / 1000) + " s";
  const coordinates = f => f.lat.toFixed(6) + ", " + f.lon.toFixed(6);
  function normalize([key, name, stamp, , , reason, action, note, latest, geo, lateGeo]) {
    // /screen validează punctele. Textele din rundele vechi, inclusiv
    // reperele fictive, nu devin coordonate sau marcaje pe hartă.
    const entry = {key, name, stamp, reason, action, note, latest, geographic: geo !== undefined,
      geo, lateGeo, site: "", detail: ""};
    const fix = geo ?? lateGeo;
    if (fix) {
      const precision = "±" + Math.ceil(fix.accuracy).toLocaleString("ro-RO") + " m";
      const when = lateGeo ? "Poziție după SOS · " + (lateGeo.delayMs < 1000 ? "sub 1 s" :
        "+" + (lateGeo.delayMs / 1000).toLocaleString("ro-RO") + " s") : "";
      entry.site = (when || "Locul SOS") + " · " + precision;
      entry.detail = (when || "La SOS") + " · precizie estimată " + precision +
        (lateGeo ? " · vechime la completare " : " · vechime la trimitere ") + age(fix.ageMs);
    }
    return entry;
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
    place.textContent = c.site;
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
    $("caseName").textContent = c ? c.name : "Recepție";
    $("stamp").textContent = c?.stamp || "";
    const fix = c?.geo ?? c?.lateGeo;
    $("landmark").textContent = fix ? coordinates(fix) : c ? "" : "Aștept o alertă";
    $("landmark").classList.toggle("coordinates", !!fix);
    $("mapPrivacy").hidden = !fix;
    $("location").textContent = c?.detail || "";
    $("reason").textContent = c?.reason || "";
    $("taken").hidden = !c || !!c.action;
    $("taken").textContent = c?.note || "";
    // Bind one element to a single opaque identity. A press begun on a
    // different case cannot migrate to a new case arriving in the meantime.
    let action = $("take");
    if (action.voostId !== c?.key) {
      action = action.cloneNode(false);
      action.voostId = c?.key;
      $("take").replaceWith(action);
    }
    action.hidden = !c?.action;
    action.disabled = !!pending || !connected;
    action.textContent = pending ? "Se confirmă…" : c?.action || "";
    action.onclick = async () => {
      if (!c?.action || pending || !connected || !action.isConnected || c.name !== selected) return;
      action.disabled = true;
      action.textContent = "Se confirmă…";
      $("notice").hidden = true;
      pending = c.key;
      pendingUntil = performance.now() + 2100;
      try { await exchange({take: c.key}); }
      catch { if (pending === c.key) uncertain(); }
    };
    try { Streets.show(c, entries); }
    catch {
      // Ne asigurăm că nu rămâne punctul cazului anterior pe ecran.
      for (const id of ["streets", "geoMarker", "mapCredit", "geoTools"]) $(id).hidden = true;
      $("mapHeading").textContent = "Hartă indisponibilă";
      $("mapInfo").textContent = c?.name || "Recepție";
      $("fallbackTitle").textContent = "Harta nu a putut fi afișată";
      $("fallbackNote").textContent = fix ? "Coordonatele sunt afișate mai jos." :
        "Poți primi alerte în continuare.";
      $("geoFallback").hidden = false;
    }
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
    if (entries.some(c => c.name === selected && !c.action)) {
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
    if ($("total").textContent !== view.total) $("total").textContent = view.total;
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

  async function refresh() {
    try { display(await exchange({})); }
    catch {
      connected = false;
      previous = "";
      $("radio").className = "offline";
      $("radio").textContent = "Stație indisponibilă · ultima stare";
      $("take").disabled = true;
      if (pending && performance.now() >= pendingUntil) uncertain();
    }
    setTimeout(refresh, 150);
  }
  refresh();
})();
