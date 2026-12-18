// CSV with a header row (comma or semicolon separated, quotes as in RFC 4180) -> array of objects, and the lines of the
// CSV files written by the analyses.
'use strict';
function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/, 1)[0];
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some(c => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some(c => c.trim() !== '')) rows.push(row);
  const head = (rows.shift() || []).map(c => c.trim());
  return rows.map(r => Object.fromEntries(head.map((k, i) => [k, (r[i] || '').trim()])));
}

// one line of a CSV file: cells with a comma, a quote or a line break are quoted; empty for missing and non-finite values
const cell = (x) => { const t = x == null || (typeof x === 'number' && !Number.isFinite(x)) ? '' : String(x); return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const csvLine = (cells) => cells.map(cell).join(',');
module.exports = { parseCSV, csvLine };
