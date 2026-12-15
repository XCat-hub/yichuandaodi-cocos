import { native, sys } from 'cc';
import type { PlatformCapabilities, PlatformId } from '../PlatformTypes';
import { JsbBaseAdapter } from './JsbBaseAdapter';

const ANDROID_ACTIVITY_CLASS = 'com/cocos/game/AppActivity';

export class AndroidAdapter extends JsbBaseAdapter {
    readonly id: PlatformId = 'android';
    readonly capabilities: PlatformCapabilities = {
        exitOnBack: true,
        privacyPolicyMode: 'url',
        shareSupported: false,
    };

    constructor() {
        super();
        // Android Play Store build ships with AdMob + UMP native integration.
        this.rewardedAdEnabled = true;
    }

    protected queryInitialNativeState(): void {
        if (sys.os !== sys.OS.ANDROID || !native || !native.reflection) return;
        try {
            this.privacyOptionsRequired = Boolean(
                native.reflection.callStaticMethod(
                    ANDROID_ACTIVITY_CLASS,
                    'isPrivacyOptionsRequired',
                    '()Z',
                ),
            );
            this.rewardedAdReady = Boolean(
                native.reflection.callStaticMethod(
                    ANDROID_ACTIVITY_CLASS,
                    'isRewardedAdReady',
                    '()Z',
                ),
            );
        } catch {
            // Older native shell without PlayServicesManager
        }
    }

    isDebugBuild(): boolean {
        try {
            if (sys.isNative && sys.os === sys.OS.ANDROID && native && native.reflection) {
                return Boolean(
                    native.reflection.callStaticMethod(
                        ANDROID_ACTIVITY_CLASS,
                        'isDebugBuild',
                        '()Z',
                    ),
                );
            }
        } catch {
            // Silently ignore if native reflection is unavailable
        }
        return false;
    }
}
