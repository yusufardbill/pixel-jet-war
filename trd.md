# TRD — Pixel Jet War (TikTok LIVE Interactive Game)

> Versi: 1.0 · Tanggal: 29 Nov 2026 · Owner: Ucup
> Status: Draft untuk implementasi MVP

---

## 1. Ringkasan

Game pertempuran jet tempur bergaya pixel art yang dikendalikan penonton TikTok LIVE.

- Penonton **komen** `join`, `A`, atau `B` → sistem men-deploy **1 pesawat** milik user di kubunya.
- Pesawat ditempeli **avatar + username** pemiliknya, lalu **terbang memutar** di wilayah kubunya.
- Pesawat **menembak hanya saat pemiliknya tap like**.
- Setiap pesawat punya **5 HP** yang ditampilkan sebagai bar. Kalau HP habis, pesawat hancur dan user harus komen `join` lagi untuk redeploy.
- Setiap kill menambah **skor kubu**. Kill **tidak** menambah HP pesawat.

Tujuan utama: bikin penonton **betah, ikut main, dan ngajak teman** (karena ada rivalitas kubu), sambil tetap aman dari sisi teknis dan guideline TikTok.

---

## 2. Analisis Gameplay — Biar Penonton Beneran Menikmati

### 2.1 Core loop

```
Lihat live → baca instruksi → komen "A"/"B" → pesawat muncul dengan muka sendiri
→ tap like → pesawat nembak → lihat musuh kena / kill → skor kubu naik
→ pesawat mati → komen "join" lagi → ulang
```

Loop ini harus bisa dipahami **dalam 3 detik pertama** oleh penonton yang baru masuk. Konsekuensinya:

| Prinsip | Implementasi |
|---|---|
| Onboarding instan | Banner instruksi permanen di layar: `KOMEN A / B BUAT IKUT PERANG · TAP ❤️ BUAT NEMBAK` |
| Identitas ("itu pesawat gw!") | Avatar bulat + username di atas tiap pesawat, warna border sesuai kubu |
| Feedback instan | Toast "✈ @user gabung Kubu A" saat join; muzzle flash + glow saat owner like |
| Konsekuensi jelas | Bar HP 5 segmen, flash putih saat kena, ledakan pixel saat mati |
| Ajakan kembali | Saat mati: banner "@user tertembak! Komen JOIN buat balik" |
| Rivalitas | Skor kubu besar di atas layar + killfeed "@a ✈💥 @b" |
| Sesi pendek | Sistem ronde (default 5 menit / target 50 kill) supaya selalu ada klimaks |

### 2.2 Kenapa ronde itu penting

Tanpa ronde, skor terus naik tanpa makna (misalnya 1.234 vs 1.190), dan penonton baru tidak merasa bisa membalikkan keadaan. Ronde memberi:

- **Klimaks berulang**: hitung mundur 30 detik terakhir jadi momen paling ramai.
- **Kesempatan comeback**: kubu yang kalah merasa bisa menang di ronde berikutnya.
- **Ajakan natural ke host**: "Kubu B ketinggalan 5, ayo yang belum join!"

Di akhir ronde: tampilkan pemenang + **MVP** (user dengan kill terbanyak) selama 8 detik, reset skor, lalu ronde baru dimulai. Pesawat yang masih hidup **tetap ada** (biar tidak ada friksi), tapi HP-nya di-reset ke 5. Ini reset ronde, bukan heal dari kill, jadi tidak melanggar aturan "kill tidak menambah HP".

### 2.3 Masalah "like itu acak"

Like di TikTok tidak bisa dibidik. Kalau peluru ditembakkan lurus ke arah hidung pesawat yang sedang memutar, hampir semua peluru bakal meleset dan pemain akan frustrasi. Solusinya:

- **Auto-aim** ke musuh terdekat yang bisa ditembak (tidak sedang spawn shield).
- Peluru **tidak homing**. Ia dibidik ke posisi target saat itu + **spread acak ±6°**. Karena target ikut bergerak memutar, hit rate realistis sekitar 60–75%. Masih ada unsur luck, tapi tidak bikin frustrasi.
- Like masuk ke **ammo buffer** per pesawat (cap 10). Pesawat menembak 1 peluru per 200 ms selama ammo > 0. Spam like menghasilkan tembakan beruntun, bukan 50 peluru dalam satu frame.

### 2.4 Menjaga chaos tetap terbaca

| Risiko | Mitigasi |
|---|---|
| Layar penuh pesawat menumpuk | Slot orbit dibagi rata per kubu (grid + jitter), maksimal **25 pesawat per kubu**, sisanya masuk **antrian** |
| Pesawat baru langsung mati | **Spawn shield 2 detik** (pesawat berkedip, kebal) |
| Spam komen join | Cooldown join per user 3 detik; komen join saat pesawat masih hidup diabaikan |
| Satu kubu jauh lebih ramai | `join` tanpa huruf → otomatis ke kubu yang lebih sedikit (auto-balance) |
| Live sepi, layar mati | **Bot filler**: kalau pemain asli < 2 per kubu, isi bot sampai 2. Bot menembak pelan dan otomatis hilang saat pemain asli masuk |

### 2.5 Hal kecil yang bikin betah (cosmetic, tidak memengaruhi HP)

- **Kill streak label**: 3 kill beruntun → label "ON FIRE 🔥" di bawah nama. 5 kill → "ACE".
- **Top 3 leaderboard ronde** di sisi layar (per user, berdasarkan kill).
- **Countdown 10 detik terakhir** ronde dengan angka besar.
- Opsional (fase 2): suara tembak/ledakan pelan, karena OBS bisa capture audio browser.

### 2.6 Yang sengaja TIDAK dibuat (anti over-engineering)

- Tidak ada upgrade/level/inventory.
- Tidak ada heal dalam bentuk apa pun selama ronde.
- Tidak ada gift mechanic di MVP. Bisa ditambah di fase 2, misalnya gift → shield 5 detik.
- Tidak ada database di MVP. Leaderboard all-time cukup file JSON.

---

## 3. Aturan Game (Spesifikasi Fungsional)

### 3.1 Parsing komen

Normalisasi: `lowercase` → `trim` → hapus emoji dan tanda baca → rapikan spasi.
Pencocokan pakai **exact match** (bukan "mengandung"), supaya kalimat biasa seperti "a mantap bang" tidak memicu apa pun.

| Komen (setelah normalisasi) | Aksi |
|---|---|
| `a`, `join a`, `gabung a` | Deploy ke Kubu A |
| `b`, `join b`, `gabung b` | Deploy ke Kubu B |
| `join`, `gabung` | Deploy ke kubu terakhir user di ronde ini; kalau belum ada, ke kubu yang lebih sedikit |
| lainnya | Diabaikan |

### 3.2 Aturan deploy

1. Kalau user **masih punya pesawat hidup**, komen diabaikan (tidak bisa ganti kubu selama hidup).
2. Kalau user dalam **cooldown join** (3 detik sejak join/mati terakhir), diabaikan.
3. Kalau kubu tujuan **penuh** (25 pesawat), user masuk antrian kubu tersebut. Antrian kedaluwarsa setelah 2 menit.
4. Pesawat spawn dengan HP 5, spawn shield 2 detik, ammo 0, dan slot orbit yang kosong.
5. Setelah mati, user **boleh pindah kubu** saat join lagi.

### 3.3 Aturan menembak

1. Event like dari user yang **punya pesawat hidup** → `ammo = min(ammo + likeCount, AMMO_CAP)`.
2. Like dari user tanpa pesawat → diabaikan, tapi memicu hint "Komen A/B dulu buat dapet pesawat" (di-throttle global 1x per 10 detik).
3. Pesawat menembak 1 peluru setiap `FIRE_INTERVAL_MS` selama ammo > 0 dan ada target.
4. Target = musuh hidup terdekat yang tidak sedang shield. Kalau tidak ada target, ammo tetap disimpan.
5. Peluru: kecepatan 900 px/s, lifetime 2,5 detik, hanya bertabrakan dengan pesawat **musuh**, damage 1.

### 3.4 HP, kematian, skor

- HP awal 5, damage per peluru 1. Bar 5 segmen di bawah avatar.
- Saat kena: flash putih 80 ms, bar berkurang.
- Saat HP 0: ledakan, pesawat dihapus, killfeed muncul, banner ajakan join untuk owner.
- **Kill credit** ke penembak peluru terakhir (last hit) → `+1` skor kubu penembak, `+1` kill personal (untuk leaderboard). HP penembak **tidak berubah**.
- Bot boleh membunuh dan kill bot dihitung ke skor kubu (konfigurable lewat `BOT_KILLS_COUNT`).

### 3.5 Ronde

- Ronde berakhir saat `ROUND_DURATION_S` habis **atau** salah satu kubu mencapai `ROUND_TARGET_KILLS`.
- Fase akhir ronde (8 detik): tembakan dimatikan, tampilkan pemenang + MVP.
- Ronde baru: skor kubu dan kill personal ronde direset, HP semua pesawat hidup di-reset ke 5, antrian dipertahankan.
- Kalau seri saat waktu habis → sudden death 30 detik (kill pertama menang).

---

## 4. Layout & Visual

### 4.1 Kanvas

- Orientasi **portrait 9:16**, resolusi logis **1080 × 1920**.
- Gaya pixel: sprite dibuat di skala kecil (misal pesawat 16×16) lalu digambar 4× dengan `imageSmoothingEnabled = false`.
- Teks/avatar digambar di resolusi penuh supaya tetap terbaca.

### 4.2 Safe zone TikTok (penting!)

UI aplikasi TikTok menutupi sebagian layar: header host di atas, **kolom komen di bawah-kiri (sekitar 30% bawah)**, dan tombol di sisi kanan. Elemen penting game **tidak boleh** ada di area ini. Semua angka di bawah harus bisa diubah di config, lalu dikalibrasi lewat tes live pertama.

```
y=0     ┌──────────────────────────────┐
        │  (header TikTok - kosong)     │
y=180   │  SKOR  A 12  ⏱ 03:21  B 9     │  ← HUD
        │  KOMEN A/B · TAP ❤️ NEMBAK     │  ← banner instruksi
y=300   │ ┌──────── ZONA KUBU B ──────┐ │
        │ │   ✈  ✈     ✈   ✈          │ │  (merah, menghadap bawah)
y=780   │ └───────────────────────────┘ │
        │ ─ ─ ─ ─ garis tengah ─ ─ ─ ─  │  killfeed di kanan-tengah
y=860   │ ┌──────── ZONA KUBU A ──────┐ │
        │ │   ✈   ✈  ✈     ✈          │ │  (biru, menghadap atas)
y=1340  │ └───────────────────────────┘ │
        │  (area komen TikTok —         │  ← hanya dekorasi (laut/awan)
y=1920  │   jangan taruh info penting)  │
        └──────────────────────────────┘
        x: margin kiri 40, margin kanan 160 (tombol TikTok)
```

### 4.3 Elemen per pesawat

- Sprite jet 16×16 (skala 4× → 64 px), warna kubu: **A = biru**, **B = merah**. Sprite dirotasi mengikuti arah terbang (tangen orbit).
- Avatar bulat 44 px dengan border warna kubu, menempel di atas pesawat.
- Username (`@uniqueId`, dipotong maksimal 12 karakter) di bawah avatar, font pixel 20 px dengan outline hitam.
- Bar HP 5 segmen (hijau → kuning → merah sesuai sisa).
- Saat shield: pesawat berkedip 50% opacity.
- Fallback avatar (gagal load / bot): kotak pixel dengan huruf pertama username.

### 4.4 Gerak orbit

Setiap pesawat mendapat slot dengan parameter:

```
center (cx, cy)  : titik grid di zona kubu + jitter ±30 px
radius r         : acak 50–120 px
angularSpeed ω   : acak 0.6–1.2 rad/s, arah CW/CCW acak
phase θ0         : acak
posisi(t)        : (cx + r·cos(θ0 + ωt), cy + r·sin(θ0 + ωt))
```

Grid slot per kubu: 5 kolom × 5 baris = 25 slot. Pesawat baru mengambil slot kosong yang paling jauh dari pesawat lain, supaya tidak menumpuk.

### 4.5 Efek

- Muzzle flash 2 frame saat menembak.
- Peluru: kotak 4×10 px warna kubu yang lebih terang.
- Ledakan: animasi sprite 6 frame (~400 ms) + partikel pixel.
- Killfeed: maksimal 5 baris, tiap baris hilang setelah 5 detik.
- Toast join: maksimal 3 sekaligus, durasi 2,5 detik.

---

## 5. Arsitektur Teknis

### 5.1 Gambaran umum

```
┌────────────┐   WebSocket (Webcast)  ┌──────────────────────────┐
│ TikTok LIVE│ ─────────────────────► │  Server Node.js          │
└────────────┘                        │  - tiktok-live-connector │
                                      │  - normalisasi event     │
       ┌────────── /sim, /admin ────► │  - Socket.IO hub         │
       │                              │  - static file server    │
   Browser admin                      └────────────┬─────────────┘
                                                   │ Socket.IO (event game)
                                                   ▼
                                      ┌──────────────────────────┐
                                      │  Game client (browser)   │
                                      │  - game loop 60 fps      │
                                      │  - Canvas 2D renderer    │
                                      └────────────┬─────────────┘
                                                   │ Browser Source / Window Capture
                                                   ▼
                                       OBS / TikTok LIVE Studio ──► TikTok LIVE
```

### 5.2 Keputusan desain

| Keputusan | Pilihan | Alasan |
|---|---|---|
| Lokasi logika game | **Di browser (client)** | Paling sederhana. Hanya ada satu layar tampilan (yang di-capture OBS). Server cuma relay event |
| Server | Node.js + Express + Socket.IO | Library TikTok paling matang ada di Node |
| Library TikTok | `tiktok-live-connector` v2.x (`TikTokLiveConnection`, `WebcastEvent.CHAT`, `WebcastEvent.LIKE`) | Unofficial, tapi aktif dan banyak dipakai |
| Renderer | Canvas 2D vanilla (tanpa engine) | Entitas sedikit (≤ 50 pesawat, ≤ 300 peluru); tidak perlu Phaser |
| Bahasa | JavaScript (ESM) atau TypeScript | Bebas; TS opsional |
| Persistensi | `data/leaderboard.json` di server | Cukup untuk MVP |

**Catatan konsekuensi**: karena state ada di browser, me-refresh halaman game = state ronde hilang. Mitigasinya: client mengirim snapshot ringan (skor + daftar pesawat hidup) ke server tiap 5 detik, dan saat load ulang, client meminta snapshot terakhir. Opsional untuk MVP, wajib sebelum dipakai live serius.

### 5.3 Struktur folder

```
jet-war/
├── server/
│   ├── index.js            # express + socket.io + bootstrap
│   ├── tiktok.js           # koneksi TikTok, reconnect, normalisasi event
│   ├── commands.js         # parser komen → command
│   ├── config.js           # baca env + default
│   └── store.js            # leaderboard.json + snapshot
├── public/
│   ├── index.html          # halaman game (untuk OBS)
│   ├── admin.html          # panel admin
│   ├── sim.html            # simulator event
│   ├── js/
│   │   ├── main.js         # bootstrap + socket client
│   │   ├── game.js         # state, update loop, aturan
│   │   ├── entities.js     # Plane, Bullet, Explosion
│   │   ├── orbit.js        # slot & gerak orbit
│   │   ├── render.js       # semua gambar ke canvas
│   │   ├── avatars.js      # loader + cache avatar
│   │   └── config.js       # tunable gameplay
│   └── assets/             # sprite pixel, font pixel
├── data/                   # leaderboard.json, snapshot.json (gitignore)
├── Dockerfile
├── .env.example
└── package.json
```

### 5.4 Normalisasi event (server → client)

Server mengubah event TikTok mentah menjadi event game yang ringkas. Client tidak boleh tahu soal format TikTok.

```ts
// Socket.IO event: "game:event"
type GameEvent =
  | { type: 'join';  userId: string; uniqueId: string; nickname: string;
      avatarUrl: string | null; team: 'A' | 'B' | 'AUTO'; ts: number }
  | { type: 'like';  userId: string; uniqueId: string; avatarUrl: string | null;
      count: number; ts: number }
  | { type: 'admin'; action: 'resetRound' | 'kick' | 'toggleBots' | 'clearAll';
      userId?: string; ts: number };

// Socket.IO event: "server:status" (hanya untuk admin)
type ServerStatus = { tiktok: 'connected' | 'connecting' | 'disconnected' | 'error';
                      username: string; roomId?: string; lastEventAt?: number; error?: string };
```

Pemetaan dari library:

- `WebcastEvent.CHAT` → `data.comment` di-parse oleh `commands.js` → `join` kalau cocok.
- `WebcastEvent.LIKE` → `data.likeCount` → `like.count`.
- `userId` diambil dari `data.user.userId`, `uniqueId` dari `data.user.uniqueId`.
- **URL avatar**: field persisnya **harus diverifikasi saat implementasi** dengan log satu event mentah (kandidat: `data.user.profilePicture.url[0]` atau sejenisnya). Simpan di cache server per `userId`, karena event like dan chat bisa membawa data user yang berbeda kelengkapannya.

### 5.5 Ketahanan koneksi TikTok

- Auto-reconnect dengan exponential backoff (2s, 4s, 8s … maks 60s).
- Tangani event `disconnected` dan `streamEnd` → status di admin berubah, game tetap jalan (bot tetap aktif).
- Dedup chat: abaikan pesan dengan `msgId` yang sama dalam 30 detik terakhir (kalau field tersedia).
- Log semua event mentah ke file saat `DEBUG_RAW=1` (untuk kalibrasi).

### 5.6 Game loop (client)

- `requestAnimationFrame`, fixed timestep simulasi 60 Hz (akumulator), render tiap frame.
- Urutan update per tick: proses antrian event → update orbit → proses tembakan → update peluru → tabrakan (circle vs circle, radius hit 28 px) → kematian & skor → bot → timer ronde → cleanup.
- Tabrakan cukup brute force (≤ 300 peluru × ≤ 25 musuh), tanpa spatial hash.

### 5.7 Avatar

- `new Image()` dengan URL avatar; gambar ke canvas apa adanya (canvas jadi "tainted", tapi itu tidak masalah karena kita tidak membaca pixel).
- Cache per `userId`; timeout load 3 detik → fallback avatar huruf.
- Opsional: proxy `/avatar/:userId` di server kalau CDN TikTok menolak hotlink.

### 5.8 Bot filler

- Aktif kalau `BOTS_ENABLED=true`.
- Jumlah bot per kubu = `max(0, BOT_MIN_PER_TEAM - pemainAsli)`.
- Bot: nama `BOT-01`, avatar robot pixel, menembak 1 peluru per 1,5 detik (dengan jitter).
- Bot keluar dengan animasi "mundur" (bukan meledak) saat digantikan pemain asli.

### 5.9 Panel admin & simulator

**`/admin?token=…`**
- Status koneksi TikTok, username, roomId, waktu event terakhir.
- Tombol: connect / disconnect / ganti username, reset ronde, toggle bot, kick user (berdasarkan uniqueId), clear semua pesawat.

**`/sim?token=…`** (wajib untuk development dan tes tanpa live)
- Input username palsu + tombol `Join A`, `Join B`, `Join`, `Like ×1`, `Like ×15`.
- **Stress test**: spawn N user acak (default 40) yang join dan like dengan pola acak selama 60 detik.
- Event dari simulator melewati jalur yang **sama** dengan event TikTok (lewat `commands.js`), supaya hasil tes valid.

---

## 6. Konfigurasi

### 6.1 Env (server)

```env
PORT=3000
TIKTOK_USERNAME=ucups          # tanpa @
ADMIN_TOKEN=ganti-dengan-random
AUTO_CONNECT=true
DEBUG_RAW=0
```

### 6.2 Tunable gameplay (`public/js/config.js`)

| Key | Default | Keterangan |
|---|---|---|
| `MAX_HP` | 5 | HP awal pesawat |
| `BULLET_DAMAGE` | 1 | |
| `AMMO_CAP` | 10 | Buffer like maksimum |
| `FIRE_INTERVAL_MS` | 200 | Jeda antar tembakan |
| `BULLET_SPEED` | 900 | px/s |
| `BULLET_LIFETIME_MS` | 2500 | |
| `AIM_SPREAD_DEG` | 6 | |
| `HIT_RADIUS` | 28 | |
| `SPAWN_SHIELD_MS` | 2000 | |
| `JOIN_COOLDOWN_MS` | 3000 | |
| `MAX_PLANES_PER_TEAM` | 25 | |
| `QUEUE_EXPIRE_MS` | 120000 | |
| `ROUND_DURATION_S` | 300 | |
| `ROUND_TARGET_KILLS` | 50 | |
| `ROUND_END_SCREEN_MS` | 8000 | |
| `SUDDEN_DEATH_S` | 30 | |
| `BOTS_ENABLED` | true | |
| `BOT_MIN_PER_TEAM` | 2 | |
| `BOT_FIRE_INTERVAL_MS` | 1500 | |
| `BOT_KILLS_COUNT` | true | |
| `TEAM_A_NAME` / `TEAM_B_NAME` | "KUBU A" / "KUBU B" | |
| `SAFE_TOP` / `SAFE_BOTTOM` / `SAFE_RIGHT` | 180 / 1340 / 160 | Kalibrasi dari tes live |

---

## 7. Edge Case

| Kasus | Perilaku |
|---|---|
| User komen `A` lalu `B` saat masih hidup | `B` diabaikan |
| User like sebelum join | Diabaikan + hint global (throttled) |
| User like 200x dalam satu event | Ammo di-cap ke 10 |
| Pesawat mati saat masih ada ammo | Ammo hangus |
| Peluru di udara saat penembak mati | Peluru tetap jalan dan kill tetap dihitung untuk kubunya |
| Dua peluru membunuh di frame yang sama | Peluru yang diproses pertama dapat credit |
| Kubu penuh | Masuk antrian, toast "Kubu A penuh, antrian #3" |
| User keluar dari live | Pesawat tetap ada sampai mati (jadi target, dan itu wajar) |
| Avatar gagal load | Fallback huruf pertama |
| Username panjang / karakter aneh | Pakai `uniqueId` (ASCII), potong 12 karakter |
| Koneksi TikTok putus | Game tetap jalan dengan bot; admin melihat status; auto-reconnect |
| Halaman game di-refresh | Muat snapshot terakhir dari server (kalau fitur snapshot aktif) |
| Event like tidak terkirim di live besar | Diterima sebagai keterbatasan TikTok; game tetap jalan dari like yang sampai |

---

## 8. Non-Functional Requirements

- **Performa**: stabil 60 fps di 1080×1920 dengan 50 pesawat + 300 peluru di PC kelas menengah (sambil OBS berjalan).
- **Latensi**: event diterima server → muncul di game < 100 ms. Delay dari TikTok sendiri sekitar 1–3 detik dan di luar kontrol kita; desain game sudah toleran terhadap itu.
- **Ketahanan**: server berjalan ≥ 4 jam tanpa memory leak (cache avatar dibatasi LRU 500 entri).
- **Keamanan**: `/admin` dan `/sim` wajib token; halaman game publik hanya bisa menerima event dari server.
- **Moderasi**: hanya tampilkan `uniqueId`; ada `data/blocklist.json` (uniqueId yang diblok tidak bisa join); kick dari admin.
- **Konten**: visual stylized/kartun pixel, tanpa darah, tanpa simbol negara/konflik nyata, sesuai Community Guidelines TikTok.

---

## 9. Rencana Tes & Acceptance Criteria

### 9.1 Acceptance criteria MVP

1. Komen `a`, `A!`, `join a` → pesawat biru muncul di zona bawah dengan avatar + nama dalam < 300 ms setelah event diterima server.
2. Komen `join` dari user baru → masuk ke kubu yang lebih sedikit.
3. Komen join saat masih hidup → tidak ada efek.
4. Like dari owner → pesawat menembak ke musuh terdekat; like dari non-owner tidak menembakkan pesawat orang lain.
5. 5 kali kena peluru → pesawat meledak, skor kubu lawan +1, HP penembak tidak berubah.
6. Setelah mati, komen join → pesawat baru dengan HP 5 (boleh ganti kubu).
7. Ronde berakhir sesuai waktu/target, layar pemenang + MVP tampil, skor direset.
8. Bot muncul saat sepi dan pergi saat pemain asli masuk.
9. Stress test 40 user simulasi selama 10 menit: tetap ≥ 55 fps, tanpa error console.
10. Koneksi TikTok diputus manual → game tetap jalan, reconnect otomatis.

### 9.2 Urutan tes

1. Unit test `commands.js` (tabel input → output komen).
2. Tes simulator manual di browser.
3. Stress test simulator.
4. Konek ke live orang lain (read-only) untuk memvalidasi format event + field avatar.
5. Tes di live sendiri (akun kecil / private test) → kalibrasi safe zone + balance.

---

## 10. Milestone

| # | Deliverable | Isi |
|---|---|---|
| M1 | Skeleton | Server Express + Socket.IO, halaman game kosong, simulator kirim event |
| M2 | Core gameplay | Join, orbit, like → tembak, HP bar, mati, skor |
| M3 | Polish UX | Avatar, killfeed, toast, efek ledakan, banner instruksi, safe zone |
| M4 | Ronde & bot | Timer ronde, layar pemenang + MVP, sudden death, bot filler |
| M5 | Integrasi TikTok | `tiktok-live-connector`, normalisasi, reconnect, admin panel |
| M6 | Hardening | Snapshot, leaderboard JSON, blocklist, Dockerfile, stress test |

---

## 11. Deployment

### 11.1 Mode lokal (disarankan untuk mulai)

```
npm install
cp .env.example .env
npm start
# OBS → Browser Source → http://localhost:3000  (1080×1920)
```

Streaming ke TikTok: pakai **OBS + RTMP stream key** (kalau akun sudah dapat), atau **TikTok LIVE Studio** dengan meng-capture jendela browser game (window capture, dibuka dalam mode app/kiosk ukuran 1080×1920). Pilih yang tersedia di akun.

### 11.2 Mode VPS (Dokploy)

- Build lewat `Dockerfile` (Node 20 alpine, `npm ci --omit=dev`, `CMD node server/index.js`).
- Di Dokploy: buat Application dari repo Git → set env (`TIKTOK_USERNAME`, `ADMIN_TOKEN`, `PORT`) → pasang domain + HTTPS (Traefik bawaan Dokploy, WebSocket didukung).
- Mount volume ke `/app/data` supaya leaderboard dan snapshot tidak hilang saat redeploy.
- OBS di PC tetap jadi tempat render: Browser Source diarahkan ke `https://jetwar.domain-lo.com`.

**Risiko yang wajib divalidasi di hari pertama**: koneksi `tiktok-live-connector` dari IP datacenter VPS bisa lebih sering kena blokir/captcha dibanding IP rumah. Tes dulu koneksi ke live mana pun dari VPS sebelum memindahkan setup. Kalau sering gagal, server tetap di PC lokal dan VPS cukup dipakai untuk hal lain (misal leaderboard publik).

---

## 12. Risiko & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Library unofficial rusak karena perubahan TikTok | Game tidak menerima event | Pin versi, pantau rilis, update cepat; game tetap jalan dengan bot |
| Event like tidak lengkap di live ramai | Tembakan terasa kurang responsif | Ammo buffer + feedback visual; tidak ada mekanik yang butuh akurasi per like |
| Akun belum memenuhi syarat LIVE | Tidak bisa live | Kembangkan + tes dengan simulator dan live orang lain dulu |
| Konten dinilai kekerasan | Live dibatasi | Visual kartun pixel, tanpa darah/tema konflik nyata |
| Nama user tidak pantas | Brand risk | Pakai uniqueId, blocklist, kick dari admin |
| IP VPS diblok TikTok | Tidak bisa konek dari VPS | Jalankan server di lokal (lihat 11.2) |

---

## 13. Backlog Fase 2 (setelah MVP terbukti seru)

- Gift → efek spesial sementara (shield 5 detik / double shot 10 detik), **tanpa heal**.
- Leaderboard all-time + halaman publik di VPS.
- Suara (tembak, ledakan, countdown).
- Tema kubu musiman / nama kubu custom per live (misal "Tim Kopi vs Tim Teh").
- Event "boss" tiap 3 ronde: pesawat besar di tengah yang harus dikeroyok kedua kubu.