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

// ---------- audio (lagu latar + volume) ----------
export const MUSIC_DIR = path.join(config.dataDir, 'music');
fs.mkdirSync(MUSIC_DIR, { recursive: true });
const AUDIO_FILE = path.join(config.dataDir, 'audio.json');
export const MUSIC_EXT = ['.mp3', '.ogg', '.oga', '.wav', '.m4a', '.aac', '.webm', '.opus', '.flac'];

let audioState = {
  sfxVolume: 0.8,
  musicVolume: 0.7,
  track: null,
  playing: false,
  shuffle: true,
  // komentator suara (TTS)
  voiceEnabled: true,
  voiceGreet: true,
  voiceVolume: 0.9,
  voiceRate: 1.08,
  voicePitch: 1.05,
  voiceName: '',
  // host karakter (PixelByte)
  hostEnabled: true,
  hostPos: 'br', // br | bl | tr | tl
  hostScale: 3,
  hostSubtitle: true,
  ...readJson(AUDIO_FILE, {}),
};

export function listTracks() {
  try {
    return fs
      .readdirSync(MUSIC_DIR)
      .filter((f) => MUSIC_EXT.includes(path.extname(f).toLowerCase()))
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

export function getAudioState() {
  const tracks = listTracks();
  const s = { ...audioState, tracks };
  if (s.track && !tracks.includes(s.track)) s.track = null;
  return s;
}

const num01 = (v, d) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(1, Number(v))) : d);

export function patchAudioState(patch = {}) {
  const tracks = listTracks();
  const next = { ...audioState };
  if ('sfxVolume' in patch) next.sfxVolume = num01(patch.sfxVolume, next.sfxVolume);
  if ('musicVolume' in patch) next.musicVolume = num01(patch.musicVolume, next.musicVolume);
  if ('playing' in patch) next.playing = !!patch.playing;
  if ('shuffle' in patch) next.shuffle = !!patch.shuffle;
  if ('track' in patch) next.track = tracks.includes(patch.track) ? patch.track : null;
  if ('voiceEnabled' in patch) next.voiceEnabled = !!patch.voiceEnabled;
  if ('voiceGreet' in patch) next.voiceGreet = !!patch.voiceGreet;
  if ('voiceVolume' in patch) next.voiceVolume = num01(patch.voiceVolume, next.voiceVolume);
  const range = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);
  if ('voiceRate' in patch) next.voiceRate = range(patch.voiceRate, 0.7, 1.5, next.voiceRate);
  if ('voicePitch' in patch) next.voicePitch = range(patch.voicePitch, 0.5, 1.6, next.voicePitch);
  if ('voiceName' in patch) next.voiceName = String(patch.voiceName || '').slice(0, 100);
  if ('hostEnabled' in patch) next.hostEnabled = !!patch.hostEnabled;
  if ('hostPos' in patch && ['br', 'bl', 'tr', 'tl'].includes(patch.hostPos)) next.hostPos = patch.hostPos;
  if ('hostScale' in patch) next.hostScale = Math.round(range(patch.hostScale, 2, 5, next.hostScale));
  if ('hostSubtitle' in patch) next.hostSubtitle = !!patch.hostSubtitle;
  if (next.playing && !next.track && tracks.length) next.track = tracks[0];
  audioState = next;
  try {
    writeJsonAtomic(AUDIO_FILE, audioState);
  } catch (e) {
    console.error('[store] gagal tulis audio.json', e.message);
  }
  return getAudioState();
}

/** Nama file aman: huruf/angka/spasi/-_. saja, ekstensi audio yang diizinkan. */
export function safeTrackName(name) {
  const base = path.basename(String(name || '')).normalize('NFKC');
  const ext = path.extname(base).toLowerCase();
  if (!MUSIC_EXT.includes(ext)) return null;
  const stem = base
    .slice(0, -ext.length)
    .replace(/[^\p{L}\p{N} _.-]/gu, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 80);
  return stem ? stem + ext : null;
}

// ---------- ikon gift resmi (dikumpulkan dari event gift live) ----------
const GIFT_ICONS_FILE = path.join(config.dataDir, 'gift-icons.json');
const giftIcons = readJson(GIFT_ICONS_FILE, {});

/** Simpan URL gambar gift per nama (huruf kecil). Kembalikan true kalau ada yang baru. */
export function rememberGiftIcon(name, url) {
  const key = String(name || '').trim().toLowerCase();
  if (!key || !url || !/^https:\/\//.test(url) || giftIcons[key] === url) return false;
  giftIcons[key] = url;
  try {
    writeJsonAtomic(GIFT_ICONS_FILE, giftIcons);
  } catch {}
  return true;
}

export function getGiftIcons() {
  return { ...giftIcons };
}
