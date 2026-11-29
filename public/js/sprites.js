// Sprite pixel dibuat dari peta karakter → offscreen canvas kecil, lalu digambar 4× tanpa smoothing.
import { TEAM_COLORS } from './config.js';

// Jet 16×16, hidung menghadap ATAS.
const JET = [
  '.......KK.......',
  '......KWWK......',
  '......KWWK......',
  '.....KLMMLK.....',
  '.....KMMMMK.....',
  '....KDMMMMDK....',
  '..KKDMMMMMMDKK..',
  '.KLMMMMMMMMMMLK.',
  'KLMMMMMMMMMMMMLK',
  'KDDDDKMMMMKDDDDK',
  '.KKKK.KMMK.KKKK.',
  '......KMMK......',
  '.....KDMMDK.....',
  '....KLMKKMLK....',
  '....KKK..KKK....',
  '.....F....F.....',
];

const BOT_FACE = [
  '...KKKKKK...',
  '..KSSSSSSK..',
  '.KSSSSSSSSK.',
  '.KSCCSSCCSK.',
  '.KSCCSSCCSK.',
  '.KSSSSSSSSK.',
  '.KSSKKKKSSK.',
  '.KSSSSSSSSK.',
  '..KSSSSSSK..',
  '...KKKKKK...',
  '....K..K....',
  '...KK..KK...',
];

function paint(map, palette) {
  const h = map.length;
  const w = map[0].length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const col = palette[map[y][x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

function whiteVersion(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

export const SPRITES = {};

export function buildSprites() {
  for (const team of ['A', 'B']) {
    const t = TEAM_COLORS[team];
    const pal = { K: '#0b0d1a', M: t.main, L: t.light, D: t.dark, W: '#e8fbff', F: '#ffb02e' };
    const jet = paint(JET, pal);
    SPRITES[`jet${team}`] = jet;
    SPRITES[`jet${team}Flash`] = whiteVersion(jet);
    // frame api knalpot alternatif
    const pal2 = { ...pal, F: '#ff5a1f' };
    SPRITES[`jet${team}Alt`] = paint(JET, pal2);
  }
  SPRITES.heart = paint(
    ['.RR.RR.', 'RWRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'],
    { R: '#ff2e55', W: '#ffd0da' },
  );
  SPRITES.bot = paint(BOT_FACE, { K: '#0b0d1a', S: '#9aa6b8', C: '#46ffd2' });

  // Ledakan 6 frame, 24×24 px logis — lingkaran pixel yang membesar lalu pecah.
  SPRITES.explosion = [];
  const colors = ['#fff6c2', '#ffd23f', '#ff8c1a', '#e8431b', '#7a2a1a', '#3a2a2a'];
  for (let f = 0; f < 6; f++) {
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 24;
    const g = c.getContext('2d');
    const r = 3 + f * 2;
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 24; x++) {
        const d = Math.hypot(x - 11.5, y - 11.5);
        if (d > r) continue;
        // makin akhir frame makin bolong
        const noise = ((x * 7 + y * 13 + f * 5) % 9) / 9;
        if (f >= 3 && noise < (f - 2) * 0.22) continue;
        const band = Math.min(5, Math.floor((d / r) * 3) + Math.floor(f / 2));
        g.fillStyle = colors[band];
        g.fillRect(x, y, 1, 1);
      }
    }
    SPRITES.explosion.push(c);
  }

  // Tile awan & ombak untuk dekorasi latar.
  SPRITES.cloud = paint(
    [
      '....WWWW........',
      '..WWWWWWWW..WW..',
      '.WWWWWWWWWWWWWW.',
      'WWWWWWWWWWWWWWWW',
      '.SSSSSSSSSSSSSS.',
    ],
    { W: 'rgba(255,255,255,0.10)', S: 'rgba(255,255,255,0.05)' },
  );
}
