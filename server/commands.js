// Parser komen → command. Exact match setelah normalisasi (TRD §3.1).

/**
 * lowercase → trim → hapus emoji & tanda baca → rapikan spasi
 * @param {string} text
 */
export function normalizeComment(text) {
  if (typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .normalize('NFKC')
    // keep only letters, digits, whitespace (unicode-aware); everything else (emoji, punctuation) → space
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const COMMANDS = new Map([
  ['a', 'A'],
  ['join a', 'A'],
  ['gabung a', 'A'],
  ['b', 'B'],
  ['join b', 'B'],
  ['gabung b', 'B'],
  ['join', 'AUTO'],
  ['gabung', 'AUTO'],
]);

/**
 * @param {string} comment
 * @returns {{ type: 'join', team: 'A'|'B'|'AUTO' } | null}
 */
export function parseComment(comment) {
  const team = COMMANDS.get(normalizeComment(comment));
  return team ? { type: 'join', team } : null;
}
