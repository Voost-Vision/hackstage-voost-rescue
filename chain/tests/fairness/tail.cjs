"use strict";

// Experimental admission in front of Central. Inputs are complete opaque
// { port, slot, packet } frames and the FIFO of accepted, unfinished writes.
// No access to terminal state, reply contents, expiry or operator timestamps.
const CAPACITY = 8;
const QUIET = 2000;
const same = (a, b) => a.port === b.port && a.slot === b.slot && a.packet === b.packet;

class Tail {
  #streams = new Map();

  get held() {
    return [...this.#streams.values()].flatMap(stream => stream.copies);
  }

  get due() {
    return Math.min(...[...this.#streams.values()].map(s => s.due));
  }

  release(now) {
    const groups = [];
    for (const [slot, stream] of this.#streams) {
      if (stream.due > now) continue;
      this.#streams.delete(slot);
      groups.push(stream.copies);
    }
    // At a shared timeout give each slot one turn before its second copy.
    return [0, 1].flatMap(index => groups.map(copies => copies[index]).filter(Boolean));
  }

  offer(now, frame, pending) {
    const send = [], merged = [], refused = [];
    const full = pending.length + this.held.length === CAPACITY;
    const stream = this.#streams.get(frame.slot);

    if (frame.port === frame.slot && stream && same(stream.last, frame)) {
      stream.due = now + QUIET;
      stream.last = frame;
      const busy = pending.some(p => same(p, frame));
      // Give a lost first packet a prompt second chance when the link is free.
      const immediate = !stream.repeated && !busy && !full;
      stream.repeated = true;
      if (immediate) {
        send.push(frame);
        return { send, merged, refused };
      }
      // Keep the newest two actual retries. Earlier ones can poll the desk
      // while retries continue. Never queue another identical poll behind one.
      const copies = stream.copies;
      if (copies.length === 2 || full) {
        if (copies.length === 0) {
          (busy ? merged : refused).push(frame);
          return { send, merged, refused };
        }
        (full || busy ? merged : send).push(copies.shift());
      }
      copies.push(frame);
    } else {
      // Replies and new alerts pass immediately. At capacity recover one
      // redundant reservation before refusing a distinct frame.
      if (full) {
        const spare = [...this.#streams.values()].find(s => s.copies.length === 2);
        if (!spare) {
          refused.push(frame);
          return { send, merged, refused };
        }
        merged.push(spare.copies.shift());
      }
      if (frame.port === frame.slot) {
        if (stream) send.push(...stream.copies);
        this.#streams.set(frame.slot, { last: frame, due: now + QUIET, repeated: false, copies: [] });
      }
      send.push(frame);
    }
    return { send, merged, refused };
  }
}

module.exports = { CAPACITY, Tail };
