import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveArticleDetailStyle, resolveSiteStyle } from './themeStyle.ts';

test('resolveSiteStyle returns defaults when unset', () => {
  assert.deepEqual(resolveSiteStyle(undefined), {
    blogListStyle: 'cards',
    blogDetailStyle: 'clean',
    docStyle: 'classic',
    contentDistinction: 'balanced',
  });
  assert.deepEqual(resolveSiteStyle(null), {
    blogListStyle: 'cards',
    blogDetailStyle: 'clean',
    docStyle: 'classic',
    contentDistinction: 'balanced',
  });
});

test('resolveSiteStyle preserves valid presets', () => {
  assert.deepEqual(
    resolveSiteStyle({
      blog_list_style: 'editorial',
      blog_detail_style: 'with_toc',
      doc_style: 'modern',
      content_distinction: 'unified',
    }),
    {
      blogListStyle: 'editorial',
      blogDetailStyle: 'with_toc',
      docStyle: 'modern',
      contentDistinction: 'unified',
    },
  );
  assert.deepEqual(
    resolveSiteStyle({
      blog_list_style: 'masonry',
      blog_detail_style: 'hero',
      doc_style: 'classic',
      content_distinction: 'strong',
    }),
    {
      blogListStyle: 'masonry',
      blogDetailStyle: 'hero',
      docStyle: 'classic',
      contentDistinction: 'strong',
    },
  );
});

test('resolveSiteStyle ignores unrecognized values', () => {
  assert.deepEqual(
    resolveSiteStyle({
      blog_list_style: 'invalid',
      blog_detail_style: 'invalid',
      doc_style: 'invalid',
      content_distinction: 'invalid',
    }),
    {
      blogListStyle: 'cards',
      blogDetailStyle: 'clean',
      docStyle: 'classic',
      contentDistinction: 'balanced',
    },
  );
});

test('resolveArticleDetailStyle lets per-article style override site default', () => {
  assert.equal(resolveArticleDetailStyle('', 'hero'), 'hero');
  assert.equal(resolveArticleDetailStyle(undefined, 'with_toc'), 'with_toc');
  assert.equal(resolveArticleDetailStyle('magazine', 'clean'), 'magazine');
  assert.equal(resolveArticleDetailStyle('narrow', 'hero'), 'narrow');
  assert.equal(resolveArticleDetailStyle('unknown', 'editorial'), 'editorial');
});
