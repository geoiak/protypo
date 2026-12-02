# Φτιάχνει το js/glossa-past.js από τα PDF των εξετάσεων: python3 tools/glossa-past/build.py (από τον φάκελο protypo)
import json, os, re, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); PDFS = os.path.dirname(ROOT)
sys.path.insert(0, HERE); from meta import CAT, KEYS, TEXTFIX, Q
L = 'ΑΒΓΔΕ'; tmp = tempfile.mkdtemp(); TEXTS, QS = [], []
JUNK = re.compile(r'^(\d|\[|Περιοδικό|\(διασκευ|\(απόσπ|https?:|Κωμόπολη)')
for y in sorted(KEYS):
    txt, js = f'{tmp}/{y}.txt', f'{tmp}/{y}.json'
    subprocess.run(['pdftotext', '-layout', f'{PDFS}/ΘΕΜΑΤΑ-ΠΣ-{y}-ΓΥΜΝΑΣΙΟ.pdf', txt], check=True)
    subprocess.run(['python3', f'{HERE}/parse.py', str(y), txt, js], check=True, stdout=subprocess.DEVNULL)
    d = json.load(open(js)); key = KEYS[y]; n = len(key); ab = n == 20
    for i, t in enumerate(d['texts']):
        fx = TEXTFIX.get(y, [{}, {}])[i]; body = []
        for p in t['body']:
            if JUNK.match(p) and len(p) < 140: continue
            if body and not re.search(r'[.!;:»…)\]]$', body[-1]) and p[0].islower(): body[-1] += ' ' + p
            else: body.append(p)
        body = [re.sub(r'(?<=[α-ωάέήίόύώ])([12])(?=[\s,.’]|$)', lambda m: '¹²'[int(m.group(1)) - 1], p) for p in body] + fx.get('notes', [])
        TEXTS.append({'id': f'P{y}{"AB"[i]}', 'year': y, 'title': fx.get('title') or t['title'].lstrip(': '), 'src': fx.get('src') or re.sub(r'\s*ΕΡΩΤΗΣΕΙΣ\s*$', '', t['src']).replace('Πηγή: ', '').strip('[]. '), 'body': body})
    seen, want = set(), 1
    for q in d['qs']:
        if y == 2022 and q['n'] == 8: q['o'] = ['Υποκείμενο στο ρήμα είναι', 'Αντικείμενο στο ρήμα είναι', 'Κατηγορούμενο στο ρήμα είναι', 'Κατηγορούμενο στη λέξη εμπόριο']
        if y == 2022 and q['n'] == 5: q['o'] = ['Αντικείμενο στο ρήμα εκτιμάται', 'Υποκείμενο στο ρήμα εκτιμάται', 'υποθετική', 'αναφορική']
        if q['n'] != want or len(q['o']) < 4: continue
        want += 1; k = q['n']; c, hint, sol = Q[y][k]
        FN = lambda x: re.sub(r'\s+[12]\s+[Α-Ωα-ωά-ώ]+\s*:.*$', '', re.sub(r'\s+', ' ', x)).strip()
        opts = [FN(o)[:-1] if re.search(r'[a-zα-ωά-ώ»)]\.$', FN(o)) else FN(o) for o in q['o']]; q['q'] = FN(q['q'])
        stem = re.sub(r'\s+', ' ', q['q']).strip() + (' (' + hint + ')' if hint else '')
        lv = 3 if ab and k > 10 else 2
        QS.append({'id': f'L-{y}-{k:02d}', 'cat': CAT[c], 'level': lv, 'q': stem, 'options': opts, 'answer': L.index(key[k - 1]), 'solution': sol, 'source': f'Εξετάσεις {y}', 'tid': f'P{y}{"AB"[q["text"] - 1]}', 'n': k})
    got = [q for q in QS if q['source'] == f'Εξετάσεις {y}']
    assert len(got) == n, (y, len(got), [q['n'] for q in got])
    for q in got:
        assert len(q['options']) == (5 if q['level'] == 3 else 4), (y, q['n'], q['options'])
        assert q['answer'] < len(q['options'])
out = ('// ΜΗΝ ΤΟ ΑΛΛΑΞΕΙΣ ΜΕ ΤΟ ΧΕΡΙ: παράγεται από το tools/glossa-past/build.py (λύσεις στο meta.py)\n'
       f'// Πραγματικά θέματα Γλώσσας Προτύπων Γυμνασίων 2020–2026: {len(TEXTS)} κείμενα, {len(QS)} ερωτήσεις.\n'
       '// Κάθε ερώτηση έχει tid → κείμενο. Το passage μπαίνει στο φόρτωμα, για να μην επαναλαμβάνεται το κείμενο.\n'
       'const PAST_L_TEXTS = ' + json.dumps({t['id']: t for t in TEXTS}, ensure_ascii=False) + ';\n'
       'const PAST_L = ' + json.dumps(QS, ensure_ascii=False, indent=0).replace('\n{', '{') + '.map(q => { const t = PAST_L_TEXTS[q.tid]; q.passage = { id: t.id, title: t.title, kind: \'Εξετάσεις \' + t.year, body: t.src ? t.body.concat(\'Πηγή: \' + t.src) : t.body }; return q; });\n'
       'if (typeof module !== \'undefined\') module.exports = { PAST_L, PAST_L_TEXTS };\n')
open(f'{ROOT}/js/glossa-past.js', 'w').write(out)
print('texts', len(TEXTS), 'questions', len(QS), {c: sum(q['cat'] == c for q in QS) for c in CAT.values()})
