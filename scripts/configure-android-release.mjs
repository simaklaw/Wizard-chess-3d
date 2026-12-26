import fs from 'node:fs';
import path from 'node:path';

const required = [
  'ANDROID_KEYSTORE_BASE64',
  'ANDROID_KEYSTORE_PASSWORD',
  'ANDROID_KEY_ALIAS',
  'ANDROID_KEY_PASSWORD'
];
for (const name of required) {
  if (!process.env[name]) throw new Error(`Missing required release setting: ${name}`);
}

const encoded = process.env.ANDROID_KEYSTORE_BASE64.replace(/\s/g, '');
if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
  throw new Error('ANDROID_KEYSTORE_BASE64 is not valid base64.');
}
const keystore = Buffer.from(encoded, 'base64');
if (keystore.length < 1024 || keystore.toString('base64') !== encoded) {
  throw new Error('Decoded Android keystore is empty, too small, or invalid.');
}

const appDir = path.resolve('android/app');
const gradleFile = path.join(appDir, 'build.gradle');
const keystoreFile = path.join(appDir, 'release.keystore');
if (!fs.existsSync(gradleFile)) throw new Error('Generated Android app/build.gradle was not found.');
if (fs.existsSync(keystoreFile)) throw new Error('Release keystore file already exists; refusing to overwrite it.');
const gradle = fs.readFileSync(gradleFile, 'utf8');
if (!/\bandroid\s*\{/.test(gradle)) throw new Error('Generated app/build.gradle has no Android configuration block.');
if (gradle.includes('WIZARD_CHESS_RELEASE_SIGNING')) {
  throw new Error('Release signing configuration is already present.');
}

const versionCode = Number(process.env.ANDROID_VERSION_CODE || '1');
if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2100000000) {
  throw new Error('ANDROID_VERSION_CODE must be an integer from 1 to 2100000000.');
}
const versionName = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
if (typeof versionName !== 'string' || !/^[0-9A-Za-z][0-9A-Za-z.+_-]*$/.test(versionName)) {
  throw new Error('package.json contains an unsupported Android versionName.');
}

fs.writeFileSync(keystoreFile, keystore, { mode: 0o600, flag: 'wx' });
const signingConfig = [
  '',
  '// WIZARD_CHESS_RELEASE_SIGNING — injected only into the generated CI scaffold.',
  'android {',
  '    signingConfigs {',
  '        release {',
  '            storeFile file("release.keystore")',
  '            storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")',
  '            keyAlias System.getenv("ANDROID_KEY_ALIAS")',
  '            keyPassword System.getenv("ANDROID_KEY_PASSWORD")',
  '        }',
  '    }',
  '    buildTypes {',
  '        release {',
  '            signingConfig signingConfigs.release',
  '        }',
  '    }',
  '    defaultConfig {',
  '        versionCode ' + versionCode,
  '        versionName "' + versionName + '"',
  '    }',
  '}',
  ''
].join('\n');
fs.appendFileSync(gradleFile, signingConfig, 'utf8');

console.log('Release signing configured. versionName=' + versionName + ', versionCode=' + versionCode + '. Keystore remains in the ignored generated android/ directory.');
