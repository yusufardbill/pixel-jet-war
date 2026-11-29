// Komentator suara: nama, variasi kalimat, prioritas, anti-nyerocos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VoiceAnnouncer, LINES, PRIORITY, spokenName, giftWord } from '../public/js/voice.js';

/** Komentator dengan jam palsu; speak langsung selesai setelah `talkMs`. */
function makeVoice({ talkMs = 1500 } = {}) {
  let now = 0;
  const said = [];
  const pendingDone = [];
  const v = new VoiceAnnouncer({
    clock: () => now,
    speak: (text, done, item) => {
      said.push({ text, at: now, priority: item.priority, type: item.type });
      pendingDone.push({ at: now + talkMs, done });
    },
  });
  const advance = (ms, step = 100) => {
    for (let t = 0; t < ms; t += step) {
      now += step;
      for (let i = pendingDone.length - 1; i >= 0; i--) {
        if (pendingDone[i].at <= now) {
          pendingDone[i].done();
          pendingDone.splice(i, 1);
        }
      }
      v.update();
    }
  };
  return { v, said, advance, now: () => now };
}

test('setiap aksi punya minimal 3 gaya kalimat', () => {
  for (const [type, arr] of Object.entries(LINES)) {
    const min = type === 'draw' ? 2 : 3;
    assert.ok(arr.length >= min, `${type}: ${arr.length} variasi`);
    assert.ok(PRIORITY[type], `${type} punya prioritas`);
  }
});

test('nama: huruf hias dinormalkan, emoji dibuang, fallback ke username, nama kasar tidak dibaca', () => {
  assert.equal(spokenName('𝓾𝓬𝓾𝓹 ✨', 'ucup123'), 'ucup');
  assert.equal(spokenName('🔥🔥', 'kopi_susu88'), 'kopi susu');
  assert.equal(spokenName('', 'rara.gaming'), 'rara gaming');
  assert.equal(spokenName('Budi Santoso Wijaya Kusuma', 'b'), 'Budi Santoso Wijaya');
  assert.equal(spokenName('anjing lu', 'x'), null);
  assert.equal(spokenName('k0ntolx', 'kontolman'), null);
  assert.equal(spokenName('santai aja', 'x'), 'santai aja', '"tai" di dalam kata tidak ikut terfilter');
  assert.equal(spokenName('🔥', '1234'), null);
  assert.equal(giftWord('Rose'), 'mawar');
  assert.equal(giftWord('Galaxy'), 'galaksi');
});

test('kalimat tidak berulang berturut-turut', () => {
  const { v, said, advance } = makeVoice({ talkMs: 200 });
  v.mode = 'pvp';
  for (let i = 0; i < 6; i++) {
    v.event('streak3', { name: 'Ucup' });
    advance(1000);
  }
  for (let i = 1; i < said.length; i++) assert.notEqual(said[i].text, said[i - 1].text);
});

test('sapaan: tiap penonton disapa sekali; yang datang berdekatan digabung', () => {
  const { v, said, advance } = makeVoice();
  v.event('enter', { userId: 'u1', name: 'Ucup' });
  v.event('enter', { userId: 'u1', name: 'Ucup' });
  advance(3000);
  assert.equal(said.length, 1);
  assert.match(said[0].text, /Ucup/);
  for (let i = 2; i <= 6; i++) v.event('enter', { userId: `u${i}`, name: `Teman${i}` });
  advance(5000);
  assert.equal(said.length, 2, 'lima sapaan jadi satu kalimat');
  assert.match(said[1].text, /Teman2, Teman3, dan 3 lainnya/);
});

test('join diumumkan sekali per ronde per pemain', () => {
  const { v, said, advance } = makeVoice();
  v.event('join', { userId: 'u1', name: 'Ucup', team: 'kubu A' });
  advance(3000);
  v.event('join', { userId: 'u1', name: 'Ucup', team: 'kubu A' }); // rejoin setelah mati
  advance(3000);
  assert.equal(said.length, 1);
  v.newRound();
  v.event('join', { userId: 'u1', name: 'Ucup', team: 'kubu A' });
  advance(3000);
  assert.equal(said.length, 2);
});

test('gift dibacakan dengan nama gift & efek', () => {
  const { v, said, advance } = makeVoice();
  v.event('gift', { name: 'Ucup', gift: 'Rose', count: 5, effect: 'laser' });
  advance(500);
  assert.match(said[0].text, /Ucup/);
  assert.match(said[0].text, /5 mawar/);
  assert.match(said[0].text, /laser/i);
});

test('prioritas: boss menyalip sapaan & join', () => {
  const { v, said, advance } = makeVoice();
  v.enqueue('enter', { n: 'A' });
  v.enqueue('join', { n: 'B', t: 'kubu A' });
  v.enqueue('bossIncoming', {});
  advance(200);
  assert.equal(said[0].type, 'bossIncoming');
});

test('anti-nyerocos: maks 6 kalimat biasa per 20 dtk, yang penting tetap lolos, yang basi dibuang', () => {
  const { v, said, advance } = makeVoice({ talkMs: 300 });
  for (let i = 0; i < 30; i++) {
    v.enqueue('streak3', { n: `P${i}` });
    advance(400);
  }
  const normal = said.filter((s) => s.priority < 4);
  assert.ok(normal.length <= 6 + 1, `kalimat biasa dalam ±12 dtk: ${normal.length}`);
  assert.ok(v.queue.length <= 4, 'antrean pendek');
  v.enqueue('bossIncoming', {});
  advance(400);
  assert.equal(said.at(-1).type, 'bossIncoming', 'prioritas 5 menembus jatah');
});

test('komentator mati → tidak ada yang diucapkan', () => {
  const { v, said, advance } = makeVoice();
  v.enabled = false;
  v.event('bossIncoming');
  v.event('enter', { userId: 'x', name: 'Ucup' });
  advance(5000);
  assert.equal(said.length, 0);
});
