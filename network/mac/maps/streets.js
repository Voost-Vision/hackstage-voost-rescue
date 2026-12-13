"use strict";

// All vector geometry comes from the operator's own map pack. Marker geometry
// is computed in the page, from the authenticated case, independent of tiles.
globalThis.Streets = (() => {
  const $ = id => document.getElementById(id);
  let map, view, overlay, active, key = "", sideLayer, source;
  let mode = "standby";
  const metres = metres => Math.ceil(metres).toLocaleString("ro-RO") + " m";
  const number = c => c?.name.match(/#\d+$/)?.[0] || "";
  const delay = f => f.delayMs < 1000 ? "sub 1 s" : (f.delayMs / 1000).toLocaleString("ro-RO") + " s";
  const lateFlag = c => number(c) + " · " + delay(c.lateGeo) + " după SOS";
  const bounds = globalThis.offlineBounds;
  const inside = f => !!bounds && f.lon >= bounds[0] && f.lon <= bounds[2] &&
    f.lat >= bounds[1] && f.lat <= bounds[3];

  // Shortbread 1.0 layers are deliberately styled here, without external
  // fonts, sprites, a geocoder or an online style server.
  function cartography() {
    const {Style, Fill, Stroke, Text} = ol.style;
    const table = new Map();
    const cache = (tag, factory) => {
      if (!table.has(tag)) table.set(tag, factory());
      return table.get(tag);
    };
    const fill = (color, z, edge) => cache("f" + color + z, () =>
      new Style({zIndex:z, fill:new Fill({color}), stroke:edge && new Stroke({color:edge, width:1})}));
    const line = (color, z, width, dashed = false) => cache("l" + color + z + ":" + width + dashed, () =>
      new Style({zIndex:z, stroke:new Stroke({color, width, lineDash:dashed ? [3,4] : undefined,
        lineJoin:"round", lineCap:"round"})}));
    const label = (name, size, color, along = false, heavy = false) => {
      if (!name || name.length > 95) return;
      const style = cache("t" + size + color + along + heavy, () => new Style({
        zIndex: heavy ? 23 : along ? 22 : 21,
        text: new Text({
          font:(heavy ? "700 " : "540 ") + size + "px Arial, sans-serif",
          placement:along ? "line" : "point", overflow:!along,
          maxAngle:Math.PI / 5, padding:[3,4,3,4],
          fill:new Fill({color}), stroke:new Stroke({color:"#122631",width:3.3})
        })
      }));
      style.getText().setText(String(name));
      return style;
    };
    const big = new Set(["motorway","trunk","primary","secondary"]);
    const greens = new Set(["park","forest","wood","grass","meadow","garden","recreation_ground","grassland","allotments","village_green","scrub","golf_course","leisure","pitch"]);
    const light = new Set(["footway","path","cycleway","steps","pedestrian","track","bridleway"]);
    return (feature, resolution) => {
      const layer = feature.get("layer"), kind = feature.get("kind"), name = feature.get("name");
      if (layer === "land" || layer === "sites") {
        if (greens.has(kind) || greens.has(feature.get("leisure"))) return fill("#21483f",1);
        if (kind === "residential") return fill("#223848",0);
        if (kind === "industrial" || kind === "commercial") return fill("#323948",0);
        if (kind === "cemetery") return fill("#283f3a",1);
        if (kind === "hospital" || feature.get("amenity") === "hospital") return fill("#583945",1);
        if (kind === "farmland") return fill("#263e38",0);
      }
      if (layer === "water_polygons" || layer === "ocean") return fill("#1c5878",2);
      if (layer === "water_lines") return line("#246687",2,resolution < 3 ? 3 : 1);
      if (layer === "bridges" || layer === "street_polygons") return fill("#445364",3);
      if (layer === "buildings") return fill("#384e5d",4,resolution < 2.5 ? "#47606f" : undefined);
      if (layer === "streets") {
        if (feature.get("rail") || kind === "rail") return line("#7b8290",5,1.4,true);
        const main = big.has(kind), medium = kind === "tertiary", walk = light.has(kind);
        if (walk && resolution > 3) return;
        if (kind === "service" && resolution > 5) return;
        const level = resolution < 0.9 ? 4 : resolution < 1.8 ? 3 : resolution < 4 ? 2 : resolution < 10 ? 1 : .55;
        const width = (main ? 3.2 : medium ? 2.4 : walk ? .65 : kind === "service" ? .98 : 1.55) * level;
        const z = main ? 11 : medium ? 9 : 7;
        if (walk) return line("#6d8987",6,Math.max(1,width),true);
        return [line("#172d3a",z-1,width+1.6),
          line(main ? "#b09265" : medium ? "#83939b" : "#596e7c",z,width)];
      }
      if (layer === "street_labels" && (resolution < 3.5 || big.has(kind) || (kind === "tertiary" && resolution < 8))) {
        return label(name, big.has(kind) ? 14 : 12, big.has(kind) ? "#ffedc5" : "#e4ecef",true);
      }
      if (layer === "place_labels") {
        const major = ["city","town","village","suburb","quarter","neighbourhood"].includes(kind);
        if (resolution > 90 && kind !== "city") return;
        if (resolution > 30 && !major) return;
        if (resolution < 4 && (kind === "city" || kind === "town")) return;
        return label(name, kind === "city" ? 22 : major ? 16 : 13, "#e1eee8",false,true);
      }
      if (layer === "water_polygons_labels" && resolution < 12)
        return label(name,13,"#95daff");
      if (layer === "addresses" && resolution < .85)
        return label(feature.get("housenumber"),11,"#bcceda");
      if (layer === "pois" && resolution < 1.8 && name && name.length < 45 && !feature.get("shop"))
        return label(name,12,"#96dfcc");
    };
  }

  function banner(title, note) {
    $("fallbackTitle").textContent = title;
    $("fallbackNote").textContent = note;
    $("geoFallback").hidden = !title;
  }

  function start() {
    if (map) return;
    const pack = ol.proj.transformExtent(bounds, "EPSG:4326", "EPSG:3857");
    source = new ol.source.VectorTile({
      format: new ol.format.MVT(), tileSize:256, maxZoom:14, wrapX:false,
      url:"/atlas/{z}/{x}/{y}.pbf", transition:0
    });
    const roads = new ol.layer.VectorTile({
      source, style:cartography(), declutter:true, renderMode:"vector",
      extent:pack, renderBuffer:40
    });
    view = new ol.View({projection:"EPSG:3857", enableRotation:false, minZoom:5, maxZoom:20,
      center:ol.extent.getCenter(pack), zoom:12, extent:pack, showFullExtent:true, constrainOnlyCenter:true});
    overlay = new ol.Overlay({element:$("geoMarker"), positioning:"center-center", stopEvent:false});
    sideLayer = new ol.layer.Vector({source:new ol.source.Vector(), style:new ol.style.Style({
      image:new ol.style.Circle({radius:9,fill:new ol.style.Fill({color:"#fc7658"}),
        stroke:new ol.style.Stroke({color:"#fff0dc",width:2.5})})
    })});
    map = new ol.Map({
      target:$("streets"), view, layers:[roads,sideLayer], overlays:[overlay],
      controls:[new ol.control.ScaleLine({units:"metric",minWidth:80})]
    });
    source.on("tileloaderror", () => {
      if (mode === "map") $("mapHeading").textContent = "Hartă locală incompletă";
    });
    view.on("change:resolution", radius);
    $("geoPlus").onclick = () => view.adjustZoom(1);
    $("geoMinus").onclick = () => view.adjustZoom(-1);
    $("geoHome").onclick = centre;
  }

  function radius() {
    if (!active || !overlay?.getPosition()) return;
    const metresPerPixel = ol.proj.getPointResolution(view.getProjection(), view.getResolution(),
      overlay.getPosition(), "m");
    const diameter = Math.min(12000, 2 * active.accuracy / metresPerPixel);
    $("geoMarker").style.setProperty("--diameter", diameter + "px");
  }

  function centre() {
    if (!map) return;
    view.cancelAnimations();
    if (!active) {
      const middle = [(bounds[0]+bounds[2])/2,(bounds[1]+bounds[3])/2];
      view.setCenter(ol.proj.fromLonLat(middle));
      view.setZoom(bounds[2]-bounds[0] > 4 ? 7 : 12);
      return;
    }
    const position = ol.proj.fromLonLat([active.lon, active.lat]);
    const short = Math.min(...map.getSize());
    const resolution = (active.accuracy * 4.5 / Math.max(180,short)) /
      Math.cos(active.lat * Math.PI / 180);
    view.setCenter(position);
    view.setZoom(Math.max(5,Math.min(18,Math.floor(view.getZoomForResolution(resolution)))));
    radius();
  }

  function hide() {
    overlay?.setPosition(undefined);
    sideLayer?.getSource().clear();
    $("geoMarker").hidden = true;
    active = null;
    key = "";
    mode = "standby";
  }

  function show(c, entries) {
    const fix = c?.geo ?? c?.lateGeo;
    const late = c?.lateGeo;
    const heading = $("mapHeading");
    const info = $("mapInfo");
    const available = !!(bounds && globalThis.ol && (!fix || inside(fix)));
    $("mapCredit").hidden = !available;
    $("geoTools").hidden = !available;
    $("streets").hidden = !available;
    $("geoHome").setAttribute("aria-label", late ? "Recentrează pe poziția de după SOS" :
      fix ? "Recentrează pe locul SOS" : "Recentrează harta");
    heading.textContent = fix ? (late ? "Poziție după SOS · " : "Punct SOS · ") + number(c) : "Hartă locală";
    info.textContent = fix ? (late ? delay(late) + " · " : "") + "Precizie ±" + metres(fix.accuracy) :
      c ? "" : "Nicio alertă activă";
    if (!available) {
      hide();
      $("geoTools").hidden = $("mapCredit").hidden = $("streets").hidden = true;
      if (c && !fix) {
        banner("", "");
      } else if (fix && bounds && !inside(fix)) {
        banner("Punct în afara hărții locale", "Coordonatele sunt afișate mai jos.");
      } else {
        banner("Harta locală nu este disponibilă", fix ? "Poziția a sosit. Coordonatele sunt afișate mai jos." :
          "Recepția alertelor prin Bluetooth funcționează independent de hartă.");
      }
      return;
    }
    try {
      banner("", "");
      start();
      map.updateSize();
      mode = "map";
      active = fix;
      const next = fix ? [c.name, fix.lat, fix.lon, fix.accuracy].join("/") : "overview";
      const others = sideLayer.getSource();
      others.clear();
      if (fix) {
        overlay.setPosition(ol.proj.fromLonLat([fix.lon, fix.lat]));
        $("geoMarker").hidden = false;
        $("geoMarker").classList.toggle("accepted", !c.action);
        $("geoMarker").classList.toggle("late", !!late);
        let same = 0;
        for (const other of entries) {
          const point = other.geo ?? other.lateGeo;
          if (!point || !other.action || c.key === other.key || !inside(point)) continue;
          if (point.lat === fix.lat && point.lon === fix.lon) { same++; continue; }
          const feature = new ol.Feature(new ol.geom.Point(ol.proj.fromLonLat([point.lon, point.lat])));
          if (other.lateGeo) {
            feature.setStyle(new ol.style.Style({
              image: sideLayer.getStyle().getImage(),
              text: new ol.style.Text({
                text: lateFlag(other) + " · ±" + metres(point.accuracy), offsetY: -24,
                font: "700 13px Arial, sans-serif", fill: new ol.style.Fill({color:"#fff0dc"}),
                stroke: new ol.style.Stroke({color:"#142633", width:4})
              })
            }));
          }
          others.addFeature(feature);
        }
        $("geoFlag").textContent = (late ? lateFlag(c) : "SOS " + number(c)) + (same ? " · +" + same : "");
      } else {
        overlay.setPosition(undefined);
        $("geoMarker").hidden = true;
      }
      if (key !== next) centre();
      key = next;
      radius();
    } catch {
      hide();
      $("geoTools").hidden = $("streets").hidden = $("mapCredit").hidden = true;
      banner("Harta nu a putut fi afișată", fix ? "Coordonatele rămân disponibile mai jos." :
        "Poți primi alerte în continuare.");
    }
  }

  return {show, hide};
})();
