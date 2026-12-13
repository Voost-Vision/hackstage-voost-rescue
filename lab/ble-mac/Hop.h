#ifndef VOOST_HOP_H
#define VOOST_HOP_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

// Message numbers 0,1 are alerts, 2,3 receipts, 4,5 takeovers. Low bit = slot.
// Only five can be issued in one round. The radio has one outstanding write.
typedef struct {
    uint8_t packet[64];
    int32_t sent, arrived;
    bool submitted;
} HopMessage;

typedef struct {
    HopMessage messages[6];
    int32_t pick, limit, link, written, returned, rejected, duplicates;
    int32_t sending, part, header, expected;
    bool busy;
    uint8_t incoming[64];
} Hop;

void hop_reset(Hop *h, int32_t pick, int32_t limit);
void hop_ready(Hop *h, int32_t ms);
int32_t hop_next(const Hop *h, int32_t ms);
bool hop_queue(Hop *h, int32_t message, const uint8_t *base64, size_t count, int32_t ms);
bool hop_write(Hop *h, uint8_t part[18]);
bool hop_written(Hop *h);
void hop_notification(Hop *h, const uint8_t *part, size_t count, int32_t ms);
int32_t hop_sent(const Hop *h, int32_t message);
int32_t hop_arrived(const Hop *h, int32_t message);
bool hop_complete(const Hop *h);

#endif
