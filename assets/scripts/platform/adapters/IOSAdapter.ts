import { native, sys } from 'cc';
import type { PlatformCapabilities, PlatformId } from '../PlatformTypes';
import { JsbBaseAdapter } from './JsbBaseAdapter';

const IOS_BRIDGE_CLASS = 'IOSPlatformBridge';

function callObjcStaticBool(method: string): boolean | null {
    try {
        if (sys.isNative && sys.os === sys.OS.IOS && native && native.reflection) {
            const fn = native.reflection.callStaticMethod as (
                className: string,
                methodName: string,
            ) => unknown;
            return Boolean(fn.call(native.reflection, IOS_BRIDGE_CLASS, method));
        }
    } catch {
        // Older iOS shell without IOSPlatformBridge
    }
    return null;
}

export class IOSAdapter extends JsbBaseAdapter {
    readonly id: PlatformId = 'ios';
    readonly capabilities: PlatformCapabilities = {
        // App Store guidelines prohibit programmatically exiting the app.
        exitOnBack: false,
        privacyPolicyMode: 'url',
        shareSupported: false,
    };

    protected queryInitialNativeState(): void {
        const adEnabled = callObjcStaticBool('isRewardedAdEnabled');
        if (adEnabled !== null) {
            this.rewardedAdEnabled = adEnabled;
        }
        const privacyRequired = callObjcStaticBool('isPrivacyOptionsRequired');
        if (privacyRequired !== null) {
            this.privacyOptionsRequired = privacyRequired;
        }
        const adReady = callObjcStaticBool('isRewardedAdReady');
        if (adReady !== null) {
            this.rewardedAdReady = adReady;
        }
    }

    isDebugBuild(): boolean {
        return callObjcStaticBool('isDebugBuild') ?? false;
    }
}
