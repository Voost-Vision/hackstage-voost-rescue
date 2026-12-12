// One virtual clock. Ties are FIFO, including events posted at the current time.
export class Clock {
  now = 0;
  #events = [];

  at(time, run) {
    if (time < this.now) throw new RangeError("Ceasul nu poate merge înapoi");
    const i = this.#events.findIndex(event => event.time > time);
    this.#events.splice(i < 0 ? this.#events.length : i, 0, { time, run });
  }

  async until(deadline) {
    while (this.#events.length && this.#events[0].time <= deadline) {
      const { time, run } = this.#events.shift();
      this.now = time;
      await run();
    }
    this.now = deadline;
  }
}

// A FIFO for writes on each central connection, one shared notification
// FIFO per relay with a separate admission limit per destination device.
class Lane {
  #pending = [];
  #receivers = new Map();

  reserve(now, peer, duration, codec) {
    this.#pending = this.#pending.filter(item => item.end > now);
    if (this.#pending.filter(item => item.peer === peer).length >= 8) return null;
    const start = this.#pending.at(-1)?.end ?? now;
    const end = start + duration;
    this.#pending.push({ end, peer });
    if (!this.#receivers.has(peer)) this.#receivers.set(peer, new codec.Assembler());
    return { start, end, receiver: this.#receivers.get(peer) };
  }
}

export function through(receiver, parts, missing = -1) {
  let frame = null;
  for (const [index, part] of parts.entries()) {
    if (index !== missing) frame = receiver.push(new DataView(part.buffer, part.byteOffset, part.byteLength));
  }
  return frame;
}

// Both phones use the same path to the dedicated BLE desk. A request
// crosses R writes and one notification, a reply one write and R notifications.
export class Transport {
  #lanes = new Map();
  #lost = new Set();
  #deskFree = 0;
  stats = { writes: 0, notifications: 0, bytes: 0, lost: 0, full: 0, maxWait: 0 };

  constructor(clock, codec, { relays, partMs, loss, deadline }) {
    this.clock = clock;
    this.codec = codec;
    this.relays = relays;
    this.partMs = partMs;
    this.loss = loss;
    this.deadline = deadline;
  }

  // desktop/transport.js serializes receiving a request with writing its
  // response. A push must use the same writer.
  deskTask(run) {
    const at = Math.max(this.clock.now, this.#deskFree);
    this.#deskFree = at + this.partMs * this.codec.count;
    this.clock.at(at, run);
  }

  send(slot, packet, kind, deliver) {
    const parts = this.codec.fragments(slot, packet);
    const { relays } = this;
    const path = [];
    if (kind === "request") {
      path.push(["write-phone-" + slot]);
      for (let i = 1; i < relays; i++) path.push(["write-relay-" + i]);
      path.push(["notify-" + relays, "desk"]);
    } else {
      path.push(["write-desk"]);
      for (let i = relays; i > 0; i--) path.push(["notify-" + i, i === 1 ? slot : "child"]);
    }
    this.#cross(path, parts, slot, kind, deliver);
  }

  #cross(path, parts, slot, kind, deliver) {
    const [name, peer] = path.shift();
    if (!this.#lanes.has(name)) this.#lanes.set(name, new Lane());
    const { clock, partMs, stats, deadline } = this;
    const lane = this.#lanes.get(name);
    const next = lane.reserve(clock.now, peer, parts.length * partMs, this.codec);
    if (!next) {
      stats.full++;
      return;
    }
    const { start, end, receiver } = next;
    if (start >= deadline) return;
    stats.maxWait = Math.max(stats.maxWait, start - clock.now);
    // Count fragment starts, even if a frame straddles the deadline.
    for (const [index, part] of parts.entries()) {
      if (start + index * partMs >= deadline) break;
      if (name.startsWith("write")) stats.writes++;
      else stats.notifications++;
      stats.bytes += part.byteLength;
    }
    if (end > deadline) return;
    clock.at(end, () => {
      // Silent loss of a middle notification at the last hop. No fabricated
      // write failure, ACK, or disconnection. The next index 0 resynchronizes.
      const key = slot + "-" + kind;
      const dropOnce = this.loss === "request" ? kind === "request" :
        this.loss === "first" && kind !== "request";
      const miss = path.length === 0 && (this.loss === "blackout" && kind !== "request" ||
        dropOnce && !this.#lost.has(key));
      if (miss) {
        this.#lost.add(key);
        stats.lost++;
      }
      const frame = through(receiver, parts, miss ? 1 : -1);
      if (!frame) {
        if (!miss) throw new Error("Cadru incomplet fără pierdere injectată");
        return;
      }
      if (frame.slot !== slot || miss) throw new Error("Reasamblare incorectă");
      if (!path.length) return deliver(frame);
      this.#cross(path, this.codec.fragments(frame.slot, frame.packet), slot, kind, deliver);
    });
  }
}
