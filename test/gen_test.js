const G = require('../js/generators.js');
let bad = 0, n = 0;
for (const c of G.cats) for (const lv of [1,2,3]) for (let i=0;i<400;i++) {
  let q; try { q = G.gen(c, lv); } catch(e){ console.log('THROW',c,lv,e.message); bad++; break; }
  n++;
  const want = lv===3?5:4; const txt = JSON.stringify(q);
  const errs = [];
  if (q.options.length !== want) errs.push('nopts '+q.options.length);
  if (!(q.answer>=0 && q.answer<q.options.length)) errs.push('answer idx');
  if (new Set(q.options).size !== q.options.length) errs.push('dup opts');
  if (/NaN|undefined|Infinity|null°/.test(txt.replace('"svg":null',''))) errs.push('bad token');
  if (q.options.some(o=>/^-/.test(o))) errs.push('negative');
  if (errs.length){ bad++; if (bad<15) console.log(c,lv,errs.join(','),q.q.slice(0,80),q.options); }
}
console.log('checked',n,'bad',bad);
for (const c of G.cats) for (const lv of [1,2,3]) { const q=G.gen(c,lv); console.log(`\n[${c} L${lv}] ${q.q}\n  ${q.options.map((o,i)=>(i===q.answer?'*':' ')+o).join(' | ')}\n  → ${q.solution}`); }
