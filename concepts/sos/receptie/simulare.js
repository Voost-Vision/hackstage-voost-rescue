"use strict";

// Folosit doar în fișierul HTML autonom. Nu există o rută de simulare pe stație.
globalThis.probaLocala = (() => {
  const $ = id => document.getElementById(id);
  const localTime = ms => new Date(ms).toLocaleTimeString("ro-RO",{hour12:false});
  const fix = [
    {lat:44.434716,lon:26.096951,accuracy:19.9,ageMs:1820},
    {lat:44.434247,lon:26.099476,accuracy:25.9,ageMs:1310}
  ];
  const codes = [Mesh.newCode(0),Mesh.newCode(1)];
  const desk = new Mesh.Desk(codes);
  const phones = codes.map(code => new Mesh.Phone(code));
  let active = true;
  async function relay() {
    for (const [slot,phone] of phones.entries()) {
      if (active && phone.state.taken === null) {
        if (!phone.outgoing()) phone.resume();
        const packet = await desk.receive(slot,phone.outgoing());
        await phone.confirm(packet);
      }
      $("phone" + slot).textContent = "Telefon " + "AB"[slot] + " · " +
        (phone.state.taken !== null ? "Alertă preluată" : phone.state.received !== null ? "Alertă primită" : "În așteptare");
    }
  }
  async function start() {
    const noPosition = new URLSearchParams(location.search).has("fara");
    $("without").textContent = noPosition ? "B cu poziție" : "B fără poziție";
    await Promise.all(phones.map((p,i) => p.sendGeo(i,noPosition && i ? null : fix[i])));
    await relay();
    $("stop").disabled = false;
  }
  $("stop").onclick = async () => {
    active = !active;
    $("stop").textContent = active ? "Oprește releul" : "Pornește releul";
    await relay();
  };
  $("restart").onclick = () => location.reload();
  $("without").onclick = () => {
    const url = new URL(location.href);
    url.search = url.search ? "" : "?fara";
    location.assign(url);
  };
  const ready = start();
  async function exchange({take}) {
    await ready;
    if (take) {
      const c = desk.state.find(entry => entry.id === take);
      if (!c || !desk.take(c.id,c.slot)) throw Error();
      await relay();
    }
    const cards = desk.state.map((c,i) => {
      const name = "AB"[c.slot] + " · #" + (i+1);
      const note = c.taken === null ? "" : "Preluat la " + localTime(c.taken) + " · Reacție operator " +
        ((c.taken-c.received)/1000).toFixed(1).replace(".",",") + " s";
      return [c.id,"Caz "+name,"Primit la "+localTime(c.received),"","",Mesh.reasons[c.reason],
        note ? "" : "Preiau cazul " + name,note,i === desk.state.length-1 ? "true" : "",c.geo];
    }).reverse();
    const count = cards.filter(c => !c[6]).length;
    return {ready:active,radio:active ? "Releu simulat" : "Releu oprit",cards,
      total:cards.length + " cazuri · " + count + (count === 1 ? " preluat" : " preluate")};
  }
  const tiles = {
    minZoom:14,
    tileLoadFunction(tile,url) {
      tile.setLoader(async (extent,resolution,projection) => {
        try {
          const base64 = globalThis.extras[url];
          if (!base64) return tile.setFeatures([]);
          const data = Uint8Array.from(atob(base64),c => c.charCodeAt(0));
          const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
          const bytes = await new Response(stream).arrayBuffer();
          tile.setFeatures(tile.getFormat().readFeatures(bytes,{extent,featureProjection:projection}));
        } catch { tile.setState(ol.TileState.ERROR); }
      });
    }
  };
  return {exchange,tiles};
})();
