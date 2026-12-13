#import <AppKit/AppKit.h>
#import <CoreBluetooth/CoreBluetooth.h>
#include <fcntl.h>
#include <signal.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include "echo.h"

// All CoreBluetooth callbacks, shutdown and queue operations run on the main queue.
@interface LabEnd : NSObject <NSApplicationDelegate, CBPeripheralManagerDelegate> {
    Echo _echo;
    CBPeripheralManager *_manager;
    CBMutableService *_service;
    CBMutableCharacteristic *_input, *_output;
    CBCentral *_subscriber;
    NSStatusItem *_item;
    dispatch_source_t _timer, _term, _interrupt;
    unsigned _seconds;
    BOOL _published;
}
- (BOOL)configure:(const char *)mode seconds:(const char *)seconds file:(const char *)path;
- (BOOL)offer:(const uint8_t *)value;
@end

static bool update(void *context, const uint8_t value[VALUE_BYTES]) {
    return [(__bridge LabEnd *)context offer:value];
}

static CBATTError attResult(Reply result) {
    switch (result) {
        case OK: return CBATTErrorSuccess;
        case NOT_REGISTERED: return CBATTErrorWriteNotPermitted;
        case INVALID_LENGTH: return CBATTErrorInvalidAttributeValueLength;
        case INVALID_VALUE: return CBATTErrorRequestNotSupported;
        case FULL: return CBATTErrorInsufficientResources;
    }
    return CBATTErrorUnlikelyError;
}

@implementation LabEnd
- (BOOL)configure:(const char *)mode seconds:(const char *)seconds file:(const char *)path {
    if (path[0] != '/' || strlen(seconds) > 3 || strspn(seconds, "0123456789") != strlen(seconds))
        return NO;
    _seconds = (unsigned)atoi(seconds);
    if (_seconds < 1 || _seconds > 600) return NO;
    int fd = open(path, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, 0600);
    if (fd < 0) return NO;
    FILE *log = fdopen(fd, "w");
    if (!log) { close(fd); return NO; }
    uint64_t session;
    arc4random_buf(&session, sizeof session);
    if (!echo_start(&_echo, mode, log, session)) { fclose(log); return NO; }
    return YES;
}

- (void)shutdown:(const char *)reason {
    if (_echo.stopped) return;
    _manager.delegate = nil;
    if (_manager.state == CBManagerStatePoweredOn) {
        [_manager stopAdvertising];
        if (_published) [_manager removeService:_service];
    }
    _subscriber = nil;
    echo_stop(&_echo, reason);
    fclose(_echo.log);
    if (_item) [NSStatusBar.systemStatusBar removeStatusItem:_item];
}

- (void)finish:(const char *)reason {
    if (_echo.stopped) return;
    [self shutdown:reason];
    [NSApp terminate:nil];
}

- (void)stopLab:(id)sender { [self finish:"manual"]; }
- (void)applicationWillTerminate:(NSNotification *)note { [self shutdown:"terminate"]; }
- (void)willSleep:(NSNotification *)note { [self finish:"sleep"]; }

- (dispatch_source_t)handleSignal:(int)number {
    signal(number, SIG_IGN);
    dispatch_source_t source = dispatch_source_create(DISPATCH_SOURCE_TYPE_SIGNAL, number, 0,
                                                       dispatch_get_main_queue());
    dispatch_source_set_event_handler(source, ^{ [self finish:"signal"]; });
    dispatch_resume(source);
    return source;
}

- (void)applicationDidFinishLaunching:(NSNotification *)note {
    _timer = dispatch_source_create(DISPATCH_SOURCE_TYPE_TIMER, 0, 0, dispatch_get_main_queue());
    dispatch_source_set_timer(_timer, dispatch_walltime(NULL, (int64_t)_seconds * NSEC_PER_SEC),
                              DISPATCH_TIME_FOREVER, 0);
    dispatch_source_set_event_handler(_timer, ^{ [self finish:"timeout"]; });
    dispatch_resume(_timer);
    _term = [self handleSignal:SIGTERM];
    _interrupt = [self handleSignal:SIGINT];
    [NSWorkspace.sharedWorkspace.notificationCenter addObserver:self selector:@selector(willSleep:)
                                                          name:NSWorkspaceWillSleepNotification object:nil];

    _item = [NSStatusBar.systemStatusBar statusItemWithLength:NSVariableStatusItemLength];
    _item.button.title = [NSString stringWithFormat:@"Exercițiu BLE R%d", _echo.node];
    NSMenu *menu = [[NSMenu alloc] initWithTitle:@"Ecou de laborator"];
    NSMenuItem *stop = [menu addItemWithTitle:@"Oprește ecoul" action:@selector(stopLab:) keyEquivalent:@""];
    stop.target = self;
    _item.menu = menu;

    echo_event(&_echo, "app", "status", "waiting_bluetooth");
    _manager = [[CBPeripheralManager alloc] initWithDelegate:self queue:dispatch_get_main_queue()
                             options:@{CBPeripheralManagerOptionShowPowerAlertKey: @NO}];
}

- (void)peripheralManagerDidUpdateState:(CBPeripheralManager *)manager {
    if (_echo.stopped) return;
    switch (manager.state) {
        case CBManagerStatePoweredOn: break;
        case CBManagerStateUnauthorized: [self finish:"unauthorized"]; return;
        case CBManagerStatePoweredOff: [self finish:"powered_off"]; return;
        case CBManagerStateUnsupported: [self finish:"unsupported"]; return;
        default:
            if (_service) [self finish:"state_lost"];
            return;
    }
    if (_service) return;
    _service = [[CBMutableService alloc] initWithType:[CBUUID UUIDWithString:@(_echo.service)] primary:YES];
    _input = [[CBMutableCharacteristic alloc] initWithType:[CBUUID UUIDWithString:@LAB_INPUT]
                   properties:CBCharacteristicPropertyRead | CBCharacteristicPropertyWrite value:nil
                   permissions:CBAttributePermissionsReadable | CBAttributePermissionsWriteable];
    _output = [[CBMutableCharacteristic alloc] initWithType:[CBUUID UUIDWithString:@LAB_OUTPUT]
                   properties:CBCharacteristicPropertyNotify value:nil permissions:0];
    _service.characteristics = @[_input, _output];
    [manager addService:_service];
}

- (void)peripheralManager:(CBPeripheralManager *)manager didAddService:(CBService *)service
                    error:(NSError *)error {
    if (_echo.stopped) return;
    if (error || ![service.UUID isEqual:_service.UUID]) { [self finish:"service_failed"]; return; }
    _published = YES;
    [manager startAdvertising:@{CBAdvertisementDataServiceUUIDsKey: @[_service.UUID]}];
}

- (void)peripheralManagerDidStartAdvertising:(CBPeripheralManager *)manager error:(NSError *)error {
    if (_echo.stopped) return;
    if (error) { [self finish:"advertising_failed"]; return; }
    echo_event(&_echo, "app", "route", _echo.node == 2 ? "path_2" : "path_3");
    echo_event(&_echo, "in", "status", "advertising");
}

- (void)peripheralManager:(CBPeripheralManager *)manager didReceiveReadRequest:(CBATTRequest *)request {
    if (_echo.stopped) return;
    CBATTError result = CBATTErrorSuccess;
    if (![request.characteristic.UUID isEqual:_input.UUID]) result = CBATTErrorReadNotPermitted;
    else if (request.offset) result = CBATTErrorInvalidOffset;
    else {
        const uint8_t mask = 1; // Only the baseline capability, no claim of 2M or Coded.
        request.value = [NSData dataWithBytes:&mask length:1];
    }
    echo_event(&_echo, "in", "read", result == CBATTErrorSuccess ? "mask_1" : "rejected");
    [manager respondToRequest:request withResult:result];
}

- (void)peripheralManager:(CBPeripheralManager *)manager central:(CBCentral *)central
        didSubscribeToCharacteristic:(CBCharacteristic *)characteristic {
    if (_echo.stopped || ![characteristic.UUID isEqual:_output.UUID]) return;
    if (_subscriber && ![_subscriber isEqual:central]) {
        echo_event(&_echo, "in", "subscribe", "busy");
        return;
    }
    if (central.maximumUpdateValueLength < VALUE_BYTES) { [self finish:"mtu_small"]; return; }
    _subscriber = central;
    echo_event(&_echo, "in", "subscribe", "ok");
}

- (void)peripheralManager:(CBPeripheralManager *)manager central:(CBCentral *)central
        didUnsubscribeFromCharacteristic:(CBCharacteristic *)characteristic {
    if (!_echo.stopped && [characteristic.UUID isEqual:_output.UUID] && [_subscriber isEqual:central]) {
        echo_event(&_echo, "in", "unsubscribe", "owner");
        [self finish:"unsubscribed"];
    }
}

- (BOOL)offer:(const uint8_t *)value {
    NSData *data = [NSData dataWithBytes:value length:VALUE_BYTES];
    return [_manager updateValue:data forCharacteristic:_output onSubscribedCentrals:@[_subscriber]];
}

- (void)pump {
    if (!_echo.stopped && _subscriber) echo_pump(&_echo, update, (__bridge void *)self);
    if (!_echo.stopped && ferror(_echo.log)) [self finish:"log_failed"];
}

- (void)peripheralManager:(CBPeripheralManager *)manager
        didReceiveWriteRequests:(NSArray<CBATTRequest *> *)requests {
    CBATTRequest *request = requests.firstObject;
    if (_echo.stopped || !request) return;
    CBATTError result;
    if (![_subscriber isEqual:request.central]) {
        echo_event(&_echo, "in", "reject", "not_owner");
        result = CBATTErrorWriteNotPermitted;
    } else if (requests.count != 1 || request.offset || ![request.characteristic.UUID isEqual:_input.UUID]) {
        // ATT batches are atomic. This protocol uses only individual writes with response.
        echo_abort_partial(&_echo);
        echo_event(&_echo, "in", "reject", "batch_offset_or_type");
        result = request.offset ? CBATTErrorInvalidOffset : CBATTErrorRequestNotSupported;
    } else {
        NSData *data = request.value;
        result = attResult(echo_write(&_echo, data.bytes, data.length));
    }
    [manager respondToRequest:request withResult:result];
    [self pump];
}

- (void)peripheralManagerIsReadyToUpdateSubscribers:(CBPeripheralManager *)manager {
    echo_ready(&_echo);
    [self pump];
}
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc != 4) return 2;
        LabEnd *delegate = [LabEnd new];
        if (![delegate configure:argv[1] seconds:argv[2] file:argv[3]]) return 2;
        NSApplication *app = NSApplication.sharedApplication;
        app.delegate = delegate;
        [app run];
        [delegate shutdown:"exit"];
    }
    return 0;
}
