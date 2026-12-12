"use strict";

// Ceas comun, în milisecunde de la miezul nopții, numai pentru exercițiu.
globalThis.Exercise = (() => {
  const second = 1000;
  const start = (21 * 3600 + 14 * 60 + 36) * second;
  const profiles = [null, { radius: 4, age: 5 }, { radius: 24, age: 40 }, { radius: 65, age: 300 }];
  const letters = ["A", "B"];
  const offsets = [
    [[36, -6, 7], [30, 8, 5], [25, -5, 6], [36, 5, 4]],
    [[-18, 10, 8], [2, 12, 6], [-3, -4, 5], [-28, 12, 7]]
  ];
  const clock = ms => new Date(ms).toISOString().slice(11, 19);
  const age = ms => {
    const s = Math.floor(ms / second);
    return s < 60 ? s + " s" : Math.floor(s / 60) + " min" + (s % 60 ? " " + s % 60 + " s" : "");
  };
  const accuracy = p => p.radius === null ? "Precizie necunoscută" : "±" + p.radius + " m";
  const location = ({ x, y }) => [
    x && Math.abs(x) + (x < 0 ? " m vest" : " m est"),
    y && Math.abs(y) + (y < 0 ? " m nord" : " m sud")
  ].filter(Boolean).join(" · ") || "La reper";

  // Originea este reperul Mesh. X crește spre est, Y spre sud, în metri.
  function initial(entry, sent) {
    if (!entry?.point) return null;
    const { x, y, quality } = entry.point;
    const { radius, age } = profiles[quality];
    return { x: 2 * (x - 16), y: 2 * (y - 16), radius, at: sent - age * second, received: entry.received };
  }

  class Round {
    constructor() {
      const now = () => this.now;
      const codes = [Mesh.newCode(0), Mesh.newCode(1)];
      this.desk = new Mesh.Desk(codes, [], undefined, now);
      this.phones = codes.map(code => new Mesh.Phone(code, null, undefined, now));
      this.logs = [[], []];
      this.reports = [[], []];
      this.steps = [0, 0];
      this.pending = [];
      this.now = start;
      this.online = true;
    }

    entry(slot) { return this.desk.state.find(c => c.slot === slot); }
    phone(slot) { return this.phones[slot].state; }
    origin(slot) { return initial(this.entry(slot), this.phone(slot).sent); }
    latest(slot) { return this.reports[slot].at(-1) ?? null; }
    log(slot, title, detail) {
      this.logs[slot].unshift({ time: this.now, title, detail });
    }

    async start(mode = "normal") {
      this.online = mode !== "disconnected";
      for (const slot of [0, 1]) {
        this.now = start - (slot ? 31 : 44) * second;
        const point = slot ? { x: 7, y: 21, quality: 1 } : { x: 23, y: 20, quality: 1 };
        await this.phones[slot].send(0, slot, mode === "landmark" ? null : point);
        this.log(slot, "SOS trimis de telefonul " + letters[slot], "Începe fereastra de 120 s.");
        this.advance(2);
        await this.exchange(slot);
      }
      if (mode === "normal") {
        this.now = start - 21 * second;
        this.measure(0, [24, 5, 5]);
        this.now = start - 11 * second;
        this.measure(1, offsets[1][0]);
        this.now = start - 6 * second;
        this.measure(0, offsets[0][0]);
      }
      this.now = start;
      return this;
    }

    advance(seconds) {
      this.now += seconds * second;
      for (const phone of this.phones) {
        const until = phone.state?.until;
        if (until != null && until <= this.now) {
          phone.stop(until);
          this.logs[phone.slot].unshift({ time: until, title: "Reîncercări oprite",
            detail: "Au trecut 120 s. Telefonul poate relua aceeași alertă." });
        }
      }
    }

    // Nu modificăm starea unui telefon când operatorul preia cazul.
    // Exclusiv răspunsul Mesh la pachetul acelui telefon poate confirma preluarea.
    async exchange(slot) {
      const phone = this.phones[slot];
      const packet = phone.outgoing();
      if (!packet || !this.online) return;
      const known = this.entry(slot);
      const reply = await this.desk.receive(slot, packet);
      if (!reply) throw new Error("Mesaj refuzat de stație");
      if (!known) {
        const origin = this.origin(slot);
        this.log(slot, "Alertă primită la dispecerat", origin
          ? "Măsurare la " + clock(origin.at) + " · " + location(origin) + " · " + accuracy(origin)
          : "Doar reperul declarat. Lipsesc coordonatele.");
      }
      this.advance(1);
      if (await phone.confirm(reply)) {
        const taken = phone.state.taken !== null;
        this.log(slot, (taken ? "Preluare" : "Primire") + " confirmată pe " + letters[slot],
          "După " + age(this.now - phone.state.sent) + " de la SOS" +
          (taken ? " · " + age(this.now - this.entry(slot).taken) + " de la preluare" : ""));
      }
    }

    async take(slot) {
      const c = this.entry(slot);
      if (!c || c.taken !== null) return;
      this.advance(1);
      if (!this.desk.take(c.id, slot)) return;
      this.log(slot, "Caz preluat de operator", "Reacție după " + age(this.now - c.received) + " de la primire.");
      await this.exchange(slot);
      if (this.phone(slot).taken !== null) return "Preluarea a fost confirmată pe telefonul " + letters[slot] + ".";
      return this.phone(slot).until === null ? "Preluat la stație. Reia alerta pe telefonul " + letters[slot] + "."
        : "Preluat la stație. Telefonul așteaptă reconectarea.";
    }

    async reconnect() {
      this.advance(1);
      this.online = !this.online;
      for (const slot of [0, 1]) {
        this.log(slot, this.online ? "Releu reconectat" : "Releu întrerupt",
          this.online ? "Se reîncearcă alertele active." : "Confirmările rămân la stație.");
        await this.exchange(slot);
      }
      if (!this.online) return "Releu oprit. Poți prelua un caz la dispecerat.";
      const count = this.pending.length;
      for (const packet of this.pending.splice(0)) this.deliver(packet);
      return count ? "Releu reconectat. Rapoarte procesate din coadă · " + count : "Releu reconectat. Verifică ambele telefoane.";
    }

    async resume(slot) {
      this.advance(1);
      this.phones[slot].resume();
      this.log(slot, "Aceeași alertă reluată", "Identificatorul și ora trimiterii rămân neschimbate.");
      await this.exchange(slot);
      return "Telefon " + letters[slot] + " · aceeași alertă, o nouă încercare.";
    }

    // Canal inventat pentru machetă. Nicio poziție suplimentară nu intră în Mesh.
    measure(slot, [x, y, radius], at = this.now - 2 * second) {
      const item = { slot, id: this.entry(slot).id, x, y, radius, at };
      if (this.online) return this.deliver(item);
      this.pending.push(item);
      return "Releu oprit. Rapoarte în așteptare · " + this.pending.length;
    }

    deliver(item) {
      const { slot, id, at } = item;
      if (id !== this.entry(slot)?.id) return;
      const last = this.latest(slot) || this.origin(slot);
      const detail = "Măsurare la " + clock(at) + " · " + location(item) + " · " + accuracy(item);
      if (at <= (last?.at ?? this.phone(slot).sent)) {
        this.log(slot, "Raport întârziat ignorat", detail);
        return "Raportul de la " + clock(at) + " este mai vechi. Poziția afișată se păstrează.";
      }
      this.reports[slot].push({ ...item, received: this.now });
      this.log(slot, "Poziție simulată primită", detail);
      return "Poziție simulată primită la " + clock(this.now) + ".";
    }

    simulate(slot, action) {
      if (action === "old") {
        this.advance(180);
        return "Au trecut 3 minute. Verifică vechimea și starea telefoanelor.";
      }
      this.advance(5);
      if (action === "late") {
        const at = (this.latest(slot)?.at ?? this.origin(slot)?.at ?? this.phone(slot).sent) - second;
        return this.measure(slot, [6, 14, 3], at);
      }
      if (action === "same") {
        const { x, y } = this.origin(slot);
        return this.measure(slot, [x, y, 8]);
      }
      const next = offsets[slot][++this.steps[slot] % offsets[slot].length];
      return this.measure(slot, action === "uncertain" ? [next[0], next[1], null] : next);
    }
  }

  return { Round, clock, age, location, accuracy, letters };
})();
