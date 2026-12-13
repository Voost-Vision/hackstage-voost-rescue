#include "Hop.h"
#include <string.h>

void hop_reset(Hop *h, int32_t pick, int32_t limit) {
    memset(h, 0, sizeof *h);
    h->pick = pick;
    h->limit = limit;
    h->link = h->sending = -1;
    for (int i = 0; i < 6; ++i) h->messages[i].sent = h->messages[i].arrived = -1;
}

void hop_ready(Hop *h, int32_t ms) {
    if (h->link < 0 && ms >= 0 && ms < h->limit && (h->pick == 0 || h->pick == 1))
        h->link = ms;
}

int32_t hop_sent(const Hop *h, int32_t message) {
    return h->messages[message].sent;
}

int32_t hop_arrived(const Hop *h, int32_t message) {
    return h->messages[message].arrived;
}

// The desk acts only on complete returns. Delay the preset operator action
// by at least 300 ms after the second participant has confirmed receipt.
int32_t hop_next(const Hop *h, int32_t ms) {
    if (h->link < 0 || ms < h->link || ms >= h->limit || h->sending >= 0) return -1;
    for (int i = 0; i < 2; ++i)
        if (hop_sent(h, i) < 0) return i;
    for (int i = 0; i < 2; ++i)
        if (hop_arrived(h, i) >= 0 && hop_sent(h, i + 2) < 0) return i + 2;
    for (int i = 2; i < 4; ++i)
        if (hop_arrived(h, i) < 0 || ms - hop_arrived(h, i) < 300) return -1;
    return hop_sent(h, 4 + h->pick) < 0 ? 4 + h->pick : -1;
}

bool hop_queue(Hop *h, int32_t message, const uint8_t *base64, size_t count, int32_t ms) {
    if (message < 0 || message != hop_next(h, ms) || !base64 || count != 64) return false;
    HopMessage *m = &h->messages[message];
    memcpy(m->packet, base64, count);
    m->sent = ms;
    h->sending = message;
    h->part = 0;
    return true;
}

static int header(int message) {
    return message < 2 ? message : 2 + (message & 1);
}

bool hop_write(Hop *h, uint8_t part[18]) {
    if (h->busy || h->sending < 0) return false;
    HopMessage *m = &h->messages[h->sending];
    part[0] = (uint8_t)header(h->sending);
    part[1] = (uint8_t)h->part;
    memcpy(part + 2, m->packet + 16 * h->part, 16);
    h->busy = true;
    // The final notification can overtake didWriteValueFor on the Mac.
    if (h->part == 3) m->submitted = true;
    return true;
}

bool hop_written(Hop *h) {
    if (!h->busy) return false;
    h->busy = false;
    h->written++;
    if (++h->part == 4) h->sending = -1;
    return true;
}

void hop_notification(Hop *h, const uint8_t *part, size_t count, int32_t ms) {
    if (h->link < 0 || ms < h->link || ms >= h->limit) return;
    if (!part || count != 18 || part[0] > 3) {
        h->expected = 0;
        h->rejected++;
        return;
    }
    if (part[1] == 0) {
        if (h->expected) h->rejected++;
        h->header = part[0];
        h->expected = 0;
    }
    if (part[0] != h->header || part[1] != h->expected) {
        h->expected = 0;
        h->rejected++;
        return;
    }
    memcpy(h->incoming + 16 * h->expected, part + 2, 16);
    if (++h->expected < 4) return;
    h->expected = 0;
    // Both endpoints are here. The relay must return the exact 64 bytes
    // including the random nonce and GCM tag, on the original direction/slot.
    for (int i = 0; i < 6; ++i) {
        HopMessage *m = &h->messages[i];
        if (!m->submitted || header(i) != h->header || ms < m->sent ||
            memcmp(m->packet, h->incoming, 64) != 0) continue;
        if (m->arrived >= 0) h->duplicates++;
        else {
            m->arrived = ms;
            h->returned++;
        }
        return;
    }
    h->rejected++;
}

bool hop_complete(const Hop *h) {
    return h->written == 20 && h->returned == 5 && hop_arrived(h, 4 + h->pick) >= 0;
}
