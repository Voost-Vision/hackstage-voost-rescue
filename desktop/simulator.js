"use strict";

// Transport exclusiv în memorie. Niciun dispozitiv sau serviciu Bluetooth.
globalThis.Simulator = (() => {
  function relay(slot, packet) {
    const assembler = new DesktopBLE.Assembler();
    let frame;
    for (const part of DesktopBLE.fragments(slot, packet)) {
      frame = assembler.push(new DataView(part.buffer));
    }
    return frame;
  }

  return class Simulator {
    #epoch = 0;
    #busy = false;
    connected = false;

    constructor(codes, receive, now = Date.now) {
      this.phones = codes.map(code => new Mesh.Phone(code, null, () => {}, now));
      this.receive = receive;
    }

    toggle() {
      this.connected = !this.connected;
      this.#epoch++;
    }

    async send(slot) {
      const phone = this.phones[slot];
      if (!phone.state) await phone.send(1, slot);
      else phone.resume();
      await this.pulse();
    }

    async pulse() {
      if (this.#busy) return;
      this.#busy = true;
      const epoch = this.#epoch;
      try {
        for (const phone of this.phones) {
          const packet = phone.outgoing();
          if (!packet || !this.connected || epoch !== this.#epoch) continue;
          const request = relay(phone.slot, packet);
          const reply = await this.receive(request.slot, request.packet);
          if (!reply || epoch !== this.#epoch) continue;
          const frame = relay(request.slot, reply);
          await this.phones[frame.slot].confirm(frame.packet);
        }
      } finally {
        this.#busy = false;
      }
    }
  };
})();
