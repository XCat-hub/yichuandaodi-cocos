import { native, sys } from 'cc';

export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'error';

const WEB_VIBRATE_MS: Record<HapticStyle, number | number[]> = {
    light: 10,
    medium: 22,
    heavy: 38,
    success: [16, 40, 26],
    error: [30, 40, 30],
};

/**
 * Unified native platform bridge for iOS / Android (JSB Bridge) with Web fallback.
 * On native iOS/Android, register a handler for arg0 === 'haptic' in AppDelegate / AppActivity.
 */
export class NativeBridge {
    static isDebugBuild(): boolean {
        try {
            if (sys.isNative && sys.os === sys.OS.ANDROID && native && native.reflection) {
                return Boolean(
                    native.reflection.callStaticMethod('com/cocos/game/AppActivity', 'isDebugBuild', '()Z'),
                );
            }
        } catch {
            // Silently ignore if native reflection is unavailable
        }
        return false;
    }

    static haptic(style: HapticStyle): void {
        try {
            if (sys.isNative && native && native.bridge) {
                native.bridge.sendToNative('haptic', style);
                return;
            }
            if (sys.isBrowser && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
                navigator.vibrate(WEB_VIBRATE_MS[style]);
            }
        } catch {
            // Silently ignore if vibration is unsupported or restricted
        }
    }
}
