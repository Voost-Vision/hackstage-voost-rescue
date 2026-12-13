"use strict";

// Only the individual Android participant can opt in to a fix. No browser
// geolocation, fallback provider, persistence or timing dependency on a fix.
globalThis.SosFix = (() => {
  const bridge = globalThis.Voost;
  const supported = ["prepareFix", "takeFix", "cancelFix"].every(k => typeof bridge?.[k] === "function");
  const messages = {
    idle: ["Fără locație", "Poți trimite acum."],
    preparing: ["Caut locația…", "SOS poate pleca fără ea."],
    ready: ["Locație pregătită", "O verific la trimitere."],
    denied: ["Acces refuzat", "SOS fără locație."],
    unavailable: ["Fără locație", "Poziție indisponibilă."],
    expired: ["Locație expirată", "SOS fără locație."],
    cancelled: ["Fără locație", "Partajare oprită."]
  };
  const button = () => document.getElementById("fixToggle");
  let slot = null, status = "idle", outcome = null;
  let attempt = null;
  const windowMs = 120000;

  function paint() {
    const control = button();
    if (!control || slot === null) return;
    control.textContent = status === "preparing" ? "Oprește căutarea" :
      status === "ready" ? "Scoate locația" : "Include locația";
    const text = document.getElementById("fixStatus");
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
    outcome = null;
    cancel();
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
    const request = {deadline: performance.now() + windowMs};
    attempt = request;
    request.timer = setTimeout(() => {
      if (attempt === request) cancel("expired");
    }, windowMs);
    status = "preparing";
    paint();
    try { bridge.prepareFix(slot); } catch { cancel("unavailable"); }
  }

  function mount(i) {
    const control = button();
    if (!supported || !control || (i !== 0 && i !== 1)) return;
    if (slot !== i) close();
    slot = i;
    // A tap that began on Stop must never become consent if a native
    // notification changes the action before the finger lifts.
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
      if (changed || control !== button() || slot !== i || control.disabled || document.hidden) return;
      if (attempt) cancel();
      else if (event.isTrusted && navigator.userActivation?.isActive) prepare();
    };
    paint();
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
    let raw;
    try { raw = bridge.takeFix(i); }
    catch {
      outcome = "unavailable";
      cancelNative();
      return null;
    }
    if (raw === "") return null;
    outcome = "invalid";
    if (typeof raw !== "string" || raw.length > 256) return null;
    let fix;
    try { fix = JSON.parse(raw); } catch { return null; }
    if (!fix || typeof fix !== "object" || Object.keys(fix).length !== 4) return null;
    const {lat, lon, accuracy, ageMs} = fix;
    // Mesh.packGeo reserves one extra decimetre in its 30-bit radius.
    if (![lat, lon, accuracy, ageMs].every(Number.isFinite) || Math.abs(lat) > 90 ||
        Math.abs(lon) > 180 || accuracy <= 0 || Math.ceil(accuracy * 10) + 1 > 0x3fffffff ||
        ageMs < 0) return null;
    if (ageMs > 30000) { outcome = "expired"; return null; }
    outcome = "included";
    return {lat, lon, accuracy, ageMs};
  }

  function description() {
    if (status === "ready") return "Locație pregătită. O includ dacă rămâne valabilă.";
    if (status === "idle") return "SOS va pleca fără locație.";
    return messages[status].join(status === "preparing" ? " " : ". ");
  }

  if (supported) {
    globalThis.meshFix = update;
    // The Android permission prompt can blur the page while it is still visible.
    document.addEventListener("visibilitychange", () => { if (document.hidden) cancel(); });
    window.addEventListener("pagehide", () => cancel());
  }
  return {supported, mount, close, take, description, lastOutcome: () => outcome};
})();
