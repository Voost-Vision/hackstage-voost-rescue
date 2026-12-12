#include "DeskWire.h"
#include "DeskRecovery.h"
#ifdef __OBJC__
#import "DeskRadio.h"
#import <CoreBluetooth/CoreBluetooth.h>
#import <dispatch/dispatch.h>
#endif

// Each successful write returns to ready or starts the next fragment.
// Only an uninterrupted idle interval can arm a new registration check.
static unsigned VSTTimerSeconds(VSTPhase phase) {
    if (phase == VSTPower) return 8;
    if (phase == VSTReady) return 10;
    return VSTPhases[phase].seconds;
}

typedef enum {
    VSTNoAction, VSTRecheck, VSTPowerChanged, VSTPowerTimeout, VSTLinkLost, VSTProbePort
} VSTInspection;

static VSTInspection VSTInspect(const VSTRecovery *state, uint64_t ticket,
                                CBManagerState previous, CBManagerState power, bool linked) {
    if (ticket != state->ticket || (state->phase != VSTPower && state->phase != VSTReady))
        return VSTNoAction;
    if (power != previous) return VSTPowerChanged;
    if (state->phase == VSTPower) {
        if (power == CBManagerStateUnknown || power == CBManagerStateResetting)
            return VSTPowerTimeout;
        return VSTRecheck; // Explicitly off, denied or unsupported.
    }
    // Both properties can stay stale. Confirm the subscription with F0 02.
    return linked ? VSTProbePort : VSTLinkLost;
}

static inline bool VSTMayReconnect(VSTPhase phase, VSTAdvertisement root, CBManagerState power) {
    return VSTOnline(phase) && VSTIsRoot(root) && power == CBManagerStatePoweredOn;
}

static bool VSTCompleteWrite(VSTPhase phase, VSTChannel *channel, VSTWriteResult result) {
    // An idle check, unlike the check after ATT rejection, owns no queue head.
    if (phase == VSTCheckingPort && !channel->checkingPort) return result == VSTWriteOK;
    return VSTCompleteReplyWrite(channel, result);
}

typedef enum { VSTNotQueued, VSTQueued, VSTWriteNow } VSTSubmission;

static VSTSubmission VSTSubmit(VSTPhase phase, VSTChannel *channel, intptr_t slot,
                               const uint8_t *body, size_t length) {
    if (!VSTOnline(phase) || !VSTEnqueue(channel, slot, body, length)) return VSTNotQueued;
    // Even an empty queue can have a port check in flight.
    return phase == VSTReady ? VSTWriteNow : VSTQueued;
}

#ifdef __OBJC__
@interface VSTDeskRadio () <CBCentralManagerDelegate, CBPeripheralDelegate>
@end

@implementation VSTDeskRadio {
    void (^_status)(NSString *);
    void (^_packet)(NSInteger, NSString *);
    CBUUID *_serviceID, *_writeID, *_notifyID;
    CBCentralManager *_central;
    CBManagerState _observedPower;
    CBPeripheral *_peer;
    CBService *_service;
    CBCharacteristic *_write, *_notify;
    NSUUID *_reconnectID;
    VSTAdvertisement _root;
    BOOL _verifyRoute;
    VSTRecovery _recovery;
    VSTChannel _channel;
}

- (instancetype)initWithStatus:(void (^)(NSString *))status packet:(void (^)(NSInteger, NSString *))packet {
    if ((self = [super init])) {
        _status = [status copy];
        _packet = [packet copy];
        _serviceID = [CBUUID UUIDWithString:@"63c31e00-0b15-4f20-99e9-2b473c4e6300"];
        _writeID = [CBUUID UUIDWithString:@"63c31e01-0b15-4f20-99e9-2b473c4e6300"];
        _notifyID = [CBUUID UUIDWithString:@"63c31e02-0b15-4f20-99e9-2b473c4e6300"];
    }
    return self;
}

- (void)start {
    if (_recovery.phase != VSTStopped) return;
    [self open];
}

- (void)open {
    _observedPower = CBManagerStateUnknown;
    [self enter:VSTPower reason:_recovery.phase == VSTRetry ? "restart" : "start"];
    _central = [[CBCentralManager alloc] initWithDelegate:self queue:dispatch_get_main_queue()];
    _status(@"Pornire Bluetooth");
}

- (void)clearLink {
    _peer.delegate = nil;
    _peer = nil;
    _service = nil;
    _write = _notify = nil;
    _reconnectID = nil;
    _root = (VSTAdvertisement){0};
    _verifyRoute = NO;
    _channel = (VSTChannel){0};
}

- (void)close {
    _central.delegate = nil;
    if (_central.state == CBManagerStatePoweredOn) {
        if (_central.isScanning) [_central stopScan];
        if (_peer && _peer.state != CBPeripheralStateDisconnected)
            [_central cancelPeripheralConnection:_peer];
    }
    [self clearLink];
    _central = nil;
}

- (void)stop {
    if (_recovery.phase == VSTStopped) return;
    [self close];
    [self enter:VSTStopped reason:"stop"];
    _status(@"Oprit");
}

// A new manager separates late callbacks from a new attempt on the same device.
- (void)retry:(const char *)reason {
    [self retry:reason reconnect:NO];
}

- (void)retry:(const char *)reason reconnect:(BOOL)reconnect {
    NSUUID *identifier = reconnect && VSTMayReconnect(_recovery.phase, _root, _central.state)
                         ? _peer.identifier : nil;
    VSTAdvertisement root = _root;
    [self close];
    if (identifier) {
        _reconnectID = identifier;
        _root = root;
    }
    [self enter:VSTRetry reason:reason];
    _status(@"Reîncerc conectarea");
}

- (void)enter:(VSTPhase)phase reason:(const char *)reason {
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    uint64_t ms = (uint64_t)now.tv_sec * 1000 + now.tv_nsec / 1000000;
    VSTEnter(&_recovery, phase, ms, reason);
    [self armTimer];
}

- (void)armTimer {
    unsigned seconds = VSTTimerSeconds(_recovery.phase);
    if (!seconds) return;
    uint64_t ticket = _recovery.ticket;
    __weak VSTDeskRadio *weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, seconds * (int64_t)NSEC_PER_SEC),
                   dispatch_get_main_queue(), ^{
        VSTDeskRadio *radio = weakSelf;
        if (!radio || ticket != radio->_recovery.ticket) return;
        switch (VSTExpire(&radio->_recovery, ticket)) {
            case VSTIgnore: [radio inspect:ticket]; return;
            case VSTRestart: [radio open]; return;
            case VSTTimedOut: [radio retry:VSTTimeoutReason(&radio->_recovery)]; return;
        }
    });
}

- (void)inspect:(uint64_t)ticket {
    CBManagerState power = _central.state;
    BOOL linked = power == CBManagerStatePoweredOn && _peer.state == CBPeripheralStateConnected &&
                  _notify.isNotifying;
    switch (VSTInspect(&_recovery, ticket, _observedPower, power, linked)) {
        case VSTNoAction: return;
        case VSTRecheck: [self armTimer]; return;
        case VSTPowerChanged: [self updatePower:power]; return;
        case VSTPowerTimeout: [self retry:"power_timeout"]; return;
        case VSTLinkLost:
            [self retry:"link_lost" reconnect:_peer.state == CBPeripheralStateDisconnected];
            return;
        case VSTProbePort:
            [self enter:VSTCheckingPort reason:"idle_check"];
            [self writeRegistration];
            return;
    }
}

- (void)centralManagerDidUpdateState:(CBCentralManager *)central {
    if (central == _central) [self updatePower:central.state];
}

- (void)updatePower:(CBManagerState)power {
    if (power == _observedPower) return;
    _observedPower = power;
    if (power == CBManagerStatePoweredOn) {
        if (_recovery.phase != VSTPower) return;
        if (_reconnectID) {
            // Consume the attempt before connecting. A failure goes back to scanning.
            NSUUID *identifier = _reconnectID;
            _reconnectID = nil;
            CBPeripheral *peer = [_central retrievePeripheralsWithIdentifiers:@[identifier]].firstObject;
            if ([peer.identifier isEqual:identifier]) {
                _verifyRoute = YES;
                [self connect:peer reason:"known_root_retry"];
                return;
            }
            _root = (VSTAdvertisement){0};
        }
        [self enter:VSTScanning reason:"powered_on"];
        [_central scanForPeripheralsWithServices:@[_serviceID]
                                        options:@{ CBCentralManagerScanOptionAllowDuplicatesKey: @YES }];
        _status(@"Caut capătul de traseu");
        return;
    }
    [self clearLink];
    switch (power) {
        case CBManagerStatePoweredOff:
            [self enter:VSTPower reason:"powered_off"];
            _status(@"Bluetooth oprit");
            break;
        case CBManagerStateUnauthorized:
            [self enter:VSTPower reason:"unauthorized"];
            _status(@"Permite accesul la Bluetooth");
            break;
        case CBManagerStateUnsupported:
            [self enter:VSTPower reason:"unsupported"];
            _status(@"Bluetooth indisponibil");
            break;
        default:
            [self enter:VSTPower reason:"waiting_for_power"];
            _status(@"Aștept Bluetooth");
            break;
    }
}

- (void)centralManager:(CBCentralManager *)central didDiscoverPeripheral:(CBPeripheral *)peer
     advertisementData:(NSDictionary<NSString *, id> *)advertisement RSSI:(NSNumber *)RSSI {
    if (central != _central || _recovery.phase != VSTScanning) return;
    _recovery.sawAdvertisement = true;
    if (![advertisement[CBAdvertisementDataIsConnectable] boolValue]) return;
    VSTAdvertisement ad = {0};
    for (CBUUID *uuid in advertisement[CBAdvertisementDataServiceUUIDsKey]) {
        NSData *bytes = uuid.data;
        VSTObserve(&ad, [uuid isEqual:_serviceID], bytes.bytes, bytes.length);
    }
    if (!VSTIsRoot(ad)) return;
    [central stopScan];
    _root = ad;
    [self connect:peer reason:"root_found"];
}

- (void)connect:(CBPeripheral *)peer reason:(const char *)reason {
    [self enter:VSTConnecting reason:reason];
    _peer = peer;
    peer.delegate = self;
    [_central connectPeripheral:peer options:nil];
    _status(@"Conectare");
}

- (void)centralManager:(CBCentralManager *)central didFailToConnectPeripheral:(CBPeripheral *)peer
                 error:(NSError *)error {
    if (central == _central && peer == _peer && _recovery.phase == VSTConnecting)
        [self retry:"connect_failed"];
}

- (void)centralManager:(CBCentralManager *)central didDisconnectPeripheral:(CBPeripheral *)peer
                 error:(NSError *)error {
    if (central == _central && peer == _peer)
        [self retry:error ? "disconnect_error" : "disconnected" reconnect:YES];
}

- (void)centralManager:(CBCentralManager *)central didConnectPeripheral:(CBPeripheral *)peer {
    if (central != _central || peer != _peer || _recovery.phase != VSTConnecting) return;
    [self enter:VSTServices reason:NULL];
    [peer discoverServices:@[_serviceID]];
}

- (void)peripheral:(CBPeripheral *)peer didDiscoverServices:(NSError *)error {
    if (peer != _peer || _recovery.phase != VSTServices) return;
    for (CBService *service in peer.services) {
        if (![service.UUID isEqual:_serviceID]) continue;
        if (_service || !service.isPrimary) { [self retry:"invalid_service"]; return; }
        _service = service;
    }
    if (error || !_service) { [self retry:"service_discovery_failed"]; return; }
    [self enter:VSTCharacteristics reason:NULL];
    [peer discoverCharacteristics:@[_writeID, _notifyID] forService:_service];
}

- (void)peripheral:(CBPeripheral *)peer didModifyServices:(NSArray<CBService *> *)invalidatedServices {
    if (peer == _peer && _service && [invalidatedServices containsObject:_service])
        [self retry:"service_invalidated"];
}

- (void)peripheral:(CBPeripheral *)peer didDiscoverCharacteristicsForService:(CBService *)service
             error:(NSError *)error {
    if (peer != _peer || service != _service || _recovery.phase != VSTCharacteristics) return;
    for (CBCharacteristic *item in service.characteristics) {
        if ([item.UUID isEqual:_writeID]) {
            if (_write) { [self retry:"duplicate_write"]; return; }
            _write = item;
        } else if ([item.UUID isEqual:_notifyID]) {
            if (_notify) { [self retry:"duplicate_notify"]; return; }
            _notify = item;
        }
    }
    if (error || !(_write.properties & CBCharacteristicPropertyWrite) ||
        !(_notify.properties & CBCharacteristicPropertyNotify) ||
        (_notify.properties & CBCharacteristicPropertyNotifyEncryptionRequired) ||
        [peer maximumWriteValueLengthForType:CBCharacteristicWriteWithResponse] < VSTPart + 2) {
        [self retry:"invalid_characteristics"];
        return;
    }
    [self enter:VSTSubscribing reason:NULL];
    [peer setNotifyValue:YES forCharacteristic:_notify];
}

- (void)writeBytes:(const uint8_t *)bytes length:(NSUInteger)length {
    [_peer writeValue:[NSData dataWithBytes:bytes length:length]
    forCharacteristic:_write type:CBCharacteristicWriteWithResponse];
}

- (void)writeRegistration {
    [self writeBytes:VSTDeskRegistration length:sizeof VSTDeskRegistration];
}

- (void)peripheral:(CBPeripheral *)peer didUpdateNotificationStateForCharacteristic:(CBCharacteristic *)item
             error:(NSError *)error {
    if (peer != _peer || item != _notify) return;
    if (_recovery.phase == VSTUnsubscribing) {
        if (error || item.isNotifying) { [self retry:"route_release_failed"]; return; }
        _verifyRoute = NO;
        [self enter:VSTSubscribing reason:NULL];
        [peer setNotifyValue:YES forCharacteristic:item];
        return;
    }
    if (error || !item.isNotifying) { [self retry:"notification_disabled"]; return; }
    if (_recovery.phase != VSTSubscribing) return;
    if (_verifyRoute) {
        uint8_t proof[VSTRouteProofLength];
        VSTRouteProof(&_root, proof);
        [self enter:VSTVerifyingRoute reason:NULL];
        [self writeBytes:proof length:sizeof proof];
        return;
    }
    [self enter:VSTRegistering reason:NULL];
    [self writeRegistration];
    _status(@"Înregistrare");
}

- (void)writeFragment:(const char *)reason {
    uint8_t value[VSTPart + 2];
    VSTFragment(&_channel, value);
    [self enter:VSTWriting reason:reason];
    [self writeBytes:value length:sizeof value];
}

- (BOOL)sendSlot:(NSInteger)slot packet:(NSString *)packet {
    if (packet.length != VSTLength) return NO;
    NSData *body = [packet dataUsingEncoding:NSASCIIStringEncoding];
    VSTSubmission result = VSTSubmit(_recovery.phase, &_channel, slot, body.bytes, body.length);
    if (result == VSTWriteNow) [self writeFragment:NULL];
    return result != VSTNotQueued;
}

- (void)peripheral:(CBPeripheral *)peer didWriteValueForCharacteristic:(CBCharacteristic *)item
             error:(NSError *)error {
    if (peer != _peer || item != _write) return;
    if (_recovery.phase == VSTVerifyingRoute) {
        if (error) { [self retry:"route_proof_failed"]; return; }
        // The proof briefly registers a combined role. CCCD off releases it
        // before another subscription can register the actual desk port.
        [self enter:VSTUnsubscribing reason:"route_verified"];
        [peer setNotifyValue:NO forCharacteristic:_notify];
        return;
    }
    if (_recovery.phase == VSTRegistering) {
        if (error) { [self retry:"registration_failed"]; return; }
        [self enter:VSTReady reason:"registered"];
        _status(@"Conectat");
        return;
    }
    if (_recovery.phase != VSTWriting && _recovery.phase != VSTCheckingPort) return;
    VSTWriteResult result = VSTWriteOK;
    if (error) {
        BOOL rejected = [error.domain isEqualToString:CBATTErrorDomain] &&
                        error.code == CBATTErrorRequestNotSupported &&
                        peer.state == CBPeripheralStateConnected && _notify.isNotifying;
        result = rejected ? VSTWriteRejected : VSTWriteFailed;
    }
    if (!VSTCompleteWrite(_recovery.phase, &_channel, result)) {
        [self retry:_recovery.phase == VSTCheckingPort ? "port_check_failed" : "write_failed"];
        return;
    }
    const char *reason = _recovery.phase == VSTCheckingPort ? "port_ok" : NULL;
    if (_channel.checkingPort) {
        [self enter:VSTCheckingPort reason:NULL];
        [self writeRegistration];
    } else if (_channel.count) {
        [self writeFragment:reason];
    } else {
        [self enter:VSTReady reason:reason];
    }
}

- (void)peripheral:(CBPeripheral *)peer didUpdateValueForCharacteristic:(CBCharacteristic *)item
             error:(NSError *)error {
    if (peer != _peer || item != _notify || !VSTOnline(_recovery.phase)) return;
    if (error) { [self retry:"notification_failed"]; return; }
    NSData *value = item.value;
    if (!VSTReceive(&_channel, value.bytes, value.length)) return;
    NSString *packet = [[NSString alloc] initWithBytes:_channel.incoming.body
                                              length:VSTLength encoding:NSASCIIStringEncoding];
    _packet(_channel.incoming.slot, packet);
}

@end
#endif
