#ifndef VST_DESK_WIRE_H
#define VST_DESK_WIRE_H

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum { VSTRootLength = 5, VSTRouteProofLength = 2 + VSTRootLength };

// One observation only. A second VRM UUID makes the advertisement ambiguous.
typedef struct {
    bool service, route, rejected;
    uint8_t root[VSTRootLength];
} VSTAdvertisement;

static inline void VSTObserve(VSTAdvertisement *ad, bool service, const uint8_t *uuid, size_t length) {
    if (service) ad->service = true;
    if (length != 16 || memcmp(uuid, "VRM", 3)) return;
    // The automatic root has one nonzero marker and no descendants.
    static const uint8_t zero[8] = {0};
    if (ad->route || uuid[3] != 0x72 || !memcmp(uuid + 4, zero, 4) || memcmp(uuid + 8, zero, 8))
        ad->rejected = true;
    else
        memcpy(ad->root, uuid + 3, sizeof ad->root);
    ad->route = true;
}

static inline bool VSTIsRoot(VSTAdvertisement ad) {
    return ad.service && ad.route && !ad.rejected;
}

enum { VSTPart = 16, VSTParts = 4, VSTLength = VSTParts * VSTPart, VSTCapacity = 8 };
static const uint8_t VSTDeskRegistration[] = {0xf0, 2};

// Extended registration (F0 04) checks all five route bytes on the relay.
static inline void VSTRouteProof(const VSTAdvertisement *ad, uint8_t proof[VSTRouteProofLength]) {
    proof[0] = 0xf0;
    proof[1] = 4;
    memcpy(proof + 2, ad->root, sizeof ad->root);
}

typedef struct {
    uint8_t slot, body[VSTLength];
} VSTPacket;

static inline bool VSTValid(const uint8_t *body) {
    for (size_t i = 0; i < VSTLength - 2; ++i) {
        uint8_t c = body[i];
        if ((c < 'a' || c > 'z') && (c < 'A' || c > 'Z') &&
            (c < '0' || c > '9') && c != '+' && c != '/') return false;
    }
    return body[VSTLength - 2] == '=' && body[VSTLength - 1] == '=';
}

typedef struct {
    VSTPacket incoming, replies[VSTCapacity];
    unsigned expected, first, count, part;
    bool checkingPort;
} VSTChannel;

// Notifications on this characteristic form a single ordered stream.
static inline bool VSTReceive(VSTChannel *channel, const uint8_t *value, size_t length) {
    unsigned expected = channel->expected;
    channel->expected = 0;
    if (length != VSTPart + 2 || value[0] > 1 || value[1] >= VSTParts) return false;
    VSTPacket *packet = &channel->incoming;
    unsigned index = value[1];
    if (index == 0) packet->slot = value[0];
    else if (index != expected || packet->slot != value[0]) return false;
    memcpy(packet->body + index * VSTPart, value + 2, VSTPart);
    if (index + 1 == VSTParts) return VSTValid(packet->body);
    channel->expected = index + 1;
    return false;
}

static inline bool VSTEnqueue(VSTChannel *channel, intptr_t slot, const uint8_t *body, size_t length) {
    if (slot < 0 || slot > 1 || length != VSTLength ||
        channel->count == VSTCapacity || !VSTValid(body)) return false;
    VSTPacket *packet = &channel->replies[(channel->first + channel->count) % VSTCapacity];
    packet->slot = (uint8_t)slot;
    memcpy(packet->body, body, VSTLength);
    ++channel->count;
    return true;
}

// Only the head can have a write in flight.
static inline void VSTFragment(const VSTChannel *channel, uint8_t value[VSTPart + 2]) {
    const VSTPacket *packet = &channel->replies[channel->first];
    value[0] = packet->slot;
    value[1] = (uint8_t)channel->part;
    memcpy(value + 2, packet->body + channel->part * VSTPart, VSTPart);
}

static inline void VSTRemoveReply(VSTChannel *channel) {
    channel->part = 0;
    channel->first = (channel->first + 1) % VSTCapacity;
    --channel->count;
}

static inline void VSTWritten(VSTChannel *channel) {
    if (++channel->part == VSTParts) VSTRemoveReply(channel);
}

typedef enum { VSTWriteOK, VSTWriteRejected, VSTWriteFailed } VSTWriteResult;

// A released route and a lost desk registration can both cause ATT rejection.
// Reserve the rejected head during one idempotent port check so that enqueuing
// another reply cannot start a second write. Never resume a rejected fragment.
// False requires connection recovery, including any failure of the check.
static inline bool VSTCompleteReplyWrite(VSTChannel *channel, VSTWriteResult result) {
    if (!channel->count) return false;
    if (result == VSTWriteRejected && !channel->checkingPort) {
        channel->checkingPort = true;
        return true;
    }
    if (result != VSTWriteOK) return false;
    if (channel->checkingPort) {
        channel->checkingPort = false;
        VSTRemoveReply(channel);
    } else {
        VSTWritten(channel);
    }
    return true;
}

#endif
