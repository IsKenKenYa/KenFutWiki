import assert from 'node:assert/strict';
import test from 'node:test';
import { extractImagesFromContent } from '../src/features/kenfut/contentImages.ts';

test('从 HTML 与 Markdown 正文提取并去重多张图片', () => {
  const mixed = `
    <p><img src="/static-file/a.png" alt="first" /></p>
    <img class="hero" data-src="https://cdn.example.test/b.jpg" />
    <img src="/static-file/a.png" />
    ![md图](https://cdn.example.test/c.webp "caption")
    <img src="data:image/png;base64,abc" />
  `;
  assert.deepEqual(extractImagesFromContent(mixed), [
    '/static-file/a.png',
    'https://cdn.example.test/b.jpg',
    'https://cdn.example.test/c.webp',
  ]);
});

test('空内容或无图内容返回空数组', () => {
  assert.deepEqual(extractImagesFromContent(''), []);
  assert.deepEqual(extractImagesFromContent('<h1>标题</h1><p>纯文字</p>'), []);
});

test('解码 HTML 图片地址中的实体字符', () => {
  const html =
    '<img src="https://cdn.example.test/img.png?x=1&amp;token=abc&amp;sig=9" />';
  assert.deepEqual(extractImagesFromContent(html), [
    'https://cdn.example.test/img.png?x=1&token=abc&sig=9',
  ]);
});
