// Gráficos SVG ligeros, sin librerías.
import { eur } from './model.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const k = v => Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}k` : Math.round(v).toLocaleString('es-ES');

function niceMax(v) { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }

// Barras agrupadas (p. ej. ingresos vs gastos) + línea opcional
export function groupedBars({ labels, series, line, height = 210, highlight = -1 }) {
  const W = 340, H = height, pl = 34, pr = 8, pt = 12, pb = 24;
  const maxV = niceMax(Math.max(1, ...series.flatMap(s => s.values), ...(line ? line.values.map(Math.abs) : [])));
  const minV = line ? Math.min(0, ...line.values) : 0;
  const lo = minV < 0 ? -niceMax(-minV) : 0;
  const y = v => pt + (H - pt - pb) * (1 - (v - lo) / (maxV - lo));
  const n = labels.length, gw = (W - pl - pr) / n, bw = Math.min(12, (gw - 6) / series.length);
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = lo + (maxV - lo) * i / 4; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${pl - 5}" y="${y(v) + 3}" class="ax" text-anchor="end">${k(v)}</text>`; }
  labels.forEach((l, i) => {
    const cx = pl + gw * i + gw / 2;
    if (i === highlight) g += `<rect x="${pl + gw * i + 1}" y="${pt}" width="${gw - 2}" height="${H - pt - pb}" rx="8" class="hl"/>`;
    series.forEach((s, j) => {
      const v = s.values[i] || 0; const x = cx - (bw * series.length) / 2 + j * bw;
      const top = y(Math.max(0, v)), bot = y(Math.min(0, v));
      if (Math.abs(v) > 0) g += `<rect x="${x + 0.5}" y="${top}" width="${bw - 1}" height="${Math.max(1.5, bot - top)}" rx="${Math.min(4, bw / 2)}" fill="${s.color}"><title>${esc(s.name)} ${esc(l)}: ${eur(v)}</title></rect>`;
    });
    g += `<text x="${cx}" y="${H - 7}" class="ax" text-anchor="middle">${esc(l)}</text>`;
  });
  if (line) {
    const pts = line.values.map((v, i) => [pl + gw * i + gw / 2, y(v)]);
    g += `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${line.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    pts.forEach(([x, yy], i) => g += `<circle cx="${x}" cy="${yy}" r="3.2" fill="#fff" stroke="${line.color}" stroke-width="2"><title>${esc(line.name)} ${esc(labels[i])}: ${eur(line.values[i])}</title></circle>`);
  }
  if (lo < 0) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(0)}" y2="${y(0)}" class="zero"/>`;
  const legend = [...series, ...(line ? [line] : [])].map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img">${g}</svg><div class="legend">${legend}</div>`;
}

// Donut por categorías
export function donut(items, { size = 168, center = '', sub = '' } = {}) {
  const total = items.reduce((a, b) => a + Math.max(0, b.value), 0) || 1;
  const R = size / 2, r = R - 22, C = 2 * Math.PI * r;
  let off = 0, arcs = '';
  for (const it of items) {
    if (it.value <= 0) continue;
    const len = C * it.value / total;
    arcs += `<circle r="${r}" cx="${R}" cy="${R}" fill="none" stroke="${it.color}" stroke-width="26" stroke-dasharray="${Math.max(0, len - 2)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 ${R} ${R})"><title>${esc(it.label)}: ${eur(it.value)}</title></circle>`;
    off += len;
  }
  return `<svg viewBox="0 0 ${size} ${size}" class="donut" width="${size}" height="${size}">${arcs}<text x="${R}" y="${R - 2}" text-anchor="middle" class="dc">${esc(center)}</text><text x="${R}" y="${R + 16}" text-anchor="middle" class="ds">${esc(sub)}</text></svg>`;
}

// Anillo de progreso
export function ring(pct, { size = 64, color = '#B9A7FF', stroke = 8, label } = {}) {
  const R = size / 2, r = R - stroke / 2 - 1, C = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, pct));
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="ring"><circle r="${r}" cx="${R}" cy="${R}" fill="none" stroke="rgba(45,42,62,.08)" stroke-width="${stroke}"/><circle r="${r}" cx="${R}" cy="${R}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C * p} ${C}" transform="rotate(-90 ${R} ${R})"/><text x="${R}" y="${R + 4}" text-anchor="middle" class="rt">${esc(label ?? Math.round(pct * 100) + '%')}</text></svg>`;
}

// Línea simple (patrimonio)
export function lineChart(labels, values, { color = '#8FC9A9', height = 150 } = {}) {
  if (values.length < 2) return '<p class="muted small">La evolución aparecerá cuando haya al menos dos meses guardados.</p>';
  const W = 340, H = height, pl = 36, pr = 10, pt = 10, pb = 22;
  const mn = Math.min(...values), mx = Math.max(...values); const lo = mn - (mx - mn) * 0.1, hi = mx + (mx - mn) * 0.1 || mx + 1;
  const x = i => pl + (W - pl - pr) * i / (values.length - 1), y = v => pt + (H - pt - pb) * (1 - (v - lo) / (hi - lo));
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const area = `${pl},${H - pb} ${pts} ${x(values.length - 1)},${H - pb}`;
  let g = `<polygon points="${area}" fill="${color}" opacity=".25"/><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
  const step = Math.ceil(labels.length / 6);
  labels.forEach((l, i) => { if (i % step === 0 || i === labels.length - 1) g += `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="middle">${esc(l)}</text>`; });
  g += `<text x="${pl - 5}" y="${y(hi) + 8}" class="ax" text-anchor="end">${k(hi)}</text><text x="${pl - 5}" y="${y(lo)}" class="ax" text-anchor="end">${k(lo)}</text>`;
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${g}</svg>`;
}
