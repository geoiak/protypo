// Google Apps Script: δέχεται αποτελέσματα από την εφαρμογή και τα γράφει στο Sheet.
// Στήσιμο: Sheet → Επεκτάσεις → Apps Script → επικόλληση → Ανάπτυξη → Νέα ανάπτυξη →
//   Τύπος: Εφαρμογή ιστού · Εκτέλεση ως: Εγώ · Πρόσβαση: Οποιοσδήποτε → αντιγραφή URL (/exec) στο js/config.js
const SECRET = 'change-me'; // ίδιο με CONFIG.KEY
// Ονόματα που ΔΕΝ μετράνε στη Σύνοψη/Ανάλυση (δοκιμές του γονιού). Οι γραμμές τους μένουν στην Answers.
const IGNORE = ['Γιώργος'];

// Η εφαρμογή διαβάζει την απάντηση: «ok» = γράφτηκε, οτιδήποτε άλλο = ξαναδοκιμάζει αργότερα.
function doGet() { return ContentService.createTextOutput('protypo: το web app λειτουργεί'); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    return write_(JSON.parse(e.postData.contents));
  } catch (err) {
    return ContentService.createTextOutput('error: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

// Στήλες της Answers. Οι πρώτες 14 μένουν ίδιες με τις παλιές εκδόσεις, οι νέες μπαίνουν στο τέλος.
const COLS = ['Χρόνος', 'Ημέρα', 'Λειτουργία', 'ID', 'Κατηγορία', 'Επίπεδο', 'Σωστό', 'Δευτ.', 'Πηγή', 'Ερώτηση', 'Μαθητής', 'Μάντεψε', 'Αιτία λάθους', 'Κείμενο',
  'Συνεδρία', 'Α/Α', 'Από', 'Απάντησε', 'Σωστή απάντηση', 'Επιλογές', 'Θεωρία πριν', 'Θεωρία μετά', 'Δευτ. στη λύση', 'Λεπτό συνεδρίας', 'Αναπάντητη', 'Λύση'];
function write_(data) {
  if (data.key !== SECRET) return ContentService.createTextOutput('forbidden: λάθος κλειδί');
  const ss = SpreadsheetApp.getActiveSpreadsheet(), tz = ss.getSpreadsheetTimeZone();
  let sh = ss.getSheetByName('Answers');
  if (!sh) { sh = ss.insertSheet('Answers'); sh.setFrozenRows(1); }
  if (sh.getRange(1, COLS.length).getValue() !== COLS[COLS.length - 1]) sh.getRange(1, 1, 1, COLS.length).setValues([COLS]).setFontWeight('bold');
  const v = x => x == null ? '' : x;
  // Ανάκτηση από τη συσκευή (κουμπί στη σελίδα γονιού): γράφεται μόνο αν το Sheet δεν έχει ήδη αυτό το τεστ
  let src = data.rows || [];
  { // ό,τι υπάρχει ήδη (π.χ. αποστολή που έγινε αλλά η εφαρμογή δεν πήρε απάντηση) δεν ξαναγράφεται
    const n = sh.getLastRow(), have = {};
    if (n > 1) sh.getRange(2, 1, n - 1, 16).getValues().forEach(x => { if (x[0] instanceof Date) have[rowKey_(x[0], x[2], x[3], x[9], String(x[10]).trim(), x[15])] = 1; });
    src = src.filter(r => !have[rowKey_(new Date(r.ts), r.mode, r.id, r.question, (data.student || '').trim(), r.pos)]);
  }
  if (src.some(r => r.resent)) {
    const n = sh.getLastRow(), have = {};
    if (n > 1) sh.getRange(2, 3, n - 1, 9).getValues().forEach(x => { have[String(x[0]) + '|' + String(x[8])] = 1; });
    src = src.filter(r => !r.resent || !have[r.mode + '|' + (data.student || '')]);
  }
  const rows = src.map(r => [new Date(r.ts), Utilities.formatDate(new Date(r.ts), tz, 'yyyy-MM-dd'), r.mode, v(r.id), v(r.cat), v(r.level), v(r.ok), v(r.secs), v(r.source), v(r.question), data.student || '', v(r.guess), v(r.why), v(r.text),
    v(r.sid), v(r.pos), v(r.of), v(r.chosen), v(r.correct), v(r.options), v(r.th), v(r.thAfter), v(r.solSecs), v(r.elapsed), v(r.skip), v(r.solution)]);
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, COLS.length).setValues(rows);
  if (data.levels && data.student) PropertiesService.getScriptProperties().setProperty('levels:' + data.student, JSON.stringify({ at: new Date().toISOString(), levels: data.levels }));
  dropSummary_(ss);
  try { buildAnalysis_(ss); } catch (err) { console.error(err); } // η ανάλυση δεν πρέπει ποτέ να χαλάσει την καταγραφή
  return ContentService.createTextOutput('ok');
}

// Η παλιά καρτέλα «Σύνοψη» είχε τύπους QUERY που έβγαζαν #VALUE!. Όλα υπολογίζονται πλέον από τον κώδικα
// (καρτέλες Επίπεδο, Τεστ, Λάθη, Ανάλυση, Ημερολόγιο), οπότε η Σύνοψη σβήνεται.
function dropSummary_(ss) { const s = ss.getSheetByName('Σύνοψη'); if (s && ss.getSheets().length > 1) ss.deleteSheet(s); }

// ================= Καρτέλα «Ανάλυση» =================
// Ξαναγράφεται σε κάθε συγχρονισμό από τα δεδομένα της Answers: σχόλια, δυνάμεις/αδυναμίες,
// διαγνωστικά, τάση ανά κατηγορία, εβδομάδες, διαγωνίσματα. Τα όρια (π.χ. 80% = δύναμη) είναι εκτιμήσεις.
const MODE_NAMES = { daily: 'Προπόνηση', review: 'Επανάληψη λαθών', exam: 'Διαγώνισμα Μαθ.', 'exam-gl': 'Διαγώνισμα Γλώσσας', 'exam-full': 'Διαγώνισμα Γλ.+Μαθ.', diag: 'Θέματα 2026', text: 'Κείμενο Γλώσσας', diagnostiko1: 'Διαγνωστικό 1', diagnostiko2: 'Διαγνωστικό 2', diagnostiko3: 'Διαγνωστικό 3' };
const modeName_ = m => MODE_NAMES[m] || (/^past:/.test(m) ? 'Θέματα ' + m.slice(5) : /^cat:/.test(m) ? 'Εξάσκηση ενότητας' : m);
const pct_ = (a, b) => b ? a / b : '';
const verdict_ = (acc, n) => n < 5 ? '… λίγα δεδομένα' : acc >= .8 ? '💪 Δύναμη' : acc >= .65 ? '🙂 Καλά' : acc >= .5 ? '⚠️ Θέλει δουλειά' : '🔴 Αδυναμία';
const VCOL = { '💪': '#d3f9d8', '🙂': '#e7f5ff', '⚠️': '#fff3bf', '🔴': '#ffe3e3' };

function buildAnalysis_(ss) {
  const src = ss.getSheetByName('Answers'), last = src ? src.getLastRow() : 0;
  const stat = { rows: 0, by: {}, badDate: 0, ignored: 0, dups: 0 }, seen = {};
  if (last < 2) { console.log('Η καρτέλα Answers ' + (src ? 'δεν έχει γραμμές (μόνο επικεφαλίδα).' : 'δεν υπάρχει.') + ' Η εφαρμογή δεν έχει στείλει τίποτα ακόμα.'); return; }
  const tz = ss.getSpreadsheetTimeZone(), now = new Date();
  const day = d => Utilities.formatDate(new Date(d), tz, 'yyyy-MM-dd');
  const ago = d => (now - new Date(d)) / 864e5;
  const ans = [], scores = [], theory = {}, events = [], all = [];
  src.getRange(2, 1, last - 1, COLS.length).getValues().forEach(r => {
    let t = r[0]; if (!(t instanceof Date) && r[0] !== '') t = new Date(r[0]);
    const mode = String(r[2]), cat = String(r[4]), srcTag = r[8], who = String(r[10]).trim();
    stat.rows++; stat.by[who || '(χωρίς όνομα)'] = (stat.by[who || '(χωρίς όνομα)'] || 0) + 1;
    if (!(t instanceof Date) || isNaN(t)) { stat.badDate++; return; }
    if (IGNORE.includes(who)) { stat.ignored++; return; }
    const dk = rowKey_(t, mode, r[3], r[9], who, r[15]); if (seen[dk]) { stat.dups++; return; } seen[dk] = 1; // ίδια γραμμή σταλμένη 2 φορές
    if (cat && srcTag !== 'ΒΑΘΜΟΣ' && mode !== 'theory') all.push(rowObj_(r, tz));
    if (+r[24]) return; // αναπάντητη: φαίνεται στην καρτέλα «Τεστ», δεν μετράει στα ποσοστά
    if (srcTag === 'ΒΑΘΜΟΣ') scores.push({ t, mode: mode.replace(/-score$/, ''), pts: +r[6], max: +r[7], info: String(r[9]), sid: String(r[14] || ''), day: Utilities.formatDate(t, tz, 'yyyy-MM-dd') });
    else if (mode === 'theory') { theory[cat] = (theory[cat] || 0) + 1; events.push({ t, theory: cat }); }
    else if (cat) ans.push({ t, mode, cat, lvl: +r[5] || 0, ok: +r[6] ? 1 : 0, secs: +r[7] || 0, guess: +r[11] ? 1 : 0, why: String(r[12] || ''), text: String(r[13] || '') }); if (cat && srcTag !== 'ΒΑΘΜΟΣ' && mode !== 'theory') events.push(ans[ans.length - 1]);
  });
  console.log(`Answers: ${stat.rows} γραμμές · ανά μαθητή: ${Object.keys(stat.by).map(k => k + ' ' + stat.by[k] + (IGNORE.includes(k) ? ' (αγνοείται: IGNORE)' : '')).join(', ')}` + (stat.badDate ? ` · ${stat.badDate} χωρίς σωστή ημερομηνία` : '') + (stat.dups ? ` · ${stat.dups} διπλές (αγνοούνται)` : '') + ` · ερωτήσεις που μετράνε: ${ans.length}`);
  if (!ans.length) { console.log('Δεν υπάρχουν ερωτήσεις για ανάλυση. Αν όλες είναι από όνομα της λίστας IGNORE (γραμμή 6), βγάλτε το από εκεί.'); return; }

  // ---- ανά κατηγορία ----
  const C = {};
  ans.forEach(a => {
    const c = C[a.cat] = C[a.cat] || { n: 0, ok: 0, secs: 0, r14: [0, 0], p14: [0, 0], l3: [0, 0], dx: {}, g: [0, 0], why: {} };
    c.n++; c.ok += a.ok; c.secs += a.secs;
    if (a.guess) { c.g[0]++; c.g[1] += a.ok; }
    if (a.why) c.why[a.why] = (c.why[a.why] || 0) + 1;
    const g = ago(a.t);
    if (g <= 14) { c.r14[0]++; c.r14[1] += a.ok; } else if (g <= 28) { c.p14[0]++; c.p14[1] += a.ok; }
    if (a.lvl === 3) { c.l3[0]++; c.l3[1] += a.ok; }
    const m = a.mode.match(/^diagnostiko(\d)/); if (m) { const d = c.dx[m[1]] = c.dx[m[1]] || [0, 0]; d[0]++; d[1] += a.ok; }
  });
  const cats = Object.keys(C).sort((a, b) => (a.indexOf('Γλώσσα') - b.indexOf('Γλώσσα')) || a.localeCompare(b, 'el'));
  const recentAcc = c => c.r14[0] >= 5 ? c.r14[1] / c.r14[0] : c.ok / c.n; // πρόσφατη εικόνα αν υπάρχει
  const trend = c => (c.r14[0] < 5 || c.p14[0] < 5) ? '' : (c.r14[1] / c.r14[0]) - (c.p14[1] / c.p14[0]);
  const isMath = k => k.indexOf('Γλώσσα') !== 0;
  const advice = (k, c) => {
    const a = recentAcc(c), s = c.secs / c.n, t = trend(c);
    if (c.n < 5) return 'Χρειάζονται περισσότερες ερωτήσεις';
    if (a < .5) return 'Ξαναδείτε μαζί την κάρτα θεωρίας και 2 λυμένα παραδείγματα· μετά εύκολες ασκήσεις';
    if (t !== '' && t <= -.15) return 'Πέφτει τις τελευταίες 2 εβδομάδες: λίγη επανάληψη';
    if (isMath(k) && s > 180) return 'Σωστά αλλά αργά: ζητήστε του να εξηγήσει τη μέθοδο φωναχτά';
    if (a >= .8 && c.l3[0] >= 3 && c.l3[1] / c.l3[0] >= .7) return 'Έτοιμο σε επίπεδο εξετάσεων';
    if (a >= .8) return 'Καλά· ώρα για δυσκολότερες (★★★)';
    return 'Συνεχίζει κανονικά';
  };

  // ---- εβδομάδες (Δευτέρα) ----
  const W = {};
  ans.forEach(a => {
    const d = new Date(a.t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    const k = day(d), w = W[k] = W[k] || { n: 0, ok: 0, secs: 0, days: {} };
    w.n++; w.ok += a.ok; w.secs += a.secs; w.days[day(a.t)] = 1;
  });

  // ---- σχόλια ----
  const tot = ans.length, totOk = ans.reduce((s, a) => s + a.ok, 0);
  const last7 = ans.filter(a => ago(a.t) <= 7), days7 = Object.keys(last7.reduce((o, a) => (o[day(a.t)] = 1, o), {})).length;
  const ranked = cats.filter(k => C[k].n >= 8).map(k => [k, recentAcc(C[k])]).sort((a, b) => b[1] - a[1]);
  const P = x => Math.round(x * 100) + '%';
  const r14 = ans.filter(a => ago(a.t) <= 14), p14 = ans.filter(a => ago(a.t) > 14 && ago(a.t) <= 28);
  const accOf = l => l.length ? l.reduce((s, a) => s + a.ok, 0) / l.length : 0;
  const mathA = ans.filter(a => isMath(a.cat)), glA = ans.filter(a => !isMath(a.cat));
  const slow = cats.filter(k => isMath(k) && C[k].n >= 5).sort((a, b) => C[b].secs / C[b].n - C[a].secs / C[a].n).slice(0, 2);
  const dxScores = scores.filter(s => /^diagnostiko/.test(s.mode)), exams = scores.filter(s => !/^diagnostiko/.test(s.mode));
  const notes = [
    `Συνολικά ${tot} ερωτήσεις, ${P(totOk / tot)} σωστές (Μαθηματικά ${P(accOf(mathA))} σε ${mathA.length}, Γλώσσα ${glA.length ? P(accOf(glA)) : '—'} σε ${glA.length}).`,
    `Τελευταίες 7 μέρες: δούλεψε ${days7}/7 μέρες, ${last7.length} ερωτήσεις, ~${Math.round(last7.reduce((s, a) => s + a.secs, 0) / 60)} λεπτά.` + (days7 <= 2 ? ' Λίγη δραστηριότητα: ίσως μια κουβέντα για το πρόγραμμα, χωρίς πίεση.' : ''),
    dxScores.length ? 'Διαγνωστικά: ' + dxScores.map(s => `${modeName_(s.mode)} ${s.pts}/${s.max} μονάδες (${P(s.pts / s.max)})`).join(' · ') + ' · Η δυσκολία ανεβαίνει: το 1ο έχει εύκολες (★), το 2ο μέτριες (★★), το 3ο μέτριες και επιπέδου εξετάσεων. Δείτε την καρτέλα «Επίπεδο».' : 'Διαγνωστικά: δεν έχουν γίνει ακόμα.',
    ranked.length >= 2 ? '💪 Πιο δυνατά: ' + ranked.slice(0, Math.min(3, Math.floor(ranked.length / 2))).map(x => `${x[0]} ${P(x[1])}`).join(', ') : '💪/🌱 Δυνάμεις και αδυναμίες: χρειάζονται τουλάχιστον 8 ερωτήσεις σε 2+ κατηγορίες (ως τότε δες τον πίνακα «Διαγνωστικά»).',
    ranked.length >= 2 ? '🌱 Χρειάζονται δουλειά: ' + ranked.slice(-Math.min(3, Math.floor(ranked.length / 2))).reverse().map(x => `${x[0]} ${P(x[1])}`).join(', ') : '',
    slow.length ? '⏱ Πιο αργά (Μαθηματικά): ' + slow.map(k => `${k} ~${Math.round(C[k].secs / C[k].n)}″/ερώτηση`).join(', ') + ' (στις εξετάσεις ~225″/ερώτηση)' : '',
    (r14.length >= 20 && p14.length >= 20) ? `📈 Τάση: ${P(accOf(p14))} → ${P(accOf(r14))} (προηγ. 2 εβδομάδες → τελευταίες 2)` : '📈 Τάση: θα φανεί μετά από 4 εβδομάδες δεδομένων.',
    (() => { const W = {}; ans.forEach(a => { if (a.why) W[a.why] = (W[a.why] || 0) + 1; }); const n = Object.values(W).reduce((x, y) => x + y, 0); if (n < 5) return '';
      const care = (W['Βιάστηκα'] || 0) + (W['Λάθος στην πράξη / μπερδεύτηκα'] || 0);
      return `🧩 Αιτίες λαθών (${n}): ` + Object.keys(W).sort((a, b) => W[b] - W[a]).map(k => `${k} ${P(W[k] / n)}`).join(', ') + (care / n >= .5 ? ' → κυρίως θέμα προσοχής: «διάβασε δύο φορές την ερώτηση, έλεγξε την πράξη».' : (W['Δεν ήξερα πώς λύνεται'] || 0) / n >= .4 ? ' → κυρίως θέμα γνώσης: θεωρία και λυμένα παραδείγματα.' : ''); })(),
    (() => { const g = ans.filter(a => a.guess); if (g.length < 5) return ''; return `🤔 Μάντεψε σε ${g.length} ερωτήσεις (${P(g.length / tot)}), σωστές ${P(accOf(g))}. Μερικές «σωστές» δεν είναι ακόμα κατανόηση.`; })(),
    exams.length ? `📝 Τελευταίο διαγώνισμα: ${modeName_(exams[exams.length - 1].mode)} ${exams[exams.length - 1].pts}/${exams[exams.length - 1].max} (${P(exams[exams.length - 1].pts / exams[exams.length - 1].max)})` : ''
  ].filter(String);

  // ---- γράψιμο ----
  let sh = ss.getSheetByName('Ανάλυση');
  if (!sh) sh = ss.insertSheet('Ανάλυση', 0); else { sh.clear(); sh.clearConditionalFormatRules(); }
  let row = 1;
  const title = t => { sh.getRange(row, 1).setValue(t).setFontWeight('bold').setFontSize(13); row++; };
  const table = (head, rows, fmt) => {
    sh.getRange(row, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e9ecef');
    if (rows.length) { const rg = sh.getRange(row + 1, 1, rows.length, head.length); rg.setValues(rows); if (fmt) fmt(row + 1, rows); }
    row += rows.length + 2;
  };
  sh.getRange(row, 1).setValue('Ανάλυση προόδου · ενημερώθηκε ' + Utilities.formatDate(now, tz, 'dd/MM/yyyy HH:mm')).setFontWeight('bold').setFontSize(15); row += 2;
  title('Σχόλια');
  notes.forEach(n => { sh.getRange(row, 1).setValue(n); row++; }); row++;

  const pctCols = (r0, rows, cols) => cols.forEach(c => sh.getRange(r0, c, rows.length, 1).setNumberFormat('0%'));
  const colorVerdict = (r0, rows, col) => rows.forEach((x, i) => { const v = VCOL[String(x[col - 1]).split(' ')[0]]; if (v) sh.getRange(r0 + i, col).setBackground(v); });

  title('Ανά κατηγορία');
  table(['Κατηγορία', 'Ερωτήσεις', '% σωστά (όλα)', '% τελευταίες 2 εβδ.', '% προηγ. 2 εβδ.', 'Τάση', '″ / ερώτηση', '% σωστά στο ★★★', 'Θεωρία (φορές)', 'Εκτίμηση', 'Τι προτείνω', 'Μαντεψιές', 'Συχνότερη αιτία λάθους'],
    cats.map(k => { const c = C[k], t = trend(c); return [k, c.n, c.ok / c.n, pct_(c.r14[1], c.r14[0]), pct_(c.p14[1], c.p14[0]), t === '' ? '' : t > .05 ? '↑' : t < -.05 ? '↓' : '→', Math.round(c.secs / c.n), c.l3[0] ? c.l3[1] / c.l3[0] : '', theory[k.replace(/^Γλώσσα · /, '')] || theory[k] || 0, verdict_(recentAcc(c), c.n), advice(k, c), c.g[0] ? `${c.g[0]} (σωστές ${c.g[1]})` : '', Object.keys(c.why).sort((a, b) => c.why[b] - c.why[a])[0] || '']; }),
    (r0, rows) => { pctCols(r0, rows, [3, 4, 5, 8]); colorVerdict(r0, rows, 10); });

  if (dxScores.length) {
    title('Διαγνωστικά τεστ (αρχική εικόνα)');
    const dxCats = cats.filter(k => Object.keys(C[k].dx).length);
    table(['Κατηγορία', 'Διαγν. 1', 'Διαγν. 2', 'Διαγν. 3', '% σωστά', 'Εκτίμηση'],
      dxCats.map(k => { const d = C[k].dx, n = [1, 2, 3].reduce((s, i) => s + (d[i] ? d[i][0] : 0), 0), ok = [1, 2, 3].reduce((s, i) => s + (d[i] ? d[i][1] : 0), 0);
        return [k, ...[1, 2, 3].map(i => d[i] ? `${d[i][1]}/${d[i][0]}` : '—'), ok / n, n < 2 ? '… λίγα δεδομένα' : verdict_(ok / n, 5)]; }),
      (r0, rows) => { pctCols(r0, rows, [5]); colorVerdict(r0, rows, 6); });
  }
  if (scores.length) {
    title('Διαγωνίσματα');
    table(['Ημερομηνία', 'Τύπος', 'Μονάδες', 'Μέγιστο', '%', 'Λεπτομέρειες'],
      scores.slice().reverse().map(s => [day(s.t), modeName_(s.mode), s.pts, s.max, pct_(s.pts, s.max), s.info]),
      (r0, rows) => pctCols(r0, rows, [5]));
  }
  title('Ανά εβδομάδα');
  table(['Εβδομάδα (Δευτέρα)', 'Ενεργές μέρες', 'Ερωτήσεις', '% σωστά', 'Λεπτά'],
    Object.keys(W).sort().reverse().map(k => { const w = W[k]; return [k, Object.keys(w.days).length, w.n, w.ok / w.n, Math.round(w.secs / 60)]; }),
    (r0, rows) => pctCols(r0, rows, [4]));

  sh.setColumnWidth(1, 260); sh.setColumnWidth(11, 380); sh.setFrozenRows(1);
  buildLog_(ss, events, scores, tz);
  buildLevel_(ss, all, tz);
  buildTests_(ss, all, scores, tz);
  buildMistakes_(ss, all, tz);
  buildFlat_(ss, all, tz);
  console.log('Έτοιμο: καρτέλες Επίπεδο, Τεστ, Λάθη, Απαντήσεις, Ανάλυση, Ημερολόγιο.');
}

// ================= Καρτέλα «Ημερολόγιο» =================
// Πλήρης εικόνα: κάθε συνεδρία (πότε, πόση ώρα, τι έκανε, τι διάβασε), κάθε μέρα, ώρες της ημέρας, θεωρία.
// Συνεδρία = συνεχόμενη δραστηριότητα ίδιου τύπου χωρίς κενό > 15′. Η διάρκεια είναι εκτίμηση από τους χρόνους απάντησης.
const WD = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
function buildLog_(ss, events, scores, tz) {
  const fmt = (d, f) => Utilities.formatDate(new Date(d), tz, f);
  events.sort((a, b) => a.t - b.t);
  const S = []; let cur = null;
  events.forEach(e => {
    const gap = cur ? (e.t - cur.end) / 6e4 : 1e9;
    if (!cur || gap > 15 || (e.mode && cur.mode && e.mode !== cur.mode)) { cur = { start: e.t, end: e.t, first: e.secs || 0, mode: e.mode || '', n: 0, ok: 0, guess: 0, cats: {}, theory: {}, texts: {} }; S.push(cur); }
    cur.end = e.t;
    if (e.theory) cur.theory[e.theory] = 1;
    else { cur.mode = cur.mode || e.mode; cur.n++; cur.ok += e.ok; cur.guess += e.guess; cur.cats[e.cat.replace(/^Γλώσσα · /, 'Γλ. ')] = 1; if (e.text) cur.texts[e.text] = 1; }
  });
  S.forEach(x => x.mins = Math.max(1, Math.round((x.end - x.start) / 6e4 + x.first / 60)));
  let sh = ss.getSheetByName('Ημερολόγιο');
  if (!sh) sh = ss.insertSheet('Ημερολόγιο', 1); else sh.clear();
  let row = 1;
  const block = (t, head, rows, pc) => {
    sh.getRange(row, 1).setValue(t).setFontWeight('bold').setFontSize(13); row++;
    sh.getRange(row, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#e9ecef');
    if (rows.length) { sh.getRange(row + 1, 1, rows.length, head.length).setValues(rows); (pc || []).forEach(c => sh.getRange(row + 1, c, rows.length, 1).setNumberFormat('0%')); }
    row += rows.length + 3;
  };
  // σύνοψη
  const days = {}; S.forEach(x => { const k = fmt(x.start, 'yyyy-MM-dd'), d = days[k] = days[k] || { s: 0, mins: 0, n: 0, ok: 0, theory: {}, texts: {}, modes: {}, first: x.start, last: x.end }; d.s++; d.mins += x.mins; d.n += x.n; d.ok += x.ok; Object.assign(d.theory, x.theory); Object.assign(d.texts, x.texts); if (x.mode) d.modes[modeName_(x.mode)] = 1; d.last = x.end; });
  const totalMins = S.reduce((a, x) => a + x.mins, 0), nd = Object.keys(days).length;
  sh.getRange(row, 1).setValue(`Ημερολόγιο δραστηριότητας · ${nd} μέρες · ${S.length} συνεδρίες · ~${Math.round(totalMins / 60 * 10) / 10} ώρες συνολικά · ~${nd ? Math.round(totalMins / nd) : 0}′ ανά μέρα δουλειάς`).setFontWeight('bold').setFontSize(15); row += 2;
  // ώρες της ημέρας & μέρες εβδομάδας
  const slot = h => h < 12 ? 'Πρωί (ως 12:00)' : h < 17 ? 'Μεσημέρι (12–17)' : h < 21 ? 'Απόγευμα (17–21)' : 'Βράδυ (μετά τις 21)';
  const H = {}, D = {}; S.forEach(x => { const h = +fmt(x.start, 'H'), s1 = slot(h), w = WD[+fmt(x.start, 'u') % 7]; (H[s1] = H[s1] || [0, 0, 0, 0]); H[s1][0]++; H[s1][1] += x.mins; H[s1][2] += x.n; H[s1][3] += x.ok; (D[w] = D[w] || [0, 0]); D[w][0]++; D[w][1] += x.mins; });
  block('Πότε δουλεύει', ['Ώρα της ημέρας', 'Συνεδρίες', 'Λεπτά', 'Ερωτήσεις', '% σωστά'], Object.keys(H).map(k => [k, H[k][0], H[k][1], H[k][2], H[k][2] ? H[k][3] / H[k][2] : '']), [5]);
  block('Μέρες της εβδομάδας', ['Μέρα', 'Συνεδρίες', 'Λεπτά'], WD.slice(1).concat(WD[0]).filter(w => D[w]).map(w => [w, D[w][0], D[w][1]]));
  block('Ανά μέρα', ['Ημερομηνία', 'Μέρα', 'Από', 'Έως', 'Συνεδρίες', '~Λεπτά', 'Ερωτήσεις', '% σωστά', 'Τι έκανε', 'Θεωρία που διάβασε', 'Κείμενα Γλώσσας'],
    Object.keys(days).sort().reverse().map(k => { const d = days[k]; return [k, WD[new Date(d.first).getDay()], fmt(d.first, 'HH:mm'), fmt(d.last, 'HH:mm'), d.s, d.mins, d.n, d.n ? d.ok / d.n : '', Object.keys(d.modes).join(', '), Object.keys(d.theory).join(', '), Object.keys(d.texts).join(', ')]; }), [8]);
  block('Όλες οι συνεδρίες', ['Ημερομηνία', 'Ώρα', '~Λεπτά', 'Τι έκανε', 'Ερωτήσεις', '% σωστά', 'Μάντεψε', 'Ενότητες', 'Θεωρία', 'Κείμενο'],
    S.slice().reverse().map(x => [fmt(x.start, 'yyyy-MM-dd'), fmt(x.start, 'HH:mm'), x.mins, x.mode ? modeName_(x.mode) : 'Θεωρία', x.n, x.n ? x.ok / x.n : '', x.guess || '', Object.keys(x.cats).join(', '), Object.keys(x.theory).join(', '), Object.keys(x.texts).join(', ')]), [6]);
  // θεωρία: τι διάβασε και πότε
  const T = {}; events.filter(e => e.theory).forEach(e => { const x = T[e.theory] = T[e.theory] || { n: 0, last: e.t }; x.n++; x.last = e.t; });
  block('Κάρτες θεωρίας που άνοιξε', ['Ενότητα', 'Φορές', 'Τελευταία φορά'], Object.keys(T).sort((a, b) => T[b].n - T[a].n).map(k => [k, T[k].n, fmt(T[k].last, 'dd/MM HH:mm')]));
  sh.setColumnWidth(1, 160); sh.setColumnWidth(8, 260); sh.setColumnWidth(9, 220); sh.setColumnWidth(10, 220);
}

// Για χειροκίνητη εκτέλεση από τον επεξεργαστή (Εκτέλεση → refreshAnalysis)
function refreshAnalysis() { const ss = SpreadsheetApp.getActiveSpreadsheet(); dropSummary_(ss); buildAnalysis_(ss); }


// ================= Βοηθητικά για τις καρτέλες Επίπεδο / Τεστ / Λάθη =================
function rowObj_(r, tz) {
  return { t: r[0], day: Utilities.formatDate(r[0], tz, 'yyyy-MM-dd'), mode: String(r[2]), id: String(r[3]), cat: String(r[4]), lvl: +r[5] || 0, ok: +r[6] ? 1 : 0, secs: +r[7] || 0,
    source: String(r[8] || ''), q: String(r[9] || ''), student: String(r[10] || ''), guess: +r[11] ? 1 : 0, why: String(r[12] || ''), text: String(r[13] || ''),
    sid: String(r[14] || ''), pos: +r[15] || 0, of: +r[16] || 0, chosen: String(r[17] || ''), correct: String(r[18] || ''), options: String(r[19] || ''),
    th: +r[20] || 0, thAfter: +r[21] || 0, solSecs: r[22] === '' ? '' : +r[22], elapsed: +r[23] || 0, skip: +r[24] ? 1 : 0, sol: String(r[25] || '') };
}
const fmtS_ = s => s >= 60 ? Math.floor(s / 60) + '′' + ('0' + Math.round(s % 60)).slice(-2) + '″' : Math.round(s) + '″';
const stars_ = n => n ? '★'.repeat(n) : '';
const isDx_ = m => /^diagnostiko/.test(m);
const isTest_ = m => isDx_(m) || /^(exam|past|diag$)/.test(m);
const C_GOOD = '#d3f9d8', C_MID = '#fff3bf', C_BAD = '#ffe3e3', C_HEAD = '#e9ecef', C_TITLE = '#dbe4ff', C_NOTE = '#f8f9fa';
// Γράφει όλο το φύλλο με μία κλήση: κάθε γραμμή { v: [...], bg, bold, size, cbg: {στήλη: χρώμα} }
function paint_(sh, lines, W) {
  sh.clear(); sh.clearConditionalFormatRules();
  if (!lines.length) return;
  const vals = [], bgs = [], wts = [], szs = [];
  lines.forEach(l => {
    const v = (l.v || []).slice(0, W); while (v.length < W) v.push('');
    vals.push(v.map(x => x == null ? '' : x));
    bgs.push(v.map((_, i) => (l.cbg && l.cbg[i + 1]) || l.bg || null));
    wts.push(v.map(() => l.bold ? 'bold' : 'normal'));
    szs.push(v.map(() => l.size || 10));
  });
  const rg = sh.getRange(1, 1, vals.length, W);
  rg.setNumberFormat('@').setValues(vals).setBackgrounds(bgs).setFontWeights(wts).setFontSizes(szs).setVerticalAlignment('top');
}
const pctS_ = (a, b) => b ? Math.round(a / b * 100) + '%' : '';
const accColor_ = (a, b) => !b ? null : a / b >= .75 ? C_GOOD : a / b >= .5 ? C_MID : C_BAD;
const LEVEL_NAME = ['', '★ Βασικό', '★★ Μέτριο', '★★★ Επίπεδο εξετάσεων'];

// Εκτίμηση επιπέδου από τα διαγνωστικά (ίδιος κανόνας με την εφαρμογή): το υψηλότερο ★ που βρήκε,
// ένα σκαλί κάτω αν έχασε πιο εύκολη ερώτηση της ίδιας ενότητας.
function dxLevel_(rs) {
  if (!rs.length) return null;
  const L = [1, 2, 3].map(l => { const x = rs.filter(r => r.lvl === l); return [x.filter(r => r.ok).length, x.length]; });
  const okL = rs.filter(r => r.ok).map(r => r.lvl), n = rs.length, k = okL.length, top = Math.max.apply(null, rs.map(r => r.lvl));
  let lv = k ? Math.max.apply(null, okL) : 1; const slip = rs.some(r => !r.ok && r.lvl < lv); if (slip) lv--; lv = Math.max(1, Math.min(3, lv));
  const note = !k ? 'Λάθος σε όλες: ξεκινάμε από την κάρτα θεωρίας και εύκολες ασκήσεις.'
    : slip ? 'Βρήκε δυσκολότερη αλλά έχασε πιο εύκολη: μάλλον απροσεξία ή τύχη, θέλει επιβεβαίωση.'
    : k === n && top < 3 ? `Όλες σωστές ως ${stars_(top)}: να δοκιμαστεί σε δυσκολότερες.`
    : k === n ? 'Όλες σωστές, και στο επίπεδο εξετάσεων.'
    : `Σωστό ως ${stars_(lv)}, δυσκολεύεται στο ${stars_(Math.min(3, lv + 1))}: εκεί δουλεύουμε.`;
  return { lv, L, n, k, note: note + (n < 2 ? ' (μόνο 1 ερώτηση: λίγα δεδομένα)' : '') };
}

// ================= Καρτέλα «Επίπεδο» =================
function buildLevel_(ss, all, tz) {
  if (!all.length) return;
  const student = all[all.length - 1].student, mine = all.filter(a => a.student === student);
  let saved = null; try { saved = JSON.parse(PropertiesService.getScriptProperties().getProperty('levels:' + student) || 'null'); } catch (e) { }
  const LV = saved ? saved.levels : {};
  const order = Object.keys(LV);
  mine.forEach(a => { if (order.indexOf(a.cat) < 0) order.push(a.cat); });
  const dx = mine.filter(a => isDx_(a.mode) && !a.skip), pr = mine.filter(a => !isDx_(a.mode) && !a.skip);
  const dxDone = [...new Set(dx.map(a => a.mode))].sort();
  const W = 14, out = [];
  out.push({ v: [`Επίπεδο ανά ενότητα · ${student || '—'} · ενημερώθηκε ${Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm')}`], bold: true, size: 15 });
  out.push({ v: ['Διαγνωστικά: σωστές/ερωτήσεις σε κάθε δυσκολία (★ εύκολη, ★★ μέτρια, ★★★ επίπεδο εξετάσεων). «Εκτίμηση»: το επίπεδο που βγαίνει από αυτά. «Τώρα στην εφαρμογή»: ανεβαίνει με 3 σωστές στη σειρά, πέφτει με 2 λάθη.'] });
  out.push({ v: [`Διαγνωστικά που έγιναν: ${dxDone.length}/3` + (dxDone.length < 3 ? ' · η εκτίμηση είναι προσωρινή ως το 3ο.' : '') + (saved ? '' : ' · Το «Τώρα στην εφαρμογή» θα εμφανιστεί μετά τον επόμενο συγχρονισμό από την καινούρια έκδοση.')] });
  // σύνοψη: δυνατά / αδύναμα από τα διαγνωστικά
  const byCat = {}; dx.forEach(a => (byCat[a.cat] = byCat[a.cat] || []).push(a));
  const ranked = Object.keys(byCat).map(k => [k, byCat[k].filter(a => a.ok).length / byCat[k].length, byCat[k].length]).sort((a, b) => b[1] - a[1]);
  const sub = f => { const x = dx.filter(a => f(a.cat)); return x.length ? `${x.filter(a => a.ok).length}/${x.length} (${pctS_(x.filter(a => a.ok).length, x.length)})` : '—'; };
  const isL = k => k.indexOf('Γλώσσα') === 0;
  if (dx.length) {
    out.push({ v: [`Στα διαγνωστικά: Μαθηματικά ${sub(k => !isL(k))} · Γλώσσα ${sub(isL)}`], bold: true });
    out.push({ v: ['💪 Δυνατά: ' + (ranked.filter(x => x[1] >= .75).map(x => `${x[0]} ${Math.round(x[1] * 100)}%`).join(', ') || '—')], cbg: { 1: C_GOOD } });
    out.push({ v: ['🌱 Εδώ θα δουλέψουμε: ' + (ranked.filter(x => x[1] < .5).reverse().map(x => `${x[0]} ${Math.round(x[1] * 100)}%`).join(', ') || '—')], cbg: { 1: C_BAD } });
  }
  out.push({ v: [] });
  const head = ['Μάθημα', 'Ενότητα', 'Διαγν. ★', 'Διαγν. ★★', 'Διαγν. ★★★', 'Διαγν. σύνολο', 'Εκτίμηση από διαγνωστικά', 'Τώρα στην εφαρμογή', 'Εξάσκηση: ερωτήσεις', 'Εξάσκηση: % σωστά (14 μέρες)', 'Μέσος χρόνος', 'Μάντεψε (σωστές)', 'Συχνότερη αιτία λάθους', 'Σχόλιο'];
  const now = new Date();
  out.push({ v: ['Φίλτρο: πατήστε το ▼ σε κάθε επικεφαλίδα (π.χ. Μάθημα = Γλώσσα, ή ταξινόμηση κατά «Διαγν. σύνολο»).'] });
  const headRow = out.length + 1;
  out.push({ v: head, bold: true, bg: C_HEAD });
  const block = (subj, cats) => {
    cats.forEach(k => {
      const d = dxLevel_(byCat[k] || []), lv = LV[k], p = pr.filter(a => a.cat === k), p14 = p.filter(a => (now - a.t) / 864e5 <= 14), every = mine.filter(a => a.cat === k && !a.skip);
      const g = every.filter(a => a.guess), why = {}; every.forEach(a => { if (a.why) why[a.why] = (why[a.why] || 0) + 1; });
      const avg = every.length ? every.reduce((s, a) => s + a.secs, 0) / every.length : 0, pAcc = p14.length ? p14.filter(a => a.ok).length / p14.length : null;
      const notes = [];
      if (lv && !lv.open) notes.push('🔒 Δεν έχει διδαχτεί ακόμα στο σχολείο.');
      if (d) notes.push(d.note); else if (!lv || lv.open) notes.push('Δεν εξετάστηκε ακόμα στα διαγνωστικά.');
      if (p14.length >= 5) notes.push(pAcc >= .8 ? `Στην εξάσκηση πάει καλά (${Math.round(pAcc * 100)}%).` : pAcc < .5 ? `Στην εξάσκηση δυσκολεύεται (${Math.round(pAcc * 100)}%): θεωρία και λυμένα παραδείγματα.` : `Στην εξάσκηση ${Math.round(pAcc * 100)}%.`);
      if (!isL(k) && every.length >= 2 && avg > 240) notes.push(`Αργός: ~${fmtS_(avg)} ανά ερώτηση (στις εξετάσεις ~3′45″).`);
      if (g.length >= 2) notes.push(`Μάντεψε ${g.length} φορές: κάποιες σωστές ίσως δεν είναι κατανόηση.`);
      const cell = i => d && d.L[i][1] ? `${d.L[i][0]}/${d.L[i][1]}` : '';
      out.push({ v: [subj, k.replace(/^Γλώσσα · /, ''), cell(0), cell(1), cell(2), d ? `${d.k}/${d.n} (${pctS_(d.k, d.n)})` : '', d ? LEVEL_NAME[d.lv] : '—', lv ? LEVEL_NAME[lv.lv] + (lv.open ? '' : ' 🔒') : '', p.length || '', pAcc == null ? '' : Math.round(pAcc * 100) + '%', every.length ? fmtS_(avg) : '', g.length ? `${g.length} (${g.filter(a => a.ok).length})` : '', Object.keys(why).sort((a, b) => why[b] - why[a])[0] || '', notes.join(' ')],
        cbg: { 3: d && accColor_(d.L[0][0], d.L[0][1]), 4: d && accColor_(d.L[1][0], d.L[1][1]), 5: d && accColor_(d.L[2][0], d.L[2][1]), 6: d && accColor_(d.k, d.n), 7: d && [null, C_BAD, C_MID, C_GOOD][d.lv], 10: p14.length >= 5 && accColor_(pAcc, 1) } });
    });
  };
  block('Μαθηματικά', order.filter(k => k && !isL(k)));
  block('Γλώσσα', order.filter(isL));
  let sh = ss.getSheetByName('Επίπεδο'); if (!sh) sh = ss.insertSheet('Επίπεδο', 0);
  const keep = saveFilter_(sh);
  paint_(sh, out, W);
  setFilter_(sh, headRow, out.length - headRow + 1, W, keep);
  sh.setColumnWidth(1, 100); sh.setColumnWidth(2, 210); [3, 4, 5].forEach(c => sh.setColumnWidth(c, 70)); sh.setColumnWidth(7, 170); sh.setColumnWidth(8, 170); sh.setColumnWidth(14, 520);
  sh.getRange(1, 14, out.length, 1).setWrap(true); sh.setFrozenRows(headRow);
}

// ================= Καρτέλα «Τεστ»: κάθε ερώτηση κάθε τεστ =================
function buildTests_(ss, all, scores, tz) {
  const S = {}, keys = [];
  all.filter(a => isTest_(a.mode)).forEach(a => { const k = a.sid || (a.mode + '|' + a.day + '|' + a.student); if (!S[k]) { S[k] = []; keys.push(k); } S[k].push(a); });
  const W = 11, out = [], mName = m => isDx_(m) ? 'Διαγνωστικό ' + m.slice(-1) : modeName_(m);
  out.push({ v: ['Τεστ και διαγωνίσματα · κάθε ερώτηση (νεότερα πάνω, ως 30)'], bold: true, size: 15 });
  out.push({ v: ['Χρόνος = πόσο έμεινε στην ερώτηση. «Θεωρία» = άνοιξε την κάρτα θεωρίας. Τα τεστ πριν από τη νέα έκδοση δεν έχουν «Απάντησε»/«Σωστή απάντηση»: τότε δεν καταγράφονταν.'] });
  out.push({ v: [] });
  keys.sort((a, b) => S[b][0].t - S[a][0].t).slice(0, 30).forEach(k => {
    const L = S[k].slice().sort((a, b) => (a.pos || 0) - (b.pos || 0) || a.t - b.t), f = L[0], ans = L.filter(a => !a.skip), ok = ans.filter(a => a.ok).length, sk = L.length - ans.length;
    const sc = scores.filter(s => s.mode === f.mode && (f.sid ? s.sid === f.sid : s.day === f.day)).pop();
    const mins = Math.max(1, Math.round((L[L.length - 1].t - f.t) / 6e4 + (f.secs || 0) / 60));
    out.push({ v: [`📝 ${mName(f.mode)} · ${WD[+Utilities.formatDate(f.t, tz, 'u') % 7]} ${Utilities.formatDate(f.t, tz, 'dd/MM HH:mm')} · ${ok}/${ans.length} σωστές (${pctS_(ok, ans.length)})` + (sc ? ` · ${sc.pts}/${sc.max} μονάδες` : '') + ` · ~${mins}′` + (sk ? ` · ${sk} ${sk === 1 ? 'αναπάντητη' : 'αναπάντητες'}` : '')], bold: true, size: 12, bg: C_TITLE });
    // ανάλυση του τεστ
    const C = {}; ans.forEach(a => { const c = C[a.cat] = C[a.cat] || [0, 0]; c[0] += a.ok; c[1]++; });
    const byC = Object.keys(C).sort((a, b) => C[a][0] / C[a][1] - C[b][0] / C[b][1]).map(c => `${C[c][0] === C[c][1] ? '✓' : C[c][0] ? '½' : '✗'} ${c.replace(/^Γλώσσα · /, 'Γλ. ')} ${C[c][0]}/${C[c][1]}`).join(' · ');
    const num = (a, i) => a.pos || i + 1;
    const slow = L.map((a, i) => [a, num(a, i)]).filter(x => !x[0].skip).sort((a, b) => b[0].secs - a[0].secs).slice(0, 3);
    const fastNo = L.map((a, i) => [a, num(a, i)]).filter(x => !x[0].skip && !x[0].ok && x[0].secs < 20);
    const avg = ans.length ? ans.reduce((s, a) => s + a.secs, 0) / ans.length : 0, g = ans.filter(a => a.guess), th = ans.filter(a => a.th);
    const lv = [1, 2, 3].map(l => { const x = ans.filter(a => a.lvl === l); return x.length ? `${stars_(l)} ${x.filter(a => a.ok).length}/${x.length}` : ''; }).filter(String).join(' · ');
    out.push({ v: ['Ανά ενότητα: ' + byC], bg: C_NOTE });
    out.push({ v: [`Ανά δυσκολία: ${lv} · Μέσος χρόνος ${fmtS_(avg)}/ερώτηση · Πιο αργές: ${slow.map(x => `#${x[1]} (${fmtS_(x[0].secs)})`).join(', ')}` + (fastNo.length ? ` · Λάθη σε <20″ (βιασύνη;): ${fastNo.map(x => '#' + x[1]).join(', ')}` : '') + (g.length ? ` · Μάντεψε σε ${g.length} (σωστές ${g.filter(a => a.ok).length})` : '') + (th.length ? ` · Άνοιξε θεωρία σε ${th.length}` : '')], bg: C_NOTE });
    out.push({ v: ['Α/Α', 'Ενότητα', '★', 'Ερώτηση', 'Απάντησε', 'Σωστή απάντηση', 'Αποτέλεσμα', 'Χρόνος', 'Μάντεψε', 'Θεωρία', 'Αιτία λάθους'], bold: true, bg: C_HEAD });
    L.forEach((a, i) => out.push({ v: [num(a, i), a.cat.replace(/^Γλώσσα · /, 'Γλ. '), stars_(a.lvl), (a.text ? `[${a.text}] ` : '') + a.q, a.skip ? '—' : a.chosen || '(δεν καταγράφηκε)', a.correct || '(δεν καταγράφηκε)', a.skip ? '⏭ δεν απαντήθηκε' : a.ok ? '✅ σωστό' : '❌ λάθος', a.skip ? '' : fmtS_(a.secs), a.guess ? '🤔' : '', a.th ? '📖' : '', a.why],
      cbg: { 7: a.skip ? C_HEAD : a.ok ? C_GOOD : C_BAD, 8: !a.skip && a.secs > 300 ? C_MID : null } }));
    out.push({ v: [] });
  });
  let sh = ss.getSheetByName('Τεστ'); if (!sh) sh = ss.insertSheet('Τεστ', 1);
  paint_(sh, out, W);
  sh.setColumnWidth(1, 45); sh.setColumnWidth(2, 170); sh.setColumnWidth(3, 45); sh.setColumnWidth(4, 460); sh.setColumnWidth(5, 200); sh.setColumnWidth(6, 200); sh.setColumnWidth(7, 120);
  if (out.length) sh.getRange(1, 4, out.length, 3).setWrap(true);
}

// ================= Καρτέλα «Λάθη»: όλα τα λάθη, νεότερα πάνω =================
function buildMistakes_(ss, all, tz) {
  const wrong = all.filter(a => !a.ok && !a.skip).sort((a, b) => b.t - a.t).slice(0, 500), W = 12, out = [];
  const tName = a => isDx_(a.mode) ? 'Διαγνωστικό ' + a.mode.slice(-1) : modeName_(a.mode);
  out.push({ v: [`Όλα τα λάθη (${all.filter(a => !a.ok && !a.skip).length}) · νεότερα πάνω, ως 500`], bold: true, size: 15 });
  out.push({ v: ['Ημερομηνία', 'Πού', 'Ενότητα', '★', 'Ερώτηση', 'Απάντησε', 'Σωστή απάντηση', 'Χρόνος', 'Μάντεψε', 'Αιτία λάθους', 'Θεωρία (πριν/μετά)', 'Λύση'], bold: true, bg: C_HEAD });
  wrong.forEach(a => out.push({ v: [Utilities.formatDate(a.t, tz, 'dd/MM HH:mm'), isDx_(a.mode) ? 'Διαγνωστικό ' + a.mode.slice(-1) : modeName_(a.mode), a.cat.replace(/^Γλώσσα · /, 'Γλ. '), stars_(a.lvl), (a.text ? `[${a.text}] ` : '') + a.q, a.chosen || '(δεν καταγράφηκε)', a.correct || '(δεν καταγράφηκε)', fmtS_(a.secs), a.guess ? '🤔' : '', a.why, (a.th || a.thAfter) ? `${a.th}/${a.thAfter}` : '', a.sol] }));
  let sh = ss.getSheetByName('Λάθη'); if (!sh) sh = ss.insertSheet('Λάθη', 2);
  const keep = saveFilter_(sh);
  paint_(sh, out, W);
  setFilter_(sh, 2, out.length - 1, W, keep);
  sh.setColumnWidth(3, 170); sh.setColumnWidth(5, 420); sh.setColumnWidth(6, 180); sh.setColumnWidth(7, 180); sh.setColumnWidth(12, 380);
  sh.getRange(1, 5, out.length, 8).setWrap(true); sh.setFrozenRows(2);
}


// Κλειδί για να αναγνωρίζεται η ίδια γραμμή αν σταλεί δύο φορές
function rowKey_(t, mode, id, q, who, pos) { return [Math.round(new Date(t).getTime() / 1000), mode, id == null ? '' : id, String(q == null ? '' : q).slice(0, 40), who, pos == null ? '' : pos].join('|'); }

// Φίλτρα: κρατάμε ό,τι είχε διαλέξει ο γονιός και τα ξαναβάζουμε μετά το ξαναγράψιμο
function saveFilter_(sh) {
  const f = sh.getFilter(); if (!f) return null;
  const keep = {}, n = f.getRange().getNumColumns();
  for (let c = 1; c <= n; c++) { const cr = f.getColumnFilterCriteria(c); if (cr) keep[c] = cr; }
  f.remove(); return keep;
}
function setFilter_(sh, row, nrows, W, keep) {
  if (nrows < 1) return;
  const f = sh.getRange(row, 1, Math.max(2, nrows), W).createFilter();
  if (keep) Object.keys(keep).forEach(c => { if (+c <= W) try { f.setColumnFilterCriteria(+c, keep[c]); } catch (e) { } });
}

// ================= Καρτέλα «Απαντήσεις»: όλες οι ερωτήσεις σε έναν πίνακα με φίλτρα =================
// Μία γραμμή ανά ερώτηση, νεότερες πάνω. Φίλτρο σε κάθε στήλη. Η «Ομαδοποίηση» (συγκεντρωτικός πίνακας) διαβάζει από εδώ.
const FLAT = ['Ημερομηνία', 'Ώρα', 'Τι έκανε', 'Συνεδρία', 'Α/Α', 'Μάθημα', 'Ενότητα', 'Δυσκολία', 'Αποτέλεσμα', 'Σωστό (1/0)', 'Χρόνος (δευτ.)', 'Μάντεψε', 'Θεωρία', 'Αιτία λάθους', 'Ερώτηση', 'Απάντησε', 'Σωστή απάντηση', 'Λύση', 'Μαθητής'];
function buildFlat_(ss, all, tz) {
  const W = FLAT.length, tName = a => isDx_(a.mode) ? 'Διαγνωστικό ' + a.mode.slice(-1) : modeName_(a.mode);
  const first = {}; all.forEach(a => { const k = a.sid || (a.mode + '|' + a.day + '|' + a.student); if (!first[k] || a.t < first[k]) first[k] = a.t; });
  const rows = all.slice().sort((a, b) => b.t - a.t).map(a => {
    const k = a.sid || (a.mode + '|' + a.day + '|' + a.student);
    return [a.day, Utilities.formatDate(a.t, tz, 'HH:mm'), tName(a), tName(a) + ' · ' + Utilities.formatDate(first[k], tz, 'dd/MM HH:mm'), a.pos || '', a.cat.indexOf('Γλώσσα') === 0 ? 'Γλώσσα' : 'Μαθηματικά', a.cat.replace(/^Γλώσσα · /, ''), stars_(a.lvl),
      a.skip ? '⏭ Αναπάντητη' : a.ok ? '✅ Σωστό' : '❌ Λάθος', a.skip ? '' : a.ok, a.skip ? '' : a.secs, a.guess ? 'Ναι' : '', (a.th || a.thAfter) ? 'Ναι' : '', a.why, (a.text ? `[${a.text}] ` : '') + a.q, a.chosen, a.correct, a.sol, a.student];
  });
  let sh = ss.getSheetByName('Απαντήσεις'); if (!sh) sh = ss.insertSheet('Απαντήσεις', 3);
  const keep = saveFilter_(sh);
  sh.clear();
  sh.getRange(1, 1, 1, W).setValues([FLAT]).setFontWeight('bold').setBackground(C_HEAD);
  if (rows.length) {
    [1, 2, 3, 4, 6, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18, 19].forEach(c => sh.getRange(2, c, rows.length, 1).setNumberFormat('@'));
    sh.getRange(2, 1, rows.length, W).setValues(rows);
    sh.getRange(2, 9, rows.length, 1).setBackgrounds(rows.map(r => [r[9] === 1 ? C_GOOD : r[9] === 0 ? C_BAD : C_HEAD]));
  }
  setFilter_(sh, 1, rows.length + 1, W, keep);
  sh.setFrozenRows(1); sh.setColumnWidth(4, 200); sh.setColumnWidth(7, 170); sh.setColumnWidth(15, 420); sh.setColumnWidth(16, 160); sh.setColumnWidth(17, 160); sh.setColumnWidth(18, 300);
  buildPivot_(ss, sh);
}
// «Ομαδοποίηση»: συγκεντρωτικός πίνακας (pivot) ανά Μάθημα → Ενότητα, φτιάχνεται μία φορά και μετά τον αλλάζει ο γονιός όπως θέλει.
function buildPivot_(ss, src) {
  if (ss.getSheetByName('Ομαδοποίηση')) return;
  const sh = ss.insertSheet('Ομαδοποίηση', 4);
  sh.getRange('A1').setValue('Ομαδοποίηση από την καρτέλα «Απαντήσεις». Αλλάξτε την από τον επεξεργαστή συγκεντρωτικού πίνακα (π.χ. σύρετε «Συνεδρία» ή «Δυσκολία» στις Στήλες, ή βάλτε φίλτρο «Τι έκανε»).').setFontWeight('bold');
  const pv = sh.getRange('A3').createPivotTable(src.getRange(1, 1, 5000, FLAT.length));
  pv.addRowGroup(6); pv.addRowGroup(7);
  pv.addPivotValue(10, SpreadsheetApp.PivotTableSummarizeFunction.COUNT).setDisplayName('Ερωτήσεις');
  pv.addPivotValue(10, SpreadsheetApp.PivotTableSummarizeFunction.AVERAGE).setDisplayName('% σωστά');
  pv.addPivotValue(11, SpreadsheetApp.PivotTableSummarizeFunction.AVERAGE).setDisplayName('Μέσος χρόνος (δευτ.)');
  pv.addFilter(7, SpreadsheetApp.newFilterCriteria().whenCellNotEmpty().build());
  sh.getRange('D:D').setNumberFormat('0%'); sh.getRange('E:E').setNumberFormat('0');
}

// Προαιρετικό, χειροκίνητα (Εκτέλεση → removeDuplicates): σβήνει από την Answers γραμμές που γράφτηκαν δύο φορές.
function removeDuplicates() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Answers'), n = sh.getLastRow();
  if (n < 2) return;
  const W = Math.max(sh.getLastColumn(), COLS.length), vals = sh.getRange(2, 1, n - 1, W).getValues(), seen = {}, keep = [];
  vals.forEach(x => { const k = x[0] instanceof Date ? rowKey_(x[0], x[2], x[3], x[9], String(x[10]).trim(), x[15]) : Math.random(); if (!seen[k]) { seen[k] = 1; keep.push(x); } });
  sh.getRange(2, 1, n - 1, W).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, W).setValues(keep);
  console.log(`Answers: ${vals.length} γραμμές → ${keep.length} (σβήστηκαν ${vals.length - keep.length} διπλές).`);
  buildAnalysis_(ss);
}

// Προαιρετικό, χειροκίνητα (Εκτέλεση → removeTestRows): σβήνει από την Answers τις γραμμές των ονομάτων της λίστας IGNORE.
// Χωρίς αυτό οι γραμμές μένουν στην Answers αλλά δεν μετράνε πουθενά.
function removeTestRows() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName('Answers'), n = sh.getLastRow();
  if (n < 2) return;
  const W = Math.max(sh.getLastColumn(), COLS.length), vals = sh.getRange(2, 1, n - 1, W).getValues(), keep = vals.filter(x => !IGNORE.includes(String(x[10]).trim()));
  sh.getRange(2, 1, n - 1, W).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, W).setValues(keep);
  console.log(`Σβήστηκαν ${vals.length - keep.length} γραμμές δοκιμών (${IGNORE.join(', ')}). Έμειναν ${keep.length}.`);
  buildAnalysis_(ss);
}
