// Google Apps Script: δέχεται αποτελέσματα από την εφαρμογή και τα γράφει στο Sheet.
// Στήσιμο: Sheet → Επεκτάσεις → Apps Script → επικόλληση → Ανάπτυξη → Νέα ανάπτυξη →
//   Τύπος: Εφαρμογή ιστού · Εκτέλεση ως: Εγώ · Πρόσβαση: Οποιοσδήποτε → αντιγραφή URL (/exec) στο js/config.js
const SECRET = 'change-me'; // ίδιο με CONFIG.KEY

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
  const rows = (data.rows || []).map(r => [new Date(r.ts), r.ts.slice(0, 10), r.mode, r.id, r.cat, r.level, r.ok, r.secs, r.source, r.question, data.student || '']);
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
  ensureSummary_(ss);
  return ContentService.createTextOutput('ok');
}

// Καρτέλα «Σύνοψη» με τύπους: ποσοστό ανά κατηγορία και δραστηριότητα ανά μέρα.
function ensureSummary_(ss) {
  if (ss.getSheetByName('Σύνοψη')) return;
  const s = ss.insertSheet('Σύνοψη', 0);
  s.getRange('A1').setValue('Ανά κατηγορία (εξάσκηση)').setFontWeight('bold');
  s.getRange('A2').setFormula("=QUERY(Answers!A:K,\"select E, count(G), avg(G), avg(H) where C <> 'theory' and C <> 'exam-score' and C <> 'diag-score' and E <> '' group by E label count(G) 'Ερωτήσεις', avg(G) 'Ποσοστό σωστών', avg(H) 'Δευτ./ερώτηση'\",1)");
  s.getRange('F1').setValue('Ανά ημέρα').setFontWeight('bold');
  s.getRange('F2').setFormula("=QUERY(Answers!A:K,\"select B, count(G), sum(G) where C <> 'theory' and C <> 'exam-score' and C <> 'diag-score' and B <> '' group by B order by B desc label count(G) 'Ερωτήσεις', sum(G) 'Σωστές'\",1)");
  s.getRange('J1').setValue('Διαγωνίσματα').setFontWeight('bold');
  s.getRange('J2').setFormula("=QUERY(Answers!A:K,\"select B, C, J where C = 'exam-score' or C = 'diag-score' order by B desc label J 'Βαθμός'\",1)");
  s.getRange('N1').setValue('Ανοίγματα θεωρίας').setFontWeight('bold');
  s.getRange('N2').setFormula("=QUERY(Answers!A:K,\"select E, count(A) where C = 'theory' group by E order by count(A) desc label count(A) 'Φορές'\",1)");
  s.getRange('C:C').setNumberFormat('0%');
}
