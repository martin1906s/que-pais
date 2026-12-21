import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { ScreenOrientation } from '@capacitor/screen-orientation';
import { StatusBar } from '@capacitor/status-bar';

export const isNativePlatform = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

export const isTouchDevice = (): boolean => {
  if (typeof window === 'undefined') return false;
  if (isNativePlatform()) return true;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches === true
  );
};

export async function initNativeShell(
  onBackButton: () => void,
  onAppBackground?: () => void,
): Promise<() => void> {
  if (!isNativePlatform()) {
    // Also try standard Screen Orientation API on mobile web browsers when fullscreen
    try {
      const ori = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
      await ori?.lock?.('landscape');
    } catch {
      // Browsers ignore lock outside fullscreen — handled by CSS rotate prompt on web
    }
    return () => {};
  }

  try {
    await ScreenOrientation.lock({ orientation: 'landscape' });
  } catch {
    // Handled natively in AndroidManifest.xml (sensorLandscape)
  }

  try {
    await StatusBar.hide();
  } catch {
    // Ignore on unsupported devices
  }

  const backListener = await CapApp.addListener('backButton', ({ canGoBack }) => {
    onBackButton();
    void canGoBack;
  });

  const stateListener = await CapApp.addListener('appStateChange', ({ isActive }) => {
    if (!isActive) {
      onAppBackground?.();
    }
  });

  return () => {
    void backListener.remove();
    void stateListener.remove();
  };
}

let _hapticsEnabled = true;
export function setHapticsEnabled(enabled: boolean): void {
  _hapticsEnabled = enabled;
}

export async function hapticTap(style: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> {
  if (!_hapticsEnabled || !isNativePlatform()) return;
  try {
    const map = {
      light: ImpactStyle.Light,
      medium: ImpactStyle.Medium,
      heavy: ImpactStyle.Heavy,
    };
    await Haptics.impact({ style: map[style] });
  } catch {
    // Ignore devices without vibrator
  }
}

export async function hapticVibrate(durationMs = 35): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    await Haptics.vibrate({ duration: durationMs });
  } catch {
    // Ignore
  }
}

export function exitNativeApp(): void {
  if (isNativePlatform()) {
    void CapApp.exitApp();
  }
}
