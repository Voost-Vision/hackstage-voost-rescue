#ifndef VST_DESK_RECOVERY_H
#define VST_DESK_RECOVERY_H

#include <inttypes.h>
#include <stdbool.h>
#include <stdio.h>
#include <time.h>

typedef enum {
    VSTStopped, VSTPower, VSTScanning, VSTConnecting, VSTServices, VSTCharacteristics,
    VSTSubscribing, VSTVerifyingRoute, VSTUnsubscribing, VSTRegistering, VSTReady,
    VSTWriting, VSTCheckingPort, VSTRetry
} VSTPhase;

typedef struct {
    VSTPhase phase;
    uint64_t ticket, sinceMs, linkSinceMs;
    bool sawAdvertisement;
} VSTRecovery;

static inline bool VSTOnline(VSTPhase phase) {
    return phase == VSTReady || phase == VSTWriting || phase == VSTCheckingPort;
}

static const struct { const char *name; unsigned seconds; } VSTPhases[] = {
    [VSTStopped] = {"stopped", 0},
    [VSTPower] = {"power", 0},
    [VSTScanning] = {"scan", 15},
    [VSTConnecting] = {"connect", 12},
    [VSTServices] = {"services", 8},
    [VSTCharacteristics] = {"characteristics", 8},
    [VSTSubscribing] = {"subscribe", 8},
    [VSTVerifyingRoute] = {"verify_route", 8},
    [VSTUnsubscribing] = {"unsubscribe", 8},
    [VSTRegistering] = {"register", 8},
    [VSTReady] = {"ready", 0},
    [VSTWriting] = {"write", 8},
    [VSTCheckingPort] = {"check_port", 8},
    [VSTRetry] = {"retry", 1}
};

// Use wall time only for the local timestamp. All durations use the monotonic clock.
static inline void VSTReport(const VSTRecovery *state, VSTPhase next, uint64_t nowMs,
                             const char *reason) {
    struct timespec wall;
    struct tm local;
    clock_gettime(CLOCK_REALTIME, &wall);
    localtime_r(&wall.tv_sec, &local);
    bool stopped = state->phase == VSTStopped;
    bool online = VSTOnline(state->phase);
    uint64_t elapsed = stopped ? 0 : nowMs - state->sinceMs;
    uint64_t link = stopped ? 0 : nowMs - state->linkSinceMs;
    fprintf(stderr, "%02d:%02d:%02d.%03ld Voost BLE %s->%s reason=%s "
            "elapsed_ms=%" PRIu64 " online_ms=%" PRIu64 " offline_ms=%" PRIu64 " deadline_ms=%u\n",
            local.tm_hour, local.tm_min, local.tm_sec, wall.tv_nsec / 1000000,
            VSTPhases[state->phase].name, VSTPhases[next].name, reason,
            elapsed, online ? link : 0, online ? 0 : link, VSTPhases[next].seconds * 1000);
}

// All transitions, including a new write in the same phase, retire the old timer.
static inline void VSTEnter(VSTRecovery *state, VSTPhase phase, uint64_t nowMs, const char *reason) {
    if (reason) VSTReport(state, phase, nowMs, reason);
    if (state->phase == VSTStopped || VSTOnline(state->phase) != VSTOnline(phase))
        state->linkSinceMs = nowMs;
    state->phase = phase;
    state->sinceMs = nowMs;
    state->sawAdvertisement = false;
    ++state->ticket;
}

typedef enum { VSTIgnore, VSTRestart, VSTTimedOut } VSTExpiry;

static inline VSTExpiry VSTExpire(const VSTRecovery *state, uint64_t ticket) {
    if (state->ticket != ticket || !VSTPhases[state->phase].seconds) return VSTIgnore;
    return state->phase == VSTRetry ? VSTRestart : VSTTimedOut;
}

static inline const char *VSTTimeoutReason(const VSTRecovery *state) {
    if (state->phase != VSTScanning) return "timeout";
    return state->sawAdvertisement ? "scan_no_root" : "scan_empty";
}

#endif
