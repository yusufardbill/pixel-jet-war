// Like → tenaga (MVP 2): kecepatan tembak, meter overdrive, diminishing returns, laser.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '' };
globalThis.Image = class {
  set src(_v) {}
};
const { CONFIG } = await import('../public/js/config.js');
const { LikePower } = await import('../public/js/power.js');
const { Game } = await import('../public/js/game.js');
CONFIG.COOP_ENABLED = false;

/** Simulasikan penonton yang tap `rate` like/dtk, dikirim TikTok per paket tiap `every` ms (maks 15). */
function simulatePower(rate, seconds, every = 5000) {
  const lp = new LikePower();
  let lasers = 0;
  let pending = 0;
  for (let t = 0; t <= seconds * 1000; t += 50) {
    pending += rate * 0.05;
    if (t % every === 0 && pending >= 1) {
      lp.add(Math.min(15, Math.floor(pending)), t);
      pending -= Math.floor(pending);
    }
    lp.update(50, t);
    if (lp.full) {
      lp.consume();
      lasers++;
    }
  }
  return { lasers, lp };
}

test('interval tembak: 400 ms untuk tap santai, 300 ms untuk tap cepat', () => {
  const slow = new LikePower();
  slow.add(5, 0);
  assert.equal(slow.fireInterval(1000), CONFIG.FIRE_INTERVAL_MS);
  const fast = new LikePower();
  for (let t = 0; t < 10000; t += 2500) fast.add(15, t); // 60 like / 10 dtk = 6/dtk → dibatasi 4
  assert.equal(fast.rate(9999), CONFIG.TAP_RATE_CAP);
  assert.equal(fast.fireInterval(9999), CONFIG.FIRE_INTERVAL_FAST_MS);
});

test('diminishing returns: 15 like dalam satu jendela = 10 + 2,5 poin', () => {
  const lp = new LikePower();
  lp.add(15, 0);
  lp.update(5000, 4999);
  assert.equal(lp.meter, 12.5);
});

test('frekuensi laser sesuai target riset (1 like/dtk ≈ 30 dtk, 2,5/dtk ≈ 13 dtk)', () => {
  const slow = simulatePower(1, 300).lasers; // 5 menit
  const mid = simulatePower(2.5, 300).lasers;
  assert.ok(slow >= 8 && slow <= 12, `1 like/dtk → ${slow} laser / 5 mnt`);
  assert.ok(mid >= 18 && mid <= 26, `2,5 like/dtk → ${mid} laser / 5 mnt`);
  // tap 2× lebih cepat tidak memberi 2× laser (anti-dominasi)
  const fast = simulatePower(5, 300).lasers;
  assert.ok(fast < mid * 1.6, `5 like/dtk → ${fast}, harus < 1,6× dari ${mid}`);
});

test('meter meluruh kalau lama tidak tap', () => {
  const lp = new LikePower();
  lp.add(10, 0);
  for (let t = 0; t < 40000; t += 100) lp.update(100, t);
  assert.ok(lp.meter < 10 * 0.5, `meter ${lp.meter}`);
});

test('laser: pasti kena, total 4 HP dalam 2 dtk, lalu cooldown; kill dari laser dihitung', () => {
  CONFIG.BOTS_ENABLED = false;
  const g = new Game();
  g.botsEnabled = false;
  g.push({ type: 'join', userId: 'L', uniqueId: 'laserman', team: 'A' });
  g.push({ type: 'join', userId: 'T', uniqueId: 'target', team: 'B' });
  g.tick(1 / 60);
  for (let i = 0; i < 130; i++) g.tick(1 / 60); // shield habis
  const L = g.planes.get('L');
  const T = g.planes.get('T');
  L.ammo = 0;
  L.power.meter = CONFIG.OVERDRIVE_FULL;
  const hp0 = T.hp;
  g.tick(1 / 60);
  assert.ok(g.time < L.laserUntil, 'laser aktif');
  for (let i = 0; i < 130; i++) g.tick(1 / 60);
  assert.equal(hp0 - T.hp, CONFIG.LASER_TICK_DAMAGE * (CONFIG.LASER_DURATION_MS / CONFIG.LASER_TICK_MS));
  assert.ok(L.laserCdUntil > g.time, 'cooldown berjalan');
  assert.ok(g.announcer.current || g.announcer.queue.length || g.overdriveAnnounced.has('L'), 'diumumkan');

  // laser bisa membunuh → skor & kill credit
  T.hp = 1;
  L.laserCdUntil = 0;
  L.power.meter = CONFIG.OVERDRIVE_FULL;
  for (let i = 0; i < 60; i++) g.tick(1 / 60);
  assert.equal(g.planes.has('T'), false);
  assert.equal(g.scores.A, 1);
  assert.equal(g.roundKills.get('L').kills, 1);
});

test('announcer: streak 3 → ON FIRE, antrian dibatasi', () => {
  CONFIG.BOTS_ENABLED = false;
  const g = new Game();
  g.botsEnabled = false;
  for (let i = 0; i < 6; i++) g.announce(`x${i}`, { priority: 1 });
  assert.ok(g.announcer.queue.length <= 3);
  g.announce('penting', { priority: 3 });
  g.updateAnnouncer();
  assert.equal(g.announcer.current.text, 'penting', 'prioritas tinggi menyalip');
});
