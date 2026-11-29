// Tes manual jalur event: node test/e2e.manual.mjs <port> <token>  (server harus jalan)
import { io } from 'socket.io-client';
const [port = 3000, token = ''] = process.argv.slice(2);
const url = `http://localhost:${port}`;
const got = [];
const game = io(url, { auth: { role: 'game' } });
await new Promise((r) => game.on('connect', r));
game.on('game:event', (e) => got.push(e));

const bad = io(url, { auth: { role: 'sim', token: 'salah' } });
const badErr = await new Promise((r) => bad.on('connect_error', (e) => r(e.message)));

const sim = io(url, { auth: { role: 'sim', token } });
await new Promise((r) => sim.on('connect', r));
const t0 = Date.now();
for (const c of ['A!', 'join b', 'a mantap bang', 'JOIN', 'gabung a']) sim.emit('sim:chat', { uniqueId: 'e2e', comment: c });
sim.emit('sim:like', { uniqueId: 'e2e', count: 15 });
await new Promise((r) => setTimeout(r, 300));
console.log('sim dengan token salah ditolak:', badErr);
console.log('event diterima game:', got.map((e) => `${e.type}:${e.team ?? e.count}`).join(', '));
console.log('latensi kasar <300ms:', Date.now() - t0, 'ms total');
process.exit(got.length === 5 ? 0 : 1);
