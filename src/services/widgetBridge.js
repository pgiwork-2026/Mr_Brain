import { registerPlugin } from '@capacitor/core';

const MrBrainWidget = registerPlugin('MrBrainWidget');

/**
 * Write minimal widget state JSON to native shared storage
 * (Android SharedPreferences / iOS App Group UserDefaults).
 * Never stores email, password, or sensitive data.
 */
export async function syncWidgetData({
  firstName = '',
  latestScore = 0,
  total = 10,
  category = '',
  stars = 0,
  signedIn = false,
} = {}) {
  try {
    const payload = JSON.stringify({
      firstName: String(firstName || '').split(' ')[0] || 'Explorer',
      latestScore: Number(latestScore) || 0,
      total: Number(total) || 10,
      category: String(category || ''),
      stars: Number(stars) || 0,
      signedIn: Boolean(signedIn),
    });

    if (window?.Capacitor?.isNativePlatform?.()) {
      await MrBrainWidget.updateWidgetData({ json: payload });
    }
  } catch {
    // No-op on web or when native plugin is unavailable
  }
}
