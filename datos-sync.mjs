// Descarga movimientos y saldos de los bancos conectados y consolida el buzón de Atajos.
// Escribe: data/bank/<año>.json, data/bank/estado.json, data/inbox/<año>.json
import { readdirSync, rmSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { eb, readJSON, writeJSON } from './lib.mjs';

const bancos = readJSON('data/bancos.json', []);
const estado = readJSON('data/bank/estado.json', { cuentas: [], sesiones: [] });
const DESDE_INICIAL = process.env.DESDE || new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);

const byYear = {};
const loadYear = y => (byYear[y] ||= readJSON(`data/bank/${y}.json`, { movimientos: [] }));
const ids = y => (loadYear(y)._ids ||= new Set(loadYear(y).movimientos.map(t => t.id)));

function normalize(t, cuenta) {
  const amt = Number(t.transaction_amount?.amount || 0) * (t.credit_debit_indicator === 'DBIT' ? -1 : 1);
  const other = t.credit_debit_indicator === 'DBIT' ? t.creditor?.name : t.debtor?.name;
  const info = [].concat(t.remittance_information || []).join(' ').trim();
  const date = t.booking_date || t.value_date || t.transaction_date;
  const ref = t.entry_reference || t.transaction_id || createHash('sha1').update(`${date}|${amt}|${info}|${other || ''}`).digest('hex').slice(0, 16);
  return { id: `${cuenta}:${ref}`, date, amount: Math.round(amt * 100) / 100, desc: info || other || 'Movimiento', merchant: other || '', acc: cuenta, src: 'banco' };
}

const sesiones = [];
const cuentasOut = [];
let nuevos = 0;

for (const b of bancos) {
  const ses = { banco: b.banco, pais: b.pais, cuenta: b.cuentas?.[0]?.id, valid_until: b.valid_until, estado: 'ok' };
  if (new Date(b.valid_until) < new Date()) {
    ses.estado = 'caducada'; sesiones.push(ses);
    for (const c of b.cuentas || []) { const prev = estado.cuentas?.find(x => x.uid === c.uid); if (prev) cuentasOut.push(prev); }
    continue;
  }
  for (const c of b.cuentas || []) {
    try {
      const prev = estado.cuentas?.find(x => x.uid === c.uid);
      const desde = prev?.ultimo ? new Date(new Date(prev.ultimo) - 10 * 864e5).toISOString().slice(0, 10) : DESDE_INICIAL;
      let key = null, n = 0;
      do {
        const q = new URLSearchParams({ date_from: desde }); if (key) q.set('continuation_key', key);
        const r = await eb(`/accounts/${c.uid}/transactions?${q}`);
        for (const raw of r.transactions || []) {
          if (raw.status && raw.status !== 'BOOK') continue; // solo movimientos contabilizados
          const t = normalize(raw, c.id); if (!t.date) continue;
          const y = t.date.slice(0, 4);
          if (!ids(y).has(t.id)) { loadYear(y).movimientos.push(t); ids(y).add(t.id); nuevos++; }
        }
        key = r.continuation_key; n++;
      } while (key && n < 50);
      let saldo = prev?.saldo ?? null;
      try {
        const { balances = [] } = await eb(`/accounts/${c.uid}/balances`);
        const pick = ['CLBD', 'ITBD', 'XPCD', 'CLAV', 'ITAV'].map(t => balances.find(x => x.balance_type === t)).find(Boolean) || balances[0];
        if (pick) saldo = Number(pick.balance_amount.amount);
      } catch (e) { console.warn(`Saldo ${c.id}: ${e.message}`); }
      cuentasOut.push({ id: c.id, uid: c.uid, name: c.nombre, bank: b.banco, saldo, fecha: new Date().toISOString().slice(0, 10), ultimo: new Date().toISOString() });
    } catch (e) {
      console.error(`${b.banco}/${c.id}: ${e.message}`);
      ses.estado = [401, 403].includes(e.status) ? 'caducada' : 'error'; ses.error = e.message.slice(0, 160);
      const prev = estado.cuentas?.find(x => x.uid === c.uid); if (prev) cuentasOut.push(prev);
    }
  }
  sesiones.push(ses);
}

for (const [y, f] of Object.entries(byYear)) {
  delete f._ids;
  f.movimientos.sort((a, b) => a.date.localeCompare(b.date));
  writeJSON(`data/bank/${y}.json`, f);
}
writeJSON('data/bank/estado.json', { actualizado: new Date().toISOString(), cuentas: cuentasOut, sesiones });

// Consolidar el buzón de Atajos (un archivo por pago -> un archivo por año)
let consol = 0;
if (existsSync('data/inbox/pending')) {
  const inbox = {};
  for (const f of readdirSync('data/inbox/pending').filter(f => f.endsWith('.json'))) {
    const t = readJSON(`data/inbox/pending/${f}`, null); if (!t?.date) continue;
    const y = t.date.slice(0, 4);
    inbox[y] ||= readJSON(`data/inbox/${y}.json`, { movimientos: [] });
    if (!inbox[y].movimientos.some(x => x.id === t.id)) inbox[y].movimientos.push(t);
    rmSync(`data/inbox/pending/${f}`); consol++;
  }
  for (const [y, f] of Object.entries(inbox)) writeJSON(`data/inbox/${y}.json`, f);
}
console.log(`Movimientos nuevos: ${nuevos} · pagos de Atajos consolidados: ${consol}`);
