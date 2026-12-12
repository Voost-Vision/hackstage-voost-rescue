#import "DeskRadio.h"
#import "DeskWire.h"
#import "DeskRecovery.h"
#import <CoreBluetooth/CoreBluetooth.h>
#import <dispatch/dispatch.h>

@interface VSTDeskRadio () <CBCentralManagerDelegate, CBPeripheralDelegate>
@end

@implementation VSTDeskRadio {
    void (^_status)(NSString *);
    void (^_packet)(NSInteger, NSString *);
    CBUUID *_serviceID, *_writeID, *_notifyID;
    CBCentralManager *_central;
    CBPeripheral *_peer;
    CBService *_service;
    CBCharacteristic *_write, *_notify;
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
    [self enter:VSTPower reason:_recovery.phase == VSTRetry ? "restart" : "start"];
    _central = [[CBCentralManager alloc] initWithDelegate:self queue:dispatch_get_main_queue()];
    _status(@"Pornire Bluetooth");
}

- (void)clearLink {
    _peer.delegate = nil;
    _peer = nil;
    _service = nil;
    _write = _notify = nil;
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
    [self close];
    [self enter:VSTRetry reason:reason];
    _status(@"Reîncerc conectarea");
}

- (void)enter:(VSTPhase)phase reason:(const char *)reason {
    struct timespec now;
    clock_gettime(CLOCK_MONOTONIC, &now);
    uint64_t ms = (uint64_t)now.tv_sec * 1000 + now.tv_nsec / 1000000;
    VSTEnter(&_recovery, phase, ms, reason);
    unsigned seconds = VSTPhases[phase].seconds;
    if (!seconds) return;
    uint64_t ticket = _recovery.ticket;
    __weak VSTDeskRadio *weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, seconds * (int64_t)NSEC_PER_SEC),
                   dispatch_get_main_queue(), ^{
        VSTDeskRadio *radio = weakSelf;
        if (!radio) return;
        switch (VSTExpire(&radio->_recovery, ticket)) {
            case VSTIgnore: return;
            case VSTRestart: [radio open]; return;
            case VSTTimedOut: [radio retry:VSTTimeoutReason(&radio->_recovery)]; return;
        }
    });
}

- (void)centralManagerDidUpdateState:(CBCentralManager *)central {
    if (central != _central) return;
    if (central.state == CBManagerStatePoweredOn) {
        if (_recovery.phase != VSTPower) return;
        [self enter:VSTScanning reason:"powered_on"];
        [central scanForPeripheralsWithServices:@[_serviceID]
                                       options:@{ CBCentralManagerScanOptionAllowDuplicatesKey: @YES }];
        _status(@"Caut capătul de traseu");
        return;
    }
    [self clearLink];
    switch (central.state) {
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
    [self enter:VSTConnecting reason:"root_found"];
    [central stopScan];
    _peer = peer;
    peer.delegate = self;
    [central connectPeripheral:peer options:nil];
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
        [self retry:error ? "disconnect_error" : "disconnected"];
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
    if (error || !item.isNotifying) { [self retry:"notification_disabled"]; return; }
    if (_recovery.phase != VSTSubscribing) return;
    [self enter:VSTRegistering reason:NULL];
    [self writeRegistration];
    _status(@"Înregistrare");
}

- (void)writeFragment {
    uint8_t value[VSTPart + 2];
    VSTFragment(&_channel, value);
    [self enter:VSTWriting reason:NULL];
    [self writeBytes:value length:sizeof value];
}

- (BOOL)sendSlot:(NSInteger)slot packet:(NSString *)packet {
    if (!VSTOnline(_recovery.phase) || packet.length != VSTLength) return NO;
    NSData *body = [packet dataUsingEncoding:NSASCIIStringEncoding];
    if (!VSTEnqueue(&_channel, slot, body.bytes, body.length)) return NO;
    if (_channel.count == 1) [self writeFragment];
    return YES;
}

- (void)peripheral:(CBPeripheral *)peer didWriteValueForCharacteristic:(CBCharacteristic *)item
             error:(NSError *)error {
    if (peer != _peer || item != _write) return;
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
    if (!VSTCompleteReplyWrite(&_channel, result)) {
        [self retry:_channel.checkingPort ? "port_check_failed" : "write_failed"];
        return;
    }
    if (_channel.checkingPort) {
        [self enter:VSTCheckingPort reason:NULL];
        [self writeRegistration];
    } else if (_channel.count) {
        [self writeFragment];
    } else {
        [self enter:VSTReady reason:NULL];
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
