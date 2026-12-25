import fs from 'node:fs';
import path from 'node:path';
import { launcherIconWebpBase64 } from '../android-template/launcher-icon-data.mjs';

const root = path.resolve('android');
if (!fs.existsSync(root)) throw new Error('Android scaffold is missing. Run npx cap add android first.');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const mainActivity = walk(path.join(root, 'app', 'src', 'main')).find((file) => /MainActivity\\.java$/.test(file));
if (!mainActivity) throw new Error('Generated Capacitor MainActivity.java was not found.');
let activity = fs.readFileSync(mainActivity, 'utf8');
const packageName = activity.match(/^package\\s+([\\w.]+);/m)?.[1];
if (!packageName) throw new Error('Could not determine Android application package from MainActivity.java.');

const pluginSource = fs.readFileSync(path.resolve('android-template/YandexAdsPlugin.java'), 'utf8')
  .replace(/^package\\s+[\\w.]+;/m, `package ${packageName};`);
const pluginDir = path.join(root, 'app', 'src', 'main', 'java', ...packageName.split('.'));
fs.mkdirSync(pluginDir, { recursive: true });
fs.writeFileSync(path.join(pluginDir, 'YandexAdsPlugin.java'), pluginSource);

if (!activity.includes('YandexAdsPlugin.class')) {
  activity = activity.replace(
    /public class MainActivity extends BridgeActivity\\s*\\{/,
    'public class MainActivity extends BridgeActivity {\\n    @Override\\n    public void onCreate(android.os.Bundle savedInstanceState) {\\n        registerPlugin(YandexAdsPlugin.class);\\n        super.onCreate(savedInstanceState);\\n    }'
  );
  if (!activity.includes('YandexAdsPlugin.class')) throw new Error('Could not register YandexAdsPlugin in MainActivity.');
  activity = activity.replace(/import com\\.getcapacitor\\.BridgeActivity;/, 'import com.getcapacitor.BridgeActivity;\\nimport ' + packageName + '.YandexAdsPlugin;');
  fs.writeFileSync(mainActivity, activity);
}

const appGradle = path.join(root, 'app', 'build.gradle');
let gradle = fs.readFileSync(appGradle, 'utf8');
if (!gradle.includes('com.yandex.android:mobileads:8.8.1')) {
  gradle = gradle.replace(/dependencies\\s*\\{/, (block) => block + `\\n    implementation 'com.yandex.android:mobileads:8.8.1'\\n    implementation 'com.yandex.ads.mediation:mobileads-mytarget:5.51.2.5'`);
}
fs.writeFileSync(appGradle, gradle);

const settings = path.join(root, 'settings.gradle');
let settingsText = fs.readFileSync(settings, 'utf8');
if (!settingsText.includes('https://ads.maven.yandex.net/')) {
  if (settingsText.includes('dependencyResolutionManagement')) {
    settingsText = settingsText.replace(/(dependencyResolutionManagement\\s*\\{[\\s\\S]*?repositories\\s*\\{)/, `$1\\n        maven { url 'https://ads.maven.yandex.net/' }`);
  } else {
    const rootBuild = path.join(root, 'build.gradle');
    let rootBuildText = fs.readFileSync(rootBuild, 'utf8');
    if (rootBuildText.includes('allprojects')) {
      const allProjectsAt = rootBuildText.indexOf('allprojects');
      const repositoriesAt = rootBuildText.indexOf('repositories {', allProjectsAt);
      if (repositoriesAt < 0) throw new Error('Could not find allprojects repositories in generated build.gradle.');
      rootBuildText = rootBuildText.slice(0, repositoriesAt) + "repositories {\\n        maven { url 'https://ads.maven.yandex.net/' }" + rootBuildText.slice(repositoriesAt + 'repositories {'.length);
    } else {
      rootBuildText += `\\nallprojects { repositories { maven { url 'https://ads.maven.yandex.net/' } } }\\n`;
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
  manifestText = manifestText.replace('<application', '    <uses-permission android:name="com.google.android.gms.permission.AD_ID" tools:node="remove" />\\n    <application');
}
fs.writeFileSync(manifest, manifestText);

// Apply the supplied Wizard Chess launcher artwork to the generated Android project.
// A single xxxhdpi resource is intentionally used so Android can scale it down
// for lower-density devices; adaptive-icon XML from the blank scaffold is removed.
const resRoot = path.join(root, 'app', 'src', 'main', 'res');
for (const file of walk(resRoot)) {
  if (/^ic_launcher(?:_round|_foreground|_background)?\\.(?:png|webp|xml|jpe?g)$/i.test(path.basename(file))) {
    fs.rmSync(file, { force: true });
  }
}
const iconDir = path.join(resRoot, 'mipmap-xxxhdpi');
fs.mkdirSync(iconDir, { recursive: true });
const iconBytes = Buffer.from(launcherIconWebpBase64, 'base64');
if (iconBytes.length < 1000) throw new Error('Bundled launcher icon data is missing or invalid.');
fs.writeFileSync(path.join(iconDir, 'ic_launcher.webp'), iconBytes);
fs.writeFileSync(path.join(iconDir, 'ic_launcher_round.webp'), iconBytes);

console.log('Configured Yandex Mobile Ads 8.8.1, VK mediation adapter 5.51.2.5, privacy-safe manifest, and Wizard Chess launcher icon.');
