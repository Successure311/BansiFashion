/**
 * Anokhi Fabrics — Google Sheets backend.
 *
 * SETUP:
 * 1. Create a new Google Sheet.
 * 2. Extensions > Apps Script — delete the boilerplate, paste this whole file in.
 * 3. Save. Select "seedQualityMaster" in the function dropdown, click Run
 *    (approve permissions when asked). This creates the Inward, Outward and
 *    QualityMaster tabs and fills QualityMaster with the starting qualities.
 * 4. Deploy > New deployment > Web app.
 *      Execute as: Me
 *      Who has access: Anyone
 * 5. Copy the deployment URL (ends in /exec) into src/config.js as WEBAPP_URL.
 *
 * If you edit this file later, redeploy via:
 * Deploy > Manage deployments > Edit (pencil) > New version > Deploy.
 * The /exec URL stays the same, so the app never needs to change.
 */

var SCHEMA = {
  Inward: ['Date', 'QualityName', 'ColourNo', 'Meter', 'Remarks'],
  Outward: ['Date', 'QualityName', 'ColourNo', 'Meter', 'ChallanNo'],
  QualityMaster: ['QualityName', 'RangeStart', 'RangeEnd']
};

function getSheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    var headers = SCHEMA[name];
    if (headers) sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sh;
}

var DATE_FORMAT = 'dd-mm-yyyy';

function tz_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
}

// Accepts a Date, 'yyyy-MM-dd', 'dd-MM-yyyy' or 'dd/MM/yyyy' text. Returns a Date or null.
function toDate_(v) {
  if (v instanceof Date) return v;
  var m = String(v || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  var y, mo, d;
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else {
    m = String(v || '').trim().match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
    if (!m) return null;
    d = +m[1]; mo = +m[2]; y = +m[3];
  }
  return Utilities.parseDate(y + '-' + mo + '-' + d, tz_(), 'yyyy-M-d');
}

// Typed table columns refuse number formats (their own column format applies); ignore that.
function setDateFormat_(range) {
  try { range.setNumberFormat(DATE_FORMAT); } catch (e) { /* typed column */ }
}

// Day number Sheets uses internally for a date (days since 1899-12-30).
function serial_(d) {
  var p = Utilities.formatDate(d, tz_(), 'yyyy-M-d').split('-');
  return (Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.UTC(1899, 11, 30)) / 86400000;
}

// Write a one-column block of dates. Typed table columns can refuse Date objects
// (they try to change the cell format), so fall back to plain day numbers, which
// the column's own date type then displays.
function writeDates_(range, values) {
  try {
    range.setValues(values);
  } catch (e) {
    range.setValues(values.map(function (r) {
      return [r[0] instanceof Date ? serial_(r[0]) : r[0]];
    }));
  }
}

// Sort a tab by Date, oldest first (stable, header row untouched).
function sortByDate_(sh) {
  var last = sh.getLastRow();
  if (last < 3) return;
  // Sorted in code (range.sort() is refused on typed table columns).
  var range = sh.getRange(2, 1, last - 1, sh.getLastColumn());
  var vals = range.getValues();
  var keyed = vals.map(function (row, i) {
    var d = toDate_(row[0]);
    return { row: row, i: i, t: d ? d.getTime() : Infinity };
  });
  keyed.sort(function (a, b) { return a.t - b.t || a.i - b.i; });
  // Table columns refuse rewritten values, so reorder by MOVING whole rows instead.
  var order = keyed.map(function (k) { return k.i; }); // wanted order of original row ids
  var cur = vals.map(function (_, i) { return i; });   // ids as currently on the sheet
  for (var pos = 0; pos < order.length; pos++) {
    if (cur[pos] === order[pos]) continue;
    var from = cur.indexOf(order[pos], pos);
    sh.moveRows(sh.getRange(from + 2, 1, 1, 1), pos + 2);
    cur.splice(pos, 0, cur.splice(from, 1)[0]);
  }
}

function readSheet_(name) {
  var sh = getSheet_(name);
  var values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (row.join('') === '') continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      var v = row[c];
      if (v instanceof Date) {
        v = Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
      }
      obj[headers[c]] = v;
    }
    rows.push(obj);
  }
  return rows;
}

function appendRow_(name, rowObj) {
  var sh = getSheet_(name);
  var headers = SCHEMA[name];
  var dateCol = headers.indexOf('Date');
  var values = headers.map(function (h) { return rowObj[h] !== undefined ? rowObj[h] : ''; });
  var newDate = null;
  if (dateCol !== -1) {
    newDate = toDate_(values[dateCol]);
    if (newDate) values[dateCol] = '';
  }
  var prevDate = null;
  if (newDate && sh.getLastRow() > 1) prevDate = toDate_(sh.getRange(sh.getLastRow(), dateCol + 1).getValue());
  sh.appendRow(values);
  if (dateCol !== -1) {
    if (newDate) writeDates_(sh.getRange(sh.getLastRow(), dateCol + 1, 1, 1), [[newDate]]);
    // No per-row number format: typed columns refuse it (even at flush time); the column's own date format applies.
    // Keep oldest -> newest: only re-sort when the new row is older than the one above it.
    if (newDate && prevDate && newDate.getTime() < prevDate.getTime()) {
      try { sortByDate_(sh); } catch (e) { /* entry is saved; sorting is best effort */ }
    }
  }
}

// True if an entry with the same quality, colour and meter is among the last few rows.
function rowSaved_(sh, name, rowObj) {
  var last = sh.getLastRow();
  if (last < 2) return false;
  var n = Math.min(5, last - 1);
  var vals = sh.getRange(last - n + 1, 1, n, 4).getValues();
  for (var i = vals.length - 1; i >= 0; i--) {
    if (String(vals[i][1]).trim() === String(rowObj.QualityName).trim() &&
        String(vals[i][2]).trim() === String(rowObj.ColourNo).trim() &&
        parseFloat(vals[i][3]) === parseFloat(rowObj.Meter)) return true;
  }
  return false;
}

function upsertRow_(name, rowObj, keyColumn) {
  var sh = getSheet_(name);
  var headers = SCHEMA[name];
  var keyIdx = headers.indexOf(keyColumn);
  if (keyIdx === -1) return appendRow_(name, rowObj);
  var values = sh.getDataRange().getValues();
  var keyValue = String(rowObj[keyColumn] || '').trim().toLowerCase();
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][keyIdx] || '').trim().toLowerCase() === keyValue) {
      for (var c = 0; c < headers.length; c++) {
        if (rowObj[headers[c]] !== undefined) {
          sh.getRange(i + 1, c + 1).setValue(rowObj[headers[c]]);
        }
      }
      return;
    }
  }
  appendRow_(name, rowObj);
}

// Pre-added totals per quality + colour. Tiny payload, and cached so most
// reads skip opening the spreadsheet at all. Cleared on every write.
var SUMMARY_CACHE_KEY = 'summary_v1';
var SUMMARY_CACHE_SECONDS = 30;

// Totals per quality + colour. With byDay=true each row also carries its Date
// (yyyy-MM-dd) so the app can filter by date range without asking the server again.
function buildSummary_(byDay) {
  var totals = {};
  var tz = tz_();
  ['Inward', 'Outward'].forEach(function (name) {
    var sh = getSheet_(name);
    var last = sh.getLastRow();
    if (last < 2) return;
    // Columns A..D = Date, QualityName, ColourNo, Meter (see SCHEMA).
    var values = sh.getRange(2, 1, last - 1, 4).getValues();
    for (var i = 0; i < values.length; i++) {
      var q = String(values[i][1]).trim();
      if (!q) continue;
      var c = String(values[i][2]).trim();
      if (/^APC(\s|$)/i.test(c)) c = c.toUpperCase();
      var day = '';
      if (byDay) {
        var d = values[i][0];
        var dd = toDate_(d);
        day = dd ? Utilities.formatDate(dd, tz, 'yyyy-MM-dd') : String(d).trim().slice(0, 10);
      }
      var key = day + '|' + q + '|' + c;
      var t = totals[key] || (totals[key] = { QualityName: q, ColourNo: c, Inward: 0, Outward: 0 });
      if (byDay) t.Date = day;
      t[name] += parseFloat(values[i][3]) || 0;
    }
  });
  return Object.keys(totals).map(function (k) { return totals[k]; });
}

function summaryJson_(fresh) {
  var cache = CacheService.getScriptCache();
  if (!fresh) {
    var hit = cache.get(SUMMARY_CACHE_KEY);
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
  }
  var text = JSON.stringify(buildSummary_(false));
  try { cache.put(SUMMARY_CACHE_KEY, text, SUMMARY_CACHE_SECONDS); } catch (e) { /* too big to cache */ }
  return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

var SCRIPT_VERSION = 'v6-apc-caps';

function doGet(e) {
  try {
    var params = e.parameter;
    if (params.version) return json_({ version: SCRIPT_VERSION });
    if (params.daily) return json_(buildSummary_(true));
    if (params.summary) return summaryJson_(params.fresh === '1');
    if (params.sheets) {
      var names = params.sheets.split(',');
      var out = {};
      names.forEach(function (n) { out[n] = readSheet_(n); });
      return json_(out);
    }
    if (params.sheet) {
      return json_(readSheet_(params.sheet));
    }
    return json_({ error: 'Missing sheet or sheets parameter' });
  } catch (err) {
    return json_({ error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    return json_({ error: 'Server busy, try again.', retryable: true });
  }
  try {
    var body = JSON.parse(e.postData.contents);
    if (body.action === 'replace_quality') {
      replaceQuality_(body.oldName || body.name, body.name, body.ranges);
      SpreadsheetApp.flush();
      CacheService.getScriptCache().remove(SUMMARY_CACHE_KEY);
      return json_({ ok: true });
    }
    if (!body.sheet || !SCHEMA[body.sheet]) {
      return json_({ error: 'Unknown sheet: ' + body.sheet });
    }
    var sheetObj = getSheet_(body.sheet);
    var rowsBefore = sheetObj.getLastRow();
    var warning = '';
    try {
      if (body.action === 'upsert') {
        upsertRow_(body.sheet, body.row, body.key_column);
      } else {
        appendRow_(body.sheet, body.row);
      }
    } catch (stepErr) {
      // Typed table columns can throw on a formatting step AFTER the row was written.
      // If the row is in the sheet, the entry is saved: report success, not an error.
      if (/typed column/i.test(String(stepErr)) ||
          (body.action !== 'upsert' && (sheetObj.getLastRow() > rowsBefore || rowSaved_(sheetObj, body.sheet, body.row)))) {
        warning = String(stepErr);
      } else {
        throw stepErr;
      }
    }
    try { SpreadsheetApp.flush(); } catch (flushErr) { warning = warning || String(flushErr); }
    CacheService.getScriptCache().remove(SUMMARY_CACHE_KEY);
    return json_(warning ? { ok: true, warning: warning } : { ok: true });
  } catch (err) {
    return json_({ error: String(err), retryable: true });
  } finally {
    lock.releaseLock();
  }
}

// Replace ALL colour ranges of one quality (the pencil / edit box in the app), and
// optionally rename it. Existing rows of the quality are overwritten in place,
// extra rows are added and surplus old rows deleted. No ranges = one row with
// blank ranges. On a rename, the quality name on every past Inward / Outward
// entry is updated too, so nothing is left under the old name.
function replaceQuality_(oldName, newName, ranges) {
  var sh = getSheet_('QualityMaster');
  var values = sh.getDataRange().getValues();
  var oldKey = String(oldName).trim().toLowerCase();
  var newKey = String(newName).trim().toLowerCase();
  var rowNums = []; // 1-based sheet rows holding this quality
  for (var i = 1; i < values.length; i++) {
    var rowKey = String(values[i][0] || '').trim().toLowerCase();
    if (rowKey === oldKey) rowNums.push(i + 1);
    else if (rowKey === newKey && newKey !== oldKey) throw new Error('A quality named "' + newName + '" already exists.');
  }
  var wanted = ranges && ranges.length ? ranges : [{ start: '', end: '' }];
  for (var k = 0; k < wanted.length; k++) {
    if (k < rowNums.length) {
      sh.getRange(rowNums[k], 1, 1, 3).setValues([[newName, wanted[k].start, wanted[k].end]]);
    } else {
      sh.appendRow([newName, wanted[k].start, wanted[k].end]);
    }
  }
  for (var d = rowNums.length - 1; d >= wanted.length; d--) sh.deleteRow(rowNums[d]);

  if (String(oldName).trim() !== String(newName).trim()) {
    ['Inward', 'Outward'].forEach(function (name) {
      var es = getSheet_(name);
      var last = es.getLastRow();
      if (last < 2) return;
      var range = es.getRange(2, 2, last - 1, 1); // column B = QualityName
      var col = range.getValues();
      var changed = false;
      for (var r = 0; r < col.length; r++) {
        if (String(col[r][0]).trim().toLowerCase() === oldKey) {
          col[r][0] = newName;
          changed = true;
        }
      }
      if (changed) range.setValues(col);
    });
  }
}

// Run ONCE from the Apps Script editor to create tabs + seed default qualities.
function seedQualityMaster() {
  var defaults = [
    ['PURE MUL CHANDERI 56"', 201, 319],
    ['SIYA SILK 56"', 1, 101],
    ['MUL CRUSH 56"', 1901, 1939],
    ['BANARAS MUL CHIFFON 44"', 1501, 1528],
    ['MUL LINEN 56"', 901, 924],
    ['FLORENCE CRUSH SATIN 56"', 801, 824]
  ];
  getSheet_('Inward');
  getSheet_('Outward');
  defaults.forEach(function (d) {
    upsertRow_('QualityMaster', { QualityName: d[0], RangeStart: d[1], RangeEnd: d[2] }, 'QualityName');
  });
}

// Run ONCE from the Apps Script editor after redeploying: renames the old
// "LotNo" header in the Inward tab to "Remarks". Existing rows are kept.
function renameLotNoToRemarks() {
  var sh = getSheet_('Inward');
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var i = headers.indexOf('LotNo');
  if (i !== -1) sh.getRange(1, i + 1).setValue('Remarks');
}

// Run ONCE from the Apps Script editor: makes every existing "APC ..." colour in
// Inward / Outward capital letters (e.g. "APC black" -> "APC BLACK").
function uppercaseApc() {
  ['Inward', 'Outward'].forEach(function (name) {
    var sh = getSheet_(name);
    var last = sh.getLastRow();
    if (last < 2) return;
    var range = sh.getRange(2, 3, last - 1, 1); // column C = ColourNo
    var vals = range.getValues();
    var changed = 0;
    for (var i = 0; i < vals.length; i++) {
      var v = vals[i][0];
      if (typeof v === 'string' && /^APC(\s|$)/i.test(v.trim()) && v !== v.trim().toUpperCase()) {
        var up = v.trim().toUpperCase();
        try { sh.getRange(i + 2, 3).setValue(up); changed++; }
        catch (e) { Logger.log(name + ' row ' + (i + 2) + ': ' + e); }
      }
    }
    Logger.log(name + ': ' + changed + ' APC colours made capital.');
  });
  CacheService.getScriptCache().remove(SUMMARY_CACHE_KEY);
}

// Run ONCE from the Apps Script editor: converts every existing Inward / Outward
// date (text or real date) to a real date shown as dd-mm-yyyy, then sorts oldest -> newest.
function formatAndSortDates() {
  ['Inward', 'Outward'].forEach(function (name) {
    var sh = getSheet_(name);
    var last = sh.getLastRow();
    if (last < 2) return;
    var range = sh.getRange(2, 1, last - 1, 1);
    var vals = range.getValues();
    for (var i = 0; i < vals.length; i++) {
      var d = toDate_(vals[i][0]);
      if (d) vals[i][0] = d;
    }
    writeDates_(range, vals);
    setDateFormat_(sh.getRange(2, 1, sh.getMaxRows() - 1, 1));
    try { sortByDate_(sh); } catch (e) { Logger.log(name + ': dates converted, but sorting failed: ' + e); }
  });
  CacheService.getScriptCache().remove(SUMMARY_CACHE_KEY);
}
