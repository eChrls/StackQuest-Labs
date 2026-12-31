import test from 'node:test';
import assert from 'node:assert/strict';
import anchor from '../../workbench/common/extension/anchor.js';

test('finds the anchor even if the indentation changes', () => {
  assert.equal(anchor.findAnchor('a\n  total.add( x );\r\nb', 'total.add(x)'), 1);
});
test('if the user has changed the line, uses the start of the file', () => {
  assert.equal(anchor.findAnchor('a\nb\n', 'total.add(x)'), 0);
  assert.equal(anchor.findAnchor('', 'x'), 0);
  assert.equal(anchor.findAnchor('a\nb', ''), 0);
});
