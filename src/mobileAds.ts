import { Capacitor, registerPlugin } from '@capacitor/core';

type YandexAdsBridge = {
  initialize(): Promise<void>;
  showRewardedUndo(): Promise<{ rewarded?: boolean }>;
  showAppOpen(): Promise<void>;
};

const YandexAds = registerPlugin<YandexAdsBridge>('YandexAds');

export function hasNativeYandexAds(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function initializeNativeYandexAds(): Promise<void> {
  if (!hasNativeYandexAds()) return;
  try {
    await YandexAds.initialize();
  } catch (error) {
    // Ads must never prevent the chess game from starting.
    console.warn('Yandex Mobile Ads initialization failed', error);
  }
}

export async function showRewardedUndoAd(): Promise<boolean> {
  if (!hasNativeYandexAds()) return false;
  try {
    const result = await YandexAds.showRewardedUndo();
    return result?.rewarded === true;
  } catch (error) {
    console.warn('Rewarded undo ad unavailable', error);
    return false;
  }
}

export async function showNativeAppOpenAd(): Promise<void> {
  if (!hasNativeYandexAds()) return;
  try {
    await YandexAds.showAppOpen();
  } catch (error) {
    // No fill or a failed impression must not block access to the game.
    console.warn('App-open ad unavailable', error);
  }
}
