// Fereastră dedicată pentru consola locală de exercițiu.
#include <stdbool.h>

// Un singur ceas pentru încărcare, verificarea paginii și pauza dintre încercări.
typedef struct {
    enum { VSTLoading, VSTRunning, VSTWaiting, VSTClosed } phase;
    double deadline, readingUntil;
    unsigned delay;
    bool autoBLE, cancelled, enroll;
} VSTConsole;

static bool wantsRadio(const VSTConsole *console) {
    return console->autoBLE && !console->cancelled && console->phase != VSTClosed;
}

static void beginLoad(VSTConsole *console, double now) {
    console->phase = VSTLoading;
    console->deadline = now + 15;
    console->readingUntil = 0;
}

typedef enum { VSTIdle, VSTRead, VSTReload, VSTTimeout } VSTTick;

static VSTTick nextStep(const VSTConsole *console, double now) {
    if (console->phase == VSTClosed) return VSTIdle;
    if (console->phase == VSTWaiting) return now >= console->deadline ? VSTReload : VSTIdle;
    if (console->phase == VSTLoading && now >= console->deadline) return VSTTimeout;
    if (console->readingUntil > 0) return now < console->readingUntil ? VSTIdle : VSTTimeout;
    return VSTRead;
}

static void readingPage(VSTConsole *console, double now) {
    // O singură evaluare în curs. O pagină suspendată după încărcare
    // poate să nu livreze nici rezultatul, nici o eroare de navigare.
    console->readingUntil = now + 15;
}

static unsigned interrupted(VSTConsole *console, double now) {
    if (console->phase == VSTWaiting || console->phase == VSTClosed) return 0;
    console->phase = VSTWaiting;
    console->enroll = false;
    unsigned delay = console->delay;
    console->delay = delay == 0 ? 1 : delay < 8 ? delay * 2 : 8;
    console->deadline = now + console->delay;
    return console->delay;
}

static void initialized(VSTConsole *console, double now) {
    if (console->phase == VSTLoading) {
        console->phase = VSTRunning;
        console->deadline = now + 10;
    }
    // O pagină care cade imediat după pornire păstrează pauza progresivă.
    if (console->phase == VSTRunning && now >= console->deadline) console->delay = 0;
}

// Verificarea și clicul au loc în aceeași tură JS. Butonul devine „Anulează”
// chiar la primul clic, inclusiv dacă operatorul ajunge înaintea automatizării.
static const char observePage[] =
    "(() => {"
    "  let clicked = false, missing = false;"
    "  document.addEventListener('click', e => { if (e.target.id === 'relay') clicked = true; }, true);"
    "  window.addEventListener('error', e => { if (e.target?.tagName === 'SCRIPT') missing = true; }, true);"
    "  window.voostStatus = (start, enroll) => {"
    "    const byId = id => document.getElementById(id);"
    "    if (missing || !byId('status')) return false;"
    "    const code = byId('code0').textContent;"
    "    const loaded = typeof window.voostRadio === 'function' && code.length === 19;"
    "    const ready = loaded && byId('status').className === 'good' && !byId('error').textContent;"
    "    const count = document.querySelectorAll('article.case').length;"
    "    const taken = document.querySelectorAll('article.case.taken').length;"
    "    if (ready && start && !clicked) byId('relay').click();"
    "    return [loaded, ready, count, taken, ready && enroll && count === taken ? code.replace(/\\s/g,'') : ''];"
    "  };"
    "})();";

#ifdef __OBJC__
#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
#import "radio/DeskRadio.h"

static NSString *const startURL = @"http://127.0.0.1:8788/";
static void report(NSString *message) {
    puts([message UTF8String]);
    fflush(stdout);
}

static double deskTime(void) { return NSProcessInfo.processInfo.systemUptime; }

@interface DeskApp : NSObject <NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler> {
    VSTConsole _console;
}
@property(nonatomic,strong) NSWindow *window;
@property(nonatomic,weak) NSWindow *resetSheet;
@property(nonatomic,strong) WKWebView *view;
@property(nonatomic,strong) WKNavigation *navigation;
@property(nonatomic,strong) NSTimer *timer;
@property(nonatomic,copy) NSString *previous;
@property(nonatomic) BOOL finished;
@property(nonatomic,copy) NSString *page;
@property(nonatomic,strong) VSTDeskRadio *radio;
@property(nonatomic) NSUInteger radioID;
@property(nonatomic) NSInteger generation;
@property(nonatomic) BOOL connected;
@end

@implementation DeskApp
- (void)applicationDidFinishLaunching:(NSNotification *)event {
    _console.enroll = [NSProcessInfo.processInfo.arguments containsObject:@"--participant-a"];
    NSRect frame = NSInsetRect(NSScreen.mainScreen.visibleFrame, 20, 32);
    self.window = [[NSWindow alloc] initWithContentRect:frame
        styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskResizable | NSWindowStyleMaskMiniaturizable
        backing:NSBackingStoreBuffered defer:NO];
    self.window.minSize = NSMakeSize(350,450);
    self.window.releasedWhenClosed = NO;
    self.window.delegate = self;
    self.window.title = @"Voost Rescue Mesh · Dispecerat · Exercițiu";
    BOOL backup = [NSProcessInfo.processInfo.arguments containsObject:@"--backup"];
    _console.autoBLE = !backup && [NSProcessInfo.processInfo.arguments containsObject:@"--bluetooth"];
    BOOL mentor = backup || [NSProcessInfo.processInfo.arguments containsObject:@"--mentor"];
    NSString *base = backup ? @"http://127.0.0.1:18788/" : startURL;
    NSString *url = mentor ? [base stringByAppendingString:@"mentor"] : base;
    self.page = (backup || _console.autoBLE) ? [url stringByAppendingString:@"#bluetooth"] : url;
    if (backup) self.window.title = @"Voost · Dispecerat de rezervă · Exercițiu";
    self.timer = [NSTimer scheduledTimerWithTimeInterval:1 target:self selector:@selector(status:) userInfo:nil repeats:YES];
    [self loadConsole];
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
}

- (void)loadConsole {
    beginLoad(&_console, deskTime());
    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    config.websiteDataStore = WKWebsiteDataStore.defaultDataStore;
    [config.userContentController addScriptMessageHandler:self name:@"voostRadio"];
    [config.userContentController addUserScript:[[WKUserScript alloc]
        initWithSource:[NSString stringWithUTF8String:observePage]
        injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    self.view = [[WKWebView alloc] initWithFrame:self.window.contentLayoutRect configuration:config];
    self.view.UIDelegate = self;
    self.view.navigationDelegate = self;
    self.window.contentView = self.view;
    self.navigation = [self.view loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:self.page]]];
}

- (void)stopRadio {
    self.radioID++;
    self.connected = NO;
    [self.radio stop];
    self.radio = nil;
}

- (void)retirePage {
    self.navigation = nil;
    self.finished = NO;
    self.previous = nil;
    [self stopRadio];
    WKWebView *old = self.view;
    self.view = nil;
    old.navigationDelegate = nil;
    old.UIDelegate = nil;
    [old.configuration.userContentController removeScriptMessageHandlerForName:@"voostRadio"];
    [old stopLoading];
    self.window.contentView = nil;
    if (self.resetSheet) [self.window endSheet:self.resetSheet returnCode:NSModalResponseCancel];
}

- (void)retry {
    unsigned delay = interrupted(&_console, deskTime());
    if (!delay) return;
    [self retirePage];
    NSString *notice = [NSString stringWithFormat:@"Consola locală este indisponibilă. Reîncerc peste %u s.", delay];
    report(notice);
    NSTextField *label = [NSTextField wrappingLabelWithString:notice];
    label.alignment = NSTextAlignmentCenter;
    self.window.contentView = label;
}

- (void)shutdown {
    if (_console.phase == VSTClosed) return;
    _console.phase = VSTClosed;
    [self.timer invalidate];
    self.timer = nil;
    [self retirePage];
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)sender { return YES; }
- (void)windowWillClose:(NSNotification *)event { [self shutdown]; }
- (void)applicationWillTerminate:(NSNotification *)event { [self shutdown]; }

- (BOOL)onPage:(WKWebView *)web {
    return web && web == self.view && self.finished && !web.loading &&
        [web.URL.absoluteString isEqualToString:self.page];
}

- (void)deliver:(NSDictionary *)message {
    if (![self onPage:self.view]) return;
    NSData *encoded = [NSJSONSerialization dataWithJSONObject:message options:0 error:nil];
    if (!encoded) return;
    NSString *json = [[NSString alloc] initWithData:encoded encoding:NSUTF8StringEncoding];
    [self.view evaluateJavaScript:[NSString stringWithFormat:@"window.voostRadio?.(%@)",json] completionHandler:nil];
}
- (void)startRadio {
    if (self.radio) return;
    NSUInteger radioID = ++self.radioID;
    __weak DeskApp *weakSelf = self;
    self.radio = [[VSTDeskRadio alloc] initWithStatus:^(NSString *state) {
        DeskApp *app = weakSelf;
        if (!app || app.radioID != radioID) return;
        app.connected = [state isEqualToString:@"Conectat"];
        app.generation++;
        report([@"Bluetooth · " stringByAppendingString:state]);
        [app deliver:@{@"state":state, @"generation":@(app.generation)}];
    } packet:^(NSInteger slot, NSString *packet) {
        DeskApp *app = weakSelf;
        if (!app.connected || app.radioID != radioID) return;
        [app deliver:@{@"slot":@(slot), @"packet":packet, @"generation":@(app.generation)}];
    }];
    [self.radio start];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (![message.name isEqualToString:@"voostRadio"] || ![self onPage:message.webView] ||
        !message.frameInfo.mainFrame || ![message.body isKindOfClass:NSDictionary.class]) return;
    NSDictionary *data = message.body;
    NSString *action = data[@"action"];
    if (![action isKindOfClass:NSString.class]) return;
    if ([action isEqualToString:@"start"]) {
        _console.cancelled = false;
        [self startRadio];
    } else if ([action isEqualToString:@"stop"]) {
        _console.cancelled = true;
        [self stopRadio];
    } else if ([action isEqualToString:@"send"] && self.connected &&
               [data[@"generation"] isEqual:@(self.generation)] &&
               ([data[@"slot"] isEqual:@0] || [data[@"slot"] isEqual:@1]) &&
               [data[@"packet"] isKindOfClass:NSString.class]) {
        BOOL accepted = [self.radio sendSlot:[data[@"slot"] integerValue] packet:data[@"packet"]];
        report(accepted ? @"Bluetooth · Răspuns pus în coadă" : @"Bluetooth · Răspuns neacceptat în coadă");
    }
}
- (void)webView:(WKWebView *)web didStartProvisionalNavigation:(WKNavigation *)nav {
    if (web != self.view || nav == self.navigation) return;
    // Reîncărcare cerută în pagină, de exemplu după resetarea confirmată.
    self.navigation = nav;
    self.finished = NO;
    _console.enroll = false;
    [self stopRadio];
    beginLoad(&_console, deskTime());
}
- (void)webView:(WKWebView *)web decidePolicyForNavigationAction:(WKNavigationAction *)action
    decisionHandler:(void (^)(WKNavigationActionPolicy))handler {
    handler(web == self.view && action.targetFrame.mainFrame && [action.request.URL.absoluteString isEqualToString:self.page]
        ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
}
- (void)webView:(WKWebView *)web didFailProvisionalNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if (web == self.view && nav == self.navigation) [self retry];
}
- (void)webView:(WKWebView *)web didFailNavigation:(WKNavigation *)nav withError:(NSError *)error {
    if (web == self.view && nav == self.navigation) [self retry];
}
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)web {
    if (web == self.view) [self retry];
}
- (void)webView:(WKWebView *)web runJavaScriptConfirmPanelWithMessage:(NSString *)message
    initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))reply {
    if (!frame.mainFrame || ![self onPage:web]) { reply(NO); return; }
    WKNavigation *navigation = self.navigation;
    NSAlert *alert = [NSAlert new];
    alert.messageText = message;
    [alert addButtonWithTitle:@"Anulează"];
    [alert addButtonWithTitle:@"Șterge runda"];
    self.resetSheet = alert.window;
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse response) {
        BOOL reset = navigation == self.navigation && response == NSAlertSecondButtonReturn;
        if (navigation == self.navigation) self.resetSheet = nil;
        if (reset) self->_console.cancelled = true;
        reply(reset);
    }];
}
- (void)webView:(WKWebView *)web didFinishNavigation:(WKNavigation *)nav {
    if (web != self.view || nav != self.navigation || self.finished) return;
    self.finished = YES;
    [self status:self.timer];
}
- (void)status:(NSTimer *)timer {
    if (timer != self.timer) return;
    if (self.resetSheet) {
        // Confirmarea resetării blochează intenționat JavaScript până când
        // decide operatorul. Nu închide o pagină sănătoasă în acest timp.
        if (_console.readingUntil > 0) readingPage(&_console, deskTime());
        return;
    }
    switch (nextStep(&_console, deskTime())) {
        case VSTIdle: return;
        case VSTReload: [self loadConsole]; return;
        case VSTTimeout: [self retry]; return;
        case VSTRead: break;
    }
    if (![self onPage:self.view]) return;
    readingPage(&_console, deskTime());
    WKNavigation *navigation = self.navigation;
    NSString *summary = [NSString stringWithFormat:@"window.voostStatus(%d,%d)",
        wantsRadio(&_console) && !self.radio, _console.enroll];
    [self.view evaluateJavaScript:summary completionHandler:^(id data,NSError *error) {
        if (navigation != self.navigation) return;
        self->_console.readingUntil = 0;
        if (![self onPage:self.view]) return;
        if (error || ![data isKindOfClass:NSArray.class] || [data count]!=5) { [self retry]; return; }
        if ([data[0] boolValue]) initialized(&self->_console, deskTime());
        BOOL ready = [data[1] boolValue];
        NSString *status = [NSString stringWithFormat:@"Dispecerat %@ · cazuri %ld · preluate %ld",
            ready ? @"pregătit" : @"în așteptare", (long)[data[2] integerValue], (long)[data[3] integerValue]];
        if (![self.previous isEqualToString:status]) { report(status); self.previous = status; }
        if (ready && self->_console.enroll && [data[2] integerValue] == [data[3] integerValue]) {
            self->_console.enroll = false;
            NSString *digits = data[4];
            if ([digits isKindOfClass:NSString.class] &&
                [digits rangeOfString:@"^1[0-9]{15}$" options:NSRegularExpressionSearch].length == 16)
                [self connectParticipant:digits];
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

#endif
