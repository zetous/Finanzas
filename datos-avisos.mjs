// Avisos diarios sin abrir la app: Bizums que no llegan y conexiones bancarias a punto de caducar.
// Crea una "issue" en este repo (te llega como notificación de la app de GitHub y por email)
// y, si configuras la variable NTFY_TOPIC, también una notificación push con la app ntfy.
import { readdirSync, existsSync } from 'node:fs';
import { readJSON, writeJSON } from './lib.mjs';
import { buildLedger, defaultConfig, eur } from './model.js';

const years = dir => existsSync(dir) ? readdirSync(dir).filter(f => /^\d{4}\.json$/.test(f)).flatMap(f => readJSON(`${dir}/${f}`, {}).movimientos || []) : [];
const pending = existsSync('data/inbox/pending') ? readdirSync('data/inbox/pending').filter(f => f.endsWith('.json')).map(f => readJSON(`data/inbox/pending/${f}`, null)).filter(Boolean) : [];

const state = {
  cfg: { ...defaultConfig(), ...readJSON('data/config.json', {}) },
  user: readJSON('data/user.json', { manual: [], overrides: {} }),
  historico: [],
  bank: years('data/bank'),
  inbox: [...years('data/inbox'), ...pending],
};
const L = buildLedger(state);
const hoy = new Date().toISOString().slice(0, 10);
const log = readJSON('data/avisos.json', { enviados: {} });
const avisos = [];

for (const d of L.debts || []) {
  if (!d.atrasada || d.anulada) continue;
  const key = `deuda:${d.id}`;
  const last = log.enviados[key];
  // un aviso al vencer y un recordatorio cada 5 días
  if (last && (new Date(hoy) - new Date(last)) / 864e5 < 5) continue;
  avisos.push({ key, titulo: `💸 ${d.persona} no te ha pagado ${d.concepto} (${eur(d.importe)})`, texto: `Lo adelantaste el ${d.date}. Ábrelo en la app para recordárselo o marcarlo como cobrado.` });
}
for (const s of readJSON('data/bank/estado.json', {}).sesiones || []) {
  const dias = Math.round((new Date(s.valid_until) - Date.now()) / 864e5);
  if (dias > 7 && s.estado !== 'caducada') continue;
  const key = `banco:${s.banco}:${s.valid_until}:${dias < 0 ? 'caducada' : 'pronto'}`;
  if (log.enviados[key]) continue;
  avisos.push({ key, titulo: dias < 0 || s.estado === 'caducada' ? `🔌 La conexión con ${s.banco} ha caducado` : `⏳ La conexión con ${s.banco} caduca en ${dias} días`, texto: 'Renuévala en la app: Ajustes → Bancos → Renovar.' });
}

const repo = process.env.GITHUB_REPOSITORY, token = process.env.GITHUB_TOKEN, topic = process.env.NTFY_TOPIC;
for (const a of avisos) {
  if (repo && token) {
    const r = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify({ title: a.titulo, body: a.texto + (process.env.APP_URL ? `\n\n${process.env.APP_URL}` : '') }),
    });
    if (!r.ok) console.warn('No pude crear el aviso en GitHub', r.status);
  }
  if (topic) await fetch('https://ntfy.sh/', { method: 'POST', body: JSON.stringify({ topic, title: a.titulo, message: a.texto, tags: ['moneybag'], ...(process.env.APP_URL ? { click: process.env.APP_URL } : {}) }) }).catch(() => {});
  log.enviados[a.key] = hoy;
}
writeJSON('data/avisos.json', log);
console.log(`Avisos enviados: ${avisos.length}`);
