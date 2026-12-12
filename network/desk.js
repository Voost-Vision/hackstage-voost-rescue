"use strict";

// Folosit atât de pagina operatorului, cât și de proba cu două telefoane.
globalThis.Station = class Station {
  constructor(previous, save, post, now = Date.now) {
    this.post = post;
    this.codes = previous ? previous.codes : [Mesh.newCode(0), Mesh.newCode(1)];
    this.desk = new Mesh.Desk(this.codes, previous ? previous.cases : [], cases => {
      save({ codes: this.codes, cases });
    }, now);
    if (!previous) save({ codes: this.codes, cases: [] });
    this.refresh = true;
  }

  take(entry) {
    if (!this.desk.take(entry.id, entry.slot)) return false;
    this.refresh = true;
    return true;
  }

  // Un singur schimb activ. La revenire cerem din nou toate pachetele, chiar
  // dacă operatorul a preluat un caz când nu exista legătură cu serviciul.
  async sync() {
    const action = this.refresh ? "refresh" : "poll";
    this.refresh = false;
    try {
      const pending = await this.post(action, {});
      const answers = {};
      for (const { ticket, slot, packet } of pending) {
        answers[ticket] = await this.desk.receive(slot, packet);
        if (this.refresh) return; // Preluare în timpul procesării.
      }
      if (pending.length) await this.post("poll", answers);
    } catch (error) {
      this.refresh = true;
      throw error;
    }
  }

  async reset() {
    await this.post("reset", {});
  }
};
