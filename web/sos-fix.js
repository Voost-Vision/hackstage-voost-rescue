"use strict";

// Only the individual Android participant can opt in to a fix. No browser
// geolocation, fallback provider, persistence or timing dependency on a fix.
globalThis.SosFix = (() => {
  const bridge = globalThis.Voost;
  const has = key => typeof bridge?.[key] === "function";
  const supported = !bridge?.ios && ["prepareFix", "takeFix", "cancelFix"].every(has);
  const automatic = supported && ["beginSosFix", "cancelSosFix", "takeSosFix", "followSosFix",
    "takeLateFix", "isSosFixActive", "setActive"].every(has);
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
  let attempt = null; // Optional manual preparation, independent of an abandoned press.
  const windowMs = 120000;
  let withLocation = true;
  let request = null, stopped = null;
  // An old WebView callback should not match the first press after reload.
  let token = automatic ? crypto.getRandomValues(new Uint32Array(1))[0] : 0;

  function paint() {
    const control = $("fixToggle");
    if (!control || slot === null) return;
    control.textContent = status === "preparing" ? "Oprește căutarea" :
      status === "ready" ? "Scoate locația" : automatic ? "Pregătește locația" : "Include locația";
    const text = $("fixStatus");
    text.dataset.status = status;
    const [title, note] = messages[status];
    if (automatic) {
      const mode = withLocation ? "cu locație" : "fără locație";
      $("fixMode").textContent = mode;
      $("sos").setAttribute("aria-label", "SOS " + mode + ". Ține apăsat 2 secunde sau apasă Enter pentru confirmare.");
      $("orbitSubmit").textContent = "Trimite SOS " + mode;
      for (const action of [$("sos"), $("orbitSubmit")]) {
        if (withLocation) action.dataset.sosFix = "1";
        else delete action.dataset.sosFix;
      }
      $("fixChoice").textContent = withLocation ? "Treci la SOS fără locație" : "Treci la SOS cu locație";
      control.disabled = !withLocation;
      text.querySelector("strong").textContent = !withLocation ? (status === "denied" ? "Acces refuzat" : "Localizare oprită") :
        status === "idle" || status === "cancelled" ? "SOS pleacă imediat" :
          status === "unavailable" ? "Poziție indisponibilă" : title;
      $("fixPrivacy").textContent = withLocation
        ? "Cel mult un punct real în 30 s. Căutarea se oprește în fundal. Punctul rămâne la dispecerat până la resetare."
        : "Trimiți doar alerta și motivul ales. Telefonul nu va căuta locația.";
    } else {
      text.querySelector("strong").textContent = title;
      text.querySelector("span").textContent = note;
    }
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
    // The automatic gesture has its own token. Expiring the optional
    // preparation must not revoke it while the finger is still down.
    if (state !== "expired" || !request) cancelNative();
    paint();
  }

  function close() {
    slot = null;
    cancel();
    stop();
    outcome = stopped = null;
    withLocation = true;
    status = "idle";
  }

  function update(from, state) {
    if (!attempt || slot !== from) return;
    if (document.hidden) return cancel();
    if (performance.now() >= attempt.deadline) return cancel("expired");
    if (state === "ready" || state === "preparing") status = state;
    else if (state === "denied" || state === "unavailable" || state === "expired") {
      if (automatic && state === "denied" && !request) withLocation = false;
      end(state);
    } else if (state === "idle") end("cancelled");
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

  // A tap on Stop must never become consent if a notification changes
  // the action before the finger lifts. The same applies to a held key.
  function bind(control, action) {
    let pressed;
    const remember = () => { pressed = {attempt, withLocation}; };
    control.onpointerdown = remember;
    control.onkeydown = event => {
      if (event.key !== " " && event.key !== "Enter") return;
      if (event.repeat) event.preventDefault();
      else remember();
    };
    control.onclick = event => {
      const changed = pressed && (pressed.attempt !== attempt || pressed.withLocation !== withLocation);
      pressed = undefined;
      if (changed || !control.isConnected || slot === null || control.disabled || document.hidden || !event.isTrusted) return;
      Orbit.cancelGesture();
      action();
      paint();
    };
  }

  function mount(i) {
    const control = $("fixToggle");
    if (!supported || !control || (i !== 0 && i !== 1)) return;
    if (slot !== i) close();
    slot = i;
    bind(control, () => {
      if (attempt) {
        if (automatic) withLocation = false;
        cancel();
      } else if (navigator.userActivation?.isActive) prepare();
    });
    if (automatic) bind($("fixChoice"), () => {
      withLocation = !withLocation;
      cancel();
      status = "idle";
    });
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
    if (automatic) return $("fixStatus").innerText + ". " + $("fixPrivacy").textContent;
    if (status === "ready") return "Locație pregătită. O includ dacă rămâne valabilă.";
    if (status === "idle") return "SOS va pleca fără locație.";
    return messages[status].join(status === "preparing" ? " " : ". ");
  }

  // The trusted event itself grants permission for one gesture. Touch does
  // not grant navigator.userActivation until the finger has been lifted.
  function begin(event) {
    if (!automatic || slot === null || !withLocation || request || document.hidden ||
        !event.isTrusted || event.currentTarget.dataset.sosFix !== "1") return;
    token = token % 0x7fffffff + 1;
    stopped = null;
    request = {slot, token};
    try { bridge.beginSosFix(slot, token); }
    catch { stop("unavailable"); }
  }

  function abandon() {
    if (!request || request.phone) return;
    const {token} = request;
    request = null;
    try { bridge.cancelSosFix(token); }
    catch { cancel(); }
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
  }

  function send(phone, reason, notify) {
    if (!automatic) return phone.sendGeo(reason, take(phone.slot));
    const current = request;
    const allowed = withLocation && current?.slot === phone.slot && !document.hidden;
    outcome = allowed ? "preparing" : stopped ?? (status === "denied" ? "denied" : "off");
    end("idle");
    slot = null;
    if (!allowed) {
      stop();
      return phone.sendGeo(reason, null);
    }
    current.phone = phone;
    current.notify = notify;
    current.deadline = performance.now() + Mesh.lateGeoWindowMs;
    current.timer = setTimeout(() => {
      if (current === request) stop("expired");
    }, Mesh.lateGeoWindowMs);
    let raw;
    try { raw = bridge.takeSosFix(phone.slot, current.token); }
    catch { stop("unavailable"); }
    if (current !== request) {
      outcome = stopped;
      return phone.sendGeo(reason, null);
    }
    if (raw === "") return phone.sendGeo(reason, null, {allowLateGeo: true});
    const fix = initial(raw);
    stop(fix ? "included" : outcome);
    return phone.sendGeo(reason, fix);
  }

  function check(phone) {
    const current = request;
    if (!current || current.phone !== phone) return false;
    if (phone.state?.lateGeoConfirmed != null) stop("confirmed");
    else if (document.hidden) stop();
    else if (performance.now() >= current.deadline || (phone.state && phone.lateGeoUntil == null)) stop("expired");
    // Android can report false while the permission prompt is visible.
    // Only check its grant for a point being consumed or sent.
    else if (current.reading) {
      try {
        if (!bridge.isSosFixActive(phone.slot, current.token)) stop();
      } catch { stop("unavailable"); }
    }
    return current === request && current.following;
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
      const added = fix && await current.phone.addLateGeo(fix);
      if (current !== request || !check(current.phone)) return;
      if (added) current.notify(true);
      else stop("unavailable");
    } catch {
      if (current === request) stop("unavailable");
    }
  }

  function updateSos(from, id, state) {
    const current = request;
    if (!current || current.slot !== from || current.token !== id) return;
    if (document.hidden || state === "idle") {
      stop();
      Orbit.cancelGesture();
    } else if (state === "expired" || state === "denied" || state === "unavailable") {
      stop(state);
    } else if (state === "ready" && current.phone) {
      current.ready = true;
      if (current.following) read(current);
    }
  }

  function receipt(phone) {
    const label = $("lateStatus");
    if (!label) return;
    const s = phone.state;
    const pending = request?.phone === phone;
    const confirmed = s.lateGeoConfirmed != null;
    let text = "";
    if (confirmed) text = "Dispeceratul a primit punctul după SOS.";
    else if (pending) text = s.lateGeoReady != null ? "Poziție după SOS pregătită. Aștept răspunsul dispeceratului." :
      "Caut locația până la 30 s de la SOS. Ține aplicația deschisă.";
    else if (s.lateGeoReady != null) text = (stopped === "expired" ? "Timp expirat." : "Încercare încheiată.") +
      " Poziție după SOS neconfirmată.";
    else if (!s.geo && !s.hadFix) text = ({
      expired: "Timp expirat. Nicio poziție confirmată.",
      denied: "Acces refuzat. Localizarea s-a oprit.",
      unavailable: "Poziție indisponibilă. Localizarea s-a oprit.",
      invalid: "Poziție nevalidă. Localizarea s-a oprit.",
      cancelled: "Localizare oprită. Nicio poziție confirmată."
    })[stopped] || "";
    if (!s.geo && !s.hadFix) {
      $("fixReceipt").textContent = confirmed ? "Locație confirmată" :
        pending || s.lateGeoReady != null ? "Locație neconfirmată" : "SOS fără locație";
    }
    label.textContent = text;
    label.hidden = !text;
    label.parentElement.dataset.confirmed = confirmed;
    $("orbitTitle").setAttribute("aria-describedby", text ? "fixReceipt lateStatus" : "fixReceipt");
    $("fixStop").hidden = !pending;
    $("fixStop").onclick = () => stop();
  }

  if (automatic) globalThis.meshSosFix = updateSos;
  if (supported) {
    globalThis.meshFix = update;
    // The Android permission prompt can blur the page while it is still visible.
    const leave = () => { cancel(); stop(); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) leave(); }, true);
    window.addEventListener("pagehide", leave, true);
  }
  return {supported, automatic, mount, close, take, description, lastOutcome: () => outcome,
    begin, abandon, send, follow, stop, check, receipt};
})();
