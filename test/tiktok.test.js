// Normalisasi event TikTok mentah. Sampel diambil dari live asli (field disederhanakan).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractUser, extractComment, extractLikeCount } from '../server/tiktok.js';
import { parseComment } from '../server/commands.js';

const liveChat = {
  common: { method: 'WebcastChatMessage', msgId: '7713423309354437394' },
  user: {
    id: '7552332450216739841',
    nickname: 'hasna',
    displayId: 'akucintalunara',
    avatarThumb: { urlList: ['https://p16-common-sign.tiktokcdn.com/tos-alisg-avt-0068/abc'] },
  },
  content: 'A',
};

test('skema live asli: id / displayId / avatarThumb.urlList / content', () => {
  assert.deepEqual(extractUser(liveChat), {
    userId: '7552332450216739841',
    uniqueId: 'akucintalunara',
    nickname: 'hasna',
    avatarUrl: 'https://p16-common-sign.tiktokcdn.com/tos-alisg-avt-0068/abc',
  });
  assert.equal(extractComment(liveChat), 'A');
  assert.deepEqual(parseComment(extractComment(liveChat)), { type: 'join', team: 'A' });
});

test('skema library v2: userId / uniqueId / profilePicture.url / comment', () => {
  const ev = { user: { userId: '1', uniqueId: 'budi', nickname: 'Budi', profilePicture: { url: ['https://x/y.jpg'] } }, comment: 'join b' };
  assert.deepEqual(extractUser(ev), { userId: '1', uniqueId: 'budi', nickname: 'Budi', avatarUrl: 'https://x/y.jpg' });
  assert.equal(extractComment(ev), 'join b');
});

test('jumlah like: likeCount atau count, minimal 1', () => {
  assert.equal(extractLikeCount({ likeCount: 15 }), 15);
  assert.equal(extractLikeCount({ count: 7 }), 7);
  assert.equal(extractLikeCount({}), 1);
  assert.equal(extractLikeCount({ likeCount: 0 }), 1);
});
