import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatIconifyValue,
  getIconifySvgUrl,
  parseIconifyValue,
} from '../../packages/ui/src/nodeIcon/parse.mjs';

test('解析合法的开源图标协议值', () => {
  assert.deepEqual(parseIconifyValue('icon:lucide:folder-code'), {
    prefix: 'lucide',
    name: 'folder-code',
  });
  assert.deepEqual(parseIconifyValue('icon:simple-icons:nextdotjs'), {
    prefix: 'simple-icons',
    name: 'nextdotjs',
  });
  assert.equal(
    formatIconifyValue('Lucide', 'Folder-Open'),
    'icon:lucide:folder-open',
  );
  assert.equal(
    getIconifySvgUrl('lucide', 'folder-open'),
    'https://api.iconify.design/lucide/folder-open.svg',
  );
});

test('原生 Emoji 与非法路径不误识别为开源图标协议', () => {
  assert.equal(parseIconifyValue('📘'), null);
  assert.equal(parseIconifyValue(''), null);
  assert.equal(parseIconifyValue('icon:../etc:passwd'), null);
  assert.equal(parseIconifyValue('icon:lucide:folder?foo=1'), null);
  assert.equal(parseIconifyValue('icon:lucide:Folder_Upper'), null);
  assert.equal(parseIconifyValue('javascript:alert(1)'), null);
});
