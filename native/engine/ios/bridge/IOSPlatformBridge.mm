#import "IOSPlatformBridge.h"
#import "IOSHapticManager.h"
#import "platform/apple/JsbBridge.h"
#import <AVFoundation/AVFoundation.h>

#if __has_include(<FirebaseAnalytics/FirebaseAnalytics.h>)
#import <FirebaseAnalytics/FirebaseAnalytics.h>
#define YCDD_HAS_FIREBASE_ANALYTICS 1
#else
#define YCDD_HAS_FIREBASE_ANALYTICS 0
#endif

@interface IOSPlatformBridge ()
#if __has_feature(objc_arc)
@property(nonatomic, weak) UIViewController *rootViewController;
#else
@property(nonatomic, assign) UIViewController *rootViewController;
#endif
@property(nonatomic, copy) ICallback jsbCallback;
@property(nonatomic, assign) BOOL installed;
@property(nonatomic, assign) BOOL adEnabled;
@property(nonatomic, assign) BOOL adReady;
@property(nonatomic, assign) BOOL privacyOptionsRequired;
@end

@implementation IOSPlatformBridge

+ (instancetype)shared {
    static IOSPlatformBridge *instance = nil;
    static dispatch_once_t onceToken;
    dispatch_once(&onceToken, ^{
        instance = [[IOSPlatformBridge alloc] init];
    });
    return instance;
}

+ (BOOL)isDebugBuild {
#ifdef DEBUG
    return YES;
#else
    return NO;
#endif
}

+ (BOOL)isRewardedAdEnabled {
    return [IOSPlatformBridge shared].adEnabled;
}

+ (BOOL)isRewardedAdReady {
    return [IOSPlatformBridge shared].adReady;
}

+ (BOOL)isPrivacyOptionsRequired {
    return [IOSPlatformBridge shared].privacyOptionsRequired;
}

- (void)installWithRootViewController:(UIViewController *)rootViewController {
    self.rootViewController = rootViewController;
    if (self.installed) {
        return;
    }
    self.installed = YES;

    [self configureAudioSession];
    [self bindJsbBridge];
}

- (void)configureAudioSession {
    // Respect hardware mute switch and allow background music from other apps.
    NSError *error = nil;
    AVAudioSession *session = [AVAudioSession sharedInstance];
    [session setCategory:AVAudioSessionCategoryAmbient
             withOptions:AVAudioSessionCategoryOptionMixWithOthers
                   error:&error];
    if (!error) {
        [session setActive:YES error:&error];
    }
}

- (void)bindJsbBridge {
    // JsbBridge.mm stores `callback = cb;` without copying the block under MRC.
    // Keep a copied/retained block (and avoid capturing stack variables) so it never dangles.
    self.jsbCallback = ^(NSString *arg0, NSString *arg1) {
        [[IOSPlatformBridge shared] handleCommand:arg0 payload:arg1 ?: @""];
    };
    [[JsbBridge sharedInstance] setCallback:self.jsbCallback];
}

- (void)handleCommand:(NSString *)command payload:(NSString *)payload {
    if ([command isEqualToString:@"bridge_ready"]) {
        [self pushBridgeState];
    } else if ([command isEqualToString:@"haptic"]) {
        [IOSHapticManager triggerStyle:payload];
    } else if ([command isEqualToString:@"analytics"]) {
        [self handleAnalytics:payload];
    } else if ([command isEqualToString:@"rewarded_load"]) {
        [self handleRewardedLoad];
    } else if ([command isEqualToString:@"rewarded_show"]) {
        [self handleRewardedShow:payload];
    } else if ([command isEqualToString:@"privacy_options"]) {
        [self handlePrivacyOptions];
    } else if ([command isEqualToString:@"open_url"]) {
        [self handleOpenUrl:payload];
    }
}

- (void)pushBridgeState {
    NSDictionary *state = @{
        @"adEnabled": @(self.adEnabled),
        @"adReady": @(self.adReady),
        @"privacyRequired": @(self.privacyOptionsRequired),
    };
    [self sendEvent:@"bridge_state" jsonObject:state];
}

- (void)handleAnalytics:(NSString *)payload {
    NSDictionary *dict = [self parseJsonObject:payload];
    NSString *name = [dict[@"name"] isKindOfClass:[NSString class]] ? dict[@"name"] : nil;
    if (!name || name.length == 0) {
        return;
    }
    NSDictionary *params = [dict[@"params"] isKindOfClass:[NSDictionary class]] ? dict[@"params"] : @{};
#if YCDD_HAS_FIREBASE_ANALYTICS
    [FIRAnalytics logEventWithName:name parameters:params];
#else
    (void)params;
#endif
}

- (void)handleRewardedLoad {
    // Hook point for Google Mobile Ads iOS SDK (GADRewardedAd) once added via CocoaPods/SPM.
}

- (void)handleRewardedShow:(NSString *)payload {
    NSDictionary *dict = [self parseJsonObject:payload];
    NSNumber *requestId = [dict[@"requestId"] isKindOfClass:[NSNumber class]] ? dict[@"requestId"] : @(0);

    // Reply immediately while AdMob iOS SDK is not yet linked so JS never blocks until timeout.
    [self sendEvent:@"rewarded_result"
         jsonObject:@{
             @"requestId": requestId,
             @"status": @"unavailable",
         }];
}

- (void)handlePrivacyOptions {
    // Hook point for Google UMP iOS SDK (UMPConsentForm presentPrivacyOptionsFormFromViewController:...).
}

- (void)handleOpenUrl:(NSString *)urlString {
    if (!urlString || urlString.length == 0) {
        return;
    }
    NSURL *url = [NSURL URLWithString:urlString];
    if (!url) {
        return;
    }
    NSString *scheme = url.scheme.lowercaseString;
    if (![scheme isEqualToString:@"https"] && ![scheme isEqualToString:@"http"]) {
        return;
    }
    dispatch_async(dispatch_get_main_queue(), ^{
        [[UIApplication sharedApplication] openURL:url options:@{} completionHandler:nil];
    });
}

- (NSDictionary *)parseJsonObject:(NSString *)payload {
    if (!payload || payload.length == 0) {
        return @{};
    }
    NSData *data = [payload dataUsingEncoding:NSUTF8StringEncoding];
    if (!data) {
        return @{};
    }
    id obj = [NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
    return [obj isKindOfClass:[NSDictionary class]] ? (NSDictionary *)obj : @{};
}

- (void)sendEvent:(NSString *)event jsonObject:(NSDictionary *)obj {
    if (!event || event.length == 0) {
        return;
    }
    NSData *data = obj ? [NSJSONSerialization dataWithJSONObject:obj options:0 error:nil] : nil;
    NSString *json = @"{}";
    if (data) {
        NSString *encoded = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
        if (encoded) {
#if !__has_feature(objc_arc)
            [encoded autorelease];
#endif
            json = encoded;
        }
    }
    NSString *eventCopy = [event copy];
    NSString *jsonCopy = [json copy];
#if !__has_feature(objc_arc)
    [eventCopy autorelease];
    [jsonCopy autorelease];
#endif
    dispatch_async(dispatch_get_main_queue(), ^{
        [[JsbBridge sharedInstance] sendToScript:eventCopy arg1:jsonCopy];
    });
}

@end
