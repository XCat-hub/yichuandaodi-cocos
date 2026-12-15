#pragma once

#import <Foundation/Foundation.h>
#import <UIKit/UIKit.h>

/**
 * Unified iOS implementation of the JS <-> Native PlatformProtocol.
 * Static class methods are invoked synchronously from TypeScript via `native.reflection.callStaticMethod`.
 */
@interface IOSPlatformBridge : NSObject

+ (instancetype)shared;

- (void)installWithRootViewController:(UIViewController *)rootViewController;

+ (BOOL)isDebugBuild;
+ (BOOL)isRewardedAdEnabled;
+ (BOOL)isRewardedAdReady;
+ (BOOL)isPrivacyOptionsRequired;

@end
