// Conectar un banco con Enable Banking en dos pasos.
//   iniciar:   crea la autorización y deja la URL del banco en data/link/<nonce>.json
//   finalizar: canjea el código que devuelve el banco y guarda la sesión en data/bancos.json
import { rmSync, appendFileSync } from 'node:fs';
import { eb, readJSON, writeJSON, slug } from './lib.mjs';

const { ACCION, BANCO, PAIS = 'ES', CUENTA, NONCE, REDIRECT, CODE } = process.env;
const linkFile = n => `data/link/${n}.json`;

async function findAspsp(name, country) {
  const want = name.toLowerCase();
  for (const c of [country, 'ES', 'DE'].filter((v, i, a) => v && a.indexOf(v) === i)) {
    const { aspsps = [] } = await eb(`/aspsps?country=${c}&psu_type=personal`);
    const hit = aspsps.find(a => a.name.toLowerCase() === want) || aspsps.find(a => a.name.toLowerCase().includes(want));
    if (hit) return hit;
  }
  throw new Error(`No encuentro "${name}" en Enable Banking. Revisa el nombre exacto en enablebanking.com/open-banking-apis`);
}

if (ACCION === 'iniciar') {
  try {
    const aspsp = await findAspsp(BANCO, PAIS);
    const maxSecs = aspsp.maximum_consent_validity || 90 * 86400;
    const valid = new Date(Date.now() + Math.min(maxSecs, 180 * 86400) * 1000 - 3600e3).toISOString();
    const r = await eb('/auth', { method: 'POST', body: {
      access: { valid_until: valid }, aspsp: { name: aspsp.name, country: aspsp.country },
      state: NONCE, redirect_url: REDIRECT, psu_type: 'personal',
    } });
    writeJSON(linkFile(NONCE), { url: r.url, banco: aspsp.name, pais: aspsp.country, cuenta: CUENTA || slug(BANCO), creado: new Date().toISOString() });
    console.log(`Abre esta URL para autorizar: ${r.url}`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Autoriza ${aspsp.name}\n\n[Abrir el banco](${r.url})\n`);
  } catch (e) {
    writeJSON(linkFile(NONCE), { error: e.message });
    console.error(e.message);
  }
} else if (ACCION === 'finalizar') {
  const pending = readJSON(linkFile(NONCE), {});
  const s = await eb('/sessions', { method: 'POST', body: { code: CODE } });
  const bancos = readJSON('data/bancos.json', []);
  const nombre = s.aspsp?.name || pending.banco || BANCO;
  const cuenta = pending.cuenta || CUENTA || slug(nombre);
  const entry = {
    banco: nombre, pais: s.aspsp?.country || pending.pais || PAIS, cuenta,
    session_id: s.session_id, valid_until: s.access?.valid_until,
    cuentas: (s.accounts || []).map((a, i) => ({
      uid: a.uid, iban: a.account_id?.iban || '', nombre: a.name || a.product || nombre,
      // si el banco tiene varias cuentas, la segunda y siguientes llevan sufijo
      id: i === 0 ? cuenta : `${cuenta}-${i + 1}`,
    })),
    conectado: new Date().toISOString(),
  };
  const i = bancos.findIndex(b => b.banco === entry.banco);
  if (i >= 0) bancos[i] = entry; else bancos.push(entry);
  writeJSON('data/bancos.json', bancos);
  try { rmSync(linkFile(NONCE)); } catch {}
  console.log(`Conectado ${nombre} con ${entry.cuentas.length} cuenta(s). Válido hasta ${entry.valid_until}`);
} else {
  console.error('ACCION debe ser iniciar o finalizar'); process.exit(1);
}
