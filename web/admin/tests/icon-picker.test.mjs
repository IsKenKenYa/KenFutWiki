import assert from 'node:assert/strict';
import test from 'node:test';

const ICONIFY_VALUE_RE = /^icon:([a-z0-9-]+):([a-z0-9-]+)$/;

function parseIconifyValue(value) {
  if (!value) return null;
  const match = ICONIFY_VALUE_RE.exec(value.trim());
  if (!match) return null;
  return { prefix: match[1], name: match[2] };
}

test('解析合法的开源图标协议值', () => {
  assert.deepEqual(parseIconifyValue('icon:lucide:folder-code'), {
    prefix: 'lucide',
    name: 'folder-code',
  });
  assert.deepEqual(parseIconifyValue('icon:simple-icons:nextdotjs'), {
    prefix: 'simple-icons',
    name: 'nextdotjs',
  });
});

test('原生 Emoji 与非法路径不误识别为开源图标协议', () => {
  assert.equal(parseIconifyValue('📘'), null);
  assert.equal(parseIconifyValue(''), null);
  assert.equal(parseIconifyValue('icon:../etc:passwd'), null);
  assert.equal(parseIconifyValue('icon:lucide:folder?foo=1'), null);
  assert.equal(parseIconifyValue('icon:lucide:Folder_Upper'), null);
  assert.equal(parseIconifyValue('javascript:alert(1)'), null);
});
