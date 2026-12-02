// Βοηθητικά για σχήματα SVG (ίδιο στυλ με τις γεννήτριες: currentColor, viewBox)
const r = n => Math.round(n * 10) / 10;
const S = (w, h, body, scale = 1.5) => `<svg viewBox="0 0 ${w} ${h}" width="${r(w * scale)}" fill="none" stroke="currentColor" stroke-width="2" font-size="13" font-family="sans-serif">${body}</svg>`;
const T = (x, y, t, a = '') => `<text x="${r(x)}" y="${r(y)}" fill="currentColor" stroke="none"${a}>${t}</text>`;
const TC = (x, y, t, a = '') => T(x, y, t, ` text-anchor="middle"${a}`);
const L = (p, q, a = '') => `<line x1="${r(p[0])}" y1="${r(p[1])}" x2="${r(q[0])}" y2="${r(q[1])}"${a}/>`;
const PG = (pts, a = '') => `<polygon points="${pts.map(p => r(p[0]) + ',' + r(p[1])).join(' ')}"${a}/>`;
const DOT = (p, rad = 3) => `<circle cx="${r(p[0])}" cy="${r(p[1])}" r="${rad}" fill="currentColor"/>`;
const GREY = ' fill="currentColor" fill-opacity=".3"';
// Ραβδόγραμμα: labels[], values[], max, step
function barChart(labels, values, max, step, o = {}) {
  const bw = o.bw || 46, H = o.H || 150, x0 = 30, y0 = 10, W = x0 + labels.length * bw + 10;
  let b = '';
  for (let v = 0; v <= max; v += step) { const y = y0 + H - v / max * H; b += L([x0, y], [W - 5, y], ' stroke-width=".6" stroke-opacity=".5"') + T(x0 - 4, y + 4, v, ' text-anchor="end" font-size="11"'); }
  values.forEach((v, i) => { const h = v / max * H; b += `<rect x="${x0 + i * bw + bw * .3}" y="${r(y0 + H - h)}" width="${r(bw * .4)}" height="${r(h)}" fill="currentColor" fill-opacity=".75" stroke="none"/>`; String(labels[i]).split('|').forEach((s, k) => b += TC(x0 + i * bw + bw / 2, y0 + H + 15 + k * 12, s, ' font-size="10"')); });
  return S(W, y0 + H + (o.lines || 2) * 12 + 8, b, o.scale || 1.3);
}
// Πίνακας: rows[][] (πρώτη γραμμή = επικεφαλίδα)
function table(rows, widths, o = {}) {
  const rh = o.rh || 24, W = widths.reduce((a, b) => a + b, 0) + 2, H = rows.length * rh + 2; let b = '';
  rows.forEach((row, i) => { let x = 1; row.forEach((c, j) => { b += `<rect x="${x}" y="${1 + i * rh}" width="${widths[j]}" height="${rh}" stroke-width="1"${i === 0 ? ' fill="currentColor" fill-opacity=".1"' : ''}/>` + TC(x + widths[j] / 2, 1 + i * rh + rh / 2 + 4, c, i === 0 ? ' font-weight="bold" font-size="12"' : ' font-size="12"'); x += widths[j]; }); });
  return S(W, H, b, o.scale || 1.2);
}
module.exports = { r, S, T, TC, L, PG, DOT, GREY, barChart, table };
