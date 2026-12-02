# Βγάζει σκελετό (κείμενα + ερωτήσεις) Γλώσσας από τα PDF των εξετάσεων. python3 parse.py <έτος> <txt -layout>
import re, sys, json
year, path = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else f'/tmp/claude-0/pdf/{year}.json'
raw = open(path, encoding='utf-8').read().translate(str.maketrans({'µ': 'μ', '∆': 'Δ', 'Ω': 'Ω', '\u00a0': ' '}))
lines = raw.split('\n')
W = max(len(l.rstrip()) for l in lines)
out = []
for l in lines:
    if re.search(r'^\s*ΜΑΘΗΜΑΤΙΚΑ\s*$|ΟΜΑΔΑ ΕΡΩΤΗΣΕΩΝ ΣΤΑ ΜΑΘ|Μάθημα: ΜΑΘΗΜΑΤΙΚΑ', l): break
    out.append(l)
SKIP = re.compile(r'Σελίδα \d|ΔΟΚΙΜΑΣΙΑ (ΕΙΣΑΓΩΓΗΣ|ΔΕΞΙΟΤΗΤΩΝ)|ΠΡΟΤΕΙΝΟΜΕΝΑ|ΝΕΟΕΛΛΗΝΙΚΗ ΓΛΩΣΣΑ\s*$|^\s*(Σάββατο|Κυριακή|Δευτέρα|Τρίτη|Τετάρτη|Πέμπτη|Παρασκευή) \d|ΟΜΑΔΑ ΕΡΩΤΗΣΕΩΝ|^Στις ερωτήσεις|^για την οποία|ερώτηση για την οποία|θα βαθμολογηθείτε|^\s*Ερωτήσεις\s*$')
texts, qs, cur, mode = [], [], None, None
for l in out:
    if SKIP.search(l) or not l.strip(): 
        if not l.strip() and mode == 'text' and cur['body'] and cur['body'][-1] != '': cur['body'].append('')
        continue
    s = l.strip()
    m = re.match(r'^(ΚΕΙΜΕΝΟ\s*[Α-Ω΄]*|Κείμενο\s*\d*\s*:?)\s*(.*)$', s)
    if m:
        cur = {'title': m.group(2).strip('«» '), 'body': [], 'src': []}; texts.append(cur); mode = 'text'; continue
    m = re.match(r'^0*(\d{1,2})\s*\.\s*(.*)$', s)
    if m and int(m.group(1)) <= 25 and (mode != 'text' or len(s) > 3):
        q = {'n': int(m.group(1)), 'text': len(texts), 'q': m.group(2), 'o': []}; qs.append(q); mode = 'q'; continue
    m = re.match(r'^([ΑΒΓΔΕ])\s*\.\s*(.*)$', s)
    if m and mode in ('q', 'o'):
        parts = re.split(r'\s+[ΒΓΔΕ]\s*\.\s+', s[2:].strip()) if re.search(r'\s[ΒΓΔΕ]\s*\.\s', s) else [m.group(2)]
        qs[-1]['o'].extend(p.strip() for p in parts); mode = 'o'; continue
    if mode == 'q': qs[-1]['q'] += ' ' + s
    elif mode == 'o': qs[-1]['o'][-1] += ' ' + s
    elif mode == 'text':
        if cur['title'] == '' and s.startswith('«'): cur['title'] = s.strip('«» '); continue
        if re.match(r'^(\[?Πηγή|\(απόσπασμα|Αθήνα|Ανθολογία|http)', s) or cur['src']: cur['src'].append(s); continue
        indent = len(l) - len(l.lstrip())
        if indent >= 4 and cur['body'] and cur['body'][-1] != '': cur['body'].append('')
        if cur['body'] and cur['body'][-1] != '': cur['body'][-1] += ' ' + s
        else:
            if cur['body'] and cur['body'][-1] == '': cur['body'].pop()
            cur['body'].append(s)
        if len(l.rstrip()) < 0.8 * W and re.search(r'[.!;:»…]$', s): cur['body'].append('')
for t in texts: t['body'] = [p for p in t['body'] if p]; t['src'] = ' '.join(t['src'])
json.dump({'year': int(year), 'texts': texts, 'qs': qs}, open(OUT, 'w'), ensure_ascii=False, indent=1)
print(year, 'texts', len(texts), [t['title'] for t in texts], 'qs', len(qs), [q['n'] for q in qs if len(q['o']) not in (4, 5)])
