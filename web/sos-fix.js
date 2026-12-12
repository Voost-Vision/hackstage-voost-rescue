"use strict";

// Only the individual Android participant can opt in to a fix. No browser
// geolocation, fallback provider, persistence or timing dependency on a fix.
globalThis.SosFix = (() => {
  const bridge = globalThis.Voost;
  const supported = ["prepareFix", "takeFix", "cancelFix"].every(k => typeof bridge?.[k] === "function");
  let slot = null, wanted = false, status = "idle";
  const messages = {
    idle: "SOS va pleca fără locație.",
    preparing: "Caut poziția. Poți trimite SOS și fără ea.",
    ready: "Poziție pregătită pentru acest SOS.",
    denied: "Permisiune refuzată. SOS pleacă fără locație.",
    unavailable: "Poziție indisponibilă. SOS pleacă fără locație.",
    expired: "Poziția a expirat. Poți încerca din nou."
  };
  const button = () => document.getElementById("fixToggle");
  function paint() {
    const control = button();
    if (!control || slot === null) return;
    control.setAttribute("aria-pressed", String(wanted));
    control.textContent = wanted ? "Renunță la locație" : "Include locația";
    const text = document.getElementById("fixStatus");
    text.textContent = messages[status];
    text.dataset.status = status;
  }

  function cancel() {
    const active = wanted;
    wanted = false;
    status = "idle";
    if (active) {
      try { bridge.cancelFix(); } catch { /* Local consent is already off. */ }
    }
  }

  function close() {
    cancel();
    slot = null;
  }

  function update(from, state) {
    if (!wanted || slot !== from || !Object.prototype.hasOwnProperty.call(messages, state)) return;
    status = state;
    wanted = state === "ready" || state === "preparing";
    paint();
  }

  function mount(i) {
    if (!supported || !button()) return;
    if (slot !== i) close();
    slot = i;
    button().onclick = () => {
      if (wanted) cancel();
      else {
        wanted = true;
        status = "preparing";
        try { bridge.prepareFix(slot); } catch { update(slot, "unavailable"); }
      }
      paint();
    };
    paint();
  }

  function take(i) {
    if (slot !== i || !wanted) { close(); return null; }
    // A native read consumes the preparation, even if the fix is unavailable.
    wanted = false;
    slot = null;
    status = "idle";
    try {
      const raw = bridge.takeFix(i);
      if (typeof raw !== "string" || !raw || raw.length > 256) return null;
      const fix = JSON.parse(raw);
      if (!fix || typeof fix !== "object") return null;
      const {lat, lon, accuracy, ageMs} = fix;
      if (![lat, lon, accuracy, ageMs].every(Number.isFinite) || Math.abs(lat) > 90 ||
          Math.abs(lon) > 180 || accuracy <= 0 || ageMs < 0 || ageMs > 30000) return null;
      return {lat, lon, accuracy, ageMs};
    } catch {
      try { bridge.cancelFix(); } catch { /* SOS remains available. */ }
      return null;
    }
  }

  if (supported) globalThis.meshFix = update;
  return {supported, mount, close, take, description: () => wanted
    ? "Adaug poziția doar dacă este disponibilă la trimitere." : messages.idle};
})();
