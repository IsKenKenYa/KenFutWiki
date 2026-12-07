import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isAllowedVideoIframeSrc,
  isDirectVideoUrl,
  resolveVideoEmbed,
} from './videoEmbed.ts';

test('isDirectVideoUrl detects static and remote video files', () => {
  assert.equal(isDirectVideoUrl('/static-file/kb1/demo.mp4'), true);
  assert.equal(
    isDirectVideoUrl('https://cdn.example.test/clip.webm?v=1'),
    true,
  );
  assert.equal(isDirectVideoUrl('https://cdn.example.test/photo.png'), false);
  assert.equal(isDirectVideoUrl('javascript:alert(1)'), false);
});

test('isAllowedVideoIframeSrc allows only trusted video hosts', () => {
  assert.equal(
    isAllowedVideoIframeSrc(
      'https://player.bilibili.com/player.html?bvid=BV1xx',
    ),
    true,
  );
  assert.equal(
    isAllowedVideoIframeSrc(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ),
    true,
  );
  assert.equal(
    isAllowedVideoIframeSrc('https://evil.example.test/embed'),
    false,
  );
  assert.equal(isAllowedVideoIframeSrc('javascript:alert(1)'), false);
});

test('resolveVideoEmbed converts platform pages into safe embed URLs', () => {
  assert.deepEqual(resolveVideoEmbed('/static-file/kb1/intro.mp4'), {
    kind: 'video',
    src: '/static-file/kb1/intro.mp4',
  });
  assert.deepEqual(
    resolveVideoEmbed(
      'https://www.bilibili.com/video/BV1Ab411c7De/?spm_id_from=1',
    ),
    {
      kind: 'iframe',
      src: 'https://player.bilibili.com/player.html?bvid=BV1Ab411c7De&high_quality=1&danmaku=0',
    },
  );
  assert.deepEqual(resolveVideoEmbed('https://youtu.be/abc123XYZ'), {
    kind: 'iframe',
    src: 'https://www.youtube-nocookie.com/embed/abc123XYZ',
  });
  assert.deepEqual(resolveVideoEmbed('https://vimeo.com/123456789'), {
    kind: 'iframe',
    src: 'https://player.vimeo.com/video/123456789',
  });
  assert.equal(resolveVideoEmbed('https://example.test/article'), null);
});
