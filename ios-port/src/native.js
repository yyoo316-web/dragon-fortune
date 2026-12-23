import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle } from '@capacitor/haptics';

// Runs before the classic game scripts. No external services or network calls.
if (Capacitor.getPlatform() === 'ios') {
  window.DFDNative = {
    haptic(pattern) {
      const style = Array.isArray(pattern) ? ImpactStyle.Medium : ImpactStyle.Light;
      Haptics.impact({ style }).catch(() => {});
    }
  };
  App.addListener('appStateChange', ({ isActive }) => {
    const df = window.DF;
    if (!isActive) {
      df?.saveFlush?.();
      df?.analytics?.endSession?.('native_background');
      df?.analytics?.flush?.();
    }
    window.dispatchEvent(new CustomEvent('dfd-native-state', { detail: { active: isActive } }));
  }).catch(console.warn);
}
