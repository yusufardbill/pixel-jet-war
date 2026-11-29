// Semua gambar ke canvas. Sprite pixel di-scale tanpa smoothing; teks & avatar resolusi penuh.
import { CONFIG, TEAM_COLORS } from './config.js';
import { SPRITES } from './sprites.js';
import { getAvatar } from './avatars.js';
import { short } from './game.js';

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
      g.fillText(`ZONA ${teamName(team)}`, CONFIG.SAFE_LEFT + 16, z.top + 14);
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
    for (const p of game.planes.values()) this.drawPlane(p, now);
    for (const e of game.explosions) {
      const f = Math.min(5, e.frame(now));
      const size = 24 * PX * 1.2 * e.scale;
      ctx.drawImage(SPRITES.explosion[f], Math.round(e.x - size / 2), Math.round(e.y - size / 2), size, size);
    }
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
    this.drawToasts(game, now);
    this.drawBanners(game, now);
    this.drawCountdown(game, now);
    if (game.round.phase === 'end') this.drawRoundEnd(game, now);
    if (info.offline) this.drawOffline();
    if (info.audioLocked) this.drawAudioLocked(now);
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
  drawJet(team, x, y, angle, scale, flash, now, alt) {
    const ctx = this.ctx;
    const img = flash ? SPRITES[`jet${team}Flash`] : alt ? SPRITES[`jet${team}Alt`] : SPRITES[`jet${team}`];
    const size = 16 * PX * scale;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(angle + Math.PI / 2); // sprite menghadap atas
    ctx.drawImage(img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  drawPlane(p, now) {
    const ctx = this.ctx;
    const col = TEAM_COLORS[p.team];
    const shield = now < p.shieldUntil;
    const flash = now < p.flashUntil;
    const scale = 0.4 + 0.6 * easeOutBack(p.spawnAnim);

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
    this.drawJet(p.team, p.x, p.y, p.angle, scale, flash, now, Math.floor(now / 80) % 2 === 0);

    // muzzle flash 2 frame
    if (now < p.muzzleUntil) {
      const mx = p.x + Math.cos(p.muzzleAngle) * 34;
      const my = p.y + Math.sin(p.muzzleAngle) * 34;
      ctx.fillStyle = now < p.muzzleUntil - 30 ? '#ffffff' : '#ffe066';
      ctx.fillRect(Math.round(mx) - 8, Math.round(my) - 8, 16, 16);
    }
    ctx.globalAlpha = 1;

    // badge: avatar + nama (cache offscreen)
    this.drawBadge(p);

    // HP bar: selalu 5 segmen; tiap segmen = MAX_HP/5 HP, segmen terakhir bisa terisi sebagian
    const segs = CONFIG.HP_BAR_SEGMENTS;
    const segW = 12;
    const gap = 3;
    const total = segs * segW + (segs - 1) * gap;
    const bx = Math.round(p.x - total / 2);
    const by = Math.round(p.y - 44);
    const ratio = Math.max(0, p.hp / CONFIG.MAX_HP);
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
    ctx.fillText(CONFIG.TEAM_A_NAME, left + 24, top + 14);
    ctx.font = `44px ${HUD_FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(String(game.scores.A), left + 24, top + 46);
    // kubu B (kanan)
    ctx.textAlign = 'right';
    ctx.font = `18px ${HUD_FONT}`;
    ctx.fillStyle = TEAM_COLORS.B.light;
    ctx.fillText(CONFIG.TEAM_B_NAME, right - 24, top + 14);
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
    const sub = r.phase === 'sudden' ? 'SUDDEN DEATH' : r.phase === 'end' ? 'RONDE SELESAI' : `RONDE ${r.number} · TARGET ${game.targetKills()}`;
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
    const t1 = 'KOMEN A / B BUAT IKUT · TAP ';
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

    // hint like tanpa pesawat
    if (game.hint) {
      ctx.font = `30px ${LBL_FONT}`;
      ctx.textBaseline = 'middle';
      const y = (CONFIG.ZONE_B.bottom + CONFIG.ZONE_A.top) / 2;
      const tw = ctx.measureText(game.hint.text).width + 40;
      ctx.fillStyle = 'rgba(5,8,20,0.85)';
      ctx.fillRect(cx - tw / 2, y - 22, tw, 44);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(game.hint.text, cx, y + 1);
    }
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
      const killer = `@${short(k.killer)}`;
      const mid = ' ✈💥 ';
      const victim = `@${short(k.victim)}`;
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
      ctx.fillText('belum ada kill — tap ❤ buat nembak!', slotX, cy);
    }
    top.forEach((p, i) => {
      const x = slotX + i * slotW;
      ctx.fillStyle = ['#ffd23f', '#d9dde8', '#d08a4a'][i];
      ctx.fillText(`${i + 1}.`, x, cy);
      const name = `@${short(p.uniqueId, 10)}`;
      ctx.fillStyle = TEAM_COLORS[p.team].light;
      ctx.fillText(name, x + 26, cy);
      ctx.fillStyle = '#fff';
      ctx.fillText(`${p.kills} kill`, x + 26 + ctx.measureText(name).width + 12, cy);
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
    let y = CONFIG.ZONE_B.top + 70;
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
    const y0 = CONFIG.ZONE_B.top + 40;

    ctx.fillStyle = 'rgba(3,5,14,0.82)';
    ctx.fillRect(0, CONFIG.SAFE_TOP + 180, W, CONFIG.SAFE_BOTTOM - CONFIG.SAFE_TOP - 180);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `28px ${HUD_FONT}`;
    ctx.fillStyle = '#9aa6c8';
    ctx.fillText(`RONDE ${r.number} SELESAI`, cx, y0 + 40);

    const title = r.winner ? `${teamName(r.winner)} MENANG!` : 'SERI!';
    const col = r.winner ? TEAM_COLORS[r.winner] : { main: '#fff', light: '#fff' };
    const bounce = Math.sin(now / 160) * 6;
    ctx.font = `64px ${HUD_FONT}`;
    const maxW = right - left - 40;
    const tw = ctx.measureText(title).width;
    if (tw > maxW) ctx.font = `${Math.floor((64 * maxW) / tw)}px ${HUD_FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#000';
    ctx.strokeText(title, cx, y0 + 150 + bounce);
    ctx.fillStyle = col.main;
    ctx.fillText(title, cx, y0 + 150 + bounce);

    ctx.font = `48px ${HUD_FONT}`;
    ctx.fillStyle = TEAM_COLORS.A.light;
    ctx.textAlign = 'right';
    ctx.fillText(String(game.scores.A), cx - 40, y0 + 260);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText('-', cx, y0 + 260);
    ctx.fillStyle = TEAM_COLORS.B.light;
    ctx.textAlign = 'left';
    ctx.fillText(String(game.scores.B), cx + 40, y0 + 260);
    ctx.textAlign = 'center';

    const mvp = r.mvp;
    if (mvp) {
      ctx.font = `30px ${HUD_FONT}`;
      ctx.fillStyle = '#ffd23f';
      ctx.fillText('★ MVP ★', cx, y0 + 380);
      const av = getAvatar(mvp.userId);
      const size = 140;
      const ay = y0 + 470;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, ay, size / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = '#222842';
      ctx.fill();
      ctx.clip();
      if (av) ctx.drawImage(av, cx - size / 2, ay - size / 2, size, size);
      else {
        ctx.fillStyle = '#fff';
        ctx.font = `64px ${HUD_FONT}`;
        ctx.fillText((mvp.uniqueId[0] || '?').toUpperCase(), cx, ay + 4);
      }
      ctx.restore();
      ctx.lineWidth = 8;
      ctx.strokeStyle = TEAM_COLORS[mvp.team]?.main || '#fff';
      ctx.beginPath();
      ctx.arc(cx, ay, size / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = `44px ${LBL_FONT}`;
      ctx.fillStyle = '#fff';
      ctx.fillText(`@${short(mvp.uniqueId, 16)}`, cx, ay + 110);
      ctx.font = `36px ${LBL_FONT}`;
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(`${mvp.kills} KILL`, cx, ay + 150);
    }

    const left_s = Math.max(0, Math.ceil((r.endUntil - now) / 1000));
    ctx.font = `20px ${HUD_FONT}`;
    ctx.fillStyle = '#9aa6c8';
    ctx.fillText(`Ronde baru dalam ${left_s}...`, cx, CONFIG.ZONE_A.bottom - 60);
  }

  drawOffline() {
    const ctx = this.ctx;
    ctx.fillStyle = '#ff4040';
    ctx.fillRect(W - CONFIG.SAFE_RIGHT - 20, CONFIG.SAFE_TOP - 24, 12, 12);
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
  const name = `@${short(p.uniqueId)}`;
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
