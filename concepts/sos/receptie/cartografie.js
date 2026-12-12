"use strict";

// Atlasul local al stației furnizează exclusiv geometrii și denumiri.
// Pozițiile SOS rămân suprapuneri în memorie, în afara datelor de hartă.
globalThis.Cartografie = function (select) {
  const $ = id => document.getElementById(id);
  const bounds = globalThis.offlineBounds;
  let map, view, streets, marker, extent, mode, current, others = [];
  let pins = [], group = false, focus, lastWidth = 0;
  const inside = f => f && bounds && f.lon >= bounds[0] && f.lon <= bounds[2] &&
    f.lat >= bounds[1] && f.lat <= bounds[3];
  const project = c => ol.proj.fromLonLat([c.geo.lon,c.geo.lat]);
  const distancePerPixel = () => ol.proj.getPointResolution(view.getProjection(), view.getResolution(),
    marker.getPosition(), "m");

  function style(layout) {
    const dark = layout === "detaliu", blue = layout === "simultan";
    const ink = dark ? "#e4eef7" : "#374d5a", halo = dark ? "#13212e" : "#ffffff";
    const colors = dark ? ["#1e3341","#1c4945","#11587b","#344a5d","#415b70","#121f2b","#637a89","#9dabb4","#cf9e63"]
      : blue ? ["#e8eef4","#c5e1d9","#95c7ea","#d4dde7","#bfced9","#c2cdd8","#fff","#fff","#fff1c1"]
        : ["#efeee7","#c7e5cd","#9fd5eb","#dfddd6","#cecfc8","#d2d2c8","#fff","#fffef8","#ffe299"];
    const [ground, grass, water, house, edge, border, road, avenue, big] = colors;
    const {Style, Stroke, Fill, Text} = ol.style;
    const styles = new Map();
    function reuse(id, create) {
      if (!styles.has(id)) styles.set(id, create());
      return styles.get(id);
    }
    function surface(tone, level, stroke) {
      return reuse(tone + level + stroke, () => new Style({
        zIndex:level, fill:new Fill({color:tone}), stroke:stroke && new Stroke({color:stroke,width:.85})
      }));
    }
    function path(tone, level, width, dash) {
      return reuse([tone,level,width,dash].join("|"), () => new Style({ zIndex:level,
        stroke:new Stroke({color:tone, width, lineDash:dash, lineCap:"round", lineJoin:"round"})
      }));
    }
    function text(value, size, along = false, color = ink, bold = false) {
      if (!value || value.length > 80) return;
      const symbol = reuse(["L",size,along,color,bold].join("|"), () => new Style({
        zIndex:along ? 24 : bold ? 23 : 21,
        text:new Text({font:(bold ? "600 " : "500 ") + size + "px Arial, sans-serif",
          placement:along ? "line" : "point", overflow:!along, padding:[3,4,3,4],
          stroke:new Stroke({color:halo,width:3.4}), fill:new Fill({color})})
      }));
      symbol.getText().setText(String(value));
      return symbol;
    }
    const plants = new Set("park recreation_ground forest wood grassland grass meadow garden pitch allotments scrub leisure".split(" "));
    const main = new Set(["motorway","trunk","primary","secondary"]);
    const trails = new Set(["footway","path","steps","pedestrian","track","cycleway"]);
    return (feature,res) => {
      const type = feature.get("layer"), kind = feature.get("kind"), name = feature.get("name");
      if (type === "land" || type === "sites") {
        if (plants.has(kind) || plants.has(feature.get("leisure"))) return surface(grass,2);
        if (kind === "hospital" || feature.get("amenity") === "hospital") return surface(dark ? "#553a46" : "#f4dbd9",2);
        if (kind === "residential" || kind === "commercial") return surface(ground,1);
      }
      if (type === "water_polygons" || type === "ocean") return surface(water,3);
      if (type === "water_lines") return path(water,3,res < 4 ? 4 : 1);
      if (type === "street_polygons" || type === "bridges") return surface(road,4);
      if (type === "buildings") return surface(house,5,res < 2.4 ? edge : undefined);
      if (type === "streets") {
        const unit = res < .65 ? 5 : res < 1.3 ? 4 : res < 2.5 ? 3 : res < 6 ? 2 : 1;
        if (trails.has(kind)) return res < 3 ? path(dark ? "#738883" : "#acaea5",6,1.4,[3,4]) : undefined;
        if (feature.get("rail") || kind === "rail") return path(dark ? "#8793a0" : "#9ca5af",7,1.5,[6,3]);
        if (kind === "service" && res > 4) return;
        const wide = main.has(kind), medium = kind === "tertiary";
        const w = unit * (wide ? 3.75 : medium ? 2.9 : kind === "service" ? 1 : 2);
        const z = wide ? 14 : medium ? 12 : 10;
        return [path(border,z-1,w+1.6),path(wide ? big : medium ? avenue : road,z,w)];
      }
      if (type === "street_labels" && (res < 4 || main.has(kind) || (kind === "tertiary" && res < 9)))
        return text(name,main.has(kind) ? 14 : 12.5,true,ink,main.has(kind));
      if (type === "place_labels" && res > 2 && (res < 32 || kind === "city"))
        return text(name,kind === "city" ? 21 : 15,false,ink,true);
      if (type === "pois" && res < 1.7 && name && name.length < 42 && !feature.get("shop"))
        return text(name,12,false,dark ? "#9ae2d4" : "#407467");
      if (type === "addresses" && res < .68) return text(feature.get("housenumber"),11,false,dark ? "#c0ccda" : "#6b737b");
      if (type === "water_polygons_labels" && res < 12) return text(name,13,false,dark ? "#bbe6ff" : "#196192");
    };
  }

  function start() {
    extent = ol.proj.transformExtent(bounds,"EPSG:4326","EPSG:3857");
    const source = new ol.source.VectorTile({
      tileSize:256, maxZoom:14, format:new ol.format.MVT(), wrapX:false, transition:0,
      url:"/atlas/{z}/{x}/{y}.pbf", ...globalThis.probaLocala?.tiles
    });
    source.on("tileloaderror", () => { $("tileError").hidden = false; });
    streets = new ol.layer.VectorTile({source, extent, declutter:true, renderMode:"vector", renderBuffer:48});
    view = new ol.View({center:ol.extent.getCenter(extent), zoom:12, minZoom:globalThis.probaLocala ? 16 : 5, maxZoom:20,
      extent, constrainOnlyCenter:true, showFullExtent:true, enableRotation:false});
    marker = new ol.Overlay({element:$("marker"), positioning:"center-center", insertFirst:false});
    map = new ol.Map({target:$("streets"), view, layers:[streets], overlays:[marker],
      controls:[new ol.control.ScaleLine({units:"metric",minWidth:72})]});
    view.on("change:resolution", radius);
    $("plus").onclick = () => view.adjustZoom(1);
    $("minus").onclick = () => view.adjustZoom(-1);
    $("home").onclick = () => frame(false);
    $("fit").onclick = () => frame(true);
    new ResizeObserver(() => {
      if ($("streets").hidden) return;
      const width = $("streets").clientWidth;
      if (lastWidth !== width) frame(group);
      else map.updateSize();
    }).observe($("streets"));
  }

  function radius() {
    if (!current?.geo || !marker?.getPosition()) return;
    const size = 2 * current.geo.accuracy / distancePerPixel();
    // Uneori cercul întreg depășește mult ecranul. Nu desenăm o rază mai mică.
    $("marker").style.setProperty("--size", size + "px");
    $("marker").firstElementChild.hidden = size > 16000;
  }

  function frame(all) {
    if (!map || $("streets").hidden) return;
    group = all;
    view.cancelAnimations();
    map.updateSize();
    const [width,height] = map.getSize();
    lastWidth = width;
    const inset = mode === "panorama" && getComputedStyle($("map")).position === "absolute"
      ? Math.ceil($("detail").getBoundingClientRect().right) : 0;
    view.padding = [0,0,0,inset];
    const short = Math.max(160, Math.min(width - inset,height));
    if (!current) {
      // Un cadru al atlasului local, fără poziție presupusă sau marcaj.
      const level = Math.min(12,view.getZoomForResolution(ol.extent.getWidth(extent) / Math.max(1,width-inset)) + 1);
      view.setZoom(level);
      view.setCenter(ol.extent.getCenter(extent));
      return;
    }
    const metres = current.geo.accuracy;
    const resolution = (metres * 5 / short) / Math.cos(current.geo.lat * Math.PI / 180);
    const zoom = Math.min(17.6,view.getZoomForResolution(resolution));
    if (all && others.length) {
      const area = ol.extent.boundingExtent([current,...others].map(project));
      const margin = Math.min(110,Math.floor(short * .23));
      view.fit(area,{padding:[margin+15,margin,margin,margin],maxZoom:zoom});
    } else {
      view.setZoom(zoom);
      view.setCenter(project(current));
    }
    radius();
  }

  function fallback(title, text) {
    $("streets").hidden = $("tools").hidden = $("credit").hidden = $("marker").hidden = true;
    $("legend").hidden = $("tileError").hidden = true;
    $("lack").textContent = title;
    $("explain").textContent = text;
    $("fallback").hidden = false;
    marker?.setPosition(undefined);
    focus = null;
  }

  function show(c, entries, layout, reframe) {
    pins.forEach(pin => map.removeOverlay(pin));
    pins = [];
    current = c;
    if (c && !c.geo) return fallback("Coordonate indisponibile", "Telefonul nu a transmis o poziție pentru " + c.name + ".");
    if (!bounds || !globalThis.ol) return fallback("Atlas local indisponibil", c ? "Coordonatele de la trimitere sunt în fișa cazului." : "Alertele pot fi primite și fără hartă.");
    if (c && !inside(c.geo)) return fallback("În afara hărții locale", "Punctul primit depășește zona acoperită de atlas. Coordonatele sunt în fișă.");
    try {
      $("fallback").hidden = true;
      $("streets").hidden = $("tools").hidden = $("credit").hidden = $("legend").hidden = false;
      if (!map) start();
      if (mode !== layout) {
        mode = layout;
        streets.setStyle(style(layout));
      }
      $("home").hidden = !c;
      if (!c) {
        marker.setPosition(undefined);
        $("marker").hidden = $("fit").hidden = true;
        $("mapTitle").textContent = "Hartă stradală";
        $("mapExtra").textContent = "Atlas local";
        focus = null;
        frame(false);
        return;
      }
      const multi = mode === "simultan";
      const here = project(c);
      marker.setPosition(here);
      $("marker").hidden = false;
      $("marker").classList.toggle("accepted", !c.action);
      const points = new Map();
      for (const other of entries) {
        if (other === c || !other.action || !inside(other.geo)) continue;
        if (!points.has(other.coords)) points.set(other.coords, []);
        points.get(other.coords).push(other);
      }
      const same = points.get(c.coords)?.length || 0;
      points.delete(c.coords);
      $("flag").textContent = "SOS " + c.label + (same ? " · +" + same : "");
      const count = points.size + 1;
      $("mapTitle").textContent = multi ? (count === 1 ? "Un punct SOS" : count + " puncte SOS") : "Poziție la SOS";
      $("mapExtra").textContent = same ? "Același punct · " + (same + 1) + " cazuri" : c.accuracy;
      others = [];
      if (multi) for (const list of points.values()) {
        const entry = list[0];
        const node = document.createElement("button");
        node.className = "other";
        node.textContent = entry.label + (list.length > 1 ? " +" + (list.length - 1) : "");
        node.setAttribute("aria-label", "Selectează " + entry.name);
        node.onclick = () => select(entry);
        const pin = new ol.Overlay({element:node, positioning:"center-center", position:project(entry)});
        pins.push(pin);
        others.push(entry);
        map.addOverlay(pin);
      }
      $("fit").hidden = !others.length;
      const next = [c.id, c.coords, mode, ...others.map(e => e.id)].join("|");
      if (reframe || focus !== next) {
        $("tileError").hidden = true;
        frame(multi);
      }
      focus = next;
      radius();
    } catch {
      fallback("Harta nu a putut fi afișată", "Coordonatele sunt în fișa cazului. Poți continua preluarea.");
    }
  }

  return {show};
};
