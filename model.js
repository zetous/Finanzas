// Modelo de datos, categorías por defecto, reglas y cálculos.

export const KINDS = {
  gasto: { name: 'Gasto', short: 'Gasto', emoji: '💸' },
  ingreso: { name: 'Ingreso', short: 'Ingreso', emoji: '💰' },
  inversion: { name: 'Inversión / ahorro', short: 'Inversión', emoji: '🌱' },
  reembolso: { name: 'Reembolso', short: 'Reembolso', emoji: '↩️' },
  transferencia: { name: 'Entre mis cuentas', short: 'Traspaso', emoji: '🔄' },
};

export const DEFAULT_CATEGORIES = [
  { id: 'casa', name: 'Casa', emoji: '🏠', color: '#FFCDB8', kind: 'gasto', subs: [
    ['alquiler', 'Alquiler'], ['suministros', 'Luz, agua, gas, internet'], ['hogar', 'Muebles y hogar'], ['otros', 'Otros casa']] },
  { id: 'super', name: 'Supermercado', emoji: '🛒', color: '#BDEBD2', kind: 'gasto', subs: [
    ['mercadona', 'Mercadona'], ['lidl', 'Lidl'], ['aldi', 'Aldi'], ['fruteria', 'Frutería'], ['otros', 'Otros']] },
  { id: 'fijos', name: 'Fijos y suscripciones', emoji: '🔁', color: '#D9CFFF', kind: 'gasto', subs: [
    ['movil', 'Móvil'], ['icloud', 'iCloud'], ['streaming', 'Streaming'], ['deporte', 'Entreno / gym'], ['seguros', 'Seguros'], ['obligaciones', 'Obligaciones']] },
  { id: 'transporte', name: 'Transporte', emoji: '🚗', color: '#C6E2FF', kind: 'gasto', subs: [
    ['gasolina', 'Gasolina'], ['tren', 'Tren'], ['taxi', 'Taxi / VTC'], ['publico', 'Metro y bus'], ['moto', 'Moto']] },
  { id: 'comer', name: 'Comer fuera', emoji: '🍝', color: '#FFDDB0', kind: 'gasto', subs: [
    ['desayuno', 'Desayuno'], ['comida', 'Comida'], ['merienda', 'Merienda'], ['cena', 'Cena'], ['cafes', 'Cafés'], ['invitar', 'Invitar']] },
  { id: 'ocio', name: 'Ocio', emoji: '🎬', color: '#FFCCE0', kind: 'gasto', subs: [
    ['cine', 'Cine'], ['teatro', 'Teatro'], ['fiesta', 'Fiesta'], ['planes', 'Planes']] },
  { id: 'hobby', name: 'Hobbies', emoji: '🎨', color: '#E2F3C2', kind: 'gasto', subs: [
    ['herramientas', 'Herramientas'], ['vidrio', 'Vidrio'], ['otros', 'Otros']] },
  { id: 'viajes', name: 'Viajes', emoji: '✈️', color: '#C3EEF2', kind: 'gasto', subs: [
    ['transporte', 'Transporte'], ['alojamiento', 'Alojamiento'], ['comida', 'Comida'], ['otros', 'Otros']] },
  { id: 'cuidado', name: 'Ropa y cuidado', emoji: '👗', color: '#F3CFEE', kind: 'gasto', subs: [
    ['ropa', 'Ropa'], ['cosmetica', 'Cosmética'], ['peluqueria', 'Peluquería']] },
  { id: 'salud', name: 'Salud', emoji: '🩺', color: '#CDEDEA', kind: 'gasto', subs: [
    ['farmacia', 'Farmacia'], ['medico', 'Médico'], ['otros', 'Otros']] },
  { id: 'regalos', name: 'Regalos', emoji: '🎁', color: '#FFD9D4', kind: 'gasto', subs: [['regalos', 'Regalos']] },
  { id: 'formacion', name: 'Formación', emoji: '📚', color: '#EADFCB', kind: 'gasto', subs: [['estudios', 'Estudios'], ['libros', 'Libros']] },
  { id: 'otros', name: 'Otros', emoji: '📦', color: '#E6E2F0', kind: 'gasto', subs: [['otros', 'Otros']] },
  { id: 'ingresos', name: 'Ingresos', emoji: '💰', color: '#FFEFA8', kind: 'ingreso', subs: [
    ['nomina', 'Nómina'], ['cobee', 'Cobee'], ['intereses', 'Intereses'], ['clases', 'Clases'], ['ventas', 'Ventas'], ['familia', 'Familia'], ['otros', 'Otros']] },
  { id: 'inversion', name: 'Inversión', emoji: '🌱', color: '#CFF0DE', kind: 'inversion', subs: [
    ['sp500', 'S&P 500'], ['myinvestor', 'MyInvestor'], ['ahorro', 'Cuenta ahorro'], ['otros', 'Otros']] },
].map(c => ({ ...c, subs: c.subs.map(([id, name]) => ({ id, name })) }));

export const DEFAULT_ACCOUNTS = [
  { id: 'santander', name: 'Santander', emoji: '🔴', color: '#FFC9C9', tipo: 'banco' },
  { id: 'trade-republic', name: 'Trade Republic', emoji: '⚫️', color: '#D9D9E3', tipo: 'banco' },
  { id: 'santander-credito', name: 'Santander crédito', emoji: '💳', color: '#FFD9D9', tipo: 'tarjeta' },
  { id: 'cobee', name: 'Cobee', emoji: '🍽️', color: '#C9F0E4', tipo: 'tarjeta' },
  { id: 'efectivo', name: 'Efectivo', emoji: '💶', color: '#E6F5C9', tipo: 'efectivo' },
  { id: 'tricount', name: 'Tricount', emoji: '👯', color: '#DCD3FF', tipo: 'compartido' },
  { id: 'historico', name: 'Excel', emoji: '📗', color: '#EEEEEE', tipo: 'historico' },
];

// Reglas: primera que coincide gana. match = texto (sin mayúsculas) o /regex/.
const R = (match, cat, sub, extra = {}) => ({ id: 'r-' + match.replace(/\W+/g, '-'), match, cat, sub, kind: extra.kind || (cat === 'ingresos' ? 'ingreso' : cat === 'inversion' ? 'inversion' : 'gasto'), sign: extra.sign || '', share: extra.share || 1 });
// añade las cuentas nuevas por defecto a configuraciones ya creadas
export function ensureDefaults(cfg) {
  if (!cfg?.cuentas) return false; let changed = false;
  for (const a of DEFAULT_ACCOUNTS) if (!cfg.cuentas.some(x => x.id === a.id)) { cfg.cuentas.push(structuredClone(a)); changed = true; }
  return changed;
}

// Detección fija (no depende de las reglas guardadas)
export const esLiquidacionTarjeta = t => t.amount < 0 && /liquidacion.*tarjeta|tarjetas? de credito/.test(normText(`${t.desc} ${t.merchant || ''}`)) && !/bonificacion/.test(normText(t.desc));
export const esBonificacion = t => t.amount > 0 && /bonificacion/.test(normText(`${t.desc} ${t.merchant || ''}`));

export const DEFAULT_RULES = [
  R('/n[oó]mina|salary|payroll/', 'ingresos', 'nomina', { sign: '+' }),
  R('/intereses|interest|zinsen/', 'ingresos', 'intereses', { sign: '+' }),
  R('/sparplan|savings plan|plan de inversi|kauf |buy trade|compra de valores/', 'inversion', 'sp500', { sign: '-' }),
  R('/saveback|round ?up|redondeo/', 'inversion', 'otros', { sign: '-' }),
  R('/bizum (recibido|de )/', 'otros', 'otros', { kind: 'reembolso', sign: '+' }),
  R('/alquiler|arrendamiento|renta piso/', 'casa', 'alquiler', { sign: '-' }),
  R('mercadona', 'super', 'mercadona'), R('lidl', 'super', 'lidl'), R('aldi', 'super', 'aldi'),
  R('/bonarea|carrefour|dia %|supermercado|ahorramas|alcampo|eroski/', 'super', 'otros'),
  R('/fruter|panader/', 'super', 'fruteria'),
  R('/repsol|cepsa|galp|shell|bp |ballenoil|plenoil|petroprix/', 'transporte', 'gasolina'),
  R('/renfe|ouigo|iryo|alsa/', 'transporte', 'tren'),
  R('/uber eats|glovo|just eat|deliveroo/', 'comer', 'cena'),
  R('/cabify|uber|bolt|free ?now|taxi/', 'transporte', 'taxi'),
  R('/metro de|emt |crtm|tarjeta transporte/', 'transporte', 'publico'),
  R('/apple\\.com|icloud/', 'fijos', 'icloud'),
  R('/netflix|spotify|hbo|max\\.com|disney|prime video|filmin/', 'fijos', 'streaming'),
  R('/wellhub|gympass|basic.?fit|gimnasio|holmes|crossfit/', 'fijos', 'deporte'),
  R('/vodafone|orange|movistar|digi|lowi|simyo|pepephone|o2 /', 'fijos', 'movil'),
  R('/iberdrola|endesa|naturgy|holaluz|canal de isabel|octopus|totalenergies/', 'casa', 'suministros'),
  R('/ikea|leroy|bauhaus|maisons du monde|zara home|sklum|kave home/', 'casa', 'hogar'),
  R('/zara|mango|primark|pull ?& ?bear|bershka|stradivarius|uniqlo|h&m|cos /', 'cuidado', 'ropa'),
  R('/druni|primor|sephora|rituals|kiko/', 'cuidado', 'cosmetica'),
  R('/farmacia|pharma/', 'salud', 'farmacia'),
  R('/ryanair|vueling|iberia|easyjet|booking|airbnb|edreams|expedia/', 'viajes', 'transporte'),
  R('/cines|yelmo|cinesa|kinepolis/', 'ocio', 'cine'),
  R('/starbucks|cafeter|coffee/', 'comer', 'cafes'),
  R('/amazon|aliexpress|shein|temu/', 'otros', 'otros'),
];

export function defaultConfig() {
  return {
    version: 1,
    nombre: 'Cristina',
    misNombres: ['Cristina'],
    inicio: firstOfMonth(new Date()),
    categorias: structuredClone(DEFAULT_CATEGORIES),
    cuentas: structuredClone(DEFAULT_ACCOUNTS),
    reglas: structuredClone(DEFAULT_RULES),
    presupuestos: { super: 220, comer: 180, ocio: 80, cuidado: 90 },
    presupuestoTotal: 0,
    recurrentes: [
      { id: 'rec-cobee', name: 'Cobee', match: 'cobee', amount: 220, kind: 'ingreso', cat: 'ingresos', sub: 'cobee', acc: 'cobee', day: 1, auto: true, active: true },
    ],
    objetivos: [],
    cobee: { saldoInicial: 0 },
    adelantos: [],
    patrimonio: { manuales: [
      { id: 'efectivo', name: 'Efectivo', emoji: '💶', saldo: 0 },
      { id: 'myinvestor', name: 'MyInvestor S&P 500', emoji: '📈', saldo: 0, inversion: 'sp500' },
    ], historial: [] },
  };
}

// ---------- utilidades ----------
export const pad = n => String(n).padStart(2, '0');
export const ym = d => typeof d === 'string' ? d.slice(0, 7) : `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(date, n) { const d = new Date(date + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); }
export function daysBetween(a, b) { return Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5); }
export function firstOfMonth(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`; }
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function monthLabel(m) { const [y, mm] = m.split('-').map(Number); return `${MESES[mm - 1]} ${y}`; }
export function addMonths(m, n) { let [y, mm] = m.split('-').map(Number); mm += n; while (mm > 12) { mm -= 12; y++; } while (mm < 1) { mm += 12; y--; } return `${y}-${pad(mm)}`; }
const fmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const fmt0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const eur = (n, round) => (round ? fmt0 : fmt).format(n || 0);
export const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
export function normText(s) { return (s || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }

export function parseAmount(v) {
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[^\d,.\-−]/g, '').replace('−', '-');
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc > ld) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? 0 : n;
}

export function catById(cfg, id) { return cfg.categorias.find(c => c.id === id); }
export function subName(cfg, cat, sub) { const c = catById(cfg, cat); return c?.subs.find(s => s.id === sub)?.name || sub || ''; }
export function accById(cfg, id) { return cfg.cuentas.find(a => a.id === id) || { id, name: id, emoji: '🏦', color: '#EEE' }; }

// ---------- reglas ----------
export function ruleMatches(rule, tx) {
  const hay = normText(`${tx.desc || ''} ${tx.merchant || ''}`);
  if (rule.acc && rule.acc !== tx.acc) return false;
  if (rule.sign === '+' && tx.amount < 0) return false;
  if (rule.sign === '-' && tx.amount > 0) return false;
  const m = rule.match || '';
  if (m.startsWith('/') && m.lastIndexOf('/') > 0) {
    try { return new RegExp(m.slice(1, m.lastIndexOf('/')), 'i').test(hay); } catch { return false; }
  }
  return m && hay.includes(normText(m));
}

export function applyRules(cfg, tx) {
  for (const rule of cfg.reglas) {
    if (ruleMatches(rule, tx)) {
      return { ...tx, cat: rule.cat, sub: rule.sub, kind: rule.kind || tx.kind, ...(rule.resta ? { resta: rule.resta } : {}),
        mine: r2(tx.amount * (rule.share || 1)), ruled: rule.id };
    }
  }
  return tx;
}

// ---------- construcción del libro de movimientos ----------
export function buildLedger(state) {
  const { cfg, historico = [], bank = [], inbox = [], user = { manual: [], overrides: {} } } = state;
  const inicio = cfg.inicio || '1970-01-01';
  const inicioMes = ym(inicio);
  const ov = user.overrides || {};
  const out = [];

  for (const t of historico) {
    if (ym(t.date) >= inicioMes) continue; // el histórico cubre hasta el mes anterior al inicio
    out.push({ ...t, src: 'historico', reviewed: true });
  }
  const live = [...bank.map(t => ({ ...t, src: t.src || 'banco' })), ...inbox.map(t => ({ ...t, src: t.src || 'atajo' })), ...(user.manual || []).map(t => ({ ...t, src: t.src || 'manual' }))];

  // recurrentes automáticos (ingresos/gastos que no llegan por banco, p. ej. Cobee)
  const today = iso(new Date());
  for (const rec of cfg.recurrentes || []) {
    if (!rec.auto || !rec.active) continue;
    let m = ym(rec.desde || inicio);
    if (m < inicioMes) m = inicioMes;
    while (m <= ym(today)) {
      const date = `${m}-${pad(Math.min(rec.day || 1, 28))}`;
      if (date <= today) {
        const sign = rec.kind === 'ingreso' ? 1 : -1;
        const amt = sign * Math.abs(rec.amount);
        live.push({ id: `rec:${rec.id}:${m}`, date, amount: amt, mine: amt, kind: rec.kind, cat: rec.cat, sub: rec.sub, acc: rec.acc || 'efectivo', desc: rec.name, src: 'recurrente', reviewed: true });
      }
      m = addMonths(m, 1);
    }
  }

  // un pago que llega por el atajo Y por el banco (o un extracto importado) se queda solo una vez: gana el banco
  const fiables = live.filter(t => t.src === 'banco' || t.src === 'import');
  const usados = new Set(), dupDe = {}, quitar = new Set(), alias = {};
  for (const t of live) if (t.ref) alias[t.ref] = t.id; // referencia definitiva del banco → id que conserva la app
  for (const a of live.filter(t => t.src === 'atajo')) {
    const palabra = normText(a.merchant || a.desc).split(/[^a-z0-9]+/).find(w => w.length >= 3);
    const b = fiables.find(b => !usados.has(b.id) && Math.abs(Math.abs(b.amount) - Math.abs(a.amount)) < 0.01 && Math.abs(daysBetween(a.date, b.date)) <= 3
      && (b.acc === a.acc || (palabra && normText(`${b.desc} ${b.merchant || ''}`).includes(palabra))));
    if (b) { usados.add(b.id); quitar.add(a.id); dupDe[b.id] = a.id; alias[a.id] = b.id; }
  }

  for (let t of live) {
    if (quitar.has(t.id)) continue;
    const o = ov[t.id] || (dupDe[t.id] && ov[dupDe[t.id]]) || undefined;
    if (o?.deleted || t.deleted) continue;
    if (t.mine === undefined) t = { ...t, mine: t.amount };
    if (!o && t.src === 'banco' && esLiquidacionTarjeta(t)) t = { ...t, kind: 'transferencia', cat: null, sub: null, mine: t.amount, liquidacion: true, ruled: 'liquidacion' };
    else if (!t.cat && !(o && o.cat)) t = applyRules(cfg, t);
    if (!o && !t.ruled && !t.cat && esBonificacion(t)) t = { ...t, kind: 'reembolso', cat: 'otros', sub: 'otros', ruled: 'bonificacion' };
    if (dupDe[t.id]) t = { ...t, tambienAtajo: true };
    if (!o && t.amount < 0 && t.mine === t.amount) {
      const ad = (cfg.adelantos || []).find(a => a.active && a.match && normText(`${t.desc} ${t.merchant || ''}`).includes(normText(a.match)));
      if (ad) { const otros = (ad.personas || []).reduce((x, p) => x + (Number(p.importe) || 0), 0); if (otros < -t.amount) t = { ...t, mine: r2(t.amount + otros), adelanto: ad.id }; }
    }
    if (o) t = { ...t, ...o, reviewed: true };
    if (!t.kind) t.kind = t.amount >= 0 ? 'ingreso' : 'gasto';
    t.pre = t.date < inicio;
    out.push(t);
  }

  pairTransfers(cfg, out, ov);
  for (const t of out) {
    if (!t.cat && !['transferencia', 'reembolso'].includes(t.kind)) t.pending = true;
    else t.pending = !t.reviewed && !t.ruled && t.src === 'banco' && t.kind !== 'transferencia';
  }
  // cuadre: la liquidación de principio de mes debe coincidir con los pagos de la tarjeta del mes anterior
  for (const t of out.filter(x => x.liquidacion)) {
    const mes = addMonths(ym(t.date), -1);
    const pagos = out.filter(x => x.acc === 'santander-credito' && ym(x.date) === mes && x.kind !== 'transferencia');
    if (!pagos.length) continue;
    const tarjeta = r2(-pagos.reduce((a, x) => a + x.amount, 0));
    t.cuadre = { mes, tarjeta, liquidado: r2(-t.amount), dif: r2(-t.amount - tarjeta), n: pagos.length };
  }
  out.sort((a, b) => (b.date.localeCompare(a.date)) || (b.id > a.id ? 1 : -1));
  out.debts = buildDebts(state, out, alias);
  aplicarDevoluciones(cfg, out, alias);
  return out;
}

// ---------- devoluciones: Bizums que restan de un gasto ----------
// t.resta = 'gasto' (resta del movimiento t.restaDe, en el mes de ese gasto) · 'cat' (resta de t.cat en el mes del Bizum) · 'nada'
// Lo que ya se descontó al dividir el gasto («mi parte») no se resta dos veces.
const esGastoVivo = t => t && t.kind === 'gasto' && t.amount < 0 && !t.pre && t.src !== 'historico';
function aplicarDevoluciones(cfg, txs, alias) {
  const porId = new Map(txs.map(t => [t.id, t]));
  for (const t of txs) {
    if (t.kind !== 'reembolso' || !(t.amount > 0)) continue;
    const g = t.resta === 'gasto' ? porId.get(alias[t.restaDe] || t.restaDe) : null;
    if (esGastoVivo(g)) { t.restaDe = g.id; (g.devoluciones = g.devoluciones || []).push(t.id); g.recibido = r2((g.recibido || 0) + t.amount); t.pending = false; }
    else if (t.resta === 'cat' || t.resta === 'gasto') { // si el gasto ya no existe, se resta de su categoría
      if (catById(cfg, t.cat)?.kind === 'gasto') { t.restaCat = true; t.pending = false; } else t.porAsignar = true;
    } else if (!t.resta && !t.saldaDeuda && /bizum|transfer/.test(normText(t.desc))) t.porAsignar = true;
    if (t.porAsignar) t.pending = true;
  }
  for (const g of txs) if (g.recibido) g.devuelto = Math.max(0, r2(g.recibido - r2(Math.abs(g.amount) - Math.abs(g.mine))));
}
// lo que un movimiento suma (o resta, si es negativo) a tus gastos
export const gastoDe = t => t.kind === 'gasto' ? r2(-t.mine - (t.devuelto || 0)) : t.restaCat ? -t.amount : 0;

const PISTAS = [
  [/regal|cumple|amigo invisible|reyes/, 'regalos'], [/cena|comida|comer|desayun|merien|cafe|poke|sushi|pizza|burger|restaur|cañas|canas|brunch|tapas|vermut/, 'comer'],
  [/\bgym|gimnas|wellhub|entren|padel|clase/, 'fijos'], [/taxi|uber|cabify|metro\b|gasolin|tren\b|parking|peaje/, 'transporte'],
  [/\bluz\b|\bagua\b|\bgas\b|internet|alquiler|lampara|mueble|\bcasa\b/, 'casa'], [/cine|teatro|entrada|concierto|fiesta|copas/, 'ocio'],
  [/hotel|vuelo|viaje|airbnb|apartamento/, 'viajes'], [/super\b|mercadona|lidl|compra/, 'super'], [/farmacia|medic/, 'salud'],
];
const VACIAS = new Set(['bizum', 'favor', 'concepto', 'recibo', 'para', 'transferencia', 'inmediata', 'pago', 'sin', 'del', 'los', 'las', 'por', 'una', 'mandato', 'ref', 'con', 'gracias']);
const conceptoDe = t => { const d = normText(t.desc); const i = d.lastIndexOf('concepto'); const c = i >= 0 ? d.slice(i + 8) : d; return `${c} ${normText(t.note)}`.replace(/sin concepto/, ''); };
const palabras = s => new Set(s.split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !VACIAS.has(w)));

// Propone de qué gasto restar un Bizum. Solo propone: nada se aplica hasta que se confirma.
export function sugerirResta(cfg, txs, tx) {
  const con = conceptoDe(tx), pal = palabras(con);
  const pista = PISTAS.find(([re, c]) => re.test(con) && catById(cfg, c)?.kind === 'gasto')?.[1] || null;
  const imp = Math.abs(tx.amount);
  const gastos = txs.filter(g => esGastoVivo(g) && g.id !== tx.id && g.acc !== 'tricount' && g.date >= addDays(tx.date, -60) && g.date <= addDays(tx.date, 3) && gastoDe(g) + (tx.restaDe === g.id ? imp : 0) >= imp - 0.5)
    .map(g => {
      let p = 0; const total = Math.abs(g.amount);
      if (pista && g.cat === pista) p += 3;
      for (const w of palabras(`${conceptoDe(g)} ${normText(g.merchant)}`)) if (pal.has(w)) p += 4;
      if (Math.abs(total - imp) < 0.01) p += 5;
      else if ([2, 3, 4, 5, 6].some(n => Math.abs(total / n - imp) < 0.02)) p += 2;
      const dias = Math.abs(daysBetween(g.date, tx.date)); p += dias <= 3 ? 1 : dias > 30 ? -1 : 0;
      return { g, p };
    }).sort((a, b) => b.p - a.p || b.g.date.localeCompare(a.g.date));
  const top = gastos[0]?.p >= 5 && gastos[0].p > (gastos[1]?.p ?? 0) ? gastos[0].g : null;
  return { gasto: top, cat: pista, lista: gastos.map(x => x.g) };
}

// ---------- me deben ----------
// Deudas manuales (user.deudas) + adelantos recurrentes (cfg.adelantos, p. ej. Wellhub cada mes).
// Un Bizum/transferencia entrante con el nombre de la persona y el mismo importe la marca como cobrada.
export function buildDebts(state, txs, alias = {}) {
  const { cfg, user = {} } = state;
  const hoy = iso(new Date()); const inicio = cfg.inicio || '1970-01-01';
  const estado = user.deudasEstado || {};
  const list = (user.deudas || []).filter(d => !d.deleted).map(d => ({ ...d, origen: 'manual' }));
  for (const a of cfg.adelantos || []) {
    if (!a.active) continue;
    let m = ym(a.desde || inicio); if (m < ym(inicio)) m = ym(inicio);
    while (m <= ym(hoy)) {
      const date = `${m}-${pad(Math.min(a.dia || 1, 28))}`;
      if (date <= hoy) for (const p of a.personas || []) {
        list.push({ id: `adel:${a.id}:${m}:${normText(p.nombre).replace(/\W+/g, '-')}`, date, concepto: `${a.concepto} (${MESES[+m.slice(5) - 1]})`, persona: p.nombre, importe: Number(p.importe) || 0, plazo: a.plazo ?? 7, origen: 'adelanto', adelanto: a.id });
      }
      m = addMonths(m, 1);
    }
  }
  // gastos compartidos: lo que pagaste de más (total − tu parte) es dinero que te deben, aunque no hayas dicho quién
  for (const d of list) if (alias[d.gastoId]) d.gastoId = alias[d.gastoId];
  const vinculados = new Set(list.map(d => d.gastoId).filter(Boolean));
  for (const t of txs) {
    if (t.kind !== 'gasto' || t.pre || t.src === 'historico' || t.acc === 'tricount' || t.adelanto || t.date < inicio || vinculados.has(t.id)) continue;
    const resto = r2(Math.abs(t.amount) - Math.abs(t.mine));
    if (resto < 0.01) continue;
    list.push({ id: `tx:${t.id}`, date: t.date, concepto: t.desc || 'Gasto compartido', persona: 'Sin asignar', sinAsignar: true, importe: resto, plazo: 7, origen: 'gasto', gastoId: t.id });
  }
  for (const d of list) if (estado[d.id]) Object.assign(d, estado[d.id]);
  const used = new Set(list.filter(d => d.cobrado && d.txId).map(d => d.txId));
  // Bizums que se han vinculado a mano a un gasto: saldan antes lo que se debía de ese gasto
  for (const t of txs) {
    if (t.kind !== 'reembolso' || t.resta !== 'gasto') continue;
    const gid = alias[t.restaDe] || t.restaDe; const abiertas = list.filter(d => d.gastoId === gid && !d.cobrado);
    const d = abiertas.find(d => !d.sinAsignar && normText(t.desc).includes(normText(d.persona).split(/\s+/)[0])) || abiertas.find(d => Math.abs(d.importe - t.amount) < 0.5) || abiertas.find(d => d.sinAsignar);
    if (!d) continue;
    if (t.amount >= d.importe - 0.5) Object.assign(d, { cobrado: true, auto: true, txId: t.id, fechaCobro: t.date });
    else d.importe = r2(d.importe - t.amount);
  }
  const incoming = txs.filter(t => t.amount > 0 && !['gasto', 'cat'].includes(t.resta) && t.src !== 'historico' && !t.pre && !['nomina', 'intereses', 'cobee'].includes(t.sub)).sort((a, b) => a.date.localeCompare(b.date));
  for (const d of list.filter(d => !d.cobrado && !d.noAuto).sort((a, b) => a.date.localeCompare(b.date))) {
    if (d.sinAsignar) {
      // sin nombre: solo se empareja un Bizum/transferencia de importe exacto, en los 30 días siguientes
      const hit = incoming.find(t => !used.has(t.id) && t.date >= d.date && t.date <= addDays(d.date, 30) && Math.abs(t.amount - d.importe) < 0.005 && /bizum|transf/.test(normText(t.desc)));
      if (hit) {
        const quien = String(hit.desc).replace(/bizum|recibido|transferencia|de\b|:|-/gi, ' ').replace(/\s+/g, ' ').trim();
        Object.assign(d, { cobrado: true, auto: true, sinAsignar: false, txId: hit.id, fechaCobro: hit.date, persona: quien || 'Alguien' }); used.add(hit.id);
      }
      continue;
    }
    const name = normText(d.persona).split(/\s+/)[0];
    if (name.length < 2) continue;
    const tol = Math.max(0.5, d.importe * 0.03);
    const hit = incoming.find(t => !used.has(t.id) && t.date >= addDays(d.date, -5) && Math.abs(t.amount - d.importe) <= tol && normText(`${t.desc} ${t.merchant || ''}`).includes(name));
    if (hit) { Object.assign(d, { cobrado: true, auto: true, txId: hit.id, fechaCobro: hit.date }); used.add(hit.id); }
  }
  for (const d of list) { d.vence = addDays(d.date, d.plazo ?? 7); d.atrasada = !d.cobrado && hoy > d.vence; }
  // los cobros emparejados son reembolsos, no ingresos
  for (const t of txs) if (used.has(t.id)) t.saldaDeuda = true;
  for (const t of txs) if (used.has(t.id) && !(user.overrides || {})[t.id]?.kind) { t.kind = 'reembolso'; t.cat = null; t.pending = false; }
  list.sort((a, b) => b.date.localeCompare(a.date));
  return list;
}

// ---------- monedero Cobee ----------
// Se recarga cada mes (antes de impuestos) y lo que no gastas se acumula.
export function cobeeStats(cfg, txs, month) {
  const inicio = cfg.inicio || '1970-01-01';
  let saldo = Number(cfg.cobee?.saldoInicial) || 0, recarga = 0, gastado = 0;
  for (const t of txs) {
    if (t.acc !== 'cobee' || t.date < inicio || ym(t.date) > month) continue;
    saldo += t.amount;
    if (ym(t.date) === month) { if (t.amount > 0) recarga += t.amount; else gastado -= t.amount; }
  }
  const usado = txs.some(t => t.acc === 'cobee' && t.date >= inicio);
  return { recarga: r2(recarga), gastado: r2(gastado), sobra: r2(recarga - gastado), saldo: r2(saldo), usado };
}

function pairTransfers(cfg, txs, ov) {
  const names = (cfg.misNombres || []).map(normText).filter(Boolean);
  const bankTx = txs.filter(t => (t.src === 'banco') && !ov[t.id]?.kind);
  for (const t of bankTx) {
    const hay = normText(`${t.desc} ${t.merchant || ''}`);
    if (names.some(n => n.length > 3 && hay.includes(n)) && /transf|traspaso|transfer/.test(hay)) t.kind = 'transferencia', t.cat = t.cat || null;
  }
  const byAmt = new Map();
  for (const t of bankTx) { const k = Math.abs(t.amount).toFixed(2); (byAmt.get(k) || byAmt.set(k, []).get(k)).push(t); }
  for (const list of byAmt.values()) {
    if (list.length < 2) continue;
    for (const a of list) for (const b of list) {
      if (a === b || a.acc === b.acc || a._paired || b._paired) continue;
      if (Math.sign(a.amount) === Math.sign(b.amount)) continue;
      const dd = Math.abs((new Date(a.date) - new Date(b.date)) / 864e5);
      if (dd <= 4) { a.kind = b.kind = 'transferencia'; a._paired = b._paired = true; }
    }
  }
}

// ---------- estadísticas ----------
export function monthStats(txs, month) {
  const s = { month, ingresos: 0, gastos: 0, inversion: 0, reembolsos: 0, restado: 0, adelantado: 0, porCat: {}, porSub: {} };
  for (const t of txs) {
    if (t.pre || ym(t.date) !== month) continue;
    if (t.kind === 'gasto') {
      const v = gastoDe(t); s.gastos += v; s.restado += t.devuelto || 0;
      if (t.recibido) s.reembolsos += r2(t.recibido - (t.devuelto || 0));
      s.porCat[t.cat || 'sin'] = (s.porCat[t.cat || 'sin'] || 0) + v;
      const k = `${t.cat}/${t.sub}`; s.porSub[k] = (s.porSub[k] || 0) + v;
      if (t.mine !== t.amount) s.adelantado += (t.mine - t.amount);
    } else if (t.kind === 'ingreso') { s.ingresos += t.mine; const k = `ingresos/${t.sub}`; s.porSub[k] = (s.porSub[k] || 0) + t.mine; }
    else if (t.kind === 'inversion') s.inversion += -t.mine;
    else if (t.restaCat) {
      s.gastos -= t.amount; s.restado += t.amount;
      s.porCat[t.cat] = (s.porCat[t.cat] || 0) - t.amount; const k = `${t.cat}/${t.sub}`; s.porSub[k] = (s.porSub[k] || 0) - t.amount;
    } else if (t.kind === 'reembolso' && t.saldaDeuda && t.resta !== 'gasto') s.reembolsos += t.amount;
  }
  s.ahorro = s.ingresos - s.gastos;
  s.tasa = s.ingresos > 0 ? s.ahorro / s.ingresos : 0;
  return s;
}

export function yearStats(txs, year) {
  const months = Array.from({ length: 12 }, (_, i) => monthStats(txs, `${year}-${pad(i + 1)}`));
  const tot = { ingresos: 0, gastos: 0, ahorro: 0, inversion: 0, porCat: {}, porSub: {} };
  for (const m of months) {
    tot.ingresos += m.ingresos; tot.gastos += m.gastos; tot.ahorro += m.ahorro; tot.inversion += m.inversion;
    for (const [k, v] of Object.entries(m.porCat)) tot.porCat[k] = (tot.porCat[k] || 0) + v;
    for (const [k, v] of Object.entries(m.porSub)) tot.porSub[k] = (tot.porSub[k] || 0) + v;
  }
  const activos = months.filter(m => m.gastos !== 0 || m.ingresos !== 0);
  tot.mediaGasto = activos.length ? tot.gastos / activos.length : 0;
  tot.mediaAhorro = activos.length ? tot.ahorro / activos.length : 0;
  tot.tasa = tot.ingresos > 0 ? tot.ahorro / tot.ingresos : 0;
  return { months, tot };
}

export function yearsIn(txs) {
  const ys = new Set(txs.filter(t => !t.pre).map(t => t.date.slice(0, 4)));
  ys.add(String(new Date().getFullYear()));
  return [...ys].sort();
}

// ---------- recurrentes ----------
export function merchantKey(t) {
  return normText(t.merchant || t.desc).replace(/[^a-z ]/g, ' ').trim().split(/\s+/).filter(w => w.length > 2).slice(0, 2).join(' ');
}

export function recurringStatus(cfg, txs, month) {
  return (cfg.recurrentes || []).filter(r => r.active).map(r => {
    const hit = txs.find(t => ym(t.date) === month && !t.pre && (t.id.startsWith(`rec:${r.id}:`) || (r.match && normText(`${t.desc} ${t.merchant || ''}`).includes(normText(r.match)))));
    return { ...r, paid: !!hit, tx: hit };
  });
}

export function suggestRecurring(cfg, txs) {
  const now = ym(new Date());
  const last4 = [addMonths(now, -3), addMonths(now, -2), addMonths(now, -1), now];
  const groups = new Map();
  for (const t of txs) {
    if (t.kind !== 'gasto' || t.src === 'historico' || !last4.includes(ym(t.date))) continue;
    const k = merchantKey(t); if (!k) continue;
    (groups.get(k) || groups.set(k, []).get(k)).push(t);
  }
  const known = (cfg.recurrentes || []).map(r => normText(r.match));
  const out = [];
  for (const [k, list] of groups) {
    const months = new Set(list.map(t => ym(t.date)));
    if (months.size < 3 || known.some(m => m && k.includes(m))) continue;
    const amts = list.map(t => -t.amount); const avg = amts.reduce((a, b) => a + b, 0) / amts.length;
    if (amts.some(a => Math.abs(a - avg) > avg * 0.2 + 1)) continue;
    const last = list[0];
    out.push({ name: last.merchant || last.desc, match: k, amount: r2(avg), cat: last.cat, sub: last.sub, kind: 'gasto', day: Number(last.date.slice(8, 10)), acc: last.acc });
  }
  return out;
}

// ---------- patrimonio ----------
export function netWorth(cfg, estado, txs) {
  const bancos = (estado?.cuentas || []).map(c => ({ ...c, auto: true }));
  const manuales = (cfg.patrimonio?.manuales || []).map(m => {
    const aportado = m.inversion ? -txs.filter(t => t.kind === 'inversion' && t.sub === m.inversion).reduce((a, t) => a + t.mine, 0) : null;
    return { ...m, aportado };
  });
  const cb = cobeeStats(cfg, txs, ym(new Date()));
  if (cb.usado || cb.saldo) bancos.push({ id: 'cobee', name: 'Cobee', bank: 'Cobee', saldo: cb.saldo, calculado: true });
  const total = bancos.reduce((a, c) => a + (Number(c.saldo) || 0), 0) + manuales.reduce((a, m) => a + (Number(m.saldo) || 0), 0);
  return { bancos, manuales, total };
}
