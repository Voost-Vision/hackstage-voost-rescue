"use strict";

(() => {
  const { Round, clock, age, location, accuracy, letters } = Exercise;
  const $ = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const label = slot => "SOS " + letters[slot];
  const old = p => round.now - p.at >= 120000;
  let round, selected = 0, zoom = 0, busy = false, notification;
  let cameraKey = "", lastPhones = "";

  function showMessage(message) {
    clearTimeout(notification);
    $("notice").hidden = !message;
    $("notice").textContent = message || "";
    if (message) notification = setTimeout(() => { $("notice").hidden = true; }, 3900);
  }

  function showDialog(title, body) {
    $("modalHeading").textContent = title;
    $("modalBody").innerHTML = body;
    $("modal").showModal();
    $("modal").scrollTop = 0;
  }

  function restart(landmark) {
    showDialog(landmark ? "Rundă fără poziție" : "Reiei exercițiul?",
      '<p>Se șterg ambele cazuri și confirmările rundei curente. ' +
      (landmark ? "A și B vor trimite doar reperul, fără coordonate." : "A și B vor trimite câte un SOS nou.") + '</p>' +
      (landmark ? '<button class="primary" data-start="landmark">Începe doar cu reperul</button>' :
        '<button class="primary" data-start="normal">Reia cu două alerte primite</button>' +
        '<button data-start="disconnected">Pornește cu releul oprit</button>') +
      '<button data-close>Anulează</button>');
  }

  function history() {
    showDialog("Jurnal · " + label(selected),
      '<p>Orele din stânga indică evenimentele din exercițiu. Pozițiile ulterioare sunt rapoarte simulate separat de SOS.</p>' +
      round.logs[selected].map(item => '<div class="record"><time>' + clock(item.time) +
        '</time><div><strong>' + item.title + '</strong><p>' + item.detail + '</p></div></div>').join(""));
  }

  function positionText(p, initial) {
    const title = initial ? "SOS inițial" : "Ultima poziție";
    const missing = initial ? "Doar reperul declarat" : "Nicio actualizare primită";
    const content = p ? '<p>' + location(p) + '</p><div class="values">' +
      icon("center") + accuracy(p) + '<i></i>' + icon("clock") +
      '<span class="' + (old(p) && !initial ? "stale" : "") + '">Acum ' + age(round.now - p.at) + '</span></div>' :
      '<p class="empty">' + missing + '</p>';
    return '<div class="point ' + (initial ? "initial" : "latest") + '">' +
      '<div class="type">' + icon(initial ? "pin" : "latest") + '</div>' +
      '<div class="name">' + title + '<time title="Ora măsurării">' + (p ? clock(p.at) : "—") + '</time></div>' + content +
      (!initial && p ? '<small>' + (old(p) ? "Date vechi · " : "") + 'Primită la ' + clock(p.received) + '</small>' : "") +
      '</div>';
  }

  function difference(origin, latest) {
    if (!origin || !latest) return '<div class="gap">Distanță necunoscută</div>';
    const dx = latest.x - origin.x, dy = latest.y - origin.y;
    const dist = Math.round(Math.hypot(dx, dy));
    if (!dist) return '<div class="gap"><span>' + icon("center") + 'Pozițiile coincid · 0 m</span></div>';
    const direction = Math.atan2(dx, -dy) * 180 / Math.PI;
    const axis = ["nord", "nord-est", "est", "sud-est", "sud", "sud-vest", "vest", "nord-vest"];
    return '<div class="gap"><span>' + icon("arrow") + dist + ' m spre ' +
      axis[(Math.round(direction / 45) + 8) % 8] + ' față de SOS</span></div>';
  }

  function drawDesk() {
    const entries = round.desk.state;
    if (entries.length && !round.entry(selected)) selected = entries[0].slot;
    const taken = entries.filter(c => c.taken !== null).length;
    const c = round.entry(selected);
    $("clock").textContent = clock(round.now);
    $("relay").setAttribute("aria-checked", String(round.online));
    $("relay").querySelector("span").textContent = round.online ? "Releu conectat" : "Releu oprit";
    const relayLabel = round.online ? "Oprește releul" : "Pornește releul";
    $("relay").title = relayLabel;
    document.querySelector('[data-action="relay"]').textContent = relayLabel;
    $("total").textContent = taken === 1 ? "1 preluată" : taken + " preluate";
    $("count").textContent = entries.length;
    $("tabs").hidden = !entries.length;
    for (const [slot, tab] of all("[data-slot]").entries()) {
      const entry = round.entry(slot);
      tab.hidden = !entry;
      if (!entry) continue;
      const done = entry.taken !== null;
      tab.setAttribute("aria-pressed", String(selected === slot));
      tab.setAttribute("aria-label", label(slot) + (done ? ", preluat" : ", de preluat"));
      tab.classList.toggle("done", done);
      tab.innerHTML = '<i></i>' + label(slot) + (done ? icon("check") : "") +
        '<time>' + clock(entry.received) + '</time>';
    }

    $("case").hidden = !c;
    $("empty").hidden = !!c;
    if (c) {
      const done = c.taken !== null;
      $("reason").textContent = Mesh.reasons[c.reason];
      $("status").classList.toggle("done", done);
      $("status").textContent = done ? "Preluat" : "De preluat";
      $("received").textContent = "Trimis la " + clock(round.phone(selected).sent) + " · Primit la " + clock(c.received);
      $("take").hidden = done;
      $("take").querySelector("span").textContent = "Preiau cazul " + letters[selected];
      $("reaction").hidden = !done;
      if (done) $("reaction").innerHTML = icon("check") + "Preluat la " + clock(c.taken) + " · Reacție în " + age(c.taken-c.received);
    }
    const a = round.origin(selected), b = round.latest(selected);
    $("timeline").innerHTML = c ? positionText(a,true) + difference(a,b) + positionText(b,false) :
      '<p class="empty">Locul SOS-ului va apărea după primire.</p>';
    if (a && b && (a.x !== b.x || a.y !== b.y)) {
      document.querySelector(".gap svg").style.transform = "rotate(" + Math.atan2(b.x-a.x,a.y-b.y) + "rad)";
    }
    $("queue").textContent = round.pending.length ? "În coadă · " + round.pending.length : "";
    const phones = round.phones.map(({ state:s }, slot) => {
      const done = s.taken !== null;
      const stopped = !done && s.until === null;
      const state = done ? "Alertă preluată" : s.received !== null ? "Alertă primită" :
        stopped ? "Fără confirmare" : "Aștept confirmarea";
      return '<div class="phone" id="phone' + slot + '">' + icon("phone") + '<strong>Telefon ' + letters[slot] + '</strong>' +
        '<span class="' + (done ? "done" : "") + '">' + (done ? icon("check") : '<i></i>') + state + '</span>' +
        (stopped ? '<button data-resume="' + slot + '" aria-label="Reia aceeași alertă pe telefonul ' + letters[slot] + '">Reia</button>' : "") + '</div>';
    }).join("");
    if (phones !== lastPhones) {
      $("phones").innerHTML = phones;
      lastPhones = phones;
    }
    $("scenarioCase").textContent = c ? "Simulare · " + label(selected) : "Simulare";
    $("next").disabled = !c;
    document.querySelector('[data-action="same"]').disabled = !a;
    for (const action of ["late","uncertain"]) document.querySelector('[data-action="'+action+'"]').disabled = !c;
    $("caseLabel").innerHTML = c ? icon("pin") + label(selected) : "Dispecerat";
    $("kind").textContent = !c ? "Plan" : a ? "Locul inițial" : "Doar reperul";
    $("place").textContent = c ? Mesh.places[c.place] : "Fără caz selectat";
    $("where").textContent = !c ? "În așteptarea alertelor" : a ? location(a) + " de reper" : "Poziția inițială nu a fost transmisă.";
  }

  function element(group, cls, x, y, html = "") {
    const node = document.createElement("div");
    node.className = cls;
    node.style.left = x + "px";
    node.style.top = y + "px";
    node.innerHTML = html;
    group.append(node);
    return node;
  }

  function ring(p, xy, scale, tone) {
    if (p.radius === null) return;
    const node = element($("fixes"), "halo " + tone, xy.x,xy.y);
    node.style.height = node.style.width = 2 * p.radius * scale + "px";
  }

  const pin = '<svg class="pin" viewBox="0 0 74 87">' +
    '<path d="M37 85C32 77 3 58 3 36a34 34 0 1 1 68 0c0 22-29 41-34 49Z" fill="#ff524f" stroke="#fff9f5" stroke-width="3"/>' +
    '<text x="37" y="43" fill="white" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="21">SOS</text></svg>';

  function markers(scale, project, w) {
    const layer = $("fixes");
    layer.replaceChildren();
    const origin = round.origin(selected), latest = round.latest(selected);
    const a = origin && project(origin), b = latest && project(latest);
    const same = a && b && a.x === b.x && a.y === b.y;
    if (b) ring(latest,b,scale,"cyan");
    if (a) ring(origin,a,scale,"red");
    if (a && b && !same) {
      layer.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 ' + w + ' ' + layer.clientHeight + '" class="trail">' +
        '<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/></svg>');
      const distance = Math.hypot(a.x-b.x,a.y-b.y);
      if (distance > 156 && b.x-a.x>125) {
        element(layer,"distance",(a.x+b.x)/2,(a.y+b.y)/2,Math.round(distance/scale)+" m");
      }
    }
    if (b) element(layer, "dot recent", b.x, b.y);
    if (a) {
      element(layer, "dot", a.x,a.y);
      element(layer, "fix", a.x,a.y, pin);
      element(layer, "tag", a.x, a.y + Math.max(26,(same ? latest.radius : origin.radius)*scale+8),
        '<em>' + label(selected) + '</em>' + clock(origin.at) + ' · ' + accuracy(origin));
    }
    if (b) {
      const lines = '<em>Ultima poziție</em><small>' + clock(latest.at) + ' · ' +
        (latest.radius === null ? "Fără precizie" : accuracy(latest)) +
        (old(latest) ? ' <b class="warning">· Veche</b>' : '') + '</small>';
      const tag = element(layer,"tag cyan",0,0,lines);
      const width = tag.offsetWidth, height = tag.offsetHeight;
      const gap = Math.max(26,(latest.radius || 0)*scale+7);
      const top = [b.x-width/2,b.y-gap-height];
      const right = [b.x+gap,b.y-height/2];
      const left = [b.x-gap-width,b.y-height/2];
      const options = a && b.x<a.x ? [left,top,right] :
        !same && a && b.y<a.y-40 ? [top,right,left] : [right,top,left];
      const frame = layer.getBoundingClientRect();
      const obstacles = all(".pin, .tag:not(.cyan), .mapTools, .mapTitle, .distance").map(el => el.getBoundingClientRect());
      const clear = ([x,y]) => x>=6 && x+width<w-6 && y>=6 && !obstacles.some(p =>
        x+frame.left+width+4>p.left && x+frame.left<p.right+4 &&
        y+frame.top+height+4>p.top && y+frame.top<p.bottom+4);
      const [x,y] = options.find(clear) || [Math.max(6,Math.min(w-width-6,top[0])),Math.min(top[1],(a?.y ?? b.y)-110-height)];
      tag.style.left = x+"px";
      tag.style.top = y+"px";
    }
  }

  function names(project) {
    const blockers = all(".mapTools,.mapTitle,.triggers,.scale,.overview,.tag,.pin,.dot,.distance")
      .map(el => el.getBoundingClientRect());
    const rect = $("map").getBoundingClientRect();
    $("names").replaceChildren();
    for (const [x,y,text,cls] of [
      [0,3.8,"Arcul de Mentă","arch"],[17,-19,"Scena Licurici","stage"],
      [-22,-5.7,icon("cross")+"Punct medical","med"],[-8,34,"Piața Lampioanelor","market"],
      [53.5,17.6,"Podul Indigo","bridge"], [-47,21,"Grădina de Ceai","garden"],
      [-36,-22.3,"Terasa Lunii","terrace"],[28,38,"ALEEA LUMINII","road"]
    ]) {
      const at = project({x,y});
      const node = element($("names"),"poi " + cls,at.x,at.y,text);
      const r = node.getBoundingClientRect();
      if (r.left < rect.left+8 || r.right > rect.right-8 || r.top < rect.top+10 || r.bottom > rect.bottom-10 ||
          blockers.some(p => r.right+6>p.left && r.left-6<p.right && r.bottom+7>p.top && r.top-7<p.bottom)) node.remove();
      else blockers.push(r);
    }
  }

  function drawMap() {
    if (!round || $("main").hidden) return;
    const w = $("map").clientWidth, h = $("map").clientHeight;
    if (!w || !h) return;
    const origin = round.origin(selected);
    const center = origin ? { x: selected ? -12 : 20, y: selected ? 6 : 5 } : { x: 8, y: 4 };
    const scale = Math.min(w/123,h/86) * [0.76,1,1.22][zoom+1];
    const project = p => ({ x: (p.x-center.x)*scale+w/2, y: (p.y-center.y)*scale+h/2 });
    const key = [w,h,selected,zoom,round.origin(0)?.x,round.origin(1)?.x].join("/");
    if (cameraKey !== key) {
      Atlas.plan($("ground"),{ ...center, scale },$("mini"),[round.origin(0),round.origin(1)],selected);
      cameraKey = key;
    }
    $("ruler").style.width = 10*scale+"px";
    for (const el of all("[data-zoom]")) el.disabled = Number(el.dataset.zoom) === zoom;
    markers(scale,project,w);
    names(project);
  }

  function menu(open) {
    $("choices").hidden = !open;
    $("scenarios").setAttribute("aria-expanded",String(open));
    if (open) $("choices").querySelector("button:not(:disabled)").focus();
  }

  async function change(action) {
    if (busy) return;
    busy = true;
    try {
      showMessage(await action());
      $("main").hidden = false;
      $("loading").hidden = true;
      $("relay").disabled = $("reset").disabled = false;
      drawDesk();
      drawMap();
    } catch (error) {
      console.error(error);
      $("loading").hidden = false;
      $("loading").textContent = "Simularea s-a oprit. Deschide index.html în Chrome din copia completă a proiectului, cu Web Crypto disponibil.";
      $("main").hidden = true;
    } finally {
      busy = false;
    }
  }

  function begin(mode) {
    change(async () => {
      round = await new Round().start(mode);
      selected = zoom = 0;
      cameraKey = "";
    });
  }

  $("modal").addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!button) return;
    $("modal").close();
    if (button.dataset.start) begin(button.dataset.start);
  });

  document.addEventListener("click", e => {
    const button = e.target.closest("button");
    if (!$("choices").hidden && button !== $("scenarios")) {
      menu(false);
      if (button?.dataset.action) $("scenarios").focus();
    }
    if (!button || busy || button.closest("dialog")) return;
    const { slot, resume, action, zoom:step } = button.dataset;
    if (slot !== undefined) change(() => { selected = Number(slot); zoom = 0; });
    else if (step !== undefined) {
      zoom = Number(step) ? Number(step) + zoom : 0;
      drawMap();
    } else if (resume !== undefined) change(() => round.resume(Number(resume)));
    else if (button.id === "relay" || action === "relay") change(() => round.reconnect());
    else if (button.id === "take") change(() => round.take(selected));
    else if (button.id === "next") change(() => round.simulate(selected,"next"));
    else if (button.id === "history") history();
    else if (button.id === "reset" || action === "landmark") restart(action === "landmark");
    else if (button.id === "scenarios") menu($("choices").hidden);
    else if (action) change(() => round.simulate(selected,action));
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !$("choices").hidden) { menu(false); $("scenarios").focus(); }
  });

  new ResizeObserver(drawMap).observe($("map"));
  begin("normal");
})();
