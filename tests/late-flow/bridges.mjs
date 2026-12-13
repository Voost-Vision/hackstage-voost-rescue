// Funcțiile sunt instalate de Chrome înainte de încărcarea paginilor.
// Transportul ține cadrele în memorie, în ordinea în care au plecat.
export function radio() {
  window.replies = [];
  window.webkit = {messageHandlers: {voostRadio: {
    postMessage(message) {
      if (message.action === "start") voostRadio({generation: 1, state: "Conectat"});
      if (message.action === "send") replies.push(message);
    }
  }}};
}

export function participant(code, slot, point, dedicated = false) {
  localStorage.setItem("voost.local.1", JSON.stringify({role: "phone", code}));
  const device = window.device = {frames: [], active: false, reads: 0};
  let action, grant;
  const valid = (i, token) => i === slot && token > 0 && token === grant;
  window.Voost = {
    configure(i) { device.slot = i; },
    setActive(i, enabled, until) {
      if (i !== slot) return;
      device.active = enabled;
      device.until = until;
      if (!enabled) grant = null;
    },
    send(port, i, packet) {
      if (port === slot && i === slot && device.active) {
        device.base ??= packet;
        if (dedicated && packet !== device.base) device.wrongRoute = true;
        device.frames.push(packet);
      }
    },
    prepareFix() {}, takeFix() { return ""; },
    cancelFix() { grant = null; device.cancelled = performance.now(); },
    cancelSosFix() { grant = null; },
    fixInput(marker, value) {
      if (marker === "test-document") action = value;
    },
    beginSosFix(i, token) {
      if (i === device.slot && (action === "hold" || action === "confirm")) {
        device.gesture = action;
        device.started = performance.now();
        grant = token;
      }
      action = null;
    },
    takeSosFix(i, token) {
      device.held = performance.now() - device.started;
      device.initial = valid(i, token);
      return "";
    },
    followSosFix(i, token) {
      if (valid(i, token) && device.initial && device.active) {
        device.locate = () => meshSosFix(slot, token, "ready");
      }
    },
    isSosFixActive: valid,
    takeLateFix(i, token) {
      return valid(i, token) && ++device.reads === 1 ? JSON.stringify(point) : "";
    }
  };
  if (dedicated) {
    device.points = [];
    Voost.sendLateFix = (i, token, packet) => {
      if (!valid(i, token) || !device.active || Date.now() >= device.until || packet === device.base)
        device.wrongRoute = true;
      device.points.push(performance.now());
      device.frames.push(packet);
    };
  }
}
