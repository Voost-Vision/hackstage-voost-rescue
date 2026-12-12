#define _POSIX_C_SOURCE 200809L
#include "../DeskRecovery.h"
#include "../DeskWire.h"
#include <assert.h>

// Simulate delivery of a main-queue timer, with no sleeping or Bluetooth access.
static uint64_t fire(const VSTRecovery *state, VSTExpiry expected) {
    assert(VSTExpire(state, state->ticket) == expected);
    return state->sinceMs + VSTPhases[state->phase].seconds * 1000;
}

static void cancellation(void) {
    VSTRecovery state = {0};
    assert(VSTExpire(&state, state.ticket) == VSTIgnore);
    VSTEnter(&state, VSTScanning, 0, NULL);
    uint64_t scan = state.ticket;
    VSTEnter(&state, VSTPower, 100, NULL); // Bluetooth off.
    assert(VSTExpire(&state, scan) == VSTIgnore);
    assert(VSTExpire(&state, state.ticket) == VSTIgnore);
    VSTEnter(&state, VSTScanning, 20000, NULL);
    assert(VSTExpire(&state, scan) == VSTIgnore);
    scan = state.ticket;
    VSTEnter(&state, VSTStopped, 20100, NULL);
    assert(VSTExpire(&state, scan) == VSTIgnore);
    VSTEnter(&state, VSTRetry, 20200, NULL);
    uint64_t retry = state.ticket;
    VSTEnter(&state, VSTStopped, 20300, NULL);
    assert(VSTExpire(&state, retry) == VSTIgnore);
    VSTEnter(&state, VSTPower, 40000, NULL);
    assert(state.linkSinceMs == 40000);
    assert(VSTExpire(&state, retry) == VSTIgnore);
}

static void failures(void) {
    VSTRecovery state = {0};
    uint64_t now = 0;
    for (unsigned round = 0; round < 20; ++round) {
        VSTEnter(&state, VSTScanning, now, NULL);
        assert(!strcmp(VSTTimeoutReason(&state), "scan_empty"));
        now = fire(&state, VSTTimedOut);
        VSTEnter(&state, VSTRetry, now, NULL);
        now = fire(&state, VSTRestart);
        VSTEnter(&state, VSTPower, now, NULL);
    }
    assert(now == 320000 && state.linkSinceMs == 0);

    VSTPhase waits[] = {VSTConnecting, VSTServices, VSTCharacteristics, VSTSubscribing,
                        VSTRegistering, VSTWriting, VSTCheckingPort};
    for (size_t i = 0; i < sizeof waits / sizeof *waits; ++i) {
        VSTEnter(&state, waits[i], now, NULL);
        assert(fire(&state, VSTTimedOut) == now + (waits[i] == VSTConnecting ? 12000 : 8000));
        assert(!strcmp(VSTTimeoutReason(&state), "timeout"));
        assert(VSTOnline(state.phase) == (waits[i] == VSTWriting || waits[i] == VSTCheckingPort));
    }
}

static uint64_t restart(VSTRecovery *state) {
    uint64_t now = fire(state, VSTRestart);
    VSTEnter(state, VSTPower, now, "restart");
    VSTEnter(state, VSTScanning, now, "powered_on");
    return now;
}

static void expireScan(VSTRecovery *state) {
    uint64_t now = fire(state, VSTTimedOut);
    VSTEnter(state, VSTRetry, now, VSTTimeoutReason(state));
}

// The two simulated phones share this outage. Return the instant the port is ready.
static uint64_t reconnect(void) {
    VSTRecovery state = {0};
    VSTEnter(&state, VSTReady, 0, NULL);
    VSTEnter(&state, VSTWriting, 100, NULL);
    uint64_t write = state.ticket;
    VSTEnter(&state, VSTWriting, 150, NULL);
    assert(VSTExpire(&state, write) == VSTIgnore);
    VSTEnter(&state, VSTReady, 200, NULL);
    VSTEnter(&state, VSTRetry, 300, "disconnected");

    restart(&state);
    expireScan(&state); // No discovery callback.

    restart(&state);
    uint8_t route[16] = {'V', 'R', 'M', 0x72, 1, 0, 0, 0, 1};
    VSTAdvertisement child = {.service = true};
    state.sawAdvertisement = true;
    VSTObserve(&child, false, route, sizeof route);
    assert(!VSTIsRoot(child));
    expireScan(&state);

    uint64_t now = restart(&state) + 14999; // One millisecond before expiry.
    uint64_t scan = state.ticket;
    route[8] = 0;
    VSTAdvertisement root = {.service = true};
    state.sawAdvertisement = true;
    VSTObserve(&root, false, route, sizeof route);
    assert(VSTIsRoot(root));
    VSTEnter(&state, VSTConnecting, now, "root_found");
    assert(VSTExpire(&state, scan) == VSTIgnore);
    VSTEnter(&state, VSTServices, now + 100, NULL);
    VSTEnter(&state, VSTCharacteristics, now + 200, NULL);
    VSTEnter(&state, VSTSubscribing, now + 300, NULL);
    VSTEnter(&state, VSTRegistering, now + 400, NULL);
    assert(!VSTOnline(state.phase));
    uint64_t registration = state.ticket;
    VSTEnter(&state, VSTReady, now + 500, "registered");
    assert(VSTOnline(state.phase));
    assert(VSTExpire(&state, scan) == VSTIgnore);
    assert(VSTExpire(&state, registration) == VSTIgnore);
    assert(VSTExpire(&state, state.ticket) == VSTIgnore);
    return now + 500;
}

int main(void) {
    cancellation();
    failures();
    printf("%" PRIu64 "\n", reconnect());
    return 0;
}
