// Ελέγχει απαντήσεις με τα επίσημα κλειδιά και τη δομή κάθε ερώτησης
const fs = require('fs'), L = 'ΑΒΓΔΕ';
function key(y) { const t = fs.readFileSync(`${process.argv[2] || '/tmp/claude-0/x'}/${y}a.txt`, 'utf8'), k = {};
  if (y === 2020) { const ls = t.split('\n').filter(s => s.trim()); for (let i = 0; i < ls.length - 1; i++) { const n = ls[i].trim().split(/\s+/); if (n.every(x => /^0\d\d$/.test(x))) { const a = ls[i + 1].trim().split(/\s+/); n.forEach((x, j) => k[+x] = a[j]); } } }
  else { const re = /(?:^|\s)0?(\d\d)\.?\s*([ΑΒΓΔΕ])(?=\s|$)/gm; let m; while ((m = re.exec(t))) if (!(+m[1] in k)) k[+m[1]] = m[2]; }
  return k; }
let bad = 0;
for (const y of [2020, 2021, 2022, 2023, 2024, 2025, 2026]) {
  const k = key(y), qs = require(require('path').join(__dirname, 'y' + y));
  for (const q of qs) {
    const exp = k[q.n], got = L[q.answer];
    const errs = [];
    if (exp !== got) errs.push(`απάντηση ${got} αντί ${exp}`);
    if (!q.q || !q.solution || !Array.isArray(q.options) || q.answer >= q.options.length) errs.push('δομή');
    if (new Set(q.options).size !== q.options.length) errs.push('διπλές επιλογές');
    if (errs.length) { bad++; console.log(y, q.n, errs.join(', ')); }
  }
  console.log(y, qs.length, 'ερωτήσεις');
}
console.log('bad', bad);
