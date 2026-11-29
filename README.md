# ✈ Pixel Jet War

Game perang jet pixel yang dikendalikan penonton TikTok LIVE. Spesifikasi lengkap ada di [`trd.md`](trd.md).

Penonton **komen `A` / `B` / `join`** untuk deploy pesawat, lalu **tap like** supaya pesawatnya menembak. Tiap pesawat punya 5 HP, dan setiap kill menambah skor kubu. Ronde default 5 menit atau target 50 kill.

## Jalankan lokal

```bash
npm install
cp .env.example .env      # isi TIKTOK_USERNAME & ADMIN_TOKEN
npm start
```

Server mencetak tiga URL:

| Halaman | URL | Keterangan |
|---|---|---|
| Game (OBS) | `http://localhost:3000/?token=ADMIN_TOKEN` | Browser Source 1080×1920. Token opsional; dengan token, snapshot & leaderboard tersimpan |
| Admin | `/admin?token=ADMIN_TOKEN` | Status TikTok, connect/disconnect, reset ronde, toggle bot, kick/blokir, leaderboard |
| Simulator | `/sim?token=ADMIN_TOKEN` | Join/like palsu + stress test N user. Jalurnya sama dengan event TikTok |

Tunable gameplay ada di `public/js/config.js`. Semua key bisa di-override lewat query string untuk tes cepat, misalnya:
`/?ROUND_DURATION_S=60&SHOW_FPS=1&TEAM_A_NAME=TIM%20KOPI`.

## Tes

```bash
npm test                                   # unit test parser komen + aturan game (headless)
node test/e2e.manual.mjs 3000 ADMIN_TOKEN  # jalur event sim → server → game (server harus jalan)
```

## Docker / Dokploy

```bash
docker build -t jet-war .
docker run -p 3000:3000 --env-file .env -v $(pwd)/data:/app/data jet-war
```

Mount `/app/data` supaya `leaderboard.json`, `snapshot.json`, dan `blocklist.json` tidak hilang. Baca catatan risiko IP VPS di TRD §11.2.

## Struktur

```
server/   index.js (express + socket.io), tiktok.js, commands.js, config.js, store.js
public/   index.html (game), admin.html, sim.html, panel.css
public/js main.js, game.js, entities.js, orbit.js, render.js, avatars.js, sprites.js, config.js
test/     commands.test.js, game.test.js, e2e.manual.mjs
data/     blocklist.json (+ leaderboard/snapshot saat runtime)
```

## Perbedaan dari TRD

- `AIM_SPREAD_DEG` diturunkan dari 6 ke **4**, ditambah `AIM_LEAD` 0.5 (sebagian prediksi gerak target, peluru tetap lurus). Dengan nilai TRD, simulasi memberi hit rate hanya ~47% saat live sepi. Dengan tuning ini (di arena yang sudah diperbesar) hit rate ~63% (sepi) sampai ~77% (ramai).
- **Arena diperbesar**: full width (margin 24px, TRD: kanan 160) dan sampai y=1640 (TRD: 1340). Zona B 430–1015, zona A 1055–1640. Konsekuensinya, sebagian pesawat di bawah/kanan-bawah bisa tertimpa kolom komen & tombol TikTok. Info penting (skor, timer, leaderboard) tetap di atas arena. Kalibrasi via `SAFE_*`/`ZONE_*` di `config.js` setelah tes live.
- **Leaderboard top 3** jadi strip horizontal di luar arena, di bawah banner instruksi.
- Font: Press Start 2P (HUD) + VT323 (nama, ±26px) dari Google Fonts, karena font pixel 20px yang lebar membuat nama saling tumpuk.
- `BOT_KILLS_COUNT` mengatur apakah kill **oleh** bot masuk skor. Kill **terhadap** bot selalu dihitung.
- Halaman game publik hanya menerima event. Menulis snapshot/leaderboard hanya bisa dari halaman game yang dibuka dengan `?token=`.
- Field avatar TikTok (`user.profilePicture.url[0]`) diverifikasi dari tipe `tiktok-live-proto` v2. Tetap validasi dengan `DEBUG_RAW=1` di live pertama (log ke `data/raw-events.log`).
