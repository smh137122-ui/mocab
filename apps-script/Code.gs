/**
 * Mocab sync — stores your words and progress in this Google Sheet.
 *
 * Setup (once):
 *   1. In your Google Sheet: Extensions → Apps Script. Delete what's there and paste this file.
 *   2. Change SECRET below to a long phrase only you know (letters and numbers, 20+ characters).
 *   3. Deploy → New deployment → type "Web app".
 *        Execute as: Me      Who has access: Anyone
 *      Copy the Web app URL (ends with /exec).
 *   4. In Mocab: Me → Google Sheets sync → paste the URL and the same SECRET → Save and sync.
 *
 * After you change this code, use Deploy → Manage deployments → Edit → Version: New version,
 * so the same URL keeps working.
 *
 * Sheets it creates:
 *   Words   — one row per word (you can read and fix words here; don't reorder the columns)
 *   Profile — your XP, streak and settings as one JSON cell
 */
const SECRET = 'CHANGE-ME-to-a-long-random-phrase';

const WORD_COLS = ['id', 'course', 'lesson', 'word', 'meaning', 'def', 'example', 'created', 'updated', 'deleted',
  'stage', 'ease', 'interval', 'due', 'lapses', 'seen', 'correct', 'srv'];
const TEXT_COLS = { id: 1, course: 1, lesson: 1, word: 1, meaning: 1, def: 1, example: 1 };
const PROFILE_COLS = ['json', 'updated', 'srv'];

function doGet() {
  return out({ ok: true, app: 'mocab', note: 'Mocab sync is running. Use this link inside the app.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out({ error: 'Bad request' }); }
  if (!SECRET || SECRET.indexOf('CHANGE-ME') === 0) return out({ error: 'Set SECRET in the Apps Script code first' });
  if (!req || req.secret !== SECRET) return out({ error: 'bad_secret' });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const now = Date.now();
    const since = Number(req.since) || 0;

    // ---- words
    const sh = sheet_(ss, 'Words', WORD_COLS);
    const data = sh.getDataRange().getValues();
    const iUpd = WORD_COLS.indexOf('updated');
    const rowById = {};
    for (let r = 1; r < data.length; r++) rowById[String(data[r][0])] = r;
    let dirty = false;
    (req.words || []).forEach(function (w) {
      if (!w || !w.id) return;
      const r = rowById[String(w.id)];
      if (r !== undefined && Number(data[r][iUpd]) >= Number(w.updated || 0)) return;
      const row = WORD_COLS.map(function (c) {
        if (c === 'srv') return now;
        if (TEXT_COLS[c]) return String(w[c] == null ? '' : w[c]);
        const n = Number(w[c]);
        return isFinite(n) ? n : 0;
      });
      if (r === undefined) { rowById[String(w.id)] = data.length; data.push(row); } else data[r] = row;
      dirty = true;
    });
    if (dirty) {
      const values = data.map(function (row, i) {
        if (i === 0) return WORD_COLS;
        return row.map(function (v, j) {
          // a leading apostrophe keeps text as text (so "=..." or "1/2" are never turned into formulas or dates)
          return TEXT_COLS[WORD_COLS[j]] && v !== '' ? "'" + String(v) : v;
        });
      });
      sh.getRange(1, 1, values.length, WORD_COLS.length).setValues(values);
    }
    const words = [];
    for (let r = 1; r < data.length; r++) {
      if (Number(data[r][WORD_COLS.length - 1]) > since) {
        const o = {};
        WORD_COLS.forEach(function (c, j) { if (c !== 'srv') o[c] = TEXT_COLS[c] ? String(data[r][j]).replace(/^'/, '') : data[r][j]; });
        words.push(o);
      }
    }

    // ---- profile
    const ps = sheet_(ss, 'Profile', PROFILE_COLS);
    let stored = ps.getLastRow() >= 2 ? ps.getRange(2, 1, 1, 3).getValues()[0] : ['', 0, 0];
    if (req.profile && Number(req.profile.updated || 0) > Number(stored[1] || 0)) {
      stored = ["'" + JSON.stringify(req.profile), Number(req.profile.updated), now];
      ps.getRange(2, 1, 1, 3).setValues([stored]);
      stored[0] = stored[0].slice(1);
    }
    let profile = null;
    try { profile = stored[0] ? JSON.parse(String(stored[0]).replace(/^'/, '')) : null; } catch (err) { profile = null; }

    return out({ now: now, words: words, profile: profile });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Runs by itself when you type in the sheet. It marks edited rows as changed so the app picks them up,
 * and fills in the missing columns when you add a new word straight into the sheet
 * (type at least: course, lesson, word, meaning).
 */
function onEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  if (sh.getName() !== 'Words') return;
  const first = Math.max(2, e.range.getRow());
  const last = e.range.getRow() + e.range.getNumRows() - 1;
  if (last < first) return;
  const n = last - first + 1;
  const rng = sh.getRange(first, 1, n, WORD_COLS.length);
  const rows = rng.getValues();
  const t = Date.now();
  const col = function (c) { return WORD_COLS.indexOf(c); };
  const out2 = rows.map(function (row, i) {
    const word = String(row[col('word')]).trim(), meaning = String(row[col('meaning')]).trim();
    if (!word && !meaning && !row[col('id')]) return row;
    if (!row[col('id')]) {
      if (!word || !meaning) return row;
      row[col('id')] = 's' + t.toString(36) + i + Math.random().toString(36).slice(2, 6);
      row[col('created')] = t;
      if (!row[col('course')]) row[col('course')] = 'My Words';
      if (!row[col('lesson')]) row[col('lesson')] = 'From sheet';
      ['deleted', 'stage', 'interval', 'due', 'lapses', 'seen', 'correct'].forEach(function (c) { if (row[col(c)] === '') row[col(c)] = 0; });
      if (row[col('ease')] === '') row[col('ease')] = 2.5;
    }
    row[col('updated')] = t;
    row[col('srv')] = t;
    return row.map(function (v, j) { return TEXT_COLS[WORD_COLS[j]] && v !== '' ? "'" + String(v) : v; });
  });
  rng.setValues(out2);
}

function sheet_(ss, name, cols) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
