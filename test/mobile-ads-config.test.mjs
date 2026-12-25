import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(file, import.meta.url), 'utf8');

test('Android ads use Yandex Mobile Ads 8.8.1 and the supported VK mediation adapter', () => {
  const plugin = read('../android-template/YandexAdsPlugin.java');
  const patch = read('../scripts/patch-android-ads.mjs');
  assert.match(patch, /com\.yandex\.android:mobileads:8\.8\.1/);
  assert.match(patch, /com\.yandex\.ads\.mediation:mobileads-mytarget:5\.51\.2\.5/);
  assert.match(plugin, /R-M-20738783-1/);
  assert.match(plugin, /R-M-20738783-3/);
  assert.match(plugin, /demo-appopenad-yandex/);
  assert.match(plugin, /demo-rewarded-yandex/);
  assert.match(plugin, /BuildConfig\.DEBUG/);\n  assert.match(plugin, /YandexAds\\.setAgeRestricted\\(false\\)/);\n  assert.match(plugin, /YandexAds\\.setLocationTracking\\(false\\)/);\n  assert.match(plugin, /YandexAds\\.setAppAdAnalyticsReporting\\(false\\)/);\n  assert.match(patch, /com\\.google\\.android\\.gms\\.permission\\.AD_ID/);
});

test('native ads default to non-personalized consent and never block chess startup', () => {
  const plugin = read('../android-template/YandexAdsPlugin.java');
  const app = read('../src/App.tsx');
  assert.match(plugin, /YandexAds\.setUserConsent\(false\)/);
  assert.match(app, /initializeNativeYandexAds\(\)/);
  assert.match(app, /showRewardedUndoAd\(\)/);
  assert.match(app, /if \(rewarded\)[\s\S]*?undoChessMove/);
});
