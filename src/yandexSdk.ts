// Yandex Games platform adapter.
//
// The game ships both as a regular web app (GitHub Pages, itch.io, ...) and
// inside the Yandex Games catalog. The Yandex SDK is requested ONLY when the
// page is served from Yandex hosting (or with the '?ysdk' debug flag):
// everywhere else this module is a silent no-op, so the SDK script never
// reaches GitHub Pages, CI, or the Capacitor APK build.
//
// On-platform behaviour (Yandex Games moderation checklist):
//  - features.LoadingAPI.ready() once the 3D engine has finished booting;
//  - features.GameplayAPI.start()/stop() around active gameplay
//    (started when ready, paused while the tab is hidden);
//  - the platform language is surfaced through the onPlatformLang callback
//    (App adopts it only when the player has no saved preference).

import type { Language } from './i18n.ts';

interface YandexSdk {
  environment?: { i18n?: { lang?: string } };
  features?: {
    LoadingAPI?: { ready?: () => void };
    GameplayAPI?: { start?: () => void; stop?: () => void };
  };
}

declare global {
  interface Window {
    YaGames?: { init: () => Promise<YandexSdk> };
  }
}

// Yandex hosting domains (www.yandex.ru, games.s3.yandex.net, ...).
const YANDEX_HOST_RE = /(^|\.)(yandex\.[a-z.]+|games\.s3\.yandex\.net)$/i;

export function isYandexPlatform(): boolean {
  try {
    if (YANDEX_HOST_RE.test(window.location.hostname)) return true;
    // Local / CI debugging opt-in.
    return new URLSearchParams(window.location.search).has('ysdk');
  } catch (e) {
    return false;
  }
}

// Languages with a Russian-culture audience default to the RU interface.
const RU_LANGS = new Set(['ru', 'be', 'kk', 'uk', 'uz']);

function mapPlatformLang(lang: string | undefined): Language | null {
  if (!lang) return null;
  const norm = lang.toLowerCase();
  if (norm.startsWith('en')) return 'en';
  if (norm.startsWith('ru') || RU_LANGS.has(norm)) return 'ru';
  return null; // not translated yet: keep the app default
}

export interface YandexSdkOptions {
  /** Adopt the platform language (called at most once, after init). */
  onPlatformLang?: (lang: Language) => void;
}

let sdkPromise: Promise<YandexSdk | null> | null = null;

function loadSdkScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.YaGames) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://yandex.ru/games/sdk/v2';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load the Yandex Games SDK script'));
    document.head.appendChild(script);
  });
}

async function initSdkInternal(): Promise<YandexSdk | null> {
  if (!isYandexPlatform()) return null;
  try {
    await loadSdkScript();
  } catch (e) {
    console.warn('Yandex Games SDK: script unavailable, continuing without it', e);
    return null;
  }
  const YaGames = window.YaGames;
  if (!YaGames) return null;
  try {
    return await YaGames.init();
  } catch (e) {
    console.warn('Yandex Games SDK: init failed, continuing without it', e);
    return null;
  }
}

/**
 * Boots the Yandex SDK when (and only when) the game runs on Yandex hosting.
 * Resolves to null everywhere else: GitHub Pages, local dev, Capacitor APK.
 * Never rejects: any SDK failure degrades to the plain web build.
 */
export function initYandexSdk(options: YandexSdkOptions = {}): Promise<YandexSdk | null> {
  if (!sdkPromise) sdkPromise = initSdkInternal();
  sdkPromise.then((ysdk) => {
    if (!ysdk) return null;
    try {
      const lang = mapPlatformLang(ysdk.environment?.i18n?.lang);
      if (lang) options.onPlatformLang?.(lang);
      ysdk.features?.LoadingAPI?.ready?.();
      const gameplay = ysdk.features?.GameplayAPI;
      let playing = false;
      const syncGameplay = () => {
        const hidden = document.visibilityState === 'hidden';
        if (hidden) {
          if (playing) {
            gameplay?.stop?.();
            playing = false;
          }
        } else if (!playing) {
          gameplay?.start?.();
          playing = true;
        }
      };
      syncGameplay();
      document.addEventListener('visibilitychange', syncGameplay);
    } catch (e) {
      console.warn('Yandex Games SDK: post-init setup failed', e);
    }
    return ysdk;
  });
  return sdkPromise;
}
