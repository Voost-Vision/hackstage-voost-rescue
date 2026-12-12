#define _POSIX_C_SOURCE 200809L
#include <assert.h>

// Supply only the discrete manager observations. Compile the station's C
// decisions directly, without Foundation, dispatch or an Objective-C runtime.
typedef enum {
    CBManagerStateUnknown, CBManagerStateResetting, CBManagerStateUnsupported,
    CBManagerStateUnauthorized, CBManagerStatePoweredOff, CBManagerStatePoweredOn
} CBManagerState;
#include "../DeskRadio.m"

static const CBManagerState on = CBManagerStatePoweredOn;
static uint64_t now;
static VSTRecovery state;
static VSTChannel queue;

static void enter(VSTPhase phase) {
    VSTEnter(&state, phase, now, NULL);
}

static void timer(VSTExpiry expected) {
    unsigned delay = VSTTimerSeconds(state.phase);
    assert(delay && VSTExpire(&state, state.ticket) == expected);
    now += delay * 1000;
}

static VSTInspection inspect(CBManagerState previous, CBManagerState current, bool linked) {
    timer(VSTIgnore);
    return VSTInspect(&state, state.ticket, previous, current, linked);
}

static void missingCallbacks(void) {
    // At 32ee679 enter:reason: returned immediately on a zero operation
    // deadline. Even firing all previous tickets leaves the radio stranded.
    for (int i = 0; i < 2; ++i) {
        VSTPhase wait = i ? VSTReady : VSTPower;
        enter(i ? VSTRegistering : VSTRetry);
        uint64_t old = state.ticket;
        enter(wait);
        assert(!VSTPhases[wait].seconds);
        assert(VSTExpire(&state, old) == VSTIgnore);
        assert(VSTExpire(&state, state.ticket) == VSTIgnore);
        assert(VSTTimerSeconds(wait) == (i ? 10 : 8));
        if (i) assert(inspect(on, on, false) == VSTLinkLost);
        else assert(inspect(CBManagerStateUnknown, on, false) == VSTPowerChanged);
    }
}

static void power(void) {
    assert(!VSTTimerSeconds(VSTStopped));
    for (CBManagerState p = CBManagerStateUnknown; p != on; ++p) {
        enter(VSTPower);
        uint64_t ticket = state.ticket;
        CBManagerState previous = p;
        if (p == CBManagerStateUnknown || p == CBManagerStateResetting) {
            assert(inspect(p, p, false) == VSTPowerTimeout);
            enter(VSTRetry);
            timer(VSTRestart);
            enter(VSTPower);
            previous = CBManagerStateUnknown;
        } else {
            for (int i = 0; i < 75; ++i) assert(inspect(p, p, false) == VSTRecheck);
        }
        assert(inspect(previous, on, false) == VSTPowerChanged);
        enter(VSTScanning);
        assert(VSTInspect(&state, ticket, p, on, false) == VSTNoAction);
        enter(VSTReady);
        assert(inspect(on, p, false) == VSTPowerChanged);
    }
    enter(VSTPower);
    uint64_t stale = state.ticket;
    enter(VSTStopped);
    assert(VSTInspect(&state, stale, on, on, false) == VSTNoAction);
    enter(VSTPower);
    assert(VSTInspect(&state, stale, on, on, false) == VSTNoAction);
}

static void probe(void) {
    assert(state.phase == VSTReady && !queue.count && !queue.checkingPort);
    assert(inspect(on, on, true) == VSTProbePort);
    assert(now - state.sinceMs == 10000);
    enter(VSTCheckingPort);
}

// Every reply begins 1 ms before the idle check. A late check cannot
// interrupt a fragment, consume its completion or test the next idle period.
static void busy(void) {
    uint8_t packet[VSTLength];
    memset(packet, 'B', VSTLength - 2);
    packet[62] = packet[63] = '=';
    enter(VSTReady);
    for (int i = 0; i < 60; ++i) {
        uint64_t idle = state.ticket;
        now += 9999;
        assert(VSTSubmit(state.phase, &queue, i % 2, packet, sizeof packet) == VSTWriteNow);
        for (int part = 0; part < VSTParts; ++part) {
            enter(VSTWriting);
            now += 20;
            assert(VSTInspect(&state, idle, on, on, true) == VSTNoAction);
            assert(VSTCompleteWrite(state.phase, &queue, VSTWriteOK));
        }
        enter(VSTReady);
        assert(!queue.count);
        assert(VSTInspect(&state, idle, on, on, true) == VSTNoAction);
    }
    probe();
    assert(VSTCompleteWrite(state.phase, &queue, VSTWriteOK));
}

static void quiet(void) {
    enter(VSTReady);
    uint64_t start = state.linkSinceMs;
    for (int i = 0; i < 50; ++i) {
        uint64_t old = state.ticket;
        probe();
        uint64_t check = state.ticket;
        now += 100;
        assert(VSTCompleteWrite(state.phase, &queue, VSTWriteOK));
        enter(VSTReady);
        assert(state.linkSinceMs == start);
        assert(VSTInspect(&state, old, on, on, false) == VSTNoAction);
        assert(VSTExpire(&state, check) == VSTIgnore);
    }
}

static void wake(void) {
    // Resume after the main queue was suspended. One late tick, no catch-up burst.
    now += 3600000;
    assert(inspect(on, on, true) == VSTProbePort);
    enter(VSTCheckingPort);
    uint8_t packet[VSTLength] = {0};
    memset(packet, 'A', VSTLength - 2);
    packet[62] = packet[63] = '=';
    uint8_t notification[VSTPart + 2] = {1, 0};
    memcpy(notification + 2, packet, VSTPart);
    assert(!VSTReceive(&queue, notification, sizeof notification));
    unsigned head = queue.first;
    for (int i = 0; i < VSTCapacity; ++i)
        assert(VSTSubmit(state.phase, &queue, i % 2, packet, sizeof packet) == VSTQueued);
    assert(VSTSubmit(state.phase, &queue, 0, packet, sizeof packet) == VSTNotQueued);
    assert(VSTCompleteWrite(state.phase, &queue, VSTWriteOK));
    assert(queue.count == VSTCapacity && !queue.part && queue.first == head);
    for (int i = 1; i < VSTParts; ++i) {
        notification[1] = i;
        memcpy(notification + 2, packet + i * VSTPart, VSTPart);
        assert(VSTReceive(&queue, notification, sizeof notification) == (i == VSTParts - 1));
    }
    assert(queue.incoming.slot == 1 && !memcmp(queue.incoming.body, packet, VSTLength));
    enter(VSTWriting);
    assert(VSTInspect(&state, state.ticket, on, on, true) == VSTNoAction);
    // ATT 6 on a real fragment still reserves and drops precisely that reply.
    assert(VSTCompleteWrite(state.phase, &queue, VSTWriteRejected));
    assert(queue.checkingPort && queue.count == VSTCapacity);
    enter(VSTCheckingPort);
    assert(VSTCompleteWrite(state.phase, &queue, VSTWriteOK));
    assert(!queue.checkingPort && queue.count == VSTCapacity - 1);
    assert(queue.first == (head + 1) % VSTCapacity);
}

// Simulate the asynchronous callbacks after the radio has requested recovery.
// No advertisement for 15 s, then one descendant, then the eligible root.
static void reconnect(void) {
    uint64_t stale = state.ticket;
    queue = (VSTChannel){0};
    enter(VSTRetry);
    timer(VSTRestart);
    enter(VSTPower);
    assert(inspect(CBManagerStateUnknown, on, false) == VSTPowerChanged);
    enter(VSTScanning);
    timer(VSTTimedOut);
    assert(!strcmp(VSTTimeoutReason(&state), "scan_empty"));
    enter(VSTRetry);
    timer(VSTRestart);
    enter(VSTPower);
    now += 100;
    enter(VSTScanning);
    uint8_t route[16] = {'V', 'R', 'M', 0x72, 1, 0, 0, 0, 1};
    VSTAdvertisement ad = {.service = true};
    VSTObserve(&ad, false, route, sizeof route);
    assert(!VSTIsRoot(ad));
    now += 100;
    route[8] = 0;
    ad = (VSTAdvertisement){.service = true};
    VSTObserve(&ad, false, route, sizeof route);
    assert(VSTIsRoot(ad));
    enter(VSTConnecting);
    now += 100;
    enter(VSTServices);
    now += 100;
    enter(VSTCharacteristics);
    now += 100;
    enter(VSTSubscribing);
    now += 100;
    enter(VSTRegistering);
    now += 100;
    enter(VSTReady);
    assert(VSTExpire(&state, stale) == VSTIgnore);
    assert(VSTInspect(&state, stale, on, on, false) == VSTNoAction);
}

static void presentation(void) {
    uint64_t start = now;
    quiet();
    assert(now - start == 505000);
    // At 8 min 30 s the link disappears. The local flags stay up. The
    // next registration starts at 515 s and never gets a completion.
    now += 5000;
    assert(now - start == 510000);
    now = state.sinceMs + VSTTimerSeconds(state.phase) * 1000;
    assert(now - start == 515000);
    assert(VSTInspect(&state, state.ticket, on, on, true) == VSTProbePort);
    enter(VSTCheckingPort);
    timer(VSTTimedOut);
    assert(now - start == 523000);
    reconnect();
    assert(now - start == 548700);
    quiet();
}

static void reconnectKnown(const VSTAdvertisement *root, const uint8_t *body) {
    assert(VSTMayReconnect(state.phase, *root, on));
    assert(!VSTMayReconnect(state.phase, *root, CBManagerStatePoweredOff));
    assert(!VSTMayReconnect(state.phase, (VSTAdvertisement){0}, on));
    now += 3300;
    uint64_t idle = state.ticket;
    enter(VSTRetry);
    timer(VSTRestart);
    enter(VSTPower);
    VSTPhase steps[] = {VSTConnecting, VSTServices, VSTCharacteristics, VSTSubscribing,
                        VSTVerifyingRoute, VSTUnsubscribing, VSTSubscribing, VSTRegistering};
    for (size_t i = 0; i < sizeof steps / sizeof *steps; ++i) {
        enter(steps[i]);
        assert(!VSTMayReconnect(state.phase, *root, on));
        assert(VSTSubmit(state.phase, &queue, 0, body, VSTLength) == VSTNotQueued);
        assert(VSTExpire(&state, state.ticket) == VSTTimedOut);
        assert(VSTInspect(&state, idle, on, on, false) == VSTNoAction);
        now += 100;
    }
    enter(VSTReady);
}

static void send(const char *scenario) {
    uint8_t body[VSTLength], value[VSTPart + 2];
    assert(fread(body, 1, sizeof body, stdin) == sizeof body);
    enter(VSTReady);
    bool checking = !strcmp(scenario, "idle");
    bool known = !strcmp(scenario, "known");
    const uint8_t uuid[16] = {'V', 'R', 'M', 0x72, 1, 0, 0, 0};
    VSTAdvertisement root = {.service = true};
    if (known) {
        VSTObserve(&root, false, uuid, sizeof uuid);
        reconnectKnown(&root, body);
    } else if (!strcmp(scenario, "reset")) {
        assert(inspect(on, CBManagerStateResetting, false) == VSTPowerChanged);
        enter(VSTPower);
        assert(inspect(CBManagerStateResetting, CBManagerStateResetting, false) == VSTPowerTimeout);
        reconnect();
    } else if (!strcmp(scenario, "lost")) {
        assert(inspect(on, on, false) == VSTLinkLost);
        reconnect();
    } else if (strcmp(scenario, "first")) {
        probe();
        if (!checking) {
            // A reply arrives before the failed check completes. It must
            // never be carried across connections or count as a fragment ACK.
            assert(VSTSubmit(state.phase, &queue, 0, body, sizeof body) == VSTQueued);
            if (!strcmp(scenario, "timeout")) {
                timer(VSTTimedOut);
            } else {
                now += 100;
                VSTWriteResult error = !strcmp(scenario, "refused") ? VSTWriteRejected : VSTWriteFailed;
                assert(!VSTCompleteWrite(state.phase, &queue, error));
            }
            assert(queue.count == 1 && queue.part == 0);
            reconnect();
        }
    }

    assert(VSTSubmit(state.phase, &queue, 0, body, sizeof body) == (checking ? VSTQueued : VSTWriteNow));
    if (!checking) enter(VSTWriting);
    assert(fread(body, 1, sizeof body, stdin) == sizeof body);
    assert(VSTSubmit(state.phase, &queue, 1, body, sizeof body) == VSTQueued);
    if (checking) {
        assert(VSTCompleteWrite(state.phase, &queue, VSTWriteOK));
        now += 100;
    }
    assert(queue.count == 2 && queue.part == 0);
    printf("%" PRIu64 "\n", now);
    if (known) {
        uint8_t proof[VSTRouteProofLength];
        VSTRouteProof(&root, proof);
        assert(!memcmp(proof + 2, uuid + 3, VSTRootLength));
        fwrite(proof, 1, sizeof proof, stdout);
    }
    fwrite(VSTDeskRegistration, 1, sizeof VSTDeskRegistration, stdout);
    while (queue.count) {
        enter(VSTWriting);
        VSTFragment(&queue, value);
        fwrite(value, 1, sizeof value, stdout);
        assert(VSTCompleteWrite(state.phase, &queue, VSTWriteOK));
    }
    assert(!ferror(stdout));
}

int main(int argc, char **argv) {
    if (argc == 1) {
        missingCallbacks();
        power();
        busy();
        presentation();
        wake();
    } else {
        send(argv[1]);
    }
    return 0;
}
