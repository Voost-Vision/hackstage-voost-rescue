"use strict";

// Cronometrul de exercițiu avansează la comenzi. Toate orele aparțin aceleiași
// runde fictive. Ora SOS vine de la telefonul simulat, nu din pachetul Mesh.
globalThis.Panorama = (() => {
  const events = [
    { place: 0, reason: 0, x: 494, y: 382, point: { x: 29, y: 16, quality: 1 } },
    { place: 2, reason: 1, x: 1205, y: 333, point: null }
  ];
  const reports = [
    { name: "Aleea Felinarelor", x: 865, y: 519, accuracy: 8 },
    { name: "Fântâna Azur", x: 977, y: 355, accuracy: 15, side: "below" },
    { name: "Piața Gustului", x: 588, y: 168, accuracy: null },
    { name: "Poarta de Sud", x: 775, y: 642, accuracy: 12 },
    { name: "Scena Mareei", x: 1377, y: 574, accuracy: 17, side: "reverse" }
  ];
  const start = (21 * 3600 + 14 * 60 + 8) * 1000;
  const oldAfter = 60000;

  function clock(ms) {
    return new Date(ms).toISOString().slice(11, 19);
  }

  function age(ms) {
    const s = Math.floor(ms / 1000);
    return s < 60 ? s + " s" : Math.floor(s / 60) + " min" + (s % 60 ? " " + s % 60 + " s" : "");
  }

  class Exercise {
    constructor() {
      this.time = start;
      const now = () => this.time;
      // Doar traseul e înlocuit cu o legătură în memorie, ca în simularea locală.
      this.station = new Station(null, () => {}, () => {
        throw new Error("Stația de exercițiu nu are serviciu IP.");
      }, now);
      this.phones = this.station.codes.map(code => new Mesh.Phone(code, null, () => {}, now));
      this.connected = true;
      this.latest = [null, null];
      this.pending = [[], []];
      this.next = [1, 4];
    }

    async begin() {
      for (const [slot, phone] of this.phones.entries()) {
        const { place, reason, point } = events[slot];
        this.time = start + slot * 14000;
        await phone.send(place, reason, point);
        this.time += 2000;
        const reply = await this.station.desk.receive(slot, phone.outgoing());
        this.time += 1000;
        if (!await phone.confirm(reply)) throw new Error("Primire neconfirmată");
      }
      this.origins = this.phones.map(({ state }, slot) => {
        const { id, sent } = state;
        const { place, point } = this.station.desk.state.find(c => c.slot === slot && c.id === id);
        // Local, la arc, o celulă Mesh de 2 m ocupă 12 unități de desen.
        const x = events[slot].x + (point ? (point.x - 16) * 12 : 0);
        const y = events[slot].y + (point ? (point.y - 16) * 12 : 0);
        return Object.freeze({ x, y, slot, id, sent, name: Mesh.places[place] });
      });
      this.time = start + 31000;
      this.receive(0, { ...reports[0], measured: this.time - 2000 });
      this.time = start + 47000;
      return this;
    }

    entry(slot) {
      const { id } = this.origins[slot];
      return this.station.desk.state.find(entry => entry.slot === slot && entry.id === id);
    }

    advance(seconds = 1) {
      this.time += seconds * 1000;
      for (const phone of this.phones) phone.outgoing(); // Încheie încercările expirate.
    }

    async retry(slot) {
      const phone = this.phones[slot];
      const packet = phone.outgoing();
      if (!this.connected || !packet) return;
      const reply = await this.station.desk.receive(slot, packet);
      await phone.confirm(reply);
    }

    async take(slot) {
      this.advance();
      if (!this.station.take(this.entry(slot))) return false;
      this.advance();
      await this.retry(slot);
      return true;
    }

    async toggle() {
      this.advance();
      this.connected = !this.connected;
      if (!this.connected) return;
      for (const slot of [0, 1]) {
        await this.retry(slot);
        for (const report of this.pending[slot]) this.receive(slot, report);
        this.pending[slot] = [];
      }
    }

    async duplicate(slot) {
      if (!this.connected) return;
      this.advance();
      const phone = this.phones[slot];
      const reply = await this.station.desk.receive(slot, phone.state.packet);
      await phone.confirm(reply);
    }

    // Rapoartele de poziție sunt mostre locale pentru interfață, în afara Mesh.
    // Ora măsurării decide ordinea. Recepția unei copii nu întinerește poziția.
    receive(slot, report) {
      if (this.latest[slot] && report.measured <= this.latest[slot].measured) return false;
      this.latest[slot] = Object.freeze({ ...report, received: this.time });
      return true;
    }

    report(slot, delayed = false) {
      const previous = this.latest[slot];
      if (delayed && !previous) return;
      const index = this.next[slot];
      const report = { ...reports[index], measured: delayed ? previous.measured - 1000 : this.time };
      if (!delayed) this.next[slot] = (index + 1) % reports.length;
      this.advance();
      if (!this.connected) {
        this.pending[slot].push(report);
        return "Poziție în așteptare. Reconectează releul pentru a o primi.";
      }
      const accepted = this.receive(slot, report);
      return accepted
        ? "Poziție primită la " + clock(this.time) + " · " + report.name + "."
        : "Mesaj din " + clock(report.measured) + " ignorat. Poziția din " + clock(previous.measured) + " este mai recentă.";
    }

    clearReports(slot) {
      this.latest[slot] = null;
      this.pending[slot] = [];
    }
  }

  return { Exercise, oldAfter, age, clock };
})();
