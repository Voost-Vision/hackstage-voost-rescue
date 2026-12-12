#include "../radio/DeskWire.h"
#include <assert.h>
#include <stdio.h>

// Give every fragment a distinct pattern so a mixed packet cannot pass.
static VSTPacket packet(unsigned slot, unsigned serial) {
    VSTPacket p = {.slot = (uint8_t)slot};
    for (unsigned i = 0; i < VSTLength - 2; ++i)
        p.body[i] = (uint8_t)('A' + (serial + i) % 26);
    p.body[VSTLength - 2] = p.body[VSTLength - 1] = '=';
    return p;
}

static void enqueue(VSTChannel *c, VSTPacket p) {
    assert(VSTEnqueue(c, p.slot, p.body, VSTLength));
}

static void fragment(const VSTChannel *c, VSTPacket p, unsigned part) {
    uint8_t bytes[VSTPart + 2];
    assert(c->count && !c->checkingPort);
    VSTFragment(c, bytes);
    assert(bytes[0] == p.slot && bytes[1] == part);
    assert(!memcmp(bytes + 2, p.body + part * VSTPart, VSTPart));
}

static void reject(unsigned slot, unsigned head, unsigned failed, unsigned waiting) {
    VSTChannel c = {.first = head};
    VSTPacket frames[VSTCapacity];
    for (unsigned i = 0; i < VSTCapacity; ++i) frames[i] = packet((slot + i) % 2, i);
    for (unsigned i = 0; i <= waiting; ++i) enqueue(&c, frames[i]);

    // Hold an incoming request across the refusal and the registration check.
    VSTPacket request = packet(1 - slot, 10);
    uint8_t value[VSTPart + 2] = {request.slot, 0};
    memcpy(value + 2, request.body, VSTPart);
    assert(!VSTReceive(&c, value, sizeof value));

    for (unsigned part = 0; part <= failed; ++part) {
        fragment(&c, frames[0], part);
        VSTChannel broken = c;
        assert(!VSTCompleteReplyWrite(&broken, VSTWriteFailed));
        assert(VSTCompleteReplyWrite(&c, part == failed ? VSTWriteRejected : VSTWriteOK));
    }
    assert(c.checkingPort && c.first == head && c.count == waiting + 1);
    VSTChannel broken = c;
    assert(!VSTCompleteReplyWrite(&broken, VSTWriteRejected));
    broken = c;
    assert(!VSTCompleteReplyWrite(&broken, VSTWriteFailed));

    // The pending check owns the write even if the refused reply was alone.
    for (unsigned i = waiting + 1; i < VSTCapacity; ++i) {
        enqueue(&c, frames[i]);
        assert(c.count > 1 && c.checkingPort);
    }
    assert(!VSTEnqueue(&c, slot, frames[0].body, VSTLength));
    assert(VSTCompleteReplyWrite(&c, VSTWriteOK));

    for (unsigned i = 1; i < VSTCapacity; ++i) {
        for (unsigned part = 0; part < VSTParts; ++part) {
            fragment(&c, frames[i], part);
            assert(VSTCompleteReplyWrite(&c, VSTWriteOK));
        }
    }
    assert(!c.count && !c.part && !c.checkingPort && c.first == head);
    for (unsigned part = 1; part < VSTParts; ++part) {
        value[1] = (uint8_t)part;
        memcpy(value + 2, request.body + part * VSTPart, VSTPart);
        assert(VSTReceive(&c, value, sizeof value) == (part + 1 == VSTParts));
    }
    assert(c.incoming.slot == request.slot && !memcmp(c.incoming.body, request.body, VSTLength));
}

int main(void) {
    unsigned cases = 0;
    for (unsigned slot = 0; slot < 2; ++slot)
        for (unsigned head = 0; head < VSTCapacity; ++head)
            for (unsigned part = 0; part < VSTParts; ++part)
                for (unsigned waiting = 0; waiting < VSTCapacity; ++waiting) {
                    reject(slot, head, part, waiting);
                    ++cases;
                }

    VSTChannel c = {0};
    assert(!VSTCompleteReplyWrite(&c, VSTWriteRejected));
    for (unsigned i = 0; i < 2 * VSTCapacity; ++i) {
        enqueue(&c, packet(i % 2, i));
        assert(VSTCompleteReplyWrite(&c, VSTWriteRejected));
        assert(VSTCompleteReplyWrite(&c, VSTWriteOK));
        assert(!c.count && !c.checkingPort && !c.part);
    }
    printf("Simulare · %u combinații A/B și %u refuzuri cu un singur răspuns în coadă\n",
           cases, 2u * VSTCapacity);
}
