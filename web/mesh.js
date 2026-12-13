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
  function checkedFix(fix) {
    if (!fix || typeof fix !== "object" || Array.isArray(fix)) return null;
    const { lat, lon, accuracy, ageMs } = fix;
    if (!Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180 ||
        !Number.isFinite(accuracy) || accuracy <= 0 ||
        !Number.isFinite(ageMs) || ageMs < 0 || ageMs > 30000) return null;
    return { lat, lon, accuracy, ageMs };
  }
  function locationLabel({ place, point, geo, lateGeo }) {
    if (place === null) {
      if (geo === null && checkedFix(lateGeo) && validDelay(lateGeo.delayMs)) {
        const delay = lateGeo.delayMs < 1000 ? "sub 1 s" : (lateGeo.delayMs / 1000).toString().replace(".", ",") + " s";
        return "Poziție după SOS · întârziere " + delay + " · " + lateGeo.lat.toFixed(6) + ", " + lateGeo.lon.toFixed(6) +
          " · ±" + Math.ceil(lateGeo.accuracy) + " m · veche de " + Math.ceil(lateGeo.ageMs / 1000) + " s la completare";
      }
      const fix = checkedFix(geo);
      if (!fix) return "Poziție indisponibilă la SOS.";
      return "Poziție aproximativă la SOS · " + fix.lat.toFixed(6) + ", " + fix.lon.toFixed(6) +
        " · ±" + Math.ceil(fix.accuracy) + " m · veche de " + Math.ceil(fix.ageMs / 1000) + " s la trimitere";
    }
    if (!validPoint(point)) return "Doar reperul · fără poziție suplimentară.";
    const east = 2 * (point.x - 16), north = 2 * (16 - point.y);
    const axes = [east && Math.abs(east) + (east > 0 ? " m est" : " m vest"),
      north && Math.abs(north) + (north > 0 ? " m nord" : " m sud")].filter(Boolean);
    return "Poziție fictivă · " + (axes.join(", ") || "la reper") + " · " +
      fixes[point.quality] + " la trimitere";
  }
  const windowMs = 120000;
  const lateGeoWindowMs = 30000;
  const lateGeoBurst = 30;
  const lateGeoRetryMs = 1500;
  const inWindow = (ms, duration) => Number.isInteger(ms) && ms >= 0 && ms < duration;
  const validDelay = ms => inWindow(ms, lateGeoWindowMs);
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

  function keysFor(code) {
    const base = crypto.subtle.importKey("raw", text(code), "PBKDF2", false, ["deriveKey"]);
    const derive = async (salt, algorithm, usages) => crypto.subtle.deriveKey({
      name: "PBKDF2", hash: "SHA-256", salt: text(salt), iterations: 210000
    }, await base, algorithm, false, usages);

    // Both endpoints reconstruct an opaque 16-byte ID from 128 random bits.
    // Only the IV and four random bytes enter the MAC, never the fix or reason.
    let macKey;
    async function geoId(iv, data) {
      macKey ??= derive("voost/exercitiu/1/geo-id", { name: "HMAC", hash: "SHA-256", length: 256 }, ["sign"]);
      const seed = new Uint8Array([...iv, ...data.subarray(0, 4)]);
      return new Uint8Array(await crypto.subtle.sign("HMAC", await macKey, seed), 0, 16);
    }
    const aes = salt => derive(salt, { name: "AES-GCM", length: 256 }, ["encrypt", "decrypt"]);
    let lateKey;
    return {
      key: aes("voost/exercitiu/1"),
      lateKey: () => lateKey ??= aes("voost/exercitiu/1/late-geo"),
      geoId
    };
  }

  // A separate authenticated domain makes old stations reject geo packets.
  // Both kinds of alert use the original reply format, including FastBLE.
  function cipher(iv, direction, slot) {
    return { name: "AES-GCM", iv, additionalData: text("v1/" + direction + "/" + slot) };
  }

  async function seal(key, direction, slot, payload, iv = bytes(12)) {
    const encrypted = await crypto.subtle.encrypt(cipher(iv, direction, slot), key, payload);
    return encode([...iv, ...new Uint8Array(encrypted)]);
  }

  function decode(packet) {
    // With two padding characters, the final Base64 digit has only two useful bits.
    if (typeof packet !== "string" || !/^[A-Za-z0-9+/]{61}[AQgw]==$/.test(packet)) return null;
    return Uint8Array.from(atob(packet), c => c.charCodeAt(0));
  }

  async function open(key, direction, slot, data) {
    if (!data) return null;
    try {
      return new Uint8Array(await crypto.subtle.decrypt(
        cipher(data.slice(0, 12), direction, slot), key, data.slice(12)
      ));
    } catch {
      return null;
    }
  }

  // The receipt for a supplement identifies the exact authenticated frame.
  // The phone may persist this digest, never the frame itself.
  async function lateId(raw) {
    return new Uint8Array(await crypto.subtle.digest("SHA-256", raw), 0, 16);
  }

  // Big-endian: 4 random bytes (delay in ms for a supplement), two signed microdegree coordinates, age
  // in ms, then 30 bits of radius in decimetres and 2 bits of reason.
  function packGeo(reason, fix, delayMs = null) {
    const data = new Uint8Array(18);
    const view = new DataView(data.buffer);
    if (delayMs === null) data.set(bytes(4));
    else view.setUint32(0, delayMs);
    view.setUint32(14, reason); // All location fields zero means unavailable.
    if (!fix) return data;
    // Half a microdegree on each axis moves the centre by less than 0.1 m.
    const radius = Math.ceil(fix.accuracy * 10) + 1;
    if (radius > 0x3fffffff) return data;
    view.setInt32(4, Math.round(fix.lat * 1e6));
    view.setInt32(8, Math.round(fix.lon * 1e6));
    view.setUint16(12, Math.ceil(fix.ageMs));
    view.setUint32(14, radius * 4 + reason);
    return data;
  }

  function readGeo(data) {
    const view = new DataView(data.buffer);
    const lat = view.getInt32(4) / 1e6, lon = view.getInt32(8) / 1e6;
    const ageMs = view.getUint16(12);
    const flags = view.getUint32(14), reason = flags & 3, radius = flags >>> 2;
    if (!reasons[reason]) return null;
    let geo = null;
    if (radius) {
      geo = checkedFix({ lat, lon, accuracy: radius / 10, ageMs });
      if (radius < 2 || !geo) return null;
    } else if (lat || lon || ageMs) return null;
    return { place: null, reason, point: null, geo };
  }

  function readLandmark(data) {
    const place = data[16] & 3, reason = data[17] & 3;
    const quality = (data[16] >>> 2) & 3;
    const x = (data[16] >>> 4) | ((data[17] & 4) << 2), y = data[17] >>> 3;
    if (!places[place] || !reasons[reason] || (!quality && (x || y))) return null;
    return { place, reason, point: quality ? { x, y, quality } : null };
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
    #geoId;
    #lateKey;
    // Neither the foreground session nor the supplementary frame is restored.
    #late = null;
    #lateEpoch = 0;

    constructor(code, previous = null, save = () => {}, now = Date.now) {
      super(previous, save, now);
      this.slot = slotOf(code);
      const keys = keysFor(code);
      this.key = keys.key;
      this.#geoId = keys.geoId;
      this.#lateKey = keys.lateKey;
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
      return this.#start(sent, id, packet, { place, reason, point: position });
    }

    async sendGeo(reason, fix, options) {
      if (this.state || !Number.isInteger(reason) || !reasons[reason]) return false;
      const sent = this.now();
      const start = globalThis.performance?.now();
      const epoch = this.#lateEpoch;
      const iv = bytes(12);
      const data = packGeo(reason, checkedFix(fix));
      const fields = readGeo(data);
      const allowLate = options?.allowLateGeo === true && !fields.geo;
      const id = await this.#geoId(iv, data);
      const packet = await seal(await this.key, "geo", this.slot, data, iv);
      if (!this.#start(sent, id, packet, fields)) return false;
      // stopLateGeo can also run while the original SOS is being sealed.
      if (allowLate && epoch === this.#lateEpoch) {
        this.#late = { start, tick: 0, remaining: lateGeoBurst };
      }
      return true;
    }

    get lateGeoUntil() {
      if (!this.#late) return null;
      // Only a fully sealed point can outlive the search. Both clocks
      // start at the original SOS, even when the operator has taken it.
      const duration = this.#late.packet ? windowMs : lateGeoWindowMs;
      if (!inWindow(this.now() - this.state.sent, duration) ||
          globalThis.performance?.now() - this.#late.start >= duration) {
        this.stopLateGeo();
        return null;
      }
      return this.state.sent + duration;
    }

    stopLateGeo() {
      this.#lateEpoch++;
      this.#late = null;
    }

    async addLateGeo(fix) {
      if (this.lateGeoUntil === null || this.#late.busy || this.#late.packet) return false;
      const late = this.#late, s = this.state;
      const ready = this.now(), delay = ready - s.sent;
      if (!validDelay(delay)) return false;
      const data = packGeo(s.reason, checkedFix(fix), delay);
      if (!readGeo(data)?.geo) return false;
      late.busy = true;
      try {
        const packet = await seal(await this.#lateKey(), "late-geo/" + s.id, this.slot, data);
        const lateGeoId = encode(await lateId(decode(packet)));
        if (this.lateGeoUntil === null || late !== this.#late) return false;
        // A receipt or a take may have arrived while sealing the frame.
        this.commit({ ...this.state, lateGeoReady: ready, lateGeoId });
        late.packet = packet;
        return true;
      } finally {
        late.busy = false;
      }
    }

    #start(sent, id, packet, fields) {
      if (this.state) return false;
      this.commit({
        id: encode(id), ...fields, packet, sent, until: sent + windowMs,
        received: null, taken: null, stops: []
      });
      return true;
    }

    stop(at = this.now()) {
      this.stopLateGeo();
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

    outgoing({ canSendLateGeo = true } = {}) {
      const s = this.state;
      if (!s) return null;
      const now = this.now();
      if (s.until !== null && now >= s.until) {
        this.stop(s.until);
        return null;
      }
      // Never compete with an unconfirmed SOS. Keep polling the base case
      // even if an older station ignores every supplementary frame.
      if (this.lateGeoUntil !== null && s.received !== null && this.#late.packet) {
        const late = this.#late;
        // Link changes can use a burst, but cannot spend future retries.
        // Refill one attempt per regular tick, at most 30 in reserve.
        const tick = Math.floor((now - s.sent) / lateGeoRetryMs);
        if (tick > late.tick) {
          late.remaining = Math.min(lateGeoBurst, late.remaining + tick - late.tick);
          late.tick = tick;
        }
        if (canSendLateGeo && late.remaining > 0 && (s.taken !== null || !late.baseNext)) {
          late.remaining--;
          late.baseNext = true;
          return late.packet;
        }
        // A lost link also ends this alternation. On reconnect the pending
        // point goes first, with the original deadline and remaining attempts.
        late.baseNext = false;
      }
      return s.until === null ? null : s.packet;
    }

    async confirm(packet, authenticated) {
      const data = await open(await this.key, "reply", this.slot, decode(packet));
      const s = this.state;
      if (!s || !data || data[17] > 1) return false;
      const late = data[16] === 2;
      if ((!late && data[16] !== 1) || encode(data.slice(0, 16)) !== (late ? s.lateGeoId : s.id)) return false;
      if (late && (s.received === null || s.lateGeoReady == null)) return false;
      // A repeated receipt can validate the current route after a reconnect.
      // This is independent of whether the participant learns anything new.
      const now = this.now();
      const elapsed = s.until !== null && now >= s.until;
      if ((s.until !== null && !elapsed) || this.lateGeoUntil !== null) authenticated?.();
      const newFix = late && s.lateGeoConfirmed == null;
      if (!newFix && s.received !== null && (s.taken !== null || !data[17])) return false;
      // A late reply can add evidence even after local retries have stopped.
      // Record what was known at the deadline, even when a delayed callback
      // reaches us before the timer. Publish both observations atomically.
      const stops = elapsed ? [...s.stops, { at: s.until, received: s.received !== null }] : s.stops;
      this.commit({
        ...s, stops, received: s.received ?? now, taken: s.taken ?? (data[17] ? now : null),
        ...(newFix ? { lateGeoConfirmed: now } : {}),
        until: elapsed || data[17] ? null : s.until
      });
      if (newFix) this.stopLateGeo();
      return true;
    }
  }

  class Desk extends Endpoint {
    #geoIds;
    #lateKeys;

    constructor(codes, previous = [], save = () => {}, now = Date.now) {
      super(previous, save, now);
      const pairs = codes.map((code, slot) => {
        if (slotOf(code) !== slot) throw new Error("Cod pentru alt telefon");
        return keysFor(code);
      });
      this.keys = pairs.map(pair => pair.key);
      this.#geoIds = pairs.map(pair => pair.geoId);
      this.#lateKeys = pairs.map(pair => pair.lateKey);
    }

    async receive(slot, packet) {
      const raw = decode(packet);
      if (!raw || (slot !== 0 && slot !== 1)) return null;
      const previous = this.state;
      const key = await this.keys[slot];
      if (!key) return null;
      const landmark = await open(key, "alert", slot, raw);
      const data = landmark ?? await open(key, "geo", slot, raw);
      if (!data) return this.#receiveLate(slot, raw, previous);
      const fields = landmark ? readLandmark(data) : readGeo(data);
      if (!fields) return null;
      const idBytes = landmark ? data.subarray(0, 16) : await this.#geoIds[slot](raw.subarray(0, 12), data);
      const id = encode(idBytes);
      let entry = this.state.find(c => c.id === id && c.slot === slot);
      if (!entry) {
        entry = { id, slot, ...fields, received: this.now(), taken: null };
        this.commit([...this.state, entry]);
      }
      // A new authenticated snapshot answers each retry, including after a lost reply.
      return seal(key, "reply", slot, new Uint8Array([...idBytes, 1, Number(entry.taken !== null)]));
    }

    async #receiveLate(slot, raw, previous) {
      const token = await lateId(raw);
      const lateGeoId = encode(token);
      // Authenticate the full case ID without exposing it in the IV. Only
      // recent empty cases or an exact retry need a decryption attempt.
      for (const c of previous) {
        if (c.slot !== slot || c.place !== null || c.geo !== null) continue;
        if (c.lateGeo ? c.lateGeoId !== lateGeoId : !inWindow(this.now() - c.received, windowMs)) continue;
        const data = await open(await this.#lateKeys[slot](), "late-geo/" + c.id, slot, raw);
        if (!data) continue;
        const fields = readGeo(data), delayMs = new DataView(data.buffer).getUint32(0);
        if (!fields?.geo || fields.reason !== c.reason || !validDelay(delayMs)) return null;
        // Re-read after the awaits. A parallel duplicate or an operator may
        // already have committed a change. Save before emitting any proof.
        const entry = this.state.find(item => item.slot === slot && item.id === c.id);
        if (!entry || entry.place !== null || entry.geo !== null) return null;
        if (entry.lateGeo) {
          if (entry.lateGeoId !== lateGeoId) return null;
        } else {
          if (!inWindow(this.now() - entry.received, windowMs)) return null;
          const updated = { ...entry, lateGeo: { ...fields.geo, delayMs }, lateGeoId };
          this.commit(this.state.map(item => item === entry ? updated : item));
        }
        return seal(await this.keys[slot], "reply", slot, new Uint8Array([...token, 2, Number(entry.taken !== null)]));
      }
      return null;
    }

    take(id, slot) {
      const c = this.state.find(item => item.id === id && item.slot === slot);
      if (!c || c.taken !== null) return false;
      const taken = this.now();
      this.commit(this.state.map(item => item === c ? { ...c, taken } : item));
      return true;
    }
  }

  return { Phone, Desk, places, reasons, fixes, locationLabel, validGeo: fix => !!checkedFix(fix), newCode, slotOf,
    windowMs, lateGeoWindowMs };
})();
