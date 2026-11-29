// Loader + cache avatar per userId (LRU), timeout 3 detik → fallback huruf.
const MAX = 500;
const TIMEOUT_MS = 3000;
const cache = new Map(); // userId → { img, status: 'loading'|'ok'|'fail' }

function tryLoad(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    const t = setTimeout(() => {
      img.src = '';
      reject(new Error('timeout'));
    }, TIMEOUT_MS);
    img.onload = () => {
      clearTimeout(t);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(t);
      reject(new Error('error'));
    };
    img.src = url;
  });
}

/** Mulai muat avatar (idempotent). Urutan: URL langsung → proxy server → fallback. */
export function requestAvatar(userId, url) {
  if (!userId) return;
  const hit = cache.get(userId);
  if (hit && (hit.status !== 'fail' || !url || hit.url === url)) {
    cache.delete(userId);
    cache.set(userId, hit);
    return;
  }
  const entry = { img: null, status: 'loading', url };
  cache.set(userId, entry);
  if (cache.size > MAX) cache.delete(cache.keys().next().value);
  if (!url) {
    entry.status = 'fail';
    return;
  }
  const proxy = `/avatar/${encodeURIComponent(userId)}`;
  tryLoad(url)
    .catch(() => (url === proxy ? Promise.reject() : tryLoad(proxy)))
    .then((img) => {
      entry.img = img;
      entry.status = 'ok';
    })
    .catch(() => {
      entry.status = 'fail';
    });
}

/** @returns {HTMLImageElement|null} */
export function getAvatar(userId) {
  const e = cache.get(userId);
  return e && e.status === 'ok' ? e.img : null;
}
