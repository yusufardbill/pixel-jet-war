// Bootstrap: socket client + game loop fixed timestep 60 Hz.
import { CONFIG } from './config.js';
import { buildSprites } from './sprites.js';
import { Game } from './game.js';
import { Renderer } from './render.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const token = params.get('token') || '';

buildSprites();
const canvas = document.getElementById('game');
const game = new Game();
let renderer = new Renderer(canvas);

// Font pixel mungkin belum termuat saat bootstrap → rebuild bg & label setelah siap.
document.fonts?.ready.then(() => {
  renderer.bg = renderer.buildBackground();
  for (const p of game.planes.values()) p.badge = null;
});

// ---------------------------------------------------------------- socket
// eslint-disable-next-line no-undef
const socket = io({ auth: { role: 'game', token } });
let online = false;
let canPersist = false;
let helloDone = false;

socket.on('connect', () => {
  online = true;
  socket.emit('game:hello', (res) => {
    canPersist = !!res?.canPersist;
    if (!helloDone && res?.snapshot) {
      try {
        game.restore(res.snapshot);
      } catch (e) {
        console.warn('restore gagal', e);
      }
    }
    helloDone = true;
  });
});
socket.on('disconnect', () => (online = false));
socket.on('game:event', (ev) => game.push(ev));

game.onRoundEnd = (summary) => {
  if (canPersist) socket.emit('game:roundEnd', summary);
};

setInterval(() => {
  if (canPersist && online && helloDone) socket.emit('game:snapshot', game.snapshot());
}, CONFIG.SNAPSHOT_INTERVAL_MS);

// ---------------------------------------------------------------- loop
let last = performance.now();
let acc = 0;
let fpsFrames = 0;
let fpsT = last;

function frame(t) {
  let dt = (t - last) / 1000;
  last = t;
  if (dt > 0.25) dt = 0.25; // tab sempat di-background
  acc += dt;
  while (acc >= STEP) {
    game.tick(STEP);
    acc -= STEP;
  }
  renderer.draw(game, { dt, offline: !online });

  fpsFrames++;
  if (t - fpsT >= 500) {
    renderer.fps = (fpsFrames * 1000) / (t - fpsT);
    fpsFrames = 0;
    fpsT = t;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// debug di console
window.__game = game;
