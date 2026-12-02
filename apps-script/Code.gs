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

function write_(data) {
  if (data.key !== SECRET) return ContentService.createTextOutput('forbidden: λάθος κλειδί');
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Answers');
  if (!sh) {
    sh = ss.insertSheet('Answers');
    sh.appendRow(['Χρόνος', 'Ημέρα', 'Λειτουργία', 'ID', 'Κατηγορία', 'Επίπεδο', 'Σωστό', 'Δευτ.', 'Πηγή', 'Ερώτηση', 'Μαθητής']);
    sh.setFrozenRows(1);
  }
  if (sh.getRange(1, 14).getValue() !== 'Κείμενο') sh.getRange(1, 12, 1, 3).setValues([['Μάντεψε', 'Αιτία λάθους', 'Κείμενο']]); // νέες στήλες
  const rows = (data.rows || []).map(r => [new Date(r.ts), r.ts.slice(0, 10), r.mode, r.id, r.cat, r.level, r.ok, r.secs, r.source, r.question, data.student || '', r.guess || '', r.why || '', r.text || '']);
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  ensureSummary_(ss);
  try { buildAnalysis_(ss); } catch (err) { console.error(err); } // η ανάλυση δεν πρέπει ποτέ να χαλάσει την καταγραφή
  return ContentService.createTextOutput('ok');
}

// Καρτέλα «Σύνοψη» με τύπους: ποσοστό ανά κατηγορία και δραστηριότητα ανά μέρα.
// Ξαναφτιάχνεται μία φορά όταν αλλάζει το SUMMARY_V (π.χ. για νέους τύπους διαγωνισμάτων).
const SUMMARY_V = 'v3';
function ensureSummary_(ss) {
  let s = ss.getSheetByName('Σύνοψη');
  if (s && s.getRange('Z1').getValue() === SUMMARY_V) return;
  if (s) ss.deleteSheet(s);
  s = ss.insertSheet('Σύνοψη', 1);
  s.getRange('Z1').setValue(SUMMARY_V).setFontColor('#ffffff');
  const who = IGNORE.map(n => " and K <> '" + n + "'").join('');
  const notScore = "C <> 'theory' and I <> 'ΒΑΘΜΟΣ'" + who;
  s.getRange('A1').setValue('Ανά κατηγορία (όλες οι απαντήσεις)').setFontWeight('bold');
  s.getRange('A2').setFormula("=QUERY(Answers!A:K,\"select E, count(G), avg(G), avg(H) where " + notScore + " and E <> '' group by E label count(G) 'Ερωτήσεις', avg(G) 'Ποσοστό σωστών', avg(H) 'Δευτ./ερώτηση'\",1)");
  s.getRange('F1').setValue('Ανά ημέρα').setFontWeight('bold');
  s.getRange('F2').setFormula("=QUERY(Answers!A:K,\"select B, count(G), sum(G) where " + notScore + " and E <> '' group by B order by B desc label count(G) 'Ερωτήσεις', sum(G) 'Σωστές'\",1)");
  s.getRange('J1').setValue('Διαγωνίσματα & διαγνωστικά').setFontWeight('bold');
  s.getRange('J2').setFormula("=QUERY(Answers!A:K,\"select B, C, J where I = 'ΒΑΘΜΟΣ'" + who + " order by A desc label J 'Βαθμός'\",1)");
  s.getRange('N1').setValue('Ανοίγματα θεωρίας').setFontWeight('bold');
  s.getRange('N2').setFormula("=QUERY(Answers!A:K,\"select E, count(A) where C = 'theory'" + who + " group by E order by count(A) desc label count(A) 'Φορές'\",1)");
  s.getRange('C:C').setNumberFormat('0%');
}

// ================= Καρτέλα «Ανάλυση» =================
// Ξαναγράφεται σε κάθε συγχρονισμό από τα δεδομένα της Answers: σχόλια, δυνάμεις/αδυναμίες,
// διαγνωστικά, τάση ανά κατηγορία, εβδομάδες, διαγωνίσματα. Τα όρια (π.χ. 80% = δύναμη) είναι εκτιμήσεις.
const MODE_NAMES = { daily: 'Προπόνηση', review: 'Επανάληψη λαθών', exam: 'Διαγώνισμα Μαθ.', 'exam-gl': 'Διαγώνισμα Γλώσσας', 'exam-full': 'Διαγώνισμα Γλ.+Μαθ.', diag: 'Θέματα 2026', text: 'Κείμενο Γλώσσας', diagnostiko1: 'Διαγνωστικό 1', diagnostiko2: 'Διαγνωστικό 2', diagnostiko3: 'Διαγνωστικό 3' };
const modeName_ = m => MODE_NAMES[m] || (/^past:/.test(m) ? 'Θέματα ' + m.slice(5) : /^cat:/.test(m) ? 'Εξάσκηση ενότητας' : m);
const pct_ = (a, b) => b ? a / b : '';
const verdict_ = (acc, n) => n < 5 ? '… λίγα δεδομένα' : acc >= .8 ? '💪 Δύναμη' : acc >= .65 ? '🙂 Καλά' : acc >= .5 ? '⚠️ Θέλει δουλειά' : '🔴 Αδυναμία';
const VCOL = { '💪': '#d3f9d8', '🙂': '#e7f5ff', '⚠️': '#fff3bf', '🔴': '#ffe3e3' };

function buildAnalysis_(ss) {
  const src = ss.getSheetByName('Answers'), last = src.getLastRow();
  if (last < 2) return;
  const tz = ss.getSpreadsheetTimeZone(), now = new Date();
  const day = d => Utilities.formatDate(new Date(d), tz, 'yyyy-MM-dd');
  const ago = d => (now - new Date(d)) / 864e5;
  const ans = [], scores = [], theory = {}, events = [];
  src.getRange(2, 1, last - 1, 14).getValues().forEach(r => {
    const t = r[0], mode = String(r[2]), cat = String(r[4]), srcTag = r[8];
    if (!(t instanceof Date) || IGNORE.includes(String(r[10]).trim())) return;
    if (srcTag === 'ΒΑΘΜΟΣ') scores.push({ t, mode: mode.replace(/-score$/, ''), pts: +r[6], max: +r[7], info: String(r[9]) });
    else if (mode === 'theory') { theory[cat] = (theory[cat] || 0) + 1; events.push({ t, theory: cat }); }
    else if (cat) ans.push({ t, mode, cat, lvl: +r[5] || 0, ok: +r[6] ? 1 : 0, secs: +r[7] || 0, guess: +r[11] ? 1 : 0, why: String(r[12] || ''), text: String(r[13] || '') }); if (cat && srcTag !== 'ΒΑΘΜΟΣ' && mode !== 'theory') events.push(ans[ans.length - 1]);
  });
  if (!ans.length) return;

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
    dxScores.length ? 'Διαγνωστικά: ' + dxScores.map(s => `${modeName_(s.mode)} ${s.pts}/${s.max} (${P(s.pts / s.max)})`).join(' · ') : 'Διαγνωστικά: δεν έχουν γίνει ακόμα.',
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
function refreshAnalysis() { const ss = SpreadsheetApp.getActiveSpreadsheet(); ensureSummary_(ss); buildAnalysis_(ss); }
