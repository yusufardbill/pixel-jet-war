// Persistensi ringan berbasis file JSON: leaderboard, snapshot, blocklist.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

fs.mkdirSync(config.dataDir, { recursive: true });

const FILES = {
  leaderboard: path.join(config.dataDir, 'leaderboard.json'),
  snapshot: path.join(config.dataDir, 'snapshot.json'),
  blocklist: path.join(config.dataDir, 'blocklist.json'),
};

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(file, data) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

// ---------- blocklist ----------
let blocklist = new Set(
  readJson(FILES.blocklist, []).map((s) => String(s).toLowerCase().replace(/^@/, '')),
);

export function isBlocked(uniqueId) {
  return blocklist.has(String(uniqueId || '').toLowerCase());
}

export function addToBlocklist(uniqueId) {
  const id = String(uniqueId || '').toLowerCase().replace(/^@/, '').trim();
  if (!id) return false;
  blocklist.add(id);
  writeJsonAtomic(FILES.blocklist, [...blocklist]);
  return true;
}

export function removeFromBlocklist(uniqueId) {
  const id = String(uniqueId || '').toLowerCase().replace(/^@/, '').trim();
  const ok = blocklist.delete(id);
  if (ok) writeJsonAtomic(FILES.blocklist, [...blocklist]);
  return ok;
}

export function getBlocklist() {
  return [...blocklist];
}

// ---------- leaderboard (all-time) ----------
// { [userId]: { uniqueId, kills, rounds, mvps, updatedAt } }
const leaderboard = readJson(FILES.leaderboard, {});

let lbTimer = null;
function flushLeaderboardSoon() {
  if (lbTimer) return;
  lbTimer = setTimeout(() => {
    lbTimer = null;
    writeJsonAtomic(FILES.leaderboard, leaderboard);
  }, 1000);
}

/**
 * @param {{ players: {userId:string, uniqueId:string, kills:number}[], mvpUserId?: string }} round
 */
export function recordRound(round) {
  if (!round || !Array.isArray(round.players)) return;
  const now = Date.now();
  for (const p of round.players.slice(0, 500)) {
    if (!p || typeof p.userId !== 'string' || p.userId.startsWith('bot-')) continue;
    const kills = Math.max(0, Math.min(10000, Number(p.kills) || 0));
    const e = (leaderboard[p.userId] ??= { uniqueId: '', kills: 0, rounds: 0, mvps: 0 });
    e.uniqueId = String(p.uniqueId || e.uniqueId).slice(0, 64);
    e.kills += kills;
    e.rounds += 1;
    if (round.mvpUserId === p.userId) e.mvps += 1;
    e.updatedAt = now;
  }
  flushLeaderboardSoon();
}

export function topLeaderboard(n = 10) {
  return Object.entries(leaderboard)
    .map(([userId, e]) => ({ userId, ...e }))
    .sort((a, b) => b.kills - a.kills)
    .slice(0, n);
}

// ---------- snapshot ----------
let snapshot = readJson(FILES.snapshot, null);
let snapTimer = null;

export function saveSnapshot(data) {
  snapshot = { ...data, savedAt: Date.now() };
  if (snapTimer) return;
  snapTimer = setTimeout(() => {
    snapTimer = null;
    try {
      writeJsonAtomic(FILES.snapshot, snapshot);
    } catch (e) {
      console.error('[store] gagal tulis snapshot', e.message);
    }
  }, 500);
}

/** Snapshot dianggap basi setelah maxAgeMs. */
export function getSnapshot(maxAgeMs = 10 * 60 * 1000) {
  if (!snapshot || !snapshot.savedAt) return null;
  if (Date.now() - snapshot.savedAt > maxAgeMs) return null;
  return snapshot;
}

export function clearSnapshot() {
  snapshot = null;
  try {
    fs.rmSync(FILES.snapshot, { force: true });
  } catch {}
}
