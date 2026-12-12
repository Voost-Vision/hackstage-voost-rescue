#import "DeskRadio.h"
#import "DeskWire.h"
#import <CoreBluetooth/CoreBluetooth.h>
#import <dispatch/dispatch.h>

typedef NS_ENUM(NSInteger, VSTPhase) {
    VSTStopped, VSTPower, VSTScanning, VSTConnecting, VSTServices, VSTCharacteristics,
    VSTSubscribing, VSTRegistering, VSTReady, VSTRetry
};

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
    VSTPhase _phase;
    VSTChannel _channel;
    NSUInteger _deadline;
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
    if (_phase != VSTStopped) return;
    _phase = VSTPower;
    _central = [[CBCentralManager alloc] initWithDelegate:self queue:dispatch_get_main_queue()];
    _status(@"Pornire Bluetooth");
}

- (void)clearLink {
    ++_deadline;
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
    _phase = VSTStopped;
}

- (void)stop {
    if (_phase == VSTStopped) return;
    [self close];
    _status(@"Oprit");
}

// A new manager separates late callbacks from a new attempt on the same device.
- (void)retry {
    [self close];
    _phase = VSTRetry;
    [self armDeadline:1];
    _status(@"Reîncerc conectarea");
}

- (void)armDeadline:(int)seconds {
    NSUInteger ticket = ++_deadline;
    __weak VSTDeskRadio *weakSelf = self;
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, seconds * (int64_t)NSEC_PER_SEC),
                   dispatch_get_main_queue(), ^{
        VSTDeskRadio *radio = weakSelf;
        if (!radio || ticket != radio->_deadline) return;
        if (radio->_phase == VSTRetry) {
            radio->_phase = VSTStopped;
            [radio start];
        } else {
            [radio retry];
        }
    });
}

- (void)centralManagerDidUpdateState:(CBCentralManager *)central {
    if (central != _central) return;
    if (central.state == CBManagerStatePoweredOn) {
        if (_phase != VSTPower) return;
        _phase = VSTScanning;
        [central scanForPeripheralsWithServices:@[_serviceID]
                                       options:@{ CBCentralManagerScanOptionAllowDuplicatesKey: @YES }];
        _status(@"Caut capătul de traseu");
        return;
    }
    [self clearLink];
    _phase = VSTPower;
    switch (central.state) {
        case CBManagerStatePoweredOff: _status(@"Bluetooth oprit"); break;
        case CBManagerStateUnauthorized: _status(@"Permite accesul la Bluetooth"); break;
        case CBManagerStateUnsupported: _status(@"Bluetooth indisponibil"); break;
        default: _status(@"Aștept Bluetooth"); break;
    }
}

- (void)centralManager:(CBCentralManager *)central didDiscoverPeripheral:(CBPeripheral *)peer
     advertisementData:(NSDictionary<NSString *, id> *)advertisement RSSI:(NSNumber *)RSSI {
    if (central != _central || _phase != VSTScanning ||
        ![advertisement[CBAdvertisementDataIsConnectable] boolValue]) return;
    VSTAdvertisement ad = {0};
    for (CBUUID *uuid in advertisement[CBAdvertisementDataServiceUUIDsKey]) {
        NSData *bytes = uuid.data;
        VSTObserve(&ad, [uuid isEqual:_serviceID], bytes.bytes, bytes.length);
    }
    if (!VSTIsRoot(ad)) return;
    _phase = VSTConnecting;
    [central stopScan];
    _peer = peer;
    peer.delegate = self;
    [self armDeadline:12];
    [central connectPeripheral:peer options:nil];
    _status(@"Conectare");
}

- (void)centralManager:(CBCentralManager *)central didFailToConnectPeripheral:(CBPeripheral *)peer
                 error:(NSError *)error {
    if (central == _central && peer == _peer && _phase == VSTConnecting) [self retry];
}

- (void)centralManager:(CBCentralManager *)central didDisconnectPeripheral:(CBPeripheral *)peer
                 error:(NSError *)error {
    if (central == _central && peer == _peer) [self retry];
}

- (void)centralManager:(CBCentralManager *)central didConnectPeripheral:(CBPeripheral *)peer {
    if (central != _central || peer != _peer || _phase != VSTConnecting) return;
    _phase = VSTServices;
    [self armDeadline:8];
    [peer discoverServices:@[_serviceID]];
}

- (void)peripheral:(CBPeripheral *)peer didDiscoverServices:(NSError *)error {
    if (peer != _peer || _phase != VSTServices) return;
    for (CBService *service in peer.services) {
        if (![service.UUID isEqual:_serviceID]) continue;
        if (_service || !service.isPrimary) { [self retry]; return; }
        _service = service;
    }
    if (error || !_service) { [self retry]; return; }
    _phase = VSTCharacteristics;
    [self armDeadline:8];
    [peer discoverCharacteristics:@[_writeID, _notifyID] forService:_service];
}

- (void)peripheral:(CBPeripheral *)peer didModifyServices:(NSArray<CBService *> *)invalidatedServices {
    if (peer == _peer && _service && [invalidatedServices containsObject:_service]) [self retry];
}

- (void)peripheral:(CBPeripheral *)peer didDiscoverCharacteristicsForService:(CBService *)service
             error:(NSError *)error {
    if (peer != _peer || service != _service || _phase != VSTCharacteristics) return;
    for (CBCharacteristic *item in service.characteristics) {
        if ([item.UUID isEqual:_writeID]) {
            if (_write) { [self retry]; return; }
            _write = item;
        } else if ([item.UUID isEqual:_notifyID]) {
            if (_notify) { [self retry]; return; }
            _notify = item;
        }
    }
    if (error || !(_write.properties & CBCharacteristicPropertyWrite) ||
        !(_notify.properties & CBCharacteristicPropertyNotify) ||
        (_notify.properties & CBCharacteristicPropertyNotifyEncryptionRequired) ||
        [peer maximumWriteValueLengthForType:CBCharacteristicWriteWithResponse] < VSTPart + 2) {
        [self retry];
        return;
    }
    _phase = VSTSubscribing;
    [self armDeadline:8];
    [peer setNotifyValue:YES forCharacteristic:_notify];
}

- (void)writeBytes:(const uint8_t *)bytes length:(NSUInteger)length {
    [self armDeadline:8];
    [_peer writeValue:[NSData dataWithBytes:bytes length:length]
    forCharacteristic:_write type:CBCharacteristicWriteWithResponse];
}

- (void)writeRegistration {
    [self writeBytes:VSTDeskRegistration length:sizeof VSTDeskRegistration];
}

- (void)peripheral:(CBPeripheral *)peer didUpdateNotificationStateForCharacteristic:(CBCharacteristic *)item
             error:(NSError *)error {
    if (peer != _peer || item != _notify) return;
    if (error || !item.isNotifying) { [self retry]; return; }
    if (_phase != VSTSubscribing) return;
    _phase = VSTRegistering;
    [self writeRegistration];
    _status(@"Înregistrare");
}

- (void)writeFragment {
    uint8_t value[VSTPart + 2];
    VSTFragment(&_channel, value);
    [self writeBytes:value length:sizeof value];
}

- (BOOL)sendSlot:(NSInteger)slot packet:(NSString *)packet {
    if (_phase != VSTReady || packet.length != VSTLength) return NO;
    NSData *body = [packet dataUsingEncoding:NSASCIIStringEncoding];
    if (!VSTEnqueue(&_channel, slot, body.bytes, body.length)) return NO;
    if (_channel.count == 1) [self writeFragment];
    return YES;
}

- (void)peripheral:(CBPeripheral *)peer didWriteValueForCharacteristic:(CBCharacteristic *)item
             error:(NSError *)error {
    if (peer != _peer || item != _write) return;
    if (_phase != VSTReady || !_channel.count) {
        if (error) { [self retry]; return; }
        if (_phase == VSTRegistering) {
            ++_deadline;
            _phase = VSTReady;
            _status(@"Conectat");
        }
        return;
    }
    VSTWriteResult result = VSTWriteOK;
    if (error) {
        BOOL rejected = [error.domain isEqualToString:CBATTErrorDomain] &&
                        error.code == CBATTErrorRequestNotSupported &&
                        peer.state == CBPeripheralStateConnected && _notify.isNotifying;
        result = rejected ? VSTWriteRejected : VSTWriteFailed;
    }
    if (!VSTCompleteReplyWrite(&_channel, result)) { [self retry]; return; }
    ++_deadline;
    if (_channel.checkingPort) [self writeRegistration];
    else if (_channel.count) [self writeFragment];
}

- (void)peripheral:(CBPeripheral *)peer didUpdateValueForCharacteristic:(CBCharacteristic *)item
             error:(NSError *)error {
    if (peer != _peer || item != _notify || _phase != VSTReady) return;
    if (error) { [self retry]; return; }
    NSData *value = item.value;
    if (!VSTReceive(&_channel, value.bytes, value.length)) return;
    NSString *packet = [[NSString alloc] initWithBytes:_channel.incoming.body
                                              length:VSTLength encoding:NSASCIIStringEncoding];
    _packet(_channel.incoming.slot, packet);
}

@end
