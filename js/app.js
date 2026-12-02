// Πρότυπο — εφαρμογή προετοιμασίας. Όλη η κατάσταση στο localStorage, αποτελέσματα σε ουρά για Google Sheet.
const $ = s => document.querySelector(s);
const CATS = GEN.cats;
const today = () => new Date().toLocaleDateString('sv-SE');
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x.toLocaleDateString('sv-SE'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Κατάσταση ----------
const KEY = 'protypo.v1';
function fresh() { const cat = {}; CATS.forEach(c => cat[c] = { lv: 1, streak: 0, miss: 0, seen: 0, ok: 0, secs: 0 }); return { cat, review: [], days: {}, theorySeen: {}, theoryOpens: {}, exams: [], queue: [], realSeen: {}, name: '' }; }
let S; try { S = JSON.parse(localStorage.getItem(KEY)) || fresh(); } catch { S = fresh(); }
CATS.forEach(c => S.cat[c] = S.cat[c] || { lv: 1, streak: 0, miss: 0, seen: 0, ok: 0, secs: 0 });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { } };

// ---------- Συγχρονισμός με Google Sheet ----------
async function sync(manual) {
  if (!CONFIG.SHEET_URL || !S.queue.length || (!navigator.onLine && !manual)) { if (manual) progress(); return; }
  const rows = S.queue.slice(0, 200);
  try {
    // Χωρίς no-cors: το Apps Script επιστρέφει κείμενο που μπορούμε να διαβάσουμε («ok» ή μήνυμα λάθους)
    const r = await fetch(CONFIG.SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ key: CONFIG.KEY, student: S.name || '', rows }) });
    const txt = (await r.text()).trim();
    if (txt === 'ok') { S.queue = S.queue.slice(rows.length); S.lastSync = new Date().toISOString(); S.syncErr = ''; }
    else S.syncErr = txt.slice(0, 80) || ('HTTP ' + r.status);
  } catch (e) { S.syncErr = 'χωρίς σύνδεση'; /* θα ξαναδοκιμάσει αργότερα */ }
  save();
  if (manual) progress();
}
window.addEventListener('online', () => sync());

// ---------- Βοηθητικά ----------
function dayStreak() { let n = 0, d = today(); if (!S.days[d]) d = addDays(d, -1); while (S.days[d]) { n++; d = addDays(d, -1); } return n; }
function acc(c) { const x = S.cat[c]; return x.seen ? x.ok / x.seen : 0; }
function weightedCat() {
  const w = CATS.map(c => 1 + 2.5 * (1 - acc(c)) + (S.cat[c].seen < 6 ? 1.5 : 0));
  let r = Math.random() * w.reduce((a, b) => a + b); for (let i = 0; i < CATS.length; i++) { r -= w[i]; if (r <= 0) return CATS[i]; } return CATS[0];
}
const dueReviews = () => S.review.filter(r => r.due <= today());

// ---------- Δημιουργία συνεδριών ----------
function buildDaily(n = 15) {
  const list = dueReviews().slice(0, 5).map(r => ({ ...r.q, _review: true }));
  let lastCat = null;
  while (list.length < n) {
    let c = weightedCat(); if (c === lastCat) c = weightedCat(); lastCat = c;
    const lv = S.cat[c].lv;
    const real = REAL.find(q => q.cat === c && !S.realSeen[q.id] && q.level <= lv + 1 && lv >= 2);
    list.push(real && Math.random() < 0.5 ? real : GEN.gen(c, lv));
  }
  return list;
}
function buildExam() {
  const pickCats = k => { const a = CATS.slice().sort(() => Math.random() - .5); while (a.length < k) a.push(...CATS); return a.slice(0, k); };
  const A = pickCats(10).map(c => GEN.gen(c, Math.random() < .3 ? 1 : 2));
  const B = pickCats(10).map(c => GEN.gen(c, 3));
  return [...A, ...B];
}

// ---------- Ροή ----------
let R = null; // τρέχουσα συνεδρία
function start(mode) {
  let qs;
  if (mode === 'daily') qs = buildDaily();
  else if (mode === 'review') { qs = dueReviews().map(r => ({ ...r.q, _review: true })); if (!qs.length) return toast('Δεν υπάρχουν λάθη για επανάληψη σήμερα 🎉'); }
  else if (mode === 'exam') qs = buildExam();
  else if (mode === 'diag') qs = REAL.slice();
  else if (mode.startsWith('cat:')) { const c = mode.slice(4); qs = Array.from({ length: 8 }, () => GEN.gen(c, S.cat[c].lv)); }
  const timed = mode === 'exam';
  R = { mode, qs, i: 0, results: [], t0: Date.now(), qStart: Date.now(), answered: false, deferFeedback: mode === 'exam' || mode === 'diag', endAt: timed ? Date.now() + CONFIG.EXAM_MINUTES * 60000 : 0 };
  showQ();
}
function showQ() {
  const q = R.qs[R.i];
  if (!R.deferFeedback && !S.theorySeen[q.cat]) return showTheory(q.cat, true);
  R.qStart = Date.now(); R.answered = false; R.pick = null;
  const L = 'ΑΒΓΔΕ';
  view(`
    <div class="top"><button class="ghost" onclick="quit()">✕</button>
      <div class="bar"><i style="width:${R.i / R.qs.length * 100}%"></i></div>
      <span class="muted">${R.i + 1}/${R.qs.length}</span>${R.endAt ? '<span id="timer" class="timer"></span>' : ''}</div>
    <div class="tag">${esc(GEN.G[q.cat].name)} · ${'★'.repeat(q.level)}${q._review ? ' · 🔁 επανάληψη' : ''}${q.source === 'Εξετάσεις 2026' ? ' · 📜 θέμα 2026' : ''}</div>
    <div class="q">${esc(q.q)}</div>${q.svg ? `<div class="fig">${q.svg}</div>` : ''}
    <div class="opts">${q.options.map((o, k) => `<button class="opt" id="o${k}" onclick="answer(${k})"><b>${L[k]}</b> ${esc(o)}</button>`).join('')}</div>
    <div id="fb"></div>`);
  tick();
}
function tick() {
  if (!R || !R.endAt) return; const el = $('#timer'); if (!el) return;
  const left = Math.max(0, R.endAt - Date.now()); el.textContent = `⏱ ${Math.floor(left / 60000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
  if (left <= 0) { toast('Τέλος χρόνου!'); return finish(); }
  clearTimeout(R._t); R._t = setTimeout(tick, 1000);
}
function answer(k) {
  if (R.answered) return; R.answered = true;
  const q = R.qs[R.i], ok = k === q.answer, secs = Math.round((Date.now() - R.qStart) / 1000);
  record(q, ok, secs, k);
  if (R.deferFeedback) { $('#o' + k).classList.add('picked'); return setTimeout(next, 250); }
  $('#o' + q.answer).classList.add('right'); if (!ok) $('#o' + k).classList.add('wrong');
  $('#fb').innerHTML = `<div class="sol ${ok ? 'ok' : 'no'}"><b>${ok ? pick(['Σωστά! 💪', 'Τέλεια! ✨', 'Μπράβο! 🎯', 'Ακριβώς! 👏']) : 'Όχι ακόμα — δες πώς λύνεται:'}</b><p>${esc(q.solution)}</p></div>
    <div class="row">${ok ? '' : `<button class="ghost" onclick="openTheory('${q.cat}')">📖 Θεωρία</button>`}<button class="primary" onclick="next()">Επόμενη →</button></div>`;
  $('#fb').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
const pick = a => a[Math.floor(Math.random() * a.length)];
function record(q, ok, secs, chosen) {
  const c = S.cat[q.cat]; c.seen++; c.secs += secs; if (ok) c.ok++;
  if (R.mode !== 'exam' && R.mode !== 'diag') {
    if (ok) { c.streak++; c.miss = 0; if (c.streak >= 3 && c.lv < 3) { c.lv++; c.streak = 0; R.levelUps = (R.levelUps || []).concat(q.cat); } }
    else { c.miss++; c.streak = 0; if (c.miss >= 2 && c.lv > 1) { c.lv--; c.miss = 0; } }
  }
  // επανάληψη λαθών: 1 → 3 → 7 μέρες
  const ri = S.review.findIndex(r => r.q.id === q.id);
  if (!ok) { const clean = { ...q }; delete clean._review; if (ri >= 0) S.review[ri] = { q: clean, box: 0, due: addDays(today(), 1) }; else S.review.push({ q: clean, box: 0, due: addDays(today(), 1) }); }
  else if (ri >= 0) { const r = S.review[ri]; r.box++; if (r.box > 2) S.review.splice(ri, 1); else r.due = addDays(today(), [1, 3, 7][r.box]); }
  if (q.source === 'Εξετάσεις 2026') S.realSeen[q.id] = true;
  S.days[today()] = (S.days[today()] || 0) + 1;
  R.results.push({ q, ok, secs, chosen });
  S.queue.push({ ts: new Date().toISOString(), mode: R.mode, id: q.id, cat: GEN.G[q.cat].name, level: q.level, ok: ok ? 1 : 0, secs, source: q.source || '', question: q.q.slice(0, 120) });
  save();
}
function next() { R.i++; if (R.i >= R.qs.length) return finish(); showQ(); }
function quit() { if (R && R.results.length && !confirm('Να σταματήσουμε; Ό,τι απάντησες έχει αποθηκευτεί.')) return; if (R && R.results.length) return finish(); R = null; home(); }
function finish() {
  clearTimeout(R._t);
  const n = R.results.length, ok = R.results.filter(r => r.ok).length, mins = Math.round((Date.now() - R.t0) / 60000);
  let score = '';
  if (R.mode === 'exam' || R.mode === 'diag') {
    const pts = R.results.reduce((s, r) => s + (r.ok ? (r.q.level === 3 ? 3 : 2) : 0), 0), max = R.qs.reduce((s, q) => s + (q.level === 3 ? 3 : 2), 0);
    S.exams.push({ date: today(), mode: R.mode, pts, max }); save();
    S.queue.push({ ts: new Date().toISOString(), mode: R.mode + '-score', id: '', cat: '', level: '', ok: pts, secs: max, source: 'ΒΑΘΜΟΣ', question: `${pts}/${max}` });
    score = `<div class="big">${pts}<small>/${max}</small></div><p class="muted">μονάδες (2 ανά ερώτηση Ομάδας Α, 3 ανά Ομάδας Β)</p>`;
  }
  const ups = [...new Set(R.levelUps || [])].map(c => `<li>⬆️ ${GEN.G[c].name}: επίπεδο ${'★'.repeat(S.cat[c].lv)}</li>`).join('');
  const review = (R.mode === 'exam' || R.mode === 'diag') ? `<h3>Τα λάθη σου</h3>` + (R.results.filter(r => !r.ok).map(r => `<div class="card"><p>${esc(r.q.q)}</p>${r.q.svg ? `<div class="fig">${r.q.svg}</div>` : ''}<p>Έδωσες: <s>${r.chosen != null ? esc(r.q.options[r.chosen]) : '—'}</s> · Σωστό: <b>${esc(r.q.options[r.q.answer])}</b></p><p class="muted">${esc(r.q.solution)}</p></div>`).join('') || '<p>Κανένα! 🏆</p>') : '';
  view(`<div class="center"><div class="emoji">${ok / n >= .8 ? '🏆' : ok / n >= .5 ? '💪' : '🌱'}</div><h2>${ok}/${n} σωστές</h2>${score}<p class="muted">${mins} λεπτά · σερί ${dayStreak()} ${dayStreak() === 1 ? 'μέρα' : 'μέρες'} 🔥</p>${ups ? `<ul class="ups">${ups}</ul>` : ''}</div>${review}<button class="primary wide" onclick="home()">Τέλος</button>`);
  R = null; sync();
}

// ---------- Θεωρία ----------
function theoryHTML(c) { const t = THEORY[c]; return `<h2>📖 ${t.t}</h2><div class="card"><h4>Τι είναι</h4><p>${t.what}</p></div><div class="card"><h4>Πώς το λύνω</h4><ol>${t.how.map(h => `<li>${h}</li>`).join('')}</ol></div><div class="card"><h4>Παράδειγμα</h4><p>${t.ex}</p></div><div class="card warn"><h4>⚠️ Παγίδα</h4><p>${t.trap}</p></div>`; }
function showTheory(c, inFlow) { S.theorySeen[c] = true; save(); view(`<div class="tag">Νέα ενότητα!</div>${theoryHTML(c)}<button class="primary wide" onclick="showQ()">Κατάλαβα, πάμε! →</button>`); }
function openTheory(c) {
  S.theoryOpens[c] = (S.theoryOpens[c] || 0) + 1; S.theorySeen[c] = true;
  S.queue.push({ ts: new Date().toISOString(), mode: 'theory', id: '', cat: GEN.G[c].name, level: '', ok: '', secs: '', source: 'ΘΕΩΡΙΑ', question: '' }); save();
  const back = R ? `<button class="primary wide" onclick="next()">Συνέχεια →</button>` : `<button class="primary wide" onclick="start('cat:${c}')">Εξάσκηση σε αυτό 🎯</button><button class="ghost wide" onclick="theoryList()">← Θεωρία</button>`;
  view(theoryHTML(c) + back);
}
function theoryList() { view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>Θεωρία</h2></div>${CATS.map(c => `<button class="item" onclick="openTheory('${c}')">${GEN.G[c].name}<span>${'★'.repeat(S.cat[c].lv)}</span></button>`).join('')}`); }

// ---------- Πρόοδος ----------
function progress() {
  const rows = CATS.map(c => { const x = S.cat[c], a = Math.round(acc(c) * 100); return `<button class="item" onclick="start('cat:${c}')"><div><b>${GEN.G[c].name}</b><div class="pbar"><i style="width:${a}%;background:${a >= 75 ? 'var(--ok)' : a >= 50 ? 'var(--mid)' : 'var(--no)'}"></i></div><small class="muted">${x.seen ? a + '% σωστά · ' + x.seen + ' ερωτήσεις · ' + Math.round(x.secs / x.seen) + '″/ερώτηση' : 'δεν έχει ξεκινήσει'}</small></div><span>${'★'.repeat(x.lv)}</span></button>`; }).join('');
  const ex = S.exams.slice(-8).map(e => `<li>${e.date} · ${e.mode === 'diag' ? 'Θέματα 2026' : 'Διαγώνισμα'}: <b>${e.pts}/${e.max}</b></li>`).join('');
  const total = CATS.reduce((s, c) => s + S.cat[c].seen, 0);
  view(`<div class="top"><button class="ghost" onclick="home()">←</button><h2>Πρόοδος</h2></div>
    <div class="stats"><div><b>${total}</b><small>ερωτήσεις</small></div><div><b>${dayStreak()}🔥</b><small>σερί</small></div><div><b>${Object.keys(S.days).length}</b><small>μέρες</small></div></div>
    ${ex ? `<h3>Διαγωνίσματα</h3><ul>${ex}</ul>` : ''}<h3>Κατηγορίες <small class="muted">(πάτα για εξάσκηση)</small></h3>${rows}
    <p class="muted small">Μη συγχρονισμένα: ${S.queue.length}${CONFIG.SHEET_URL ? '' : ' (δεν έχει οριστεί Sheet)'} · Τελευταίος συγχρονισμός: ${S.lastSync ? new Date(S.lastSync).toLocaleString('el-GR') : 'ποτέ'}${S.syncErr ? ` · <b style="color:var(--no)">Σφάλμα: ${S.syncErr.replace(/</g, '&lt;')}</b>` : ''}</p>
    ${CONFIG.SHEET_URL && S.queue.length ? '<button class="ghost wide" onclick="sync(true)">🔄 Συγχρονισμός τώρα</button>' : ''}
    <button class="ghost wide" onclick="backup()">💾 Αντίγραφο ασφαλείας</button>`);
}
function backup() { const b = new Blob([JSON.stringify(S)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'protypo-backup-' + today() + '.json'; a.click(); }

// ---------- Αρχική ----------
function home() {
  sync();
  const due = dueReviews().length, done = S.days[today()] || 0;
  if (!S.name) return view(`<div class="center"><div class="emoji">🎓</div><h2>Καλώς ήρθες!</h2><p>Πώς σε λένε;</p><input id="nm" placeholder="Όνομα" autocomplete="off"><button class="primary wide" onclick="S.name=$('#nm').value.trim()||'Πρωταθλητή';save();home()">Πάμε!</button></div>`);
  const days = Math.max(0, Math.ceil((new Date(CONFIG.EXAM_DATE) - new Date()) / 864e5));
  view(`<div class="hello"><h1>Γεια σου, ${esc(S.name)}! 👋</h1><p class="muted">${days} μέρες μέχρι τις εξετάσεις · σερί ${dayStreak()} 🔥</p></div>
    <button class="hero" onclick="start('daily')"><span>🎯</span><div><b>Σημερινή προπόνηση</b><small>${done ? `Σήμερα: ${done} ερωτήσεις ✓ — άλλη μία;` : '15 ερωτήσεις · ~20 λεπτά'}</small></div></button>
    <div class="grid">
      <button class="tile" onclick="start('review')"><span>🔁</span>Λάθη${due ? `<em>${due}</em>` : ''}</button>
      <button class="tile" onclick="theoryList()"><span>📖</span>Θεωρία</button>
      <button class="tile" onclick="if(confirm('Διαγώνισμα: 20 ερωτήσεις, ${CONFIG.EXAM_MINUTES} λεπτά, χωρίς βοήθεια. Έτοιμος;'))start('exam')"><span>📝</span>Διαγώνισμα</button>
      <button class="tile" onclick="start('diag')"><span>📜</span>Θέματα 2026</button>
      <button class="tile" onclick="progress()"><span>📊</span>Πρόοδος</button>
      <button class="tile dim" onclick="toast('Η Γλώσσα έρχεται σύντομα!')"><span>📚</span>Γλώσσα</button>
    </div>`);
}

// ---------- UI ----------
function view(html) { $('#app').innerHTML = html; window.scrollTo(0, 0); }
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600); }
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
home();
