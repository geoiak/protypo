// Ρυθμίσεις: συμπληρώνονται αφού στηθεί το Google Apps Script
const CONFIG = {
  SHEET_URL: 'https://script.google.com/macros/s/AKfycbwzUxp7l-Tn4A2WCO3BpcNSY-SK7Kq1X2pKThUqlwQmK4qU4fpFzEPKbnbAgZ5PuAz0wQ/exec',        // URL του Apps Script web app (…/exec)
  KEY: 'Mpikame-EdWgia',      // ίδιο μυστικό κλειδί με το Apps Script
  EXAM_DATE: '2027-04-24',// εκτίμηση — αλλάζει όταν βγει η προκήρυξη
  EXAM_MINUTES: 150,      // πραγματική διάρκεια εξέτασης (40 ερωτήσεις)
  DIAG_MINUTES: 60,       // κάθε διαγνωστικό τεστ
  // Κλιμάκωση διαρκείας διαγωνισμάτων: από ποια μέρα ισχύει κάθε στάδιο.
  // Ο ρυθμός μένει ίδιος με τις εξετάσεις (150′ / 40 ερωτήσεις = 3,75′ ανά ερώτηση), άρα 60′ → 16 ερωτήσεις.
  // Ανεβαίνει μόνο ένα στάδιο τη φορά: το 90′ ανοίγει αφού γίνει ένα 60′ κ.ο.κ.
  STAGES: [
    { from: '2026-01-01', min: 60 },
    { from: '2027-03-01', min: 90 },
    { from: '2027-03-22', min: 120 },
    { from: '2027-04-09', min: 150 }
  ]
};
