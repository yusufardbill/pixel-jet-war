// Host karakter: gerak mulut dari teks, kedip, siklus bicara.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Host, mouthAt, MOUTH } from '../public/js/host.js';

const frames = (text, rate = 1, stepMs = 20) => {
  const out = [];
  for (let t = 0; t < (text.length / (14 * rate)) * 1000; t += stepMs) out.push(mouthAt(text, t, rate));
  return out;
};

test('mulut buka-tutup mengikuti teks, bukan diam', () => {
  const f = frames('Halo semua, ayo main!');
  assert.ok(f.includes(MOUTH.OPEN), 'ada mulut terbuka');
  assert.ok(f.includes(MOUTH.CLOSED), 'ada mulut tertutup');
  // jumlah perubahan frame wajar: berkedut seperti bicara, tidak flicker tiap frame
  let changes = 0;
  for (let i = 1; i < f.length; i++) if (f[i] !== f[i - 1]) changes++;
  assert.ok(changes >= 8, `cukup bergerak (${changes})`);
  assert.ok(changes < f.length / 2, `tidak flicker (${changes}/${f.length})`);
});

test('spasi & tanda baca = mulut tertutup; vokal a/o = terbuka', () => {
  const cps = 14;
  const at = (text, i) => mouthAt(text, ((i + 0.5) / cps) * 1000);
  assert.equal(at('a b', 1), MOUTH.CLOSED);
  assert.equal(at('a b', 0), MOUTH.OPEN);
  assert.equal(at('xix', 1), MOUTH.HALF);
});

test('rate lebih cepat → teks habis lebih cepat', () => {
  assert.ok(frames('ayo ayo ayo ayo', 1.5).length < frames('ayo ayo ayo ayo', 1).length);
});

test('TTS lebih lama dari perkiraan → mulut tetap bergerak sampai selesai', () => {
  const seen = new Set();
  for (let t = 5000; t < 6000; t += 30) seen.add(mouthAt('hai', t));
  assert.ok(seen.has(MOUTH.OPEN) && seen.has(MOUTH.CLOSED));
});

test('boundary menyinkronkan ulang posisi', () => {
  const text = 'mmmm aaaa';
  assert.equal(mouthAt(text, 0, 1, 5), MOUTH.OPEN);
  assert.equal(mouthAt(text, 0, 1, 0), MOUTH.CLOSED);
});

test('Host: diam → kedip sesekali; bicara → mulut bergerak; selesai → tertutup', () => {
  let now = 0;
  const h = new Host({ clock: () => now, random: () => 0.5 });
  const idle = new Set();
  for (; now < 12000; now += 20) idle.add(h.frame());
  assert.deepEqual([...idle].sort(), [MOUTH.CLOSED, MOUTH.BLINK], 'diam hanya tertutup/kedip');

  h.speakStart('Halo semua ayo main', 1);
  const talking = new Set();
  for (let t = 0; t < 1200; t += 20, now += 20) talking.add(h.frame());
  assert.ok(talking.has(MOUTH.OPEN) && !talking.has(MOUTH.BLINK), 'tidak kedip saat bicara');

  h.speakEnd();
  assert.notEqual(h.frame(), MOUTH.OPEN);
  assert.equal(h.subtitle.text, 'Halo semua ayo main', 'subtitle bertahan sebentar setelah selesai');
});

test('Host.apply mengabaikan nilai undefined (server lama)', () => {
  const h = new Host({ clock: () => 0 });
  h.apply({ enabled: undefined, pos: 'tl' });
  assert.equal(h.settings.enabled, true);
  assert.equal(h.settings.pos, 'tl');
});
