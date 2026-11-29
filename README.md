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

## Audio

- **Efek suara** (tembak, kena, ledakan, join, countdown 10 detik terakhir, ronde mulai/selesai, sudden death) disintesis langsung di browser, jadi tidak perlu file aset.
- **Lagu latar**: buka Admin, masuk ke kartu **Audio**, upload file (`mp3/ogg/wav/m4a/aac/opus/flac/webm`, maks 40 MB), lalu klik ▶. Lagu disimpan di `data/music/` (ikut volume Docker). Kalau lagunya lebih dari satu, playlist berputar otomatis (urut atau acak).
- **Lagu selalu lebih pelan dari efek.** Jalur lagu: limiter (menormalkan lagu keras/pelan) → gain yang dibatasi relatif ke volume efek → ducking otomatis saat ledakan/ronde mulai/selesai. Hasil ukur di Chrome dengan lagu full-scale: lagu −24 dB RMS, tembak −18.5, ledakan & ronde ±−10.
- **OBS**: centang *Control audio via OBS* di Browser Source. Di browser biasa, klik halaman game sekali untuk mengaktifkan suara (ada indikator 🔇).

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
public/js main.js, game.js, entities.js, orbit.js, render.js, avatars.js, sprites.js, audio.js, config.js
test/     commands.test.js, game.test.js, e2e.manual.mjs
data/     blocklist.json (+ leaderboard, snapshot, audio.json, music/ saat runtime)
```

## Perbedaan dari TRD

- **HP 15** (TRD: 5) dan **tembak tiap 400 ms** (TRD: 200). Hasil simulasi pola like realistis: dengan angka TRD, umur pesawat hanya ~5 detik (3 detik di luar spawn shield). Dengan angka baru, rata-rata ~21 detik. Bar HP tetap 5 segmen (1 segmen = 3 HP, bisa terisi sebagian).
- **Target kill ronde dinamis**: `maks(30, 4 × pemain terbanyak di ronde itu)` (TRD: tetap 50). Dengan target 50, live ramai selesai dalam ±1 menit. Dengan target dinamis, simulasi memberi ronde ±3,5–4,5 menit di semua ukuran live, dengan timer 5 menit sebagai batas. Target hanya naik selama ronde berjalan. Atur lewat `ROUND_TARGET_MIN_KILLS` dan `ROUND_KILLS_PER_PLAYER`.
- `AIM_SPREAD_DEG` diturunkan dari 6 ke **4**, ditambah `AIM_LEAD` 0.5 (sebagian prediksi gerak target, peluru tetap lurus). Dengan nilai TRD, simulasi memberi hit rate hanya ~47% saat live sepi. Dengan tuning ini (di arena yang sudah diperbesar) hit rate ~63% (sepi) sampai ~77% (ramai).
- **Arena diperbesar**: full width (margin 24px, TRD: kanan 160) dan sampai y=1640 (TRD: 1340). Zona B 430–1015, zona A 1055–1640. Konsekuensinya, sebagian pesawat di bawah/kanan-bawah bisa tertimpa kolom komen & tombol TikTok. Info penting (skor, timer, leaderboard) tetap di atas arena. Kalibrasi via `SAFE_*`/`ZONE_*` di `config.js` setelah tes live.
- **Leaderboard top 3** jadi strip horizontal di luar arena, di bawah banner instruksi.
- Font: Press Start 2P (HUD) + VT323 (nama, ±26px) dari Google Fonts, karena font pixel 20px yang lebar membuat nama saling tumpuk.
- **Bot tetap 3 per kubu** (TRD: pengisi sampai 2 per kubu, mundur saat pemain asli masuk). Pemain asli menambah, bukan menggantikan bot (1 penonton → 4 vs 3). Bot yang mati baru muncul lagi setelah 10 detik (`BOT_RESPAWN_DELAY_MS`). Saat live ramai (≥12 pemain asli, `BOT_RETIRE_AT_PLAYERS`), bot yang mati tidak diganti, jadi bot hilang pelan-pelan tanpa mundur mendadak.
- `BOT_KILLS_COUNT` mengatur apakah kill **oleh** bot masuk skor. Kill **terhadap** bot selalu dihitung.
- Halaman game publik hanya menerima event. Menulis snapshot/leaderboard hanya bisa dari halaman game yang dibuka dengan `?token=`.
- Field avatar TikTok (`user.profilePicture.url[0]`) diverifikasi dari tipe `tiktok-live-proto` v2. Tetap validasi dengan `DEBUG_RAW=1` di live pertama (log ke `data/raw-events.log`).
