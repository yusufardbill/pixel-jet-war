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
| Game (OBS) | `http://localhost:3000/?token=f08d166224cdbfb2a430ea69` | Browser Source 1080×1920. Token opsional; dengan token, snapshot & leaderboard tersimpan |
| Admin | `/admin?token=f08d166224cdbfb2a430ea69` | Tab **Kontrol**: status TikTok, connect/disconnect, reset ronde, toggle bot, kick/blokir, audio, komentator, leaderboard. Tab **Simulator** (`/admin?token=…#sim`): join/like/gift palsu + stress test N user, jalurnya sama dengan event TikTok. `/sim` lama otomatis dialihkan ke sini |

Tunable gameplay ada di `public/js/config.js`. Semua key bisa di-override lewat query string untuk tes cepat, misalnya:
`/?ROUND_DURATION_S=60&SHOW_FPS=1&TEAM_A_NAME=TIM%20KOPI`.

## MVP 2 (P0)

Hasil riset ada di [`reports/Riset MVP 2 Pixel Jet War.md`](reports/Riset%20MVP%202%20Pixel%20Jet%20War.md).

- **Like jadi tenaga, bukan ammo per paket.** TikTok mengirim like per paket (±5 dtk sekali, maks ±15). Tiap paket dialirkan merata ±5 dtk, dengan 2 like pertama langsung dipakai supaya ada respons instan. Ammo maks 16.
- **Kecepatan tap berpengaruh.** Interval tembak 400 ms untuk yang tap santai (≤1,5 like/dtk), turun sampai 300 ms untuk yang tap cepat (≥3,5 like/dtk). Kecepatan efektif dibatasi 4 like/dtk.
- **Laser overdrive.** Like mengisi meter (bar biru tipis di bawah HP) dengan *diminishing returns*: like ke-1–10 per 5 dtk bernilai 1 poin, ke-11–20 bernilai 0,5, sisanya 0. Meter penuh (30 poin) → beam 2 dtk yang pasti kena (total 4 HP), lalu jeda 4 dtk. Perkiraan: tap 1 like/dtk → laser tiap ±30 dtk, 2,5/dtk → tiap ±13 dtk. Tap 2× lebih cepat **tidak** memberi 2× laser.
- **Pengumuman otomatis** dengan suara: ON FIRE (3 kill), ACE (5), TAK TERHENTIKAN (8, 12, …), "KUBU X AMBIL ALIH!", "1 MENIT LAGI!", dan overdrive pertama tiap pemain per ronde.
- **Koneksi lebih tahan.** Versi `tiktok-live-connector` dikunci di 2.5.0, `EULER_API_KEY` opsional (disarankan untuk live rutin), menunggu sesuai `retry-after` saat rate limit, dan penanda **DEMO · TIKTOK OFFLINE** saat koneksi putus (game tetap jalan dengan bot).
- Semua angka ada di `public/js/config.js` dan masih angka awal dari riset. Kalibrasi lewat live.

## MVP 2 (P1)

- **Mode otomatis sesuai jumlah penonton aktif** (komen/like/gift dalam 60 dtk terakhir). Mode dipilih di awal ronde:
  - **0 penonton** → demo PvP bot vs bot.
  - **1–2 penonton** → **Co-op Survival**: semua pilot di satu kubu (+2 wingman) melawan gelombang MESIN, lalu boss.
  - **≥4 penonton** → PvP KUBU A vs B. Dengan 3 penonton, mode tetap seperti sebelumnya supaya tidak bolak-balik.
  - Penonton pertama di ronde demo langsung memulai co-op, tanpa menunggu ronde habis.
- **Co-op:**
  - **Gelombang musuh:** anggaran `4 + 3×gelombang` (×1,5 tiap gelombang ke-3). Ada 4 tipe musuh: drone, kamikaze (menukik, meledak 3 HP), gunship (tembakan ganda), elite.
  - **Boss:** muncul saat sisa waktu 95 dtk. HP `160 × (1 + 0,45×(pemain−1))`, 3 tahap (marah → mengamuk). Serangan besarnya ditandai dulu dengan cincin peringatan. Boss jatuh → PILOT menang; waktu habis → MESIN menang.
  - **Threat level 1–5:** terlihat di layar, naik kalau pemain nyaman dan turun kalau banyak yang mati, maks 1 level per 20 dtk. Yang diatur kecepatan tembak dan akurasi musuh, bukan HP.
  - **Wingman** memberi damage ×0,5 ke boss dan tidak mengambil last hit, jadi kill tetap milik penonton.
  - **Hasil simulasi:** 2 penonton menang ±60–75 dtk melawan boss; 1 penonton yang tap cepat menang ±5/6; yang tap santai kalah tipis.
- **Gift → efek tetap** (tier dari nilai koin, tanpa heal, tanpa acak, tidak instan-menang):

  | Koin | Efek |
  |---|---|
  | 1 (Rose) | Laser (sama persis dengan laser dari meter like) |
  | 5–9 | Twin gun 5 dtk |
  | 10–99 | 4 rudal homing (1 HP per rudal) |
  | 100–298 | Overdrive 8 dtk (tembak tiap 200 ms tanpa ammo + 1 laser) |
  | 299–999 | Wingman bernama pengirim, 30 dtk |
  | ≥1000 | Serangan udara: tiap musuh kena min(40% HP, 6), jeda global 10 dtk |

  Pengirim tanpa pesawat otomatis dideploy. Streak gift hanya dihitung saat selesai (`repeatEnd`), dan efeknya antre per jet (maks 6). Legenda gift muncul di banner kuning selama 4 dari tiap 12 dtk. **Struktur event gift dari live asli belum diverifikasi**: 10 event gift mentah pertama otomatis disimpan ke `data/raw-gifts.log`.
- **Bot berkarakter:** ROOKIE (sering meleset), HUNTER (mengincar penonton), SNIPER (membidik 1,5 dtk dengan garis merah, lalu tembakan 2 HP). Bot lebih suka menarget penonton, tapi maks 2 bot per penonton.
- **Layar hasil 10 dtk:** kartu MVP (kill), TOP TAPPER (like), TOP GIFTER (koin), rekor baru sesi ini, dan pratinjau mode ronde berikutnya.
- Simulator punya tombol gift (Rose, Finger Heart, Doughnut, Hand Heart, Corgi, Galaxy, streak Rose ×5).

## Komentator suara (TTS)

Komentator otomatis yang menyapa dan mengomentari jalannya game dengan **Web Speech API**: gratis, tanpa API key, suaranya dibuat oleh browser halaman game (tetap jalan walaupun server dipindah ke Dokploy).

- **Contoh:** *"Eh ada Ucup! Ayo main!"*, *"Rara melempar 5 mawar! Laser nyala!"*, *"Awas! Boss datang!"*, *"Ucup ON FIRE!"*. Ada 3–8 gaya kalimat per aksi, dan kalimat yang sama tidak dipakai dua kali berturut-turut.
- **Prioritas:** boss, menang/kalah, sudden death (5) > gift besar, ACE (4) > gift, streak, skor pertama, ambil alih, 1 menit (3) > join (2) > penonton masuk live (1).
- **Anti-nyerocos:** jatah 6 kalimat per 20 dtk (prioritas ≥4 tetap lolos), antrean maks 4, kalimat basi dibuang. Sapaan dan join yang berdekatan digabung (*"Halo Ucup, Rara, dan 3 lainnya!"*). Tiap penonton disapa sekali per sesi, dan join diumumkan sekali per ronde.
- **Nama dibersihkan:** huruf hias dinormalkan, emoji dibuang, `kopi_susu88` dibaca "kopi susu". Nama kasar (termasuk gaya `k0nt0l`) tidak dibacakan.
- **Musik dan efek dikecilkan** selama komentator bicara.
- **Admin → Komentator suara:** nyala/mati, sapa penonton masuk, pilihan suara (Google Bahasa Indonesia biasanya paling natural), volume, kecepatan, nada, dan tombol tes.
- **Event "penonton masuk live"** (`member`) dari TikTok dipakai untuk sapaan. Simulator punya tombol 👀 *Masuk live*.
- **Catatan:** pakai Chrome biasa (bukan OBS Browser Source). Klik halaman game sekali supaya suara aktif. Cek sekali di LIVE Studio bahwa suaranya ikut tertangkap.

### Host karakter (PixelByte)

Karakter pixel di pojok layar game (`public/js/host.js`) yang mulutnya ikut suara komentator, plus kedip mata dan gerak napas saat diam. Satu halaman dengan game, jadi LIVE Studio cukup menangkap 1 Chrome.

- **Gerak mulut diperkirakan dari teks** (vokal = buka, spasi/tanda baca = tutup) mengikuti kecepatan TTS, karena volume suara Web Speech tidak bisa dibaca. Kalau browser mengirim event posisi kata (`boundary`), jadwalnya disinkronkan ulang.
- **Subtitle:** kalimat yang diucapkan muncul di balon kata (berguna untuk penonton yang menonton tanpa suara).
- **Admin → Host karakter:** tampil/sembunyi, subtitle, posisi (4 pojok; posisi atas dimulai di bawah HUD skor), ukuran 2×–5×.
- **Aset:** `public/assets/host/pixelbyte.png`, berisi 4 frame 62×91 (tertutup, setengah, terbuka, kedip), dibuat dari `host_char/mouth.png` dengan script di `host_char/tools/` (Python + Pillow).

## Audio

- **Efek suara** (tembak, kena, ledakan, join, countdown 10 detik terakhir, ronde mulai/selesai, sudden death) disintesis langsung di browser, jadi tidak perlu file aset.
- **Lagu latar**: buka Admin, masuk ke kartu **Audio**, upload file (`mp3/ogg/wav/m4a/aac/opus/flac/webm`, maks 200 MB, atur lewat `MUSIC_MAX_MB`), lalu klik ▶. Lagu disimpan di `data/music/` (ikut volume Docker). Kalau lagunya lebih dari satu, playlist berputar otomatis (urut atau acak).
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
public/   index.html (game), admin.html (kontrol + simulator), panel.css
public/js main.js, game.js, entities.js, orbit.js, render.js, avatars.js, sprites.js, audio.js, power.js, coop.js, gifts.js, botai.js, voice.js, config.js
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
