#include "echo.h"

#include <inttypes.h>
#include <string.h>
#include <time.h>

#ifdef __APPLE__
#include <CommonCrypto/CommonDigest.h>
#else
// The Linux probe links just this one function from the system libcrypto.so.3.
extern unsigned char *SHA256(const unsigned char *, size_t, unsigned char *);
#endif

static uint64_t millis(clockid_t clock) {
    struct timespec t;
    clock_gettime(clock, &t);
    return (uint64_t)t.tv_sec * 1000 + t.tv_nsec / 1000000;
}

// Every string is a local constant or a fixed-length hexadecimal number.
// Fragment diagnostics carry no ref. Only complete frames enter the trace.
static void record(Echo *e, const char *side, const char *event, const char *code,
                   int port, const Frame *frame, int part) {
    if (e->stopped) return;
    uint64_t t = millis(CLOCK_MONOTONIC) - e->start;
    fprintf(e->log,
            "{\"v\":1,\"platform\":\"macos\",\"mode\":\"fixed\",\"node\":%d,\"size\":%d,"
            "\"session\":\"%s\",\"seq\":%u,\"t\":%" PRIu64 ",\"wall\":%" PRIu64 ","
            "\"side\":\"%s\",\"event\":\"%s\",\"code\":\"%s\",\"port\":%d,\"slot\":%d,"
            "\"ref\":\"%s\",\"ms\":%" PRId64 ",\"battery\":-1,\"part\":%d,\"pending\":%u}\n",
            e->node, e->node, e->session, ++e->seq, t, millis(CLOCK_REALTIME),
            side, event, code, port, frame ? frame->header & 1 : -1,
            frame ? frame->ref : "", !strcmp(event, "stop") ? (int64_t)t : -1, part, e->count);
    fflush(e->log);
}

void echo_event(Echo *e, const char *side, const char *event, const char *code) {
    record(e, side, event, code, -1, NULL, -1);
}

bool echo_start(Echo *e, const char *mode, FILE *log, uint64_t session) {
    *e = (Echo){ .start = millis(CLOCK_MONOTONIC), .log = log };
    if (!strcmp(mode, "fixed:2:2")) {
        e->node = 2;
        e->service = "f4e0b722-198a-43ac-a213-7992257d2309";
    } else if (!strcmp(mode, "fixed:3:3")) {
        e->node = 3;
        e->service = "f4e0b733-198a-43ac-a213-7992257d2309";
    } else return false;
    snprintf(e->session, sizeof e->session, "%016" PRIx64, session);
    echo_event(e, "app", "start", "ok");
    return !ferror(log);
}

static bool packet_valid(const Frame *f) {
    for (unsigned i = 0; i < 62; i++) {
        uint8_t c = f->packet[i];
        if (!((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') ||
              (c >= '0' && c <= '9') || c == '+' || c == '/')) return false;
    }
    return f->packet[62] == '=' && f->packet[63] == '=';
}

static void fingerprint(Frame *f) {
    uint8_t digest[32];
#ifdef __APPLE__
    CC_SHA256(f->packet, (CC_LONG)sizeof f->packet, digest);
#else
    SHA256(f->packet, sizeof f->packet, digest);
#endif
    for (unsigned i = 0; i < 8; i++) snprintf(f->ref + 2*i, 3, "%02x", (unsigned)digest[i]);
}

void echo_abort_partial(Echo *e) {
    if (e->partial.part) {
        record(e, "in", "partial", "discarded", -1, NULL, e->partial.part);
        e->partial = (Frame){0};
    }
}

static Reply reject(Echo *e, Reply error, const char *code) {
    echo_abort_partial(e);
    echo_event(e, "in", "reject", code);
    return error;
}

Reply echo_write(Echo *e, const uint8_t *value, size_t length) {
    if (e->stopped) return NOT_REGISTERED;
    if (value && length == 2 && value[0] == 0xf0 && value[1] == 4) {
        echo_abort_partial(e);
        e->registered = true;
        echo_event(e, "in", "register", "combined");
        return OK;
    }
    if (!e->registered) return reject(e, NOT_REGISTERED, "registration_required");
    if (!value || length != VALUE_BYTES) return reject(e, INVALID_LENGTH, "length");
    uint8_t header = value[0], part = value[1];
    if (part == 0) echo_abort_partial(e);
    Frame *f = &e->partial;
    if (header > 3 || part != f->part || (part && header != f->header))
        return reject(e, INVALID_VALUE, "sequence");
    f->header = header;
    memcpy(f->packet + part * PART_BYTES, value + 2, PART_BYTES);
    record(e, "in", "fragment", "write", -1, NULL, part);
    if (++f->part < PARTS) return OK;
    if (!packet_valid(f)) return reject(e, INVALID_VALUE, "packet");
    f->part = 0;
    fingerprint(f);
    int slot = header & 1;
    record(e, "in", "receive", e->node == 2 ? "via_2" : "via_3",
           header < 2 ? slot : 2, f, -1);
    if (e->count == CAPACITY) {
        record(e, "in", "drop", "queue_full", -1, f, -1);
        *f = (Frame){0};
        return FULL;
    }
    e->pending[(e->head + e->count) % CAPACITY] = *f;
    e->count++;
    record(e, "in", "return", "queued", header < 2 ? 2 : slot, f, -1);
    *f = (Frame){0};
    return OK;
}

static void pop(Echo *e) {
    e->pending[e->head] = (Frame){0};
    e->head = (e->head + 1) % CAPACITY;
    e->count--;
}

void echo_pump(Echo *e, Update update, void *context) {
    while (!e->stopped && !e->blocked && e->count && !ferror(e->log)) {
        Frame *f = &e->pending[e->head];
        uint8_t value[VALUE_BYTES] = {f->header, f->part};
        memcpy(value + 2, f->packet + f->part * PART_BYTES, PART_BYTES);
        if (!update(context, value)) {
            e->blocked = true;
            record(e, "in", "flow", "blocked", -1, NULL, f->part);
            break;
        }
        record(e, "in", "fragment", "local", -1, NULL, f->part);
        if (++f->part == PARTS) {
            record(e, "in", "accepted", "corebluetooth", -1, f, -1);
            pop(e);
        }
    }
}

void echo_ready(Echo *e) {
    if (e->stopped || !e->blocked) return;
    e->blocked = false;
    record(e, "in", "flow", "ready", -1, NULL, e->pending[e->head].part);
}

void echo_stop(Echo *e, const char *reason) {
    if (e->stopped) return;
    echo_event(e, "app", "finish", reason);
    echo_abort_partial(e);
    while (e->count) {
        Frame *f = &e->pending[e->head];
        record(e, "in", "drop", "stopped", -1, f, f->part);
        pop(e);
    }
    echo_event(e, "app", "stop", "ok");
    e->registered = e->blocked = false;
    e->stopped = true;
}
