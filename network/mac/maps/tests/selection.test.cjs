"use strict";

// node --test network/mac/maps/tests/selection.test.cjs
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
require("../../../../web/mesh.js");

// Simulăm doar interfața hărții. Centrul și scara vin din streets.js.
// Proiecția identitate permite citirea directă a coordonatelor de probă.
function simulatedMap() {
  const elements = {};
  const element = id => elements[id] ??= {
    classList: {toggle(name, set) { this[name] = set; }}, setAttribute(name, value) { this[name] = value; },
    style: {setProperty(name, value) { this[name] = value; }}
  };
  class Empty {}
  class View {
    on() {}
    cancelAnimations() {}
    setCenter(point) { this.center = [...point]; }
    setZoom(zoom) { this.zoom = zoom; }
    adjustZoom(step) { this.zoom += step; }
    getProjection() { return "EPSG:3857"; }
    getResolution() { return 156543 / 2 ** this.zoom; }
    getZoomForResolution(resolution) { return Math.log2(156543 / resolution); }
  }
  class Overlay {
    setPosition(point) { this.position = point && [...point]; }
    getPosition() { return this.position; }
  }
  let view, marker;
  const others = [];
  const ol = {
    View, Overlay,
    Map: class {
      constructor(options) { view = options.view; marker = options.overlays[0]; }
      updateSize() {}
      getSize() { return [960, 600]; }
    },
    proj: {transformExtent: b => b, fromLonLat: p => p, getPointResolution: (_, r) => r},
    extent: {getCenter: () => [26, 44]},
    format: {MVT: Empty}, control: {ScaleLine: Empty},
    Feature: class { setStyle(style) { this.style = style; } }, geom: {Point: Empty},
    style: {Style: class {
      constructor(options) { Object.assign(this, options); }
      getImage() { return this.image; }
    }, Text: class { constructor({text}) { this.text = text; } }, Circle: Empty, Fill: Empty, Stroke: Empty},
    source: {VectorTile: class { on() {} }, Vector: class {
      clear() { others.length = 0; }
      addFeature(feature) { others.push(feature); }
    }},
    layer: {VectorTile: Empty, Vector: class {
      constructor({source, style}) { this.source = source; this.style = style; }
      getStyle() { return this.style; }
      getSource() { return this.source; }
    }}
  };
  const context = {ol, document: {getElementById: element}, offlineBounds: [25, 43, 27, 45]};
  const file = path.join(__dirname, "../streets.js");
  vm.runInNewContext(fs.readFileSync(file, "utf8"), context, {filename: file});
  context.Streets.show(null, []);
  return {show: context.Streets.show, elements, view, marker, others,
    camera: () => ({center: view.center, zoom: view.zoom})};
}

for (const chosen of [0, 1]) test("Hartă simulată · A cu punct → B fără punct → A · preluare " +
    "AB"[chosen], async () => {
  const {elements, view, marker, camera, show} = simulatedMap();
  const overview = camera();
  assert.deepEqual(overview, {center: [26, 44], zoom: 12});
  const point = {lon: 26.10255, lat: 44.43565, accuracy: 22, ageMs: 1750};
  const codes = [0, 1].map(Mesh.newCode);
  const desk = new Mesh.Desk(codes);
  const phones = codes.map(code => new Mesh.Phone(code));
  for (const [slot, phone] of phones.entries()) {
    assert.ok(await phone.sendGeo(slot, slot ? null : point));
    assert.ok(await phone.confirm(await desk.receive(slot, phone.outgoing())));
    assert.notEqual(phone.state.received, null);
    assert.equal(phone.state.taken, null);
  }
  const cards = desk.state.map((c, i) => ({
    key: c.id, name: "Caz " + "AB"[i] + " · #" + (i + 1), geo: c.geo, action: "Preiau"
  }));
  const [a, b] = cards;
  show(a, cards);
  const detail = camera();
  assert.deepEqual(detail.center, [point.lon, point.lat]);
  assert.ok(detail.zoom > overview.zoom);
  assert.deepEqual(marker.getPosition(), detail.center);
  assert.equal(elements.geoMarker.hidden, false);
  assert.ok(parseFloat(elements.geoMarker.style["--diameter"]) > 0);

  function checkOverview() {
    assert.deepEqual(camera(), overview);
    assert.equal(elements.streets.hidden, false);
    assert.equal(marker.getPosition(), undefined);
    assert.equal(elements.geoMarker.hidden, true);
    assert.equal(elements.geoFallback.hidden, true);
    assert.equal(elements.mapHeading.textContent, "Hartă locală");
    for (const id of ["mapInfo", "fallbackTitle", "fallbackNote"]) assert.equal(elements[id].textContent, "");
  }

  function checkManualView(card) {
    view.setCenter([26.3, 44.2]);
    elements.geoMinus.onclick();
    const manual = camera();
    show({...card}, cards);
    assert.deepEqual(camera(), manual);
  }
  show(b, cards);
  checkOverview();
  checkManualView(b);
  show(a, cards);
  assert.deepEqual(camera(), detail);
  assert.deepEqual(marker.getPosition(), detail.center);
  assert.equal(elements.geoMarker.hidden, false);
  assert.equal(elements.geoFlag.textContent, "SOS #1");
  checkManualView(a);

  show(cards[chosen], cards);
  if (chosen === 1) checkOverview();
  assert.ok(desk.take(cards[chosen].key, chosen));
  for (const [slot, phone] of phones.entries()) {
    const reply = await desk.receive(slot, phone.outgoing());
    assert.equal(await phones[1 - slot].confirm(reply), false);
    assert.equal(await phone.confirm(reply), slot === chosen);
    assert.notEqual(phone.state.received, null);
    assert.equal(phone.state.taken !== null, slot === chosen);
  }
  assert.equal(desk.state.length, 2);

  show({...a, geo: {...point, lon: 172.6, lat: -43.6}}, []);
  assert.equal(elements.streets.hidden, true);
  assert.equal(elements.geoMarker.hidden, true);
  assert.equal(elements.geoFallback.hidden, false);
  assert.equal(elements.fallbackTitle.textContent, "Punct în afara hărții locale");
});

test("Completarea pe hartă păstrează selecția, scara și momentul fiecărui punct", () => {
  const {show, camera, marker, elements, others} = simulatedMap();
  const initial = {lat: 44.412, lon: 26.1, ageMs: 200, accuracy: 5};
  const a = {name: "Caz A · #1", key: "a", geo: initial, action: "Preiau"};
  const b = {name: "Caz B · #2", key: "b", geo: null, action: "Preiau"};
  show(a, [a, b]);
  elements.geoMinus.onclick();
  const manual = camera();
  b.lateGeo = {...initial, delayMs: 7250, accuracy: 9.3, lat: 44.411};
  show(a, [a, b]);
  assert.deepEqual(camera(), manual);
  assert.equal(others[0].style.text.text, "#2 · 7,25 s după SOS · ±10 m");
  assert.equal(elements.geoFlag.textContent, "SOS #1");
  assert.deepEqual(marker.getPosition(), [26.1, 44.412]);
  show(b, [a, b]);
  assert.deepEqual(camera().center, [26.1, 44.411]);
  assert.deepEqual(marker.getPosition(), camera().center);
  assert.equal(elements.mapHeading.textContent, "Poziție după SOS · #2");
  assert.equal(elements.mapInfo.textContent, "7,25 s · Precizie ±10 m");
  assert.equal(elements.geoFlag.textContent, "#2 · 7,25 s după SOS");
  assert.match(elements.geoHome["aria-label"], /după SOS/);
  assert.ok(parseFloat(elements.geoMarker.style["--diameter"]) > 0);
  const taken = {...b, action: ""};
  show(taken, [a, taken]);
  assert.equal(elements.geoMarker.classList.accepted, true);
  assert.deepEqual(marker.getPosition(), [26.1, 44.411]);
  show({...b, lateGeo: {...b.lateGeo, lat: 46}}, []);
  assert.equal(elements.geoMarker.hidden, true);
  assert.equal(marker.getPosition(), undefined);
  assert.equal(elements.fallbackTitle.textContent, "Punct în afara hărții locale");
  assert.doesNotMatch(elements.fallbackNote.textContent, /la SOS|la trimitere/i);
});
