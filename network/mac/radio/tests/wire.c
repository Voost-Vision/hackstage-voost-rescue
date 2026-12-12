#include "../DeskWire.h"
#include <assert.h>
#include <stdio.h>

static void discovery(void) {
    uint8_t root[16] = {'V', 'R', 'M', 0x72, 0x80, 0x9a, 0, 7};
    VSTAdvertisement ad = {0};
    VSTObserve(&ad, false, root, sizeof root);
    assert(!VSTIsRoot(ad)); // Route alone, no common service.
    VSTObserve(&ad, true, NULL, 0);
    assert(VSTIsRoot(ad));
    VSTObserve(&ad, false, root, sizeof root);
    assert(!VSTIsRoot(ad)); // Two routes.
    VSTAdvertisement service = {.service = true};
    assert(!VSTIsRoot(service));
    for (unsigned i = 0; i < 16; ++i) {
        ad = service;
        root[i] ^= 1;
        VSTObserve(&ad, false, root, sizeof root);
        assert(VSTIsRoot(ad) == (i >= 4 && i < 8));
        root[i] ^= 1;
    }
    ad = service;
    VSTObserve(&ad, false, root, 4);
    assert(!VSTIsRoot(ad));
    root[3] = 0x71;
    VSTObserve(&ad, false, root, sizeof root);
    assert(!VSTIsRoot(ad));
    root[3] = 0x72;
    VSTObserve(&ad, false, root, sizeof root);
    assert(!VSTIsRoot(ad)); // Echo and desk in one observation.
    ad = service;
    memset(root + 4, 0, 4);
    VSTObserve(&ad, false, root, sizeof root);
    assert(!VSTIsRoot(ad));
}

static void queue(void) {
    VSTChannel channel = {0};
    uint8_t body[64], part[18];
    memset(body, 'X', 62);
    body[62] = body[63] = '=';
    assert(!VSTEnqueue(&channel, -1, body, 64));
    assert(!VSTEnqueue(&channel, 2, body, 64));
    assert(!VSTEnqueue(&channel, 0, body, 63));
    for (unsigned i = 0; i < 64; ++i) {
        uint8_t old = body[i];
        body[i] = i < 62 ? '=' : 'A';
        assert(!VSTEnqueue(&channel, 1, body, 64));
        body[i] = old;
    }

    for (unsigned round = 0; round < 3; ++round) {
        for (unsigned i = 0; i < 8; ++i) {
            body[0] = (uint8_t)('a' + i);
            assert(VSTEnqueue(&channel, i % 2, body, 64));
        }
        for (unsigned i = 0; i < 8; ++i) {
            for (unsigned j = 0; j < 4; ++j) {
                if (i == 0) assert(!VSTEnqueue(&channel, 0, body, 64));
                VSTFragment(&channel, part);
                assert(part[0] == i % 2 && part[1] == j);
                if (j == 0) assert(part[2] == 'a' + i);
                // No advance before the successful write callback.
                uint8_t same[18];
                VSTFragment(&channel, same);
                assert(!memcmp(part, same, sizeof part));
                assert(VSTReceive(&channel, part, 18) == (j == 3));
                VSTWritten(&channel);
            }
            assert(channel.incoming.slot == i % 2 && channel.incoming.body[0] == 'a' + i);
        }
        assert(channel.count == 0);
    }
}

static void interruptions(void) {
    VSTChannel channel = {0};
    uint8_t part[18];
    memset(part + 2, 'Z', 16);
    for (unsigned fault = 0; fault < 7; ++fault) {
        part[0] = 0;
        part[1] = 0;
        assert(!VSTReceive(&channel, part, 18));
        part[1] = 1;
        if (fault == 0) part[0] = 1; // Other slot.
        if (fault == 1) part[0] = 2; // Combined header.
        if (fault == 2) part[1] = 2; // Missing fragment.
        if (fault == 3) part[1] = 4;
        if (fault == 4) part[2] = 0xff;
        if (fault == 5) channel = (VSTChannel){0}; // New connection.
        assert(!VSTReceive(&channel, part, fault == 6 ? 17 : 18));
        part[0] = 0;
        part[1] = 2;
        part[2] = 'Z';
        assert(!VSTReceive(&channel, part, 18));
        part[1] = 3;
        part[16] = part[17] = '=';
        assert(!VSTReceive(&channel, part, 18));
        part[16] = part[17] = 'Z';
        assert(channel.expected == 0);
    }
}

// Pipe between the simulated GATT peer and Mesh. No packet goes to a log.
int main(int argc, char **argv) {
    if (argc == 1) {
        discovery();
        queue();
        interruptions();
        return 0;
    }
    VSTChannel channel = {0};
    uint8_t value[18], body[64];
    if (!strcmp(argv[1], "notify")) {
        while (fread(value, 1, 18, stdin) == 18) {
            if (VSTReceive(&channel, value, 18)) {
                putchar(channel.incoming.slot);
                fwrite(channel.incoming.body, 1, 64, stdout);
            }
        }
    } else {
        assert(!strcmp(argv[1], "write"));
        int slot;
        while ((slot = getchar()) != EOF) {
            assert(fread(body, 1, 64, stdin) == 64);
            assert(VSTEnqueue(&channel, slot, body, 64));
        }
        while (channel.count) {
            VSTFragment(&channel, value);
            fwrite(value, 1, 18, stdout);
            VSTWritten(&channel);
        }
    }
    return ferror(stdin) || ferror(stdout);
}
