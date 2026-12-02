// Ενώνει τα b*.js (κείμενα) και bank*.js (γραμματική) σε js/glossa-more.js: node tools/glossa-more/build.js
const fs = require('fs'), path = require('path'), D = __dirname;
const files = fs.readdirSync(D).sort();
const texts = files.filter(f => /^b\d+\.js$/.test(f)).map(f => fs.readFileSync(path.join(D, f), 'utf8')).join('\n');
const banks = files.filter(f => /^bank\d*\.js$/.test(f)).map(f => fs.readFileSync(path.join(D, f), 'utf8')).join('\n');
const out = `// ΜΗΝ ΤΟ ΑΛΛΑΞΕΙΣ ΜΕ ΤΟ ΧΕΡΙ: παράγεται από το tools/glossa-more/build.js (πηγές: tools/glossa-more/b*.js, bank*.js)
// Επιπλέον κείμενα κατανόησης και ερωτήσεις γραμματικής, στο ύφος των εξετάσεων. Φορτώνεται ΜΕΤΑ το glossa.js.
(function (root) {
  const L = root.GLW || require('./glossa.js');
  const TEXTS = [
${texts}
  ];
  const BANK = {};
${banks}
  L.TEXTS.push(...TEXTS);
  for (const c in BANK) (L.BANK[c] = L.BANK[c] || []).push(...BANK[c]);
})(this);
`;
fs.writeFileSync(path.join(D, '../../js/glossa-more.js'), out);
console.log('ok', (texts.match(/id: 'T\d+'/g) || []).length, 'texts');
