import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJUnit } from '../src/junit.js';

test('reads a pytest report', () => {
  const r = parseJUnit(`<?xml version="1.0"?><testsuites><testsuite name="pytest" tests="3">
<testcase classname="tests.t" name="test_ok" time="0.1" />
<testcase classname="tests.t" name="test_bad" time="0.1"><failure message="assert 1 == 2 &amp; &quot;x&quot;">trace</failure></testcase>
<testcase classname="tests.t" name="test_skipped"><skipped message="no" /></testcase></testsuite></testsuites>`);
  assert.equal(r.total, 3); assert.equal(r.failed, 1);
  assert.deepEqual(r.cases.map((c) => c.status), ['pass', 'fail', 'skip']);
  assert.equal(r.cases[1].message, 'assert 1 == 2 & "x"');
  assert.equal(r.cases[1].name, 'tests.t.test_bad');
});

test('reads several Surefire reports in a row', () => {
  const r = parseJUnit(`<?xml version="1.0"?><testsuite name="A"><properties/><testcase name="one" classname="com.A"/></testsuite>
<?xml version="1.0"?><testsuite name="B"><testcase name="two" classname="com.B" time="1"><error type="java.lang.X"><![CDATA[java.lang.X: <broken>
 at y]]></error><system-out><![CDATA[<testcase name="fake">]]></system-out></testcase></testsuite>`);
  assert.equal(r.total, 2); assert.equal(r.failed, 1);
  assert.deepEqual(r.cases.map((c) => c.name), ['com.A.one', 'com.B.two']);
  assert.equal(r.cases[1].message, 'java.lang.X: <broken>');
});

test('the title keeps the dots of a test name', () => {
  const [c] = parseJUnit('<testcase classname="easy.spec.ts" name="passes the WCAG 2.2 AA scan"/>').cases;
  assert.equal(c.title, 'passes the WCAG 2.2 AA scan');
});

test('no report means no cases', () => {
  assert.deepEqual(parseJUnit(''), { total: 0, failed: 0, cases: [] });
});

test('leaves out the page that Testing Library adds to the message', () => {
  const r = parseJUnit('<testcase name="a"><failure message="expected 1 to be 2&#10;&#10;Ignored nodes: comments, script, style&#10;&lt;html&gt;&#10;&lt;/html&gt;">trace</failure></testcase>');
  assert.equal(r.cases[0].message, 'expected 1 to be 2');
});
