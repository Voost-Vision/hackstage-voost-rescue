"use strict";

globalThis.MeshLab = (() => {
  const { sources, station, configuration, network, wave, advance, random } = LabNetwork;
  const { Phone, Desk, newCode } = Mesh;

  function initialState() {
    return {
      version: 1, time: 0, scenario: "chain", config: configuration("chain"), loss: 0, seed: 42, stream: { seed: 42 },
      codes: [newCode(0), newCode(1)], phones: [null, null], cases: [], log: [],
      flows: sources.map(() => ({
        out: null, reply: null, receipts: {}, attempts: 0, lost: 0, arrivals: 0,
      })),
    };
  }

  class Experiment {
    constructor(state = initialState()) {
      if (state.version !== 1) throw new Error("Versiune necunoscută");
      this.state = state;
      const now = () => state.time * 1000;
      this.phones = state.codes.map((code, slot) => new Phone(
        code, state.phones[slot], value => { state.phones[slot] = value; }, now
      ));
      this.desk = new Desk(state.codes, state.cases, value => { state.cases = value; }, now);
    }

    log(slot, message, path = [], lost = false) {
      const { time, log } = this.state;
      log.unshift({ slot, time, message, path, lost });
      if (log.length > 150) log.pop();
    }

    scenario(name) {
      if (!Object.hasOwn(LabNetwork.scenarios, name)) throw new Error("Scenariu necunoscut");
      this.state.scenario = name;
      this.state.config = configuration(name);
      this.log(null, LabNetwork.scenarios[name]);
    }

    conditions(loss, seed) {
      if (!Number.isInteger(loss) || loss < 0 || loss > 100 ||
          !Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
        throw new RangeError("Pierdere 0–100%, seed întreg 0–4294967295.");
      }
      const state = this.state;
      if (state.seed !== seed) state.stream.seed = seed;
      state.seed = seed;
      state.loss = loss;
      this.log(null, "Pierdere " + loss + "% · seed " + seed);
    }

    async send(slot) {
      // Same fictional landmark on both phones. Relays only carry a sealed packet.
      if (!await this.phones[slot].send(0, slot)) return false;
      this.state.flows[slot].out = wave(sources[slot], this.phones[slot].outgoing());
      this.log(slot, "Alertă creată pe telefon");
      return true;
    }

    async take(slot) {
      const entry = this.state.cases.find(item => item.slot === slot);
      if (!entry || !this.desk.take(entry.id, slot)) return false;
      // Re-read the cached envelope locally to sign the desk's new status.
      const flow = this.state.flows[slot];
      const reply = await this.desk.receive(slot, flow.envelope);
      flow.reply = wave(station, reply);
      this.log(slot, "Operatorul a preluat cazul");
      return true;
    }

    resume(slot) {
      const phone = this.phones[slot];
      if (!phone.state || phone.state.until !== null || phone.state.taken !== null) return false;
      phone.resume();
      const flow = this.state.flows[slot];
      flow.out ??= wave(sources[slot], phone.outgoing());
      // Relays retain their copies during the pause. Reopen only the final
      // hops to the desk, without accumulating duplicate relay branches.
      for (const copy of flow.out.copies) {
        copy.sent = copy.sent.filter(hop => hop.to !== station);
      }
      this.log(slot, "Reluare cu aceeași alertă");
      return true;
    }

    async step() {
      const s = this.state;
      s.time++;
      for (const [slot, phone] of this.phones.entries()) {
        const wasActive = phone.state?.until != null;
        if (!phone.outgoing()) {
          if (wasActive) this.log(slot, "Fereastră închisă · poți relua");
          continue;
        }
        const graph = network(s.config, sources[slot]);
        const flow = s.flows[slot];
        // Freeze both directions before advancing, so a new reply starts next tick.
        const { out, reply } = flow;
        if (out) await this.transfer(slot, graph, out, "alert");
        if (reply) {
          const entry = s.cases.find(item => item.slot === slot);
          await this.transfer(slot, graph, reply, entry.taken === null ? "received" : "taken");
        }
      }
    }

    async transfer(slot, graph, batch, kind) {
      const flow = this.state.flows[slot];
      const outbound = kind === "alert";
      const label = { alert: "Alertă", received: "Primire", taken: "Preluare" }[kind];
      const target = outbound ? station : sources[slot];
      const events = advance(batch, graph, target, () => {
        flow.attempts++;
        return random(this.state.stream) * 100 < this.state.loss ? "lost" : "sent";
      });
      for (const { path, result } of events) {
        if (result === "lost") {
          flow.lost++;
          this.log(slot, label + " · ultimul salt pierdut", path, true);
        } else if (result === "forwarded") {
          this.log(slot, label + " · copie la releu", path);
        } else if (outbound) {
          const packet = await this.desk.receive(slot, batch.packet);
          if (!packet) throw new Error("Pachet de alertă respins");
          flow.arrivals++;
          flow.envelope = batch.packet;
          flow.receipts.alert ??= path;
          flow.reply ??= wave(station, packet);
          this.log(slot, flow.arrivals === 1 ? "Primire la dispecerat" : "Copie · același caz", path);
        } else if (await this.phones[slot].confirm(batch.packet)) {
          flow.receipts[kind] = path;
          flow.out = null;
          flow.reply = null;
          this.log(slot, label + " confirmată pe telefon", path);
        } else {
          this.log(slot, label + " · copie ignorată", path);
        }
      }
    }
  }

  return { Experiment };
})();
