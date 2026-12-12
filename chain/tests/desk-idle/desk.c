#define _POSIX_C_SOURCE 200809L
#include <assert.h>

typedef enum {
    CBManagerStateUnknown, CBManagerStateResetting, CBManagerStatePoweredOn
} CBManagerState;
#include "DeskRadio.m"
// Share one channel with the existing JNI advertisement and notification decoders.
// DeskRadio.m includes the selected DeskWire.h first.
#include "../recovery/wire.c"

static VSTRecovery state;

JNIEXPORT void JNICALL Java_android_bluetooth_Mac_start(JNIEnv *env, jclass type, jlong now) {
    channel = (VSTChannel){0};
    VSTEnter(&state, VSTRegistering, now, NULL);
}

JNIEXPORT jlong JNICALL Java_android_bluetooth_Mac_ticket(JNIEnv *env, jclass type) {
    return state.ticket;
}

JNIEXPORT jint JNICALL Java_android_bluetooth_Mac_delay(JNIEnv *env, jclass type) {
    return VSTTimerSeconds(state.phase) * 1000;
}

JNIEXPORT jboolean JNICALL Java_android_bluetooth_Mac_expired(JNIEnv *env, jclass type, jlong now) {
    if (VSTExpire(&state, state.ticket) == VSTTimedOut) return true;
    CBManagerState on = CBManagerStatePoweredOn;
    assert(VSTInspect(&state, state.ticket, on, on, true) == VSTProbePort);
    VSTEnter(&state, VSTCheckingPort, now, NULL);
    return false;
}

JNIEXPORT jbyteArray JNICALL Java_android_bluetooth_Mac_output(JNIEnv *env, jclass type) {
    if (state.phase == VSTReady) return NULL;
    if (state.phase == VSTRegistering || state.phase == VSTCheckingPort)
        return bytes(env, VSTDeskRegistration, sizeof VSTDeskRegistration);
    assert(state.phase == VSTWriting && channel.count);
    return Java_android_bluetooth_Mac_fragment(env, type);
}

JNIEXPORT jboolean JNICALL Java_android_bluetooth_Mac_written(JNIEnv *env, jclass type, jint status, jlong now) {
    if (state.phase == VSTRegistering) {
        if (status != 0) return false;
    } else {
        VSTWriteResult result = status == 0 ? VSTWriteOK : status == 6 ? VSTWriteRejected : VSTWriteFailed;
        if (!VSTCompleteWrite(state.phase, &channel, result)) return false;
    }
    VSTEnter(&state, channel.checkingPort ? VSTCheckingPort : channel.count ? VSTWriting : VSTReady, now, NULL);
    return true;
}

JNIEXPORT jboolean JNICALL Java_android_bluetooth_Mac_submit(
        JNIEnv *env, jclass type, jint slot, jbyteArray value, jlong now) {
    uint8_t body[VSTLength];
    assert((*env)->GetArrayLength(env, value) == sizeof body);
    (*env)->GetByteArrayRegion(env, value, 0, sizeof body, (jbyte *)body);
    VSTSubmission submission = VSTSubmit(state.phase, &channel, slot, body, sizeof body);
    assert(submission != VSTNotQueued);
    if (submission != VSTWriteNow) return false;
    VSTEnter(&state, VSTWriting, now, NULL);
    return true;
}
