"use strict";

globalThis.ParkMap = (() => {
  const byId = id => document.getElementById(id);
  const names = [
    ["Scena Licurici", 407, 96], ["Arcul de Mentă", 166, 404], ["Podul Indigo", 848, 339, 9],
    ["Pavilionul Dalia", 670, 174], ["Poarta Zefir", 135, 174], ["Fântâna Mira", 326, 439],
    ["Pontonul Mica", 740, 434], ["Grădina Nova", 644, 212], ["Aleea Iris", 500, 300, 39],
    ["Râul Cobalt", 860, 119, -69, "river"], ["Piața Lunei", 247, 234, -10],
    ["Aleea Zefir", 241, 130, -11, "street"], ["Aleea Castanilor", 477, 493, -8, "street"]
  ];

  const clamp = (lo, n, hi) => Math.min(hi, Math.max(lo, n));
  const box = (x, y, w, h) => ({ x, y, w, h });
  const crosses = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 5 &&
    Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 5;

  function viewport(w, h, current, zoom) {
    const { origin, latest } = current;
    const end = latest || origin;
    const factor = Math.min(w / 972, h / 494);
    const scale = zoom ? Math.min(factor * [1, 1.4, 2][zoom],
      (w - 230) / (Math.abs(end.x - origin.x) || 1),
      (h - 240) / (Math.abs(end.y - origin.y) || 1)) : factor;
    const k = Math.max(factor, scale);
    const cx = zoom ? (origin.x + end.x) / 2 : 500;
    const cy = zoom ? (origin.y + end.y) / 2 : 255;
    return {
      k, x: n => w / 2 + (n - cx) * k,
      y: n => h / 2 + (n - cy) * k + (zoom ? 16 : 0)
    };
  }

  return function draw(round, zoom) {
    const { clientWidth: w, clientHeight: h } = byId("map");
    const { k, x, y } = viewport(w, h, round.current, zoom);
    const park = byId("park");
    Object.assign(park.style, { left: x(-600) + "px", top: y(-380) + "px",
      width: 2200 * k + "px", height: 1500 * k + "px" });
    byId("plus").disabled = zoom === 2;
    byId("minus").disabled = zoom === 0;
    const meters = k > 1.35 ? 25 : 50;
    byId("scale").style.width = meters * k * 2 + "px";
    byId("scale").textContent = meters + " m";

    const occupied = [box(124, 38, 248, 76), box(w - 43, 42, 75, 84),
      box(w - 40, h - 78, 70, 155), box(73, h - 20, 148, 40)];
    function free(rect) {
      return !occupied.some(b => crosses(rect, b));
    }

    // Se mută numai eticheta. Capătul liniei rămâne în coordonatele raportate.
    function label(px, py, width, height, options) {
      const candidates = options.map(([dx, dy]) => box(
        clamp(width / 2 + 8, px + dx, w - width / 2 - 8),
        clamp(height / 2 + 8, py + dy, h - height / 2 - 8), width, height));
      const choice = candidates.find(free) || candidates[0];
      occupied.push(choice);
      return choice;
    }

    const markers = [], lines = [], anchors = new Set();
    const selected = round.current;
    const items = [selected, ...[...round.cases.values()].filter(item => item !== selected)];
    const last = selected.latest;
    if (last) occupied.push(box(x(last.x), y(last.y), 30, 30));
    for (const item of items) {
      const { id, origin, taken } = item;
      const active = selected === item;
      const px = x(origin.x), py = y(origin.y);
      if (px < 5 || px > w - 5 || py < 5 || py > h - 5) continue;
      const close = items.filter(other => other !== item &&
        Math.hypot(other.origin.x - origin.x, other.origin.y - origin.y) * k < 60);
      const opts = [[-72, 10], [72, 10], [-79, -40], [79, -40], [0, 62]];
      if (!close.length) opts.unshift([0, -26]);
      const location = active
        ? label(px, py, 106, 48, [[0, -55], [-76, 0], [76, 0], [0, 55]])
        : label(px, py, 38, 38, opts);
      const color = taken === null || active ? "#df3346" : "#10776a";
      const attr = 'x1="' + px + '" y1="' + py + '" x2="' + location.x + '" y2="' + location.y + '"';
      lines.push('<line ' + attr + ' stroke="white" stroke-width="5"/><line ' + attr +
        ' stroke="' + color + '" stroke-width="2.5"/>');
      if (active) {
        lines.push('<circle cx="' + px + '" cy="' + py + '" r="32" fill="#ed334420" stroke="#df334684" stroke-width="1.5"/>');
        if (origin.precision) lines.push('<circle cx="' + px + '" cy="' + py + '" r="' + (origin.precision * k * 2) +
          '" fill="#df334622" stroke="#df3346" stroke-dasharray="3 3"/>');
      }
      const status = taken === null ? "de preluat" : "preluat";
      const text = "SOS " + id + " · " + origin.name + " · " + status +
        (close.length ? " · În apropiere și " + close.map(o => o.id).join(", ") : "");
      const style = "left:" + location.x + "px;top:" + location.y + "px";
      const tick = taken !== null ? '<i>✓</i>' : "";
      markers.push('<button class="marker' + (active ? ' selected' : '') + (taken !== null ? ' done' : '') +
        '" style="' + style + '" title="' + text + '" aria-label="' + text + '" aria-pressed="' + active +
        '" data-pick="' + id + '">' + (active ? 'SOS <b>' + id + '</b>' : id) + tick + '</button>');
      const key = origin.x + "/" + origin.y;
      if (!anchors.has(key)) {
        anchors.add(key);
        const shared = last && last.x === origin.x && last.y === origin.y;
        markers.push('<span class="anchor' + (active ? ' active' : '') + (shared ? ' shared' : origin.precision ? '' : ' landmark') +
          '" style="left:' + px + 'px;top:' + py + 'px;--dot:' + color + '"></span>');
      }
      occupied.push(box(px, py, active ? 50 : 12, active ? 50 : 12));
    }
    if (last) {
      const px = x(last.x), py = y(last.y);
      const age = round.now - last.at;
      const old = age >= Exercise.staleAfter;
      const text = selected.id + " · " + (old ? "Poziție veche" : "acum " + Exercise.age(age));
      const position = label(px, py, 134, 32, [[0, 43], [0, -43], [94, 0], [-94, 0]]);
      if (last.precision) lines.unshift('<circle cx="' + px + '" cy="' + py + '" r="' +
        (last.precision * k * 2) + '" fill="#2561d825" stroke="#3063cf" stroke-dasharray="4 3" stroke-width="1.6"/>');
      markers.push('<span class="target" style="left:' + px + 'px;top:' + py + 'px"></span>',
        '<span class="age' + (old ? ' old' : '') + '" style="left:' + position.x + 'px;top:' +
        position.y + 'px">' + text + '</span>');
    }
    const labels = [];
    for (const [name, u, v, angle = 0, style = ""] of names) {
      const px = x(u), py = y(v);
      const vertical = Math.abs(angle) > 50;
      const rect = box(px, py, vertical ? 32 : name.length * 7.3, vertical ? 100 : 20);
      if (px < 44 || px > w - 44 || py < 14 || py > h - 14 || !free(rect)) continue;
      occupied.push(rect);
      labels.push('<span class="' + style + '" style="left:' + px + 'px;top:' + py +
        'px;transform:translate(-50%,-50%) rotate(' + angle + 'deg)">' + name + '</span>');
    }
    byId("labels").innerHTML = labels.join("");
    byId("lines").innerHTML = lines.join("");
    byId("markers").innerHTML = markers.join("");
  };
})();
