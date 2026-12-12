"use strict";

// Same endpoints on the phones and in the local simulator. Only the transport varies.
globalThis.Mesh = (() => {
  const places = ["Arcul de Mentă", "Scena Licurici", "Podul Indigo"];
  const reasons = ["Mă simt rău", "M-am rătăcit", "Am nevoie de sprijin"];
  // A 64 m fictional square around each landmark. Coordinates are relative
  // to that landmark, never latitude/longitude or readings from a sensor.
  const fixes = ["Doar reperul", "±4 m · veche de 5 s", "±24 m · veche de 40 s", "±65 m · veche de 5 min"];
  const cell = n => Number.isInteger(n) && n >= 0 && n < 32;
  function validPoint(point) {
    return point && Number.isInteger(point.quality) && point.quality >= 1 && point.quality <= 3 &&
      cell(point.x) && cell(point.y);
  }
  function locationLabel({ point }) {
    if (!validPoint(point)) return "Doar reperul · fără poziție suplimentară.";
    const east = 2 * (point.x - 16), north = 2 * (16 - point.y);
    const axes = [east && Math.abs(east) + (east > 0 ? " m est" : " m vest"),
      north && Math.abs(north) + (north > 0 ? " m nord" : " m sud")].filter(Boolean);
    return "Poziție fictivă · " + (axes.join(", ") || "la reper") + " · " +
      fixes[point.quality] + " la trimitere";
  }
  const windowMs = 120000;
  const bytes = n => crypto.getRandomValues(new Uint8Array(n));
  const encode = value => btoa(String.fromCharCode(...value));
  const text = value => new TextEncoder().encode(value);

  // The slot and a check digit make setup errors visible before sending.
  function checkDigit(digits) {
    return [...digits].reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10;
  }

  function newCode(slot) {
    let code = String(slot + 1);
    while (code.length < 15) {
      const n = bytes(1)[0];
      if (n < 250) code += n % 10;
    }
    return code + checkDigit(code);
  }

  function slotOf(code) {
    if (!/^[12]\d{15}$/.test(code) || Number(code[15]) !== checkDigit(code.slice(0, 15))) {
      throw new Error("Verifică cele 16 cifre de la dispecerat.");
    }
    return Number(code[0]) - 1;
  }

  async function keyFor(code) {
    const base = await crypto.subtle.importKey("raw", text(code), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({
      name: "PBKDF2", hash: "SHA-256", salt: text("voost/exercitiu/1"), iterations: 210000
    }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }

  // Both directions use 16 bytes of case ID and two bytes of data. Bind direction
  // and slot to the authentication tag. Never send the code or ID in clear text.
  function cipher(iv, direction, slot) {
    return { name: "AES-GCM", iv, additionalData: text("v1/" + direction + "/" + slot) };
  }

  async function seal(key, direction, slot, payload) {
    const iv = bytes(12);
    const encrypted = await crypto.subtle.encrypt(cipher(iv, direction, slot), key, payload);
    return encode([...iv, ...new Uint8Array(encrypted)]);
  }

  async function open(key, direction, slot, packet) {
    if (typeof packet !== "string" || !/^[A-Za-z0-9+/]{62}==$/.test(packet)) return null;
    const data = Uint8Array.from(atob(packet), c => c.charCodeAt(0));
    try {
      return new Uint8Array(await crypto.subtle.decrypt(
        cipher(data.slice(0, 12), direction, slot), key, data.slice(12)
      ));
    } catch {
      return null;
    }
  }

  // Save before making a change visible or releasing a reply to the transport.
  class Endpoint {
    constructor(state, save, now) {
      this.state = state;
      this.save = save;
      this.now = now;
    }

    commit(state) {
      this.save(state);
      this.state = state;
    }
  }

  class Phone extends Endpoint {
    constructor(code, previous = null, save = () => {}, now = Date.now) {
      super(previous, save, now);
      this.slot = slotOf(code);
      this.key = keyFor(code);
    }

    async send(place, reason, point = null) {
      if (this.state || !Number.isInteger(place) || !places[place] ||
          !Number.isInteger(reason) || !reasons[reason] || (point !== null && !validPoint(point))) return false;
      const sent = this.now();
      const id = bytes(16);
      const position = point && { x: point.x, y: point.y, quality: point.quality };
      // Low two bits keep the original place/reason. Twelve spare bits carry
      // the quality preset and two five-bit grid coordinates within the tag.
      const a = position ? place | (position.quality << 2) | ((position.x & 15) << 4) : place;
      const b = position ? reason | ((position.x >>> 4) << 2) | (position.y << 3) : reason;
      const packet = await seal(await this.key, "alert", this.slot, new Uint8Array([...id, a, b]));
      if (this.state) return false;
      this.commit({
        id: encode(id), place, reason, point: position, packet, sent, until: sent + windowMs,
        received: null, taken: null, stops: []
      });
      return true;
    }

    stop(at = this.now()) {
      const s = this.state;
      if (!s || s.until === null) return;
      const stop = { at: Math.min(at, s.until), received: s.received !== null };
      this.commit({ ...s, until: null, stops: [...s.stops, stop] });
    }

    resume() {
      const s = this.state;
      if (s && s.taken === null && s.until === null) {
        this.commit({ ...s, until: this.now() + windowMs });
      }
    }

    outgoing() {
      const s = this.state;
      if (!s || s.until === null) return null;
      if (this.now() < s.until) return s.packet;
      this.stop(s.until);
      return null;
    }

    async confirm(packet, authenticated) {
      const data = await open(await this.key, "reply", this.slot, packet);
      const s = this.state;
      if (!s || !data || encode(data.slice(0, 16)) !== s.id || data[16] !== 1 || data[17] > 1) return false;
      // A repeated receipt can validate the current route after a reconnect.
      // This is independent of whether the participant learns anything new.
      const now = this.now();
      const elapsed = s.until !== null && now >= s.until;
      if (s.until !== null && !elapsed) authenticated?.();
      if (s.taken !== null || (s.received !== null && !data[17])) return false;
      // A late reply can add evidence even after local retries have stopped.
      // Record what was known at the deadline, even when a delayed callback
      // reaches us before the timer. Publish both observations atomically.
      const stops = elapsed ? [...s.stops, { at: s.until, received: s.received !== null }] : s.stops;
      this.commit({
        ...s, stops, received: s.received ?? now, taken: data[17] ? now : null,
        until: elapsed || data[17] ? null : s.until
      });
      return true;
    }
  }

  class Desk extends Endpoint {
    constructor(codes, previous = [], save = () => {}, now = Date.now) {
      super(previous, save, now);
      this.keys = codes.map((code, slot) => {
        if (slotOf(code) !== slot) throw new Error("Cod pentru alt telefon");
        return keyFor(code);
      });
    }

    async receive(slot, packet) {
      const key = await this.keys[slot];
      if (!key) return null;
      const data = await open(key, "alert", slot, packet);
      if (!data) return null;
      const place = data[16] & 3, reason = data[17] & 3;
      const quality = (data[16] >>> 2) & 3;
      const x = (data[16] >>> 4) | ((data[17] & 4) << 2), y = data[17] >>> 3;
      if (!places[place] || !reasons[reason] || (!quality && (x || y))) return null;
      const point = quality ? { x, y, quality } : null;
      const id = encode(data.slice(0, 16));
      let entry = this.state.find(c => c.id === id && c.slot === slot);
      if (!entry) {
        entry = { id, slot, place, reason, point, received: this.now(), taken: null };
        this.commit([...this.state, entry]);
      }
      // A new authenticated snapshot answers each retry, including after a lost reply.
      return seal(key, "reply", slot, new Uint8Array([...data.slice(0, 16), 1, Number(entry.taken !== null)]));
    }

    take(id, slot) {
      const c = this.state.find(item => item.id === id && item.slot === slot);
      if (!c || c.taken !== null) return false;
      const taken = this.now();
      this.commit(this.state.map(item => item === c ? { ...c, taken } : item));
      return true;
    }
  }

  return { Phone, Desk, places, reasons, fixes, locationLabel, newCode, slotOf, windowMs };
})();
