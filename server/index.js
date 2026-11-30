// Bootstrap: Express (static + admin, simulator jadi tab di admin) + Socket.IO hub + TikTok bridge.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import { Server } from 'socket.io';
import { config } from './config.js';
import { parseComment } from './commands.js';
import { TikTokBridge } from './tiktok.js';
import * as store from './store.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 1e6 });
const tiktok = new TikTokBridge();

// ---------------------------------------------------------------------------
// User cache (LRU 500) — event like & chat bisa membawa data user berbeda.
// ---------------------------------------------------------------------------
const USER_CACHE_MAX = 500;
const userCache = new Map(); // userId → { uniqueId, nickname, avatarUrl }

function rememberUser(u) {
  if (!u.userId) return u;
  const prev = userCache.get(u.userId) || {};
  const merged = {
    userId: u.userId,
    uniqueId: u.uniqueId || prev.uniqueId || '',
    nickname: u.nickname || prev.nickname || '',
    avatarUrl: u.avatarUrl || prev.avatarUrl || null,
  };
  userCache.delete(u.userId);
  userCache.set(u.userId, merged);
  if (userCache.size > USER_CACHE_MAX) userCache.delete(userCache.keys().next().value);
  return merged;
}

// ---------------------------------------------------------------------------
// Jalur event tunggal (TikTok & simulator lewat sini) → "game:event"
// ---------------------------------------------------------------------------
function emitGame(ev) {
  io.to('game').emit('game:event', ev);
}

function handleChat(rawUser, comment, source) {
  const user = rememberUser(rawUser);
  if (!user.userId || !user.uniqueId) return;
  const cmd = parseComment(comment);
  if (!cmd) return;
  if (store.isBlocked(user.uniqueId)) {
    if (source === 'sim') console.log(`[block] @${user.uniqueId} diblok`);
    return;
  }
  console.log(`[join] @${user.uniqueId} → ${cmd.team}${source === 'sim' ? ' (sim)' : ''}`);
  emitGame({
    type: 'join',
    userId: user.userId,
    uniqueId: user.uniqueId,
    nickname: user.nickname,
    avatarUrl: user.avatarUrl,
    team: cmd.team,
    ts: Date.now(),
  });
}

function handleLike(rawUser, count) {
  const user = rememberUser(rawUser);
  if (!user.userId) return;
  emitGame({
    type: 'like',
    userId: user.userId,
    uniqueId: user.uniqueId,
    avatarUrl: user.avatarUrl,
    count: Math.max(1, Math.min(1000, Number(count) || 1)),
    ts: Date.now(),
  });
}

function handleGift(rawUser, gift, source) {
  const user = rememberUser(rawUser);
  if (!user.userId || !user.uniqueId || store.isBlocked(user.uniqueId)) return;
  console.log(`[gift] @${user.uniqueId} ${gift.name} ×${gift.count} (${gift.diamonds} koin)${source === 'sim' ? ' (sim)' : ''}`);
  if (gift.imageUrl && store.rememberGiftIcon(gift.name, gift.imageUrl)) io.to('game').emit('gift:icons', store.getGiftIcons());
  emitGame({
    type: 'gift',
    userId: user.userId,
    uniqueId: user.uniqueId,
    nickname: user.nickname,
    avatarUrl: user.avatarUrl,
    giftName: gift.name,
    diamonds: gift.diamonds,
    count: Math.min(gift.count, 99),
    ts: Date.now(),
  });
}

function handleEnter(rawUser) {
  const user = rememberUser(rawUser);
  if (!user.userId || !user.uniqueId || store.isBlocked(user.uniqueId)) return;
  emitGame({ type: 'enter', userId: user.userId, uniqueId: user.uniqueId, nickname: user.nickname, ts: Date.now() });
}

let voicesList = []; // suara TTS yang tersedia di browser halaman game (dilaporkan game)

tiktok.on('chat', ({ user, comment }) => handleChat(user, comment, 'tiktok'));
tiktok.on('member', ({ user }) => handleEnter(user));
tiktok.on('gift', ({ user, gift }) => handleGift(user, gift, 'tiktok'));
tiktok.on('like', ({ user, count }) => handleLike(user, count));
tiktok.on('status', (s) => {
  io.to('admin').emit('server:status', s);
  io.to('game').emit('server:link', { live: s.tiktok === 'connected' });
});

// ---------------------------------------------------------------------------
// HTTP
// ---------------------------------------------------------------------------
function tokenOk(t) {
  const a = Buffer.from(String(t || ''));
  const b = Buffer.from(config.adminToken);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function requireToken(req, res, next) {
  if (tokenOk(req.query.token)) return next();
  res.status(403).type('text').send('403 — token salah / tidak ada. Pakai ?token=ADMIN_TOKEN');
}

app.disable('x-powered-by');
app.get('/admin', requireToken, (_req, res) => res.sendFile(path.join(config.publicDir, 'admin.html')));
// Simulator sekarang tab di halaman admin; /sim lama tetap jalan (bookmark lama).
app.get('/sim', requireToken, (req, res) => res.redirect(`/admin?token=${encodeURIComponent(req.query.token)}#sim`));
app.get('/admin.html', (_req, res) => res.status(404).end());
app.get('/healthz', (_req, res) => res.json({ ok: true, tiktok: tiktok.status.tiktok }));
app.get('/api/leaderboard', (_req, res) => res.json(store.topLeaderboard(20)));

// Avatar proxy (fallback kalau CDN TikTok menolak hotlink) + identicon untuk user simulator.
const AVATAR_BUF_MAX = 200;
const avatarBuf = new Map(); // userId → { type, body }

function simIdenticon(seed) {
  const h = crypto.createHash('md5').update(seed).digest();
  const hue = h[0] * 1.4;
  const fg = `hsl(${hue},70%,60%)`;
  const bg = `hsl(${(hue + 180) % 360},35%,22%)`;
  let rects = '';
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if (h[1 + y * 3 + x] & 1) {
        rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
        if (x < 2) rects += `<rect x="${4 - x}" y="${y}" width="1" height="1"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 7 7" shape-rendering="crispEdges"><rect x="-1" y="-1" width="7" height="7" fill="${bg}"/><g fill="${fg}">${rects}</g></svg>`;
}

app.get('/avatar/:userId', async (req, res) => {
  const { userId } = req.params;
  res.set('Cache-Control', 'public, max-age=3600');
  if (userId.startsWith('sim-')) {
    return res.type('image/svg+xml').send(simIdenticon(userId));
  }
  const hit = avatarBuf.get(userId);
  if (hit) return res.type(hit.type).send(hit.body);
  const url = userCache.get(userId)?.avatarUrl;
  if (!url || !/^https:\/\/[^/]*(tiktokcdn|tiktokcdn-us|ibyteimg|muscdn|byteoversea)[^/]*\//.test(url)) {
    return res.status(404).end();
  }
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) return res.status(502).end();
    const type = r.headers.get('content-type') || 'image/jpeg';
    if (!type.startsWith('image/')) return res.status(502).end();
    const body = Buffer.from(await r.arrayBuffer());
    if (body.length > 512 * 1024) return res.status(502).end();
    avatarBuf.set(userId, { type, body });
    if (avatarBuf.size > AVATAR_BUF_MAX) avatarBuf.delete(avatarBuf.keys().next().value);
    res.type(type).send(body);
  } catch {
    res.status(504).end();
  }
});

// ---------------------------------------------------------------------------
// Lagu latar: file di data/music (ikut volume Docker), upload/hapus via admin.
// ---------------------------------------------------------------------------
app.use('/music', express.static(store.MUSIC_DIR, { fallthrough: false, maxAge: '1h' }));

// Upload di-stream ke file sementara lalu di-rename, jadi file besar (mix DJ 1 jam ±100 MB) tidak makan RAM.
app.post('/api/music', requireToken, (req, res) => {
  const name = store.safeTrackName(req.query.name);
  if (!name) return res.status(400).json({ error: `Format tidak didukung. Pakai: ${store.MUSIC_EXT.join(', ')}` });
  const max = config.musicMaxMb * 1024 * 1024;
  const declared = Number(req.headers['content-length']);
  if (declared > max) {
    res.set('Connection', 'close');
    return res.status(413).json({ error: `File terlalu besar (${(declared / 1048576).toFixed(0)} MB, maks ${config.musicMaxMb} MB)` });
  }
  fs.mkdirSync(store.MUSIC_DIR, { recursive: true });
  const tmp = path.join(store.MUSIC_DIR, `.upload-${crypto.randomBytes(6).toString('hex')}`);
  const out = fs.createWriteStream(tmp);
  let size = 0;
  let failed = false;
  const fail = (code, error) => {
    if (failed) return;
    failed = true;
    req.unpipe(out);
    out.destroy();
    fs.rm(tmp, { force: true }, () => {});
    if (!res.headersSent) res.set('Connection', 'close').status(code).json({ error });
  };
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > max) fail(413, `File terlalu besar (maks ${config.musicMaxMb} MB)`);
  });
  req.on('aborted', () => fail(400, 'Upload terputus'));
  out.on('error', (e) => fail(500, `Gagal menyimpan: ${e.message}`));
  out.on('finish', () => {
    if (failed) return;
    if (!size) return fail(400, 'File kosong');
    try {
      fs.renameSync(tmp, path.join(store.MUSIC_DIR, name));
    } catch (e) {
      return fail(500, `Gagal menyimpan: ${e.message}`);
    }
    console.log(`[music] upload ${name} (${(size / 1048576).toFixed(1)} MB)`);
    broadcastAudio();
    res.json({ ok: true, name });
  });
  req.pipe(out);
});

function broadcastAudio(state = store.getAudioState()) {
  io.to('game').emit('audio:state', state);
  io.to('admin').emit('audio:state', state);
}

app.use(express.static(config.publicDir, { index: 'index.html', extensions: ['html'] }));

// ---------------------------------------------------------------------------
// Socket.IO
// ---------------------------------------------------------------------------
io.use((socket, next) => {
  const { role, token } = socket.handshake.auth || {};
  socket.data.role = ['game', 'admin', 'sim'].includes(role) ? role : 'game';
  socket.data.trusted = tokenOk(token);
  if ((socket.data.role === 'admin' || socket.data.role === 'sim') && !socket.data.trusted) {
    return next(new Error('unauthorized'));
  }
  next();
});

io.on('connection', (socket) => {
  const { role, trusted } = socket.data;

  if (role === 'game') {
    socket.join('game');
    socket.emit('audio:state', store.getAudioState());
    socket.emit('server:link', { live: tiktok.status.tiktok === 'connected' });
    socket.emit('gift:icons', store.getGiftIcons());
    // Game page boleh minta snapshot terakhir. Menulis snapshot/leaderboard hanya
    // untuk game page yang dibuka dengan ?token= (halaman publik hanya menerima).
    socket.on('voice:voices', (list) => {
      if (!Array.isArray(list)) return;
      voicesList = list.slice(0, 60).map((v) => ({ name: String(v?.name || '').slice(0, 100), lang: String(v?.lang || '').slice(0, 20), local: !!v?.local }));
      io.to('admin').emit('voice:voices', voicesList);
    });
    socket.on('game:hello', (ack) => {
      if (typeof ack === 'function') ack({ snapshot: trusted ? store.getSnapshot() : null, canPersist: trusted });
    });
    if (trusted) {
      socket.on('game:snapshot', (snap) => {
        if (snap && typeof snap === 'object') store.saveSnapshot(snap);
      });
      socket.on('game:roundEnd', (round) => store.recordRound(round));
      // Lagu selesai → server pilih berikutnya. Laporan ganda (OBS + tab preview) diabaikan
      // karena hanya diproses kalau track yang dilaporkan == track aktif.
      socket.on('audio:ended', (track) => {
        const st = store.getAudioState();
        if (!st.playing || track !== st.track || st.tracks.length < 2) return;
        let next;
        if (st.shuffle) do next = st.tracks[(Math.random() * st.tracks.length) | 0]; while (next === st.track);
        else next = st.tracks[(st.tracks.indexOf(st.track) + 1) % st.tracks.length];
        broadcastAudio(store.patchAudioState({ track: next }));
      });
    }
    return;
  }

  // ---- admin & sim (sudah terautentikasi) ----
  socket.join('admin');
  socket.emit('server:status', tiktok.status);
  socket.emit('server:blocklist', store.getBlocklist());
  socket.emit('audio:state', store.getAudioState());
  socket.emit('voice:voices', voicesList);

  socket.on('admin:voiceTest', (text) => {
    io.to('game').emit('voice:test', String(text || 'Eh ada Ucup! Ayo main!').slice(0, 200));
  });

  socket.on('sim:enter', ({ uniqueId, nickname } = {}) => {
    const id = String(uniqueId || '').replace(/^@/, '').slice(0, 24);
    if (!id) return;
    handleEnter({ userId: `sim-${id}`, uniqueId: id, nickname: String(nickname || id).slice(0, 40), avatarUrl: `/avatar/sim-${id}` });
  });

  socket.on('admin:audio', (patch) => {
    if (!patch || typeof patch !== 'object') return;
    broadcastAudio(store.patchAudioState(patch));
  });

  // efek tes dari admin (tanpa mengubah game)
  socket.on('admin:sfxTest', (name) => {
    const allowed = ['shoot', 'hit', 'explode', 'join', 'tick', 'roundStart', 'roundEnd', 'suddenDeath', 'laser', 'announce', 'gift', 'missile', 'airstrike', 'bossWarn', 'charge', 'dive'];
    if (allowed.includes(name)) io.to('game').emit('audio:test', name);
  });

  socket.on('admin:musicDelete', (name) => {
    const safe = store.listTracks().find((t) => t === name);
    if (!safe) return;
    try {
      fs.rmSync(path.join(store.MUSIC_DIR, safe), { force: true });
    } catch {}
    const st = store.getAudioState();
    broadcastAudio(st.track === null && st.playing ? store.patchAudioState({ playing: false }) : st);
  });

  socket.on('sim:chat', ({ uniqueId, comment } = {}) => {
    const id = String(uniqueId || '').replace(/^@/, '').slice(0, 24);
    if (!id) return;
    handleChat(
      { userId: `sim-${id}`, uniqueId: id, nickname: id, avatarUrl: `/avatar/sim-${id}` },
      String(comment || ''),
      'sim',
    );
  });

  socket.on('sim:like', ({ uniqueId, count } = {}) => {
    const id = String(uniqueId || '').replace(/^@/, '').slice(0, 24);
    if (!id) return;
    handleLike({ userId: `sim-${id}`, uniqueId: id, nickname: id, avatarUrl: `/avatar/sim-${id}` }, count);
  });

  socket.on('sim:gift', ({ uniqueId, name, diamonds, count } = {}) => {
    const id = String(uniqueId || '').replace(/^@/, '').slice(0, 24);
    if (!id) return;
    handleGift(
      { userId: `sim-${id}`, uniqueId: id, nickname: id, avatarUrl: `/avatar/sim-${id}` },
      { name: String(name || 'Gift').slice(0, 30), diamonds: Number(diamonds) || 1, count: Number(count) || 1, final: true },
      'sim',
    );
  });

  socket.on('admin:tiktok', async ({ action, username } = {}) => {
    if (action === 'connect') {
      if (username) tiktok.setUsername(username);
      tiktok.connect();
    } else if (action === 'disconnect') {
      await tiktok.disconnect();
    }
  });

  socket.on('admin:game', ({ action, uniqueId } = {}) => {
    const allowed = ['resetRound', 'kick', 'toggleBots', 'clearAll'];
    if (!allowed.includes(action)) return;
    const ev = { type: 'admin', action, ts: Date.now() };
    if (action === 'kick') {
      const id = String(uniqueId || '').replace(/^@/, '').trim();
      if (!id) return;
      ev.uniqueId = id;
    }
    if (action === 'clearAll' || action === 'resetRound') store.clearSnapshot();
    emitGame(ev);
  });

  socket.on('admin:block', ({ uniqueId, block } = {}) => {
    const id = String(uniqueId || '').replace(/^@/, '').trim();
    if (!id) return;
    if (block === false) store.removeFromBlocklist(id);
    else {
      store.addToBlocklist(id);
      emitGame({ type: 'admin', action: 'kick', uniqueId: id, ts: Date.now() });
    }
    io.to('admin').emit('server:blocklist', store.getBlocklist());
  });

  socket.on('admin:leaderboard', (ack) => {
    if (typeof ack === 'function') ack(store.topLeaderboard(20));
  });
});

server.listen(config.port, () => {
  const base = `http://localhost:${config.port}`;
  console.log(`\n✈  Pixel Jet War jalan di ${base}`);
  console.log(`   Game (OBS) : ${base}/?token=${config.adminToken}   (pakai token supaya snapshot/leaderboard tersimpan)`);
  console.log(`   Admin      : ${base}/admin?token=${config.adminToken}`);
  console.log(`   Simulator  : ${base}/admin?token=${config.adminToken}#sim\n`);
  if (config.autoConnect && config.tiktokUsername) tiktok.connect();
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, async () => {
    await tiktok.disconnect().catch(() => {});
    process.exit(0);
  });
}
