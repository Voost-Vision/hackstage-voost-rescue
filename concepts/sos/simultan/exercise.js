"use strict";

// Ceas comun, în milisecunde de la miezul nopții. Avansează numai la comandă.
globalThis.Exercise = (() => {
  const START = (21 * 3600 + 14 * 60 + 32) * 1000;
  const staleAfter = 120000;
  const place = (name, x, y) => Object.freeze({ name, x, y });
  // Unitatea planului fictiv reprezintă jumătate de metru.
  const scene = place(Mesh.places[1], 407, 248);
  const iris = place("Aleea Iris", 580, 306);
  const garden = place("Grădina Nova", 644, 209);
  const fountain = place("Fântâna Mira", 326, 390);
  const bridge = place(Mesh.places[2], 809, 298);
  const arch = place(Mesh.places[0], 168, 362);
  const east = place("Pontonul Mica", 735, 405);
  const gate = place("Poarta Zefir", 152, 144);
  const hall = place("Pavilionul Dalia", 663, 121);
  const routes = {
    A: [garden, fountain, iris], B: [fountain, iris, garden],
    C: [fountain, gate], D: [east, garden], E: [garden, iris],
    F: [arch, fountain], G: [iris, garden], H: [east, iris]
  };

  function report(at, location, precision) {
    return Object.freeze({ ...location, at, precision });
  }

  function incident(id, origin, reason, sent, received, latest = null, taken = null) {
    return { id, origin, reason, sent, received, latest, taken, step: 0 };
  }

  function time(ms) {
    return new Date(ms).toISOString().slice(11, 19);
  }

  function age(ms) {
    const s = Math.floor(ms / 1000);
    if (s < 60) return s + " s";
    if (s < 3600) return Math.floor(s / 60) + " min" + (s % 60 ? " " + s % 60 + " s" : "");
    return Math.floor(s / 3600) + " h " + Math.floor(s / 60) % 60 + " min";
  }

  class Round {
    constructor(pairOnly) {
      this.now = START;
      this.pairOnly = pairOnly;
      this.online = true;
      this.selected = "A";
      this.cases = new Map();
      this.newestFirst = false;
      this.log = [];
      this.backlog = [];
      this.next = 0;
    }

    static async start(pairOnly = false) {
      const round = new Round(pairOnly);
      const clock = () => round.now;
      const codes = [Mesh.newCode(0), Mesh.newCode(1)];
      round.desk = new Mesh.Desk(codes, [], undefined, clock);
      round.phones = codes.map(code => new Mesh.Phone(code, null, undefined, clock));

      // Două pachete distincte, același reper și aceeași celulă din grila Mesh.
      for (const phone of round.phones) {
        round.now = START - (phone.slot === 0 ? 62000 : 48000);
        const id = "AB"[phone.slot];
        await phone.send(1, phone.slot, { x: 16, y: 16, quality: 1 });
        round.note(id + " · SOS trimis la " + scene.name + ".");
        round.advance(3000);
        await round.exchange(phone);
      }
      round.now = START;
      if (!pairOnly) {
        // C–H sunt fișe de exercițiu, fără terminale sau pachete Mesh.
        const ago = seconds => START - seconds * 1000;
        const fixtures = [
          incident("C", report(ago(38), arch, null), Mesh.reasons[2], ago(38), ago(35)),
          incident("D", report(ago(365), bridge, 24), Mesh.reasons[0], ago(365), ago(23),
            report(ago(292), east, 65)),
          incident("E", report(ago(182), hall, 4), Mesh.reasons[1], ago(182), ago(180),
            report(ago(57), garden, null), ago(88)),
          incident("F", report(ago(260), gate, 4), Mesh.reasons[2], ago(260), ago(256),
            null, ago(114))
        ];
        for (const item of fixtures) round.cases.set(item.id, item);
      }
      round.deliver({ id: "A", point: report(START - 18000, iris, 8) });
      return round;
    }

    get current() { return this.cases.get(this.selected); }
    get canAdd() { return !this.pairOnly && this.next < 2; }

    ordered(taken) {
      const field = taken ? "taken" : "received";
      const direction = taken || this.newestFirst ? -1 : 1;
      return [...this.cases.values()].filter(item => (item.taken !== null) === taken)
        .sort((a, b) => direction * (a[field] - b[field]) || a.id.localeCompare(b.id));
    }

    note(message) {
      this.log.unshift({ at: this.now, message });
    }

    advance(ms) {
      this.now += ms;
      for (const phone of this.phones) {
        if (phone.state?.until != null && phone.state.until <= this.now) {
          const until = phone.state.until;
          phone.outgoing();
          this.log.unshift({ at: until, message: "AB"[phone.slot] + " · Încercarea a expirat după 120 s." });
        }
      }
    }

    async exchange(phone) {
      if (!this.online) return;
      const packet = phone.outgoing();
      if (!packet) return;
      const reply = await this.desk.receive(phone.slot, packet);
      const entry = this.desk.state.find(c => c.id === phone.state.id && c.slot === phone.slot);
      if (!reply || !entry) throw new Error("Stația nu a putut valida alerta.");
      const id = "AB"[entry.slot];
      if (!this.cases.has(id)) {
        const sent = phone.state.sent;
        // Profilul 1 din proba A/B este ±4 m, măsurat cu 5 s înainte de SOS.
        const origin = report(sent - 5000, scene, 4);
        this.cases.set(id, incident(id, origin, Mesh.reasons[entry.reason], sent, entry.received));
        this.note(id + " · Alertă primită la dispecerat.");
      }
      if (await phone.confirm(reply)) {
        const state = phone.state.taken === null ? "primirea" : "preluarea";
        this.note("Telefon " + id + " · A confirmat " + state + ".");
      }
    }

    async take(id) {
      const item = this.cases.get(id);
      if (!item || item.taken !== null) return;
      const phone = this.phones["AB".indexOf(id)];
      if (phone) {
        if (!this.desk.take(phone.state.id, phone.slot)) return;
        item.taken = this.desk.state.find(c => c.id === phone.state.id && c.slot === phone.slot).taken;
      } else {
        item.taken = this.now;
      }
      this.note(id + " · Caz preluat la dispecerat.");
      if (phone) {
        this.advance(1000);
        await this.exchange(phone);
        if (phone.state.taken === null) this.note(id + " · Preluarea încă nu a ajuns pe telefon.");
      }
    }

    async resume(slot) {
      const phone = this.phones[slot];
      if (!phone || phone.state.until !== null || phone.state.taken !== null) return;
      phone.resume();
      this.note("Telefon " + "AB"[slot] + " · Reia aceeași alertă.");
      await this.exchange(phone);
    }

    // Rapoartele de poziție sunt date de scenariu, externe protocolului Mesh.
    deliver(event) {
      const { id, point, extra } = event;
      if (extra) {
        if (this.cases.has(id)) return;
        this.cases.set(id, incident(id, extra, Mesh.reasons[2], extra.at, this.now));
        this.note(id + " · SOS nou la " + extra.name + ".");
        return;
      }
      const item = this.cases.get(id);
      if (!item) return;
      if (point.at <= (item.latest?.at ?? item.origin.at)) {
        this.note(id + " · Raport din " + time(point.at) + " ignorat. Poziția se păstrează.");
        return;
      }
      item.latest = point;
      this.note(id + " · Poziție din " + time(point.at) + " primită la " + point.name + ".");
    }

    send(event) {
      if (this.online) return this.deliver(event);
      this.backlog.push(event);
      this.note(event.id + " · Mesaj în așteptare la releu.");
    }

    newReport(late = false) {
      const item = this.current;
      this.advance(3000);
      const at = late ? (item.latest?.at ?? item.origin.at) - 30000 : this.now - 1000;
      const route = routes[item.id];
      const location = late ? gate : route[item.step++ % route.length];
      this.send({ id: item.id, point: report(at, location, late ? 24 : 6) });
    }

    add() {
      if (!this.canAdd) return;
      const id = "GH"[this.next++];
      this.advance(1000);
      this.send({ id, extra: report(this.now, id === "G" ? scene : fountain, 4) });
    }

    async toggle() {
      this.online = !this.online;
      this.note(this.online ? "Releu reconectat." : "Releu oprit. Confirmările așteaptă.");
      if (!this.online) return;
      for (const event of this.backlog.splice(0)) this.deliver(event);
      for (const phone of this.phones) await this.exchange(phone);
    }
  }
  return { Round, time, age, staleAfter };
})();
