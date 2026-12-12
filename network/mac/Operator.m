// Fereastră dedicată pentru consola locală de exercițiu.
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import "radio/DeskRadio.h"

static NSString *const startURL = @"http://127.0.0.1:8788/";
static void report(NSString *message) {
    puts([message UTF8String]);
    fflush(stdout);
}

@interface DeskApp : NSObject <NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler>
@property(nonatomic,strong) NSWindow *window;
@property(nonatomic,strong) WKWebView *view;
@property(nonatomic,strong) NSTimer *timer;
@property(nonatomic,copy) NSString *previous;
@property(nonatomic) BOOL enroll;
@property(nonatomic) BOOL reading;
@property(nonatomic,copy) NSString *page;
@property(nonatomic,strong) VSTDeskRadio *radio;
@property(nonatomic) NSInteger generation;
@property(nonatomic) BOOL connected;
@property(nonatomic) BOOL autoStart;
@end

@implementation DeskApp
- (void)applicationDidFinishLaunching:(NSNotification *)event {
    self.enroll = [NSProcessInfo.processInfo.arguments containsObject:@"--participant-a"];
    NSRect frame = NSInsetRect(NSScreen.mainScreen.visibleFrame, 20, 32);
    self.window = [[NSWindow alloc] initWithContentRect:frame
        styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskResizable | NSWindowStyleMaskMiniaturizable
        backing:NSBackingStoreBuffered defer:NO];
    self.window.minSize = NSMakeSize(350,450);
    self.window.releasedWhenClosed = NO;
    self.window.title = @"Voost Rescue Mesh · Dispecerat · Exercițiu";
    BOOL backup = [NSProcessInfo.processInfo.arguments containsObject:@"--backup"];
    self.autoStart = !backup && [NSProcessInfo.processInfo.arguments containsObject:@"--bluetooth"];
    BOOL mentor = backup || [NSProcessInfo.processInfo.arguments containsObject:@"--mentor"];
    NSString *base = backup ? @"http://127.0.0.1:18788/" : startURL;
    NSString *url = mentor ? [base stringByAppendingString:@"mentor"] : base;
    self.page = (backup || self.autoStart) ? [url stringByAppendingString:@"#bluetooth"] : url;
    if (backup) self.window.title = @"Voost · Dispecerat de rezervă · Exercițiu";
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    [config.userContentController addScriptMessageHandler:self name:@"voostRadio"];
    self.view = [[WKWebView alloc] initWithFrame:frame configuration:config];
    self.view.UIDelegate = self;
    self.view.navigationDelegate = self;
    self.window.contentView = self.view;
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
    [self.view loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:self.page]]];
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender { return YES; }
- (void)applicationWillTerminate:(NSNotification *)event {
    [self.timer invalidate];
    [self.view.configuration.userContentController removeScriptMessageHandlerForName:@"voostRadio"];
    [self.radio stop];
}
- (void)deliver:(NSDictionary *)message {
    if (self.view.loading || ![self.view.URL.absoluteString isEqualToString:self.page]) return;
    NSData *encoded = [NSJSONSerialization dataWithJSONObject:message options:0 error:nil];
    if (!encoded) return;
    NSString *json = [[NSString alloc] initWithData:encoded encoding:NSUTF8StringEncoding];
    [self.view evaluateJavaScript:[NSString stringWithFormat:@"window.voostRadio?.(%@)",json] completionHandler:nil];
}
- (void)startRadio {
    if (self.radio) return;
    __weak DeskApp *weakSelf = self;
    self.radio = [[VSTDeskRadio alloc] initWithStatus:^(NSString *state) {
        DeskApp *app = weakSelf;
        if (!app) return;
        app.connected = [state isEqualToString:@"Conectat"];
        app.generation++;
        report([@"Bluetooth · " stringByAppendingString:state]);
        [app deliver:@{@"state":state, @"generation":@(app.generation)}];
    } packet:^(NSInteger slot, NSString *packet) {
        DeskApp *app = weakSelf;
        if (!app.connected) return;
        [app deliver:@{@"slot":@(slot), @"packet":packet, @"generation":@(app.generation)}];
    }];
    [self.radio start];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (![message.name isEqualToString:@"voostRadio"] || message.webView != self.view ||
        !message.frameInfo.mainFrame || ![self.view.URL.absoluteString isEqualToString:self.page] ||
        ![message.body isKindOfClass:NSDictionary.class]) return;
    NSDictionary *data = message.body;
    NSString *action = data[@"action"];
    if (![action isKindOfClass:NSString.class]) return;
    if ([action isEqualToString:@"start"]) [self startRadio];
    else if ([action isEqualToString:@"stop"]) {
        [self.radio stop];
        self.radio = nil;
    } else if ([action isEqualToString:@"send"] && self.connected &&
               [data[@"generation"] isEqual:@(self.generation)] &&
               ([data[@"slot"] isEqual:@0] || [data[@"slot"] isEqual:@1]) &&
               [data[@"packet"] isKindOfClass:NSString.class]) {
        BOOL accepted = [self.radio sendSlot:[data[@"slot"] integerValue] packet:data[@"packet"]];
        report(accepted ? @"Bluetooth · Răspuns pus în coadă" : @"Bluetooth · Răspuns neacceptat în coadă");
    }
}
- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)nav {
    [self.radio stop];
    self.radio = nil;
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action
    decisionHandler:(void (^)(WKNavigationActionPolicy))handler {
    handler(action.targetFrame.mainFrame && [action.request.URL.absoluteString isEqualToString:self.page]
        ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    report(@"Stația locală nu răspunde.");
}
- (void)webView:(WKWebView *)web runJavaScriptConfirmPanelWithMessage:(NSString *)message
    initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))reply {
    if (!frame.mainFrame || ![web.URL.absoluteString isEqualToString:self.page]) { reply(NO); return; }
    NSAlert *alert = [NSAlert new];
    alert.messageText = message;
    [alert addButtonWithTitle:@"Anulează"];
    [alert addButtonWithTitle:@"Șterge runda"];
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse response) {
        reply(response == NSAlertSecondButtonReturn);
    }];
}
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)nav {
    [self.timer invalidate];
    self.timer = [NSTimer scheduledTimerWithTimeInterval:1 target:self selector:@selector(status:) userInfo:nil repeats:YES];
    [self status:self.timer];
}
- (void)status:(NSTimer *)timer {
    if (self.reading || self.view.loading || ![self.view.URL.absoluteString isEqualToString:self.page]) return;
    self.reading = YES;
    NSString *summary = @"[document.getElementById('status').className==='good',"
      @"!!document.getElementById('error').textContent,document.querySelectorAll('article.case').length,"
      @"document.querySelectorAll('article.case.taken').length,document.getElementById('code0').textContent.length===19]";
    [self.view evaluateJavaScript:summary completionHandler:^(id data,NSError *error) {
        self.reading = NO;
        if (error || ![data isKindOfClass:NSArray.class] || [data count]!=5) return;
        BOOL ready = [data[0] boolValue] && ![data[1] boolValue] && [data[4] boolValue];
        NSString *status = [NSString stringWithFormat:@"Dispecerat %@ · cazuri %ld · preluate %ld",
            ready ? @"pregătit" : @"în așteptare", (long)[data[2] integerValue], (long)[data[3] integerValue]];
        if (![self.previous isEqualToString:status]) { report(status); self.previous = status; }
        if (ready && self.autoStart) {
            self.autoStart = NO;
            [self.view evaluateJavaScript:@"document.getElementById('relay').click()" completionHandler:nil];
        }
        if (ready && self.enroll && [data[2] integerValue] == [data[3] integerValue]) {
            self.enroll = NO;
            [self.view evaluateJavaScript:@"document.getElementById('code0').textContent.replace(/\\s/g,'')"
               completionHandler:^(id digits,NSError *err) {
                if (err || ![digits isKindOfClass:NSString.class] || ![self.view.URL.absoluteString isEqualToString:self.page]) return;
                if ([digits rangeOfString:@"^1[0-9]{15}$" options:NSRegularExpressionSearch].length == 16)
                    [self connectParticipant:digits];
            }];
        }
    }];
}
- (void)connectParticipant:(NSString *)digits {
    NSTask *task = [NSTask new];
    NSPipe *pipe = [NSPipe pipe];
    task.executableURL = [NSURL fileURLWithPath:@"/usr/bin/python3"];
    task.arguments = @[@"-B", @"network/mac/participant.py"];
    task.standardInput = pipe;
    task.standardError = NSFileHandle.fileHandleWithNullDevice;
    task.terminationHandler = ^(NSTask *process) {
        report(process.terminationStatus == 0 ? @"Participant A configurat" : @"Configurarea participantului a fost oprită");
    };
    if (![task launchAndReturnError:nil]) { report(@"Utilitarul de probă nu a pornit."); return; }
    [pipe.fileHandleForWriting writeData:[digits dataUsingEncoding:NSASCIIStringEncoding]];
    [pipe.fileHandleForWriting closeFile];
}
@end

int main(void) {
    @autoreleasepool {
        NSApplication *application = NSApplication.sharedApplication;
        DeskApp *desk = [DeskApp new];
        [application setActivationPolicy:NSApplicationActivationPolicyRegular];
        application.delegate = desk;
        [application run];
    }
    return 0;
}
