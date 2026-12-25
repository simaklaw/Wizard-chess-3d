import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('android');
if (!fs.existsSync(root)) throw new Error('Android scaffold is missing. Run npx cap add android first.');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const mainActivity = walk(path.join(root, 'app', 'src', 'main')).find((file) => /MainActivity\.java$/.test(file));
if (!mainActivity) throw new Error('Generated Capacitor MainActivity.java was not found.');
let activity = fs.readFileSync(mainActivity, 'utf8');
const packageName = activity.match(/^package\s+([\w.]+);/m)?.[1];
if (!packageName) throw new Error('Could not determine Android application package from MainActivity.java.');

const pluginSource = fs.readFileSync(path.resolve('android-template/YandexAdsPlugin.java'), 'utf8')
  .replace(/^package\s+[\w.]+;/m, `package ${packageName};`);
const pluginDir = path.join(root, 'app', 'src', 'main', 'java', ...packageName.split('.'));
fs.mkdirSync(pluginDir, { recursive: true });
fs.writeFileSync(path.join(pluginDir, 'YandexAdsPlugin.java'), pluginSource);

if (!activity.includes('YandexAdsPlugin.class')) {
  activity = activity.replace(
    /public class MainActivity extends BridgeActivity\s*\{/,
    'public class MainActivity extends BridgeActivity {\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(YandexAdsPlugin.class);\n        super.onCreate(savedInstanceState);\n    }'
  );
  if (!activity.includes('YandexAdsPlugin.class')) throw new Error('Could not register YandexAdsPlugin in MainActivity.');
  activity = activity.replace(/import com\.getcapacitor\.BridgeActivity;/, 'import com.getcapacitor.BridgeActivity;\nimport ' + packageName + '.YandexAdsPlugin;');
  fs.writeFileSync(mainActivity, activity);
}

const appGradle = path.join(root, 'app', 'build.gradle');
let gradle = fs.readFileSync(appGradle, 'utf8');
if (!gradle.includes('com.yandex.android:mobileads:8.8.1')) {
  gradle = gradle.replace(/dependencies\s*\{/, (block) => block + `\n    implementation 'com.yandex.android:mobileads:8.8.1'\n    implementation 'com.yandex.ads.mediation:mobileads-mytarget:5.51.2.5'`);
}
fs.writeFileSync(appGradle, gradle);

const settings = path.join(root, 'settings.gradle');
let settingsText = fs.readFileSync(settings, 'utf8');
if (!settingsText.includes('https://ads.maven.yandex.net/')) {
  if (settingsText.includes('dependencyResolutionManagement')) {
    settingsText = settingsText.replace(/(dependencyResolutionManagement\s*\{[\s\S]*?repositories\s*\{)/, `$1\n        maven { url 'https://ads.maven.yandex.net/' }`);
  } else {
    const rootBuild = path.join(root, 'build.gradle');
    let rootBuildText = fs.readFileSync(rootBuild, 'utf8');
    if (rootBuildText.includes('allprojects')) {
      const allProjectsAt = rootBuildText.indexOf('allprojects');
      const repositoriesAt = rootBuildText.indexOf('repositories {', allProjectsAt);
      if (repositoriesAt < 0) throw new Error('Could not find allprojects repositories in generated build.gradle.');
      rootBuildText = rootBuildText.slice(0, repositoriesAt) + "repositories {\n        maven { url 'https://ads.maven.yandex.net/' }" + rootBuildText.slice(repositoriesAt + 'repositories {'.length);
    } else {
      rootBuildText += `\nallprojects { repositories { maven { url 'https://ads.maven.yandex.net/' } } }\n`;
    }
    fs.writeFileSync(rootBuild, rootBuildText);
  }
}
fs.writeFileSync(settings, settingsText);

const manifest = path.join(root, 'app', 'src', 'main', 'AndroidManifest.xml');
let manifestText = fs.readFileSync(manifest, 'utf8');
if (!manifestText.includes('xmlns:tools=')) {
  manifestText = manifestText.replace('<manifest ', '<manifest xmlns:tools="http://schemas.android.com/tools" ');
}
if (!manifestText.includes('com.google.android.gms.permission.AD_ID')) {
  manifestText = manifestText.replace('<application', '    <uses-permission android:name="com.google.android.gms.permission.AD_ID" tools:node="remove" />\n    <application');
}
const appTagMatch = manifestText.match(/<application\\b[^>]*>/);
if (!appTagMatch) throw new Error('Generated AndroidManifest.xml has no application element.');
let appTag = appTagMatch[0];
for (const attribute of ['icon', 'roundIcon']) {
  const expression = new RegExp('android:' + attribute + '="[^"]*"');
  if (expression.test(appTag)) {
    appTag = appTag.replace(expression, 'android:' + attribute + '="@mipmap/wizard_chess_launcher"');
  } else {
    appTag = appTag.replace(/>$/, ' android:' + attribute + '="@mipmap/wizard_chess_launcher">');
  }
}
manifestText = manifestText.replace(appTagMatch[0], appTag);

const iconBase64Path = path.resolve('android-template/wizard-chess-icon.jpg.b64');
const iconBase64 = fs.readFileSync(iconBase64Path, 'utf8').replace(/\\s/g, '');
if (!/^[A-Za-z0-9+/]+={0,2}$/.test(iconBase64)) throw new Error('Wizard Chess icon asset is not valid base64.');
const iconDir = path.join(root, 'app', 'src', 'main', 'res', 'mipmap-nodpi');
fs.mkdirSync(iconDir, { recursive: true });
fs.writeFileSync(path.join(iconDir, 'wizard_chess_launcher.jpg'), Buffer.from(iconBase64, 'base64'));

fs.writeFileSync(manifest, manifestText);

console.log('Configured Yandex Mobile Ads 8.8.1, VK mediation adapter 5.51.2.5, and privacy-safe Android manifest.');
