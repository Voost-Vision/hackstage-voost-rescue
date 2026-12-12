"use strict";

const festivalMap = (() => {
  const view = document.querySelector("#map");
  const art = document.querySelector("#island");
  const places = [...document.querySelectorAll("#places button")];
  const minus = document.querySelector("#minus");
  const plus = document.querySelector("#plus");
  const center = document.querySelector("#center");
  const heading = document.querySelector(".map-head");
  const relay = document.querySelector(".relay");
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  let scale, x, y, zoom, selected, drag;

  function draw() {
    const w = view.clientWidth;
    const h = view.clientHeight;
    if (!w || !h) return;
    // Între titlu și releu încap roata, podul și etichetele de pe ambele maluri.
    const start = heading.offsetTop + heading.offsetHeight;
    const end = relay.offsetTop;
    scale = Math.min(w / 862, (end - start - 36) / 452) * zoom;
    const cx = w / 2;
    const cy = (start + end) / 2 - 5;
    const left = x - cx / scale;
    const top = y - cy / scale;
    const markers = places.map(place => {
      const px = (+place.dataset.x - left) * scale;
      const py = (+place.dataset.y - top) * scale;
      const margin = place.offsetWidth / 2;
      const height = place.offsetHeight;
      const pin = place.classList.contains("pin");
      const clipped = px < margin || px > w - margin ||
        py - height * (pin ? 1.2 : .5) < start || py + height * (pin ? .22 : .5) > end;
      return { place, px, py, clipped };
    });
    art.setAttribute("viewBox", [left, top, w / scale, h / scale].join(" "));
    for (const { place, px, py, clipped } of markers) {
      place.style.left = `${px}px`;
      place.style.top = `${py}px`;
      place.style.visibility = clipped ? "hidden" : "visible";
      place.setAttribute("aria-pressed", place === selected);
    }
    for (const card of document.querySelectorAll("[data-alert]")) {
      card.classList.toggle("selected", card.dataset.alert === selected?.dataset.id);
    }
    minus.disabled = zoom <= 1;
    plus.disabled = zoom >= 2.5;
  }

  function reset() {
    selected = null;
    zoom = 1;
    x = 500;
    y = 321;
    draw();
  }

  function locate(place) {
    if (place === selected) return reset();
    selected = place;
    zoom = place.classList.contains("pin") ? 1.65 : 1.85;
    x = Number(place.dataset.x);
    y = Number(place.dataset.y) - (place.classList.contains("pin") ? 20 : 74);
    draw();
  }

  function changeZoom(delta) {
    zoom = clamp(zoom + delta, 1, 2.5);
    if (zoom === 1) reset();
    else draw();
  }

  for (const place of places) {
    place.addEventListener("click", () => locate(place));
  }
  minus.addEventListener("click", () => changeZoom(-0.25));
  plus.addEventListener("click", () => changeZoom(0.25));
  center.addEventListener("click", reset);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") reset();
  });

  view.addEventListener("pointerdown", event => {
    if (event.button !== 0 || !event.isPrimary || event.target.closest("button")) return;
    view.setPointerCapture(event.pointerId);
    drag = { startX: event.clientX, startY: event.clientY, x, y, id: event.pointerId };
    view.classList.add("dragging");
  });
  view.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    x = clamp(drag.x + (drag.startX - event.clientX) / scale, 185, 815);
    y = clamp(drag.y + (drag.startY - event.clientY) / scale, 130, 535);
    draw();
  });
  view.addEventListener("lostpointercapture", () => {
    drag = null;
    view.classList.remove("dragging");
  });

  const sizeObserver = new ResizeObserver(draw);
  for (const element of [view, heading, relay]) sizeObserver.observe(element);
  return { locate, reset };
})();
