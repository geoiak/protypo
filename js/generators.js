// Γεννήτριες ερωτήσεων Μαθηματικών — κάθε κατηγορία έχει 3 επίπεδα.
// Κάθε gen(level) επιστρέφει {cat, level, q, options[], answer, solution, svg?}
(function (root) {
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
  const lcm = (a, b) => a / gcd(a, b) * b;
  const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return Math.round(r); };
  const num = x => { const r = Math.round(x * 100) / 100; return r.toLocaleString('el-GR', { maximumFractionDigits: 2 }); };
  const hm = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const dur = m => (m >= 60 ? Math.floor(m / 60) + ' ώρ' + (Math.floor(m / 60) === 1 ? 'α' : 'ες') : '') + (m % 60 ? (m >= 60 ? ' και ' : '') + (m % 60) + ' λεπτά' : '');
  const DAYS = ['Κυριακή', 'Δευτέρα', 'Τρίτη', 'Τετάρτη', 'Πέμπτη', 'Παρασκευή', 'Σάββατο'];
  const BOYS = ['Νίκος', 'Γιώργος', 'Άρης', 'Στέλιος', 'Πέτρος', 'Αλέξης', 'Μάριος', 'Λευτέρης'];
  const GIRLS = ['Μαρία', 'Ελένη', 'Δανάη', 'Χαρά', 'Ζωή', 'Άννα', 'Κατερίνα', 'Ιουλία'];
  const MONTHS_NOM = ['Ιανουάριος', 'Φεβρουάριος', 'Μάρτιος', 'Απρίλιος', 'Μάιος', 'Ιούνιος', 'Ιούλιος', 'Αύγουστος', 'Σεπτέμβριος', 'Οκτώβριος', 'Νοέμβριος', 'Δεκέμβριος'];
  const nOpts = lv => lv === 3 ? 5 : 4;

  // Φτιάχνει επιλογές: σωστή + «έξυπνα» λάθη (συνηθισμένα λάθη μαθητών) + γέμισμα με κοντινές τιμές
  function opts(correct, wrongs, n, fmt = num, numeric = true) {
    const c = fmt(correct), set = [c];
    for (const w of shuffle(wrongs)) {
      if (set.length >= n) break;
      if (numeric && (!isFinite(w) || w < 0 || (Number.isInteger(correct) && !Number.isInteger(w)))) continue;
      const s = fmt(w); if (!set.includes(s)) set.push(s);
    }
    let guard = 0;
    while (set.length < n && numeric && guard++ < 200) {
      const step = Math.max(1, Math.round(Math.abs(correct) * 0.1));
      const w = correct + pick([-1, 1]) * step * ri(1, 3);
      if (w < 0) continue;
      const s = fmt(Number.isInteger(correct) ? Math.round(w) : w); if (!set.includes(s)) set.push(s);
    }
    const options = shuffle(set);
    return { options, answer: options.indexOf(c) };
  }
  const Q = (cat, level, q, o, solution, svg) => ({ cat, level, q, options: o.options, answer: o.answer, solution, svg: svg || null });

  const G = {};

  // 1. ΚΛΑΣΜΑΤΑ
  G.klasmata = { name: 'Κλάσματα', gen(lv) {
    if (lv === 1) {
      const b = pick([3, 4, 5, 6, 8]), a = ri(2, b - 1), k = ri(3, 12), N = b * k;
      return Q('klasmata', lv, `Πόσο είναι τα ${a}/${b} του ${N};`,
        opts(a * k, [k, N * a, N / a, N - a * k, b * a], nOpts(lv)),
        `Βρίσκω το 1/${b}: ${N} : ${b} = ${k}. Μετά τα ${a}/${b}: ${k} × ${a} = ${a * k}.`);
    }
    if (lv === 2) {
      let fr;
      do { fr = Array.from({ length: 4 }, () => { const d = ri(3, 12); return [ri(1, d - 1), d]; }); }
      while (new Set(fr.map(f => (f[0] / f[1]).toFixed(5))).size < 4 || new Set(fr.map(f => f.join('/'))).size < 4);
      const vals = fr.map(f => f[0] / f[1]); const mx = Math.max(...vals);
      const options = shuffle(fr.map(f => f.join('/'))); const best = fr[vals.indexOf(mx)].join('/');
      return { cat: 'klasmata', level: lv, q: 'Ποιο από τα παρακάτω κλάσματα είναι το μεγαλύτερο;', options, answer: options.indexOf(best),
        solution: 'Μετατρέπω σε δεκαδικούς (ή σε ομώνυμα): ' + fr.map(f => `${f[0]}/${f[1]} ≈ ${num(f[0] / f[1])}`).join(', ') + `. Μεγαλύτερο: ${best}.`, svg: null };
    }
    // lv3: ξόδεψε κλάσμα και μετά κλάσμα του υπολοίπου
    const d1 = pick([3, 4, 5]), n1 = ri(1, d1 - 1), d2 = pick([2, 3, 4]), n2 = ri(1, d2 - 1);
    const X = d1 * d2 * ri(2, 6) * (pick([1, 2, 5])); const rest1 = X - X * n1 / d1, R = rest1 - rest1 * n2 / d2;
    const name = pick(BOYS);
    return Q('klasmata', lv, `Ο ${name} ξόδεψε τα ${n1}/${d1} των χρημάτων του και μετά τα ${n2}/${d2} από όσα του έμειναν. Τώρα έχει ${R} €. Πόσα χρήματα είχε στην αρχή;`,
      opts(X, [R * d1, R * d2, R + R * n1 / d1 + R * n2 / d2, X * n1 / d1, rest1, R * (d1 + d2)], nOpts(lv)),
      `Δουλεύω ανάποδα. Πριν το 2ο ξόδεμα του έμεναν τα ${d2 - n2}/${d2}, άρα ${R} = ${d2 - n2}/${d2} του υπολοίπου → υπόλοιπο = ${rest1} €. Αυτά είναι τα ${d1 - n1}/${d1} του αρχικού → αρχικό = ${X} €.`);
  } };

  // 2. ΠΟΣΟΣΤΑ
  G.pososta = { name: 'Ποσοστά', gen(lv) {
    if (lv === 1) {
      const p = pick([10, 20, 25, 50, 75, 30, 40]), N = pick([20, 40, 60, 80, 120, 200, 300, 400]);
      const r = N * p / 100;
      return Q('pososta', lv, `Πόσο είναι το ${p}% του ${N};`, opts(r, [N / p, p, N - r, N * p / 10, r * 10], nOpts(lv)),
        `${p}% σημαίνει ${p}/100. ${N} × ${p} : 100 = ${num(r)}.`);
    }
    if (lv === 2) {
      const P = pick([20, 40, 50, 60, 80, 120, 150, 200]), d = pick([10, 20, 25, 30, 40]), up = Math.random() < 0.4;
      const r = up ? P * (1 + d / 100) : P * (1 - d / 100); const item = pick(['Ένα μπουφάν', 'Ένα ποδήλατο', 'Ένα παιχνίδι', 'Ένα κινητό']);
      return Q('pososta', lv, `${item} κόστιζε ${P} €. Η τιμή του ${up ? 'αυξήθηκε' : 'μειώθηκε'} κατά ${d}%. Πόσο κοστίζει τώρα;`,
        opts(r, [P * d / 100, up ? P - P * d / 100 : P + P * d / 100, P - d, P + d], nOpts(lv)),
        `${d}% του ${P} = ${num(P * d / 100)} €. ${up ? `${P} + ${num(P * d / 100)}` : `${P} − ${num(P * d / 100)}`} = ${num(r)} €.`);
    }
    const x = pick([10, 20, 30, 40, 50]), y = pick([10, 20, 30, 40, 50]); const net = (100 + x) * (100 - y) / 100 - 100;
    const fmt = v => v === 0 ? 'Έμεινε ίδια' : (v > 0 ? `Αυξήθηκε ${num(v)}%` : `Μειώθηκε ${num(-v)}%`);
    const cand = [net, x - y, x + y, -(x + y), y - x, net + pick([-2, 2, 5, -5])];
    const set = []; for (const v of cand) { const s = fmt(v); if (!set.includes(s)) set.push(s); if (set.length === 5) break; }
    while (set.length < 5) { const s = fmt(net + ri(-15, 15)); if (!set.includes(s)) set.push(s); }
    const options = shuffle(set);
    return { cat: 'pososta', level: lv, q: `Η τιμή ενός προϊόντος αυξήθηκε κατά ${x}% και μετά η νέα τιμή μειώθηκε κατά ${y}%. Συνολικά, σε σχέση με την αρχική τιμή:`,
      options, answer: options.indexOf(fmt(net)),
      solution: `Παίρνω αρχική τιμή 100 €. Μετά την αύξηση: ${100 + x} €. Η μείωση ${y}% γίνεται πάνω στα ${100 + x}: ${num((100 + x) * y / 100)} €. Μένουν ${num((100 + x) * (100 - y) / 100)} €. Παγίδα: ΔΕΝ αφαιρούμε απλώς ${x} − ${y}!`, svg: null };
  } };

  // 3. ΑΝΑΛΟΓΙΕΣ
  G.analogies = { name: 'Αναλογίες', gen(lv) {
    if (lv === 1) {
      const n1 = ri(2, 6), p = ri(2, 9), n2 = ri(3, 12); const thing = pick(['τετράδια', 'μολύβια', 'κρουασάν', 'μπουκάλια νερό']);
      if (n1 === n2) return this.gen(lv);
      return Q('analogies', lv, `${n1} ${thing} κοστίζουν ${n1 * p} €. Πόσο κοστίζουν ${n2} ${thing};`,
        opts(n2 * p, [n1 * p + n2, n2 * n1, n1 * p + (n2 - n1), n2 * p + p], nOpts(lv)),
        `Βρίσκω το 1: ${n1 * p} : ${n1} = ${p} €. Τα ${n2}: ${n2} × ${p} = ${n2 * p} €.`);
    }
    if (lv === 2) {
      const w1 = pick([2, 3, 4, 5, 6, 8]), d1 = pick([6, 8, 10, 12, 15]); const total = w1 * d1;
      const ws = [2, 3, 4, 5, 6, 8, 10, 12].filter(w => w !== w1 && total % w === 0); const w2 = pick(ws);
      return Q('analogies', lv, `${w1} εργάτες βάφουν ένα σχολείο σε ${d1} μέρες. Σε πόσες μέρες θα το έβαφαν ${w2} εργάτες (με τον ίδιο ρυθμό);`,
        opts(total / w2, [d1 * w2 / w1, d1 + w1 - w2, d1 - (w2 - w1), total], nOpts(lv)),
        `Αντιστρόφως ανάλογα: όσο περισσότεροι εργάτες, τόσο λιγότερες μέρες. Η δουλειά = ${w1} × ${d1} = ${total} «εργατομέρες». ${total} : ${w2} = ${total / w2} μέρες.`);
    }
    let x, k, d1, d2;
    do { d1 = ri(4, 10); d2 = d1 + ri(1, 4); k = ri(2, 15); x = k * d2 / (d2 - d1); } while (!Number.isInteger(x) || x > 120 || x <= k);
    return Q('analogies', lv, `Το πλήρωμα ενός πλοίου έχει τρόφιμα για ${d1} μέρες. Αν τα μέλη του πληρώματος ήταν ${k} λιγότερα, τα τρόφιμα θα έφταναν για ${d2} μέρες. Πόσα είναι τα μέλη του πληρώματος;`,
      opts(x, [x - k, k * d1 / (d2 - d1), k * d2, x + k, k * (d2 - d1)], nOpts(lv)),
      `Οι μερίδες είναι ίδιες: x · ${d1} = (x − ${k}) · ${d2}. Άρα ${d2}x − ${d1}x = ${k * d2} → ${d2 - d1}x = ${k * d2} → x = ${x}. Επαλήθευση: ${x}·${d1} = ${x * d1} και ${x - k}·${d2} = ${(x - k) * d2}.`);
  } };

  // 4. ΗΛΙΚΙΕΣ
  G.ilikies = { name: 'Ηλικίες', gen(lv) {
    const A = pick(BOYS), B = pick(GIRLS);
    if (lv === 1) {
      const d = ri(2, 9), b = ri(8, 14), t = ri(2, 8);
      return Q('ilikies', lv, `Ο ${A} είναι ${d} χρόνια μεγαλύτερος από την ${B}. Η ${B} είναι ${b} χρονών. Πόσο χρονών θα είναι ο ${A} σε ${t} χρόνια;`,
        opts(b + d + t, [b + d, b + t, b - d + t, b + d + t + d], nOpts(lv)),
        `Ο ${A} τώρα: ${b} + ${d} = ${b + d}. Σε ${t} χρόνια: ${b + d} + ${t} = ${b + d + t}.`);
    }
    if (lv === 2) {
      const C2 = pick(GIRLS.filter(g => g !== B)), d1 = ri(3, 9), d2 = ri(2, 9), a = ri(20, 40);
      const older = Math.random() < 0.5; const c = older ? a - d1 + d2 : a - d1 - d2;
      return Q('ilikies', lv, `Ο ${A} είναι ${d1} χρόνια μεγαλύτερος από την ${B}. Η ${B} είναι ${d2} χρόνια ${older ? 'μικρότερη' : 'μεγαλύτερη'} από την ${C2}. Αν ο ${A} είναι ${a} χρονών, πόσο χρονών είναι η ${C2};`,
        opts(c, [a - d1, a + d1 + d2, older ? a - d1 - d2 : a - d1 + d2, a + d2, a - d2], nOpts(lv)),
        `Βήμα-βήμα: ${B} = ${a} − ${d1} = ${a - d1}. ${C2} = ${a - d1} ${older ? '+' : '−'} ${d2} = ${c}. Κάνε σχεδιάγραμμα με βελάκια για να μη μπερδεύεις «μεγαλύτερος/μικρότερη»!`);
    }
    let s, f, t, m, n;
    do { m = ri(3, 6); n = ri(2, m - 1); s = ri(3, 12); t = s * (m - n) / (n - 1); f = m * s; } while (!Number.isInteger(t) || t < 2 || t > 30 || f > 60);
    return Q('ilikies', lv, `Ο πατέρας είναι ${m} φορές μεγαλύτερος από τον γιο του. Σε ${t} χρόνια θα είναι ${n} φορές μεγαλύτερος. Πόσο χρονών είναι τώρα ο γιος;`,
      opts(s, [f, s + t, t, f / n, s * n], nOpts(lv)),
      `Γιος = x, πατέρας = ${m}x. Σε ${t} χρόνια: ${m}x + ${t} = ${n}(x + ${t}) → ${m}x + ${t} = ${n}x + ${n * t} → ${m - n}x = ${n * t - t} → x = ${s}. Επαλήθευση: ${f} + ${t} = ${f + t} = ${n} × ${s + t}.`);
  } };

  // 5. ΗΜΕΡΟΛΟΓΙΟ
  G.imerologio = { name: 'Ημερολόγιο', gen(lv) {
    const dayOpts = (ci, n, near) => { const set = [DAYS[ci]]; for (const k of shuffle(near)) { const s = DAYS[((ci + k) % 7 + 7) % 7]; if (!set.includes(s)) set.push(s); if (set.length === n) break; } const o = shuffle(set); return { options: o, answer: o.indexOf(DAYS[ci]) }; };
    if (lv === 1) {
      const d0 = ri(0, 6), N = ri(8, 40), ci = (d0 + N) % 7;
      return Q('imerologio', lv, `Σήμερα είναι ${DAYS[d0]}. Τι μέρα θα είναι σε ${N} μέρες;`, dayOpts(ci, 4, [1, -1, 2, -2, 3]),
        `Κάθε 7 μέρες ξαναβρίσκουμε την ίδια μέρα. ${N} = ${Math.floor(N / 7)}·7 + ${N % 7}. Άρα προχωράω ${N % 7} μέρ${N % 7 === 1 ? 'α' : 'ες'} από ${DAYS[d0]}: ${DAYS[ci]}.`);
    }
    if (lv === 2) {
      const months = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου', 'Νοεμβρίου', 'Δεκεμβρίου'];
      const y = 2027, m = pick([0, 2, 3, 4, 6, 8, 9]), d = ri(1, 28); const dt = new Date(y, m, d); const d2dt = new Date(y, m + 1, ri(1, 28));
      const diff = Math.round((d2dt - dt) / 864e5); const ci = d2dt.getDay(); const mdays = new Date(y, m + 1, 0).getDate();
      return Q('imerologio', lv, `Η ${d}η ${months[m]} ${y} είναι ${DAYS[dt.getDay()]}. Τι μέρα θα είναι η ${d2dt.getDate()}η ${months[d2dt.getMonth()]} ${y};`, dayOpts(ci, 4, [1, -1, 2, -2]),
        `Ο ${MONTHS_NOM[m]} έχει ${mdays} μέρες. Από ${d}/${m + 1} μέχρι ${d2dt.getDate()}/${m + 2} είναι (${mdays} − ${d}) + ${d2dt.getDate()} = ${diff} μέρες. ${diff} = ${Math.floor(diff / 7)}·7 + ${diff % 7} → +${diff % 7} μέρες → ${DAYS[ci]}.`);
    }
    const y0 = ri(2026, 2032), Y = ri(3, 6), mm = pick([2, 3, 4, 5, 8, 9]), dd = ri(1, 28);
    const months = ['Ιανουαρίου', 'Φεβρουαρίου', 'Μαρτίου', 'Απριλίου', 'Μαΐου', 'Ιουνίου', 'Ιουλίου', 'Αυγούστου', 'Σεπτεμβρίου', 'Οκτωβρίου'];
    const a = new Date(y0, mm, dd), b = new Date(y0 + Y, mm, dd); const leaps = [];
    for (let yy = y0 + 1; yy <= y0 + Y; yy++) if ((yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0) leaps.push(yy);
    const steps = []; for (let yy = y0 + 1; yy <= y0 + Y; yy++) steps.push(`${yy}: +${leaps.includes(yy) ? 2 : 1}`);
    const tot = Y + leaps.length;
    return Q('imerologio', lv, `Η ${dd}η ${months[mm]} ${y0} είναι ${DAYS[a.getDay()]}. Τι μέρα θα είναι η ${dd}η ${months[mm]} ${y0 + Y};${leaps.length ? ` (Το ${leaps.join(' και το ')} είναι δίσεκτ${leaps.length > 1 ? 'α' : 'ο'}.)` : ''}`,
      dayOpts(b.getDay(), 5, [-1, 1, -2, 2, -3]),
      `Κανονικό έτος = 365 = 52·7 + 1 → η μέρα προχωρά 1. Δίσεκτο (περνάμε από 29 Φεβρουαρίου) → προχωρά 2. ${steps.join(', ')}. Σύνολο +${tot} → ${DAYS[b.getDay()]}.`);
  } };

  // 6. ΧΡΟΝΟΣ & ΔΡΟΜΟΛΟΓΙΑ
  G.xronos = { name: 'Χρόνος & δρομολόγια', gen(lv) {
    const tf = v => hm(v);
    if (lv === 1) {
      const s = ri(9 * 12, 20 * 12) * 5, d = ri(14, 36) * 5, e = s + d;
      return Q('xronos', lv, `Μια ταινία ξεκινά στις ${hm(s)} και διαρκεί ${dur(d)}. Τι ώρα τελειώνει;`,
        opts(e, [e + 40, e - 40, e + 60, e - 60, e + 10], 4, tf),
        `${hm(s)} + ${Math.floor(d / 60)} ώρ. = ${hm(s + Math.floor(d / 60) * 60)}, + ${d % 60} λεπτά = ${hm(e)}. Προσοχή: τα λεπτά «γεμίζουν» στα 60, όχι στα 100.`);
    }
    if (lv === 2) {
      const first = ri(6 * 12, 7 * 12) * 5, every = pick([12, 15, 20, 25, 30, 40]), k = ri(5, 12); const t = first + (k - 1) * every;
      return Q('xronos', lv, `Το πρώτο λεωφορείο φεύγει στις ${hm(first)} και μετά φεύγει ένα κάθε ${every} λεπτά. Τι ώρα φεύγει το ${k}ο λεωφορείο;`,
        opts(t, [first + k * every, first + (k - 2) * every, t + 60, t - 60], 4, tf),
        `Από το 1ο στο ${k}ο υπάρχουν ${k - 1} «διαστήματα» (όχι ${k}!). ${k - 1} × ${every} = ${(k - 1) * every} λεπτά = ${dur((k - 1) * every)}. ${hm(first)} + αυτό = ${hm(t)}.`);
    }
    const first = ri(6 * 12, 7 * 12) * 5, trip = pick([150, 180, 210, 240]), every = pick([65, 70, 75, 80, 85, 90]);
    let k = ri(6, 9); while (first + k * every + trip > 22 * 60) k--;
    const dep = first + k * every, arr = dep + trip, w1 = arr - ri(1, 6) * 5, w2 = w1 + 60;
    return Q('xronos', lv, `Το πρώτο λεωφορείο από την πόλη Κ για την πόλη Λ φεύγει στις ${hm(first)}. Το ταξίδι διαρκεί ${dur(trip)}. Κάθε επόμενο λεωφορείο φεύγει ${dur(every)} μετά το προηγούμενο. Το τελευταίο φτάνει στη Λ μεταξύ ${hm(w1)} και ${hm(w2)}. Τι ώρα έφυγε από την Κ το τελευταίο λεωφορείο;`,
      opts(dep, [dep - every, dep + every, w1 - trip, dep + 10, dep - 10, w2 - trip], 5, tf),
      `Αναχωρήσεις: ${Array.from({ length: k + 1 }, (_, i) => hm(first + i * every)).join(', ')}. Προσθέτω ${dur(trip)} στην καθεμία: το λεωφορείο των ${hm(dep)} φτάνει ${hm(arr)}, που είναι μέσα στο διάστημα. Άρα ${hm(dep)}.`);
  } };

  // 7. ΤΑΧΥΤΗΤΑ
  G.taxytita = { name: 'Ταχύτητα', gen(lv) {
    if (lv === 1) {
      const v = pick([4, 5, 12, 15, 20, 40, 60, 80, 90]), t = ri(2, 5);
      return Q('taxytita', lv, `Ένα ${v < 20 ? 'ποδήλατο' : 'αυτοκίνητο'} κινείται με ${v} χλμ. την ώρα. Πόσα χιλιόμετρα θα διανύσει σε ${t} ώρες;`,
        opts(v * t, [v + t, v * (t + 1), v * t / 2, v * (t - 1)], 4),
        `Απόσταση = ταχύτητα × χρόνος = ${v} × ${t} = ${v * t} χλμ.`);
    }
    if (lv === 2) {
      const v = pick([12, 15, 20, 30, 40, 60, 80]), m = pick([30, 45, 90, 120, 150, 75, 105].filter(m => v * m % 60 === 0)); const d = v * m / 60;
      return Q('taxytita', lv, `Ένας ποδηλάτης κινείται με ${v} χλμ./ώρα και διανύει ${num(d)} χλμ. Πόσο χρόνο χρειάστηκε;`,
        opts(m, [m + 30, m - 15, Math.floor(m / 60) * 60 + Math.round((m % 60) / 60 * 100), m + 15], 4, dur),
        `Χρόνος = απόσταση : ταχύτητα = ${num(d)} : ${v} ${m % 60 ? ` = ${num(d / v)} ώρες` : ''} = ${dur(m)}. Προσοχή: 1,5 ώρα = 1 ώρα και 30 λεπτά (όχι 50!).`);
    }
    const [v1, v2, av] = pick([[30, 60, 40], [40, 60, 48], [20, 30, 24], [60, 90, 72], [12, 6, 8], [15, 10, 12], [24, 12, 16], [10, 15, 12], [60, 40, 48]]);
    const D = lcm(v1, v2) * pick([1, 2]);
    return Q('taxytita', lv, `Ένα αυτοκίνητο πηγαίνει σε μια πόλη που απέχει ${D} χλμ. με ${v1} χλμ./ώρα και επιστρέφει από τον ίδιο δρόμο με ${v2} χλμ./ώρα. Ποια είναι η μέση ταχύτητά του για όλη τη διαδρομή;`,
      opts(av, [(v1 + v2) / 2, Math.abs(v1 - v2), v1 + v2, av + 2, Math.max(v1, v2) - 5], 5),
      `ΠΑΓΙΔΑ: δεν είναι (${v1} + ${v2}) : 2! Πήγαινε: ${D} : ${v1} = ${num(D / v1)} ώρ. Επιστροφή: ${D} : ${v2} = ${num(D / v2)} ώρ. Συνολικά ${2 * D} χλμ. σε ${num(D / v1 + D / v2)} ώρες → ${2 * D} : ${num(D / v1 + D / v2)} = ${av} χλμ./ώρα.`);
  } };

  // 8. ΜΕΣΟΣ ΟΡΟΣ
  G.mesos = { name: 'Μέσος όρος', gen(lv) {
    if (lv === 1) {
      const n = ri(3, 5); let arr; do { arr = Array.from({ length: n }, () => ri(10, 20)); } while (arr.reduce((a, b) => a + b) % n);
      const s = arr.reduce((a, b) => a + b);
      return Q('mesos', lv, `Ο ${pick(BOYS)} έγραψε σε ${n} διαγωνίσματα: ${arr.join(', ')}. Ποιος είναι ο μέσος όρος;`,
        opts(s / n, [s, s / (n - 1), (Math.max(...arr) + Math.min(...arr)) / 2, s / n + 1], 4),
        `Άθροισμα = ${s}. Διαιρώ με το πλήθος (${n}): ${s} : ${n} = ${s / n}.`);
    }
    if (lv === 2) {
      const n = ri(3, 5), a = ri(12, 16), t = a + ri(1, 2); const need = t * (n + 1) - a * n;
      if (need > 20) return this.gen(lv);
      return Q('mesos', lv, `Η ${pick(GIRLS)} έχει μέσο όρο ${a} σε ${n} διαγωνίσματα. Τι βαθμό πρέπει να πάρει στο επόμενο, ώστε ο μέσος όρος να γίνει ${t};`,
        opts(need, [t, t + (t - a), a + n, need - 1, t * (n + 1)], 4),
        `Άθροισμα τώρα: ${a} × ${n} = ${a * n}. Θέλω άθροισμα ${t} × ${n + 1} = ${t * (n + 1)}. Πρέπει: ${t * (n + 1)} − ${a * n} = ${need}.`);
    }
    let A, B, rem; do { A = ri(75, 92) / 10; B = A + ri(1, 3) / 10; rem = Math.round((6 * A - 4 * B) * 10) / 10; } while (rem / 2 > 10 || rem / 2 < 5);
    return Q('mesos', lv, `Στη γυμναστική βαθμολογούν 6 κριτές. Ο τελικός βαθμός είναι ο μέσος όρος των 4 μεσαίων βαθμών (αφαιρούνται ο μεγαλύτερος και ο μικρότερος). Ο μέσος όρος και των 6 βαθμών ήταν ${num(A)} και ο τελικός βαθμός ${num(B)}. Πόσο ήταν το άθροισμα των δύο βαθμών που αφαιρέθηκαν;`,
      { ...opts(rem, [Math.round((A + B) * 10) / 10, Math.round(2 * A * 10) / 10, Math.round(2 * B * 10) / 10, Math.round((6 * A - 4 * A) * 10) / 10], 4), },
      `Άθροισμα 6 βαθμών: 6 × ${num(A)} = ${num(6 * A)}. Άθροισμα 4 μεσαίων: 4 × ${num(B)} = ${num(4 * B)}. Αφαιρέθηκαν: ${num(6 * A)} − ${num(4 * B)} = ${num(rem)}.`);
  } };
  // 5η επιλογή «Δεν μπορεί να βρεθεί» για lv3 μέσου όρου
  const _mesos = G.mesos.gen; G.mesos.gen = function (lv) { const q = _mesos.call(G.mesos, lv); if (lv === 3) { q.options.push('Δεν μπορεί να βρεθεί'); } return q; };

  // 9. ΣΥΝΔΥΑΣΜΟΙ
  G.syndyasmoi = { name: 'Συνδυασμοί', gen(lv) {
    if (lv === 1) {
      const a = ri(2, 5), b = ri(2, 4), c = Math.random() < 0.4 ? ri(2, 3) : 0;
      const tot = a * b * (c || 1);
      return Q('syndyasmoi', lv, `Ο ${pick(BOYS)} έχει ${a} μπλούζες και ${b} παντελόνια${c ? ` και ${c} ζευγάρια παπούτσια` : ''}. Με πόσους διαφορετικούς τρόπους μπορεί να ντυθεί;`,
        opts(tot, [a + b + c, a * b + c, a + b * (c || 1), tot * 2], 4),
        `Για κάθε μπλούζα διαλέγω οποιοδήποτε παντελόνι${c ? ' και οποιαδήποτε παπούτσια' : ''}: ${a} × ${b}${c ? ' × ' + c : ''} = ${tot}.`);
    }
    if (lv === 2) {
      if (Math.random() < 0.5) {
        const n = ri(4, 9); const h = n * (n - 1) / 2;
        return Q('syndyasmoi', lv, `Σε ένα πάρτι ${n} φίλοι δίνουν όλοι τα χέρια μεταξύ τους, μία φορά ο καθένας με τον καθένα. Πόσες χειραψίες γίνονται;`,
          opts(h, [n * (n - 1), n * n, n * 2, h + n], 4),
          `Ο καθένας δίνει χέρι σε ${n - 1} άλλους: ${n} × ${n - 1} = ${n * (n - 1)}. Όμως κάθε χειραψία μετρήθηκε 2 φορές (Α-Β και Β-Α): ${n * (n - 1)} : 2 = ${h}.`);
      }
      const g = ri(3, 5), s = ri(2, 3); const tot = C(g, 2) * s;
      return Q('syndyasmoi', lv, `Ένα ζαχαροπλαστείο έχει παγωτό σε ${g} γεύσεις και ${s} σιρόπια. Κάθε μέρα η ${pick(GIRLS)} διαλέγει 2 διαφορετικές γεύσεις και 1 σιρόπι, χωρίς να επαναλαμβάνει συνδυασμό. Σε πόσες μέρες θα έχει δοκιμάσει όλους τους συνδυασμούς;`,
        opts(tot, [g * s, g * (g - 1) * s, g + s, C(g, 2) + s], 4),
        `Ζευγάρια γεύσεων: γράφω όλα τα ζευγάρια χωρίς επανάληψη (Α-Β ίδιο με Β-Α) → ${C(g, 2)}. Για καθένα ${s} σιρόπια: ${C(g, 2)} × ${s} = ${tot}.`);
    }
    if (Math.random() < 0.5) {
      const w = ri(2, 4), h = ri(2, 3); const tot = C(w + h, h);
      const cs = 30, W = w * cs + 40, H = h * cs + 40; let lines = '';
      for (let i = 0; i <= w; i++) lines += `<line x1="${20 + i * cs}" y1="20" x2="${20 + i * cs}" y2="${20 + h * cs}"/>`;
      for (let j = 0; j <= h; j++) lines += `<line x1="20" y1="${20 + j * cs}" x2="${20 + w * cs}" y2="${20 + j * cs}"/>`;
      const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W * 1.6}" stroke="currentColor" stroke-width="2" fill="currentColor">${lines}<circle cx="20" cy="${20 + h * cs}" r="5"/><circle cx="${20 + w * cs}" cy="20" r="5"/><text x="4" y="${h * cs + 38}" stroke="none" font-size="12">Κ</text><text x="${w * cs + 26}" y="16" stroke="none" font-size="12">Λ</text></svg>`;
      return Q('syndyasmoi', lv, `Στο πλέγμα ${w} × ${h} τετραγώνων, πόσες διαφορετικές διαδρομές υπάρχουν από το Κ (κάτω αριστερά) στο Λ (πάνω δεξιά), αν κινούμαστε μόνο πάνω στις γραμμές και μόνο δεξιά ή πάνω;`,
        opts(tot, [w * h, w + h, (w + 1) * (h + 1), tot - 2, 2 * (w + h)], 5),
        `Γράφω σε κάθε κόμβο πόσοι δρόμοι φτάνουν εκεί: στην κάτω γραμμή και στην αριστερή στήλη 1. Κάθε άλλος κόμβος = αριστερός + από κάτω. Στο Λ βγαίνει ${tot}.`, svg);
    }
    const digs = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, ri(3, 5)); const n = digs.length; const tot = n * (n - 1) * (n - 2);
    return Q('syndyasmoi', lv, `Πόσους τριψήφιους αριθμούς μπορούμε να φτιάξουμε με τα ψηφία ${digs.join(', ')}, αν κάθε ψηφίο χρησιμοποιείται το πολύ μία φορά;`,
      opts(tot, [n * n * n, C(n, 3), n * 3, n * (n - 1), tot / 2], 5),
      `Εκατοντάδες: ${n} επιλογές, δεκάδες: ${n - 1} (όχι το ίδιο), μονάδες: ${n - 2}. ${n} × ${n - 1} × ${n - 2} = ${tot}.`);
  } };

  // 10. ΠΕΡΙΜΕΤΡΟΣ & ΕΜΒΑΔΟΝ
  G.geometria = { name: 'Περίμετρος & εμβαδόν', gen(lv) {
    if (lv === 1) {
      const a = ri(4, 15), b = ri(3, a - 1); const askArea = Math.random() < 0.5;
      const r = askArea ? a * b : 2 * (a + b);
      return Q('geometria', lv, `Ένα ορθογώνιο έχει μήκος ${a} εκ. και πλάτος ${b} εκ. Πόσ${askArea ? 'ο είναι το εμβαδόν' : 'η είναι η περίμετρος'} του;`,
        opts(r, askArea ? [2 * (a + b), a + b, a * b * 2] : [a * b, a + b, 4 * a], 4, v => num(v) + (askArea ? ' τ.εκ.' : ' εκ.')),
        askArea ? `Εμβαδόν = μήκος × πλάτος = ${a} × ${b} = ${a * b} τ.εκ.` : `Περίμετρος = όλες οι πλευρές = 2 × (${a} + ${b}) = ${2 * (a + b)} εκ.`);
    }
    if (lv === 2) {
      const s = pick([5, 6, 8, 10, 12, 15, 20, 25, 30]), c = pick([5, 8, 10, 12, 15, 20]); const E = s * s, cost = 4 * s * c;
      return Q('geometria', lv, `Ένα τετράγωνο οικόπεδο έχει εμβαδόν ${E} τ.μ. Το συρματόπλεγμα κοστίζει ${c} € το μέτρο. Πόσο θα κοστίσει η περίφραξη όλου του οικοπέδου;`,
        opts(cost, [E * c, s * c, E * c / 10, 2 * s * c], 4, v => num(v) + ' €'),
        `Πλευρά: ποιος αριθμός επί τον εαυτό του κάνει ${E}; → ${s} μ. Περίμετρος = 4 × ${s} = ${4 * s} μ. Κόστος = ${4 * s} × ${c} = ${cost} €.`);
    }
    let a, b; do { a = ri(6, 24) * 2; b = ri(4, 20); } while (b >= a);
    const P1 = 2 * (a + b), P2 = a + 2 * b;
    return Q('geometria', lv, `Ένα ορθογώνιο χαρτόνι έχει περίμετρο ${P1} εκ. Το διπλώνουμε στη μέση (η μεγάλη πλευρά γίνεται μισή) και σχηματίζεται ορθογώνιο με περίμετρο ${P2} εκ. Ποιο είναι το εμβαδόν του αρχικού χαρτονιού;`,
      opts(a * b, [a * b / 2, P1 * P2 / 10, (a / 2) * b * 4, P1 + P2, a * b * 2], 5, v => num(v) + ' τ.εκ.'),
      `Μήκος + πλάτος = ${P1} : 2 = ${P1 / 2}. Το διπλωμένο έχει πλευρές μήκος/2 και πλάτος: μήκος/2 + πλάτος = ${P2} : 2 = ${P2 / 2}. Αφαιρώ: μήκος/2 = ${P1 / 2 - P2 / 2} → μήκος = ${a}, πλάτος = ${b}. Εμβαδόν = ${a} × ${b} = ${a * b} τ.εκ.`);
  } };

  // 11. ΓΩΝΙΕΣ
  G.gonies = { name: 'Γωνίες', gen(lv) {
    const deg = v => num(v) + '°';
    if (lv === 1) {
      const A = ri(30, 90), B = ri(20, 150 - A); const r = 180 - A - B;
      return Q('gonies', lv, `Σε ένα τρίγωνο οι δύο γωνίες είναι ${A}° και ${B}°. Πόσες μοίρες είναι η τρίτη γωνία;`,
        opts(r, [360 - A - B, A + B, 90 - A + B, r + 10], 4, deg),
        `Οι γωνίες τριγώνου κάνουν πάντα 180°. 180 − ${A} − ${B} = ${r}°.`);
    }
    if (lv === 2) {
      const x = ri(100, 160);
      const Ex = 30; // σχήμα: ορθογώνιο ΑΒΓΔ, Ε στην ΑΒ
      const svg = `<svg viewBox="0 0 220 130" width="280" fill="none" stroke="currentColor" stroke-width="2"><rect x="20" y="20" width="180" height="90"/><line x1="${Ex + 60}" y1="110" x2="200" y2="20"/><g fill="currentColor" stroke="none" font-size="12"><text x="6" y="124">Α</text><text x="204" y="124">Β</text><text x="204" y="16">Γ</text><text x="6" y="16">Δ</text><text x="${Ex + 56}" y="126">Ε</text></g></svg>`;
      return Q('gonies', lv, `Το ΑΒΓΔ είναι ορθογώνιο. Το σημείο Ε βρίσκεται πάνω στην πλευρά ΑΒ, έτσι ώστε ∠ΑΕΓ = ${x}°. Πόσες μοίρες είναι η γωνία ∠ΒΓΕ;`,
        opts(x - 90, [180 - x, 270 - x, x - 45, 90 - (180 - x) / 2], 4, deg),
        `Τα Α, Ε, Β είναι στην ίδια ευθεία: ∠ΓΕΒ = 180 − ${x} = ${180 - x}°. Στο τρίγωνο ΕΒΓ η ∠Β = 90°. Άρα ∠ΒΓΕ = 180 − 90 − ${180 - x} = ${x - 90}°.`, svg);
    }
    if (Math.random() < 0.5) {
      const A = ri(20, 80), Bv = ri(20, 80); const ext = A + Bv;
      return Q('gonies', lv, `Σε τρίγωνο ΑΒΓ προεκτείνουμε την πλευρά ΒΓ πέρα από το Γ. Η εξωτερική γωνία στο Γ είναι ${ext}° και η ∠Α = ${A}°. Πόσες μοίρες είναι η ∠Β;`,
        opts(Bv, [180 - ext, 180 - ext - A, ext - 90, 180 - A - Bv, 360 - ext - A], 5, deg),
        `Η εσωτερική ∠Γ = 180 − ${ext} = ${180 - ext}°. Τότε ∠Β = 180 − ${A} − ${180 - ext} = ${Bv}°. (Κόλπο: εξωτερική γωνία = άθροισμα των δύο απέναντι εσωτερικών: ${ext} − ${A}.)`);
    }
    const top = pick([20, 30, 36, 40, 50, 70, 80, 100, 110, 120]); const base = (180 - top) / 2;
    return Q('gonies', lv, `Σε ένα ισοσκελές τρίγωνο η γωνία της κορυφής είναι ${top}°. Πόσες μοίρες είναι η καθεμία από τις γωνίες της βάσης;`,
      opts(base, [180 - top, top, (180 - top) / 3, 90 - top / 4, top / 2], 5, deg),
      `Οι δύο γωνίες της βάσης είναι ίσες. Μαζί κάνουν 180 − ${top} = ${180 - top}°. Η καθεμία: ${180 - top} : 2 = ${num(base)}°.`);
  } };

  // 12. ΣΥΝΟΛΑ & ΛΟΓΙΚΗ
  G.synola = { name: 'Σύνολα & λογική', gen(lv) {
    const [s1, s2] = shuffle(['ποδόσφαιρο', 'μπάσκετ', 'βόλεϊ', 'κολύμπι', 'πιάνο', 'σκάκι']);
    if (lv === 1) {
      const both = ri(2, 6), a = both + ri(3, 10), b = both + ri(3, 10);
      return Q('synola', lv, `Σε μια τάξη, ${a} παιδιά κάνουν ${s1} και ${b} κάνουν ${s2}. ${both} παιδιά κάνουν και τα δύο. Πόσα παιδιά κάνουν τουλάχιστον ένα από τα δύο;`,
        opts(a + b - both, [a + b, a + b - 2 * both, a + b + both, a - both], 4),
        `Αν προσθέσω ${a} + ${b} = ${a + b}, τα ${both} που κάνουν και τα δύο τα μέτρησα 2 φορές. Άρα ${a + b} − ${both} = ${a + b - both}. Ζωγράφισε δύο κύκλους που τέμνονται!`);
    }
    if (lv === 2) {
      const N = ri(20, 30), both = ri(3, 8), a = ri(both + 3, N - 3), b = N - a + both;
      return Q('synola', lv, `Σε μια τάξη ${N} μαθητών, ${a} κάνουν ${s1} και ${b} κάνουν ${s2}. Όλοι κάνουν τουλάχιστον ένα από τα δύο. Πόσοι κάνουν και τα δύο;`,
        opts(both, [a + b, N - a, N - b, a + b - N + 2, Math.abs(a - b)], 4),
        `${a} + ${b} = ${a + b}, αλλά τα παιδιά είναι μόνο ${N}. Τα παραπάνω (${a + b} − ${N} = ${both}) μετρήθηκαν 2 φορές, άρα κάνουν και τα δύο.`);
    }
    const g = Array.from({ length: 6 }, () => ri(30, 60)); const N = g.reduce((x, y) => x + y);
    const up = g[3] + g[4] + g[5], down = g[0] + g[1] + g[2] + g[3];
    return Q('synola', lv, `Ένα δημοτικό σχολείο έχει ${N} μαθητές. Οι ${up} είναι σε τάξη μεγαλύτερη από τη Γ΄ και οι ${down} σε τάξη μικρότερη από την Ε΄. Πόσοι μαθητές είναι στη Δ΄ τάξη;`,
      opts(g[3], [N - up, N - down, up + down - N + 10, Math.round(N / 6), Math.abs(up - down)], 5),
      `«Μεγαλύτερη από Γ΄» = Δ΄, Ε΄, ΣΤ΄. «Μικρότερη από Ε΄» = Α΄, Β΄, Γ΄, Δ΄. Αν τα προσθέσω, μετράω όλο το σχολείο μία φορά και τη Δ΄ δύο φορές: ${up} + ${down} − ${N} = ${g[3]}.`);
  } };

  // 13. ΑΡΙΘΜΟΙ & ΑΡΙΘΜΟΓΡΑΜΜΗ
  G.arithmoi = { name: 'Αριθμοί & αριθμογραμμή', gen(lv) {
    if (lv === 1) {
      const a = ri(0, 10) * 10, parts = pick([4, 5, 10]), step = pick([2, 5, 10]), b = a + parts * step, k = ri(1, parts - 1);
      return Q('arithmoi', lv, `Σε μια αριθμογραμμή το διάστημα από το ${a} έως το ${b} είναι χωρισμένο σε ${parts} ίσα κομμάτια. Ποιος αριθμός βρίσκεται στο ${k}ο σημάδι μετά το ${a};`,
        opts(a + k * step, [a + k, a + k * (step + 1), a + (k + 1) * step, b - k * step], 4),
        `Κάθε κομμάτι = (${b} − ${a}) : ${parts} = ${step}. ${a} + ${k} × ${step} = ${a + k * step}.`);
    }
    if (lv === 2) {
      const x = pick([6, 8, 10, 12, 15, 20]), y = pick([9, 12, 15, 18, 25, 30].filter(v => v !== x)); const L = lcm(x, y), s = pick([7 * 60, 7 * 60 + 30, 8 * 60]);
      return Q('arithmoi', lv, `Από μια αφετηρία ξεκινούν μαζί δύο λεωφορεία στις ${hm(s)}. Το ένα ξαναφεύγει κάθε ${x} λεπτά και το άλλο κάθε ${y} λεπτά. Τι ώρα θα ξαναφύγουν για πρώτη φορά μαζί;`,
        opts(s + L, [s + x * y, s + x + y, s + Math.max(x, y) * 2, s + L / 2], 4, hm),
        `Ψάχνω το Ελάχιστο Κοινό Πολλαπλάσιο (ΕΚΠ) του ${x} και του ${y}. Πολλαπλάσια ${x}: ${[1, 2, 3, 4, 5, 6].map(i => i * x).join(', ')}… Πολλαπλάσια ${y}: ${[1, 2, 3, 4].map(i => i * y).join(', ')}… Πρώτο κοινό: ${L}. ${hm(s)} + ${L}' = ${hm(s + L)}.`);
    }
    let a, b; do { a = ri(0, 20); b = a + ri(3, 12) * 6; } while (false);
    const M = (a + b) / 2, N = b - (b - M) / 3;
    return Q('arithmoi', lv, `Σε μια αριθμογραμμή υπάρχουν με τη σειρά τα σημεία Κ, Μ, Ν, Λ. Ισχύει ΚΛ = 2·ΜΛ και ΜΝ = 2·ΝΛ. Αν το Κ αντιστοιχεί στο ${a} και το Λ στο ${b}, σε ποιον αριθμό αντιστοιχεί το Ν;`,
      opts(N, [M, b - (b - M) / 2, M + (b - M) / 3, (a + b) / 3, b - (b - a) / 3], 5),
      `ΚΛ = ${b} − ${a} = ${b - a}. ΜΛ = ${b - a} : 2 = ${(b - a) / 2}, άρα Μ = ${M}. Το ΜΛ χωρίζεται σε 3 ίσα (ΜΝ = 2 κομμάτια, ΝΛ = 1): ΝΛ = ${(b - M) / 3}. Ν = ${b} − ${(b - M) / 3} = ${N}.`);
  } };

  // 14. ΜΟΙΡΑΣΙΑ & ΠΡΟΒΛΗΜΑΤΑ
  G.moirasia = { name: 'Μοιρασιά & προβλήματα', gen(lv) {
    if (lv === 1) {
      const B = ri(10, 40), d = ri(2, 15), A = B + d; const S = A + B; const n1 = pick(BOYS), n2 = pick(GIRLS);
      return Q('moirasia', lv, `Ο ${n1} και η ${n2} έχουν μαζί ${S} κάρτες. Ο ${n1} έχει ${d} κάρτες περισσότερες. Πόσες κάρτες έχει η ${n2};`,
        opts(B, [A, S / 2, S - d, (S + d) / 2 === A ? S - d - 1 : (S + d) / 2], 4),
        `Αν αφαιρέσω τις ${d} «παραπάνω», μένουν ${S - d}, που μοιράζονται ίσα: ${S - d} : 2 = ${B}. (Έλεγχος: ${B} + ${A} = ${S}.)`);
    }
    if (lv === 2) {
      let x, k, S; do { x = ri(5, 20); k = ri(2, 15); S = 5 * x + k; } while (S > 120);
      return Q('moirasia', lv, `Τρία παιδιά μοιράζονται ${S} καραμέλες. Ο Α παίρνει τις μισές από όσες παίρνει ο Β. Ο Γ παίρνει ${k} περισσότερες από τον Β. Πόσες καραμέλες παίρνει ο Α;`,
        opts(x, [2 * x, 2 * x + k, Math.round(S / 3), Math.round((S - k) / 3)], 4),
        `Α = 1 κομμάτι, Β = 2 κομμάτια, Γ = 2 κομμάτια + ${k}. Σύνολο: 5 κομμάτια + ${k} = ${S} → 5 κομμάτια = ${S - k} → 1 κομμάτι = ${x}. Άρα ο Α παίρνει ${x}.`);
    }
    const H = ri(10, 30), R = ri(3, H - 3), L = 2 * H + 2 * R;
    return Q('moirasia', lv, `Σε μια φάρμα υπάρχουν κότες και κουνέλια. Μετράμε συνολικά ${H} κεφάλια και ${L} πόδια. Πόσα είναι τα κουνέλια;`,
      opts(R, [H - R, L / 4, (L - H) / 2, Math.round(L / 6), R + 2], 5),
      `Αν όλα ήταν κότες: ${H} × 2 = ${2 * H} πόδια. Περισσεύουν ${L} − ${2 * H} = ${L - 2 * H} πόδια. Κάθε κουνέλι έχει 2 πόδια παραπάνω: ${L - 2 * H} : 2 = ${R} κουνέλια.`);
  } };

  const API = { G, cats: Object.keys(G), gen: (cat, lv) => { const q = G[cat].gen(lv); q.id = 'G-' + cat + '-' + lv + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); q.source = 'Γεννήτρια'; return q; } };
  if (typeof module !== 'undefined') module.exports = API; else root.GEN = API;
})(this);
