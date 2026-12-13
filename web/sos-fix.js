"use strict";

// Only the individual Android participant can request a fix. No browser
// geolocation, fallback provider, persistence or timing dependency on a fix.
globalThis.SosFix = (() => {
  const bridge = globalThis.Voost;
  const has = key => typeof bridge?.[key] === "function";
  const automatic = !bridge?.ios && ["cancelFix", "beginSosFix", "cancelSosFix", "takeSosFix", "followSosFix",
    "takeLateFix", "isSosFixActive", "setActive"].every(has);
  const supported = automatic || (!bridge?.ios && ["prepareFix", "takeFix", "cancelFix"].every(has));
  // Earlier bridges support manual preparation only.
  const messages = {
    idle: ["Fără locație", "Poți trimite acum."],
    preparing: ["Caut locația…", "SOS poate pleca fără ea."],
    ready: ["Locație pregătită", "O verific la trimitere."],
    denied: ["Acces refuzat", "SOS fără locație."],
    unavailable: ["Fără locație", "Poziție indisponibilă."],
    expired: ["Locație expirată", "SOS fără locație."],
    cancelled: ["Fără locație", "Partajare oprită."]
  };
  const $ = id => document.getElementById(id);
  let slot = null, status = "idle", outcome = null;
  let attempt = null;
  const windowMs = 120000;
  let request = null, stopped = null, searchEnd = null;
  // An old WebView callback should not match the first press after reload.
  let token = automatic ? crypto.getRandomValues(new Uint32Array(1))[0] : 0;

  function paint() {
    const control = $("fixToggle");
    if (!control || slot === null) return;
    control.textContent = status === "preparing" ? "Oprește căutarea" :
      status === "ready" ? "Scoate locația" : "Include locația";
    const text = $("fixStatus");
    text.dataset.status = status;
    const [title, note] = messages[status];
    text.querySelector("strong").textContent = title;
    text.querySelector("span").textContent = note;
    text.dispatchEvent(new Event("fixchange"));
  }

  function cancelNative() {
    try { bridge.cancelFix(); } catch { /* Local consent is already off. */ }
  }

  function end(state) {
    if (attempt) clearTimeout(attempt.timer);
    attempt = null;
    status = state;
  }

  function cancel(state = "cancelled") {
    if (!attempt) return;
    end(state);
    cancelNative();
    paint();
  }

  function close() {
    slot = null;
    cancel();
    stop();
    outcome = stopped = searchEnd = null;
    status = "idle";
  }

  function update(from, state) {
    if (!attempt || slot !== from) return;
    if (document.hidden) return cancel();
    if (performance.now() >= attempt.deadline) return cancel("expired");
    if (state === "ready" || state === "preparing") status = state;
    else if (state === "denied" || state === "unavailable" || state === "expired") end(state);
    else if (state === "idle") end("cancelled");
    else return;
    paint();
  }

  function prepare() {
    outcome = null;
    const preparation = {deadline: performance.now() + windowMs};
    attempt = preparation;
    preparation.timer = setTimeout(() => {
      if (attempt === preparation) cancel("expired");
    }, windowMs);
    status = "preparing";
    paint();
    try { bridge.prepareFix(slot); } catch { cancel("unavailable"); }
  }

  function mount(i) {
    if (!supported || (i !== 0 && i !== 1)) return;
    if (slot !== i) close();
    slot = i;
    if (automatic) return;
    const control = $("fixToggle");
    if (!control) return;
    // A tap on Stop must never become consent if a notification changes
    // the action before the finger lifts. The same applies to a held key.
    let pressed;
    control.onpointerdown = () => { pressed = attempt; };
    control.onkeydown = event => {
      if (event.key !== " " && event.key !== "Enter") return;
      if (event.repeat) event.preventDefault();
      else pressed = attempt;
    };
    control.onclick = event => {
      const changed = pressed !== undefined && pressed !== attempt;
      pressed = undefined;
      if (changed || !control.isConnected || slot !== i || control.disabled || document.hidden || !event.isTrusted) return;
      Orbit.cancelGesture();
      if (attempt) cancel();
      else if (navigator.userActivation?.isActive) prepare();
    };
    paint();
  }

  function parse(raw) {
    if (typeof raw !== "string" || raw.length > 256) return null;
    let fix;
    try { fix = JSON.parse(raw); } catch { return null; }
    if (!fix || typeof fix !== "object" || Object.keys(fix).length !== 4) return null;
    const {lat, lon, accuracy, ageMs} = fix;
    // Mesh.packGeo reserves one extra decimetre in its 30-bit radius.
    if (![lat, lon, accuracy, ageMs].every(Number.isFinite) || Math.abs(lat) > 90 ||
        Math.abs(lon) > 180 || accuracy <= 0 || Math.ceil(accuracy * 10) + 1 > 0x3fffffff ||
        ageMs < 0) return null;
    return {lat, lon, accuracy, ageMs};
  }

  function initial(raw) {
    const fix = parse(raw);
    outcome = !fix ? "invalid" : fix.ageMs > 30000 ? "expired" : "included";
    return outcome === "included" ? fix : null;
  }

  function take(i) {
    if (slot === null || slot !== i) { close(); return null; }
    if (document.hidden) cancel();
    if (attempt && performance.now() >= attempt.deadline) cancel("expired");
    const active = !!attempt;
    outcome = status === "idle" ? "off" : status === "ready" ? "unavailable" : status;
    // Consume before calling Android. Even a synchronous notification, error
    // or failed save must not restore the request or carry it into another SOS.
    end("idle");
    slot = null;
    if (!active) return null;
    try {
      const raw = bridge.takeFix(i);
      return raw === "" ? null : initial(raw);
    } catch {
      outcome = "unavailable";
      cancelNative();
      return null;
    }
  }

  function description() {
    if (automatic) return "";
    if (status === "ready") return "Locație pregătită. O includ dacă rămâne valabilă.";
    if (status === "idle") return "SOS va pleca fără locație.";
    return messages[status].join(status === "preparing" ? " " : ". ");
  }

  // The trusted event itself grants permission for one gesture. Touch does
  // not grant navigator.userActivation until the finger has been lifted.
  function begin(event) {
    if (!automatic || slot === null || request || document.hidden ||
        !event.isTrusted || event.currentTarget.dataset.sosFix !== "1") return;
    token = token % 0x7fffffff + 1;
    stopped = searchEnd = null;
    request = {slot, token};
    try { bridge.beginSosFix(slot, token); }
    catch { stop("unavailable"); }
  }

  function abandon() {
    if (!request || request.phone) return;
    const {token} = request;
    request = null;
    try { bridge.cancelSosFix(token); }
    catch { cancelNative(); }
  }

  // The journal subscribes only when the initial SOS has been saved. A
  // cancellation can arrive earlier, while Mesh is sealing that same SOS.
  function onSearchEnd(listener) {
    if (!automatic || outcome !== "preparing") return;
    if (request?.phone) request.onSearchEnd = listener;
    else if (searchEnd) listener(searchEnd);
  }

  function stop(state = "cancelled") {
    const current = request;
    if (!current) return;
    request = null;
    clearTimeout(current.timer);
    current.phone?.stopLateGeo();
    stopped = state;
    cancelNative();
    current.notify?.();
    try {
      // A local failure (e.g. saving the point) is not an Android diagnosis.
      if (current.phone && current.phone.state?.lateGeoReady == null) {
        searchEnd ??= state === "expired" ? "expired" : "cancelled";
        current.onSearchEnd?.(searchEnd);
      }
    } catch { /* Diagnostics cannot interrupt the SOS or its cancellation. */ }
  }

  // Both deadlines start with the original SOS. Only a sealed point may
  // outlive the search, and only while this very request is still active.
  function arm(current, duration) {
    clearTimeout(current.timer);
    current.duration = duration;
    current.timer = setTimeout(() => {
      if (current === request) stop("expired");
    }, Math.ceil(current.started + duration - performance.now()));
  }

  function send(phone, reason, notify) {
    if (!automatic) return phone.sendGeo(reason, take(phone.slot));
    const current = request;
    const allowed = current?.slot === phone.slot && !document.hidden;
    outcome = allowed ? "preparing" : stopped ?? "unavailable";
    slot = null;
    if (!allowed) {
      stop();
      return phone.sendGeo(reason, null);
    }
    current.phone = phone;
    current.notify = notify;
    let raw;
    try { raw = bridge.takeSosFix(phone.slot, current.token); }
    catch { stop("unavailable"); }
    if (current !== request) {
      outcome = stopped;
      return phone.sendGeo(reason, null);
    }
    if (raw === "") {
      current.started = performance.now();
      arm(current, Mesh.lateGeoWindowMs);
      return phone.sendGeo(reason, null, {allowLateGeo: true});
    }
    const fix = initial(raw);
    stop(fix ? "included" : outcome);
    return phone.sendGeo(reason, fix);
  }

  function check(phone) {
    const current = request;
    if (!current || current.phone !== phone) return false;
    if (phone.state?.lateGeoConfirmed != null) stop("confirmed");
    else if (document.hidden) stop();
    else if (performance.now() - current.started >= current.duration ||
        (phone.state && phone.lateGeoUntil == null)) stop("expired");
    // Android can report false while the permission prompt is visible.
    // Only check its grant for a point being consumed or sent.
    else if (current.reading) {
      try {
        if (!bridge.isSosFixActive(phone.slot, current.token)) stop();
      } catch { stop("unavailable"); }
    }
    return current === request && current.following;
  }

  function sendPoint(phone, packet) {
    if (!check(phone) || !request.reading || phone.state.lateGeoReady == null) return;
    try {
      if (has("sendLateFix")) bridge.sendLateFix(phone.slot, request.token, packet);
      else bridge.send(phone.slot, phone.slot, packet);
    } catch { return stop("unavailable"); }
    if (request?.phone === phone) globalThis.TrialLog?.sending?.(phone.state, true);
  }

  function follow(phone) {
    const current = request;
    if (current?.phone !== phone) return;
    check(phone);
    if (request !== current) return;
    current.following = true;
    try { bridge.followSosFix(phone.slot, current.token); }
    catch { stop("unavailable"); }
    if (request === current && current.ready) read(current);
  }

  async function read(current) {
    if (current.reading || !check(current.phone)) return;
    current.reading = true;
    try {
      const fix = parse(bridge.takeLateFix(current.slot, current.token));
      if (!check(current.phone)) return;
      const {phone} = current;
      const added = fix && await phone.addLateGeo(fix);
      if (current !== request) return;
      if (!added) return stop("unavailable");
      const until = phone.lateGeoUntil;
      if (until == null) return stop("expired");
      // Older Mesh versions retain their shorter deadline.
      arm(current, Math.min(Mesh.windowMs, until - phone.state.sent));
      if (check(phone)) current.notify(true);
    } catch {
      if (current === request) stop("unavailable");
    }
  }

  function updateSos(from, id, state) {
    const current = request;
    if (!current || current.slot !== from || current.token !== id) return;
    const final = state === "expired" || state === "denied" || state === "unavailable";
    if (final) searchEnd = state;
    if (document.hidden || state === "idle") {
      stop();
      Orbit.cancelGesture();
    } else if (final) {
      stop(state);
    } else if (state === "ready" && current.phone) {
      current.ready = true;
      if (current.following) read(current);
    }
  }

  function receipt(phone) {
    const control = $("fixStop");
    if (!control) return;
    control.hidden = request?.phone !== phone;
    const prepared = phone.state.lateGeoReady != null;
    control.textContent = prepared ? "Oprește trimiterea poziției" : "Oprește localizarea";
    const info = $("lateStatus");
    info.hidden = !prepared;
    info.textContent = !prepared ? "" : phone.state.lateGeoConfirmed != null
      ? "Dispeceratul a confirmat primirea poziției."
      : control.hidden ? "Trimiterea poziției s-a oprit. Primirea ei rămâne neconfirmată."
      : "Poziție pregătită. Încercăm să trimitem doar acest punct până la " +
        (request.duration === 120000 ? "2 minute" : request.duration / 1000 + " s") + " de la SOS.";
    control.onclick = () => {
      if (control.isConnected && request?.phone === phone) stop();
    };
  }

  if (automatic) globalThis.meshSosFix = updateSos;
  if (supported) {
    globalThis.meshFix = update;
    // The Android permission prompt can blur the page while it is still visible.
    const leave = () => { cancel(); stop(); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); }, true);
    window.addEventListener("pagehide", leave, true);
  }
  return {supported, automatic, mount, close, take, description, lastOutcome: () => outcome, onSearchEnd,
    begin, abandon, send, follow, stop, check, sendPoint, receipt};
})();
