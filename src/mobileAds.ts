type YandexAdsBridge = {
  initialize?: () => Promise<void>;
  showRewardedUndo?: () => Promise<{ rewarded?: boolean }>;
  showAppOpen?: () => Promise<void>;
};

function bridge(): YandexAdsBridge | null {
  const capacitor = (window as any).Capacitor;
  return capacitor?.Plugins?.YandexAds ?? null;
}

export function hasNativeYandexAds(): boolean {
  return !!bridge();
}

export async function initializeNativeYandexAds(): Promise<void> {
  const ads = bridge();
  if (!ads?.initialize) return;
  try {
    await ads.initialize();
  } catch (error) {
    // Ads must never prevent the chess game from starting.
    console.warn('Yandex Mobile Ads initialization failed', error);
  }
}

export async function showRewardedUndoAd(): Promise<boolean> {
  const ads = bridge();
  if (!ads?.showRewardedUndo) return false;
  try {
    const result = await ads.showRewardedUndo();
    return result?.rewarded === true;
  } catch (error) {
    console.warn('Rewarded undo ad unavailable', error);
    return false;
  }
}

export async function showNativeAppOpenAd(): Promise<void> {
  const ads = bridge();
  if (!ads?.showAppOpen) return;
  try {
    await ads.showAppOpen();
  } catch (error) {
    console.warn('App-open ad unavailable', error);
  }
}
