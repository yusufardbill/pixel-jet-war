// Pengaman konten live: live pernah dibatasi TikTok karena "Harassment and Bullying".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINES, isRudeName } from '../public/js/voice.js';

globalThis.location ??= { search: '' };
globalThis.Image ??= class {
  set src(_v) {}
};
const { short } = await import('../public/js/game.js');

const FORBIDDEN = /\b(kill|darah|perang|tempur|hajar|ampun|ngamuk|bantai|habisi|mampus|bunuh|tewas|gila|cupu|noob|payah)\b/i;

test('kalimat komentator bebas kosakata kekerasan/ejekan', () => {
  for (const [type, lines] of Object.entries(LINES)) {
    for (const l of lines) assert.doesNotMatch(l, FORBIDDEN, `${type}: "${l}"`);
  }
});

test('nama penonton hanya disebut di kalimat positif (tidak ada kalimat kalah/jatuh yang menyebut nama)', () => {
  for (const type of ['coopLose', 'draw', 'bossRage', 'waveSpike']) {
    for (const l of LINES[type]) assert.ok(!l.includes('{n}') && !l.includes('{list}'), `${type}: "${l}"`);
  }
});

test('nama kasar disamarkan di layar', () => {
  assert.equal(isRudeName('k0nt0l_88'), true);
  assert.equal(isRudeName('kopi_susu88'), false);
  assert.equal(short('anjing_lucu'), 'an•••');
  assert.equal(short('kopi_susu88'), 'kopi_susu88');
});
