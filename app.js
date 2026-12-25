import { Store, settings, GitHub, exportLocalBackup, importLocal } from './store.js';
import {
  KINDS, buildLedger, cobeeStats, addDays, monthStats, yearStats, yearsIn, gastoDe, sugerirResta, recurringStatus, suggestRecurring, netWorth, applyRules,
  catById, subName, accById, eur, r2, ym, iso, pad, addMonths, monthLabel, MES_CORTO, MESES, normText, merchantKey, parseAmount, defaultConfig, ensureDefaults,
} from './model.js';
import { groupedBars, donut, ring, lineChart } from './charts.js';
import { parseCSV, guess, toTransactions } from './csv.js';

export const VERSION = '1.2';
// ---------- estado de la interfaz ----------
const store = new Store();
let S = null, L = [];
const today = new Date();
const ui = { tab: 'inicio', month: ym(today), year: String(today.getFullYear()), filter: 'todos', acc: '', q: '', sub: null, open: {} };
const $ = s => document.querySelector(s);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COLORS = ['#FFCDB8', '#BDEBD2', '#D9CFFF', '#C6E2FF', '#FFDDB0', '#FFCCE0', '#E2F3C2', '#C3EEF2', '#F3CFEE', '#CDEDEA', '#FFD9D4', '#EADFCB', '#FFEFA8', '#E6E2F0'];
const INC = '#F7D774', EXP = '#FF9DBE', SAV = '#9B87F5';

function recompute() { if (!S) return; ensureDefaults(S.cfg); L = buildLedger(S); snapshotNetWorth(); }
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), ms); }
const cfg = () => S.cfg;
const catColor = id => catById(cfg(), id)?.color || '#E6E2F0';
const catEmoji = id => catById(cfg(), id)?.emoji || (id ? '📦' : '❔');
const daysIn = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const relTime = d => { if (!d) return 'nunca'; const mins = Math.round((Date.now() - new Date(d)) / 6e4); return mins < 60 ? `hace ${mins} min` : mins < 1440 ? `hace ${Math.round(mins / 60)} h` : `hace ${Math.round(mins / 1440)} d`; };

// ---------- arranque ----------
async function boot() {
  handleBankCallback();
  try {
    S = await store.load();
    recompute(); render();
    if (store.stale) { S = await store.load({ fresh: true }); recompute(); render(); }
  } catch (e) {
    $('#main').innerHTML = `<div class="card"><h3>No he podido cargar tus datos</h3><p class="muted">${h(e.message)}</p><button class="btn" data-act="goto" data-tab="ajustes" data-sub="conexion">Revisar conexión</button></div>`;
    S = S || { cfg: defaultConfig(), user: { manual: [], overrides: {} }, historico: [], bank: [], inbox: [] };
  }
  store.onChange(st => { if (st) S = st; recompute(); render(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  checkUpdate(); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
}

// Si se publica una versión nueva en GitHub, la app lo detecta al abrirse y se actualiza con un toque.
async function checkUpdate() {
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const { version, novedades } = await r.json();
    if (version && version !== VERSION && !$('#update')) {
      const b = document.createElement('button'); b.id = 'update'; b.className = 'update';
      b.innerHTML = `✨ Hay una versión nueva${novedades ? `: ${h(novedades)}` : ''}. <b>Toca para actualizar</b>`;
      b.onclick = async () => {
        try { for (const k of await caches.keys()) await caches.delete(k); const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch {}
        location.reload();
      };
      document.body.appendChild(b);
    }
  } catch {}
}

function snapshotNetWorth() {
  if (!S || S.demo) return;
  const nw = netWorth(cfg(), S.estado, L);
  const hist = cfg().patrimonio.historial || (cfg().patrimonio.historial = []);
  const m = ym(today); const last = hist[hist.length - 1];
  if (nw.total === 0) return;
  if (!last || last.mes !== m) { hist.push({ mes: m, total: r2(nw.total) }); store.saveConfig(); }
  else if (Math.abs(last.total - nw.total) > 0.5) { last.total = r2(nw.total); }
}

// ---------- render principal ----------
function render() {
  if (!S) return;
  const pend = L.filter(t => t.pending && !t.pre).length;
  document.querySelectorAll('.tabbar [data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  $('#badge').textContent = pend || ''; $('#badge').hidden = !pend;
  const views = { inicio: viewInicio, movs: viewMovs, analisis: viewAnalisis, patrimonio: viewPatrimonio, ajustes: viewAjustes };
  $('#main').innerHTML = (store.error ? `<div class="alert bad">⚠️ No se ha podido guardar: ${h(store.error)}. Se reintentará al próximo cambio.</div>` : '') + (S.demo && ui.tab !== 'ajustes' ? `<div class="alert info" data-act="goto" data-tab="ajustes" data-sub="conexion">✨ Modo demo con datos inventados. Toca aquí para conectar tus datos.</div>` : '') + views[ui.tab]();
}

function monthNav() {
  return `<div class="monthnav"><button class="icon" data-act="month" data-d="-1">‹</button><b class="cap">${monthLabel(ui.month)}</b><button class="icon" data-act="month" data-d="1" ${ui.month >= ym(today) ? 'disabled' : ''}>›</button></div>`;
}

// ---------- INICIO ----------
function viewInicio() {
  const c = cfg(); const m = ui.month; const st = monthStats(L, m);
  const prev = monthStats(L, addMonths(m, -1));
  const isNow = m === ym(today);
  const pctMonth = isNow ? today.getDate() / daysIn(m) : 1;
  const budgets = Object.entries(c.presupuestos || {}).filter(([, v]) => v > 0);
  const totalBudget = c.presupuestoTotal || budgets.reduce((a, [, v]) => a + v, 0);

  // alertas
  const alerts = [];
  for (const s of S.estado?.sesiones || []) {
    const days = Math.round((new Date(s.valid_until) - Date.now()) / 864e5);
    if (s.estado === 'caducada' || days < 0) alerts.push(`<div class="alert bad" data-act="goto" data-tab="ajustes" data-sub="bancos">🔌 La conexión con ${h(s.banco)} ha caducado. Toca para reconectar.</div>`);
    else if (days <= 14) alerts.push(`<div class="alert warn" data-act="goto" data-tab="ajustes" data-sub="bancos">⏳ La conexión con ${h(s.banco)} caduca en ${days} días. Renuévala.</div>`);
    if (s.estado === 'error') alerts.push(`<div class="alert warn" data-act="goto" data-tab="ajustes" data-sub="bancos">⚠️ ${h(s.banco)}: ${h(s.error || 'error al sincronizar')}</div>`);
  }
  const debts = L.debts || []; const late = debts.filter(d => d.atrasada);
  if (late.length) alerts.unshift(`<div class="alert warn" data-act="sub" data-sub="deudas" data-tab="ajustes">💸 ${late.length === 1 ? `${h(late[0].persona)} aún no te ha pagado ${h(late[0].concepto)} (${eur(late[0].importe)})` : `${late.length} pagos que te deben llevan más de una semana sin llegar`}. Toca para verlos.</div>`);
  const liq = L.find(t => t.cuadre && Math.abs(t.cuadre.dif) > 1 && t.date >= addDays(iso(today), -40));
  if (liq) alerts.push(`<div class="alert warn" data-act="editTx" data-id="${h(liq.id)}">💳 La liquidación de la tarjeta (${eur(liq.cuadre.liquidado)}) no cuadra con los pagos apuntados de ${MESES[+liq.cuadre.mes.slice(5) - 1]} (${eur(liq.cuadre.tarjeta)}): ${liq.cuadre.dif > 0 ? `faltan ${eur(liq.cuadre.dif)} por apuntar` : `sobran ${eur(-liq.cuadre.dif)}`}.</div>`);
  const pend = L.filter(t => t.pending && !t.porAsignar && !t.pre).length;
  if (pend) alerts.push(`<div class="alert info" data-act="pending">🏷️ Tienes ${pend} movimiento${pend > 1 ? 's' : ''} sin categoría. Toca para revisarlos.</div>`);
  for (const [cat, b] of budgets) { const v = st.porCat[cat] || 0; if (v > b) alerts.push(`<div class="alert warn">${catEmoji(cat)} Te has pasado ${eur(v - b)} en ${h(catById(c, cat)?.name)}.</div>`); }

  const recs = recurringStatus(c, L, m);
  const last6 = Array.from({ length: 6 }, (_, i) => monthStats(L, addMonths(m, i - 5)));
  const cats = Object.entries(st.porCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const recent = L.filter(t => ym(t.date) === m && t.src !== 'historico').slice(0, 5);
  const delta = prev.gastos ? (st.gastos - prev.gastos) / prev.gastos : 0;

  return `
  <header class="top"><div><small class="muted">Hola, ${h(c.nombre || '')} 👋</small>${monthNav()}</div>
    <button class="icon sync" data-act="refresh" title="Actualizar">↻</button></header>
  <section class="hero">
    <small>Gastado ${isNow ? 'este mes' : 'en ' + MESES[+m.slice(5) - 1]}</small>
    <div class="big">${eur(st.gastos)}</div>
    ${prev.gastos ? `<small class="pill ${delta > 0 ? 'up' : 'down'}">${delta > 0 ? '▲' : '▼'} ${Math.abs(Math.round(delta * 100))}% vs mes anterior</small>` : ''}
    ${totalBudget ? `<div class="bar big"><i style="width:${Math.max(0, Math.min(100, st.gastos / totalBudget * 100))}%"></i>${isNow ? `<em style="left:${pctMonth * 100}%"></em>` : ''}</div><small>${eur(Math.max(0, totalBudget - st.gastos), true)} disponibles de ${eur(totalBudget, true)}</small>${isNow ? (() => { const dias = daysIn(m) - today.getDate() + 1, libre = totalBudget - st.gastos; return libre > 0 ? `<small class="pill">☀️ Hoy puedes gastar ~${eur(libre / dias, true)}</small>` : `<small class="pill up">Presupuesto del mes agotado</small>`; })() : ''}` : ''}
    <div class="trio">
      <div><small>Ingresos</small><b>${eur(st.ingresos, true)}</b></div>
      <div><small>Ahorro</small><b>${eur(st.ahorro, true)}</b></div>
      <div><small>Tasa ahorro</small><b>${Math.round(st.tasa * 100)}%</b></div>
    </div>
  </section>
  ${alerts.join('')}
  ${bizumsCard()}
  ${debtsCard(debts, 4)}
  ${cobeeCard(m)}
  ${budgets.length ? `<section class="card"><h3>Presupuestos</h3>${budgets.map(([cat, b]) => {
    const v = st.porCat[cat] || 0; const p = v / b; const cl = p > 1 ? 'over' : p > pctMonth + 0.1 ? 'warn' : '';
    return `<div class="budget"><span class="bub sm" style="background:${catColor(cat)}">${catEmoji(cat)}</span><div class="grow"><div class="row"><b>${h(catById(c, cat)?.name)}</b><span class="muted">${eur(v, true)} / ${eur(b, true)}</span></div><div class="bar ${cl}"><i style="width:${Math.max(0, Math.min(100, p * 100))}%;background:${catColor(cat)}"></i>${isNow ? `<em style="left:${pctMonth * 100}%"></em>` : ''}</div></div></div>`;
  }).join('')}</section>` : ''}
  <section class="card"><h3>En qué se va</h3>${cats.length ? `<div class="donutwrap">${donut(cats.map(([k, v]) => ({ label: catById(c, k)?.name || 'Sin categoría', value: v, color: catColor(k) })), { center: eur(st.gastos, true), sub: 'gastado' })}
    <ul class="legend-list">${cats.slice(0, 6).map(([k, v]) => `<li data-act="catdetail" data-cat="${k}"><i style="background:${catColor(k)}"></i><span>${catEmoji(k)} ${h(catById(c, k)?.name || 'Sin categoría')}</span><b>${eur(v, true)}</b></li>`).join('')}</ul></div>` : '<p class="muted">Aún no hay gastos este mes.</p>'}</section>
  ${recs.length ? `<section class="card"><h3>Recurrentes del mes</h3>${recs.map(r => `<div class="rec ${r.paid ? 'paid' : ''}"><span>${r.paid ? '✅' : '🕓'}</span><span class="grow">${h(r.name)} <small class="muted">día ${r.day || '?'}</small></span><b>${r.kind === 'ingreso' ? '+' : ''}${eur(r.amount)}</b></div>`).join('')}</section>` : ''}
  ${st.adelantado > 0.005 || st.reembolsos > 0 ? `<section class="card soft-lav"><h3>👯 Gastos compartidos</h3><p>Has adelantado <b>${eur(st.adelantado)}</b> por otras personas y te han devuelto <b>${eur(st.reembolsos)}</b> este mes.</p>${st.adelantado - st.reembolsos > 0.5 ? `<small class="muted">Quedan ${eur(st.adelantado - st.reembolsos)} por cobrar.</small>` : '<small class="muted">Todo cuadrado ✨</small>'}</section>` : ''}
  ${st.restado > 0 ? `<section class="card soft-lav"><h3>↩️ Bizums restados</h3><p>Te han devuelto <b>${eur(st.restado)}</b> de gastos de este mes. Ya está descontado del total y de cada categoría.</p></section>` : ''}
  <section class="card"><h3>Últimos 6 meses</h3>${groupedBars({ labels: last6.map(x => MES_CORTO[+x.month.slice(5) - 1]), series: [{ name: 'Ingresos', color: INC, values: last6.map(x => x.ingresos) }, { name: 'Gastos', color: EXP, values: last6.map(x => x.gastos) }], highlight: 5 })}</section>
  ${recent.length ? `<section class="card"><div class="row"><h3>Últimos movimientos</h3><button class="link" data-act="goto" data-tab="movs">Ver todos</button></div>${recent.map(txRow).join('')}</section>` : ''}
  `;
}

// ---------- ME DEBEN ----------
const daysAgo = d => { const n = Math.round((new Date(iso(today) + 'T12:00') - new Date(d + 'T12:00')) / 864e5); return n <= 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`; };
function debtRow(d) {
  return `<div class="debt ${d.atrasada ? 'late' : ''} ${d.cobrado ? 'done' : ''}"><span class="bub sm">${d.cobrado ? '✅' : d.atrasada ? '⏰' : '🕓'}</span>
    <button class="grow left" data-act="debtSheet" data-id="${h(d.id)}"><b>${d.sinAsignar ? '¿Quién te debe?' : h(d.persona)} · ${eur(d.importe)}</b><small class="muted">${h(d.concepto)} · ${d.cobrado ? `cobrado ${d.fechaCobro ? daysAgo(d.fechaCobro) : ''}${d.auto ? ' (Bizum detectado)' : ''}` : daysAgo(d.date)}</small></button>
    ${d.cobrado ? '' : `${d.sinAsignar ? `<button class="icon sm" data-act="debtAssign" data-id="${h(d.id)}" title="¿Quién?">👤</button>` : `<button class="icon sm" data-act="debtRemind" data-id="${h(d.id)}" title="Recordar">💬</button>`}<button class="icon sm ok" data-act="debtPaid" data-id="${h(d.id)}" title="Cobrado">✓</button>`}</div>`;
}
function debtsCard(debts, max) {
  const pend = debts.filter(d => !d.cobrado && !d.anulada);
  const recent = debts.filter(d => d.cobrado && !d.anulada && d.fechaCobro && d.fechaCobro >= addDays(iso(today), -10)).slice(0, 2);
  if (!pend.length && !recent.length && !(cfg().adelantos || []).length) return `<section class="card"><div class="row"><h3>💸 Me deben</h3><button class="link" data-act="addDebt">＋ Añadir</button></div><p class="muted small">Cuando adelantes algo (un taxi, el Wellhub de todos…) apúntalo aquí y la app esperará el Bizum por ti.</p></section>`;
  const total = pend.reduce((a, d) => a + d.importe, 0);
  return `<section class="card"><div class="row"><h3>💸 Me deben ${pend.length ? `<span class="muted">${eur(total)}</span>` : ''}</h3><button class="link" data-act="addDebt">＋ Añadir</button></div>
    ${pend.slice(0, max).map(debtRow).join('')}${recent.map(debtRow).join('')}
    ${!pend.length ? '<p class="muted small">Todo cobrado ✨</p>' : ''}
    ${pend.length > max ? `<button class="link" data-act="goto" data-tab="ajustes" data-sub="deudas">Ver los ${pend.length}</button>` : ''}</section>`;
}
function cobeeCard(m) {
  const cb = cobeeStats(cfg(), L, m);
  if (!cb.usado) return '';
  const p = cb.recarga ? cb.gastado / cb.recarga : 0;
  return `<section class="card cobee" data-act="goto" data-tab="ajustes" data-sub="cobee"><div class="row"><h3>🍽️ Cobee</h3><span class="pill">Saldo ${eur(cb.saldo)}</span></div>
    <div class="bar"><i style="width:${Math.min(100, p * 100)}%;background:${p > 1 ? '#FF9DBE' : '#8FD9B6'}"></i></div>
    <div class="trio"><div><small>Recarga</small><b>${eur(cb.recarga, true)}</b></div><div><small>Gastado</small><b>${eur(cb.gastado, true)}</b></div><div><small>${cb.sobra >= 0 ? 'Sobra' : 'Te pasas'}</small><b>${eur(Math.abs(cb.sobra), true)}</b></div></div>
    <small class="muted">Lo que no gastas se acumula para el mes siguiente.</small></section>`;
}
function remindText(d) { return `Hola ${d.persona}! Cuando puedas, ¿me pasas el Bizum de ${d.concepto.replace(/ \(.*\)$/, '')}? Son ${eur(d.importe)}. ¡Gracias!`; }

function debtSheet(id) {
  const d = (L.debts || []).find(x => x.id === id); if (!d) return;
  const tx = d.txId && L.find(t => t.id === d.txId);
  sheet(`<div class="sheet-head"><b>${h(d.persona)} · ${eur(d.importe)}</b><small class="muted">${h(d.concepto)} · desde ${new Date(d.date + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}</small></div>
    ${d.cobrado ? `<div class="alert info">✅ Cobrado${tx ? ` con «${h(tx.desc)}» el ${h(tx.date)}` : ''}</div><button class="btn full ghost" data-act="debtUndo" data-id="${h(id)}">Marcar como pendiente</button>`
    : `<button class="btn full" data-act="debtPaid" data-id="${h(id)}">✓ Ya me lo ha pagado</button><button class="btn full ghost" data-act="debtRemind" data-id="${h(id)}">💬 Recordárselo</button>`}
    ${d.sinAsignar ? `<button class="btn full" data-act="debtAssign" data-id="${h(id)}">👤 Decir quién me debe</button>` : ''}
    ${d.origen === 'manual' ? `<button class="btn full ghost danger" data-act="debtDelete" data-id="${h(id)}">Borrar</button>` : `<button class="btn full ghost danger" data-act="debtSkip" data-id="${h(id)}">${d.origen === 'gasto' ? 'No me deben nada' : 'Este mes no aplica'}</button>`}`);
}
function addDebt(preset = {}) {
  formSheet('Me deben', [
    { k: 'persona', label: '¿Quién?', value: preset.persona || '', ph: 'Carla' },
    { k: 'concepto', label: '¿De qué?', value: preset.concepto || '', ph: 'Taxi aeropuerto' },
    { k: 'importe', label: 'Importe (€)', type: 'number', value: preset.importe || '' },
    { k: 'date', label: 'Fecha', type: 'date', value: preset.date || iso(today) },
    { k: 'plazo', label: 'Avísame si no ha llegado en (días)', type: 'number', value: 7 },
  ], v => {
    if (!v.persona || !v.importe) return toast('Falta persona o importe');
    store.upsertDebt({ id: 'd-' + crypto.randomUUID(), persona: v.persona.trim(), concepto: v.concepto.trim() || 'Adelanto', importe: Math.abs(v.importe), date: v.date, plazo: Math.round(v.plazo) || 7 });
    toast('Apuntado. Te aviso si no llega 👀');
  });
}
function parsePersonas(text) {
  return String(text || '').split(/[;\n]+/).map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^(.*?)[\s:]+(-?[\d.,]+)\s*€?$/); return m ? { nombre: m[1].trim(), importe: Math.abs(parseAmount(m[2])) } : { nombre: x, importe: 0 }; });
}
// "Carla, Paco 21, Ainhoa 90,5" → [{nombre, importe}] (importe 0 si no se indica)
function parseWho(text) {
  return String(text || '').split(/;|\n|\s+y\s+|,(?!\d)/).map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^(.*?)[\s:]+(\d[\d.,]*)\s*€?$/); return m ? { nombre: m[1].trim(), importe: Math.abs(parseAmount(m[2])) } : { nombre: x, importe: 0 }; });
}
// reparte `resto` entre las personas: las que traen importe lo mantienen, el resto se divide a partes iguales
function repartir(people, resto) {
  const fijo = people.reduce((a, p) => a + p.importe, 0), libres = people.filter(p => !p.importe);
  const cada = libres.length ? r2(Math.max(0, resto - fijo) / libres.length) : 0;
  return people.map(p => ({ ...p, importe: p.importe || cada })).filter(p => p.importe > 0);
}
function conocidos() {
  const n = new Map();
  for (const d of L.debts || []) if (!d.sinAsignar) n.set(d.persona, (n.get(d.persona) || 0) + 1);
  for (const a of cfg().adelantos || []) for (const p of a.personas || []) n.set(p.nombre, (n.get(p.nombre) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]).slice(0, 6);
}
function asignarDeuda(id) {
  const d = (L.debts || []).find(x => x.id === id); if (!d) return;
  formSheet(`¿Quién te debe ${eur(d.importe)}?`, [
    { k: 'who', label: 'Personas (con importe si no es a partes iguales)', value: '', ph: 'Carla, Paco 21, Ainhoa 90,5' },
  ], v => {
    const people = parseWho(v.who); if (!people.length) return toast('Pon al menos un nombre');
    const fijo = people.reduce((a, p) => a + p.importe, 0);
    if (fijo > d.importe + 0.01) return toast('Los importes suman más de lo que adelantaste');
    for (const p of repartir(people, d.importe)) store.upsertDebt({ id: 'd-' + crypto.randomUUID(), persona: p.nombre, concepto: d.concepto, importe: p.importe, date: d.date, plazo: 7, gastoId: d.gastoId });
    toast('Apuntado 👀');
  }, conocidos().length ? `<div class="chips wrap">${conocidos().map(n => `<button class="chip" data-fsname="${h(n)}">${h(n)}</button>`).join('')}</div>` : '');
  document.querySelectorAll('[data-fsname]').forEach(b => b.onclick = () => { const i = document.querySelector('#sheet [data-f=who]'); if (i) i.value = (i.value ? i.value.replace(/[,;\s]+$/, '') + ', ' : '') + b.dataset.fsname; });
}
function editAdel(i, preset) {
  const c = cfg(); c.adelantos = c.adelantos || [];
  const a = i !== undefined ? c.adelantos[i] : (preset || { concepto: '', match: '', dia: 1, plazo: 7, active: true, personas: [] });
  formSheet(i !== undefined ? 'Adelanto mensual' : 'Nuevo adelanto mensual', [
    { k: 'concepto', label: 'Concepto', value: a.concepto, ph: 'Wellhub' },
    { k: 'personas', label: 'Quién te paga y cuánto (separa con ;)', value: (a.personas || []).map(p => `${p.nombre} ${String(p.importe).replace('.', ',')}`).join('; '), ph: 'Lucía 17,5; Carla 17,5' },
    { k: 'match', label: 'Texto del cargo en el banco (para poner tu parte sola)', value: a.match, ph: 'wellhub' },
    { k: 'dia', label: 'Día del mes en que pagas', type: 'number', value: a.dia },
    { k: 'plazo', label: 'Avísame si no han pagado en (días)', type: 'number', value: a.plazo ?? 7 },
    { k: 'active', label: 'Activo', type: 'check', value: a.active },
  ], v => {
    const personas = parsePersonas(v.personas).filter(p => p.importe > 0);
    if (!v.concepto || !personas.length) return toast('Pon el concepto y al menos una persona con importe');
    const na = { ...a, id: a.id || 'adel-' + Date.now(), concepto: v.concepto.trim(), personas, match: v.match.trim(), dia: Math.max(1, Math.min(28, Math.round(v.dia) || 1)), plazo: Math.round(v.plazo) || 7, active: v.active, desde: a.desde || ym(today) };
    if (i !== undefined) c.adelantos[i] = na; else c.adelantos.push(na);
    store.saveConfig(); toast('Listo: cada mes esperaré esos Bizums 👀');
  }, i !== undefined ? `<button class="btn full ghost danger" id="fs-del">Borrar adelanto</button>` : '');
  if (i !== undefined) $('#fs-del').onclick = () => { c.adelantos.splice(i, 1); store.saveConfig(); closeSheet(); };
}

// ---------- MOVIMIENTOS ----------
function txRow(t) {
  const c = cfg(); const neto = t.devuelto ? -gastoDe(t) : t.mine;
  const neg = t.amount < 0 && neto <= 0;
  const em = t.kind === 'transferencia' ? '🔄' : t.kind === 'reembolso' ? '↩️' : catEmoji(t.cat);
  const col = t.kind === 'transferencia' || t.kind === 'reembolso' ? '#EEEAF6' : catColor(t.cat);
  const acc = accById(c, t.acc);
  const label = t.kind === 'transferencia' ? 'Entre mis cuentas' : t.kind === 'reembolso' ? restaLabel(t) : t.cat ? `${catById(c, t.cat)?.name || t.cat} · ${subName(c, t.cat, t.sub)}` : 'Sin categoría';
  const shared = neto !== t.amount && t.kind === 'gasto';
  return `<button class="tx ${t.pre ? 'pre' : ''} ${t.pending ? 'pend' : ''}" data-act="editTx" data-id="${h(t.id)}">
    <span class="bub" style="background:${col}">${em}</span>
    <span class="txm"><b>${h(t.desc || t.merchant || '—')}</b><small>${h(label)} · ${acc.emoji} ${h(acc.name)}${t.src === 'historico' ? ' · total mensual' : ''}</small></span>
    <span class="txa ${neg ? '' : 'pos'} ${['transferencia', 'reembolso'].includes(t.kind) ? 'neutral' : ''}">${neg ? '' : '+'}${eur(neto)}${shared ? `<small>de ${eur(Math.abs(t.amount))}</small>` : ''}</span></button>`;
}

// ---------- BIZUMS QUE RESTAN DE UN GASTO ----------
const catLabel = (cat, sub) => `${catEmoji(cat)} ${catById(cfg(), cat)?.name || cat}${sub ? ` · ${subName(cfg(), cat, sub)}` : ''}`;
function restaLabel(t) {
  if (t.saldaDeuda) return 'Te han pagado lo que te debían';
  if (t.restaCat) return `Resta de ${catLabel(t.cat)}`;
  if (t.resta === 'gasto') { const g = L.find(x => x.id === t.restaDe); if (g) return `Resta de «${corto(g.desc)}»`; }
  return t.porAsignar ? '¿De qué gasto lo resto?' : 'Reembolso';
}
// «BIZUM DE ANA PÉREZ CONCEPTO cena» → «cena · Ana Pérez»; «RECIBO Wellhub Nº RECIBO…» → «Wellhub»
function corto(s) {
  s = String(s || ''); const b = s.match(/^bizum (?:a favor )?de (.*?) concepto:? ?(.*)$/i);
  if (b) { const n = b[1].toLowerCase().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() + w.slice(1)).join(' '); return b[2] && !/^sin concepto$/i.test(b[2]) ? `${b[2]} · ${n}` : `Bizum de ${n}`; }
  return s.replace(/^recibo /i, '').replace(/,? (nº recibo|ref\.|concepto:).*$/i, '');
}
const primeraSub = cat => catById(cfg(), cat)?.subs[0]?.id || null;
function propuesta(t) {
  const s = sugerirResta(cfg(), L, t);
  if (s.gasto) return { resta: 'gasto', restaDe: s.gasto.id, cat: s.gasto.cat || null, sub: s.gasto.sub || null, texto: `${catEmoji(s.gasto.cat)} ${corto(s.gasto.desc)}`, nota: `${eur(Math.abs(s.gasto.amount))} · ${daysAgo(s.gasto.date)}` };
  if (s.cat) return { resta: 'cat', restaDe: null, cat: s.cat, sub: primeraSub(s.cat), texto: catLabel(s.cat), nota: 'categoría' };
  return null;
}
function bizumsCard() {
  const l = L.filter(t => t.porAsignar && !t.pre); if (!l.length) return '';
  return `<section class="card"><h3>↩️ Bizums por asignar</h3><p class="muted small">No cuentan como ingreso. Dime de qué gasto los resto.</p>${l.slice(0, 4).map(t => {
    const p = propuesta(t);
    return `<div class="debt"><button class="grow left" data-act="editTx" data-id="${h(t.id)}"><b>${h(corto(t.desc))} · ${eur(t.amount)}</b><small class="muted">${p ? `¿Lo resto de ${h(p.texto)}? (${h(p.nota)})` : 'Toca para elegir el gasto'}</small></button>${p ? `<button class="icon sm ok" data-act="restaOk" data-id="${h(t.id)}" title="Sí, restar">✓</button>` : ''}</div>`;
  }).join('')}${l.length > 4 ? `<button class="link" data-act="pending">Ver los ${l.length}</button>` : ''}</section>`;
}
function restaPicker(d) {
  if (d.saldaDeuda && !d.resta) return '<div class="alert info">✅ Este Bizum paga algo que tenías en «Me deben». Ya estaba descontado de tu gasto, así que no se resta otra vez.</div>';
  const s = sugerirResta(cfg(), L, { ...d, amount: d.total }); const max = d.verMas ? 40 : 4;
  const lista = s.lista.slice(0, max); const sel = L.find(x => x.id === d.restaDe);
  if (d.resta === 'gasto' && sel && !lista.includes(sel)) lista.unshift(sel);
  const modo = d.resta || '';
  return `<div class="label">¿De qué lo resto?</div>
    <div class="chips wrap">${[['gasto', '🧾 Un gasto'], ['cat', '🏷️ Una categoría'], ['nada', 'De nada']].map(([k, l]) => `<button class="chip ${modo === k ? 'on' : ''}" data-act="dResta" data-k="${k}">${l}</button>`).join('')}</div>
    ${modo === 'gasto' ? (lista.length ? `<div class="restas">${lista.map(g => `<button class="resta ${d.restaDe === g.id ? 'on' : ''}" data-act="dRestaDe" data-id="${h(g.id)}"><span>${catEmoji(g.cat)}</span><span class="grow"><b>${h(corto(g.desc))}</b><small class="muted">${daysAgo(g.date)}</small></span><b>${eur(Math.abs(g.amount))}</b></button>`).join('')}</div>${s.lista.length > max ? '<button class="link" data-act="dVerMas">Ver más gastos</button>' : ''}` : '<p class="muted small">No hay ningún gasto apuntado que encaje. Elige una categoría.</p>') : ''}
    ${modo === 'cat' ? '<small class="muted">Úsalo si la compra no está apuntada en la app o es de otro mes.</small>' : ''}
    ${modo === 'nada' ? '<small class="muted">No contará como ingreso ni bajará ningún gasto.</small>' : ''}`;
}

function viewMovs() {
  const c = cfg();
  let list = L.filter(t => ym(t.date) === ui.month);
  if (ui.filter === 'pend') list = L.filter(t => t.pending && !t.pre);
  if (ui.acc) list = list.filter(t => t.acc === ui.acc);
  if (ui.q) { const q = normText(ui.q); list = L.filter(t => normText(`${t.desc} ${t.merchant || ''} ${catById(c, t.cat)?.name || ''} ${t.note || ''}`).includes(q) && (!ui.acc || t.acc === ui.acc)); }
  const groups = new Map();
  for (const t of list) (groups.get(t.date) || groups.set(t.date, []).get(t.date)).push(t);
  const accs = [...new Set(L.map(t => t.acc))].filter(Boolean);
  const fmtDay = d => new Date(d + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const total = list.reduce((a, t) => a + gastoDe(t), 0);
  return `
  <header class="top"><div><small class="muted">Movimientos</small>${ui.q || ui.filter === 'pend' ? `<div class="monthnav"><b>${ui.filter === 'pend' ? 'Por revisar' : 'Búsqueda'}</b></div>` : monthNav()}</div>
  <button class="icon add-sm" data-act="add">＋</button></header>
  <div class="search"><input type="search" placeholder="Buscar comercio, categoría, nota…" value="${h(ui.q)}" data-input="q"></div>
  <div class="chips scroll">
    <button class="chip ${ui.filter === 'todos' && !ui.acc ? 'on' : ''}" data-act="filter" data-f="todos">Todos</button>
    <button class="chip ${ui.filter === 'pend' ? 'on' : ''}" data-act="filter" data-f="pend">🏷️ Por revisar</button>
    ${accs.map(a => { const x = accById(c, a); return `<button class="chip ${ui.acc === a ? 'on' : ''}" data-act="filterAcc" data-acc="${h(a)}">${x.emoji} ${h(x.name)}</button>`; }).join('')}
  </div>
  ${list.length ? `<p class="muted small center">${list.length} movimientos · ${eur(total)} en gastos</p>` : ''}
  ${[...groups].map(([d, ts]) => `<h4 class="day">${h(fmtDay(d))}</h4><div class="card list">${ts.map(txRow).join('')}</div>`).join('') || '<div class="empty">🌸<p>No hay movimientos aquí.</p></div>'}`;
}

// ---------- ANÁLISIS ----------
function viewAnalisis() {
  const c = cfg(); const years = yearsIn(L);
  if (!years.includes(ui.year)) ui.year = years[years.length - 1];
  const { months, tot } = yearStats(L, ui.year);
  const prevY = yearStats(L, String(+ui.year - 1)).tot;
  let acc = 0; const cum = months.map(m => (acc += m.ahorro));
  const gcats = c.categorias.filter(x => x.kind === 'gasto');
  const cats = Object.entries(tot.porCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const td = v => `<td>${v ? Math.round(v).toLocaleString('es-ES') : '<span class="muted">·</span>'}</td>`;
  const pctIng = v => tot.ingresos ? `${(v / tot.ingresos * 100).toFixed(1)}%` : '';
  const incSubs = c.categorias.find(x => x.id === 'ingresos')?.subs || [];

  let table = `<tr class="sec"><th>Ingresos</th>${MES_CORTO.map(x => `<th>${x}</th>`).join('')}<th>Año</th><th>%</th></tr>`;
  for (const s of incSubs) { const vals = months.map(m => m.porSub[`ingresos/${s.id}`] || 0); const t = vals.reduce((a, b) => a + b, 0); if (!t) continue; table += `<tr><th>${h(s.name)}</th>${vals.map(td).join('')}<td><b>${Math.round(t).toLocaleString('es-ES')}</b></td><td class="muted">${pctIng(t)}</td></tr>`; }
  table += `<tr class="tot"><th>Total ingresos</th>${months.map(m => td(m.ingresos)).join('')}<td><b>${Math.round(tot.ingresos).toLocaleString('es-ES')}</b></td><td></td></tr>`;
  table += `<tr class="sec"><th>Gastos</th>${MES_CORTO.map(x => `<th>${x}</th>`).join('')}<th>Año</th><th>% ing</th></tr>`;
  for (const g of [...gcats, { id: 'sin', name: 'Sin categoría', emoji: '❔', subs: [] }]) {
    const vals = months.map(m => m.porCat[g.id] || 0); const t = vals.reduce((a, b) => a + b, 0); if (!t) continue;
    const open = ui.open[g.id];
    table += `<tr class="cat" data-act="toggleRow" data-cat="${g.id}"><th><span class="dot" style="background:${g.color || '#ddd'}"></span>${g.emoji} ${h(g.name)} <span class="muted">${open ? '▾' : '▸'}</span></th>${vals.map(td).join('')}<td><b>${Math.round(t).toLocaleString('es-ES')}</b></td><td class="muted">${pctIng(t)}</td></tr>`;
    if (open) for (const s of g.subs) { const sv = months.map(m => m.porSub[`${g.id}/${s.id}`] || 0); const st = sv.reduce((a, b) => a + b, 0); if (!st) continue; table += `<tr class="subrow"><th>${h(s.name)}</th>${sv.map(td).join('')}<td>${Math.round(st).toLocaleString('es-ES')}</td><td class="muted">${pctIng(st)}</td></tr>`; }
  }
  table += `<tr class="tot"><th>Total gastos</th>${months.map(m => td(m.gastos)).join('')}<td><b>${Math.round(tot.gastos).toLocaleString('es-ES')}</b></td><td class="muted">${pctIng(tot.gastos)}</td></tr>`;
  table += `<tr class="sav"><th>Ahorro</th>${months.map(m => td(m.ahorro)).join('')}<td><b>${Math.round(tot.ahorro).toLocaleString('es-ES')}</b></td><td class="muted">${pctIng(tot.ahorro)}</td></tr>`;
  table += `<tr class="sav"><th>Acumulado</th>${cum.map(td).join('')}<td></td><td></td></tr>`;
  if (tot.inversion) table += `<tr><th>🌱 Invertido</th>${months.map(m => td(m.inversion)).join('')}<td><b>${Math.round(tot.inversion).toLocaleString('es-ES')}</b></td><td></td></tr>`;

  const kpi = (l, v, sub = '') => `<div class="kpi"><small>${l}</small><b>${v}</b>${sub ? `<small class="muted">${sub}</small>` : ''}</div>`;
  const vs = (a, b) => b ? `${a >= b ? '▲' : '▼'} ${Math.abs(Math.round((a - b) / b * 100))}% vs ${+ui.year - 1}` : '';
  return `
  <header class="top"><div><small class="muted">Análisis</small><div class="monthnav"><b>Año ${ui.year}</b></div></div></header>
  <div class="chips scroll">${years.map(y => `<button class="chip ${y === ui.year ? 'on' : ''}" data-act="year" data-y="${y}">${y}</button>`).join('')}</div>
  <div class="kpis">
    ${kpi('Ingresos', eur(tot.ingresos, true), vs(tot.ingresos, prevY.ingresos))}
    ${kpi('Gastos', eur(tot.gastos, true), vs(tot.gastos, prevY.gastos))}
    ${kpi('Ahorro', eur(tot.ahorro, true), `${Math.round(tot.tasa * 100)}% de lo ingresado`)}
    ${kpi('Gasto medio/mes', eur(tot.mediaGasto, true))}
    ${kpi('Ahorro medio/mes', eur(tot.mediaAhorro, true))}
    ${kpi('Invertido', eur(tot.inversion, true))}
  </div>
  <section class="card"><h3>Mes a mes</h3>${groupedBars({ labels: MES_CORTO.map(x => x[0].toUpperCase()), series: [{ name: 'Ingresos', color: INC, values: months.map(m => m.ingresos) }, { name: 'Gastos', color: EXP, values: months.map(m => m.gastos) }], line: { name: 'Ahorro acumulado', color: SAV, values: cum }, height: 230 })}</section>
  <section class="card"><h3>Por categoría</h3>${cats.length ? `<div class="donutwrap">${donut(cats.map(([k, v]) => ({ label: catById(c, k)?.name || k, value: v, color: catColor(k) })), { center: eur(tot.gastos, true), sub: ui.year })}
    <ul class="legend-list">${cats.map(([k, v]) => { const p = prevY.porCat[k] || 0; const d = p ? (v - p) / p : null; return `<li data-act="catdetail" data-cat="${k}"><i style="background:${catColor(k)}"></i><span>${catEmoji(k)} ${h(catById(c, k)?.name || 'Sin categoría')}</span><b>${eur(v, true)}${d !== null ? `<small class="${d > 0 ? 'up' : 'down'}"> ${d > 0 ? '+' : ''}${Math.round(d * 100)}%</small>` : ''}</b></li>`; }).join('')}</ul></div>` : '<p class="muted">Sin datos para este año.</p>'}</section>
  <section class="card"><h3>Resumen mensual</h3><p class="muted small">Igual que tu Excel. Toca una categoría para ver el detalle.</p><div class="tablewrap"><table class="summary">${table}</table></div></section>`;
}

// ---------- PATRIMONIO ----------
function viewPatrimonio() {
  const c = cfg(); const nw = netWorth(c, S.estado, L);
  const hist = c.patrimonio.historial || [];
  return `
  <header class="top"><div><small class="muted">Patrimonio</small><div class="monthnav"><b>Lo que tienes</b></div></div></header>
  <section class="hero mint"><small>Patrimonio total</small><div class="big">${eur(nw.total)}</div>
  ${lineChart(hist.map(x => MES_CORTO[+x.mes.slice(5) - 1] + ' ' + x.mes.slice(2, 4)), hist.map(x => x.total), { color: '#5FB98A' })}</section>
  <section class="card"><h3>🏦 Cuentas conectadas</h3>${nw.bancos.length ? nw.bancos.map(b => `<div class="acc"><span class="bub sm" style="background:${accById(c, b.id).color}">${accById(c, b.id).emoji}</span><span class="grow"><b>${h(b.name)}</b><small class="muted">Actualizado ${relTime(S.estado?.actualizado)}</small></span><b>${eur(b.saldo)}</b></div>`).join('') : '<p class="muted small">Cuando conectes tus bancos verás aquí los saldos.</p>'}</section>
  <section class="card"><div class="row"><h3>✍️ Cuentas e inversiones manuales</h3><button class="link" data-act="editManual">＋ Añadir</button></div>
  ${nw.manuales.map(m => { const rent = m.aportado ? (m.saldo - m.aportado) / m.aportado : null; return `<button class="acc" data-act="editManual" data-id="${h(m.id)}"><span class="bub sm" style="background:#EAF6EF">${h(m.emoji || '💼')}</span><span class="grow"><b>${h(m.name)}</b>${m.aportado ? `<small class="muted">Aportado ${eur(m.aportado, true)} · <span class="${rent >= 0 ? 'good' : 'bad'}">${rent >= 0 ? '+' : ''}${(rent * 100).toFixed(1)}%</span></small>` : '<small class="muted">Toca para actualizar el saldo</small>'}</span><b>${eur(m.saldo)}</b></button>`; }).join('')}</section>
  <section class="card"><div class="row"><h3>🎯 Objetivos de ahorro</h3><button class="link" data-act="editGoal">＋ Nuevo</button></div>
  ${(c.objetivos || []).map(g => { const p = g.target ? g.saved / g.target : 0; let need = ''; if (g.deadline) { const months = Math.max(1, (new Date(g.deadline) - today) / (30.4 * 864e5)); need = `${eur(Math.max(0, g.target - g.saved) / months, true)}/mes hasta ${new Date(g.deadline).toLocaleDateString('es-ES', { month: 'short', year: 'numeric' })}`; } return `<div class="goal" style="--gc:${g.color || '#D9CFFF'}">${ring(p, { color: shade(g.color || '#D9CFFF'), size: 62 })}<div class="grow" data-act="editGoal" data-id="${h(g.id)}"><b>${h(g.emoji || '🎯')} ${h(g.name)}</b><small>${eur(g.saved, true)} de ${eur(g.target, true)}</small>${need ? `<small class="muted">${need}</small>` : ''}</div><button class="btn sm" data-act="contribute" data-id="${h(g.id)}">＋ Aportar</button></div>`; }).join('') || '<p class="muted small">Crea un objetivo (viaje, colchón, entrada piso…) y ve sumando aportaciones.</p>'}</section>`;
}
function shade(hex, f = 0.62) { const n = parseInt(hex.slice(1), 16); const ch = s => Math.round(((n >> s) & 255) * f); return `rgb(${ch(16)},${ch(8)},${ch(0)})`; }

// ---------- AJUSTES ----------
function viewAjustes() {
  if (ui.sub && SUB[ui.sub]) return `<header class="top"><button class="icon" data-act="sub" data-sub="">‹</button><div class="grow"><div class="monthnav"><b>${SUB[ui.sub].title}</b></div></div></header>` + SUB[ui.sub].render();
  const mode = store.mode;
  const item = (sub, emoji, title, desc) => `<button class="menu" data-act="sub" data-sub="${sub}"><span class="bub sm">${emoji}</span><span class="grow"><b>${title}</b><small class="muted">${desc}</small></span>›</button>`;
  return `<header class="top"><div><small class="muted">Ajustes</small><div class="monthnav"><b>Tu app</b></div></div></header>
  <div class="card list">
    ${item('conexion', '☁️', 'Conexión de datos', mode === 'github' ? `GitHub · ${h(store.s.owner)}/${h(store.s.repo)}` : mode === 'local' ? 'Solo en este dispositivo' : 'Modo demo')}
    ${item('bancos', '🏦', 'Bancos', 'Santander, Trade Republic y sincronización')}
    ${item('atajos', '📲', 'Atajos de iPhone', 'Pagos con Apple Pay y efectivo automáticamente')}
    ${item('deudas', '💸', 'Me deben y adelantos', 'Bizums pendientes, Wellhub cada mes…')}
    ${item('cobee', '🍽️', 'Cobee', 'Recarga mensual y saldo acumulado')}
    ${item('importar', '📥', 'Importar', 'Tricount, extractos CSV, histórico')}
  </div><div class="card list">
    ${item('perfil', '🙋‍♀️', 'Perfil y fechas', 'Nombre, fecha de inicio')}
    ${item('categorias', '🎨', 'Categorías', `${cfg().categorias.length} categorías`)}
    ${item('reglas', '🪄', 'Reglas automáticas', `${cfg().reglas.length} reglas`)}
    ${item('presupuestos', '🎯', 'Presupuestos', 'Límites mensuales por categoría')}
    ${item('recurrentes', '🔁', 'Recurrentes', 'Alquiler, suscripciones, Cobee…')}
  </div><div class="card list">${item('exportar', '📤', 'Exportar y copia de seguridad', 'JSON y CSV')}</div>
  <p class="muted small center">Finanzas · versión ${VERSION} · funciona sin IA · tus datos son tuyos</p>`;
}

const SUB = {
  conexion: { title: 'Conexión de datos', render() {
    const s = store.s;
    return `<section class="card"><p>Elige dónde se guardan tus datos.</p>
      <div class="seg">${[['demo', 'Demo'], ['local', 'Este dispositivo'], ['github', 'GitHub']].map(([k, l]) => `<button class="${s.mode === k ? 'on' : ''}" data-act="setMode" data-mode="${k}">${l}</button>`).join('')}</div>
      <div id="ghform" ${s.mode === 'github' ? '' : 'hidden'}>
        <label>Usuario u organización de GitHub<input id="f-owner" value="${h(s.owner)}" autocapitalize="off" placeholder="tu-usuario"></label>
        <label>Repo privado de datos<input id="f-repo" value="${h(s.repo)}" autocapitalize="off"></label>
        <label>Token (fine-grained, solo ese repo)<input id="f-token" type="password" value="${h(s.token)}" placeholder="github_pat_…"></label>
        <p class="muted small">Permisos del token: <b>Contents: Read and write</b> y <b>Actions: Read and write</b>. Se guarda solo en este dispositivo.</p>
      </div>
      <button class="btn full" data-act="saveConn">Guardar y conectar</button></section>
      <section class="card soft-lav"><h3>¿Qué modo elijo?</h3><p class="small"><b>GitHub</b>: sincroniza móvil y ordenador y recibe los movimientos del banco y de los Atajos. <b>Este dispositivo</b>: todo se queda en este navegador (sin bancos automáticos). <b>Demo</b>: datos inventados para probar.</p></section>`; } },

  bancos: { title: 'Bancos', render() {
    const ses = S.estado?.sesiones || [];
    const pendingLink = JSON.parse(localStorage.getItem('finanzas.link') || 'null');
    return `<section class="card"><h3>Conexiones</h3>
      ${ses.length ? ses.map(x => { const d = Math.round((new Date(x.valid_until) - Date.now()) / 864e5); return `<div class="acc"><span class="bub sm">${d < 0 || x.estado === 'caducada' ? '🔴' : d < 15 ? '🟡' : '🟢'}</span><span class="grow"><b>${h(x.banco)}</b><small class="muted">${d < 0 ? 'Caducada' : `Válida ${d} días más`}${x.error ? ' · ' + h(x.error) : ''}</small></span><button class="btn sm ghost" data-act="linkStart" data-banco="${h(x.banco)}" data-pais="${h(x.pais || 'ES')}" data-cuenta="${h(x.cuenta || '')}">Renovar</button></div>`; }).join('') : '<p class="muted small">Todavía no hay bancos conectados.</p>'}
      <p class="muted small">Última sincronización: ${relTime(S.estado?.actualizado)}. Se sincroniza sola cada mañana.</p>
      <button class="btn full ghost" data-act="syncNow" ${store.mode !== 'github' ? 'disabled' : ''}>↻ Sincronizar ahora</button></section>
      <section class="card"><h3>Conectar un banco</h3>
        <label>Banco<select id="b-banco"><option value="Santander|ES|santander">Santander (España)</option><option value="Trade Republic|DE|trade-republic">Trade Republic</option><option value="otro">Otro…</option></select></label>
        <div id="b-otro" hidden><label>Nombre exacto en Enable Banking<input id="b-nombre" placeholder="p. ej. BBVA"></label><label>País (código)<input id="b-pais" value="ES" maxlength="2"></label></div>
        <button class="btn full" data-act="linkStart" ${store.mode !== 'github' ? 'disabled' : ''}>Conectar</button>
        <div id="linkbox">${pendingLink ? linkBox(pendingLink) : ''}</div>
        ${store.mode !== 'github' ? '<p class="muted small">Necesitas el modo GitHub para conectar bancos.</p>' : ''}
      </section>
      <section class="card soft-lav"><p class="small">La conexión usa Enable Banking (gratis para tus propias cuentas). Por ley (PSD2) el permiso dura entre 90 y 180 días: la app te avisa antes de que caduque y renovarlo es repetir este paso.</p></section>`; } },

  atajos: { title: 'Atajos de iPhone', render() {
    const s = store.s; const url = `https://api.github.com/repos/${s.owner || 'TU-USUARIO'}/${s.repo || 'finanzas-datos'}/dispatches`;
    const body = '{"event_type":"gasto","client_payload":{"importe":"[Importe]","comercio":"[Comercio]","tarjeta":"[Tarjeta]"}}';
    return `<section class="card"><h3>💳 Pagos con Apple Pay (automático)</h3>
      <ol class="steps"><li>Abre <b>Atajos → Automatización → Nueva automatización → Transacción</b>.</li>
      <li>En <b>Tarjeta</b> marca <b>Cobee</b>, <b>Santander crédito</b> y <b>Trade Republic</b>. <b>No</b> marques la de débito de Santander: esa ya llega por el banco. Marca <b>Ejecutar inmediatamente</b>.</li>
      <li>Añade la acción <b>Obtener contenido de URL</b> con:<br>• URL: <code class="copy" data-act="copy" data-text="${h(url)}">${h(url)}</code><br>• Método: <b>POST</b><br>• Cabeceras: <code class="copy" data-act="copy" data-text="Authorization">Authorization</code> = <code>Bearer TU_TOKEN</code> y <code class="copy" data-act="copy" data-text="Accept">Accept</code> = <code class="copy" data-act="copy" data-text="application/vnd.github+json">application/vnd.github+json</code><br>• Cuerpo: <b>JSON</b> con <code>event_type</code> = <code>gasto</code> y un diccionario <code>client_payload</code> con <code>importe</code> → variable <i>Importe</i>, <code>comercio</code> → <i>Comercio</i>, <code>tarjeta</code> → <i>Tarjeta</i>.</li></ol>
      <p class="muted small">Equivale a enviar: <code class="copy" data-act="copy" data-text="${h(body)}">${h(body)}</code></p>
      <p class="small">Cada pago aparece en la app en ~1 minuto, en su cuenta (Cobee, Santander crédito o Trade Republic según el nombre de la tarjeta) y ya categorizado por tus reglas. Si un pago llega también por el banco, se cuenta una sola vez.</p></section>
      <section class="card"><h3>💶 Gasto en efectivo (un toque)</h3>
      <ol class="steps"><li>Crea un atajo nuevo llamado <b>Gasto efectivo</b>.</li><li><b>Pedir entrada</b> (número): «¿Cuánto?» y otra (texto): «¿En qué?».</li><li><b>Obtener contenido de URL</b> igual que arriba, con <code>tarjeta</code> = <code>efectivo</code>.</li><li>Añádelo a la pantalla de inicio o al botón de Acción.</li></ol>
      <p class="muted small">Usa un token distinto al de la app, con permiso <b>Contents: Read and write</b> solo en tu repo de datos.</p></section>
      <section class="card soft-lav"><p class="small"><b>Cada tarjeta entra por una sola vía:</b><br>🔴 Cuenta Santander (nómina, recibos, Bizum, débito) → banco<br>💳 Santander crédito → atajo. La «liquidación de tarjetas de crédito» de principio de mes no cuenta como gasto y la app comprueba que cuadre<br>⚫️ Trade Republic → atajo<br>🍽️ Cobee → atajo · 💶 Efectivo → atajo manual<br>👯 Tricount → solo lo que pagaron otros</p></section>`; } },

  importar: { title: 'Importar', render() {
    return `<section class="card"><h3>👯 Tricount</h3><p class="small">Si Tricount te deja exportar (CSV o Excel), súbelo aquí. Se importa solo tu parte de lo que pagaron otros: lo que pagaste tú ya llega por el banco o el atajo.</p><label class="btn full ghost">Elegir CSV o Excel de Tricount<input type="file" accept=".csv,text/csv,.xlsx,.xls" hidden data-file="tricount"></label></section>
    <section class="card"><h3>🏦 Extracto de banco (CSV o Excel)</h3><p class="small">Para la tarjeta de crédito, meses antiguos o bancos sin conexión. Elige la cuenta al importar (p. ej. 💳 Santander crédito). Si un movimiento ya llegó por el atajo, se cuenta una sola vez. Los PDF todavía no: mándamelos y te los convierto.</p><label class="btn full ghost">Elegir CSV o Excel<input type="file" accept=".csv,text/csv,.xlsx,.xls" hidden data-file="banco"></label></section>
    <section class="card"><h3>📗 Histórico del Excel</h3><p class="small">El archivo <code>historico.json</code> con tus totales de 2022 a 2026. En modo GitHub súbelo a la raíz de tu repo de datos.</p><label class="btn full ghost">Elegir historico.json<input type="file" accept=".json,application/json" hidden data-file="historico"></label></section>
    <section class="card"><h3>♻️ Restaurar copia</h3><label class="btn full ghost">Elegir copia (.json)<input type="file" accept=".json" hidden data-file="backup"></label></section>`; } },

  perfil: { title: 'Perfil y fechas', render() {
    const c = cfg();
    return `<section class="card"><label>Tu nombre<input data-cfg="nombre" value="${h(c.nombre)}"></label>
      <label>Nombres con los que apareces en transferencias (separados por comas)<input data-cfg="misNombres" value="${h((c.misNombres || []).join(', '))}"></label>
      <label>Fecha de inicio de la app<input type="date" data-cfg="inicio" value="${h(c.inicio)}"></label>
      <p class="muted small">Antes de esta fecha se usan los totales del Excel; desde ella, los movimientos reales. Los movimientos del banco anteriores se ven en gris y no cuentan.</p>
      <label>Presupuesto total mensual (0 = suma de categorías)<input type="number" inputmode="decimal" data-cfg="presupuestoTotal" value="${c.presupuestoTotal || 0}"></label></section>`; } },

  categorias: { title: 'Categorías', render() {
    return cfg().categorias.map((c, i) => `<section class="card"><div class="row"><span class="bub" style="background:${c.color}">${h(c.emoji)}</span><input class="grow plain" data-catname="${i}" value="${h(c.name)}"><input class="emoji" data-catemoji="${i}" value="${h(c.emoji)}"></div>
      <div class="swatches">${COLORS.map(col => `<button class="sw ${col === c.color ? 'on' : ''}" style="background:${col}" data-act="catColor" data-i="${i}" data-col="${col}"></button>`).join('')}</div>
      <div class="chips wrap">${c.subs.map((s, j) => `<span class="chip">${h(s.name)} <button class="x" data-act="delSub" data-i="${i}" data-j="${j}">×</button></span>`).join('')}<button class="chip add" data-act="addSub" data-i="${i}">＋ Sub</button></div></section>`).join('') + `<button class="btn full" data-act="addCat">＋ Nueva categoría</button>`; } },

  reglas: { title: 'Reglas automáticas', render() {
    const c = cfg();
    return `<section class="card soft-lav"><p class="small">Cada movimiento nuevo se compara con estas reglas en orden; la primera que coincide le pone categoría y, si quieres, tu parte (½, ⅓…). Usa texto simple (<code>mercadona</code>) o una expresión entre barras (<code>/zara|mango/</code>).</p></section>
    <div class="card list">${c.reglas.map((r, i) => `<div class="rule"><button class="grow left" data-act="editRule" data-i="${i}"><b>${h(r.match)}</b><small class="muted">→ ${r.kind === 'reembolso' ? (r.resta === 'cat' ? `↩️ Resta de ${h(catLabel(r.cat, r.sub))}` : '↩️ Reembolso') : r.kind === 'transferencia' ? '🔄 Entre cuentas' : `${catEmoji(r.cat)} ${h(catById(c, r.cat)?.name || r.cat)} · ${h(subName(c, r.cat, r.sub))}`}${r.share && r.share !== 1 ? ` · tu parte ${Math.round(r.share * 100)}%` : ''}${r.acc ? ` · solo ${h(accById(c, r.acc).name)}` : ''}</small></button><button class="icon sm" data-act="ruleUp" data-i="${i}">↑</button></div>`).join('')}</div>
    <button class="btn full" data-act="editRule">＋ Nueva regla</button>`; } },

  presupuestos: { title: 'Presupuestos', render() {
    const c = cfg(); const avg = {};
    for (let k = 1; k <= 3; k++) { const st = monthStats(L, addMonths(ym(today), -k)); for (const [cat, v] of Object.entries(st.porCat)) avg[cat] = (avg[cat] || 0) + v / 3; }
    return `<section class="card"><p class="small muted">Límite mensual por categoría. Deja 0 para no controlarla. Entre paréntesis, tu media de los últimos 3 meses.</p>
    ${c.categorias.filter(x => x.kind === 'gasto').map(x => `<div class="budget-edit"><span class="bub sm" style="background:${x.color}">${x.emoji}</span><span class="grow">${h(x.name)} <small class="muted">(${eur(avg[x.id] || 0, true)})</small></span><input type="number" inputmode="decimal" data-budget="${x.id}" value="${c.presupuestos?.[x.id] || ''}" placeholder="0"></div>`).join('')}</section>`; } },

  recurrentes: { title: 'Recurrentes', render() {
    const c = cfg(); const sug = suggestRecurring(c, L);
    return `<section class="card soft-lav"><p class="small">Los <b>automáticos</b> se apuntan solos cada mes (ideal para el ingreso de Cobee). Los demás solo se vigilan: la app te enseña si ya se han cobrado.</p></section>
    <div class="card list">${(c.recurrentes || []).map((r, i) => `<button class="acc" data-act="editRec" data-i="${i}"><span class="bub sm" style="background:${catColor(r.cat)}">${catEmoji(r.cat)}</span><span class="grow"><b>${h(r.name)}</b><small class="muted">Día ${r.day} · ${r.auto ? 'automático' : 'vigilado'}${r.active ? '' : ' · pausado'}</small></span><b>${r.kind === 'ingreso' ? '+' : ''}${eur(r.amount)}</b></button>`).join('') || '<p class="muted small">Sin recurrentes.</p>'}</div>
    <button class="btn full" data-act="editRec">＋ Nuevo recurrente</button>
    ${sug.length ? `<section class="card"><h3>💡 Detectados en tus movimientos</h3>${sug.map((s, i) => `<div class="acc"><span class="grow"><b>${h(s.name)}</b><small class="muted">~${eur(s.amount)} al mes</small></span><button class="btn sm" data-act="addSug" data-i="${i}">Añadir</button></div>`).join('')}</section>` : ''}`; } },

  deudas: { title: 'Me deben', render() {
    const c = cfg(); const debts = (L.debts || []).filter(d => !d.anulada);
    const pend = debts.filter(d => !d.cobrado), done = debts.filter(d => d.cobrado).slice(0, 25);
    return `<section class="card"><div class="row"><h3>🔁 Adelantos de cada mes</h3><button class="link" data-act="editAdel">＋ Nuevo</button></div>
      ${(c.adelantos || []).map((a, i) => `<button class="acc" data-act="editAdel" data-i="${i}"><span class="bub sm">${a.active ? '🔁' : '⏸️'}</span><span class="grow"><b>${h(a.concepto)}</b><small class="muted">Día ${a.dia} · ${a.personas.map(p => `${h(p.nombre)} ${eur(p.importe)}`).join(', ')}</small></span>›</button>`).join('') || '<p class="muted small">Por ejemplo: pagas Wellhub por todos el día 3 y Lucía te devuelve 17,50 €. Cada mes la app espera su Bizum, lo detecta solo y te avisa si no llega.</p>'}</section>
      <section class="card"><div class="row"><h3>🕓 Pendientes ${pend.length ? `<span class="muted">${eur(pend.reduce((a, d) => a + d.importe, 0))}</span>` : ''}</h3><button class="link" data-act="addDebt">＋ Añadir</button></div>${pend.map(debtRow).join('') || '<p class="muted small">Nada pendiente ✨</p>'}</section>
      ${done.length ? `<section class="card"><h3>✅ Cobrados</h3>${done.map(debtRow).join('')}</section>` : ''}
      <section class="card soft-lav"><p class="small">Cómo detecta los cobros: un ingreso (Bizum o transferencia) que lleve el nombre de la persona y el mismo importe (±0,50 €) se marca solo como cobrado y cuenta como reembolso, no como ingreso. Si te pagan de otra forma, toca ✓.</p></section>`; } },

  cobee: { title: 'Cobee', render() {
    const c = cfg(); const rec = (c.recurrentes || []).find(r => r.id === 'rec-cobee');
    const months = Array.from({ length: 6 }, (_, i) => addMonths(ym(today), i - 5)).filter(m => m >= ym(c.inicio)).map(m => ({ m, ...cobeeStats(c, L, m) }));
    return `<section class="card"><p class="small">Cada mes se descuentan <b>${eur(rec?.amount || 0)}</b> de tu sueldo antes de impuestos y se cargan en la tarjeta. Lo que no gastas se queda en la tarjeta para el mes siguiente.</p>
      <label>Recarga mensual (€)<input type="number" inputmode="decimal" data-cobee="recarga" value="${rec?.amount || 0}"></label>
      <label>Día de la recarga<input type="number" inputmode="numeric" data-cobee="dia" value="${rec?.day || 1}"></label>
      <label>Saldo que tenía la tarjeta el ${new Date(c.inicio + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}<input type="number" inputmode="decimal" data-cobee="saldoInicial" value="${c.cobee?.saldoInicial || 0}"></label>
      <p class="muted small">Ese saldo inicial más las recargas menos lo que gastas da el saldo de cada mes.</p></section>
      <section class="card"><h3>Últimos meses</h3><div class="tablewrap"><table class="summary"><tr class="sec"><th>Mes</th><th>Recarga</th><th>Gastado</th><th>Sobra</th><th>Saldo</th></tr>
      ${months.map(x => `<tr><th>${MESES[+x.m.slice(5) - 1]}</th><td>${eur(x.recarga, true)}</td><td>${eur(x.gastado, true)}</td><td class="${x.sobra >= 0 ? 'good' : 'bad'}">${eur(x.sobra, true)}</td><td><b>${eur(x.saldo, true)}</b></td></tr>`).join('')}</table></div></section>`; } },

  exportar: { title: 'Exportar', render() {
    return `<section class="card"><button class="btn full" data-act="exportJSON">Descargar copia completa (JSON)</button><br><button class="btn full ghost" data-act="exportCSV">Descargar movimientos (CSV para Excel)</button>
    <p class="muted small">En modo GitHub tus datos ya tienen historial completo de versiones en el repo.</p></section>`; } },
};

function linkBox(p) {
  if (p.url) return `<div class="alert info"><p>Abre tu banco y autoriza el acceso. Al terminar volverás aquí.</p><a class="btn full" href="${h(p.url)}">Abrir ${h(p.banco)}</a></div><label>¿No vuelve sola? Pega aquí el código que aparece<input id="b-code" placeholder="código"></label><button class="btn full ghost" data-act="linkFinish">Terminar conexión</button>`;
  if (p.error) return `<div class="alert bad">${h(p.error)}</div>`;
  return `<div class="alert info">⏳ Preparando la conexión con ${h(p.banco)}… (tarda ~1 minuto)</div>`;
}

// ---------- hoja de edición de movimiento ----------
let draft = null;
function openTx(tx) {
  const isNew = !tx;
  tx = tx || { id: 'm-' + crypto.randomUUID(), date: iso(today), amount: 0, mine: 0, kind: 'gasto', acc: 'efectivo', src: 'manual', desc: '' };
  const fromBank = !isNew && tx.src !== 'manual' && tx.src !== 'import';
  const total = Math.abs(tx.amount);
  const share = total ? Math.abs((tx.mine ?? tx.amount) / tx.amount) : 1;
  const known = [1, 0.5, 0.3333, 0.25].find(v => Math.abs(v - share) < 0.002);
  draft = { ...tx, isNew, fromBank, total, myPart: Math.abs(tx.mine ?? tx.amount), share: known ?? share, custom: known === undefined, makeRule: false };
  if (tx.kind === 'reembolso' && !tx.resta && tx.porAsignar) { const p = propuesta(tx); if (p) Object.assign(draft, { resta: p.resta, restaDe: p.restaDe, cat: p.cat, sub: p.sub }); }
  renderSheet();
}
function renderSheet() {
  const c = cfg(), d = draft;
  if (d.src === 'historico') return sheet(`<h3>${catEmoji(d.cat)} ${h(d.desc)}</h3><p class="muted">Total mensual importado del Excel (${monthLabel(ym(d.date))}).</p><div class="big center">${eur(d.mine)}</div><p class="small muted">Para cambiarlo, edita el Excel y vuelve a generar el histórico.</p>`);
  const cats = c.categorias.filter(x => x.kind === (d.kind === 'reembolso' ? (d.resta === 'cat' ? 'gasto' : '-') : d.kind === 'transferencia' ? '-' : d.kind));
  const cat = cats.find(x => x.id === d.cat);
  const shares = [[1, 'Todo mío'], [0.5, '½'], [0.3333, '⅓'], [0.25, '¼']];
  const linked = (L.debts || []).filter(x => !x.sinAsignar && x.gastoId === d.id || (d.adelanto && x.adelanto === d.adelanto && ym(x.date) === ym(d.date)));
  const customShare = d.custom || !shares.some(([v]) => Math.abs(v - d.share) < 0.002);
  sheet(`
    <div class="sheet-head"><b>${d.isNew ? 'Nuevo movimiento' : 'Editar movimiento'}</b>${d.fromBank ? `<small class="muted">${accById(c, d.acc).emoji} ${h(accById(c, d.acc).name)} · ${h(d.src)}</small>` : ''}</div>
    ${d.liquidacion ? `<div class="alert ${d.cuadre && Math.abs(d.cuadre.dif) > 1 ? 'warn' : 'info'}">💳 Liquidación de la tarjeta de crédito: no cuenta como gasto (los pagos ya están apuntados uno a uno).${d.cuadre ? `<br>Pagos de ${MESES[+d.cuadre.mes.slice(5) - 1]} con la tarjeta: <b>${eur(d.cuadre.tarjeta)}</b> (${d.cuadre.n}) · liquidado <b>${eur(d.cuadre.liquidado)}</b> · ${Math.abs(d.cuadre.dif) <= 1 ? '✅ cuadra' : d.cuadre.dif > 0 ? `faltan ${eur(d.cuadre.dif)} por apuntar` : `sobran ${eur(-d.cuadre.dif)}`}` : '<br>Aún no hay pagos de la tarjeta del mes anterior para comparar.'}</div>` : ''}
    ${d.tambienAtajo ? '<div class="alert info">🔗 Este pago también llegó por el atajo del móvil; se cuenta una sola vez.</div>' : ''}
    <div class="seg small">${Object.entries(KINDS).map(([k, v]) => `<button class="${d.kind === k ? 'on' : ''}" data-act="dKind" data-k="${k}">${v.emoji} ${v.short}</button>`).join('')}</div>
    <div class="amount"><span>${d.kind === 'gasto' || d.kind === 'inversion' ? '−' : '+'}</span><input id="d-total" inputmode="decimal" value="${d.total ? String(d.total).replace('.', ',') : ''}" placeholder="0,00" ${d.fromBank ? 'readonly' : ''}><span>€</span></div>
    ${d.kind === 'gasto' ? `<div class="label">¿Compartido?</div><div class="chips wrap">${shares.map(([v, l]) => `<button class="chip ${!customShare && Math.abs(v - d.share) < 0.002 ? 'on' : ''}" data-act="dShare" data-v="${v}">${l}</button>`).join('')}<button class="chip ${customShare ? 'on' : ''}" data-act="dShare" data-v="custom">Otra</button></div>
      ${customShare || d.share !== 1 ? `<label class="inline">Mi parte <input id="d-mine" inputmode="decimal" value="${String(r2(customShare ? d.myPart : d.total * d.share)).replace('.', ',')}" ${customShare ? '' : 'readonly'}> €</label>
        ${linked.length ? `<div class="label">Te deben</div>${linked.map(debtRow).join('')}` : `<label>¿Quién te debe su parte?<input id="d-who" value="${h(d.who || '')}" placeholder="Carla, Paco 21, Ainhoa 90,5"></label>
        ${conocidos().length ? `<div class="chips wrap">${conocidos().map(n => `<button class="chip" data-act="dWho" data-n="${h(n)}">${h(n)}</button>`).join('')}</div>` : ''}
        <small class="muted">Aparecerá en 💸 Me deben aunque no pongas nombre. Si pones importes, tu parte es lo que sobra.</small>
        <label class="check"><input type="checkbox" id="d-monthly" ${d.monthly ? 'checked' : ''}> Se repite cada mes (como Wellhub)</label>`}` : ''}` : ''}
    ${d.kind === 'reembolso' ? restaPicker(d) : ''}
    ${d.kind === 'gasto' && d.recibido ? `<div class="alert info">↩️ Te han devuelto ${eur(d.recibido)} de este gasto (${d.devoluciones.length} Bizum${d.devoluciones.length > 1 ? 's' : ''}). Te cuenta ${eur(gastoDe(d))}.</div>` : ''}
    ${cats.length ? `<div class="label">Categoría</div><div class="catgrid">${cats.map(x => `<button class="catbtn ${d.cat === x.id ? 'on' : ''}" style="--c:${x.color}" data-act="dCat" data-cat="${x.id}"><span>${x.emoji}</span><small>${h(x.name)}</small></button>`).join('')}</div>` : ''}
    ${cat ? `<div class="chips wrap">${cat.subs.map(s => `<button class="chip ${d.sub === s.id ? 'on' : ''}" data-act="dSub" data-sub="${s.id}">${h(s.name)}</button>`).join('')}</div>` : ''}
    <label>Concepto<input id="d-desc" value="${h(d.desc)}" placeholder="¿En qué?"></label>
    <div class="two"><label>Fecha<input id="d-date" type="date" value="${h(d.date)}" ${d.fromBank ? 'readonly' : ''}></label>
    <label>Cuenta<select id="d-acc" ${d.fromBank ? 'disabled' : ''}>${c.cuentas.filter(a => a.id !== 'historico').map(a => `<option value="${a.id}" ${a.id === d.acc ? 'selected' : ''}>${a.emoji} ${h(a.name)}</option>`).join('')}</select></label></div>
    <label>Nota<input id="d-note" value="${h(d.note || '')}" placeholder="Opcional"></label>
    ${d.fromBank && merchantKey(d) && (d.kind !== 'reembolso' || d.resta === 'cat') ? `<label class="check"><input type="checkbox" id="d-rule" ${d.makeRule ? 'checked' : ''}> Aplicar siempre a «${h(merchantKey(d))}» (crea una regla)</label>` : ''}
    <button class="btn full" data-act="dSave">Guardar</button>
    ${!d.isNew ? `<button class="btn full ghost danger" data-act="dDelete">${d.fromBank ? 'Ocultar movimiento' : 'Borrar'}</button>` : ''}`);
  if (d.isNew) setTimeout(() => $('#d-total')?.focus(), 250);
}
function readDraftInputs() {
  const d = draft; if (!d) return;
  if ($('#d-total') && !d.fromBank) d.total = Math.abs(parseAmount($('#d-total').value));
  if ($('#d-mine') && d.custom) d.myPart = Math.abs(parseAmount($('#d-mine').value));
  if ($('#d-desc')) d.desc = $('#d-desc').value;
  if ($('#d-date')) d.date = $('#d-date').value || d.date;
  if ($('#d-acc')) d.acc = $('#d-acc').value;
  if ($('#d-note')) d.note = $('#d-note').value;
  d.makeRule = $('#d-rule') ? $('#d-rule').checked : false;
  if ($('#d-who')) d.who = $('#d-who').value;
  if ($('#d-monthly')) d.monthly = $('#d-monthly').checked;
}
async function saveDraft() {
  readDraftInputs(); const d = draft; const c = cfg();
  if (!d.total) return toast('Pon un importe');
  if (d.kind === 'reembolso' && !d.saldaDeuda && (d.isNew || d.amount > 0)) {
    if (!d.resta) return toast('Elige de qué lo resto (o «De nada»)');
    if (d.resta === 'gasto' && !d.restaDe) return toast('Elige el gasto');
    if (d.resta === 'cat' && !d.cat) return toast('Elige la categoría');
  }
  const neg = ['gasto', 'inversion'].includes(d.kind) || (d.kind === 'transferencia' && d.amount < 0);
  const amount = d.fromBank ? d.amount : r2((neg ? -1 : 1) * d.total);
  const part = d.custom ? Math.min(d.myPart, Math.abs(amount)) : Math.abs(amount) * d.share;
  let mine = d.kind === 'gasto' ? r2(Math.sign(amount) * part) : amount;
  if (['transferencia', 'reembolso'].includes(d.kind)) mine = amount;
  const who = parseWho(d.who);
  // si indicas importes por persona (Paco 21, Carla 56…), tu parte es lo que sobra
  if (d.kind === 'gasto' && who.length && who.every(p => p.importe > 0)) {
    const fijo = who.reduce((a, p) => a + p.importe, 0);
    if (fijo < Math.abs(amount)) mine = r2(Math.sign(amount) * (Math.abs(amount) - fijo));
  }
  const patch = { kind: d.kind, cat: d.cat || null, sub: d.sub || null, mine, desc: d.desc, note: d.note, resta: d.kind === 'reembolso' ? d.resta || null : null, restaDe: d.kind === 'reembolso' && d.resta === 'gasto' ? d.restaDe : null };
  const resto = r2(Math.abs(amount) - Math.abs(mine));
  const previas = d.isNew ? [] : (L.debts || []).filter(x => x.gastoId === d.id && x.origen === 'manual' && !x.cobrado);
  if (d.kind !== 'gasto' || resto < 0.01) { for (const x of previas) store.upsertDebt({ id: x.id, deleted: true }); }
  else if (who.length && !previas.length) {
    const concepto = d.desc || 'Adelanto';
    if (d.monthly) {
      c.adelantos = c.adelantos || [];
      c.adelantos.push({ id: 'adel-' + Date.now(), concepto, match: merchantKey(d) || normText(concepto), dia: Math.min(28, +d.date.slice(8, 10)), plazo: 7, active: true, desde: ym(d.date), personas: repartir(who, resto).map(p => ({ nombre: p.nombre, importe: p.importe })) });
      store.saveConfig();
    } else for (const p of repartir(who, resto)) store.upsertDebt({ id: 'd-' + crypto.randomUUID(), persona: p.nombre, concepto, importe: p.importe, date: d.date, plazo: 7, gastoId: d.id });
  }
  if (d.fromBank) {
    await store.override(d.id, patch);
    if (d.makeRule) {
      c.reglas.unshift({ id: 'r-' + Date.now(), match: merchantKey(d), cat: d.cat, sub: d.sub, kind: d.kind, sign: amount < 0 ? '-' : '+', share: d.kind === 'gasto' && amount ? r2(mine / amount) : 1, acc: '', ...(d.kind === 'reembolso' ? { resta: 'cat' } : {}) });
      store.saveConfig(); toast('Guardado y regla creada 🪄');
    } else toast('Guardado');
  } else {
    await store.upsertManual({ id: d.id, date: d.date, amount, mine, kind: d.kind, cat: d.cat || null, sub: d.sub || null, acc: d.acc, desc: d.desc, note: d.note, resta: patch.resta, restaDe: patch.restaDe, src: d.src || 'manual' });
    toast(d.isNew ? 'Apuntado ✨' : 'Guardado');
  }
  closeSheet();
}

// ---------- hojas auxiliares ----------
function sheet(html) { $('#sheet .content').innerHTML = html; $('#sheet').classList.add('open'); document.body.classList.add('noscroll'); }
function closeSheet() { $('#sheet').classList.remove('open'); document.body.classList.remove('noscroll'); draft = null; }

function formSheet(title, fields, onSave, extra = '') {
  sheet(`<div class="sheet-head"><b>${title}</b></div>${fields.map(f => f.type === 'select'
    ? `<label>${f.label}<select data-f="${f.k}">${f.options.map(([v, l]) => `<option value="${h(v)}" ${String(v) === String(f.value ?? '') ? 'selected' : ''}>${h(l)}</option>`).join('')}</select></label>`
    : f.type === 'check' ? `<label class="check"><input type="checkbox" data-f="${f.k}" ${f.value ? 'checked' : ''}> ${f.label}</label>`
    : `<label>${f.label}<input data-f="${f.k}" type="${f.type || 'text'}" ${f.type === 'number' ? 'inputmode="decimal" step="any"' : ''} value="${h(f.value ?? '')}" placeholder="${h(f.ph || '')}"></label>`).join('')}
    <button class="btn full" id="fs-save">Guardar</button>${extra}`);
  $('#fs-save').onclick = () => {
    const v = {}; document.querySelectorAll('#sheet [data-f]').forEach(el => v[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? parseAmount(el.value) : el.value);
    onSave(v); closeSheet();
  };
}
const catOptions = (kind) => cfg().categorias.filter(c => !kind || c.kind === kind).flatMap(c => c.subs.map(s => [`${c.id}/${s.id}`, `${c.emoji} ${c.name} · ${s.name}`]));

function editRule(i) {
  const c = cfg(); const r = i !== undefined ? c.reglas[i] : { match: '', cat: 'otros', sub: 'otros', kind: 'gasto', share: 1, sign: '', acc: '' };
  formSheet(i !== undefined ? 'Editar regla' : 'Nueva regla', [
    { k: 'match', label: 'Si el concepto contiene', value: r.match, ph: 'mercadona  o  /zara|mango/' },
    { k: 'kind', label: 'Tipo', type: 'select', value: r.kind, options: Object.entries(KINDS).map(([k, v]) => [k, `${v.emoji} ${v.name}`]) },
    { k: 'cs', label: 'Categoría', type: 'select', value: `${r.cat}/${r.sub}`, options: catOptions() },
    { k: 'share', label: 'Tu parte', type: 'select', value: r.share || 1, options: [[1, 'Todo'], [0.5, 'La mitad'], [0.3333, 'Un tercio'], [0.25, 'Un cuarto']] },
    { k: 'sign', label: 'Aplicar a', type: 'select', value: r.sign || '', options: [['', 'Cargos e ingresos'], ['-', 'Solo cargos'], ['+', 'Solo ingresos']] },
    { k: 'acc', label: 'Solo en la cuenta', type: 'select', value: r.acc || '', options: [['', 'Cualquiera'], ...c.cuentas.map(a => [a.id, a.name])] },
  ], v => {
    const [cat, sub] = v.cs.split('/');
    const nr = { ...r, id: r.id || 'r-' + Date.now(), match: v.match.trim(), kind: v.kind, cat, sub, share: Number(v.share), sign: v.sign, acc: v.acc };
    if (nr.kind === 'reembolso' && nr.cat !== 'otros' && catById(c, nr.cat)?.kind === 'gasto') nr.resta = 'cat'; else delete nr.resta;
    if (!nr.match) return;
    if (i !== undefined) c.reglas[i] = nr; else c.reglas.unshift(nr);
    const n = L.filter(t => t.src !== 'historico' && applyRules({ reglas: [nr] }, t).ruled).length;
    store.saveConfig(); toast(`Regla guardada · coincide con ${n} movimientos`);
  }, i !== undefined ? `<button class="btn full ghost danger" id="fs-del">Borrar regla</button>` : '');
  if (i !== undefined) $('#fs-del').onclick = () => { c.reglas.splice(i, 1); store.saveConfig(); closeSheet(); };
}

function editRec(i, preset) {
  const c = cfg(); const r = i !== undefined ? c.recurrentes[i] : (preset || { name: '', match: '', amount: 0, kind: 'gasto', cat: 'fijos', sub: 'movil', acc: 'santander', day: 1, auto: false, active: true });
  formSheet(i !== undefined ? 'Editar recurrente' : 'Nuevo recurrente', [
    { k: 'name', label: 'Nombre', value: r.name },
    { k: 'amount', label: 'Importe', type: 'number', value: r.amount },
    { k: 'kind', label: 'Tipo', type: 'select', value: r.kind, options: [['gasto', 'Gasto'], ['ingreso', 'Ingreso']] },
    { k: 'cs', label: 'Categoría', type: 'select', value: `${r.cat}/${r.sub}`, options: catOptions() },
    { k: 'acc', label: 'Cuenta', type: 'select', value: r.acc, options: c.cuentas.map(a => [a.id, a.name]) },
    { k: 'day', label: 'Día del mes', type: 'number', value: r.day },
    { k: 'match', label: 'Texto para reconocerlo en el banco', value: r.match },
    { k: 'auto', label: 'Apuntarlo automáticamente cada mes (si no llega por banco, p. ej. Cobee)', type: 'check', value: r.auto },
    { k: 'active', label: 'Activo', type: 'check', value: r.active },
  ], v => {
    const [cat, sub] = v.cs.split('/');
    const nr = { ...r, id: r.id || 'rec-' + Date.now(), name: v.name, amount: Math.abs(v.amount), kind: v.kind, cat, sub, acc: v.acc, day: Math.max(1, Math.min(28, Math.round(v.day) || 1)), match: v.match, auto: v.auto, active: v.active, desde: r.desde || ym(today) };
    if (i !== undefined) c.recurrentes[i] = nr; else (c.recurrentes = c.recurrentes || []).push(nr);
    store.saveConfig(); toast('Recurrente guardado');
  }, i !== undefined ? `<button class="btn full ghost danger" id="fs-del">Borrar</button>` : '');
  if (i !== undefined) $('#fs-del').onclick = () => { c.recurrentes.splice(i, 1); store.saveConfig(); closeSheet(); };
}

function editManual(id) {
  const c = cfg(); const list = c.patrimonio.manuales; const i = list.findIndex(m => m.id === id); const m = i >= 0 ? list[i] : { name: '', emoji: '💼', saldo: 0, inversion: '' };
  const invSubs = catById(c, 'inversion')?.subs || [];
  formSheet(i >= 0 ? m.name : 'Nueva cuenta o inversión', [
    { k: 'name', label: 'Nombre', value: m.name }, { k: 'emoji', label: 'Emoji', value: m.emoji },
    { k: 'saldo', label: 'Saldo / valor actual', type: 'number', value: m.saldo },
    { k: 'inversion', label: 'Sumar como aportado las inversiones de', type: 'select', value: m.inversion || '', options: [['', 'Nada (no es inversión)'], ...invSubs.map(s => [s.id, s.name])] },
  ], v => {
    const nm = { ...m, id: m.id || 'm' + Date.now(), name: v.name, emoji: v.emoji, saldo: r2(v.saldo), inversion: v.inversion, fecha: iso(today) };
    if (i >= 0) list[i] = nm; else list.push(nm);
    store.saveConfig(); toast('Actualizado');
  }, i >= 0 ? `<button class="btn full ghost danger" id="fs-del">Eliminar</button>` : '');
  if (i >= 0) $('#fs-del').onclick = () => { list.splice(i, 1); store.saveConfig(); closeSheet(); };
}

function editGoal(id) {
  const c = cfg(); c.objetivos = c.objetivos || []; const i = c.objetivos.findIndex(g => g.id === id); const g = i >= 0 ? c.objetivos[i] : { name: '', emoji: '🎯', target: 1000, saved: 0, deadline: '', color: COLORS[c.objetivos.length % COLORS.length] };
  formSheet(i >= 0 ? 'Editar objetivo' : 'Nuevo objetivo', [
    { k: 'name', label: 'Nombre', value: g.name, ph: 'Viaje, colchón, entrada…' }, { k: 'emoji', label: 'Emoji', value: g.emoji },
    { k: 'target', label: 'Meta (€)', type: 'number', value: g.target }, { k: 'saved', label: 'Ahorrado hasta ahora (€)', type: 'number', value: g.saved },
    { k: 'deadline', label: 'Fecha objetivo (opcional)', type: 'date', value: g.deadline },
  ], v => {
    const ng = { ...g, id: g.id || 'o' + Date.now(), ...v, target: Math.abs(v.target), saved: Math.abs(v.saved) };
    if (i >= 0) c.objetivos[i] = ng; else c.objetivos.push(ng);
    store.saveConfig(); toast('Objetivo guardado 🎯');
  }, i >= 0 ? `<button class="btn full ghost danger" id="fs-del">Borrar objetivo</button>` : '');
  if (i >= 0) $('#fs-del').onclick = () => { c.objetivos.splice(i, 1); store.saveConfig(); closeSheet(); };
}

function catDetail(cat) {
  const c = cfg(); const x = catById(c, cat);
  const months = Array.from({ length: 12 }, (_, i) => addMonths(ym(today), i - 11));
  const vals = months.map(m => monthStats(L, m).porCat[cat] || 0);
  const avg = vals.reduce((a, b) => a + b, 0) / (vals.filter(Boolean).length || 1);
  const recent = L.filter(t => t.cat === cat && (t.kind === 'gasto' || t.restaCat) && t.src !== 'historico').slice(0, 12);
  sheet(`<div class="sheet-head"><b>${x?.emoji || '❔'} ${h(x?.name || 'Sin categoría')}</b><small class="muted">Media ${eur(avg, true)}/mes · últimos 12 meses</small></div>
    ${groupedBars({ labels: months.map(m => MES_CORTO[+m.slice(5) - 1][0].toUpperCase()), series: [{ name: x?.name || '', color: x?.color || '#ddd', values: vals }], height: 170, highlight: 11 })}
    <div class="list">${recent.map(txRow).join('') || '<p class="muted small">Sin movimientos detallados aún.</p>'}</div>`);
}

// ---------- importación ----------
function importCSV(kind, text, name = '') {
  const p = parseCSV(text); const H = p.headers;
  const opts = H.map((x, i) => [i, x]);
  const isT = kind === 'tricount';
  const me = normText(cfg().nombre);
  const shareIdx = H.findIndex(x => normText(x).includes(me) && /impact|para|for|afect|share|parte/.test(normText(x)));
  const fields = isT ? [
    { k: 'date', label: 'Columna de fecha', type: 'select', value: guess(H, ['date', 'fecha']), options: opts },
    { k: 'desc', label: 'Columna de concepto', type: 'select', value: guess(H, ['title', 'titulo', 'concepto', 'descrip']), options: opts },
    { k: 'paidBy', label: 'Columna "pagado por"', type: 'select', value: guess(H, ['paid by', 'pagado', 'payer']), options: opts },
    { k: 'share', label: 'Columna con TU parte', type: 'select', value: shareIdx >= 0 ? shareIdx : guess(H, [me]), options: opts },
    { k: 'me', label: 'Tu nombre en el Tricount', value: cfg().nombre },
    { k: 'skipMine', label: 'Saltar lo que pagué yo (ya llega por el banco o el atajo)', type: 'check', value: true },
  ] : [
    { k: 'date', label: 'Columna de fecha', type: 'select', value: guess(H, ['fecha', 'date', 'f. valor', 'operaci']), options: opts },
    { k: 'desc', label: 'Columna de concepto', type: 'select', value: guess(H, ['concepto', 'descrip', 'detalle', 'title']), options: opts },
    { k: 'amount', label: 'Columna de importe (con signo)', type: 'select', value: guess(H, ['importe', 'amount', 'cantidad']), options: [[-1, 'Tengo columnas Cargo y Abono'], ...opts] },
    { k: 'cargo', label: 'Cargo (si aplica)', type: 'select', value: guess(H, ['cargo', 'debe', 'debit']), options: [[-1, '—'], ...opts] },
    { k: 'abono', label: 'Abono (si aplica)', type: 'select', value: guess(H, ['abono', 'haber', 'credit']), options: [[-1, '—'], ...opts] },
    { k: 'acc', label: 'Cuenta', type: 'select', value: /tarjeta|credito|crédito/i.test(name || '') ? 'santander-credito' : 'santander', options: cfg().cuentas.map(a => [a.id, a.name]) },
  ];
  formSheet(`Importar ${isT ? 'Tricount' : 'CSV'} · ${p.rows.length} filas`, fields, v => {
    const map = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'string' && /^-?\d+$/.test(x) ? Number(x) : x]));
    const txs = toTransactions(p, map, { acc: isT ? 'tricount' : v.acc, tricount: isT, me: v.me, skipMine: v.skipMine });
    const existing = new Set((S.user.manual || []).map(t => t.id));
    const fresh = txs.filter(t => !existing.has(t.id));
    S.user.manual = [...(S.user.manual || []), ...fresh];
    store.saveUser(); toast(`Importados ${fresh.length} movimientos${txs.length - fresh.length ? ` (${txs.length - fresh.length} ya estaban)` : ''}`);
  });
}

// ---------- conexión bancaria ----------
function handleBankCallback() {
  const q = new URLSearchParams(location.search);
  if (q.get('error')) { history.replaceState(null, '', location.pathname); setTimeout(() => toast('El banco no autorizó la conexión: ' + q.get('error'), 6000), 800); return; }
  if (!q.get('code')) return;
  const link = JSON.parse(localStorage.getItem('finanzas.link') || 'null') || {};
  localStorage.setItem('finanzas.link', JSON.stringify({ ...link, code: q.get('code'), nonce: q.get('state') || link.nonce }));
  history.replaceState(null, '', location.pathname);
  ui.tab = 'ajustes'; ui.sub = 'bancos';
  setTimeout(() => linkFinish(q.get('code'), q.get('state')), 600);
}
async function linkStart(el) {
  if (store.mode !== 'github') return toast('Activa el modo GitHub primero');
  let banco, pais, cuenta;
  if (el.dataset.banco) ({ banco, pais, cuenta } = el.dataset);
  else {
    const v = $('#b-banco').value;
    if (v === 'otro') { banco = $('#b-nombre').value.trim(); pais = $('#b-pais').value.trim().toUpperCase(); cuenta = normText(banco).replace(/\s+/g, '-'); }
    else [banco, pais, cuenta] = v.split('|');
  }
  if (!banco) return toast('Indica el banco');
  const nonce = Math.random().toString(36).slice(2, 12);
  const link = { banco, pais, cuenta, nonce };
  localStorage.setItem('finanzas.link', JSON.stringify(link));
  $('#linkbox').innerHTML = linkBox(link);
  try {
    const gh = store.gh();
    await gh.dispatch('finanzas.yml', { accion: 'iniciar', banco, pais, cuenta: cuenta || '', nonce, redirect: location.origin + location.pathname, code: '' });
    for (let i = 0; i < 45; i++) {
      await new Promise(r => setTimeout(r, 4000));
      const r = await gh.get(`data/link/${nonce}.json`);
      if (r.data?.url || r.data?.error) { Object.assign(link, r.data); localStorage.setItem('finanzas.link', JSON.stringify(link)); if ($('#linkbox')) $('#linkbox').innerHTML = linkBox(link); return; }
    }
    throw new Error('El flujo tarda demasiado. Mira la pestaña Actions de tu repo de datos.');
  } catch (e) { link.error = e.message; localStorage.setItem('finanzas.link', JSON.stringify(link)); if ($('#linkbox')) $('#linkbox').innerHTML = linkBox(link); }
}
async function linkFinish(code, nonce) {
  const link = JSON.parse(localStorage.getItem('finanzas.link') || '{}');
  code = code || $('#b-code')?.value.trim() || link.code; nonce = nonce || link.nonce;
  if (!code) return toast('Falta el código');
  if (store.mode !== 'github') { render(); return toast('Abre la app donde tengas el modo GitHub y pega el código: ' + code, 8000); }
  try {
    await store.gh().dispatch('finanzas.yml', { accion: 'finalizar', banco: link.banco || '', pais: link.pais || '', cuenta: link.cuenta || '', nonce: nonce || '', redirect: '', code });
    localStorage.removeItem('finanzas.link');
    toast('¡Conectado! En 1–2 minutos verás tus movimientos 🎉', 5000);
    setTimeout(async () => { S = await store.load({ fresh: true }); recompute(); render(); }, 90000);
    render();
  } catch (e) { toast(e.message, 5000); }
}

// ---------- exportar ----------
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function exportCSV() {
  const c = cfg(); const rows = [['Fecha', 'Concepto', 'Tipo', 'Categoría', 'Subcategoría', 'Cuenta', 'Importe total', 'Mi parte', 'Cuenta como gasto', 'Nota']];
  for (const t of [...L].reverse()) rows.push([t.date, t.desc, KINDS[t.kind]?.name || t.kind, catById(c, t.cat)?.name || '', subName(c, t.cat, t.sub), accById(c, t.acc).name, String(t.amount).replace('.', ','), String(t.mine).replace('.', ','), String(gastoDe(t)).replace('.', ','), t.note || '']);
  download(`movimientos-${iso(today)}.csv`, '﻿' + rows.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(';')).join('\n'), 'text/csv');
}

// ---------- eventos ----------
const A = {
  goto: d => { ui.tab = d.tab; ui.sub = d.sub || null; if (d.tab === 'movs') { ui.filter = 'todos'; ui.q = ''; } render(); scrollTo(0, 0); },
  tab: d => A.goto({ tab: d.tab }),
  month: d => { ui.month = addMonths(ui.month, +d.d); render(); },
  year: d => { ui.year = d.y; render(); },
  filter: d => { ui.filter = d.f; ui.acc = ''; ui.q = ''; render(); },
  filterAcc: d => { ui.acc = ui.acc === d.acc ? '' : d.acc; ui.filter = 'todos'; render(); },
  pending: () => { ui.tab = 'movs'; ui.filter = 'pend'; ui.q = ''; render(); },
  refresh: async () => { toast('Actualizando…'); try { S = await store.load({ fresh: true }); recompute(); render(); toast('Al día ✨'); } catch (e) { toast(e.message); } },
  add: () => openTx(),
  editTx: d => { const t = L.find(x => x.id === d.id); if (t) openTx(t); },
  dKind: d => {
    readDraftInputs(); const k = d.k, c = cfg(); draft.kind = k;
    if (k === 'ingreso') draft.cat = 'ingresos';
    else if (k === 'inversion') draft.cat = 'inversion';
    else if (k === 'gasto') { if (catById(c, draft.cat)?.kind !== 'gasto') draft.cat = null; }
    else draft.cat = null;
    if (k === 'reembolso') { const p = propuesta({ ...draft, amount: draft.total }); Object.assign(draft, p ? { resta: p.resta, restaDe: p.restaDe, cat: p.cat, sub: p.sub } : { resta: undefined, restaDe: null }); }
    const cat = catById(c, draft.cat);
    draft.sub = cat ? (cat.subs.find(s => s.id === draft.sub)?.id || cat.subs[0]?.id) : null;
    renderSheet();
  },
  dWho: d => { readDraftInputs(); draft.who = (draft.who ? draft.who.replace(/[,;\s]+$/, '') + ', ' : '') + d.n; renderSheet(); },
  debtAssign: d => { closeSheet(); asignarDeuda(d.id); },
  dShare: d => { readDraftInputs(); if (d.v === 'custom') draft.custom = true; else { draft.custom = false; draft.share = Number(d.v); draft.myPart = r2(draft.total * draft.share); } renderSheet(); },
  dCat: d => { readDraftInputs(); draft.cat = d.cat; draft.sub = catById(cfg(), d.cat)?.subs[0]?.id; renderSheet(); },
  dSub: d => { readDraftInputs(); draft.sub = d.sub; renderSheet(); },
  dResta: d => { readDraftInputs(); draft.resta = d.k; if (d.k === 'cat' && catById(cfg(), draft.cat)?.kind !== 'gasto') { draft.cat = null; draft.sub = null; } renderSheet(); },
  dRestaDe: d => { readDraftInputs(); const g = L.find(x => x.id === d.id); if (!g) return; Object.assign(draft, { restaDe: g.id, cat: g.cat || null, sub: g.sub || null }); renderSheet(); },
  dVerMas: () => { readDraftInputs(); draft.verMas = true; renderSheet(); },
  restaOk: async d => { const t = L.find(x => x.id === d.id), p = t && propuesta(t); if (!p) return; const cambio = { kind: 'reembolso', mine: t.amount, resta: p.resta, restaDe: p.restaDe, cat: p.cat, sub: p.sub }, m = (S.user.manual || []).find(x => x.id === t.id); if (m) await store.upsertManual({ ...m, ...cambio }); else await store.override(t.id, cambio); toast(`Restado de ${p.texto}`); },
  dSave: () => saveDraft(),
  dDelete: async (d, el) => { if (!el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Toca otra vez para confirmar'; return; } await store.deleteTx(draft); closeSheet(); toast('Hecho'); },
  close: () => closeSheet(),
  sub: d => { if (d.tab) ui.tab = d.tab; ui.sub = d.sub || null; closeSheet(); render(); scrollTo(0, 0); },
  catdetail: d => catDetail(d.cat),
  toggleRow: d => { ui.open[d.cat] = !ui.open[d.cat]; render(); },
  setMode: d => { store.s.mode = d.mode; $('#ghform').hidden = d.mode !== 'github'; document.querySelectorAll('.seg [data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === d.mode)); },
  saveConn: async () => {
    const s = store.s;
    if (s.mode === 'github') {
      Object.assign(s, { owner: $('#f-owner').value.trim(), repo: $('#f-repo').value.trim(), token: $('#f-token').value.trim() });
      try { await new GitHub(s).ping(); } catch (e) { return toast(e.message, 5000); }
    }
    settings.set(s); toast('Conectando…');
    try { S = null; store.state = null; S = await store.load({ fresh: true }); recompute(); ui.tab = 'inicio'; ui.sub = null; render(); toast('¡Listo! 🎉'); } catch (e) { toast(e.message, 5000); }
  },
  syncNow: async () => { try { await store.gh().dispatch('finanzas.yml', { accion: 'sync', banco: '', pais: 'ES', cuenta: '', nonce: '', redirect: '', code: '' }); toast('Sincronizando… vuelve a abrir en 1–2 min', 4000); setTimeout(A.refresh, 75000); } catch (e) { toast(e.message, 5000); } },
  linkStart: (d, el) => linkStart(el),
  linkFinish: () => linkFinish(),
  editRule: d => editRule(d.i !== undefined ? +d.i : undefined),
  ruleUp: d => { const r = cfg().reglas; const i = +d.i; if (i > 0) { [r[i - 1], r[i]] = [r[i], r[i - 1]]; store.saveConfig(); } },
  editRec: d => editRec(d.i !== undefined ? +d.i : undefined),
  addSug: d => editRec(undefined, { ...suggestRecurring(cfg(), L)[+d.i], auto: false, active: true }),
  editManual: d => editManual(d.id),
  editGoal: d => editGoal(d.id),
  contribute: d => { const g = cfg().objetivos.find(x => x.id === d.id); formSheet(`Aportar a ${g.name}`, [{ k: 'v', label: 'Cantidad (€)', type: 'number', value: '' }], v => { g.saved = r2((g.saved || 0) + v.v); (g.aportes = g.aportes || []).push({ date: iso(today), amount: v.v }); store.saveConfig(); toast(g.saved >= g.target ? '¡Objetivo conseguido! 🎉' : 'Aportación guardada 🌱'); }); },
  catColor: d => { cfg().categorias[+d.i].color = d.col; store.saveConfig(); },
  addSub: d => formSheet('Nueva subcategoría', [{ k: 'n', label: 'Nombre' }], v => { const n = v.n.trim(); if (!n) return; const c = cfg().categorias[+d.i]; c.subs.push({ id: normText(n).replace(/\W+/g, '-'), name: n }); store.saveConfig(); }),
  delSub: d => { const c = cfg().categorias[+d.i]; if (c.subs.length < 2) return toast('Deja al menos una'); c.subs.splice(+d.j, 1); store.saveConfig(); },
  addCat: () => formSheet('Nueva categoría', [{ k: 'n', label: 'Nombre' }], v => { const n = v.n.trim(); if (!n) return; cfg().categorias.splice(cfg().categorias.findIndex(c => c.id === 'otros'), 0, { id: normText(n).replace(/\W+/g, '-'), name: n, emoji: '✨', color: COLORS[cfg().categorias.length % COLORS.length], kind: 'gasto', subs: [{ id: 'general', name: 'General' }] }); store.saveConfig(); }),
  addDebt: () => addDebt(),
  debtSheet: d => debtSheet(d.id),
  debtPaid: d => { store.debtState(d.id, { cobrado: true, fechaCobro: iso(today), manual: true }); closeSheet(); toast('¡Cobrado! 🎉'); },
  debtUndo: d => { store.debtState(d.id, { cobrado: false, txId: null, noAuto: true }); closeSheet(); },
  debtSkip: d => { store.debtState(d.id, { cobrado: true, anulada: true }); closeSheet(); toast('Quitado de este mes'); },
  debtDelete: d => { store.upsertDebt({ id: d.id, deleted: true }); closeSheet(); toast('Borrado'); },
  debtRemind: async d => {
    const x = (L.debts || []).find(y => y.id === d.id); if (!x) return;
    const text = remindText(x);
    try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); toast('Mensaje copiado, pégalo en WhatsApp 📋', 3500); } catch { toast(text, 6000); }
  },
  editAdel: d => editAdel(d.i !== undefined ? +d.i : undefined),
  exportJSON: () => download(`finanzas-copia-${iso(today)}.json`, JSON.stringify(exportLocalBackup(S), null, 1), 'application/json'),
  exportCSV: () => exportCSV(),
  copy: async d => { try { await navigator.clipboard.writeText(d.text); toast('Copiado 📋'); } catch { toast(d.text); } },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  if (el.tagName === 'A') return;
  const fn = A[el.dataset.act]; if (fn) { e.preventDefault(); fn(el.dataset, el); }
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.input === 'q') { ui.q = el.value; clearTimeout(el._t); el._t = setTimeout(() => { const pos = el.selectionStart; render(); const n = $('[data-input="q"]'); n.focus(); n.setSelectionRange(pos, pos); }, 250); }
});
document.addEventListener('change', e => {
  const el = e.target; const c = S && cfg();
  if (el.dataset.cfg) { const k = el.dataset.cfg; c[k] = k === 'misNombres' ? el.value.split(',').map(s => s.trim()).filter(Boolean) : k === 'presupuestoTotal' ? parseAmount(el.value) : el.value; store.saveConfig(); toast('Guardado'); }
  if (el.dataset.cobee) {
    const k = el.dataset.cobee; const v = parseAmount(el.value);
    if (k === 'saldoInicial') { c.cobee = { ...(c.cobee || {}), saldoInicial: v }; }
    else {
      c.recurrentes = c.recurrentes || [];
      let rec = c.recurrentes.find(r => r.id === 'rec-cobee');
      if (!rec) c.recurrentes.push(rec = { id: 'rec-cobee', name: 'Cobee', match: 'cobee', amount: 220, kind: 'ingreso', cat: 'ingresos', sub: 'cobee', acc: 'cobee', day: 1, auto: true, active: true });
      if (k === 'recarga') rec.amount = Math.abs(v); else rec.day = Math.max(1, Math.min(28, Math.round(v) || 1));
    }
    store.saveConfig(); toast('Guardado');
  }
  if (el.dataset.budget) { c.presupuestos = c.presupuestos || {}; const v = parseAmount(el.value); if (v > 0) c.presupuestos[el.dataset.budget] = v; else delete c.presupuestos[el.dataset.budget]; store.saveConfig(); }
  if (el.dataset.catname !== undefined) { c.categorias[+el.dataset.catname].name = el.value; store.saveConfig(); }
  if (el.dataset.catemoji !== undefined) { c.categorias[+el.dataset.catemoji].emoji = el.value; store.saveConfig(); }
  if (el.id === 'b-banco') $('#b-otro').hidden = el.value !== 'otro';
  if (el.dataset.file && el.files[0]) {
    const kind = el.dataset.file, file = el.files[0];
    const leer = /\.xlsx?$/i.test(file.name)
      ? file.arrayBuffer().then(async buf => { const X = await import('./xlsx.mjs'); const wb = X.read(new Uint8Array(buf), { type: 'array', cellDates: true }); return X.utils.sheet_to_csv(wb.Sheets[wb.SheetNames[0]], { FS: ';', dateNF: 'dd/mm/yyyy', blankrows: false }); })
      : file.text();
    leer.then(text => {
      if (kind === 'tricount' || kind === 'banco') return importCSV(kind, text, file.name);
      const data = JSON.parse(text);
      if (store.mode === 'local' || kind === 'backup') { importLocal(kind, data); if (store.mode === 'github' && kind === 'backup') { S.cfg = data.config; S.user = data.user; store.saveConfig(); store.saveUser(); } toast('Importado ✨'); A.refresh(); }
      else toast('En modo GitHub sube historico.json a la carpeta data/ de tu repo');
    }).catch(err => toast('No he podido leer el archivo: ' + err.message, 5000));
  }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
// arrastrar la ficha hacia abajo para cerrarla
(() => {
  const panel = $('#sheet .panel'); let y0 = null, dy = 0;
  panel.addEventListener('touchstart', e => { const t = e.target; if (panel.scrollTop > 0 || t.closest('input, textarea, select')) { y0 = null; return; } y0 = e.touches[0].clientY; dy = 0; panel.style.transition = 'none'; }, { passive: true });
  panel.addEventListener('touchmove', e => { if (y0 === null) return; dy = e.touches[0].clientY - y0; if (dy > 0 && panel.scrollTop <= 0) { panel.style.transform = `translateY(${dy}px)`; if (e.cancelable) e.preventDefault(); } }, { passive: false });
  panel.addEventListener('touchend', () => { if (y0 === null) return; panel.style.transition = ''; panel.style.transform = ''; if (dy > 90) closeSheet(); y0 = null; dy = 0; });
})();

boot();
