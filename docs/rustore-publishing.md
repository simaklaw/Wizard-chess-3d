# Сборка APK и публикация в RuStore

Проект остаётся одной кодовой базой: веб-версия (GitHub Pages, дальше Яндекс Игры) и Android-приложение собираются из одного Vite-билда. Нативная обёртка — Capacitor, нативный каркас `android/` нигде не коммитится: он дешёвый и генерируется на месте.

## 1. Готовый debug-APK из CI

1. Откройте вкладку **Actions → android → Debug APK (Capacitor)** → **Run workflow** (ветка `main`).
2. Дождитесь зелёного прогона, в артефактах появится **wizard-chess-debug-apk** (`app-debug.apk`, хранится 14 дней).
3. Скачайте, скопируйте на телефон, разрешите установку из неизвестных источников, установите.

Debug-подпись годится для личных тестов, но не для магазина. Пока приложение не опубликовано, менять ничего не нужно; перед релизом соберите release-подпись (ниже).

## 2. Локальная release-сборка (один раз)

Требуется Android Studio (или только SDK + JDK 21).

```bash
npm install
npm install --no-save @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npx vite build
npx cap add android          # одноразово создаёт android/
npx cap sync android         # после каждого изменения веб-кода

# Ключ подписи (хранить в надёжном месте, вне репозитория!)
keytool -genkeypair -v -keystore wizardchess-release.keystore \
  -alias wizardchess -keyalg RSA -keysize 2048 -validity 10000
```

Создайте `android/key.properties` (не коммитить):

```properties
storeFile=/абсолютный/путь/wizardchess-release.keystore
storePassword=***
keyAlias=wizardchess
keyPassword=***
```

Сборка:

```bash
cd android
./gradlew bundleRelease      # AAB
# или: ./gradlew assembleRelease  # APK
```

Готовые файлы: `android/app/build/outputs/bundle/release/` (AAB) и `.../apk/release/` (APK).

**Полезно знать:** RuStore рекомендует ту же подпись, что и в других магазинах, иначе пользователи не смогут обновляться между магазинами.

## 3. Публикация в RuStore

1. Зарегистрируйте аккаунт разработчика в RuStore Konsole по VK ID (бесплатно; для физлица этого достаточно).
2. Создайте карточку приложения: название, описание, категория, иконка 512×512, минимум 3 скриншота, политика конфиденциальности (URL).
3. Загрузите подписанный APK/AAB, заполните страны и возрастные ограничения (шахматы — 3+).
4. Модерация занимает до 3 дней.

Пакет сейчас: `ru.simaklaw.wizardchess3d` — он станет постоянным идентификатором после первой публикации, до релиза можно поменять в `capacitor.config.json`.

Монетизация через RuStore доступна только ИП/юрлицам; для бесплатной игры это не требуется.

## 4. Что важно технически

- Vite уже собран с `base: './'` — пути в WebView работают без изменений.
- Звук и localStorage сохранение работают в WebView; звук стартует после первого клика (требование автоплея).
- Пресеты качества рендера Low/Medium/High покрывают слабые телефоны (Low — без теней, pixelRatio 1).
- После обновления веб-кода: `npx vite build && npx cap sync android`, затем пересборка APK. Нативный код обновлять не нужно.
