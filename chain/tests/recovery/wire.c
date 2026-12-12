#include "android_bluetooth_Mac.h"
#include <stdlib.h>
#include "../../../network/mac/radio/DeskWire.h"

// Each JVM hosts one simulated Mac. All callbacks share one virtual clock.
static VSTChannel channel;

static jbyteArray bytes(JNIEnv *env, const uint8_t *source, jsize length) {
    jbyteArray out = (*env)->NewByteArray(env, length);
    if (out) (*env)->SetByteArrayRegion(env, out, 0, length, (const jbyte *)source);
    return out;
}

JNIEXPORT jboolean JNICALL Java_android_bluetooth_Mac_root(JNIEnv *env, jclass type, jbyteArray ids) {
    static const uint8_t service[] = {
        0x63,0xc3,0x1e,0x00,0x0b,0x15,0x4f,0x20,0x99,0xe9,0x2b,0x47,0x3c,0x4e,0x63,0x00
    };
    VSTAdvertisement ad = {0};
    jsize length = (*env)->GetArrayLength(env, ids);
    for (jsize i = 0; i + 16 <= length; i += 16) {
        uint8_t uuid[16];
        (*env)->GetByteArrayRegion(env, ids, i, 16, (jbyte *)uuid);
        VSTObserve(&ad, !memcmp(service, uuid, 16), uuid, 16);
    }
    return VSTIsRoot(ad);
}

JNIEXPORT void JNICALL Java_android_bluetooth_Mac_clear(JNIEnv *env, jclass type) {
    channel = (VSTChannel){0};
}

JNIEXPORT jbyteArray JNICALL Java_android_bluetooth_Mac_receive(JNIEnv *env, jclass type, jbyteArray value) {
    uint8_t part[VSTPart + 2], packet[VSTLength + 1];
    if ((*env)->GetArrayLength(env, value) != sizeof part) return NULL;
    (*env)->GetByteArrayRegion(env, value, 0, sizeof part, (jbyte *)part);
    if (!VSTReceive(&channel, part, sizeof part)) return NULL;
    packet[0] = channel.incoming.slot;
    memcpy(packet + 1, channel.incoming.body, VSTLength);
    return bytes(env, packet, sizeof packet);
}

JNIEXPORT jint JNICALL Java_android_bluetooth_Mac_enqueue(JNIEnv *env, jclass type, jint slot, jbyteArray value) {
    uint8_t body[VSTLength];
    if ((*env)->GetArrayLength(env, value) != sizeof body) return 0;
    (*env)->GetByteArrayRegion(env, value, 0, sizeof body, (jbyte *)body);
    return VSTEnqueue(&channel, slot, body, sizeof body) ? channel.count : 0;
}

JNIEXPORT jboolean JNICALL Java_android_bluetooth_Mac_complete(JNIEnv *env, jclass type, jint status) {
    // The simulator receives the relay's ATT status directly, without NSError.
    VSTWriteResult result = status == 0 ? VSTWriteOK : status == 6 ? VSTWriteRejected : VSTWriteFailed;
    const char *fault = getenv("STABILITY_FAULT");
    if (fault && channel.checkingPort && !strcmp(fault, "port")) result = VSTWriteRejected;
    if (fault && status == 6 && !strcmp(fault, "transport")) result = VSTWriteFailed;
    return VSTCompleteReplyWrite(&channel, result);
}

JNIEXPORT jbyteArray JNICALL Java_android_bluetooth_Mac_fragment(JNIEnv *env, jclass type) {
    if (channel.checkingPort) return bytes(env, VSTDeskRegistration, sizeof VSTDeskRegistration);
    if (!channel.count) return NULL;
    uint8_t part[VSTPart + 2];
    VSTFragment(&channel, part);
    return bytes(env, part, sizeof part);
}
