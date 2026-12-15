#import "IOSHapticManager.h"
#import <UIKit/UIKit.h>

@implementation IOSHapticManager

+ (void)triggerStyle:(NSString *)style {
    if (!style || style.length == 0) {
        return;
    }

    dispatch_async(dispatch_get_main_queue(), ^{
        if ([style isEqualToString:@"success"]) {
            UINotificationFeedbackGenerator *gen = [[UINotificationFeedbackGenerator alloc] init];
            [gen prepare];
            [gen notificationOccurred:UINotificationFeedbackTypeSuccess];
#if !__has_feature(objc_arc)
            [gen autorelease];
#endif
        } else if ([style isEqualToString:@"error"]) {
            UINotificationFeedbackGenerator *gen = [[UINotificationFeedbackGenerator alloc] init];
            [gen prepare];
            [gen notificationOccurred:UINotificationFeedbackTypeError];
#if !__has_feature(objc_arc)
            [gen autorelease];
#endif
        } else if ([style isEqualToString:@"heavy"]) {
            UIImpactFeedbackGenerator *gen = [[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleHeavy];
            [gen prepare];
            [gen impactOccurred];
#if !__has_feature(objc_arc)
            [gen autorelease];
#endif
        } else if ([style isEqualToString:@"medium"]) {
            UIImpactFeedbackGenerator *gen = [[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleMedium];
            [gen prepare];
            [gen impactOccurred];
#if !__has_feature(objc_arc)
            [gen autorelease];
#endif
        } else {
            UIImpactFeedbackGenerator *gen = [[UIImpactFeedbackGenerator alloc] initWithStyle:UIImpactFeedbackStyleLight];
            [gen prepare];
            [gen impactOccurred];
#if !__has_feature(objc_arc)
            [gen autorelease];
#endif
        }
    });
}

@end
