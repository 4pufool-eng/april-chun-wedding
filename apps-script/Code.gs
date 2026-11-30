/**
 * April & Chun — RSVP receiver (Google Apps Script)
 *
 * Saves RSVPs from the website into this Google Sheet, prevents duplicates,
 * blocks spreadsheet formula injection and emails the organiser.
 *
 * Setup (see README → "Phase 4"):
 *   1. Paste this file into Extensions → Apps Script of your RSVP Google Sheet.
 *   2. Project Settings → Script properties → add:
 *        SHARED_SECRET     (required) same value as RSVP_SHARED_SECRET in Vercel
 *        ORGANISER_EMAIL   (optional) who gets an email for every RSVP
 *        SEND_GUEST_EMAIL  (optional) "false" to stop confirmation emails to guests
 *   3. Run the "setup" function once (approve permissions).
 *   4. Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 */

var SHEET_NAME = 'RSVPs';
var SUMMARY_NAME = 'Summary';
var TIME_ZONE = 'Asia/Kuala_Lumpur';
var HEADERS = [
  'Timestamp', 'Guest Name', 'Email', 'Phone', 'Attendance Status', 'Number of Guests',
  'Additional Guest Names', 'Main Course', 'Oven Baked Norwegian Fjord Trout (qty)', '12 Hours Braised Short Ribs (qty)',
  'Dietary Requirements', 'Message', 'Submission ID', 'Last Updated'
];
var COL = { timestamp: 1, name: 2, email: 3, submissionId: 13, updated: 14 };
var MEALS = { trout: 'Oven Baked Norwegian Fjord Trout', ribs: '12 Hours Braised Short Ribs' };
var MAX_GUESTS = 1;

/** Run once from the editor. Creates the RSVPs and Summary tabs. */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone(TIME_ZONE);

  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#4A0E10').setFontColor('#FFFFFF');
  sheet.setFrozenRows(1);
  sheet.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.getRange('N:N').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  sheet.getRange('F:F').setNumberFormat('0');
  sheet.getRange('I:J').setNumberFormat('0');

  var sum = ss.getSheetByName(SUMMARY_NAME) || ss.insertSheet(SUMMARY_NAME);
  sum.clear();
  var r = SHEET_NAME + '!';
  sum.getRange('A1:B7').setValues([
    ['Totals', ''],
    ['Confirmed attendees (incl. additional guests)', '=SUMIF(' + r + 'E:E,"Attending",' + r + 'F:F)'],
    ['Attending responses', '=COUNTIF(' + r + 'E:E,"Attending")'],
    ['Declined responses', '=COUNTIF(' + r + 'E:E,"Not attending")'],
    ['Total responses', '=COUNTA(' + r + 'B2:B)'],
    ['Oven Baked Norwegian Fjord Trout', '=SUM(' + r + 'I2:I)'],
    ['12 Hours Braised Short Ribs', '=SUM(' + r + 'J2:J)']
  ]);
  sum.getRange('A1').setFontWeight('bold');
  sum.autoResizeColumn(1);

  // Who chose which main course (updates automatically as RSVPs arrive).
  sum.getRange('D1:E1').setValues([[MEALS.trout, MEALS.ribs]]).setFontWeight('bold').setBackground('#4A0E10').setFontColor('#FFFFFF');
  sum.getRange('D2').setFormula('=IFERROR(SORT(FILTER(' + r + 'B2:B, ' + r + 'I2:I>0)), "No one yet")');
  sum.getRange('E2').setFormula('=IFERROR(SORT(FILTER(' + r + 'B2:B, ' + r + 'J2:J>0)), "No one yet")');
  sum.setColumnWidth(4, 260);
  sum.setColumnWidth(5, 260);

  if (!PropertiesService.getScriptProperties().getProperty('SHARED_SECRET')) {
    throw new Error('Sheets are ready. Now add SHARED_SECRET in Project Settings → Script properties.');
  }
}

/** Opening the Web app URL in a browser just shows that it is running. */
function doGet() {
  return json_({ ok: true, service: 'rsvp', message: 'RSVP receiver is running.' });
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!checkSecret_(body.secret)) return json_({ ok: false, error: 'unauthorized' });

    if (body.action === 'lookup') return json_(lookup_(String(body.email || '').trim().toLowerCase()));
    if (body.action === 'submit') return json_(submit_(body));
    return json_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: 'server_error' });
  }
}

/* ---------- actions ---------- */

function lookup_(email) {
  if (!isEmail_(email)) return { ok: true, exists: false };
  var row = findRow_(COL.email, email);
  if (!row) return { ok: true, exists: false };
  var sheet = getSheet_();
  var when = sheet.getRange(row, COL.updated).getValue() || sheet.getRange(row, COL.timestamp).getValue();
  return { ok: true, exists: true, submittedAt: when ? Utilities.formatDate(new Date(when), TIME_ZONE, 'd MMMM yyyy') : null };
}

function submit_(body) {
  var id = String(body.submissionId || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, error: 'invalid_submission_id' };

  var d = validate_(body.data || {});
  if (d.error) return { ok: false, error: d.error };

  var lock = LockService.getScriptLock();
  lock.waitLock(20000); // one write at a time, so two taps can't create two rows
  try {
    var sheet = getSheet_();
    var now = new Date();

    // Same submission sent twice (e.g. a retry) → already saved, do nothing.
    if (findRow_(COL.submissionId, id)) {
      return { ok: true, status: 'duplicate', submittedAt: now.toISOString() };
    }

    var mealCounts = { trout: 0, ribs: 0 };
    d.meals.forEach(function (m) { mealCounts[m] += 1; });
    var mealText = d.meals.length === 1 ? MEALS[d.meals[0]] : d.meals.map(function (m, i) { return (i === 0 ? d.name : (d.guestNames[i - 1] || 'Guest ' + (i + 1))) + ': ' + MEALS[m]; }).join('; ');

    var values = [
      now,
      safe_(d.name),
      safe_(d.email),
      safe_(d.phone),
      d.attendance === 'accept' ? 'Attending' : 'Not attending',
      d.attendance === 'accept' ? d.guestCount : 0,
      safe_(d.guestNames.join(', ')),
      safe_(mealText),
      mealCounts.trout,
      mealCounts.ribs,
      safe_(d.dietary),
      safe_(d.message),
      id,
      now
    ];

    var existing = findRow_(COL.email, d.email);
    var status;
    if (existing) {
      values[0] = sheet.getRange(existing, COL.timestamp).getValue(); // keep the original timestamp
      sheet.getRange(existing, 1, 1, values.length).setValues([values]);
      status = 'updated';
    } else {
      sheet.appendRow(values);
      status = 'created';
    }
    SpreadsheetApp.flush();

    notify_(d, status, mealText);
    return { ok: true, status: status, submittedAt: now.toISOString() };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- validation & safety ---------- */

function validate_(x) {
  var d = {
    name: clean_(x.name, 80),
    email: clean_(x.email, 120).toLowerCase(),
    phone: clean_(x.phone, 30),
    attendance: x.attendance,
    guestCount: 0,
    guestNames: [],
    meals: [],
    dietary: clean_(x.dietary, 200),
    message: String(x.message || '').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim().slice(0, 500)
  };
  if (d.name.length < 2) return { error: 'invalid_name' };
  if (!isEmail_(d.email)) return { error: 'invalid_email' };
  if (d.phone && !/^[+()\d\s-]{6,30}$/.test(d.phone)) return { error: 'invalid_phone' };
  if (d.attendance !== 'accept' && d.attendance !== 'decline') return { error: 'invalid_attendance' };
  if (d.attendance === 'accept') {
    var n = parseInt(x.guestCount, 10);
    if (!(n >= 1 && n <= MAX_GUESTS)) return { error: 'invalid_guest_count' };
    d.guestCount = n;
    var meals = Array.isArray(x.meals) ? x.meals : [];
    var names = Array.isArray(x.guestNames) ? x.guestNames : [];
    for (var i = 0; i < n; i++) {
      if (!MEALS[meals[i]]) return { error: 'invalid_meal' };
      d.meals.push(meals[i]);
      if (i > 0) {
        var gn = clean_(names[i - 1], 80); // optional
        if (gn) d.guestNames.push(gn);
      }
    }
  }
  return d;
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
function isEmail_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }

/** Stops "formula injection": text starting with = + - @ would otherwise run as a formula. */
function safe_(v) {
  var s = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function checkSecret_(given) {
  var expected = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET') || '';
  given = String(given || '');
  if (!expected || given.length !== expected.length) return false;
  var diff = 0;
  for (var i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/* ---------- helpers ---------- */

function getSheet_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Run setup() first.');
  return sheet;
}

function findRow_(col, value) {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  if (last < 2) return 0;
  var found = sheet.getRange(2, col, last - 1, 1).createTextFinder(String(value)).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}

function notify_(d, status, mealText) {
  var props = PropertiesService.getScriptProperties();
  var attending = d.attendance === 'accept';
  var lines = [
    'Name: ' + d.name,
    'Email: ' + d.email,
    'Phone: ' + (d.phone || '—'),
    'Attendance: ' + (attending ? 'Attending' : 'Not attending'),
    attending ? 'Number of guests: ' + d.guestCount : '',
    attending && d.guestNames.length ? 'Additional guests: ' + d.guestNames.join(', ') : '',
    attending ? 'Meals: ' + mealText : '',
    'Dietary: ' + (d.dietary || '—'),
    'Message: ' + (d.message || '—')
  ].filter(String).join('\n');

  try {
    var organiser = props.getProperty('ORGANISER_EMAIL');
    if (organiser) {
      MailApp.sendEmail(organiser,
        'RSVP ' + (status === 'updated' ? 'updated' : 'received') + ': ' + d.name + ' — ' + (attending ? 'Attending (' + d.guestCount + ')' : 'Not attending'),
        lines + '\n\nOpen the sheet: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl());
    }
  } catch (err) { console.error('Organiser email failed', err); }

  try {
    if (props.getProperty('SEND_GUEST_EMAIL') !== 'false') {
      MailApp.sendEmail(d.email,
        'Your RSVP for the wedding of April & Chun',
        'Dear ' + d.name + ',\n\nThank you for your reply. Here is what we received:\n\n' + lines +
        '\n\nNeed to change something? Submit the form again with the same email address and we will update your RSVP.\n\nApril & Chun',
        { name: 'April & Chun' });
    }
  } catch (err) { console.error('Guest email failed', err); }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
