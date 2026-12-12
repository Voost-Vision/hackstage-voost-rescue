// Laboratory only. No radio, UI or changes to the on-device protocol.
import "../../desktop/transport.js";

export const policies = {
  today: {},
  prepare: { prepare: true },
  push: { push: true },
  binary: { binary: true },
  combined: { prepare: true, push: true, binary: true },
  sparse: { prepare: true, push: true, binary: true, every: 3 },
};

export const HOLD = 2000;
export const TICK = 1500;

// t = 0 is the completed gesture. An early connection must not send an alert.
export function firstWrite(setupMs, policy, heldMs = HOLD) {
  return Math.max(0, setupMs - (policy.prepare ? heldMs : 0));
}

// Preserve the normal timer until the phone has authenticated a receipt.
export function retryPolicy({ every = 1 }) {
  let ticks = 0;
  return phone => phone.state.received === null || ++ticks % every === 0;
}

// Keep one authenticated request per active case for this exercise. Reuse
// Desk.receive to seal a fresh status only after Desk.take has saved the action.
export class Push {
  #requests = new Map();

  async receive(desk, slot, packet) {
    const count = desk.state.length;
    const reply = await desk.receive(slot, packet);
    const entry = desk.state.slice(count).find(c => c.slot === slot);
    if (reply && entry) this.#requests.set(entry, packet);
    return reply;
  }

  async take(desk, entry) {
    const packet = this.#requests.get(entry);
    if (!desk.take(entry.id, entry.slot)) return null;
    this.#requests.delete(entry);
    return packet ? desk.receive(entry.slot, packet) : null;
  }
}

// Alternative lab framing. Same 46 authenticated bytes, no Base64 on the
// simulated link. Not wire-compatible with today's peers.
function fragments(slot, packet) {
  if ((slot !== 0 && slot !== 1) || !/^[A-Za-z0-9+/]{62}==$/.test(packet)) {
    throw new Error("Cadru invalid");
  }
  const bytes = Buffer.from(packet, "base64");
  return [0, 1, 2].map(i => Uint8Array.of(slot, i, ...bytes.subarray(i * 16, (i + 1) * 16)));
}

class Assembler {
  #next = 0;
  #slot;
  #bytes = Buffer.alloc(46);

  push(view) {
    const index = view.byteLength >= 2 ? view.getUint8(1) : -1;
    if (index === 0) {
      this.#next = 0;
      this.#slot = view.getUint8(0);
    }
    if (index !== this.#next || view.byteLength !== (index === 2 ? 16 : 18) ||
        this.#slot > 1 || view.getUint8(0) !== this.#slot) {
      this.#next = 0;
      return null;
    }
    this.#bytes.set(new Uint8Array(view.buffer, view.byteOffset + 2, view.byteLength - 2), 16 * index);
    if (++this.#next !== 3) return null;
    this.#next = 0;
    return { slot: this.#slot, packet: this.#bytes.toString("base64") };
  }
}

export const codec = policy => policy.binary ?
  { fragments, Assembler, count: 3 } :
  { fragments: DesktopBLE.fragments, Assembler: DesktopBLE.Assembler, count: 4 };
