#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

// All calls and callbacks run on the main thread. Retain the radio until stop.
@interface VSTDeskRadio : NSObject
- (instancetype)initWithStatus:(void (^)(NSString *state))status
                        packet:(void (^)(NSInteger slot, NSString *packet))packet NS_DESIGNATED_INITIALIZER;
- (instancetype)init NS_UNAVAILABLE;
- (void)start;
- (void)stop;
// YES accepts one reply into this connection's queue. Delivery is asynchronous.
- (BOOL)sendSlot:(NSInteger)slot packet:(NSString *)packet;
@end

NS_ASSUME_NONNULL_END
