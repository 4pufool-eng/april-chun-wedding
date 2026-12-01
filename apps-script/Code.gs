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
        { name: 'April & Chun', htmlBody: guestEmailHtml_(d, status) });
    }
  } catch (err) { console.error('Guest email failed', err); }
}

/* ---------- guest confirmation email (HTML) ---------- */

var RSVP_DEADLINE = '31 December 2026';

/** Escapes guest-typed text so it can never break or inject into the email HTML. */
function esc_(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Builds the premium RSVP confirmation email. Optional rows are left out when empty. */
function guestEmailHtml_(d, status) {
  var attending = d.attendance === 'accept';
  var updated = status === 'updated';
  var C = { burgundy: '#4A0E10', wine: '#8C2A2E', cream: '#F6EDEA', paper: '#FBF8F6', card: '#FFFFFF',
            ink: '#231C1D', muted: '#7A7273', line: '#E4DCDA', blush: '#CDB8B8' };
  var serif = "'Instrument Serif', Georgia, 'Times New Roman', serif";
  var sans = "Urbanist, 'Helvetica Neue', Helvetica, Arial, sans-serif";
  var firstName = esc_(String(d.name || '').split(' ')[0] || d.name);

  var meals = [];
  if (attending) {
    for (var i = 0; i < d.meals.length; i++) {
      var who = i === 0 ? '' : (d.guestNames[i - 1] || 'Guest ' + (i + 1)) + ': ';
      meals.push(esc_(who + MEALS[d.meals[i]]));
    }
  }

  function row(label, value, opts) {
    if (value === '' || value == null) return '';
    opts = opts || {};
    return '' +
      '<tr><td class="em-line" style="padding:14px 0;border-bottom:1px solid ' + C.line + ';' + (opts.last ? 'border-bottom:0;' : '') + '">' +
        '<p class="em-label" style="margin:0 0 4px;font-family:' + sans + ';font-size:11px;line-height:14px;letter-spacing:0.18em;text-transform:uppercase;color:' + C.muted + ';">' + label + '</p>' +
        '<p class="em-ink" style="margin:0;font-family:' + (opts.serif ? serif : sans) + ';font-size:' + (opts.serif ? '20px' : '16px') + ';line-height:' + (opts.serif ? '26px' : '24px') + ';color:' + C.ink + ';' + (opts.italic ? 'font-style:italic;' : '') + '">' + value + '</p>' +
      '</td></tr>';
  }

  var rows = [
    row('Guest', esc_(d.name), { serif: true }),
    row('Email', esc_(d.email)),
    row('Phone', esc_(d.phone)),
    row('Attendance', attending ? 'Joyfully accepts' : 'Regretfully declines', { serif: true, italic: true }),
    attending ? row('Number of guests', esc_(d.guestCount)) : '',
    attending && d.guestNames.length ? row('Additional guests', esc_(d.guestNames.join(', '))) : '',
    attending ? row(meals.length > 1 ? 'Main courses' : 'Main course', meals.join('<br>')) : '',
    row('Dietary requirements', esc_(d.dietary)),
    row('Your message', d.message ? '&ldquo;' + esc_(d.message).replace(/\r?\n/g, '<br>') + '&rdquo;' : '', { serif: true, italic: true })
  ].filter(String);
  // Remove the divider under the last row.
  if (rows.length) rows[rows.length - 1] = rows[rows.length - 1].replace('border-bottom:1px solid ' + C.line + ';', '');

  var preheader = attending
    ? 'We can’t wait to celebrate with you. Here are your RSVP details.'
    : 'Thank you for letting us know. You’ll be dearly missed.';
  var eyebrow = updated ? 'RSVP UPDATED' : 'RSVP CONFIRMED';
  var headline = attending ? 'We can’t wait to celebrate with you' : 'You’ll be dearly missed';
  var intro = attending
    ? 'Dear ' + firstName + ',<br><br>Thank you for ' + (updated ? 'updating your reply' : 'your kind reply') + '. It means the world to us that you’ll be there as we begin this new chapter together. Your place at our celebration is confirmed, and we look forward to sharing the day with you.'
    : 'Dear ' + firstName + ',<br><br>Thank you for ' + (updated ? 'updating your reply' : 'letting us know') + '. We’re sorry you won’t be able to join us, but we’re so grateful for your love and warm wishes. You’ll be in our hearts on the day.';
  var closing = attending
    ? 'With love and gratitude, and see you soon,'
    : 'With love and gratitude,';
  var changeNote = attending
    ? 'Plans changed? Simply submit the form again with the same email address by <strong style="color:' + C.ink + ';" class="em-ink">' + RSVP_DEADLINE + '</strong> and we’ll update your reply.'
    : 'If your plans change, you’re always welcome to update your reply with the same email address by <strong style="color:' + C.ink + ';" class="em-ink">' + RSVP_DEADLINE + '</strong>.';

  return '' +
'<!DOCTYPE html>' +
'<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">' +
'<head>' +
'<meta charset="utf-8">' +
'<meta name="viewport" content="width=device-width, initial-scale=1">' +
'<meta name="x-apple-disable-message-reformatting">' +
'<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">' +
'<meta name="color-scheme" content="light dark">' +
'<meta name="supported-color-schemes" content="light dark">' +
'<title>Your RSVP for the wedding of April &amp; Chun</title>' +
'<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->' +
'<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Urbanist:wght@400;600;700&display=swap" rel="stylesheet">' +
'<style>' +
  'u + .body .gm-screen{background:#000;mix-blend-mode:screen;}' +
  'u + .body .gm-diff{background:#000;mix-blend-mode:difference;}' +
  ':root{color-scheme:light dark;supported-color-schemes:light dark;}' +
  'body{margin:0!important;padding:0!important;width:100%!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}' +
  'table{border-collapse:collapse;mso-table-lspace:0;mso-table-rspace:0;}' +
  'img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;}' +
  'a{text-decoration:none;}' +
  'a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important;}' +
  '@media screen and (max-width:620px){' +
    '.em-container{width:100%!important;}' +
    '.em-pad{padding-left:24px!important;padding-right:24px!important;}' +
    '.em-cardpad{padding-left:20px!important;padding-right:20px!important;}' +
    '.em-names{font-size:40px!important;line-height:44px!important;}' +
    '.em-headline{font-size:28px!important;line-height:34px!important;}' +
  '}' +
  /* Dark mode (Apple Mail, iOS Mail, Outlook for Mac/iOS) */
  '@media (prefers-color-scheme:dark){' +
    '.em-bg{background-color:#1A0A0B!important;}' +
    '.em-paper{background-color:#241314!important;}' +
    '.em-card{background-color:#2E1A1B!important;border-color:#4A3133!important;}' +
    '.em-ink,.em-ink strong{color:#F6EDEA!important;}' +
    '.em-label,.em-muted{color:#C9B6B6!important;}' +
    '.em-line{border-color:#4A3133!important;}' +
    '.em-accent{color:#E7B7B9!important;}' +
    '.em-rule{border-color:#6B3A3D!important;}' +
  '}' +
  /* Outlook.com dark mode */
  '[data-ogsc] .em-ink{color:#F6EDEA!important;}' +
  '[data-ogsc] .em-label,[data-ogsc] .em-muted{color:#C9B6B6!important;}' +
  '[data-ogsc] .em-accent{color:#E7B7B9!important;}' +
  '[data-ogsb] .em-bg{background-color:#1A0A0B!important;}' +
  '[data-ogsb] .em-paper{background-color:#241314!important;}' +
  '[data-ogsb] .em-card{background-color:#2E1A1B!important;}' +
'</style>' +
'</head>' +
'<body class="em-bg body" style="margin:0;padding:0;background-color:' + C.cream + ';"><u></u>' +
  // Preheader (inbox preview text)
  '<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:' + C.cream + ';opacity:0;">' + preheader + '&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>' +
  '<table role="presentation" class="em-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:' + C.cream + ';">' +
  '<tr><td align="center" style="padding:32px 12px;">' +
  '<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->' +
  '<table role="presentation" class="em-container" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;">' +

    // ---- Header: burgundy band with monogram and names ----
    '<tr><td align="center" bgcolor="' + C.burgundy + '" style="background-color:' + C.burgundy + ';background-image:linear-gradient(' + C.burgundy + ',' + C.burgundy + ');border-radius:18px 18px 0 0;padding:44px 32px 40px;" class="em-pad"><div class="gm-screen"><div class="gm-diff">' +
      '<p style="margin:0 0 22px;font-family:' + sans + ';font-size:10px;line-height:12px;font-weight:700;letter-spacing:0.3em;color:' + C.blush + ';">THE WEDDING OF</p>' +
      '<p class="em-names" style="margin:0 0 6px;font-family:' + serif + ';font-size:48px;line-height:52px;font-style:italic;font-weight:400;color:' + C.cream + ';">April &amp; Chun</p>' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin-top:14px;"><tr>' +
        '<td width="40" style="border-top:1px solid ' + C.blush + ';font-size:0;line-height:0;">&nbsp;</td>' +
        '<td style="padding:0 12px;font-family:' + sans + ';font-size:10px;line-height:12px;font-weight:700;letter-spacing:0.3em;color:' + C.cream + ';white-space:nowrap;">' + eyebrow + '</td>' +
        '<td width="40" style="border-top:1px solid ' + C.blush + ';font-size:0;line-height:0;">&nbsp;</td>' +
      '</tr></table>' +
    '</div></div></td></tr>' +

    // ---- Perforation (ticket tear line) ----
    '<tr><td bgcolor="' + C.burgundy + '" style="background-color:' + C.burgundy + ';background-image:linear-gradient(' + C.burgundy + ',' + C.burgundy + ');padding:0 24px;font-size:0;line-height:0;">' +
      '<div style="border-top:1.5px dashed ' + C.blush + ';opacity:0.6;height:0;line-height:0;font-size:0;">&nbsp;</div>' +
    '</td></tr>' +
    '<tr><td bgcolor="' + C.burgundy + '" style="background-color:' + C.burgundy + ';background-image:linear-gradient(' + C.burgundy + ',' + C.burgundy + ');height:14px;font-size:0;line-height:0;">&nbsp;</td></tr>' +

    // ---- Body ----
    '<tr><td class="em-paper em-pad" bgcolor="' + C.paper + '" style="background-color:' + C.paper + ';padding:44px 48px 12px;">' +
      '<h1 class="em-headline em-accent" style="margin:0 0 20px;font-family:' + serif + ';font-size:32px;line-height:38px;font-weight:400;font-style:italic;color:' + C.burgundy + ';text-align:center;">' + headline + '</h1>' +
      '<p class="em-ink" style="margin:0;font-family:' + sans + ';font-size:16px;line-height:26px;color:' + C.ink + ';">' + intro + '</p>' +
    '</td></tr>' +

    // ---- RSVP summary card ----
    '<tr><td class="em-paper em-pad" bgcolor="' + C.paper + '" style="background-color:' + C.paper + ';padding:28px 48px 8px;">' +
      '<table role="presentation" class="em-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;background-color:' + C.card + ';border:1px solid ' + C.line + ';border-radius:14px;">' +
        '<tr><td class="em-cardpad" style="padding:22px 28px 8px;">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
            '<td class="em-accent" style="font-family:' + sans + ';font-size:11px;line-height:14px;font-weight:700;letter-spacing:0.22em;color:' + C.burgundy + ';">YOUR RSVP</td>' +
            '<td align="right" class="em-muted" style="font-family:' + sans + ';font-size:11px;line-height:14px;letter-spacing:0.08em;color:' + C.muted + ';">' + (attending ? 'ATTENDING' : 'NOT ATTENDING') + '</td>' +
          '</tr></table>' +
        '</td></tr>' +
        '<tr><td class="em-cardpad" style="padding:0 28px 8px;">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' + rows.join('') + '</table>' +
        '</td></tr>' +
      '</table>' +
    '</td></tr>' +

    // ---- Change note + button ----
    '<tr><td class="em-paper em-pad" bgcolor="' + C.paper + '" align="center" style="background-color:' + C.paper + ';padding:24px 48px 8px;">' +
      '<p class="em-muted" style="margin:0;font-family:' + sans + ';font-size:14px;line-height:22px;color:' + C.muted + ';text-align:center;">' + changeNote + '</p>' +
    '</td></tr>' +

    // ---- Closing + signature ----
    '<tr><td class="em-paper em-pad" bgcolor="' + C.paper + '" align="center" style="background-color:' + C.paper + ';padding:36px 48px 44px;border-radius:0 0 18px 18px;">' +
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td class="em-rule" width="48" style="border-top:1px solid ' + C.blush + ';font-size:0;line-height:0;">&nbsp;</td></tr></table>' +
      '<p class="em-muted" style="margin:24px 0 8px;font-family:' + sans + ';font-size:15px;line-height:24px;color:' + C.muted + ';text-align:center;">' + closing + '</p>' +
      '<p class="em-accent" style="margin:0;font-family:' + serif + ';font-size:36px;line-height:42px;font-style:italic;color:' + C.burgundy + ';text-align:center;">April &amp; Chun</p>' +
    '</td></tr>' +

    // ---- Footer ----
    '<tr><td align="center" class="em-pad" style="padding:24px 48px 0;">' +
      '<p class="em-muted" style="margin:0;font-family:' + sans + ';font-size:12px;line-height:18px;color:' + C.muted + ';text-align:center;">You’re receiving this because you replied to April &amp; Chun’s wedding invitation with this email address.</p>' +
    '</td></tr>' +

  '</table>' +
  '<!--[if mso]></td></tr></table><![endif]-->' +
  '</td></tr></table>' +
'</body></html>';
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
