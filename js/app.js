// Πρότυπο — εφαρμογή προετοιμασίας. Όλη η κατάσταση στο localStorage, αποτελέσματα σε ουρά για Google Sheet.
const $ = s => document.querySelector(s);
const MCATS = GEN.cats, LCATS = GLW.cats, CATS = [...MCATS, ...LCATS]; // Μαθηματικά + Γλώσσα
const isL = c => c.startsWith('gl_');
const NAME = c => (isL(c) ? GLW.G : GEN.G)[c].name;
const genQ = (c, lv) => isL(c) ? GLW.gen(c, lv) : GEN.gen(c, lv);
Object.assign(THEORY, GLW.THEORY);
const today = () => new Date().toLocaleDateString('sv-SE');
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Κατάσταση ----------
const KEY = 'protypo.v1';
function fresh() { const cat = {}; CATS.forEach(c => cat[c] = { lv: 1, streak: 0, miss: 0, seen: 0, ok: 0, secs: 0 }); return { cat, review: [], days: {}, theorySeen: {}, theoryOpens: {}, exams: [], queue: [], realSeen: {}, textSeen: {}, name: '', dx: {}, dxRes: [], pdays: {}, tests: [] }; }
// Χρήστες (προφίλ) στην ίδια συσκευή: ο πρώτος κρατά το παλιό κλειδί, οι υπόλοιποι KEY.<id>.
const PKEY = 'protypo.profiles', skey = id => id === 'p1' ? KEY : KEY + '.' + id;
let P; try { P = JSON.parse(localStorage.getItem(PKEY)); } catch { } P = P || { cur: 'p1', list: [] };
let S; try { S = JSON.parse(localStorage.getItem(skey(P.cur))) || fresh(); } catch { S = fresh(); }
CATS.forEach(c => S.cat[c] = S.cat[c] || { lv: 1, streak: 0, miss: 0, seen: 0, ok: 0, secs: 0 }); S.textSeen = S.textSeen || {}; S.dx = S.dx || {}; S.dxRes = S.dxRes || []; S.pdays = S.pdays || {}; S.tests = S.tests || [];
const save = () => { try { localStorage.setItem(skey(P.cur), JSON.stringify(S)); const u = P.list.find(x => x.id === P.cur); if (S.name && !u) P.list.push({ id: P.cur, name: S.name }); else if (u) u.name = S.name || u.name; localStorage.setItem(PKEY, JSON.stringify(P)); } catch { } };

// ---------- Συγχρονισμός με Google Sheet ----------
let syncing = false; // μία αποστολή τη φορά: αλλιώς οι ίδιες γραμμές στέλνονταν 2–3 φορές
async function sync(manual) {
  if (syncing) { if (manual) toast('Ο συγχρονισμός είναι ήδη σε εξέλιξη…'); return; }
  if (S.test) { S.queue = []; save(); if (manual) progress(); return; } // δοκιμαστικός χρήστης: τίποτα στο Sheet
  if (!CONFIG.SHEET_URL || !S.queue.length || (!navigator.onLine && !manual)) { if (manual) progress(); return; }
  const rows = S.queue.slice(0, 200);
  syncing = true;
  try {
    // Χωρίς no-cors: το Apps Script επιστρέφει κείμενο που μπορούμε να διαβάσουμε («ok» ή μήνυμα λάθους)
    const r = await fetch(CONFIG.SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ key: CONFIG.KEY, student: S.name || '', rows, levels: levelsNow() }) });
    const txt = (await r.text()).trim();
    if (txt === 'ok') { S.queue = S.queue.slice(rows.length); S.lastSync = new Date().toISOString(); S.syncErr = ''; }
    else S.syncErr = txt.slice(0, 80) || ('HTTP ' + r.status);
  } catch (e) { S.syncErr = 'χωρίς σύνδεση'; /* θα ξαναδοκιμάσει αργότερα */ }
  syncing = false;
  save();
  if (!S.syncErr && S.queue.length) return sync(manual); // επόμενη παρτίδα
  if (manual) progress();
}
window.addEventListener('online', () => sync());
// Τρέχον επίπεδο (★) και στατιστικά κάθε κατηγορίας, για την καρτέλα «Επίπεδο» του Sheet
const catLabel = c => (isL(c) ? 'Γλώσσα · ' : '') + NAME(c);
const levelsNow = () => Object.fromEntries(CATS.map(c => [catLabel(c), { lv: S.cat[c].lv, seen: S.cat[c].seen, ok: S.cat[c].ok, open: catOpen(c) ? 1 : 0 }]));

// ---------- Βοηθητικά ----------
// Μέρες προπόνησης αυτή την εβδομάδα (Δευτέρα–Κυριακή), με στόχο 5: χωρίς τιμωρητικό σερί.
const WEEK_GOAL = 5;
function weekDays() { const d = new Date(), k = (d.getDay() + 6) % 7; let n = 0; for (let i = 0; i <= k; i++) if (S.days[addDays(today(), -i)]) n++; return n; }
const weekDots = () => Array.from({ length: WEEK_GOAL }, (_, i) => `<i class="${i < weekDays() ? 'on' : ''}"></i>`).join('');
function dayStreak() { let n = 0, d = today(); if (!S.days[d]) d = addDays(d, -1); while (S.days[d]) { n++; d = addDays(d, -1); } return n; }
function acc(c) { const x = S.cat[c]; return x.seen ? x.ok / x.seen : 0; }
function weightedCat(list = openM()) {
  const w = list.map(c => 1 + 2.5 * (1 - acc(c)) + (S.cat[c].seen < 6 ? 1.5 : 0));
  let r = Math.random() * w.reduce((a, b) => a + b); for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; } return list[0];
}
// Ένα κείμενο Γλώσσας: προτιμά όσα δεν έχει δει (ή έχει δει λιγότερες φορές)
function nextText() { const t = GLW.TEXTS.slice().sort((a, b) => (S.textSeen[a.id] || 0) - (S.textSeen[b.id] || 0) || Math.random() - .5)[0]; return GLW.text(t.id); }
// ---------- Σειρά της ύλης ΣΤ΄ (docs/vivlia.md) ----------
// Οι κατηγορίες Μαθηματικών ανοίγουν με τη σειρά του σχολικού βιβλίου ως το κεφάλαιο που βρίσκεται το παιδί.
// Γεωμετρία (διδάχτηκε στην Ε΄) και συνδυασμοί/σύνολα (εκτός ύλης) είναι πάντα ανοιχτά.
const SYL = [
  { cats: ['arithmoi'], ch: '1–4', label: 'Αριθμοί, αριθμογραμμή' },
  { cats: ['moirasia'], ch: '9', label: 'Προβλήματα, μοιρασιά' },
  { cats: ['klasmata'], ch: '19–24', label: 'Κλάσματα' },
  { cats: ['ilikies'], ch: '25–29', label: 'Εξισώσεις' },
  { cats: ['analogies', 'taxytita'], ch: '30–39', label: 'Αναλογίες, ταχύτητα' },
  { cats: ['pososta'], ch: '40–44', label: 'Ποσοστά' },
  { cats: ['mesos'], ch: '48', label: 'Μέσος όρος' },
  { cats: ['xronos', 'imerologio'], ch: '51', label: 'Χρόνος, ημερολόγιο' }
];
const ALWAYS_OPEN = ['geometria', 'gonies', 'syndyasmoi', 'synola'];
const ALL_OPEN_FROM = '2027-03-15'; // από εδώ ανοίγουν όλα, ώστε να προλάβει ό,τι δεν έφτασε το σχολείο (εκτίμηση)
const catOpen = c => isL(c) || ALWAYS_OPEN.includes(c) || today() >= ALL_OPEN_FROM || SYL.findIndex(x => x.cats.includes(c)) <= (S.syl ?? -1);
const openM = () => MCATS.filter(catOpen);
const sylOf = c => SYL.find(x => x.cats.includes(c));
function sylMenu(first) {
  view(`<div class="top">${first ? '' : '<button class="ghost" onclick="home()">←</button>'}<h2>📚 Πού είσαι στο σχολείο;</h2></div>
    <p>Στα Μαθηματικά, ποιο είναι το <b>τελευταίο</b> από αυτά που έχετε κάνει (ή κάνετε τώρα) στην τάξη; Θα ανοίξουν οι ενότητες ως εκεί. Τα υπόλοιπα ανοίγουν όταν φτάσετε.</p>
    ${SYL.map((x, i) => `<button class="item" onclick="S.syl=${i};S.sylAsked='${today()}';save();home()"><div><b>${x.label}</b><br><small class="muted">κεφ. ${x.ch}</small></div><span>${i <= (S.syl ?? -1) ? '✓' : ''}</span></button>`).join('')}
    <p class="muted small">Γεωμετρία, συνδυασμοί και λογική είναι πάντα ανοιχτά (επανάληψη Ε΄).</p>`);
}
const dueReviews = () => S.review.filter(r => r.due <= today());

// ---------- Δημιουργία συνεδριών ----------
function buildDaily(n = 15) {
  const list = dueReviews().slice(0, 5).map(r => ({ ...r.q, _review: true }));
  let lastCat = null;
  const nM = Math.max(list.length, n - 6);
  while (list.length < nM) {
    let c = weightedCat(); if (c === lastCat) c = weightedCat(); lastCat = c;
    const lv = S.cat[c].lv;
    const reals = REAL.concat(PAST).filter(q => q.cat === c && !S.realSeen[q.id] && q.level <= lv + 1 && lv >= 2), real = reals[Math.floor(Math.random() * reals.length)];
    list.push(real && Math.random() < 0.5 ? real : GEN.gen(c, lv));
  }
  // Γλώσσα: μέρα παρά μέρα ένα κείμενο κατανόησης (5–6 ερωτήσεις) ή 6 ερωτήσεις γραμματικής/λεξιλογίου
  const textDay = new Date().getDate() % 2 === 0;
  if (textDay) list.push(...nextText());
  else for (let i = 0; i < 6; i++) { let c = weightedCat(LCATS.filter(x => x !== 'gl_katanoisi')); if (c === lastCat) c = weightedCat(LCATS.filter(x => x !== 'gl_katanoisi')); lastCat = c; const lr = PAST_L.filter(q => q.cat === c && !S.realSeen[q.id] && S.cat[c].lv >= 2 && q.level <= S.cat[c].lv + 1); list.push(lr.length && Math.random() < .35 ? lr[Math.floor(Math.random() * lr.length)] : GLW.gen(c, S.cat[c].lv)); }
  return list;
}
// n ερωτήσεις (μισές Ομάδα Α, μισές Ομάδα Β). gentle: στα πρώτα στάδια η δυσκολία ακολουθεί το επίπεδο του παιδιού.
function buildExam(n = 20, gentle = false) {
  const pickCats = k => { const O = openM(), a = O.slice().sort(() => Math.random() - .5); while (a.length < k) a.push(...O); return a.slice(0, k); };
  const h = Math.round(n / 2);
  const A = pickCats(h).map(c => GEN.gen(c, gentle ? Math.min(2, S.cat[c].lv) : Math.random() < .3 ? 1 : 2));
  const B = pickCats(n - h).map(c => GEN.gen(c, gentle ? Math.min(3, S.cat[c].lv + 1) : 3));
  return [...A, ...B];
}
// Διαγώνισμα Γλώσσας: 2 κείμενα + γραμματική ως τις 20 ερωτήσεις (η αναλογία είναι εκτίμηση μέχρι να δούμε θέματα 2021–25)
function buildExamL(n = 20, gentle = false) {
  const ts = GLW.TEXTS.slice().sort(() => Math.random() - .5).slice(0, n >= 14 ? 2 : 1), qs = ts.flatMap(t => GLW.text(t.id));
  const g = LCATS.filter(c => c !== 'gl_katanoisi').sort(() => Math.random() - .5); let i = 0;
  while (qs.length < n) { const c = g[i++ % g.length]; qs.push(GLW.gen(c, gentle ? S.cat[c].lv : i % 2 ? 3 : 2)); }
  return qs.slice(0, n);
}

// ---------- Κλιμάκωση διαγωνισμάτων ----------
// Στάδιο = το μικρότερο από (στάδιο της ημερομηνίας, τελευταίο στάδιο που ολοκλήρωσε + 1): ένα σκαλί τη φορά.
function examStage() {
  const byDate = CONFIG.STAGES.reduce((k, s, i) => s.from <= today() ? i : k, 0);
  const done = S.exams.filter(e => e.mode.startsWith('exam')).reduce((m, e) => Math.max(m, e.stage || 0), -1);
  return Math.min(byDate, done + 1);
}
const stageMin = () => CONFIG.STAGES[examStage()].min;
const nQ = min => Math.round(min * 40 / CONFIG.EXAM_MINUTES / 2) * 2; // ίδιος ρυθμός με τις εξετάσεις: 60′ → 16
const fmtD = d => new Date(d).toLocaleDateString('el-GR', { day: 'numeric', month: 'long' });

// ---------- Βήμα 1: τρία διαγνωστικά (ένα τη μέρα, 60′) ----------
// Κάθε τεστ: 12 Μαθηματικά (σε 3 τεστ κάθε κατηγορία εμφανίζεται 2–3 φορές) + 5 Γλώσσας + 1 κείμενο.
// Δυσκολία: 1ο εύκολο, 2ο μέτριο, 3ο μισό μέτριο / μισό επιπέδου εξετάσεων.
const DX = [1, 2, 3], isDx = m => /^diagnostiko/.test(m);
const dxAll = () => DX.every(k => S.dx[k]);
const dxNext = () => DX.find(k => !S.dx[k]);
const dxToday = () => Object.values(S.dx).includes(today());
function buildDx(k) {
  const lvl = i => k === 1 ? 1 : k === 2 ? 2 : (i % 2 ? 3 : 2);
  const O = openM(), math = Array.from({ length: 36 }, (_, i) => O[i % O.length]).slice((k - 1) * 12, k * 12).map((c, i) => GEN.gen(c, lvl(i))).sort((a, b) => a.level - b.level);
  const gram = LCATS.filter(c => c !== 'gl_katanoisi').map((c, i) => GLW.gen(c, lvl(i + 1)));
  const text = GLW.text(GLW.TEXTS[(k - 1) % GLW.TEXTS.length].id);
  return [...math.slice(0, 6), ...gram, ...text, ...math.slice(6)];
}
// Αρχικό επίπεδο ανά κατηγορία από τα διαγνωστικά: το υψηλότερο επίπεδο που απάντησε σωστά,
// ένα σκαλί κάτω αν έκανε λάθος σε πιο εύκολη ερώτηση της ίδιας κατηγορίας. (εκτίμηση)
function placement() {
  const by = {}; S.dxRes.forEach(r => (by[r.c] = by[r.c] || []).push(r));
  for (const c in by) {
    if (!S.cat[c]) continue;
    const rs = by[c], okL = rs.filter(r => r.ok).map(r => r.l);
    let lv = okL.length ? Math.max(...okL) : 1;
    if (rs.some(r => !r.ok && r.l < lv)) lv--;
    Object.assign(S.cat[c], { lv: Math.max(1, Math.min(3, lv)), streak: 0, miss: 0 });
  }
}
// Χάρτης δυνάμεων/αδυναμιών από τα διαγνωστικά
function dxMap() {
  const by = {}; S.dxRes.forEach(r => { const x = by[r.c] = by[r.c] || { n: 0, ok: 0 }; x.n++; x.ok += r.ok ? 1 : 0; });
  const row = c => { const x = by[c]; if (!x) return ''; const a = Math.round(x.ok / x.n * 100);
    return `<div class="item"><div><b>${NAME(c)}</b><div class="pbar"><i style="width:${a}%;background:${a >= 75 ? 'var(--ok)' : a >= 50 ? 'var(--mid)' : 'var(--no)'}"></i></div><small class="muted">${x.ok}/${x.n} σωστές</small></div><span>${a >= 75 ? '💪' : a >= 50 ? '🙂' : '🌱'}</span></div>`; };
  return `<h4>Μαθηματικά</h4>${MCATS.map(row).join('')}<h4>Γλώσσα</h4>${LCATS.map(row).join('')}<p class="muted small">💪 δυνατό σημείο · 🙂 σχεδόν εκεί · 🌱 εδώ θα δουλέψουμε περισσότερο</p>`;
}

// ---------- Βήματα: τι είναι ανοιχτό ----------
const PRACTICE_DAYS_FOR_EXAM = 5; // μέρες προπόνησης πριν το πρώτο διαγώνισμα (εκτίμηση)
function lockReason(what) {
  if (!dxAll()) return 'Πρώτα τα 3 διαγνωστικά τεστ 🙂';
  const pd = Object.keys(S.pdays).length;
  if (what === 'exam' && pd < PRACTICE_DAYS_FOR_EXAM) return `Ανοίγει μετά από ${PRACTICE_DAYS_FOR_EXAM} μέρες προπόνησης (έχεις ${pd})`;
  if (what === 'real') {
    if (!S.exams.some(e => e.mode.startsWith('exam'))) return 'Ανοίγει μετά το πρώτο διαγώνισμα';
    const n = openM().filter(c => S.cat[c].lv >= 2).length, need = Math.min(8, Math.ceil(openM().length * .6));
    if (n < need) return `Ανοίγει όταν ${need} κατηγορίες Μαθηματικών φτάσουν ★★ (τώρα ${n})`;
  }
  return '';
}
const locked = what => !!lockReason(what);
// Σύντομη εκδοχή για τα πλακίδια της αρχικής
function lockShort(what) {
  if (!dxAll()) return 'μετά τα διαγνωστικά';
  const r = lockReason(what), pd = Object.keys(S.pdays).length;
  if (!r) return '';
  if (what === 'exam') { const k = PRACTICE_DAYS_FOR_EXAM - pd; return `σε ${k} ${k === 1 ? 'μέρα' : 'μέρες'} προπόνησης`; }
  if (/πρώτο διαγώνισμα/.test(r)) return 'μετά το 1ο διαγώνισμα';
  const m = r.match(/όταν (\d+).*τώρα (\d+)/); return m ? `${m[1]} ενότητες ★★ (έχεις ${m[2]})` : '';
}
function gate(what, fn) { const r = lockReason(what); return r ? `toast('🔒 ${r.replace(/'/g, '')}')` : fn; }

// ---------- Ροή ----------
let R = null; // τρέχουσα συνεδρία
function start(mode) {
  let qs;
  const need = isDx(mode) ? '' : mode.startsWith('exam') ? 'exam' : (mode === 'diag' || mode.startsWith('past')) ? 'real' : 'practice';
  if (need && locked(need)) return toast('🔒 ' + lockReason(need));
  if (mode.startsWith('cat:') && !catOpen(mode.slice(4))) return toast('🔒 Δεν το έχετε κάνει ακόμα στο σχολείο');
  const st = examStage(), min = CONFIG.STAGES[st].min, gentle = min < 120, n = nQ(min);
  if (isDx(mode)) qs = buildDx(+mode.slice(-1));
  else if (mode === 'daily') qs = buildDaily();
  else if (mode === 'review') { qs = dueReviews().slice(0, 10).map(r => ({ ...r.q, _review: true })); if (!qs.length) return toast('Δεν υπάρχουν λάθη για επανάληψη σήμερα 🎉'); }
  else if (mode === 'exam') qs = buildExam(n, gentle);
  else if (mode === 'exam-gl') qs = buildExamL(n, gentle);
  else if (mode === 'exam-full') qs = [...buildExamL(n / 2, gentle), ...buildExam(n / 2, gentle)];
  else if (mode === 'text') qs = nextText();
  else if (mode === 'diag') qs = REAL.slice();
  else if (mode.startsWith('past:')) qs = PAST.filter(q => q.source === 'Εξετάσεις ' + mode.slice(5));
  else if (mode.startsWith('pastL:')) qs = PAST_L.filter(q => q.source === 'Εξετάσεις ' + mode.slice(6));
  else if (mode === 'cat:gl_katanoisi') qs = nextText();
  else if (mode.startsWith('cat:')) { const c = mode.slice(4); qs = Array.from({ length: 8 }, () => genQ(c, S.cat[c].lv)); }
  const isExam = mode.startsWith('exam'), isPast = mode.startsWith('past'), mins = isExam ? min : isPast ? pastMinutes() : isDx(mode) ? CONFIG.DIAG_MINUTES : 0;
  R = { sid: Date.now().toString(36), mode, qs, i: 0, results: [], t0: Date.now(), qStart: Date.now(), answered: false, deferFeedback: isExam || isPast || isDx(mode) || mode === 'diag', stage: isExam ? st : null, mins, endAt: mins ? Date.now() + mins * 60000 : 0 };
  showQ();
}
function showQ() {
  const q = R.qs[R.i];
  if (!R.deferFeedback && !S.theorySeen[q.cat]) return showTheory(q.cat, true);
  R.qStart = Date.now(); R.answered = false; R.pick = null; R.guess = false; R.qTh = 0; R.ansAt = 0;
  const L = 'ΑΒΓΔΕ';
  view(`
    <div class="top"><button class="ghost" onclick="quit()">✕</button>
      <div class="bar"><i style="width:${R.i / R.qs.length * 100}%"></i></div>
      <span class="muted">${R.i + 1}/${R.qs.length}</span>${R.endAt ? '<span id="timer" class="timer"></span>' : ''}${R.deferFeedback ? '' : `<button class="ghost" title="Θεωρία" onclick="popTheory('${q.cat}')">📖</button>`}</div>
    <div class="tag">${esc(NAME(q.cat))} · ${'★'.repeat(q.level)}${q._review ? ' · 🔁 επανάληψη' : ''}${/^Εξετάσεις/.test(q.source || '') ? ' · 📜 θέμα ' + q.source.slice(10) : ''}</div>
    ${q.passage ? passageHTML(q.passage) : ''}<div class="q">${esc(q.q)}</div>${q.svg ? `<div class="fig">${q.svg}</div>` : ''}
    <div class="opts">${q.options.map((o, k) => `<button class="opt" id="o${k}" onclick="answer(${k})"><b>${L[k]}</b> ${esc(o)}</button>`).join('')}</div>
    <button class="ghost guess" id="gs" onclick="R.guess=!R.guess;this.classList.toggle('on',R.guess)">🤔 Δεν είμαι σίγουρος, μαντεύω</button>
    <div id="fb"></div>`);
  tick();
}
function passageHTML(p) { return `<details class="passage${/Πολυτροπικό/.test(p.kind) ? ' poster' : ''}" open><summary><b>${esc(p.title)}</b> <small class="muted">· ${esc(p.kind)}</small></summary>${p.body.map(x => `<p>${esc(x)}</p>`).join('')}</details>`; }
function tick() {
  if (!R || !R.endAt) return; const el = $('#timer'); if (!el) return;
  const left = Math.max(0, R.endAt - Date.now()); el.textContent = `⏱ ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  if (left <= 0) { toast('Τέλος χρόνου!'); return finish(); }
  clearTimeout(R._t); R._t = setTimeout(tick, 1000);
}
// Αιτίες λάθους: δείχνουν στον γονιό αν το θέμα είναι γνώση ή προσοχή
const WHY = ['😅 Βιάστηκα', '❓ Δεν κατάλαβα την ερώτηση', '📖 Δεν ήξερα πώς λύνεται', '✏️ Λάθος στην πράξη / μπερδεύτηκα'];
function setWhy(i, el) { if (R.lastRow) { R.lastRow.why = WHY[i].replace(/^\S+ /, ''); const x = R.results[R.results.length - 1]; if (x) x.why = R.lastRow.why; save(); } document.querySelectorAll('.why .chip').forEach(b => b.classList.toggle('on', b === el)); }
function answer(k) {
  if (R.answered) return; R.answered = true;
  const q = R.qs[R.i], ok = k === q.answer, secs = Math.round((Date.now() - R.qStart) / 1000);
  R.ansAt = Date.now(); record(q, ok, secs, k);
  if (R.deferFeedback) { $('#o' + k).classList.add('picked'); return setTimeout(next, 250); }
  $('#o' + q.answer).classList.add('right'); if (!ok) $('#o' + k).classList.add('wrong');
  $('#fb').innerHTML = `<div class="sol ${ok ? 'ok' : 'no'}"><b>${ok ? pick(['Σωστά! 💪', 'Τέλεια! ✨', 'Μπράβο! 🎯', 'Ακριβώς! 👏']) : 'Όχι ακόμα — δες πώς λύνεται:'}</b><p>${esc(q.solution)}</p></div>
    ${ok ? '' : `<div class="why"><small class="muted">Τι έγινε; (προαιρετικό)</small><div>${WHY.map((w, i) => `<button class="chip" onclick="setWhy(${i},this)">${w}</button>`).join('')}</div></div>`}
    <div class="row">${ok ? '' : `<button class="ghost" onclick="popTheory('${q.cat}')">📖 Θεωρία</button>`}<button class="primary" onclick="next()">Επόμενη →</button></div>`;
  $('#fb').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function record(q, ok, secs, chosen) {
  const c = S.cat[q.cat]; c.seen++; c.secs += secs; if (ok) c.ok++;
  if (isDx(R.mode)) S.dxRes.push({ k: +R.mode.slice(-1), c: q.cat, l: q.level, ok });
  if (R.mode === 'daily') S.pdays[today()] = 1;
  if (!R.mode.startsWith('exam') && !R.mode.startsWith('past') && R.mode !== 'diag' && !isDx(R.mode)) {
    if (ok) { c.streak++; c.miss = 0; if (c.streak >= 3 && c.lv < 3) { c.lv++; c.streak = 0; R.levelUps = (R.levelUps || []).concat(q.cat); } }
    else { c.miss++; c.streak = 0; if (c.miss >= 2 && c.lv > 1) { c.lv--; c.miss = 0; } }
  }
  // επανάληψη λαθών: 1 → 3 → 7 μέρες
  const ri = S.review.findIndex(r => r.q.id === q.id);
  if (!ok) { const clean = { ...q }; delete clean._review; if (ri >= 0) S.review[ri] = { q: clean, box: 0, due: addDays(today(), 1) }; else S.review.push({ q: clean, box: 0, due: addDays(today(), 1) }); }
  else if (ri >= 0) { const r = S.review[ri]; r.box++; if (r.box > 2) S.review.splice(ri, 1); else r.due = addDays(today(), [1, 3, 7][r.box]); }
  if (/^Εξετάσεις/.test(q.source || '')) S.realSeen[q.id] = true;
  if (q.passage && q.qid && q.qid.endsWith('-1')) S.textSeen[q.passage.id] = (S.textSeen[q.passage.id] || 0) + 1;
  S.days[today()] = (S.days[today()] || 0) + 1;
  R.results.push({ q, ok, secs, chosen, guess: R.guess, th: R.qTh, pos: R.i + 1 });
  S.queue.push(qRow(q, { ok: ok ? 1 : 0, secs, chosen, guess: R.guess ? 1 : '', th: R.qTh || '' }));
  R.lastRow = S.queue[S.queue.length - 1];
  save();
}
// Μία γραμμή για το Sheet με όλη την εικόνα της ερώτησης
const LET = 'ΑΒΓΔΕ', optTxt = (q, k) => k == null || k < 0 ? '' : LET[k] + ') ' + q.options[k];
function qRow(q, x) {
  return { ts: new Date().toISOString(), sid: R.sid, mode: R.mode, pos: R.i + 1, of: R.qs.length, id: q.id || q.qid || '', cat: catLabel(q.cat), level: q.level, source: q.source || '', question: String(q.q).slice(0, 600), text: q.passage ? q.passage.title : '',
    correct: optTxt(q, q.answer), options: q.options.map((o, k) => LET[k] + ') ' + o).join(' | '), solution: String(q.solution || '').slice(0, 500), elapsed: Math.round((Date.now() - R.t0) / 6000) / 10,
    ok: x.ok, secs: x.secs, chosen: x.skip ? '' : optTxt(q, x.chosen), guess: x.guess || '', why: '', th: x.th || '', thAfter: '', solSecs: '', skip: x.skip ? 1 : '' };
}
function next() { if (R.ansAt && !R.deferFeedback && R.lastRow) { R.lastRow.solSecs = Math.round((Date.now() - R.ansAt) / 1000); save(); } R.ansAt = 0; R.i++; if (R.i >= R.qs.length) return finish(); showQ(); }
function quit() { if (R && R.results.length && !confirm('Να σταματήσουμε; Ό,τι απάντησες έχει αποθηκευτεί.')) return; if (R && R.results.length) return finish(); R = null; home(); }
function finish() {
  clearTimeout(R._t);
  const n = R.results.length, ok = R.results.filter(r => r.ok).length, mins = Math.round((Date.now() - R.t0) / 60000);
  let score = '';
  const scored = R.mode.startsWith('exam') || R.mode.startsWith('past') || R.mode === 'diag' || isDx(R.mode);
  let dxInfo = '';
  // Ερωτήσεις που έμειναν αναπάντητες (τέλος χρόνου ή διακοπή) σε τεστ/διαγωνίσματα
  const skipped = scored ? R.qs.slice(n).map((q, j) => { R.i = n + j; S.queue.push(qRow(q, { ok: '', secs: 0, skip: 1 })); return q; }) : [];
  // Λεπτομέρειες συνεδρίας για τη σελίδα του γονιού (κρατάμε τις τελευταίες 40)
  S.tests.push({ sid: R.sid, mode: R.mode, date: today(), at: new Date(R.t0).toTimeString().slice(0, 5), mins, n, ok, total: R.qs.length,
    items: R.results.map(r => ({ c: r.q.cat, l: r.q.level, q: String(r.q.q).slice(0, 300), t: r.q.passage ? r.q.passage.title : '', o: r.q.options, a: r.q.answer, ch: r.chosen, ok: r.ok ? 1 : 0, s: r.secs, g: r.guess ? 1 : 0, th: r.th || 0, w: r.why || '' })),
    skip: skipped.map(q => ({ c: q.cat, l: q.level, q: String(q.q).slice(0, 300) })) });
  if (S.tests.length > 40) S.tests = S.tests.slice(-40);
  save();
  if (scored) {
    const pts = R.results.reduce((s, r) => s + (r.ok ? (r.q.level === 3 ? 3 : 2) : 0), 0), max = R.qs.reduce((s, q) => s + (q.level === 3 ? 3 : 2), 0);
    S.exams.push({ sid: R.sid, date: today(), mode: R.mode, pts, max, stage: R.stage, mins: R.mins, answered: n, total: R.qs.length });
    S.queue.push({ ts: new Date().toISOString(), sid: R.sid, mode: R.mode + '-score', id: '', cat: '', level: '', ok: pts, secs: max, source: 'ΒΑΘΜΟΣ', question: `${pts}/${max} · ${n}/${R.qs.length} απαντήθηκαν · ${mins}′ από ${R.mins || '—'}′` });
    score = `<div class="big">${pts}<small>/${max}</small></div><p class="muted">μονάδες (2 ανά ερώτηση Ομάδας Α, 3 ανά Ομάδας Β)${n < R.qs.length ? ` · δεν πρόλαβες ${R.qs.length - n}` : ''}</p>`;
    if (isDx(R.mode)) {
      const k = +R.mode.slice(-1); S.dx[k] = today();
      if (dxAll()) { placement(); dxInfo = `<div class="card"><h3>🗺️ Ο χάρτης σου</h3><p>Τα 3 διαγνωστικά τελείωσαν! Από εδώ και πέρα η προπόνηση ξεκινά από το σωστό επίπεδο σε κάθε ενότητα.</p>${dxMap()}</div>`; }
      else dxInfo = `<div class="card"><p>👍 Διαγνωστικό ${k} από 3. Δεν είναι βαθμός· μας δείχνει από πού ξεκινάμε. Το επόμενο ανοίγει αύριο.</p></div>`;
    }
    save();
  }
  const ups = [...new Set(R.levelUps || [])].map(c => `<li>⬆️ ${NAME(c)}: επίπεδο ${'★'.repeat(S.cat[c].lv)}</li>`).join('');
  const review = scored ? (isDx(R.mode) ? '<details class="card"><summary><b>Δες τις λύσεις (προαιρετικό)</b></summary>' : '<h3>Τα λάθη σου</h3>') + (R.results.filter(r => !r.ok).map(r => `<div class="card"><p>${esc(r.q.q)}</p>${r.q.svg ? `<div class="fig">${r.q.svg}</div>` : ''}<p>Έδωσες: <s>${r.chosen != null ? esc(r.q.options[r.chosen]) : '—'}</s> · Σωστό: <b>${esc(r.q.options[r.q.answer])}</b></p><p class="muted">${esc(r.q.solution)}</p></div>`).join('') || '<p>Κανένα! 🏆</p>')  + (isDx(R.mode) ? '</details>' : '') : '';
  view(`<div class="center"><div class="emoji">${ok / n >= .8 ? '🏆' : ok / n >= .5 ? '💪' : '🌱'}</div><h2>${ok}/${n} σωστές</h2>${score}<p class="muted">${mins} λεπτά · αυτή την εβδομάδα ${weekDays()}/${WEEK_GOAL} μέρες</p>${ups ? `<ul class="ups">${ups}</ul>` : ''}</div>${dxInfo}${review}<button class="primary wide" onclick="home()">Τέλος</button>`);
  R = null; sync();
}

// ---------- Θεωρία ----------
function kidHTML(c) { // νέα κάρτα (js/theory.js): ιδέα → βήμα-βήμα → κανόνας → πιο δύσκολο → παγίδα
  const t = THEORY[c], k = KIDS[c], fig = s => s ? `<div class="fig">${s}</div>` : '';
  const steps = e => `<ol class="steps">${e.steps.map(x => `<li>${x}</li>`).join('')}</ol><p class="ans">✅ ${e.a}</p>`;
  return `<h2>📖 ${t.t}</h2><div class="card"><h4>💡 Η ιδέα</h4><p>${k.idea}</p>${fig(k.svg)}</div>`
    + `<div class="card"><h4>👣 Λύνουμε μαζί</h4><p class="q">${k.ex1.q}</p>${fig(k.ex1.svg)}${steps(k.ex1)}</div>`
    + `<div class="card"><h4>📏 Ο κανόνας</h4><ul>${k.rule.map(x => `<li>${x}</li>`).join('')}</ul></div>`
    + `<div class="card"><h4>🚀 Λίγο πιο δύσκολο</h4><p class="q">${k.ex2.q}</p><details class="try"><summary>Σκέψου το πρώτα μόνος σου… μετά πάτα εδώ</summary>${fig(k.ex2.svg)}${steps(k.ex2)}</details></div>`
    + `<div class="card warn"><h4>⚠️ Πρόσεξε</h4><p>${k.trap}</p></div>`;
}
function theoryHTML(c) { if (typeof KIDS !== 'undefined' && KIDS[c]) return kidHTML(c); const t = THEORY[c]; return `<h2>📖 ${t.t}</h2><div class="card"><h4>Τι είναι</h4><p>${t.what}</p></div><div class="card"><h4>Πώς το λύνω</h4><ol>${t.how.map(h => `<li>${h}</li>`).join('')}</ol></div><div class="card"><h4>Παράδειγμα</h4><p>${t.ex}</p></div><div class="card warn"><h4>⚠️ Παγίδα</h4><p>${t.trap}</p></div>`; }
function showTheory(c, inFlow) { S.theorySeen[c] = true; save(); view(`<div class="tag">Νέα ενότητα!</div>${theoryHTML(c)}<button class="primary wide" onclick="showQ()">Κατάλαβα, πάμε! →</button>`); }
function openTheory(c) {
  S.theoryOpens[c] = (S.theoryOpens[c] || 0) + 1; S.theorySeen[c] = true;
  S.queue.push({ ts: new Date().toISOString(), mode: 'theory', id: '', cat: NAME(c), level: '', ok: '', secs: '', source: 'ΘΕΩΡΙΑ', question: '' }); save();
  const top = `<div class="top"><button class="ghost" onclick="${R ? 'next()' : 'theoryList()'}">← ${R ? 'Πίσω' : 'Θεωρία'}</button></div>`;
  const back = R ? `<button class="primary wide" onclick="next()">Συνέχεια →</button>` : `<button class="primary wide" onclick="start('cat:${c}')">Εξάσκηση σε αυτό 🎯</button>`;
  view(top + theoryHTML(c) + back);
}
function popTheory(c) { // θεωρία σε αναδυόμενο παράθυρο, χωρίς να φύγει από την ερώτηση
  if (R) { if (!R.answered) R.qTh = (R.qTh || 0) + 1; else if (R.lastRow) R.lastRow.thAfter = (+R.lastRow.thAfter || 0) + 1; }
  S.theoryOpens[c] = (S.theoryOpens[c] || 0) + 1; S.theorySeen[c] = true;
  S.queue.push({ ts: new Date().toISOString(), mode: 'theory', id: '', cat: NAME(c), level: '', ok: '', secs: '', source: 'ΘΕΩΡΙΑ (κατά την άσκηση)', question: '' }); save();
  closeTheory(); const m = document.createElement('div'); m.id = 'pop'; m.className = 'pop';
  m.innerHTML = `<div class="popin"><button class="ghost popx" onclick="closeTheory()">✕</button>${theoryHTML(c)}<button class="primary wide" onclick="closeTheory()">Πίσω στην ερώτηση ←</button></div>`;
  m.onclick = e => { if (e.target === m) closeTheory(); }; document.body.appendChild(m); document.body.style.overflow = 'hidden';
}
function closeTheory() { const m = $('#pop'); if (m) m.remove(); document.body.style.overflow = ''; }
function theoryList() { const row = c => `<button class="item" onclick="openTheory('${c}')">${NAME(c)}<span>${'★'.repeat(S.cat[c].lv)}</span></button>`; view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>Θεωρία</h2></div><h3>Μαθηματικά</h3>${MCATS.map(row).join('')}<h3>Γλώσσα</h3>${LCATS.map(row).join('')}`); }

// ---------- Πρόοδος ----------
function progress() {
  const rowsOf = list => list.map(c => { const x = S.cat[c], a = Math.round(acc(c) * 100); if (!catOpen(c)) return `<button class="item" onclick="sylMenu()"><div><b>${NAME(c)}</b><br><small class="muted">🔒 ανοίγει όταν φτάσετε στο κεφ. ${sylOf(c).ch} (ή από ${fmtD(ALL_OPEN_FROM)})</small></div><span>🔒</span></button>`; return `<button class="item" onclick="${gate('practice', `start('cat:${c}')`)}"><div><b>${NAME(c)}</b><div class="pbar"><i style="width:${a}%;background:${a >= 75 ? 'var(--ok)' : a >= 50 ? 'var(--mid)' : 'var(--no)'}"></i></div><small class="muted">${x.seen ? a + '% σωστά · ' + x.seen + ' ερωτήσεις · ' + Math.round(x.secs / x.seen) + '″/ερώτηση' : 'δεν έχει ξεκινήσει'}</small></div><span>${'★'.repeat(x.lv)}</span></button>`; }).join('');
  const rows = `<h4>Μαθηματικά</h4>${rowsOf(MCATS)}<h4>Γλώσσα</h4>${rowsOf(LCATS)}`;
  const EXN = { diag: 'Θέματα 2026', exam: 'Διαγώνισμα Μαθ.', 'exam-gl': 'Διαγώνισμα Γλώσσας', 'exam-full': 'Διαγώνισμα Γλώσσα + Μαθ.', diagnostiko1: 'Διαγνωστικό 1', diagnostiko2: 'Διαγνωστικό 2', diagnostiko3: 'Διαγνωστικό 3' };
  const ex = S.exams.slice(-8).map(e => `<li>${e.date} · ${EXN[e.mode] || (e.mode.startsWith('past') ? 'Θέματα ' + (e.mode.startsWith('pastL:') ? 'Γλώσσας ' : 'Μαθ. ') + e.mode.split(':')[1] : 'Διαγώνισμα')}${e.mins ? ` (${e.mins}′)` : ''}: <b>${e.pts}/${e.max}</b></li>`).join('');
  const total = CATS.reduce((s, c) => s + S.cat[c].seen, 0);
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>Πρόοδος</h2></div>
    <div class="stats"><div><b>${total}</b><small>ερωτήσεις</small></div><div><b>${weekDays()}/${WEEK_GOAL}</b><small>μέρες αυτή την εβδομάδα</small></div><div><b>${Object.keys(S.days).length}</b><small>μέρες συνολικά</small></div></div>
    ${ex ? `<h3>Διαγωνίσματα</h3><ul>${ex}</ul>` : ''}${S.dxRes.length ? `<details class="card"><summary><b>🗺️ Χάρτης από τα διαγνωστικά</b></summary>${dxMap()}</details>` : ''}<h3>Κατηγορίες <small class="muted">(πάτα για εξάσκηση)</small></h3>${rows}
    <p class="muted small">Μη συγχρονισμένα: ${S.queue.length}${CONFIG.SHEET_URL ? '' : ' (δεν έχει οριστεί Sheet)'} · Τελευταίος συγχρονισμός: ${S.lastSync ? new Date(S.lastSync).toLocaleString('el-GR') : 'ποτέ'}${S.syncErr ? ` · <b style="color:var(--no)">Σφάλμα: ${S.syncErr.replace(/</g, '&lt;')}</b>` : ''}</p>
    ${CONFIG.SHEET_URL && S.queue.length ? '<button class="ghost wide" onclick="sync(true)">🔄 Συγχρονισμός τώρα</button>' : ''}
    <button class="item" onclick="parentView()"><div><b>👨‍👦 Για τον γονιό</b><br><small class="muted">Επίπεδο ανά ενότητα, κάθε ερώτηση κάθε τεστ, λάθη</small></div><span>→</span></button>
    <button class="ghost wide" onclick="profile()">⚙️ Ρυθμίσεις και χρήστες</button>`);
}
// ---------- Σελίδα γονιού ----------
// Εκτίμηση επιπέδου ανά κατηγορία από τα διαγνωστικά (ίδιος κανόνας με το Sheet): το υψηλότερο ★ που βρήκε,
// ένα σκαλί κάτω αν έχασε πιο εύκολη. Τα σχόλια είναι οδηγός, όχι βαθμός.
const fmtS = s => s >= 60 ? Math.floor(s / 60) + '′' + String(s % 60).padStart(2, '0') + '″' : s + '″';
function dxLevel(rs) {
  if (!rs.length) return null;
  const L = [1, 2, 3].map(l => { const x = rs.filter(r => r.l === l); return [x.filter(r => r.ok).length, x.length]; });
  const okL = rs.filter(r => r.ok).map(r => r.l), n = rs.length, k = okL.length;
  let lv = k ? Math.max(...okL) : 1; const slip = rs.some(r => !r.ok && r.l < lv); if (slip) lv--; lv = Math.max(1, Math.min(3, lv));
  const top = Math.max(...rs.map(r => r.l));
  const note = !k ? 'Λάθος σε όλες: ξεκινάμε από την κάρτα θεωρίας και εύκολες ασκήσεις.'
    : slip ? 'Βρήκε δυσκολότερη αλλά έχασε πιο εύκολη: μάλλον απροσεξία ή τύχη, θέλει επιβεβαίωση.'
    : k === n && top < 3 ? `Όλες σωστές ως ${'★'.repeat(top)}: να δοκιμαστεί σε δυσκολότερες.`
    : k === n ? 'Όλες σωστές, και στο επίπεδο εξετάσεων. 💪'
    : `Σωστό ως ${'★'.repeat(lv)}, δυσκολεύεται στο ${'★'.repeat(Math.min(3, lv + 1))}: εκεί δουλεύουμε.`;
  return { lv, L, n, k, note: note + (n < 2 ? ' (μόνο 1 ερώτηση, λίγα δεδομένα)' : '') };
}
// Ξαναστέλνει στο Sheet τα διαγνωστικά που κρατά η συσκευή (ενότητα, επίπεδο, σωστό/λάθος, λεπτομέρειες αν υπάρχουν)
function resendDx() {
  DX.filter(k => S.dx[k]).forEach(k => {
    const t = S.tests.find(x => x.mode === 'diagnostiko' + k), ts = new Date(S.dx[k] + 'T12:00:00').toISOString(), sid = 'dx' + k + '-resent';
    const base = { ts, sid, mode: 'diagnostiko' + k, source: 'ΑΝΑΚΤΗΣΗ', resent: 1, guess: '', why: '', text: '', th: '', thAfter: '', solSecs: '', skip: '', elapsed: '', solution: '' };
    const rows = t ? t.items.map((it, i) => ({ ...base, pos: i + 1, of: t.total, id: '', cat: catLabel(it.c), level: it.l, ok: it.ok, secs: it.s, question: it.q, chosen: optTxt({ options: it.o }, it.ch), correct: optTxt({ options: it.o }, it.a), options: '', guess: it.g || '', th: it.th || '', why: it.w || '' }))
      : S.dxRes.filter(r => r.k === k).map((r, i) => ({ ...base, pos: i + 1, id: '', cat: catLabel(r.c), level: r.l, ok: r.ok ? 1 : 0, secs: '', question: '(από τη συσκευή: δεν κρατήθηκε το κείμενο)', chosen: '', correct: '', options: '' }));
    S.queue.push(...rows);
    const e = S.exams.find(x => x.mode === 'diagnostiko' + k);
    if (e) S.queue.push({ ts, sid, mode: 'diagnostiko' + k + '-score', id: '', cat: '', level: '', ok: e.pts, secs: e.max, source: 'ΒΑΘΜΟΣ', question: `${e.pts}/${e.max} · ${e.answered}/${e.total} απαντήθηκαν (ανάκτηση)`, resent: 1 });
  });
  save(); toast('Στέλνω…'); sync(true).then(() => toast(S.syncErr ? 'Σφάλμα: ' + S.syncErr : 'Στάλθηκαν ✓'));
}
function parentView() {
  const by = {}; S.dxRes.forEach(r => (by[r.c] = by[r.c] || []).push(r));
  const lvRow = c => { const x = S.cat[c], d = dxLevel(by[c] || []), a = x.seen ? Math.round(x.ok / x.seen * 100) : null;
    return `<tr><td><b>${NAME(c)}</b>${d ? `<br><small class="muted">${d.note}</small>` : ''}</td><td>${d ? d.L.map((v, i) => v[1] ? `<span class="lvc ${v[0] === v[1] ? 'g' : v[0] ? 'm' : 'r'}">${'★'.repeat(i + 1)} ${v[0]}/${v[1]}</span>` : '').join(' ') : '<small class="muted">—</small>'}</td><td>${d ? '★'.repeat(d.lv) : '—'}</td><td>${'★'.repeat(x.lv)}${a != null ? `<br><small class="muted">${a}% σε ${x.seen}</small>` : ''}</td></tr>`; };
  const lvTable = cats => `<div class="tblw"><table class="tbl"><tr><th>Ενότητα</th><th>Διαγνωστικά</th><th>Εκτίμηση</th><th>Τώρα</th></tr>${cats.map(lvRow).join('')}</table></div>`;
  const EXN = { daily: 'Προπόνηση', review: 'Επανάληψη λαθών', text: 'Κείμενο Γλώσσας', diag: 'Θέματα 2026', exam: 'Διαγώνισμα Μαθ.', 'exam-gl': 'Διαγώνισμα Γλώσσας', 'exam-full': 'Διαγώνισμα Γλ.+Μαθ.' };
  const mName = m => isDx(m) ? 'Διαγνωστικό ' + m.slice(-1) : EXN[m] || (m.startsWith('cat:') ? 'Εξάσκηση: ' + NAME(m.slice(4)) : m.startsWith('pastL:') ? 'Θέματα Γλώσσας ' + m.slice(6) : m.startsWith('past:') ? 'Θέματα Μαθ. ' + m.slice(5) : m);
  const qItem = (it, i) => `<div class="pq ${it.ok ? 'ok' : 'no'}"><div class="pqh"><b>${i + 1}. ${it.ok ? '✅' : '❌'}</b> ${esc(NAME(it.c))} ${'★'.repeat(it.l)} · ⏱ ${fmtS(it.s)}${it.g ? ' · 🤔 μάντεψε' : ''}${it.th ? ' · 📖 θεωρία' : ''}${it.w ? ' · ' + esc(it.w) : ''}</div>${it.t ? `<small class="muted">Κείμενο: ${esc(it.t)}</small>` : ''}<p>${esc(it.q)}</p>${it.ok ? `<small>Απάντησε: <b>${esc(optTxt({ options: it.o }, it.ch))}</b></small>` : `<small>Απάντησε: <s>${esc(optTxt({ options: it.o }, it.ch))}</s><br>Σωστό: <b>${esc(optTxt({ options: it.o }, it.a))}</b></small>`}</div>`;
  const testCard = t => { const ex = S.exams.find(e => e.sid === t.sid), slow = t.items.map((x, i) => [x.s, i + 1]).sort((a, b) => b[0] - a[0]).slice(0, 3).filter(x => x[0] > 0), fastNo = t.items.map((x, i) => [x, i + 1]).filter(([x]) => !x.ok && x.s < 20).map(x => x[1]);
    return `<details class="card"><summary><b>${mName(t.mode)}</b> · ${t.date} ${t.at} · ${t.ok}/${t.n} σωστές${ex ? ` · ${ex.pts}/${ex.max} μον.` : ''} · ${t.mins}′${t.skip.length ? ` · ${t.skip.length} αναπάντητες` : ''}</summary>
      <p class="small muted">Πιο αργές: ${slow.map(x => `#${x[1]} (${fmtS(x[0])})`).join(', ') || '—'}${fastNo.length ? ` · Λάθη σε λιγότερο από 20″ (βιασύνη;): ${fastNo.map(x => '#' + x).join(', ')}` : ''}</p>
      ${t.items.map(qItem).join('')}${t.skip.map((x, j) => `<div class="pq skip"><div class="pqh"><b>${t.n + j + 1}. ⏭</b> ${esc(NAME(x.c))} ${'★'.repeat(x.l)} · δεν απαντήθηκε</div><p>${esc(x.q)}</p></div>`).join('')}</details>`; };
  // Διαγνωστικά που έγιναν πριν κρατηθούν οι λεπτομέρειες: μόνο ενότητα, επίπεδο, σωστό/λάθος
  const oldDx = DX.filter(k => S.dx[k] && !S.tests.some(t => t.mode === 'diagnostiko' + k)).map(k => { const rs = S.dxRes.filter(r => r.k === k);
    return `<details class="card"><summary><b>Διαγνωστικό ${k}</b> · ${S.dx[k]} · ${rs.filter(r => r.ok).length}/${rs.length} σωστές</summary><p class="small muted">Έγινε πριν από την αναλυτική καταγραφή: κρατήθηκαν μόνο ενότητα, επίπεδο και σωστό/λάθος. Οι λανθασμένες ερωτήσεις του είναι στα «Λάθη για επανάληψη» πιο κάτω.</p>${rs.map((r, i) => `<div class="pq ${r.ok ? 'ok' : 'no'}"><div class="pqh"><b>${i + 1}. ${r.ok ? '✅' : '❌'}</b> ${esc(NAME(r.c))} ${'★'.repeat(r.l)}</div></div>`).join('')}</details>`; }).join('');
  const tests = S.tests.slice().reverse();
  const rev = S.review.map(r => `<div class="pq no"><div class="pqh">${esc(NAME(r.q.cat))} ${'★'.repeat(r.q.level)} · ξανά στις ${r.due}</div>${r.q.passage ? `<small class="muted">Κείμενο: ${esc(r.q.passage.title)}</small>` : ''}<p>${esc(r.q.q)}</p><small>Σωστό: <b>${esc(optTxt(r.q, r.q.answer))}</b></small></div>`).join('');
  const canResend = CONFIG.SHEET_URL && !S.test && Object.keys(S.dx).length;
  view(`<div class="top"><button class="ghost" onclick="progress()">←</button><h2>👨‍👦 Για τον γονιό</h2></div>
    ${S.test ? '<div class="card warn"><b>⚠️ Δοκιμαστικός χρήστης:</b> τίποτα από αυτόν τον χρήστη δεν πηγαίνει στο Sheet (Ρυθμίσεις).</div>' : ''}
    ${canResend ? '<button class="ghost wide" onclick="resendDx()">📤 Στείλε ξανά τα διαγνωστικά στο Sheet</button><p class="small muted">Για την περίπτωση που δεν έφτασαν. Ό,τι υπάρχει ήδη στο Sheet δεν διπλασιάζεται.</p>' : ''}
    <h3>Επίπεδο ανά ενότητα</h3><p class="small muted">«Διαγνωστικά»: σωστές/ερωτήσεις σε κάθε δυσκολία (★ εύκολη, ★★ μέτρια, ★★★ επίπεδο εξετάσεων). «Εκτίμηση»: το επίπεδο που βγαίνει από αυτά. «Τώρα»: το επίπεδο της εφαρμογής, που ανεβαίνει με 3 σωστές στη σειρά και πέφτει με 2 λάθη.${dxAll() ? '' : ' Η εκτίμηση οριστικοποιείται μετά το 3ο διαγνωστικό.'}</p>
    <h4>Μαθηματικά</h4>${lvTable(MCATS)}<h4>Γλώσσα</h4>${lvTable(LCATS)}
    <h3>Τεστ και συνεδρίες</h3>${tests.map(testCard).join('')}${oldDx}${!tests.length && !oldDx ? '<p class="muted">Τίποτα ακόμα.</p>' : ''}
    <h3>Λάθη για επανάληψη (${S.review.length})</h3>${rev || '<p class="muted">Κανένα.</p>'}`);
}
function backup() { const b = new Blob([JSON.stringify(S)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'protypo-backup-' + today() + '.json'; a.click(); }

// ---------- Πραγματικά θέματα (2026 + παλιές χρονιές) ----------
// Κάθε χρονιά χωριστά: Μαθηματικά (past:Y) ή Γλώσσα (pastL:Y), 20–25 ερωτήσεις, με χρόνο το μισό της εξέτασης, όχι πάνω από το τρέχον στάδιο.
const pastMinutes = () => Math.min(CONFIG.EXAM_MINUTES / 2, CONFIG.STAGES[examStage()].min);
function pastMenu() {
  const best = m => { const e = S.exams.filter(x => x.mode === m); return e.length ? '🏅 ' + Math.max(...e.map(x => Math.round(x.pts / x.max * 100))) + '%' : ''; };
  const row = (m, y, n, t, subj = 'Μαθηματικών') => `<button class="item" onclick="start('${m}')"><div><b>Θέματα ${y}</b><br><small class="muted">${n} ερωτήσεις ${subj} · ${t}</small></div><span>${best(m)}</span></button>`;
  const LY = [...new Set(PAST_L.map(q => +q.source.slice(10)))].sort((a, b) => b - a);
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>Πραγματικά θέματα</h2></div>
    <p class="muted">Οι ερωτήσεις από τις εξετάσεις κάθε χρονιάς. Στο τέλος βλέπεις τον βαθμό και τη λύση σε κάθε λάθος.</p>
    <h3>📚 Γλώσσα</h3>${LY.map(y => row('pastL:' + y, y, PAST_L.filter(q => q.source === 'Εξετάσεις ' + y).length, pastMinutes() + '′ · 2 κείμενα', 'Γλώσσας')).join('')}
    <h3>🔢 Μαθηματικά</h3>${row('diag', 2026, REAL.length, 'χωρίς χρόνο')}${PAST_YEARS.map(y => row('past:' + y, y, PAST.filter(q => q.source === 'Εξετάσεις ' + y).length, pastMinutes() + '′')).join('')}`);
}

// ---------- Αρχική ----------
function home() {
  sync();
  const due = dueReviews().length, done = S.days[today()] || 0;
  if (!S.name) return S.introDone ? nameScreen() : intro(0);
  if (S.syl == null) return sylMenu(true);
  const sylNudge = today() < ALL_OPEN_FROM && S.syl < SYL.length - 1 && addDays(S.sylAsked || today(), 14) <= today();
  const days = Math.max(0, Math.ceil((new Date(CONFIG.EXAM_DATE) - new Date()) / 864e5));
  const tile = (what, fn, icon, label, badge = '') => { const lk = what && locked(what); return `<button class="tile${lk ? ' dim' : ''}" onclick="${what ? gate(what, fn) : fn}"><span>${icon}</span><div>${label}${lk ? `<small>🔒 ${lockShort(what)}</small>` : ''}</div>${lk ? '' : badge}</button>`; };
  // Τα δύο μαθήματα, ισότιμα: πόσες ενότητες είναι ανοιχτές και μέσο επίπεδο
  const subj = (cls, fn, icon, label, cats) => { const op = cats.filter(catOpen), lv = op.reduce((s, c) => s + S.cat[c].lv, 0) / (op.length || 1), pct = Math.round((lv - 1) / 2 * 100), lk = locked('practice');
    return `<button class="subj ${cls}${lk ? ' dim' : ''}" onclick="${gate('practice', fn)}"><span class="si">${icon}</span><b>${label}</b><small>${lk ? '🔒 μετά τα διαγνωστικά' : ''}${lk ? '' : op.length < cats.length ? `${op.length} από ${cats.length} ενότητες` : `${cats.length} ενότητες`}</small><div class="pbar"><i style="width:${Math.max(4, pct)}%"></i></div></button>`; };
  let hero;
  if (!dxAll()) {
    const k = dxNext();
    hero = dxToday()
      ? `<div class="hero done"><span>✅</span><div><b>Μπράβο για σήμερα!</b><small>Το Διαγνωστικό ${k} ανοίγει αύριο. Μπορείς να ρίξεις μια ματιά στη Θεωρία.</small></div></div>`
      : `<button class="hero" onclick="dxIntro(${k})"><span>🧭</span><div><b>Διαγνωστικό ${k} από 3</b><small>Μαθηματικά + Γλώσσα · ${CONFIG.DIAG_MINUTES}′ · δεν είναι βαθμός</small></div></button>`;
  } else hero = `<button class="hero" onclick="start('daily')"><span>🎯</span><div><b>Σημερινή προπόνηση</b><small>${done ? `Σήμερα: ${done} ερωτήσεις ✓ — άλλη μία;` : 'Μαθηματικά + Γλώσσα · ~25 λεπτά'}</small></div></button>`;
  view(`<div class="hello"><div><h1>Γεια σου, ${esc(voc(S.name))}! 👋</h1><p class="muted">⏳ ${days} μέρες ως τις εξετάσεις</p></div><button class="me" onclick="profile()" title="Χρήστης και ρυθμίσεις">${esc(S.name[0].toUpperCase())}</button></div>
    <div class="week"><span>Αυτή την εβδομάδα</span><span class="dots">${weekDots()}</span><small class="muted">${weekDays()}/${WEEK_GOAL} μέρες</small></div>
    ${hero}
    ${sylNudge ? `<button class="item" onclick="sylMenu()"><div><b>📚 Προχωρήσατε στο σχολείο;</b><br><small class="muted">Τώρα: ${SYL[S.syl].label}. Πάτα για να ανοίξουν νέες ενότητες.</small></div><span>→</span></button>` : ''}
    <div class="subjs">${subj('m', 'mathMenu()', '🔢', 'Μαθηματικά', MCATS)}${subj('l', 'langMenu()', '📚', 'Γλώσσα', LCATS)}</div>
    <div class="grid">
      ${tile('', 'theoryList()', '📖', 'Θεωρία')}
      ${tile('practice', "start('review')", '🔁', 'Λάθη', due ? `<em>${due}</em>` : '')}
      ${tile('exam', 'examMenu()', '📝', 'Διαγώνισμα')}
      ${tile('real', 'pastMenu()', '📜', 'Πραγματικά θέματα')}
    </div>
    <button class="item" onclick="progress()"><div><b>📊 Πρόοδος</b><br><small class="muted">${CATS.reduce((s, c) => s + S.cat[c].seen, 0)} ερωτήσεις · ${Object.keys(S.days).length} μέρες προπόνησης</small></div><span>→</span></button>
    ${pathHTML()}`);
}
// Κλητική για τον χαιρετισμό: Νίκος → Νίκο, Γιάννης → Γιάννη, Θανάσης → Θανάση, Λουκάς → Λουκά.
const voc = n => n.replace(/([^\s])(ος|ης|ας|ής|άς|ός)$/u, (m, a, e) => a + e.slice(0, -1));
// ---------- Εισαγωγή (μόνο την πρώτη φορά, ξανά από τις Ρυθμίσεις) ----------
const INTRO = [
  ['🎓', 'Καλώς ήρθες!', `Εδώ προετοιμάζεσαι για τις εξετάσεις των <b>Πρότυπων Γυμνασίων</b> (τέλη Απριλίου).<div class="exam"><div><b>20</b><small>Γλώσσα</small></div><div><b>20</b><small>Μαθηματικά</small></div><div><b>2½ ώρες</b><small>όλα μαζί</small></div></div>Όλες οι ερωτήσεις είναι <b>πολλαπλής επιλογής</b>: διαλέγεις τη σωστή από 4 ή 5 απαντήσεις.`],
  ['🧗', 'Πώς θα προχωράμε', `<ol class="steps"><li><b>3 διαγνωστικά τεστ</b>, ένα τη μέρα. Δεν είναι βαθμός· δείχνουν από πού ξεκινάμε.</li><li><b>Λίγο κάθε μέρα</b>, 20–30 λεπτά. Αν χάσεις μια μέρα, δεν πειράζει.</li><li>Σιγά σιγά ανοίγουν <b>διαγωνίσματα</b> και <b>θέματα από τις εξετάσεις</b>.</li></ol>`],
  ['💡', 'Μικρά μυστικά', `<ul class="tips"><li><span>📖</span>Κόλλησες; Πάτα το βιβλιαράκι για να δεις τη θεωρία.</li><li><span>🤔</span>Δεν είσαι σίγουρος; Πάτα «μαντεύω». Δεν χάνεις τίποτα.</li><li><span>🔁</span>Τα λάθη ξανάρχονται σε λίγες μέρες, μέχρι να τα κατακτήσεις.</li><li><span>✏️</span>Χαρτί και μολύβι πάντα δίπλα σου.</li></ul>`]
];
function intro(i, again) {
  const [ic, t, body] = INTRO[i], last = i === INTRO.length - 1, end = again ? 'profile()' : 'S.introDone=1;save();home()';
  view(`<div class="intro"><div class="emoji">${ic}</div><h2>${t}</h2><div class="ib">${body}</div>
    <div class="dots big">${INTRO.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
    <button class="primary wide" onclick="${last ? end : `intro(${i + 1},${!!again})`}">${last ? (again ? 'Κλείσιμο' : 'Ξεκινάμε!') : 'Επόμενο →'}</button>
    ${last ? '' : `<button class="link" onclick="${end}">Παράλειψη</button>`}</div>`);
}
function nameScreen() {
  view(`<div class="center"><div class="emoji">👋</div><h2>Πώς σε λένε;</h2><input id="nm" placeholder="Όνομα" autocomplete="off" onkeydown="if(event.key==='Enter')this.nextElementSibling.click()"><button class="primary wide" onclick="S.name=$('#nm').value.trim()||'Πρωταθλητή';save();home()">Πάμε!</button>${P.list.length ? '<button class="link" onclick="profile()">Είσαι ήδη χρήστης; Διάλεξε το όνομά σου</button>' : ''}</div>`);
}
// ---------- Χρήστες και ρυθμίσεις ----------
function profile() {
  const others = P.list.filter(u => u.id !== P.cur);
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>⚙️ Ρυθμίσεις</h2></div>
    <h3>Χρήστης</h3>
    <div class="card"><b>${esc(S.name || '—')}</b>${S.test ? ' <small class="muted">· δοκιμή</small>' : ''}
      <div class="rowin"><input id="nm" value="${esc(S.name || '')}" placeholder="Όνομα"><button class="ghost" onclick="S.name=$('#nm').value.trim()||S.name;save();toast('Αποθηκεύτηκε');profile()">Αλλαγή</button></div>
      <label class="chk"><input type="checkbox" ${S.test ? 'checked' : ''} onchange="S.test=this.checked;save()"><span>Δοκιμαστικός χρήστης (π.χ. γονιός): οι απαντήσεις του <b>δεν</b> στέλνονται στο Sheet</span></label></div>
    ${others.map(u => `<button class="item" onclick="switchUser('${u.id}')"><div><b>${esc(u.name)}</b><br><small class="muted">Μπες ως ${esc(u.name)}</small></div><span>→</span></button>`).join('')}
    <button class="item" onclick="switchUser()"><div><b>＋ Νέος χρήστης</b><br><small class="muted">Ξεχωριστή πρόοδος, ξεκινά από την αρχή</small></div><span>→</span></button>
    <h3>Εφαρμογή</h3>
    <button class="item" onclick="sylMenu()"><div><b>📚 Πού είμαστε στο σχολείο</b><br><small class="muted">${S.syl != null ? SYL[S.syl].label : '—'}</small></div><span>→</span></button>
    <button class="item" onclick="intro(0,1)"><div><b>💡 Πώς δουλεύει η εφαρμογή</b></div><span>→</span></button>
    <button class="item" onclick="backup()"><div><b>💾 Αντίγραφο ασφαλείας</b><br><small class="muted">Κατεβάζει την πρόοδο σε αρχείο</small></div><span>→</span></button>`);
}
function switchUser(id) {
  save();
  if (!id) { id = 'p' + Date.now().toString(36); localStorage.setItem(skey(id), JSON.stringify(fresh())); }
  P.cur = id; localStorage.setItem(PKEY, JSON.stringify(P)); location.reload();
}
function mathMenu() {
  const row = c => catOpen(c)
    ? `<button class="item" onclick="start('cat:${c}')"><div><b>${NAME(c)}</b><br><small class="muted">8 ερωτήσεις${S.cat[c].seen ? ' · ' + Math.round(acc(c) * 100) + '% σωστά' : ''}</small></div><span>${'★'.repeat(S.cat[c].lv)}</span></button>`
    : `<button class="item dim" onclick="sylMenu()"><div><b>${NAME(c)}</b><br><small class="muted">🔒 όταν φτάσετε στο κεφ. ${sylOf(c).ch} στο σχολείο</small></div><span>🔒</span></button>`;
  const order = [...SYL.flatMap(x => x.cats), ...MCATS.filter(c => !SYL.some(x => x.cats.includes(c)))].filter(c => MCATS.includes(c));
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>🔢 Μαθηματικά</h2></div>
    <p class="muted">Διάλεξε ενότητα για εξάσκηση. Οι ★ δείχνουν το επίπεδό σου: ανεβαίνει με 3 σωστές στη σειρά.</p>
    ${order.filter(catOpen).map(row).join('')}${order.filter(c => !catOpen(c)).map(row).join('')}`);
}
// Η πορεία σε βήματα: το παιδί βλέπει πού βρίσκεται και τι ανοίγει μετά.
function pathHTML() {
  const pd = Object.keys(S.pdays).length, st = examStage(), nDx = DX.filter(k => S.dx[k]).length;
  const hasExam = S.exams.some(e => e.mode.startsWith('exam'));
  const steps = [
    [nDx === 3, `Γνωριμία: 3 διαγνωστικά τεστ (${nDx}/3)`],
    [dxAll() && pd >= PRACTICE_DAYS_FOR_EXAM, `Καθημερινή προπόνηση (${Math.min(pd, PRACTICE_DAYS_FOR_EXAM)}/${PRACTICE_DAYS_FOR_EXAM} μέρες για να ανοίξει το διαγώνισμα)`],
    [hasExam, `Μικρά διαγωνίσματα ${CONFIG.STAGES[0].min}′`],
    [!locked('real'), 'Πραγματικά θέματα εξετάσεων'],
    ...CONFIG.STAGES.slice(1).map((x, i) => [st > i, `Διαγώνισμα ${x.min}′ (από ${fmtD(x.from)})`])
  ];
  const cur = steps.findIndex(x => !x[0]);
  return `<details class="card path"${cur <= 1 ? ' open' : ''}><summary><b>🧗 Η πορεία μου</b></summary><ol>${steps.map((x, i) => `<li class="${x[0] ? 'ok' : i === cur ? 'now' : 'later'}">${x[0] ? '✅' : i === cur ? '👉' : '🔒'} ${x[1]}</li>`).join('')}</ol></details>`;
}
function dxIntro(k) {
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>🧭 Διαγνωστικό ${k} από 3</h2></div>
    <div class="card"><p>Αυτό το τεστ <b>δεν είναι βαθμός</b>. Μας βοηθά να δούμε τι ξέρεις ήδη καλά και πού χρειάζεσαι λίγη βοήθεια, ώστε η προπόνηση να ξεκινήσει από το σωστό σημείο.</p>
    <ul><li>Έχεις <b>${CONFIG.DIAG_MINUTES} λεπτά</b>. Αν δεν τα προλάβεις όλα, δεν πειράζει.</li><li>Αν κάτι δεν το ξέρεις, διάλεξε αυτό που σου φαίνεται πιο λογικό και προχώρα.</li><li>Κράτα χαρτί και μολύβι για πράξεις.</li><li>${k === 1 ? 'Το πρώτο είναι το πιο εύκολο.' : k === 2 ? 'Λίγο πιο δύσκολο από το πρώτο.' : 'Το τελευταίο έχει και μερικές ερωτήσεις σαν των εξετάσεων. Κάνε ό,τι μπορείς!'}</li></ul></div>
    <button class="primary wide" onclick="start('diagnostiko${k}')">Ξεκινάμε! →</button>`);
}

function langMenu() {
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>📚 Γλώσσα</h2></div>
    <button class="hero l" onclick="start('text')"><span>📖</span><div><b>Ένα κείμενο</b><small>διάβασμα + 5–6 ερωτήσεις · ~10 λεπτά</small></div></button>
    ${LCATS.filter(c => c !== 'gl_katanoisi').map(c => `<button class="item" onclick="start('cat:${c}')"><div><b>${NAME(c)}</b><br><small class="muted">8 ερωτήσεις</small></div><span>${'★'.repeat(S.cat[c].lv)}</span></button>`).join('')}`);
}
function examMenu() {
  const st = examStage(), M = CONFIG.STAGES[st].min, n = nQ(M), nx = CONFIG.STAGES[st + 1];
  const go = (m, t) => `if(confirm('${t}. Χωρίς βοήθεια. Έτοιμος;'))start('${m}')`;
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>📝 Διαγώνισμα</h2></div>
    <p class="muted">Τώρα τα διαγωνίσματα είναι <b>${M}′</b>.${nx ? ` Από ${fmtD(nx.from)} μεγαλώνουν σε ${nx.min}′ (αφού κάνεις ένα των ${M}′).` : ' Όσο ακριβώς και οι εξετάσεις!'}</p>
    <button class="item" onclick="${go('exam-full', `${n} ερωτήσεις (Γλώσσα + Μαθηματικά), ${M} λεπτά`)}"><div><b>Γλώσσα + Μαθηματικά</b><br><small class="muted">${n / 2} + ${n / 2} ερωτήσεις · ${M}′${M === CONFIG.EXAM_MINUTES ? ' · όπως στις εξετάσεις' : ''}</small></div><span>→</span></button>
    <button class="item" onclick="${go('exam', `${n} ερωτήσεις Μαθηματικών, ${M} λεπτά`)}"><div><b>Μόνο Μαθηματικά</b><br><small class="muted">${n} ερωτήσεις · ${M}′</small></div><span>→</span></button>
    <button class="item" onclick="${go('exam-gl', `${n} ερωτήσεις Γλώσσας, ${M} λεπτά`)}"><div><b>Μόνο Γλώσσα</b><br><small class="muted">κείμενα + γραμματική · ${n} ερωτήσεις · ${M}′</small></div><span>→</span></button>`);
}

// ---------- UI ----------
function view(html) { closeTheory(); $("#app").innerHTML = html; window.scrollTo(0, 0); }
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // Όταν ανεβαίνει νέα έκδοση, η σελίδα ξαναφορτώνει μόνη της μία φορά για να μη μένουν παλιά αρχεία.
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadSW && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => {});
}
home();
