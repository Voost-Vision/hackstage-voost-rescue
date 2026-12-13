#include "../Hop.h"
#include <assert.h>
#include <stdio.h>
#include <string.h>

typedef struct { uint8_t parts[4][18]; } Frame;

static Frame send(Hop *h, int message, int ms, bool defer_last) {
    uint8_t payload[64];
    memset(payload, 'A' + message, 62);
    payload[62] = payload[63] = '=';
    assert(hop_next(h, ms) == message);
    assert(hop_queue(h, message, payload, 64, ms));
    Frame f;
    for (int i = 0; i < 4; ++i) {
        uint8_t *part = f.parts[i];
        assert(hop_write(h, part));
        assert(!hop_write(h, part));
        assert(part[0] == (message <= 3 ? message : message - 2) && part[1] == i);
        assert(memcmp(part + 2, payload + i * 16, 16) == 0);
        if (!defer_last || i < 3) assert(hop_written(h));
    }
    return f;
}

static void notify(Hop *h, Frame f, int ms) {
    for (int i = 0; i < 4; ++i) hop_notification(h, f.parts[i], 18, ms);
}

static void exercise(int pick, int link) {
    Hop h;
    hop_reset(&h, pick, 2000);
    assert(hop_next(&h, 1999) == -1 && h.link == -1 && !hop_complete(&h));
    assert(!hop_written(&h));
    hop_ready(&h, link);
    Frame a = send(&h, 0, 100, false);
    Frame b = send(&h, 1, 150, false);
    assert(h.written == 8 && h.returned == 0 && hop_next(&h, 200) == -1);

    Frame bad = a;
    bad.parts[2][8] ^= 1;
    notify(&h, bad, 201);
    bad = b;
    for (int i = 0; i < 4; i++) bad.parts[i][0] = 0;
    notify(&h, bad, 202);
    hop_notification(&h, NULL, 0, 203);
    hop_notification(&h, a.parts[0], 18, 204);
    hop_notification(&h, a.parts[2], 18, 205);
    hop_notification(&h, a.parts[3], 18, 206);
    assert(h.returned == 0 && h.rejected == 5 && hop_next(&h, 299) == -1);

    notify(&h, b, 300);
    notify(&h, b, 350);
    assert(hop_arrived(&h, 1) == 300 && hop_arrived(&h, 0) == -1 && h.duplicates == 1);
    Frame receiptB = send(&h, 3, 400, false);
    notify(&h, a, 410);
    Frame receiptA = send(&h, 2, 420, false);
    notify(&h, receiptA, 500);
    assert(hop_next(&h, 900) == -1 && h.returned == 3);
    notify(&h, receiptB, 910);
    assert(hop_next(&h, 1209) == -1);
    Frame action = send(&h, 4 + pick, 1210, true);
    assert(hop_arrived(&h, 4) == -1 && hop_arrived(&h, 5) == -1);
    Hop lost = h;
    assert(hop_written(&lost) && !hop_complete(&lost));
    notify(&lost, action, 2000);
    assert(lost.written == 20 && lost.returned == 4 && !hop_complete(&lost));
    notify(&h, action, 1250);
    assert(!hop_complete(&h) && h.returned == 5);
    assert(hop_written(&h) && hop_complete(&h));
    assert(hop_arrived(&h, 4 + pick) == 1250 && hop_arrived(&h, 5 - pick) == -1);
    assert(hop_arrived(&h, 2) == 500 && hop_arrived(&h, 3) == 910);
    assert(hop_next(&h, 1600) == -1);
    hop_reset(&h, 1 - pick, 2000);
    hop_ready(&h, 0);
    notify(&h, action, 10);
    assert(h.returned == 0 && h.rejected == 1);
}

int main(void) {
    exercise(0, 100);
    exercise(1, 100);
    exercise(0, 0);
    exercise(1, 0);
    puts("OK · simulare C · A/B, rece/cald, fără retur, copii, erori, limită și ordine inversă");
}
