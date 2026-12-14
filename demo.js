// Datos inventados para probar la app sin conectar nada.
import { defaultConfig, iso, pad, addMonths, ym } from './model.js';

function rng(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

export function demoState() {
  const rand = rng(42);
  const cfg = defaultConfig();
  const now = new Date();
  const thisMonth = ym(now);
  cfg.inicio = `${addMonths(thisMonth, -2)}-01`;
  cfg.objetivos = [
    { id: 'o1', name: 'Viaje a Japón', emoji: '🗾', target: 3000, saved: 1240, deadline: `${now.getFullYear() + 1}-09-01`, color: '#FFCCE0', aportes: [] },
    { id: 'o2', name: 'Colchón 6 meses', emoji: '🛟', target: 9000, saved: 6100, deadline: '', color: '#C6E2FF', aportes: [] },
  ];
  cfg.patrimonio.manuales[0].saldo = 85;
  cfg.patrimonio.manuales[1].saldo = 4310;
  cfg.recurrentes.push(
    { id: 'rec-alq', name: 'Alquiler', match: 'alquiler', amount: 465, kind: 'gasto', cat: 'casa', sub: 'alquiler', acc: 'santander', day: 1, auto: false, active: true },
    { id: 'rec-icloud', name: 'iCloud', match: 'apple.com', amount: 2.99, kind: 'gasto', cat: 'fijos', sub: 'icloud', acc: 'santander', day: 6, auto: false, active: true },
    { id: 'rec-gym', name: 'Wellhub', match: 'wellhub', amount: 35, kind: 'gasto', cat: 'fijos', sub: 'deporte', acc: 'santander', day: 3, auto: false, active: true },
  );

  cfg.adelantos = [{ id: 'adel-wellhub', concepto: 'Wellhub', match: 'wellhub', dia: 3, plazo: 7, active: true, personas: [{ nombre: 'Lucía', importe: 17.5 }] }];
  cfg.cobee.saldoInicial = 64.3;
  // histórico: totales mensuales de los dos años anteriores
  const historico = [];
  const histCats = [['casa', 'alquiler', 450], ['casa', 'suministros', 45], ['super', 'mercadona', 120], ['super', 'lidl', 60], ['fijos', 'deporte', 35], ['fijos', 'icloud', 3],
    ['transporte', 'gasolina', 30], ['comer', 'comida', 60], ['comer', 'cena', 45], ['comer', 'cafes', 15], ['ocio', 'fiesta', 25], ['cuidado', 'ropa', 50], ['regalos', 'regalos', 25], ['viajes', 'otros', 70]];
  let m = `${now.getFullYear() - 2}-01`;
  while (m < cfg.inicio.slice(0, 7)) {
    for (const [cat, sub, base] of histCats) {
      const v = Math.round(base * (0.5 + rand()) * 100) / 100;
      historico.push({ id: `h:${m}:${cat}:${sub}`, date: `${m}-01`, kind: 'gasto', cat, sub, amount: -v, mine: -v, acc: 'historico', desc: sub });
    }
    historico.push({ id: `h:${m}:nomina`, date: `${m}-01`, kind: 'ingreso', cat: 'ingresos', sub: 'nomina', amount: 1750, mine: 1750, acc: 'historico', desc: 'Sueldo' });
    historico.push({ id: `h:${m}:cobee`, date: `${m}-01`, kind: 'ingreso', cat: 'ingresos', sub: 'cobee', amount: 220, mine: 220, acc: 'historico', desc: 'Cobee' });
    m = addMonths(m, 1);
  }

  // movimientos "bancarios" de los últimos meses
  const bank = []; const inbox = []; const manual = [];
  let n = 0;
  const add = (list, date, amount, desc, acc, extra = {}) => list.push({ id: `demo-${n++}`, date, amount, desc, merchant: desc, acc, ...extra });
  for (let k = 2; k >= 0; k--) {
    const mm = addMonths(thisMonth, -k);
    const days = k === 0 ? now.getDate() : 28;
    const d = day => `${mm}-${pad(Math.min(day, days))}`;
    add(bank, d(1), -465, 'Transferencia alquiler diciembre', 'santander');
    add(bank, d(28) > iso(now) ? d(days) : d(28), 1782.4, 'Nómina ALMOND', 'santander');
    add(bank, d(3), -35, 'WELLHUB', 'santander');
    add(bank, d(6), -2.99, 'APPLE.COM/BILL', 'santander');
    add(bank, d(10), -16.4, 'IBERDROLA CLIENTES', 'santander', { mine: -8.2 });
    add(bank, d(2), -300, 'Plan de inversión S&P 500', 'trade-republic');
    add(bank, d(1), 21.3, 'Intereses', 'trade-republic');
    for (let i = 0; i < Math.min(days, 28); i += 3) {
      const r = rand();
      if (r < 0.35) add(bank, d(i + 1), -Math.round((8 + rand() * 40) * 100) / 100, rand() < 0.6 ? 'MERCADONA' : 'LIDL', rand() < 0.5 ? 'santander' : 'trade-republic');
      else if (r < 0.55) add(inbox, d(i + 1), -Math.round((6 + rand() * 18) * 100) / 100, ['Bar La Tita', 'Cafetería Pomme', 'Sushi Kai', 'Taberna Pepe'][Math.floor(rand() * 4)], 'cobee', { cat: 'comer', sub: rand() < 0.5 ? 'comida' : 'cafes' });
      else if (r < 0.68) add(bank, d(i + 1), -Math.round((5 + rand() * 30) * 100) / 100, ['REPSOL', 'CABIFY', 'RENFE VIAJEROS'][Math.floor(rand() * 3)], 'santander');
      else if (r < 0.78) add(bank, d(i + 1), -Math.round((15 + rand() * 50) * 100) / 100, ['ZARA', 'DRUNI', 'AMAZON EU'][Math.floor(rand() * 3)], 'trade-republic');
      else if (r < 0.86) add(manual, d(i + 1), -Math.round((3 + rand() * 12) * 100) / 100, 'Mercadillo', 'efectivo', { cat: 'ocio', sub: 'planes', src: 'manual' });
    }
    add(bank, d(14), -48.6, 'Cena cumple Carla', 'santander', { mine: -16.2, cat: 'comer', sub: 'cena' });
    if (k > 0) add(bank, d(6), 17.5, 'Bizum recibido LUCIA MARTIN', 'santander');
    add(bank, d(15), 32.4, 'Bizum recibido Carla', 'santander');
  }
  add(bank, `${thisMonth}-${pad(Math.max(1, now.getDate() - 1))}`, -23.5, 'TPV TIENDA DESCONOCIDA', 'santander');

  const estado = {
    actualizado: new Date().toISOString(),
    cuentas: [
      { id: 'santander', name: 'Santander nómina', bank: 'Santander', saldo: 2384.12, fecha: iso(now) },
      { id: 'trade-republic', name: 'Trade Republic', bank: 'Trade Republic', saldo: 6020.5, fecha: iso(now) },
    ],
    sesiones: [
      { banco: 'Santander', valid_until: new Date(Date.now() + 9 * 864e5).toISOString(), estado: 'ok' },
      { banco: 'Trade Republic', valid_until: new Date(Date.now() + 120 * 864e5).toISOString(), estado: 'ok' },
    ],
  };
  const deudas = [{ id: 'd-taxi', date: `${thisMonth}-${pad(Math.max(1, now.getDate() - 2))}`, concepto: 'Taxi aeropuerto', persona: 'Carla', importe: 12.4, plazo: 7 }];
  return { cfg, historico, bank, inbox, user: { manual, overrides: {}, deudas, deudasEstado: {} }, estado, bancos: [], demo: true };
}
