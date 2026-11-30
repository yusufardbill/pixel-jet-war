// Tes headless aturan game (TRD §3, §9.1) — tanpa browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '' };
globalThis.Image = class {
  set src(_v) {}
};

const { CONFIG } = await import('../public/js/config.js');
const { Game } = await import('../public/js/game.js');

const STEP = 1 / 60;
const run = (g, seconds) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) g.tick(STEP);
};
const join = (g, id, team = 'AUTO') =>
  g.push({ type: 'join', userId: id, uniqueId: id, nickname: id, avatarUrl: null, team, ts: 0 });
const like = (g, id, count = 1) => g.push({ type: 'like', userId: id, uniqueId: id, count, ts: 0 });

function freeze(g, p) {
  p.frozen = true; // kunci posisi (model terbang bebas)
  p.vx = 0;
  p.vy = 0;
}

function newGame({ bots = false, coop = false } = {}) {
  CONFIG.BOTS_ENABLED = bots;
  CONFIG.COOP_ENABLED = coop; // tes lama menguji aturan PvP; co-op dites di coop.test.js
  const g = new Game();
  g.botsEnabled = bots;
  return g;
}

test('join A/B → pesawat muncul di kubu yang benar dengan HP 5', () => {
  const g = newGame();
  join(g, 'u1', 'A');
  join(g, 'u2', 'B');
  g.tick(STEP);
  assert.equal(g.planes.get('u1').team, 'A');
  assert.equal(g.planes.get('u2').team, 'B');
  assert.equal(g.planes.get('u1').hp, CONFIG.MAX_HP);
  // zona: A di bawah (y besar), B di atas
  assert.ok(g.planes.get('u1').y > g.planes.get('u2').y);
});

test('join tanpa huruf → kubu yang lebih sedikit', () => {
  const g = newGame();
  join(g, 'a1', 'A');
  join(g, 'a2', 'A');
  join(g, 'b1', 'B');
  g.tick(STEP);
  join(g, 'new', 'AUTO');
  g.tick(STEP);
  assert.equal(g.planes.get('new').team, 'B');
});

test('join saat masih hidup → diabaikan (tidak ganti kubu)', () => {
  const g = newGame();
  join(g, 'u1', 'A');
  g.tick(STEP);
  run(g, 4); // lewat cooldown
  join(g, 'u1', 'B');
  g.tick(STEP);
  assert.equal(g.planes.get('u1').team, 'A');
  assert.equal(g.planes.size, 1);
});

test('like owner menembak; like non-owner tidak menembakkan pesawat orang lain', () => {
  const g = newGame();
  join(g, 'shooter', 'A');
  join(g, 'idle', 'A');
  join(g, 'target', 'B');
  g.tick(STEP);
  run(g, 2.1); // tunggu spawn shield target habis
  like(g, 'shooter', 3);
  like(g, 'stranger', 50); // tidak punya pesawat
  g.tick(STEP);
  assert.equal(g.planes.get('idle').ammo, 0);
  assert.ok(g.bullets.length >= 1);
  assert.ok(g.bullets.every((b) => b.ownerId === 'shooter'));
  assert.ok(g.hint, 'hint "komen A/B dulu" muncul');
});

test('paket like dialirkan: 2 langsung, sisanya ±5 dtk, ammo di-cap AMMO_CAP', () => {
  const g = newGame();
  join(g, 'u1', 'A');
  g.tick(STEP);
  like(g, 'u1', 14);
  g.tick(STEP);
  const p = g.planes.get('u1');
  assert.equal(p.ammo, CONFIG.LIKE_INSTANT, 'feedback instan');
  run(g, 2.5);
  assert.ok(p.ammo > 5 && p.ammo < 14, `setengah jalan: ${p.ammo}`);
  run(g, 3);
  assert.equal(p.ammo, 14, 'semua like terlepas'); // tidak ada target → ammo tersimpan
  like(g, 'u1', 200);
  run(g, 6);
  assert.equal(p.ammo, CONFIG.AMMO_CAP);
});

test('MAX_HP hit → meledak, skor kubu lawan +1, HP penembak tidak berubah, bisa rejoin kubu lain', () => {
  const g = newGame();
  join(g, 'killer', 'A');
  join(g, 'victim', 'B');
  g.tick(STEP);
  run(g, 2.1);
  const killer = g.planes.get('killer');
  killer.hp = 3; // supaya kelihatan kalau berubah
  const victim = g.planes.get('victim');
  freeze(g, victim); // bekukan target supaya deterministik
  // tembak langsung tanpa spread supaya deterministik
  const spread = CONFIG.AIM_SPREAD_DEG;
  CONFIG.AIM_SPREAD_DEG = 0;
  for (let i = 0; i < CONFIG.MAX_HP && g.planes.has('victim'); i++) {
    g.fire(killer, victim);
    run(g, 2);
  }
  CONFIG.AIM_SPREAD_DEG = spread;
  assert.equal(g.planes.has('victim'), false);
  assert.equal(g.scores.A, 1);
  assert.equal(g.scores.B, 0);
  assert.equal(killer.hp, 3);
  assert.equal(g.roundKills.get('killer').kills, 1);
  assert.equal(g.killfeed.length, 1);
  // penonton asli yang jatuh tidak dipermalukan dengan nama (risiko "Harassment and Bullying")
  assert.equal(g.killfeed[0].victimIsBot, false);
  assert.ok(g.banners.every((b) => !b.text.includes('victim')), 'nama korban tidak muncul di banner');

  run(g, 3.1); // cooldown
  join(g, 'victim', 'A');
  g.tick(STEP);
  assert.equal(g.planes.get('victim').team, 'A');
  assert.equal(g.planes.get('victim').hp, CONFIG.MAX_HP);
});

test('peluru melewati pesawat yang masih spawn shield', () => {
  const g = newGame();
  join(g, 's', 'A');
  join(g, 't', 'B');
  g.tick(STEP);
  const t = g.planes.get('t');
  assert.ok(t.shielded);
  assert.equal(g.nearestTarget(g.planes.get('s')), null);
});

test('bot: 3 per kubu, pemain asli menambah (4 vs 3), bot tidak mundur', () => {
  const g = newGame({ bots: true });
  run(g, 6);
  assert.equal(g.countBots('A'), CONFIG.BOTS_PER_TEAM);
  assert.equal(g.countBots('B'), CONFIG.BOTS_PER_TEAM);
  join(g, 'real1', 'A');
  run(g, 1);
  assert.equal(g.countBots('A'), CONFIG.BOTS_PER_TEAM);
  assert.equal(g.planes.size, CONFIG.BOTS_PER_TEAM * 2 + 1, '4 vs 3');
  assert.equal(g.retreats.length, 0);
});

test('bot yang mati baru muncul lagi setelah BOT_RESPAWN_DELAY_MS', () => {
  const g = newGame({ bots: true });
  run(g, 6);
  join(g, 'k', 'A');
  g.tick(STEP);
  run(g, 2.1);
  const bot = [...g.planes.values()].find((p) => p.isBot && p.team === 'B');
  for (const p of g.planes.values()) p.shieldUntil = Infinity; // hanya bot target yang bisa mati
  freeze(g, bot);
  bot.shieldUntil = 0;
  bot.hp = 1;
  CONFIG.AIM_SPREAD_DEG = 0;
  g.fire(g.planes.get('k'), bot);
  for (let i = 0; i < 180 && g.planes.has(bot.id); i++) g.tick(STEP); // tunggu peluru sampai
  CONFIG.AIM_SPREAD_DEG = 4;
  assert.equal(g.planes.has(bot.id), false, 'bot mati');
  assert.equal(g.countBots('B'), CONFIG.BOTS_PER_TEAM - 1);
  run(g, CONFIG.BOT_RESPAWN_DELAY_MS / 1000 - 1);
  assert.equal(g.countBots('B'), CONFIG.BOTS_PER_TEAM - 1, 'belum respawn');
  run(g, 2);
  assert.equal(g.countBots('B'), CONFIG.BOTS_PER_TEAM, 'respawn setelah jeda');
});

test('live ramai: bot yang mati tidak diganti', () => {
  const g = newGame({ bots: true });
  run(g, 6);
  for (let i = 0; i < CONFIG.BOT_RETIRE_AT_PLAYERS; i++) join(g, `r${i}`, i % 2 ? 'A' : 'B');
  g.tick(STEP);
  assert.equal(g.botsWanted(), 0);
  const bot = [...g.planes.values()].find((p) => p.isBot);
  g.removePlane(bot);
  g.botRespawnQueue[bot.team].push(g.time);
  run(g, CONFIG.BOT_RESPAWN_DELAY_MS / 1000 + 2);
  assert.equal(g.countBots(bot.team), CONFIG.BOTS_PER_TEAM - 1);
});

test('kubu penuh → antrian, masuk saat slot kosong', () => {
  const g = newGame();
  for (let i = 0; i < CONFIG.MAX_PLANES_PER_TEAM + 2; i++) join(g, `p${i}`, 'A');
  g.tick(STEP);
  assert.equal(g.realCount('A'), CONFIG.MAX_PLANES_PER_TEAM);
  assert.equal(g.queue.A.length, 2);
  g.handleAdmin({ action: 'kick', uniqueId: 'p0' });
  g.tick(STEP);
  assert.equal(g.queue.A.length, 1);
  assert.ok(g.planes.has(`p${CONFIG.MAX_PLANES_PER_TEAM}`));
});

test('ronde berakhir karena target kill → layar akhir → ronde baru reset skor & HP', () => {
  const g = newGame();
  let summary = null;
  g.onRoundEnd = (s) => (summary = s);
  join(g, 'k', 'A');
  g.tick(STEP);
  g.planes.get('k').hp = 2;
  g.scores.A = g.targetKills() - 1;
  join(g, 'v', 'B');
  g.tick(STEP);
  run(g, 2.1);
  const v = g.planes.get('v');
  freeze(g, v);
  v.hp = 1;
  CONFIG.AIM_SPREAD_DEG = 0;
  g.fire(g.planes.get('k'), v);
  run(g, 2);
  CONFIG.AIM_SPREAD_DEG = 4;
  assert.equal(g.round.phase, 'end');
  assert.equal(g.round.winner, 'A');
  assert.equal(g.round.mvp.userId, 'k');
  assert.ok(summary && summary.players.find((p) => p.userId === 'k').kills === 1);
  // tembakan mati saat fase akhir
  like(g, 'k', 5);
  g.tick(STEP);
  assert.equal(g.planes.get('k').ammo, 0);
  run(g, CONFIG.ROUND_END_SCREEN_MS / 1000 + 0.1);
  assert.equal(g.round.phase, 'play');
  assert.equal(g.round.number, 2);
  assert.deepEqual(g.scores, { A: 0, B: 0 });
  assert.equal(g.planes.get('k').hp, CONFIG.MAX_HP);
});

test('seri saat waktu habis → sudden death', () => {
  const g = newGame();
  g.round.timeLeft = 100;
  run(g, 0.2);
  assert.equal(g.round.phase, 'sudden');
  g.round.timeLeft = 100;
  run(g, 0.2);
  assert.equal(g.round.phase, 'end');
  assert.equal(g.round.winner, null);
});

test('snapshot → restore mengembalikan skor & pesawat', () => {
  const g = newGame();
  join(g, 'x', 'A');
  join(g, 'y', 'B');
  g.tick(STEP);
  g.scores = { A: 4, B: 7 };
  g.planes.get('x').hp = 2;
  const snap = JSON.parse(JSON.stringify(g.snapshot()));
  const g2 = newGame();
  g2.restore(snap);
  assert.deepEqual(g2.scores, { A: 4, B: 7 });
  assert.equal(g2.planes.get('x').hp, 2);
  assert.equal(g2.planes.get('y').team, 'B');
});

test('stress: 50 pesawat + spam like 10 menit simulasi tanpa error', () => {
  const g = newGame({ bots: true });
  for (let i = 0; i < 60; i++) join(g, `s${i}`, i % 2 ? 'A' : 'B');
  for (let sec = 0; sec < 600; sec++) {
    for (let i = 0; i < 60; i++) {
      if (Math.random() < 0.3) like(g, `s${i}`, 1 + ((Math.random() * 5) | 0));
      if (Math.random() < 0.05) join(g, `s${i}`, 'AUTO');
    }
    run(g, 1);
    assert.ok(g.planes.size <= CONFIG.MAX_PLANES_PER_TEAM * 2 + CONFIG.BOTS_PER_TEAM * 2);
  }
  assert.ok(g.round.number > 1, 'ronde sempat berganti');
});

test('target kill ronde: minimal 30, naik 4×pemain terbanyak, tidak turun saat pemain mati', () => {
  const g = newGame();
  assert.equal(g.targetKills(), CONFIG.ROUND_TARGET_MIN_KILLS);
  for (let i = 0; i < 20; i++) join(g, `t${i}`, i % 2 ? 'A' : 'B');
  g.tick(STEP);
  assert.equal(g.targetKills(), 20 * CONFIG.ROUND_KILLS_PER_PLAYER);
  g.handleAdmin({ action: 'clearAll' });
  g.tick(STEP);
  assert.equal(g.targetKills(), 20 * CONFIG.ROUND_KILLS_PER_PLAYER);
  g.startRound();
  g.tick(STEP);
  assert.equal(g.targetKills(), CONFIG.ROUND_TARGET_MIN_KILLS, 'reset di ronde baru');
});

test('HP bar: MAX_HP habis tepat setelah MAX_HP peluru', () => {
  assert.equal(CONFIG.MAX_HP % CONFIG.HP_BAR_SEGMENTS, 0, 'MAX_HP sebaiknya kelipatan jumlah segmen');
});
