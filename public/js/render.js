// Semua gambar ke canvas. Sprite pixel di-scale tanpa smoothing; teks & avatar resolusi penuh.
import { CONFIG, TEAM_COLORS } from './config.js';
import { SPRITES } from './sprites.js';
import { getAvatar } from './avatars.js';
import { short } from './game.js';
import { GIFT_LEGEND } from './gifts.js';

const W = CONFIG.WIDTH;
const H = CONFIG.HEIGHT;
const PX = CONFIG.PIXEL_SCALE;
const HUD_FONT = '"Press Start 2P", ui-monospace, monospace';
const LBL_FONT = '"VT323", ui-monospace, monospace';
const teamName = (t) => (t === 'A' ? CONFIG.TEAM_A_NAME : CONFIG.TEAM_B_NAME);

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    canvas.width = W;
    canvas.height = H;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.ctx.imageSmoothingEnabled = false;
    this.bg = this.buildBackground();
    this.clouds = Array.from({ length: 7 }, (_, i) => ({
      x: Math.random() * W,
      y: 320 + i * 150 + Math.random() * 60,
      s: 6 + Math.random() * 6,
      v: 8 + Math.random() * 18,
    }));
    this.fps = 0;
    this.giftImgs = {}; // nama gift (kecil) → Image yang sudah termuat
  }

  /** Muat ikon gift resmi (URL dari server). Gagal muat → tetap pakai emoji. */
  setGiftIcons(icons = {}) {
    for (const [name, url] of Object.entries(icons)) {
      if (this.giftImgs[name]?.src === url) continue;
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => (this.giftImgs[name] = img);
      img.src = url;
    }
  }

  /** Banner legenda gift: [ikon] EFEK · [ikon] EFEK … dipaskan ke lebar banner. */
  drawGiftLegend(cx, cy, maxW) {
    const ctx = this.ctx;
    let font = 16;
    const iconBase = 34;
    const gap = 22;
    const measure = (f) => {
      ctx.font = `${f}px ${HUD_FONT}`;
      let w = 0;
      for (const it of GIFT_LEGEND) w += (iconBase * f) / 16 + 6 + ctx.measureText(it.effect).width + gap;
      return w - gap;
    };
    let total = measure(font);
    if (total > maxW) {
      font = Math.floor((font * maxW) / total);
      total = measure(font);
    }
    const icon = Math.round((iconBase * font) / 16);
    let x = cx - total / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const it of GIFT_LEGEND) {
      const img = this.giftImgs[it.gift.toLowerCase()];
      if (img) ctx.drawImage(img, Math.round(x), Math.round(cy - icon / 2), icon, icon);
      else {
        ctx.font = `${Math.round(icon * 0.8)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
        ctx.fillText(it.emoji, x, cy + 1);
      }
      x += icon + 6;
      ctx.font = `${font}px ${HUD_FONT}`;
      ctx.fillStyle = '#1a1206';
      ctx.fillText(it.effect, x, cy + 1);
      x += ctx.measureText(it.effect).width + gap;
    }
    ctx.textAlign = 'center';
  }

  // ---------------------------------------------------------------- static bg
  buildBackground() {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;

    // langit: banded gradient (pixel-ish)
    const bands = ['#0b1026', '#0e1532', '#111b3d', '#142248', '#172a54', '#1a3160'];
    const bandH = CONFIG.SAFE_BOTTOM / bands.length;
    bands.forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(0, Math.floor(i * bandH), W, Math.ceil(bandH) + 1);
    });

    // bintang
    for (let i = 0; i < 140; i++) {
      const x = Math.floor(Math.random() * (W / 4)) * 4;
      const y = Math.floor(Math.random() * (CONFIG.SAFE_BOTTOM / 4)) * 4;
      g.fillStyle = Math.random() < 0.2 ? '#ffffff' : 'rgba(255,255,255,0.35)';
      g.fillRect(x, y, 4, 4);
    }

    // zona kubu
    const zone = (z, team) => {
      const col = TEAM_COLORS[team];
      g.fillStyle = team === 'A' ? 'rgba(58,160,255,0.06)' : 'rgba(255,77,90,0.06)';
      g.fillRect(CONFIG.SAFE_LEFT, z.top, W - CONFIG.SAFE_LEFT - CONFIG.SAFE_RIGHT, z.bottom - z.top);
      g.strokeStyle = col.main;
      g.globalAlpha = 0.35;
      g.lineWidth = 4;
      g.setLineDash([16, 12]);
      g.strokeRect(CONFIG.SAFE_LEFT + 2, z.top + 2, W - CONFIG.SAFE_LEFT - CONFIG.SAFE_RIGHT - 4, z.bottom - z.top - 4);
      g.setLineDash([]);
      g.globalAlpha = 0.5;
      g.fillStyle = col.main;
      g.font = `18px ${HUD_FONT}`;
      g.textBaseline = 'top';
      const label = this.mode === 'coop' ? (team === 'A' ? 'ZONA PILOT' : 'ZONA MESIN') : `ZONA ${teamName(team)}`;
      g.fillText(label, CONFIG.SAFE_LEFT + 16, z.top + 14);
      g.globalAlpha = 1;
    };
    zone(CONFIG.ZONE_B, 'B');
    zone(CONFIG.ZONE_A, 'A');

    // garis tengah
    const mid = (CONFIG.ZONE_B.bottom + CONFIG.ZONE_A.top) / 2;
    g.fillStyle = 'rgba(255,255,255,0.25)';
    for (let x = CONFIG.SAFE_LEFT; x < W - CONFIG.SAFE_RIGHT; x += 32) g.fillRect(x, mid - 2, 16, 4);

    // laut (area komen TikTok — dekorasi saja)
    const seaTop = CONFIG.SAFE_BOTTOM + 30;
    const sea = ['#0d3b66', '#0b3359', '#092b4c', '#07233f', '#051b32', '#041427'];
    const sh = (H - seaTop) / sea.length;
    sea.forEach((col, i) => {
      g.fillStyle = col;
      g.fillRect(0, Math.floor(seaTop + i * sh), W, Math.ceil(sh) + 1);
    });
    g.fillStyle = '#1a3160';
    g.fillRect(0, CONFIG.SAFE_BOTTOM, W, 30);
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(Math.random() * (W / 8)) * 8;
      const y = seaTop + 10 + Math.floor(Math.random() * ((H - seaTop) / 8)) * 8;
      g.fillStyle = 'rgba(160,220,255,0.18)';
      g.fillRect(x, y, 24, 4);
    }
    return c;
  }

  // ---------------------------------------------------------------- frame
  draw(game, info = {}) {
    const ctx = this.ctx;
    const now = game.time;
    if (this.mode !== game.mode) {
      this.mode = game.mode;
      this.bg = this.buildBackground();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bg, 0, 0);

    // awan bergerak
    const dt = info.dt || 0;
    for (const c of this.clouds) {
      c.x += c.v * dt;
      if (c.x > W + 200) c.x = -200;
      ctx.drawImage(SPRITES.cloud, Math.round(c.x), Math.round(c.y), 16 * c.s, 5 * c.s);
    }
    this.drawWaves(now);

    // screen shake ringan (hanya area permainan)
    const sx = game.shake > 0.5 ? (Math.random() - 0.5) * game.shake : 0;
    const sy = game.shake > 0.5 ? (Math.random() - 0.5) * game.shake : 0;
    ctx.setTransform(1, 0, 0, 1, sx, sy);

    for (const r of game.retreats) this.drawJet(r.plane.team, r.x, r.y, r.angle, 1, false, now);
    for (const b of game.bullets) this.drawBullet(b);
    for (const p of game.planes.values()) if (now < p.laserUntil && p.laserTarget) this.drawLaser(p, p.laserTarget, now);
    for (const p of game.planes.values()) if (p.chargeUntil && p.target) this.drawSniperAim(p, now);
    for (const m of game.missiles) this.drawMissile(m);
    for (const p of game.planes.values()) this.drawPlane(p, now);
    for (const e of game.explosions) {
      const f = Math.min(5, e.frame(now));
      const size = 24 * PX * 1.2 * e.scale;
      ctx.drawImage(SPRITES.explosion[f], Math.round(e.x - size / 2), Math.round(e.y - size / 2), size, size);
    }
    for (const a of game.airstrikes) {
      if (now < a.at) continue;
      const k = (now - a.at) / 600;
      const r = 30 + 90 * k;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(Math.round(a.x - r / 2), Math.round(a.y - r / 2), r, r);
      ctx.fillStyle = '#ff8c1a';
      ctx.fillRect(Math.round(a.x - r / 4), Math.round(a.y - r / 4), r / 2, r / 2);
    }
    ctx.globalAlpha = 1;
    for (const p of game.particles) {
      ctx.globalAlpha = p.alpha(now);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // overlay HUD
    this.drawHud(game, now);
    this.drawKillfeed(game, now);
    this.drawTop3(game);
    if (game.mode === 'coop') this.drawBossBar(game, now);
    this.drawToasts(game, now);
    this.drawAnnouncer(game, now);
    this.drawBanners(game, now);
    this.drawCountdown(game, now);
    // host karakter: posisi atas dimulai di bawah HUD skor
    const hostSafe = { top: CONFIG.ZONE_B.top, bottom: CONFIG.SAFE_BOTTOM, left: CONFIG.SAFE_LEFT, right: CONFIG.SAFE_RIGHT };
    info.host?.draw(ctx, hostSafe, { W, H, font: LBL_FONT });
    if (game.round.phase === 'end') this.drawRoundEnd(game, now);
    if (info.offline) this.drawOffline();
    if (info.audioLocked) this.drawAudioLocked(now);
    if (info.demo) this.drawDemo(now);
    if (CONFIG.SHOW_FPS) this.drawFps(game);
  }

  drawWaves(now) {
    const ctx = this.ctx;
    const t = now / 1000;
    ctx.fillStyle = 'rgba(200,235,255,0.22)';
    for (let row = 0; row < 5; row++) {
      const y = CONFIG.SAFE_BOTTOM + 70 + row * 110;
      const off = ((t * (20 + row * 6)) % 96) - 96;
      for (let x = off + (row % 2) * 48; x < W; x += 96) ctx.fillRect(Math.round(x / 4) * 4, y, 32, 4);
    }
  }

  // ---------------------------------------------------------------- entities
  drawJet(team, x, y, angle, scale, flash, now, alt, bank = 0) {
    const ctx = this.ctx;
    const img = flash ? SPRITES[`jet${team}Flash`] : alt ? SPRITES[`jet${team}Alt`] : SPRITES[`jet${team}`];
    const size = 16 * PX * scale;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle + Math.PI / 2); // sprite menghadap atas
    ctx.scale(1 - 0.28 * Math.abs(bank), 1); // banking: sayap "menyempit" saat belok
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  drawPlane(p, now) {
    const ctx = this.ctx;
    const col = TEAM_COLORS[p.team];
    const shield = now < p.shieldUntil;
    const flash = now < p.flashUntil;
    const scale = (0.4 + 0.6 * easeOutBack(p.spawnAnim)) * (p.scale || 1);

    // aura efek gift: overdrive (emas) / twin (putih)
    if (p.overdriveUntil > now || p.twinUntil > now) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(now / 60);
      ctx.fillStyle = p.overdriveUntil > now ? '#ffd23f' : '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    // boss: aura merah + tanda serangan besar (telegraph)
    if (p.kind === 'boss') {
      ctx.globalAlpha = 0.18 + 0.08 * Math.sin(now / 200);
      ctx.fillStyle = '#ff2040';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 110, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (p.telegraphUntil > now) {
        const k = 1 - (p.telegraphUntil - now) / 1500;
        ctx.strokeStyle = Math.floor(now / 90) % 2 ? '#ffffff' : '#ff2040';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 60 + 120 * Math.max(0, k), 0, Math.PI * 2);
        ctx.stroke();
        ctx.font = `40px ${HUD_FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('⚠', p.x, p.y - 120);
      }
    }
    // kamikaze yang menukik: jejak api
    if (p.diving) {
      ctx.fillStyle = Math.floor(now / 60) % 2 ? '#ff8c1a' : '#ffd23f';
      for (let i = 1; i <= 3; i++) {
        ctx.fillRect(Math.round(p.x - Math.cos(p.angle) * 18 * i) - 4, Math.round(p.y - Math.sin(p.angle) * 18 * i) - 4, 8, 8);
      }
    }

    // glow saat owner like
    if (now < p.glowUntil) {
      const a = (p.glowUntil - now) / 350;
      ctx.globalAlpha = 0.45 * a;
      ctx.fillStyle = col.light;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // shield: kedip 50% opacity + cincin
    if (shield) {
      const blink = Math.floor(now / 100) % 2 === 0;
      ctx.globalAlpha = blink ? 0.5 : 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 40, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.drawJet(p.team, p.x, p.y, p.angle, scale, flash, now, Math.floor(now / 80) % 2 === 0, p.bank);

    // muzzle flash 2 frame
    if (now < p.muzzleUntil) {
      const mx = p.x + Math.cos(p.muzzleAngle) * 34;
      const my = p.y + Math.sin(p.muzzleAngle) * 34;
      ctx.fillStyle = now < p.muzzleUntil - 30 ? '#ffffff' : '#ffe066';
      ctx.fillRect(Math.round(mx) - 8, Math.round(my) - 8, 16, 16);
    }
    ctx.globalAlpha = 1;

    if (p.kind === 'boss') return; // boss: HP di bar besar atas arena

    // badge: avatar + nama (cache offscreen)
    this.drawBadge(p);

    // HP bar: selalu 5 segmen; tiap segmen = MAX_HP/5 HP, segmen terakhir bisa terisi sebagian
    const segs = CONFIG.HP_BAR_SEGMENTS;
    const segW = 12;
    const gap = 3;
    const total = segs * segW + (segs - 1) * gap;
    const bx = Math.round(p.x - total / 2);
    const by = Math.round(p.y - 44);
    const ratio = Math.max(0, p.hp / p.maxHp);
    const hpCol = ratio > 0.6 ? '#4ade4a' : ratio > 0.3 ? '#ffd23f' : '#ff4040';
    const filled = ratio * segs; // mis. 3.67 segmen
    ctx.fillStyle = '#0b0d1a';
    ctx.fillRect(bx - 3, by - 3, total + 6, 14);
    for (let i = 0; i < segs; i++) {
      const x = bx + i * (segW + gap);
      ctx.fillStyle = '#33384d';
      ctx.fillRect(x, by, segW, 8);
      const part = Math.max(0, Math.min(1, filled - i));
      if (part > 0) {
        ctx.fillStyle = hpCol;
        ctx.fillRect(x, by, Math.max(2, Math.round((segW * part) / 2) * 2), 8); // kelipatan 2px biar tetap pixel
      }
    }

    // meter overdrive (tipis, di bawah HP): penuh = laser siap
    if (p.power) {
      const f = p.power.fraction;
      const my = by + 11;
      ctx.fillStyle = '#0b0d1a';
      ctx.fillRect(bx - 3, my - 1, total + 6, 6);
      if (f > 0) {
        const ready = f >= 1;
        const blink = ready && Math.floor(now / 120) % 2 === 0;
        ctx.fillStyle = ready ? (blink ? '#ffffff' : '#ffe14d') : '#38e0ff';
        ctx.fillRect(bx, my, Math.max(2, Math.round((total * f) / 2) * 2), 4);
      }
    }

    // ammo pips kecil di bawah pesawat
    if (p.ammo > 0) {
      ctx.fillStyle = col.bullet;
      const n = Math.min(10, p.ammo);
      const ax = Math.round(p.x - (n * 6) / 2);
      for (let i = 0; i < n; i++) ctx.fillRect(ax + i * 6, Math.round(p.y + 36), 4, 6);
    }

    // label streak
    const lbl = p.streakLabel;
    if (lbl) {
      ctx.font = `26px ${LBL_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#000';
      ctx.strokeText(lbl, p.x, p.y + 44);
      ctx.fillStyle = p.streak >= 5 ? '#ffd23f' : '#ff8c1a';
      ctx.fillText(lbl, p.x, p.y + 44);
    }
  }

  drawBadge(p) {
    const avatar = p.isBot ? null : getAvatar(p.id);
    if (!p.badge || (avatar && !p.badgeFromAvatar)) {
      p.badge = buildBadge(p, avatar);
      p.badgeFromAvatar = !!avatar;
    }
    const b = p.badge;
    this.ctx.drawImage(b, Math.round(p.x - b.width / 2), Math.round(p.y - 50 - b.height));
  }

  drawBullet(b) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(Math.round(b.x), Math.round(b.y));
    ctx.rotate(b.angle + Math.PI / 2);
    if (b.big) ctx.scale(2, 1.6);
    ctx.fillStyle = TEAM_COLORS[b.team].bullet;
    ctx.fillRect(-2, -5, 4, 10);
    ctx.fillStyle = TEAM_COLORS[b.team].main;
    ctx.fillRect(-2, 5, 4, 6);
    ctx.restore();
  }

  // ---------------------------------------------------------------- HUD
  drawHud(game, now) {
    const ctx = this.ctx;
    const top = CONFIG.SAFE_TOP;
    const left = CONFIG.SAFE_LEFT;
    const right = W - CONFIG.SAFE_RIGHT;

    // panel
    ctx.fillStyle = 'rgba(5,8,20,0.78)';
    ctx.fillRect(left, top, right - left, 112);
    ctx.fillStyle = TEAM_COLORS.A.main;
    ctx.fillRect(left, top, 8, 112);
    ctx.fillStyle = TEAM_COLORS.B.main;
    ctx.fillRect(right - 8, top, 8, 112);

    ctx.textBaseline = 'top';
    // kubu A (kiri)
    ctx.textAlign = 'left';
    ctx.font = `18px ${HUD_FONT}`;
    ctx.fillStyle = TEAM_COLORS.A.light;
    ctx.fillText(game.tname('A'), left + 24, top + 14);
    ctx.font = `44px ${HUD_FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(String(game.scores.A), left + 24, top + 46);
    // kubu B (kanan)
    ctx.textAlign = 'right';
    ctx.font = `18px ${HUD_FONT}`;
    ctx.fillStyle = TEAM_COLORS.B.light;
    ctx.fillText(game.tname('B'), right - 24, top + 14);
    ctx.font = `44px ${HUD_FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(String(game.scores.B), right - 24, top + 46);

    // timer tengah
    const cx = (left + right) / 2;
    const r = game.round;
    const secs = Math.ceil(r.timeLeft / 1000);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0');
    const ss = String(secs % 60).padStart(2, '0');
    const hot = r.phase === 'sudden' || (r.phase === 'play' && secs <= 30);
    const pulse = hot && Math.floor(now / 250) % 2 === 0;
    ctx.textAlign = 'center';
    ctx.font = `16px ${HUD_FONT}`;
    ctx.fillStyle = '#9aa6c8';
    let sub;
    if (r.phase === 'end') sub = 'RONDE SELESAI';
    else if (game.mode === 'coop') {
      const c = game.coop;
      sub = c.phase === 'boss' ? 'CO-OP · LAWAN BOSS' : c.phase === 'bossIncoming' ? 'CO-OP · BOSS DATANG' : `CO-OP · GELOMBANG ${Math.max(1, c.wave)}`;
    } else sub = r.phase === 'sudden' ? 'PENENTUAN' : `RONDE ${r.number} · TARGET ${game.targetKills()}`;
    ctx.fillText(sub, cx, top + 14);
    ctx.font = `40px ${HUD_FONT}`;
    ctx.fillStyle = pulse ? '#ff4040' : hot ? '#ffd23f' : '#ffffff';
    ctx.fillText(r.phase === 'end' ? '--:--' : `${mm}:${ss}`, cx, top + 50);

    // progress bar skor
    const pw = right - left - 16;
    const total = Math.max(1, game.scores.A + game.scores.B);
    const aw = game.scores.A + game.scores.B === 0 ? pw / 2 : (pw * game.scores.A) / total;
    ctx.fillStyle = TEAM_COLORS.A.main;
    ctx.fillRect(left + 8, top + 104, aw, 8);
    ctx.fillStyle = TEAM_COLORS.B.main;
    ctx.fillRect(left + 8 + aw, top + 104, pw - aw, 8);

    // banner instruksi permanen
    const by = top + 122;
    ctx.fillStyle = 'rgba(255,210,63,0.95)';
    ctx.fillRect(left, by, right - left, 52);
    ctx.fillStyle = '#1a1206';
    ctx.font = `19px ${HUD_FONT}`;
    ctx.textBaseline = 'middle';
    // teks + hati pixel (emoji ❤ di font pixel terlalu kecil)
    // tiap 12 dtk, 4 dtk menampilkan legenda gift (kecil & statis — sesuai panduan TikTok)
    if (Math.floor(now / 4000) % 3 === 2) {
      this.drawGiftLegend(cx, by + 26, right - left - 30);
      this.drawThreat(game, cx, top);
      return this.drawHint(game, cx);
    }
    const t1 = game.mode === 'coop' ? 'KOMEN JOIN BUAT IKUT · TAP ' : 'KOMEN A / B BUAT IKUT · TAP ';
    const t2 = ' BUAT NEMBAK';
    const w1 = ctx.measureText(t1).width;
    const w2 = ctx.measureText(t2).width;
    const hs = 28;
    const sx0 = cx - (w1 + hs + w2) / 2;
    ctx.textAlign = 'left';
    ctx.fillText(t1, sx0, by + 28);
    ctx.drawImage(SPRITES.heart, Math.round(sx0 + w1), Math.round(by + 28 - hs * 3 / 7), hs, (hs * 6) / 7);
    ctx.fillText(t2, sx0 + w1 + hs, by + 28);
    ctx.textAlign = 'center';

    this.drawThreat(game, cx, top);
    this.drawHint(game, cx);
  }

  drawHint(game, cx) {
    // hint like tanpa pesawat
    if (!game.hint) return;
    const ctx = this.ctx;
    ctx.font = `30px ${LBL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const y = (CONFIG.ZONE_B.bottom + CONFIG.ZONE_A.top) / 2;
    const tw = ctx.measureText(game.hint.text).width + 40;
    ctx.fillStyle = 'rgba(5,8,20,0.85)';
    ctx.fillRect(cx - tw / 2, y - 22, tw, 44);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(game.hint.text, cx, y + 1);
  }

  /** Threat level co-op (DDA yang terlihat): pojok kanan atas arena. */
  drawThreat(game) {
    if (game.mode !== 'coop') return;
    const ctx = this.ctx;
    const lvl = game.coop.threat;
    const x = W - CONFIG.SAFE_RIGHT - 16;
    const y = CONFIG.ZONE_B.top + 14;
    for (let i = 5; i >= 1; i--) {
      ctx.fillStyle = i <= lvl ? (lvl >= 4 ? '#ff4040' : lvl >= 3 ? '#ffd23f' : '#4ade4a') : '#33384d';
      ctx.fillRect(x - (5 - i + 1) * 16, y + 2, 12, 16);
    }
    ctx.font = `14px ${HUD_FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#cfd6e6';
    ctx.fillText('ANCAMAN', x - 5 * 16 - 10, y + 4);
  }

  /** Bar HP boss besar di atas arena (3 segmen). */
  drawBossBar(game, now) {
    const b = game.coop.boss;
    if (!b || !game.planes.has(b.id)) return;
    const ctx = this.ctx;
    const left = CONFIG.SAFE_LEFT + 40;
    const right = W - CONFIG.SAFE_RIGHT - 40;
    const y = CONFIG.ZONE_B.top + 44;
    const w = right - left;
    const f = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = 'rgba(5,8,20,0.85)';
    ctx.fillRect(left - 6, y - 6, w + 12, 30);
    ctx.fillStyle = '#3a1020';
    ctx.fillRect(left, y, w, 18);
    ctx.fillStyle = Math.floor(now / 100) % 2 && now < b.flashUntil ? '#ffffff' : f > 2 / 3 ? '#ff4d5a' : f > 1 / 3 ? '#ff8c1a' : '#ff2040';
    ctx.fillRect(left, y, Math.round((w * f) / 4) * 4, 18);
    ctx.fillStyle = '#0b0d1a';
    ctx.fillRect(left + w / 3 - 2, y, 4, 18);
    ctx.fillRect(left + (2 * w) / 3 - 2, y, 4, 18);
    ctx.font = `16px ${HUD_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(`BOSS  ${Math.ceil(b.hp)} / ${b.maxHp}`, (left + right) / 2, y + 10);
  }

  drawSniperAim(p, now) {
    const t = p.target;
    if (!t) return;
    const ctx = this.ctx;
    const k = Math.min(1, (now - (p.chargeStart || now)) / (p.ai?.charge || 1500));
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.5 * k;
    ctx.strokeStyle = Math.floor(now / 80) % 2 ? '#ff2040' : '#ffffff';
    ctx.lineWidth = 2 + 2 * k;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.restore();
  }

  drawMissile(m) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255,200,120,0.5)';
    for (const tp of m.trail) ctx.fillRect(Math.round(tp.x) - 3, Math.round(tp.y) - 3, 6, 6);
    ctx.save();
    ctx.translate(Math.round(m.x), Math.round(m.y));
    ctx.rotate(m.angle);
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(-8, -3, 16, 6);
    ctx.fillStyle = '#ff4040';
    ctx.fillRect(6, -3, 4, 6);
    ctx.restore();
  }

  drawKillfeed(game, now) {
    const ctx = this.ctx;
    const right = W - CONFIG.SAFE_RIGHT - 8;
    let y = CONFIG.ZONE_B.bottom - 150;
    ctx.font = `26px ${LBL_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    for (const k of game.killfeed) {
      const fade = Math.min(1, (k.until - now) / 600);
      const killer = k.killerIsBot ? short(k.killer) : `@${short(k.killer)}`;
      const mid = k.victimIsBot === false ? ' ✈ ' : ' ✈💥 ';
      // korban penonton asli tidak disebut namanya, cukup "+1 POIN"
      const victim = k.victimIsBot === false ? '+1 POIN' : `${short(k.victim)}`;
      const w1 = ctx.measureText(killer).width;
      const w2 = ctx.measureText(mid).width;
      const w3 = ctx.measureText(victim).width;
      const tw = w1 + w2 + w3 + 24;
      const x = right - tw;
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(5,8,20,0.72)';
      ctx.fillRect(x, y - 18, tw, 36);
      ctx.fillStyle = TEAM_COLORS[k.killerTeam].light;
      ctx.fillText(killer, x + 12, y);
      ctx.fillStyle = '#fff';
      ctx.fillText(mid, x + 12 + w1, y);
      ctx.fillStyle = TEAM_COLORS[k.victimTeam].light;
      ctx.fillText(victim, x + 12 + w1 + w2, y);
      y += 40;
    }
    ctx.globalAlpha = 1;
  }

  /** Strip leaderboard horizontal di luar arena (antara banner instruksi dan arena). */
  drawTop3(game) {
    const ctx = this.ctx;
    const left = CONFIG.SAFE_LEFT;
    const right = W - CONFIG.SAFE_RIGHT;
    const y = CONFIG.SAFE_TOP + 182; // tepat di bawah banner instruksi
    const h = 44;
    const cy = y + h / 2;
    ctx.fillStyle = 'rgba(5,8,20,0.85)';
    ctx.fillRect(left, y, right - left, h);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `14px ${HUD_FONT}`;
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('TOP', left + 14, cy + 1);

    const top = game.topPlayers(3);
    const slotX = left + 74;
    const slotW = (right - left - 74) / 3;
    ctx.font = `28px ${LBL_FONT}`;
    if (!top.length) {
      ctx.fillStyle = '#7d88ad';
      ctx.fillText('belum ada poin — tap ❤ buat nembak!', slotX, cy);
    }
    top.forEach((p, i) => {
      const x = slotX + i * slotW;
      ctx.fillStyle = ['#ffd23f', '#d9dde8', '#d08a4a'][i];
      ctx.fillText(`${i + 1}.`, x, cy);
      const name = `@${short(p.uniqueId, 10)}`;
      ctx.fillStyle = TEAM_COLORS[p.team].light;
      ctx.fillText(name, x + 26, cy);
      ctx.fillStyle = '#fff';
      ctx.fillText(`${p.kills} poin`, x + 26 + ctx.measureText(name).width + 12, cy);
    });

    // antrian (kalau ada) ditaruh di pojok kanan strip
    const qa = game.queue.A.length;
    const qb = game.queue.B.length;
    if (qa || qb) {
      ctx.font = `22px ${LBL_FONT}`;
      ctx.fillStyle = '#cfd6e6';
      ctx.textAlign = 'right';
      ctx.fillText(`antrian A:${qa} B:${qb}`, right - 10, y + h + 14);
      ctx.textAlign = 'left';
    }
  }

  drawToasts(game, now) {
    const ctx = this.ctx;
    const cx = (CONFIG.SAFE_LEFT + W - CONFIG.SAFE_RIGHT) / 2;
    let y = CONFIG.ZONE_B.top + 205; // di bawah area pengumuman
    ctx.font = `28px ${LBL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of game.toasts) {
      const inA = Math.min(1, (now - t.born) / 150);
      const outA = Math.min(1, (t.until - now) / 300);
      const tw = ctx.measureText(t.text).width + 36;
      ctx.globalAlpha = Math.min(inA, outA);
      ctx.fillStyle = 'rgba(5,8,20,0.85)';
      ctx.fillRect(cx - tw / 2, y - 20, tw, 40);
      if (t.team) {
        ctx.fillStyle = TEAM_COLORS[t.team].main;
        ctx.fillRect(cx - tw / 2, y - 20, 6, 40);
      }
      ctx.fillStyle = t.team ? TEAM_COLORS[t.team].light : '#ffffff';
      ctx.fillText(t.text, cx, y + 1);
      y += 46;
    }
    ctx.globalAlpha = 1;
  }

  drawBanners(game, now) {
    const ctx = this.ctx;
    const cx = (CONFIG.SAFE_LEFT + W - CONFIG.SAFE_RIGHT) / 2;
    let y = CONFIG.SAFE_BOTTOM - 40;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of [...game.banners].reverse()) {
      ctx.globalAlpha = Math.min(1, (b.until - now) / 400);
      if (b.big) {
        const by = (CONFIG.ZONE_B.bottom + CONFIG.ZONE_A.top) / 2;
        ctx.fillStyle = 'rgba(160,0,20,0.85)';
        ctx.fillRect(CONFIG.SAFE_LEFT, by - 40, W - CONFIG.SAFE_LEFT - CONFIG.SAFE_RIGHT, 80);
        ctx.font = `26px ${HUD_FONT}`;
        ctx.fillStyle = '#fff';
        ctx.fillText(b.text, cx, by + 2);
        continue;
      }
      ctx.font = `30px ${LBL_FONT}`;
      const tw = ctx.measureText(b.text).width + 40;
      ctx.fillStyle = 'rgba(120,10,20,0.88)';
      ctx.fillRect(cx - tw / 2, y - 22, tw, 44);
      ctx.fillStyle = '#ffe1e1';
      ctx.fillText(b.text, cx, y + 1);
      y -= 52;
    }
    ctx.globalAlpha = 1;
  }

  drawCountdown(game, now) {
    const r = game.round;
    if (r.phase === 'end') return;
    const secs = Math.ceil(r.timeLeft / 1000);
    if (secs > 10 || secs <= 0) return;
    const ctx = this.ctx;
    const frac = (r.timeLeft % 1000) / 1000; // 1 → 0 dalam tiap detik
    const cx = (CONFIG.SAFE_LEFT + W - CONFIG.SAFE_RIGHT) / 2;
    const cy = (CONFIG.ZONE_B.bottom + CONFIG.ZONE_A.top) / 2;
    ctx.globalAlpha = 0.25 + 0.5 * frac;
    ctx.font = `${Math.round(160 + 60 * frac)}px ${HUD_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#000';
    ctx.strokeText(String(secs), cx, cy);
    ctx.fillStyle = r.phase === 'sudden' ? '#ff4040' : '#ffd23f';
    ctx.fillText(String(secs), cx, cy);
    ctx.globalAlpha = 1;
  }

  drawRoundEnd(game, now) {
    const ctx = this.ctx;
    const r = game.round;
    const left = CONFIG.SAFE_LEFT;
    const right = W - CONFIG.SAFE_RIGHT;
    const cx = (left + right) / 2;
    const y0 = CONFIG.ZONE_B.top + 30;

    ctx.fillStyle = 'rgba(3,5,14,0.86)';
    ctx.fillRect(0, CONFIG.SAFE_TOP + 180, W, CONFIG.SAFE_BOTTOM - CONFIG.SAFE_TOP - 180);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `26px ${HUD_FONT}`;
    ctx.fillStyle = '#9aa6c8';
    ctx.fillText(`RONDE ${r.number} SELESAI`, cx, y0 + 30);

    const title = r.winner ? `${game.tname(r.winner)} MENANG!` : 'SERI!';
    const col = r.winner ? TEAM_COLORS[r.winner] : { main: '#fff', light: '#fff' };
    const bounce = Math.sin(now / 160) * 6;
    ctx.font = `64px ${HUD_FONT}`;
    const maxW = right - left - 40;
    const tw = ctx.measureText(title).width;
    if (tw > maxW) ctx.font = `${Math.floor((64 * maxW) / tw)}px ${HUD_FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#000';
    ctx.strokeText(title, cx, y0 + 120 + bounce);
    ctx.fillStyle = col.main;
    ctx.fillText(title, cx, y0 + 120 + bounce);

    ctx.font = `44px ${HUD_FONT}`;
    ctx.fillStyle = TEAM_COLORS.A.light;
    ctx.textAlign = 'right';
    ctx.fillText(String(game.scores.A), cx - 40, y0 + 215);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('-', cx, y0 + 215);
    ctx.fillStyle = TEAM_COLORS.B.light;
    ctx.textAlign = 'left';
    ctx.fillText(String(game.scores.B), cx + 40, y0 + 215);
    ctx.textAlign = 'center';

    // tiga kartu: MVP / TOP TAPPER / TOP GIFTER
    const cards = [
      { title: '★ MVP', who: r.mvp, value: r.mvp && `${r.mvp.kills} POIN`, color: '#ffd23f' },
      { title: '❤ TAPPER', who: r.tapper, value: r.tapper && `${r.tapper.likes} LIKE`, color: '#ff6b9a' },
      { title: '🎁 GIFTER', who: r.gifter, value: r.gifter && `${r.gifter.coins} KOIN`, color: '#7fe0ff' },
    ];
    const gap = 18;
    const cw = (right - left - 40 - gap * 2) / 3;
    const cy = y0 + 300;
    cards.forEach((c, i) => {
      const x = left + 20 + i * (cw + gap);
      const mx = x + cw / 2;
      ctx.fillStyle = 'rgba(20,27,58,0.95)';
      ctx.fillRect(x, cy, cw, 300);
      ctx.fillStyle = c.color;
      ctx.fillRect(x, cy, cw, 6);
      ctx.font = `18px ${HUD_FONT}`;
      ctx.fillText(c.title, mx, cy + 36);
      if (!c.who) {
        ctx.font = `40px ${LBL_FONT}`;
        ctx.fillStyle = '#5d678c';
        ctx.fillText('—', mx, cy + 150);
        return;
      }
      this.drawAvatarCircle(c.who.userId, c.who.uniqueId, mx, cy + 130, 96, TEAM_COLORS[c.who.team]?.main || '#fff');
      ctx.font = `30px ${LBL_FONT}`;
      ctx.fillStyle = '#fff';
      ctx.fillText(`@${short(c.who.uniqueId, 11)}`, mx, cy + 212);
      ctx.font = `32px ${LBL_FONT}`;
      ctx.fillStyle = c.color;
      ctx.fillText(c.value, mx, cy + 254);
    });

    // rekor baru (sesi ini)
    let ly = cy + 350;
    ctx.font = `30px ${LBL_FONT}`;
    for (const rec of r.records || []) {
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(`🏅 REKOR BARU: @${short(rec.uniqueId, 14)} ${rec.kills} poin (sebelumnya ${rec.prev})`, cx, ly);
      ly += 40;
    }

    // pratinjau mode ronde berikutnya
    const nm = game.nextMode || game.mode;
    ctx.font = `20px ${HUD_FONT}`;
    ctx.fillStyle = nm === 'coop' ? TEAM_COLORS.A.light : '#ffd23f';
    ctx.fillText(nm === 'coop' ? 'BERIKUTNYA: CO-OP · SEMUA vs MESIN' : 'BERIKUTNYA: PVP · KUBU A vs KUBU B', cx, Math.max(ly + 20, cy + 420));

    const left_s = Math.max(0, Math.ceil((r.endUntil - now) / 1000));
    ctx.font = `20px ${HUD_FONT}`;
    ctx.fillStyle = '#9aa6c8';
    ctx.fillText(`Ronde baru dalam ${left_s}...`, cx, CONFIG.ZONE_A.bottom - 60);
  }

  drawAvatarCircle(userId, uniqueId, x, y, size, border) {
    const ctx = this.ctx;
    const av = getAvatar(userId);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#222842';
    ctx.fill();
    ctx.clip();
    if (av) ctx.drawImage(av, x - size / 2, y - size / 2, size, size);
    else {
      ctx.fillStyle = '#fff';
      ctx.font = `${Math.round(size * 0.45)}px ${HUD_FONT}`;
      ctx.fillText((uniqueId[0] || '?').toUpperCase(), x, y + 4);
    }
    ctx.restore();
    ctx.lineWidth = 6;
    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawOffline() {
    const ctx = this.ctx;
    ctx.fillStyle = '#ff4040';
    ctx.fillRect(W - CONFIG.SAFE_RIGHT - 20, CONFIG.SAFE_TOP - 24, 12, 12);
  }

  drawLaser(p, t, now) {
    const ctx = this.ctx;
    const col = TEAM_COLORS[p.team];
    const left = (p.laserUntil - now) / CONFIG.LASER_DURATION_MS; // 1 → 0
    const flick = 0.75 + 0.25 * Math.sin(now / 25);
    const ang = Math.atan2(t.y - p.y, t.x - p.x);
    const sx = p.x + Math.cos(ang) * 30;
    const sy = p.y + Math.sin(ang) * 30;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.globalAlpha = 0.35 * flick;
    ctx.strokeStyle = col.main;
    ctx.lineWidth = 22 * (0.6 + 0.4 * left);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = col.light;
    ctx.lineWidth = 9 * flick;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    // titik impact
    const r = 14 + 6 * Math.sin(now / 40);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(t.x - r / 2), Math.round(t.y - r / 2), r, r);
    ctx.restore();
  }

  drawAnnouncer(game, now) {
    const a = game.announcer.current;
    if (!a) return;
    const ctx = this.ctx;
    const cx = (CONFIG.SAFE_LEFT + W - CONFIG.SAFE_RIGHT) / 2;
    // di bawah bar boss & indikator ancaman (baris atas arena)
    const y = CONFIG.ZONE_B.top + 125;
    const t = now - a.start;
    const inK = Math.min(1, t / 160);
    const outK = Math.min(1, (a.until - now) / 250);
    const scale = 0.6 + 0.4 * easeOutBack(inK);
    const col = a.team ? TEAM_COLORS[a.team] : { main: '#ffd23f', light: '#fff3b0' };
    ctx.save();
    ctx.globalAlpha = outK;
    ctx.translate(cx, y);
    ctx.scale(scale, scale);
    ctx.font = `30px ${HUD_FONT}`;
    const maxW = W - CONFIG.SAFE_LEFT - CONFIG.SAFE_RIGHT - 60;
    let tw = ctx.measureText(a.text).width;
    if (tw > maxW) {
      ctx.font = `${Math.floor((30 * maxW) / tw)}px ${HUD_FONT}`;
      tw = maxW;
    }
    ctx.fillStyle = 'rgba(5,8,20,0.88)';
    ctx.fillRect(-tw / 2 - 26, -36, tw + 52, 72);
    ctx.fillStyle = col.main;
    ctx.fillRect(-tw / 2 - 26, -36, tw + 52, 6);
    ctx.fillRect(-tw / 2 - 26, 30, tw + 52, 6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#000';
    ctx.strokeText(a.text, 0, 2);
    ctx.fillStyle = col.light;
    ctx.fillText(a.text, 0, 2);
    ctx.restore();
  }

  drawDemo(now) {
    // TikTok belum/terputus: game tetap jalan (bot), beri tanda kecil untuk host
    const ctx = this.ctx;
    ctx.font = `14px ${HUD_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = Math.floor(now / 800) % 2 ? '#ff8c8c' : '#ffd0d0';
    ctx.fillText('● DEMO · TIKTOK OFFLINE', CONFIG.SAFE_LEFT, CONFIG.SAFE_TOP - 24);
  }

  drawAudioLocked(now) {
    // Hanya muncul di browser biasa (autoplay diblokir). Di OBS audio langsung aktif.
    if (Math.floor(now / 600) % 2) return;
    const ctx = this.ctx;
    ctx.font = `16px ${HUD_FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('🔇 KLIK UNTUK SUARA', W - CONFIG.SAFE_RIGHT - 30, CONFIG.SAFE_TOP - 40);
  }

  drawFps(game) {
    const ctx = this.ctx;
    ctx.font = `16px ${HUD_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#0f0';
    ctx.fillText(
      `${this.fps.toFixed(0)} fps · ${game.planes.size} pesawat · ${game.bullets.length} peluru`,
      CONFIG.SAFE_LEFT,
      CONFIG.SAFE_TOP - 40,
    );
  }
}

// ---------------------------------------------------------------- badge cache
const AV = 44;
function buildBadge(p, avatar) {
  const col = TEAM_COLORS[p.team];
  // bot tanpa "@" + label CPU, supaya tidak terlihat seperti akun penonton (interaksi palsu)
  const name = p.isBot ? `${short(p.uniqueId)} · CPU` : `@${short(p.uniqueId)}`;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `26px ${LBL_FONT}`;
  g.font = font;
  const tw = Math.ceil(g.measureText(name).width) + 10;
  c.width = Math.max(AV + 8, tw);
  c.height = AV + 8 + 24;
  const cx = c.width / 2;
  const cy = AV / 2 + 4;

  // avatar bulat
  g.save();
  g.beginPath();
  g.arc(cx, cy, AV / 2, 0, Math.PI * 2);
  g.closePath();
  g.fillStyle = '#1b2036';
  g.fill();
  g.clip();
  if (avatar) {
    g.drawImage(avatar, cx - AV / 2, cy - AV / 2, AV, AV);
  } else if (p.isBot) {
    g.imageSmoothingEnabled = false;
    g.drawImage(SPRITES.bot, cx - AV / 2 + 4, cy - AV / 2 + 4, AV - 8, AV - 8);
  } else {
    // fallback: kotak pixel + huruf pertama
    g.fillStyle = col.dark;
    g.fillRect(cx - AV / 2, cy - AV / 2, AV, AV);
    g.fillStyle = '#fff';
    g.font = `22px ${HUD_FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText((p.uniqueId[0] || '?').toUpperCase(), cx + 1, cy + 2);
  }
  g.restore();
  g.lineWidth = 4;
  g.strokeStyle = col.main;
  g.beginPath();
  g.arc(cx, cy, AV / 2, 0, Math.PI * 2);
  g.stroke();

  // username dengan outline hitam
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.lineJoin = 'round';
  g.lineWidth = 5;
  g.strokeStyle = '#000';
  g.strokeText(name, cx, AV + 4);
  g.fillStyle = p.isBot ? '#b8c0d4' : '#fff';
  g.fillText(name, cx, AV + 4);
  return c;
}

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
