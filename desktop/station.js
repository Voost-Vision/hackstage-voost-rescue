"use strict";

globalThis.Station = (() => {
  const key = "voost.desktop.v1";

  function validLocation(c) {
    if (c.lateGeo != null) {
      const fix = c.lateGeo;
      return c.place === null && c.point === null && c.geo === null && Mesh.validGeo(fix) &&
        Number.isInteger(fix.ageMs) && Number.isInteger(fix.delayMs) && fix.delayMs >= 0 && fix.delayMs <= 30000;
    }
    if (c.place !== null) return Number.isInteger(c.place) && !!Mesh.places[c.place];
    if (c.point !== null) return false;
    return c.geo === null || Mesh.validGeo(c.geo);
  }

  function validate({ codes, cases }) {
    const ids = new Set();
    if (!Array.isArray(codes) || codes.length !== 2 ||
        !codes.every((code, i) => typeof code === "string" && Mesh.slotOf(code) === i) ||
        !Array.isArray(cases)) throw new Error("Configurație nevalidă");
    for (const c of cases) {
      const id = c.slot + ":" + c.id;
      if (![0, 1].includes(c.slot) || typeof c.id !== "string" || !/^[A-Za-z0-9+/]{22}==$/.test(c.id) ||
          ids.has(id) || !validLocation(c) ||
          !Number.isInteger(c.reason) || !Mesh.reasons[c.reason] ||
          !Number.isSafeInteger(c.received) || !(c.taken === null || Number.isSafeInteger(c.taken))) {
        throw new Error("Caz nevalid");
      }
      ids.add(id);
    }
  }

  // Fără spațiu de stocare, stația există doar pe durata simulării.
  return class Station {
    static key = key;
    #desk;
    #storage;
    #last;
    #closed = false;

    constructor(storage, reset = false) {
      this.#storage = storage;
      this.#last = storage?.getItem(key);
      let cases = [];
      if (reset || this.#last == null) {
        this.codes = [Mesh.newCode(0), Mesh.newCode(1)];
        this.#save(cases);
      } else {
        const saved = JSON.parse(this.#last);
        validate(saved);
        this.codes = saved.codes;
        cases = saved.cases;
      }
      this.#desk = new Mesh.Desk(this.codes, cases, next => this.#save(next));
    }

    #save(cases) {
      if (this.#closed) throw new Error("Stație închisă");
      if (!this.#storage) return;
      if (this.#storage.getItem(key) !== this.#last) {
        throw new Error("Stația s-a schimbat");
      }
      const next = JSON.stringify({ codes: this.codes, cases });
      this.#storage.setItem(key, next);
      this.#last = next;
    }

    get cases() { return this.#desk.state; }

    async receive(slot, packet) {
      if (this.#closed || (slot !== 0 && slot !== 1)) return null;
      const reply = await this.#desk.receive(slot, packet);
      return this.#closed ? null : reply;
    }

    take(id, slot) {
      return !this.#closed && this.#desk.take(id, slot);
    }

    close() {
      this.#closed = true;
    }
  };
})();
