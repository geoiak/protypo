// Έλεγχος Γλώσσας: node test/glossa_test.js (πρέπει να βγάζει bad 0)
const L = require('../js/glossa.js'); require('../js/glossa-more.js');
let bad = 0, n = 0;
const check = (q, where) => {
  n++; const want = q.level === 3 ? 5 : 4, e = [];
  if (q.options.length !== want) e.push('nopts ' + q.options.length);
  if (!(q.answer >= 0 && q.answer < q.options.length)) e.push('answer idx');
  if (new Set(q.options).size !== q.options.length) e.push('dup opts');
  if (!q.solution || !q.q) e.push('missing text');
  if (/undefined|NaN/.test(JSON.stringify(q))) e.push('bad token');
  if (e.length) { bad++; console.log(where, e.join(','), q.q.slice(0, 70), q.options); }
};
for (const t of L.TEXTS) { const qs = L.text(t.id); if (qs.length < 4 || qs.length > 6) { bad++; console.log(t.id, 'questions', qs.length); } qs.forEach((q, i) => check(q, t.id + '-' + (i + 1))); }
for (const c of L.cats) { if (!L.THEORY[c]) { bad++; console.log('no theory', c); } for (const lv of [1, 2, 3]) for (let i = 0; i < 300; i++) check(L.gen(c, lv), c + ' L' + lv); }
// μέτρημα περιεχομένου
const cnt = {}; for (const c in L.BANK) cnt[c] = [1, 2, 3].map(l => L.BANK[c].filter(x => x[0] === l).length).join('/');
console.log('κείμενα', L.TEXTS.length, '· ερωτήσεις κειμένων', L.TEXTS.reduce((s, t) => s + t.qs.length, 0), '· τράπεζες (επ.1/2/3)', cnt);
console.log('checked', n, 'bad', bad);
for (const lv of [1, 2, 3]) { const q = L.gen('gl_morfologia', lv); console.log(`\n[L${lv}] ${q.q}\n  ${q.options.map((o, i) => (i === q.answer ? '*' : ' ') + o).join(' | ')}\n  → ${q.solution}`); }
