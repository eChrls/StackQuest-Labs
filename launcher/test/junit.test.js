import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJUnit } from '../src/junit.js';

test('interpreta un informe de pytest', () => {
  const r = parseJUnit(`<?xml version="1.0"?><testsuites><testsuite name="pytest" tests="3">
<testcase classname="tests.t" name="test_ok" time="0.1" />
<testcase classname="tests.t" name="test_mal" time="0.1"><failure message="assert 1 == 2 &amp; &quot;x&quot;">traza</failure></testcase>
<testcase classname="tests.t" name="test_salta"><skipped message="no" /></testcase></testsuite></testsuites>`);
  assert.equal(r.total, 3); assert.equal(r.failed, 1);
  assert.deepEqual(r.cases.map((c) => c.status), ['pass', 'fail', 'skip']);
  assert.equal(r.cases[1].message, 'assert 1 == 2 & "x"');
  assert.equal(r.cases[1].name, 'tests.t.test_mal');
});

test('interpreta varios informes de Surefire seguidos', () => {
  const r = parseJUnit(`<?xml version="1.0"?><testsuite name="A"><properties/><testcase name="uno" classname="com.A"/></testsuite>
<?xml version="1.0"?><testsuite name="B"><testcase name="dos" classname="com.B" time="1"><error type="java.lang.X"><![CDATA[java.lang.X: <roto>
 at y]]></error><system-out><![CDATA[<testcase name="falso">]]></system-out></testcase></testsuite>`);
  assert.equal(r.total, 2); assert.equal(r.failed, 1);
  assert.deepEqual(r.cases.map((c) => c.name), ['com.A.uno', 'com.B.dos']);
  assert.equal(r.cases[1].message, 'java.lang.X: <roto>');
});

test('sin informe no hay casos', () => {
  assert.deepEqual(parseJUnit(''), { total: 0, failed: 0, cases: [] });
});
