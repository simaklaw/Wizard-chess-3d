import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('checkmate result stays in the HUD and does not open a blocking overlay', () => {
  const app = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  const engine = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf8');
  const styles = fs.readFileSync(path.join(ROOT, 'src/styles.css'), 'utf8');

  assert.ok(!app.includes('id="checkmate-overlay"'), 'there must be no full-screen checkmate dialog in the app markup');
  assert.ok(!app.includes('aria-modal="true" aria-labelledby="checkmate-title"'), 'checkmate must not steal focus as a modal');
  assert.ok(app.includes('aria-label={drawerOpen ? t.closeMobile : t.menuTitle}'), 'the full-menu button must have an explicit accessible name');
  assert.ok(app.includes('hud-menu-btn primary'), 'the full-menu action must be visually prominent');
  assert.ok(engine.includes("turnText.textContent = resultText"), 'the result must appear in the existing turn/status plate');
  assert.ok(!engine.includes("turnText.setAttribute('aria-label', resultText)"), 'the live result text must not leave a stale label after a new game starts');
  assert.ok(engine.includes("statusPill.classList.add('game-over')"), 'the existing status plate must visibly indicate game over');
  assert.ok(styles.includes('.status-pill.game-over'), 'the game-over status must have dedicated styling');
  assert.ok(engine.includes("document.getElementById('status-pill')?.classList.remove('game-over')"), 'starting a fresh game must clear the prior result styling');
  assert.ok(engine.includes('clearAllPieces();\n        clearCheckmateSequence();\n        clearSquareHighlights();'), 'scenario resets must remove the board models before clearing replay state');
  assert.ok(styles.includes('.hud-menu-btn {') && styles.includes('background: var(--color-accent);'), 'the menu action must use the accent treatment');
  assert.ok(styles.includes('.hud-menu-btn.active'), 'the highlighted menu action must remain legible while its drawer is open');
  assert.ok(engine.includes("orbitControls.addEventListener('start'"), 'pointer and touch camera input must be detected');
  assert.ok(engine.includes('if (!automatic) cameraInteractionVersion += 1'), 'manual camera presets must be recorded as user intent');
  assert.ok(engine.includes('activeCamTransition = null;\n    });'), 'direct camera interaction must take control away from automatic transitions');
  assert.ok(engine.includes('heldCameraKeys.size === 0 &&\n              cameraInteractionVersion === replay.cameraInteractionVersion'), 'the return transition must be skipped when the player changed the camera');
  assert.ok(engine.includes('smoothCameraTo(replay.cameraHomePosition, replay.cameraHomeTarget, 1.2, true)'), 'the checkmate camera must smoothly return to the saved board view');
});

test('procedural chessboard textures render above the old 256px maps', () => {
  const engine = fs.readFileSync(path.join(ROOT, 'src/wizardChessEngine.js'), 'utf8');
  const start = engine.indexOf('function createProceduralTileMaps');
  const end = engine.indexOf('function applyBoardStoneTexture', start);
  assert.ok(start >= 0 && end > start, 'procedural board texture generator must exist');
  assert.match(engine.slice(start, end), /const size = 384;/, 'board texture maps must use the increased 384px resolution');
  assert.ok(engine.includes('lightTex.colorSpace = THREE.SRGBColorSpace'), 'board colour maps must use the correct sRGB colour space');
  assert.ok(engine.includes('Math.min(4, renderer.capabilities.getMaxAnisotropy())'), 'board texture filtering must be improved without forcing maximum device cost');
});
