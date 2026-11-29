// MVP 2 (P1): mode co-op, gelombang, boss, threat level, gift, AI bot, layar hasil.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = { search: '' };
globalThis.Image = class {
  set src(_v) {}
};
const { CONFIG } = await import('../public/js/config.js');
const { Game } = await import('../public/js/game.js');
const { ENEMY_TYPES } = await import('../public/js/coop.js');
const { giftTier } = await import('../public/js/gifts.js');
const { chooseBotTarget } = await import('../public/js/botai.js');
const { extractGift } = await import('../server/tiktok.js');

const STEP = 1 / 60;
const run = (g, s) => {
  for (let i = 0; i < Math.round(s * 60); i++) g.tick(STEP);
};
const join = (g, id, team = 'AUTO') => g.push({ type: 'join', userId: id, uniqueId: id, nickname: id, avatarUrl: null, team });
const gift = (g, id, diamonds, count = 1, giftName = 'Gift') => g.push({ type: 'gift', userId: id, uniqueId: id, diamonds, count, giftName });

function coopGame() {
  CONFIG.BOTS_ENABLED = true;
  CONFIG.COOP_ENABLED = true;
  const g = new Game();
  g.botsEnabled = true;
  return g;
}
const enemies = (g) => [...g.planes.values()].filter((p) => p.kind === 'enemy');
const godMode = (g) => {
  for (const p of g.planes.values()) if (p.kind === 'player') p.shieldUntil = Infinity;
};

test('penonton pertama di ronde demo → langsung mode co-op, semua ke kubu A', () => {
  const g = coopGame();
  run(g, 5);
  assert.equal(g.mode, 'pvp', 'tanpa penonton = demo PvP');
  join(g, 'solo', 'B');
  g.tick(STEP);
  assert.equal(g.mode, 'coop');
  assert.equal(g.planes.get('solo').team, 'A', 'komen B pun masuk ke kubu pilot');
  run(g, 2);
  assert.equal([...g.planes.values()].filter((p) => p.kind === 'wingman').length, CONFIG.COOP_WINGMEN);
  assert.equal([...g.planes.values()].filter((p) => p.kind === 'bot').length, 0, 'bot PvP dibersihkan');
});

test('pemilihan mode: 0 → PvP, 1–2 → co-op, 3 → tetap, ≥4 → PvP', () => {
  const g = coopGame();
  const setActive = (n) => {
    g.activity.clear();
    for (let i = 0; i < n; i++) g.activity.set(`h${i}`, g.time);
  };
  setActive(0);
  assert.equal(g.decideMode(), 'pvp');
  setActive(2);
  assert.equal(g.decideMode(), 'coop');
  g.mode = 'coop';
  setActive(3);
  assert.equal(g.decideMode(), 'coop', 'hysteresis');
  g.mode = 'pvp';
  assert.equal(g.decideMode(), 'pvp', 'hysteresis');
  setActive(4);
  assert.equal(g.decideMode(), 'pvp');
});

test('gelombang: anggaran 4+3w (×1,5 tiap ke-3), musuh muncul lalu gelombang berikutnya', () => {
  const g = coopGame();
  join(g, 'solo', 'A');
  g.tick(STEP);
  godMode(g);
  const cost = (list) => list.reduce((a, k) => a + ENEMY_TYPES[k].cost, 0);
  for (const w of [1, 2, 3, 4]) {
    const list = g.coop.buildWave(w);
    assert.ok(cost(list) <= g.coop.budget(w) && cost(list) >= g.coop.budget(w) - 1, `wave ${w}`);
  }
  assert.equal(g.coop.budget(3), Math.round((4 + 9) * 1.5));
  run(g, 5);
  assert.equal(g.coop.wave, 1);
  assert.ok(enemies(g).length > 0, 'musuh gelombang 1 muncul');
  for (const e of enemies(g)) g.applyDamage(e, 999, { team: 'A', ownerId: 'solo', ownerName: 'solo', ownerIsBot: false, ownerKind: 'player' });
  // musuh yang masih ber-shield spawn tidak bisa dibunuh → tunggu lalu bersihkan lagi
  run(g, 2.5);
  for (const e of enemies(g)) g.applyDamage(e, 999, { team: 'A', ownerId: 'solo', ownerName: 'solo', ownerIsBot: false, ownerKind: 'player' });
  run(g, 3);
  for (const e of enemies(g)) g.applyDamage(e, 999, { team: 'A', ownerId: 'solo', ownerName: 'solo', ownerIsBot: false, ownerKind: 'player' });
  run(g, CONFIG.COOP_WAVE_BREAK_MS / 1000 + 1);
  assert.ok(g.coop.wave >= 2, `gelombang berlanjut (wave=${g.coop.wave})`);
});

test('boss datang di akhir ronde, HP diskalakan jumlah penonton, jatuh → PILOT menang', () => {
  const g = coopGame();
  join(g, 'p1', 'A');
  join(g, 'p2', 'A');
  g.tick(STEP);
  godMode(g);
  g.round.timeLeft = CONFIG.COOP_BOSS_AT_S * 1000 + 100;
  run(g, 4);
  const boss = g.planes.get('boss');
  assert.ok(boss, 'boss muncul');
  assert.equal(boss.maxHp, Math.round(CONFIG.BOSS_BASE_HP * (1 + CONFIG.BOSS_HP_PER_PLAYER)));
  run(g, 2.5); // shield boss habis
  g.applyDamage(boss, boss.maxHp + 1, { team: 'A', ownerId: 'p1', ownerName: 'p1', ownerIsBot: false, ownerKind: 'player' });
  assert.equal(g.round.phase, 'end');
  assert.equal(g.round.winner, 'A');
});

test('waktu habis saat boss masih hidup → MESIN menang (tanpa sudden death)', () => {
  const g = coopGame();
  join(g, 'p1', 'A');
  g.tick(STEP);
  godMode(g);
  g.round.timeLeft = 200;
  run(g, 0.5);
  assert.equal(g.round.phase, 'end');
  assert.equal(g.round.winner, 'B');
});

test('wingman: damage ke boss ×0,5 dan tidak mengambil last hit musuh biasa', () => {
  const g = coopGame();
  join(g, 'p1', 'A');
  g.tick(STEP);
  run(g, 3);
  const wing = [...g.planes.values()].find((p) => p.kind === 'wingman');
  const e = g.coop.spawnEnemy('drone');
  e.shieldUntil = 0;
  e.hp = 1;
  const src = { team: 'A', ownerId: wing.id, ownerName: wing.uniqueId, ownerIsBot: true, ownerKind: 'wingman' };
  assert.equal(g.applyDamage(e, 1, src), false);
  assert.equal(e.hp, 0.5, 'disisakan untuk manusia');
  g.coop.spawnBoss();
  const boss = g.planes.get('boss');
  boss.shieldUntil = 0;
  const hp0 = boss.hp;
  g.applyDamage(boss, 2, src);
  assert.equal(hp0 - boss.hp, 2 * CONFIG.WINGMAN_BOSS_DAMAGE);
});

test('threat level naik kalau pemain nyaman, maks 1 level per 20 dtk', () => {
  const g = coopGame();
  join(g, 'p1', 'A');
  g.tick(STEP);
  godMode(g);
  const start = g.coop.threat;
  run(g, 15);
  assert.ok(g.coop.threat <= start + 1);
  run(g, 25);
  assert.ok(g.coop.threat <= start + 2, 'naik bertahap');
  assert.ok(g.coop.threat > start, 'tanpa kematian & HP penuh → naik');
  g.coop.threat = 3;
  g.coop.threatChangedAt = -1e9;
  for (let i = 0; i < 3; i++) g.coop.onHumanDeath(g.time);
  g.coop.nextThreatEval = 0;
  g.coop.updateThreat(g.time);
  assert.equal(g.coop.threat, 2, 'banyak yang mati → turun');
});

test('gift: tier dari nilai koin', () => {
  assert.equal(giftTier(1).effect, 'laser');
  assert.equal(giftTier(5).effect, 'twin');
  assert.equal(giftTier(30).effect, 'missiles');
  assert.equal(giftTier(100).effect, 'overdrive');
  assert.equal(giftTier(299).effect, 'wingman');
  assert.equal(giftTier(1000).effect, 'airstrike');
  assert.equal(giftTier(0).effect, 'laser');
});

test('gift dari penonton tanpa pesawat → auto-deploy + efek jalan; Rose = laser yang sama', () => {
  const g = coopGame();
  gift(g, 'rosey', 1, 1, 'Rose');
  g.tick(STEP);
  const p = g.planes.get('rosey');
  assert.ok(p, 'auto-deploy');
  assert.ok(g.announcer.queue.length || g.announcer.current, 'diumumkan');
  run(g, 0.2);
  assert.ok(p.power.meter >= CONFIG.OVERDRIVE_FULL || p.laserUntil > 0, 'laser siap/aktif');
  assert.ok(g.roundKills.get('rosey').coins >= 1);
});

test('gift: streak ×N masuk antrian (dibatasi), efek besar satu per satu', () => {
  const g = coopGame();
  join(g, 'g1', 'A');
  g.tick(STEP);
  const p = g.planes.get('g1');
  gift(g, 'g1', 5, 20, 'Finger Heart');
  g.tick(STEP);
  assert.ok(p.twinUntil > g.time, 'twin aktif');
  assert.ok(p.giftQueue.length <= CONFIG.GIFT_QUEUE_MAX - 1);
  const before = p.giftQueue.length;
  run(g, 2);
  assert.equal(p.giftQueue.length, before, 'efek berikutnya menunggu yang aktif selesai');
  run(g, 3.5);
  assert.equal(p.giftQueue.length, before - 1);
});

test('gift: serangan udara tidak instan-kill dari HP penuh; rudal maks 4 HP', () => {
  const g = coopGame();
  join(g, 'big', 'A');
  g.tick(STEP);
  godMode(g);
  const e = g.coop.spawnEnemy('elite');
  e.shieldUntil = 0;
  gift(g, 'big', 1000, 1, 'Galaxy');
  run(g, 0.2);
  assert.ok(g.planes.has(e.id), 'elite HP penuh selamat');
  assert.equal(e.hp, ENEMY_TYPES.elite.hp - Math.min(ENEMY_TYPES.elite.hp * 0.4, 6));
  const p = g.planes.get('big');
  g.launchMissiles(p, 4);
  assert.equal(g.missiles.length, 4);
  assert.ok(g.missiles.every((m) => m.damage === 1));
});

test('gift streak TikTok: hanya dihitung saat repeatEnd', () => {
  const mid = { giftDetails: { giftName: 'Rose', diamondCount: 1, giftType: 1 }, repeatCount: 3, repeatEnd: 0 };
  const end = { ...mid, repeatCount: 7, repeatEnd: 1 };
  assert.equal(extractGift(mid).final, false);
  assert.deepEqual({ ...extractGift(end), giftId: undefined }, { giftId: undefined, imageUrl: null, name: 'Rose', diamonds: 1, count: 7, final: true });
  const withImg = { giftDetails: { giftName: 'Rose', diamondCount: 1, giftImage: { urlList: ['https://p16-webcast.tiktokcdn.com/rose.png'] } } };
  assert.equal(extractGift(withImg).imageUrl, 'https://p16-webcast.tiktokcdn.com/rose.png', 'ikon gift resmi diambil');
  const nonStreak = { giftDetails: { giftName: 'Galaxy', diamondCount: 1000, giftType: 2 }, repeatCount: 1, repeatEnd: 0 };
  assert.equal(extractGift(nonStreak).final, true);
});

test('AI bot: maks 2 bot mengeroyok 1 manusia', () => {
  CONFIG.COOP_ENABLED = false;
  CONFIG.BOTS_ENABLED = false;
  const g = new Game();
  g.botsEnabled = false;
  join(g, 'human', 'A');
  g.tick(STEP);
  run(g, 2.5);
  const bots = [];
  for (let i = 0; i < 4; i++) {
    const b = g.spawn({ userId: `b${i}`, uniqueId: `HUNTER-${i}`, team: 'B' }, { isBot: true, kind: 'bot' });
    b.ai = { preferHumans: true };
    bots.push(b);
  }
  // satu target lain supaya bot ke-3/4 punya pilihan
  const decoy = g.spawn({ userId: 'decoy', uniqueId: 'DECOY', team: 'A' }, { isBot: true, kind: 'bot' });
  decoy.shieldUntil = 0;
  for (const b of bots) chooseBotTarget(g, b, g.time);
  const onHuman = bots.filter((b) => b.target?.id === 'human').length;
  assert.ok(onHuman <= 2, `${onHuman} bot menarget manusia`);
  assert.ok(onHuman >= 1, 'manusia tetap jadi prioritas');
});

test('layar hasil: MVP, top tapper, top gifter, rekor baru, pratinjau mode', () => {
  const g = coopGame();
  join(g, 'a', 'A');
  join(g, 'b', 'A');
  g.tick(STEP);
  const ra = g.roundKills.get('a');
  const rb = g.roundKills.get('b');
  ra.kills = 4;
  rb.likes = 120;
  rb.coins = 30;
  g.sessionBest.set('a', 2);
  g.endRound('A');
  assert.equal(g.round.mvp.userId, 'a');
  assert.equal(g.round.tapper.userId, 'b');
  assert.equal(g.round.gifter.userId, 'b');
  assert.equal(g.round.records[0].userId, 'a');
  assert.equal(g.nextMode, 'coop');
});

test('ronde co-op baru: boss & musuh ronde lama dibersihkan', () => {
  const g = coopGame();
  join(g, 'p1', 'A');
  g.tick(STEP);
  g.coop.spawnBoss();
  g.coop.spawnEnemy('drone');
  g.activity.set('p1', g.time);
  g.endRound('B');
  run(g, CONFIG.ROUND_END_SCREEN_MS / 1000 + 0.5);
  assert.equal(g.mode, 'coop');
  assert.equal(g.planes.has('boss'), false);
  assert.equal([...g.planes.values()].filter((p) => p.kind === 'enemy').length, 0);
  assert.equal(g.coop.wave, 0);
});
