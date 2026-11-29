import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseComment, normalizeComment } from '../server/commands.js';

const cases = [
  ['a', 'A'],
  ['A', 'A'],
  ['A!', 'A'],
  ['  a  ', 'A'],
  ['a🔥', 'A'],
  ['join a', 'A'],
  ['JOIN   A', 'A'],
  ['join-a', 'A'],
  ['gabung a', 'A'],
  ['b', 'B'],
  ['B!!!', 'B'],
  ['join b', 'B'],
  ['Gabung B 💪', 'B'],
  ['join', 'AUTO'],
  ['JOIN!', 'AUTO'],
  ['gabung', 'AUTO'],
  ['a mantap bang', null],
  ['ayo join', null],
  ['join c', null],
  ['ab', null],
  ['', null],
  ['🔥🔥', null],
  ['abc', null],
];

for (const [input, expected] of cases) {
  test(`parseComment(${JSON.stringify(input)}) → ${expected}`, () => {
    const res = parseComment(input);
    if (expected === null) assert.equal(res, null);
    else assert.deepEqual(res, { type: 'join', team: expected });
  });
}

test('normalizeComment handles non-string', () => {
  assert.equal(normalizeComment(undefined), '');
  assert.equal(normalizeComment(42), '');
});
