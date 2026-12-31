const squash = (s) => s.replace(/\s+/g, '');
const lineOf = (text, anchor) => {
  const wanted = squash(anchor);
  return wanted ? text.split(/\r?\n/).findIndex((l) => squash(l).includes(wanted)) : -1;
};

/** Line (from 0) of the anchor, ignoring whitespace. If it is not there, 0. */
const findAnchor = (text, anchor) => Math.max(lineOf(text, anchor), 0);
const hasAnchor = (text, anchor) => lineOf(text, anchor) >= 0;

module.exports = { findAnchor, hasAnchor };
