// Φτιάχνει το js/past.js από τα αρχεία y20XX.js (ένα ανά χρονιά).
// Τρέξιμο: node tools/past/build.js   (από τον φάκελο protypo)
// Έλεγχος με τα επίσημα κλειδιά: node tools/past/check.js <φάκελος με 20XXa.txt>
const fs = require('fs'), path = require('path');
const YEARS = [2025, 2024, 2023, 2022, 2021, 2020];
const out = [];
for (const y of YEARS) {
  const qs = require(path.join(__dirname, 'y' + y));
  const cut = y >= 2025 ? 30 : 37; // Ομάδα Α (2 μον.) / Ομάδα Β (3 μον.)· πριν το 2025 δεν υπήρχαν ομάδες, παίρνουμε τις τελευταίες ως πιο δύσκολες
  for (const q of qs) {
    const o = { id: `M-${y}-${q.n}`, cat: q.cat, level: q.n <= cut ? 2 : 3, q: q.q, options: q.options, answer: q.answer, solution: q.solution };
    if (q.svg) o.svg = q.svg;
    o.source = 'Εξετάσεις ' + y;
    out.push(o);
  }
}
const js = `// ΜΗΝ ΤΟ ΑΛΛΑΞΕΙΣ ΜΕ ΤΟ ΧΕΡΙ: παράγεται από το tools/past/build.js\n// Πραγματικά θέματα Μαθηματικών Προτύπων Γυμνασίων ${YEARS[YEARS.length - 1]}–${YEARS[0]} (${out.length} ερωτήσεις), με λύσεις και σχήματα.\nconst PAST = [\n${out.map(o => '  ' + JSON.stringify(o)).join(',\n')}\n];\nconst PAST_YEARS = ${JSON.stringify(YEARS)};\n`;
fs.writeFileSync(path.join(__dirname, '../../js/past.js'), js);
console.log('js/past.js:', out.length, 'ερωτήσεις,', Math.round(js.length / 1024), 'KB');
