// Recibe un pago enviado por un Atajo de iPhone (repository_dispatch "gasto")
// y lo guarda como un archivo propio en data/inbox/pending/ (sin conflictos entre pagos simultáneos).
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { writeJSON, parseAmount, slug } from './lib.mjs';

const ev = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
const p = ev.client_payload || {};
const importe = Math.abs(parseAmount(p.importe ?? p.amount));
if (!importe) { console.error('Pago sin importe', p); process.exit(1); }

const tarjeta = slug(p.tarjeta || p.card || 'efectivo');
// nombre de la tarjeta en Wallet → cuenta de la app (o «cuenta» explícita en el atajo)
const acc = p.cuenta ? slug(p.cuenta)
  : tarjeta.includes('cobee') ? 'cobee'
  : tarjeta.includes('efectivo') || tarjeta.includes('cash') ? 'efectivo'
  : tarjeta.includes('trade') ? 'trade-republic'
  : tarjeta.includes('santander') || tarjeta.includes('credito') || tarjeta.includes('credit') ? 'santander-credito'
  : (tarjeta || 'efectivo');
const tipo = p.tipo === 'ingreso' ? 1 : -1;
const now = new Date();
const local = new Date(now.toLocaleString('en-US', { timeZone: 'Europe/Madrid' }));
const fecha = /^\d{4}-\d{2}-\d{2}/.test(p.fecha || '') ? p.fecha.slice(0, 10) : local.toISOString().slice(0, 10);
const id = `atajo:${now.getTime()}-${randomBytes(3).toString('hex')}`;

const tx = { id, date: fecha, amount: tipo * importe, desc: String(p.comercio || p.concepto || p.merchant || 'Pago').trim(), merchant: String(p.comercio || '').trim(), acc, src: 'atajo' };
if (p.categoria) { const [cat, sub] = String(p.categoria).split('/'); tx.cat = cat; tx.sub = sub || null; }
if (p.nota) tx.note = String(p.nota);

writeJSON(`data/inbox/pending/${id.replace(/[:]/g, '_')}.json`, tx);
console.log('Guardado', tx);
