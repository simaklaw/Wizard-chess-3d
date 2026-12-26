import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(file, import.meta.url), 'utf8');

test('Android release workflow is manual and uses protected GitHub secrets', () => {
  const workflow = read('../.github/workflows/android-release.yml');
  assert.match(workflow, /workflow_dispatch:/);
  assert.ok(workflow.includes('secrets.ANDROID_KEYSTORE_BASE64'));
  assert.ok(workflow.includes('secrets.ANDROID_KEYSTORE_PASSWORD'));
  assert.ok(workflow.includes('secrets.ANDROID_KEY_ALIAS'));
  assert.ok(workflow.includes('secrets.ANDROID_KEY_PASSWORD'));
  const gradleStep = workflow.split('      - name: Assemble signed Release APK')[1]?.split('      - name: Verify APK signature')[0] ?? '';
  assert.ok(gradleStep.includes('ANDROID_KEYSTORE_PASSWORD: ${{ secrets.ANDROID_KEYSTORE_PASSWORD }}'));
  assert.ok(gradleStep.includes('ANDROID_KEY_ALIAS: ${{ secrets.ANDROID_KEY_ALIAS }}'));
  assert.ok(gradleStep.includes('ANDROID_KEY_PASSWORD: ${{ secrets.ANDROID_KEY_PASSWORD }}'));
  assert.match(gradleStep, /assembleRelease/);
  assert.match(workflow, /verify --verbose --print-certs/);
  assert.match(workflow, /wizard-chess-release-apk/);
  assert.doesNotMatch(workflow, /pull_request:|push:/);
});

test('release signing script validates the keystore and keeps it in generated Android files', () => {
  const script = read('../scripts/configure-android-release.mjs');
  assert.match(script, /ANDROID_KEYSTORE_BASE64/);
  assert.match(script, /toString\('base64'\)/);
  assert.match(script, /flag: 'wx'/);
  assert.match(script, /mode: 0o600/);
  assert.match(script, /storePassword System\.getenv/);
  assert.match(script, /keyAlias System\.getenv/);
  assert.match(script, /signingConfig signingConfigs\.release/);
  assert.match(script, /WIZARD_CHESS_RELEASE_SIGNING/);
  assert.doesNotMatch(script, /console\.log\([^)]*process\.env/);
});
