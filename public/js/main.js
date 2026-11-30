// Bootstrap: socket client + game loop fixed timestep 60 Hz.
import { CONFIG } from './config.js';
import { buildSprites } from './sprites.js';
import { Game } from './game.js';
import { Renderer } from './render.js';
import { audio } from './audio.js';
import { createBrowserVoice, listVoices } from './voice.js';
import { Host } from './host.js';

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const token = params.get('token') || '';

buildSprites();
const canvas = document.getElementById('game');
const game = new Game();
let renderer = new Renderer(canvas);

// Audio: OBS (CEF) mengizinkan autoplay; di browser biasa perlu 1 klik / tombol.
audio.init();
game.onSound = (name, data) => audio.play(name, data);

// Komentator suara (Web Speech API, gratis). Diatur dari Admin → kartu "Komentator".
// Host karakter (PixelByte) di pojok layar; mulutnya ikut suara komentator.
const host = new Host();
const voice = createBrowserVoice({
  onDuck: (on) => audio.setVoiceDuck(on),
  onTalk: (e) => {
    if (e.type === 'start') host.speakStart(e.text, e.rate);
    else if (e.type === 'boundary') host.boundary(e.charIndex);
    else host.speakEnd();
  },
});
game.onVoice = (type, data) => {
  voice.announcer.mode = game.mode;
  if (type === 'newRound') return voice.announcer.newRound();
  voice.announcer.event(type, data);
};
// Halaman ber-token: server yang memilih lagu berikutnya (state admin tetap sinkron).
audio.onEnded = (track) => (canPersist && online ? socket.emit('audio:ended', track) : audio.nextTrack());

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
socket.on('audio:state', (s) => {
  audio.setState(s);
  voice.apply({
    enabled: s.voiceEnabled,
    greetViewers: s.voiceGreet,
    volume: s.voiceVolume,
    rate: s.voiceRate,
    pitch: s.voicePitch,
    voiceName: s.voiceName,
  });
  host.apply({ enabled: s.hostEnabled, pos: s.hostPos, scale: s.hostScale, subtitle: s.hostSubtitle });
});
socket.on('voice:test', (text) => voice.test(text));
const reportVoices = () => socket.emit('voice:voices', listVoices());
if (voice.supported) speechSynthesis.addEventListener?.('voiceschanged', reportVoices);
socket.on('connect', () => setTimeout(reportVoices, 500));
let liveLinked = true; // anggap tersambung sampai server bilang tidak (hindari kedip DEMO saat load)
socket.on('server:link', (s) => (liveLinked = !!s?.live));
socket.on('gift:icons', (icons) => renderer.setGiftIcons(icons));
socket.on('audio:test', (name) => audio.play(name, { team: Math.random() < 0.5 ? 'A' : 'B', secs: 5, winner: 'A' }));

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
  voice.announcer.update();
  renderer.draw(game, { dt, offline: !online, audioLocked: audio.locked, demo: CONFIG.SHOW_DEMO_TAG && online && !liveLinked, host });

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
window.__renderer = renderer;
window.__audio = audio;
window.__host = host;
