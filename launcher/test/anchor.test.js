import test from 'node:test';
import assert from 'node:assert/strict';
import anchor from '../../workbench/common/extension/anchor.js';

test('encuentra el ancla aunque cambie la sangría', () => {
  assert.equal(anchor.findAnchor('a\n  total.add( x );\r\nb', 'total.add(x)'), 1);
});
test('si el usuario ha cambiado la línea, usa el inicio del fichero', () => {
  assert.equal(anchor.findAnchor('a\nb\n', 'total.add(x)'), 0);
  assert.equal(anchor.findAnchor('', 'x'), 0);
  assert.equal(anchor.findAnchor('a\nb', ''), 0);
});
