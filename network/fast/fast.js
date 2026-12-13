"use strict";

globalThis.FastBLE = (() => {
  const capacity = 32; // Pe slot, ca în serviciul IP.
  const valid = packet => typeof packet === "string" && packet.length === 64 &&
    /^[A-Za-z0-9+/]{62}==$/.test(packet);

  // Desk.receive întoarce doar pachetul. Identificăm cazul din răspunsul
  // autentificat, inclusiv când IP a înregistrat deja alerta.
  async function readReply(desk, slot, packet) {
    if (!valid(packet)) return null;
    const bytes = Uint8Array.from(atob(packet), c => c.charCodeAt(0));
    const algorithm = {
      name: "AES-GCM", iv: bytes.subarray(0, 12),
      additionalData: new TextEncoder().encode("v1/reply/" + slot)
    };
    try {
      const data = new Uint8Array(await crypto.subtle.decrypt(
        algorithm, await desk.keys[slot], bytes.subarray(12)
      ));
      if (data[17] > 1) return null;
      const token = btoa(String.fromCharCode(...data.subarray(0, 16)));
      const taken = data[17] === 1;
      if (data[16] === 1) return { id: token, taken };
      // O completare confirmă pachetul salvat, nu doar identificatorul SOS.
      if (data[16] !== 2) return null;
      const entry = desk.state.find(c => c.slot === slot && c.lateGeo && c.lateGeoId === token);
      return entry ? { id: entry.id, taken } : null;
    } catch {
      return null;
    }
  }

  return class FastBLE {
    #desk;
    #send;
    #routes = [new Map(), new Map()];

    constructor(desk, send) {
      this.#desk = desk;
      this.#send = send;
    }

    clear() {
      // Schimbăm și identitatea conexiunii pentru operațiile aflate în așteptare.
      for (const routes of this.#routes) routes.clear();
      this.#routes = [new Map(), new Map()];
    }

    async receive(slot, packet) {
      if ((slot !== 0 && slot !== 1) || !valid(packet)) return null;
      const routes = this.#routes[slot];
      // Erorile de salvare urmează calea obișnuită din consolă.
      const reply = await this.#desk.receive(slot, packet);
      const receipt = await readReply(this.#desk, slot, reply);
      if (!receipt || routes !== this.#routes[slot]) return null;
      const entry = this.#desk.state.find(c => c.slot === slot && c.id === receipt.id);
      if (!entry) return null;

      if (entry.taken !== null) {
        if (!Number.isSafeInteger(entry.taken)) return null;
        routes.delete(entry.id);
        // Operatorul poate prelua cazul în timpul pregătirii primei primiri.
        if (receipt.taken) return reply;
        const fresh = await this.#takenReply(slot, entry.id, packet);
        return routes === this.#routes[slot] ? fresh ?? reply : null;
      }
      if (receipt.taken) return null;
      routes.delete(entry.id);
      routes.set(entry.id, packet);
      if (routes.size > capacity) routes.delete(routes.keys().next().value);
      return reply;
    }

    async #takenReply(slot, id, packet) {
      try {
        const reply = await this.#desk.receive(slot, packet);
        const result = await readReply(this.#desk, slot, reply);
        if (result?.taken && result.id === id) return reply;
      } catch {
        // Încercarea suplimentară nu schimbă rezultatul salvării.
      }
      return null;
    }

    async afterTake({ slot, id }) {
      if (slot !== 0 && slot !== 1) return false;
      const routes = this.#routes[slot];
      const packet = routes.get(id);
      if (!packet) return false;
      // Fișa din eveniment poate fi veche. Desk publică starea după salvare.
      const entry = this.#desk.state.find(c => c.slot === slot && c.id === id);
      if (!Number.isSafeInteger(entry?.taken)) return false;
      routes.delete(id);
      const reply = await this.#takenReply(slot, id, packet);
      if (!reply || routes !== this.#routes[slot]) return false;
      try {
        const accepted = await this.#send(slot, reply);
        return accepted === true && routes === this.#routes[slot];
      } catch {
        return false; // Telefonul poate repeta cererea.
      }
    }
  };
})();
