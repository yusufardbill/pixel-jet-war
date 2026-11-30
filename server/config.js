import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function bool(v, def) {
  if (v === undefined || v === '') return def;
  return ['1', 'true', 'yes', 'on'].includes(String(v).trim().toLowerCase());
}

function clean(v) {
  // allow inline comments in .env values: "ucups   # tanpa @"
  return (v ?? '').split('#')[0].trim();
}

export const config = {
  port: Number(clean(process.env.PORT)) || 3000,
  tiktokUsername: clean(process.env.TIKTOK_USERNAME).replace(/^@/, ''),
  adminToken: clean(process.env.ADMIN_TOKEN) || 'dev-token',
  autoConnect: bool(clean(process.env.AUTO_CONNECT), true),
  debugRaw: bool(clean(process.env.DEBUG_RAW), false),
  // Opsional: API key Euler Stream (server signing). Tanpa key memakai tier gratis bersama per IP.
  eulerApiKey: clean(process.env.EULER_API_KEY),
  // Batas ukuran upload lagu (MB). File ditulis langsung ke disk, tidak ditampung di RAM.
  musicMaxMb: Number(clean(process.env.MUSIC_MAX_MB)) || 200,
  rootDir: path.resolve(__dirname, '..'),
  dataDir: path.resolve(__dirname, '..', 'data'),
  publicDir: path.resolve(__dirname, '..', 'public'),
};

if (config.adminToken === 'dev-token' || config.adminToken === 'ganti-dengan-random') {
  console.warn('[config] ADMIN_TOKEN belum diganti — jangan dipakai di publik!');
}
