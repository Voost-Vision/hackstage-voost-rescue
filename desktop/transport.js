"use strict";

globalThis.DesktopBLE = (() => {
  const service = "63c31e00-0b15-4f20-99e9-2b473c4e6300";
  const write = "63c31e01-0b15-4f20-99e9-2b473c4e6300";
  const notify = "63c31e02-0b15-4f20-99e9-2b473c4e6300";
  const valid = (slot, packet) => (slot === 0 || slot === 1) &&
    typeof packet === "string" && packet.length === 64 && /^[A-Za-z0-9+/]{62}==$/.test(packet);

  function fragments(slot, packet) {
    if (!valid(slot, packet)) throw new Error("Pachet nevalid");
    const ascii = new TextEncoder().encode(packet);
    return [0, 1, 2, 3].map(i =>
      new Uint8Array([slot, i, ...ascii.subarray(16 * i, 16 * (i + 1))]));
  }

  class Assembler {
    #next = 0;
    #slot;
    #packet;

    push(view) {
      if (view.byteLength !== 18) {
        this.#next = 0;
        return null;
      }
      const slot = view.getUint8(0);
      const index = view.getUint8(1);
      if (index === 0) {
        this.#next = 0;
        this.#slot = slot;
        this.#packet = "";
      }
      if (slot > 1 || slot !== this.#slot || index !== this.#next) {
        this.#next = 0;
        return null;
      }
      const bytes = new Uint8Array(view.buffer, view.byteOffset + 2, 16);
      this.#packet += String.fromCharCode(...bytes);
      if (++this.#next !== 4) return null;
      this.#next = 0;
      return valid(slot, this.#packet) ? { slot, packet: this.#packet } : null;
    }
  }

  class Relay {
    #device;
    #session;
    #timer;
    #delay = 1;

    constructor(bluetooth, receive, status) {
      this.bluetooth = bluetooth;
      this.receive = receive;
      this.status = status;
    }

    send(slot, packet) {
      if (!valid(slot, packet)) return false;
      return this.#session?.send?.(slot, packet) ?? false;
    }

    async choose() {
      if (this.#session || this.#device) return;
      const selection = this.#session = {};
      this.status("selecting");
      try {
        const device = await this.bluetooth.requestDevice({ filters: [{ services: [service] }] });
        if (selection !== this.#session) return;
        this.#device = device;
        await this.retry();
      } catch (error) {
        if (selection !== this.#session) return;
        this.stop(error.name === "NotFoundError" ? "cancelled" : "denied");
      }
    }

    async retry() {
      if (!this.#device || this.#session?.device) return;
      clearTimeout(this.#timer);
      const device = this.#device;
      const session = this.#session = { device };
      const assembler = new Assembler();
      const active = () => this.#session === session;
      const lost = () => {
        if (!active()) return;
        this.#detach();
        const delay = this.#delay;
        this.#delay = Math.min(16, 2 * delay);
        this.#timer = setTimeout(() => this.retry(), delay * 1000);
        this.status("retrying", delay);
      };
      session.lost = lost;
      device.addEventListener("gattserverdisconnected", lost);
      this.status("connecting");
      try {
        const server = await device.gatt.connect();
        if (!active()) {
          if (device !== this.#device) server.disconnect();
          return;
        }
        const primary = await server.getPrimaryService(service);
        if (!active()) return;
        const writer = await primary.getCharacteristic(write);
        if (!active()) return;
        const reader = await primary.getCharacteristic(notify);
        if (!active()) return;
        if (typeof writer.writeValueWithResponse !== "function") {
          this.stop("unsupported");
          return;
        }

        // O singură coadă pe conexiune, inclusiv scrierea rolului. O coadă
        // veche nu poate scrie pe o conexiune nouă după o deconectare.
        let queue, extra = 0;
        const writeReply = async (slot, packet) => {
          for (const part of fragments(slot, packet)) {
            if (!active()) return;
            await writer.writeValueWithResponse(part);
          }
        };
        session.reader = reader;
        session.onValue = event => {
          if (!active() || !queue) return;
          const frame = assembler.push(event.target.value);
          if (!frame) return;
          queue = queue.then(async () => {
            if (!active()) return;
            const reply = await this.receive(frame.slot, frame.packet);
            if (!reply || !active()) return;
            await writeReply(frame.slot, reply);
          }).catch(lost);
        };
        reader.addEventListener("characteristicvaluechanged", session.onValue);
        await reader.startNotifications();
        if (!active()) return;
        queue = Promise.resolve().then(() => {
          if (active()) return writer.writeValueWithResponse(new Uint8Array([0xF0, 2]));
        });
        await queue;
        if (!active()) return;
        // A click can fall between any two GATT writes. Append to this
        // connection's own queue only after role registration.
        session.send = (slot, packet) => {
          if (!active() || extra >= 8) return false;
          ++extra;
          queue = queue.then(() => writeReply(slot, packet))
            .catch(lost).finally(() => { --extra; });
          return true;
        };
        this.#delay = 1;
        this.status("connected");
      } catch (error) {
        if (!active()) return;
        if (error.name === "SecurityError" || error.name === "NotAllowedError") this.stop("denied");
        else if (error.name === "NotSupportedError") this.stop("unsupported");
        else lost();
      }
    }

    #detach() {
      const session = this.#session;
      this.#session = null;
      if (!session?.device) return;
      session.device.removeEventListener("gattserverdisconnected", session.lost);
      session.reader?.removeEventListener("characteristicvaluechanged", session.onValue);
      session.device.gatt.disconnect();
    }

    stop(reason = "idle") {
      clearTimeout(this.#timer);
      this.#device = null;
      this.#delay = 1;
      this.#detach();
      this.status(reason);
    }
  }

  return { fragments, Assembler, Relay };
})();
