// Importación de CSV (Tricount, extractos de banco genéricos).
import { parseAmount, normText, r2 } from './model.js';

export function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const delim = [';', ',', '\t'].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); if (row.some(x => x.trim())) rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  // la cabecera es la primera fila con 3+ celdas de texto
  const hi = Math.max(0, rows.findIndex(r => r.filter(x => x.trim() && isNaN(parseAmount(x) || NaN)).length >= 2));
  const headers = rows[hi].map(h => h.trim());
  return { headers, rows: rows.slice(hi + 1).filter(r => r.length >= headers.length - 1) };
}

export function parseDate(s) {
  s = (s || '').trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/);
  if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  const d = new Date(s); return isNaN(d) ? null : d.toISOString().slice(0, 10);
}

export function guess(headers, words) {
  const i = headers.findIndex(h => words.some(w => normText(h).includes(w)));
  return i;
}

function hash(s) { let h = 5381; for (const c of s) h = ((h << 5) + h + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); }

// map: { date, desc, amount, share?, paidBy?, cargo?, abono? } índices; opts: { acc, me, skipMine, kindHint }
export function toTransactions(parsed, map, opts) {
  const out = []; const me = normText(opts.me || '');
  for (const r of parsed.rows) {
    const date = parseDate(r[map.date]); if (!date) continue;
    const desc = (r[map.desc] || '').trim();
    let amount;
    if (map.amount >= 0) amount = parseAmount(r[map.amount]);
    else amount = parseAmount(r[map.abono]) - Math.abs(parseAmount(r[map.cargo]));
    if (!amount) continue;
    let mine = amount;
    if (opts.tricount) {
      const paidBy = normText(r[map.paidBy] || '');
      const share = map.share >= 0 ? Math.abs(parseAmount(r[map.share])) : null;
      if (share === null || share === 0) continue;               // no me afecta
      if (me && paidBy.includes(me) && opts.skipMine) continue;   // lo pagué yo: ya llega por el banco
      amount = -Math.abs(share); mine = amount;                  // pagó otra persona: cuenta solo mi parte
    }
    out.push({ id: `imp:${opts.acc}:${hash(date + desc + amount)}`, date, desc, merchant: desc, amount: r2(amount), mine: r2(mine), acc: opts.acc, src: 'import', kind: amount >= 0 ? 'ingreso' : 'gasto' });
  }
  return out;
}
