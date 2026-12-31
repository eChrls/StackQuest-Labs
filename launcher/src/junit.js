const ENTITIES = { lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' };
const decode = (s) => s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (all, dec, hex, name) => {
  if (dec) return String.fromCodePoint(Number(dec));
  if (hex) return String.fromCodePoint(parseInt(hex, 16));
  return ENTITIES[name] ?? all;
});
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
  return m ? decode(m[1]) : '';
};

/** Reads one or more concatenated JUnit reports. */
export function parseJUnit(xml) {
  const cdata = [];
  const safe = xml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, body) => `\u0000${cdata.push(body) - 1}\u0000`);
  const plain = (s) => s.replace(/\u0000(\d+)\u0000/g, (_, i) => cdata[i]);
  const cases = [];
  for (const [, open, body = ''] of safe.matchAll(/<testcase\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g)) {
    const problem = body.match(/<(failure|error)\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/\1>)/);
    const status = problem ? 'fail' : /<skipped\b/.test(body) ? 'skip' : 'pass';
    const message = problem ? attr(problem[2], 'message') || plain(decode(problem[3] ?? '')).trim().split('\n')[0] : '';
    // Testing Library adds the whole page after the reason, and it hides the reason.
    const reason = message.replace(/\s*Ignored nodes: comments, script, style[\s\S]*$/, '');
    cases.push({ name: [attr(open, 'classname'), attr(open, 'name')].filter(Boolean).join('.'), title: attr(open, 'name'), status, message: reason });
  }
  return { total: cases.length, failed: cases.filter((c) => c.status === 'fail').length, cases };
}
