/* Mocab — personal vocabulary trainer.
   Plain JavaScript, no build step. Data lives in localStorage and, optionally,
   syncs to the owner's Google Sheet through a small Apps Script (see apps-script/Code.gs). */
'use strict';
(function () {
  // ======================================================================
  // helpers
  // ======================================================================
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const DAY = 864e5;
  const now = () => Date.now();
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (t = now()) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const startOfDay = (t = now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const addDays = (t, n) => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() + n); return d.getTime(); };
  const uid = () => now().toString(36) + Math.random().toString(36).slice(2, 8);
  const primary = (w) => String(w || '').split('/')[0].trim();
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`´]/g, "'").replace(/[^a-z0-9' -]/g, '').replace(/\s+/g, ' ').trim();
  const keyOf = (w) => norm(primary(w.word));
  const natCmp = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (arr) => { const a = arr.filter(Boolean); return a[Math.floor(Math.random() * a.length)]; };
  const plural = (n, w, p) => n + ' ' + (n === 1 ? w : (p || w + 's'));
  const fmt = (n) => Number(n || 0).toLocaleString('en-US');
  function lev(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, i) => i);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  function ago(t) {
    const s = (now() - t) / 1000;
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    return Math.floor(s / 86400) + ' d ago';
  }
  function hl(example, word) {
    const e = esc(example); const k = esc(primary(word));
    if (!k) return e;
    const re = new RegExp('(' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + "[a-z']*)", 'ig');
    return e.replace(re, '<mark>$1</mark>');
  }

  const I = {
    x: '<svg viewBox="0 0 24 24"><path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6 10.6 12 5 6.4z"/></svg>',
    spk: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    flame: '<svg viewBox="0 0 24 24"><path d="M12 2c1.2 4.2 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.3 1.1-3.7 2.3-4.6-.1 2.1.9 3.4 2.2 3.4 0-3.4-1.2-6.6 1-9.8z"/></svg>',
    snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M4 6.5l16 11M20 6.5l-16 11M9 3.5 12 6l3-2.5M9 20.5l3-2.5 3 2.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M13 5.5 19.5 12 13 18.5l-1.4-1.4 4.1-4.1H4.5v-2h11.2l-4.1-4.1z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15.4 5.4 14 4l-8 8 8 8 1.4-1.4L8.8 12z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m9.5 16.2-4-4L4 13.6l5.5 5.5L20 8.6l-1.4-1.4z"/></svg>',
    review: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 1-7.7 10h2.1A6 6 0 1 0 8 7.6L10.4 10H4V3.6l2.6 2.6A8 8 0 0 1 12 4z"/></svg>',
    sprout: '<svg viewBox="0 0 24 24"><path d="M11 21v-7.1C6.9 13.6 4 10.6 4 6V5h1c3.6 0 6.3 1.8 7.4 4.6C13.6 6.9 16.2 5 20 5h1v1c0 4.4-2.8 7.4-8 7.9V21z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
    target: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm0 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path d="M7 10V7a5 5 0 0 1 10 0v3h1.5v11h-13V10zm2 0h6V7a3 3 0 0 0-6 0z"/></svg>',
    pen: '<svg viewBox="0 0 24 24"><path d="M4 16.5V20h3.5L18 9.5 14.5 6zM20.7 6.8a1 1 0 0 0 0-1.4l-2.1-2.1a1 1 0 0 0-1.4 0l-1.6 1.6 3.5 3.5z"/></svg>',
    trophy: '<svg viewBox="0 0 24 24"><path d="M7 3h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 16.9V19h4v2H7v-2h4v-2.1A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V5h4zm10 4v4a3 3 0 0 0 2-3V7zM5 7v1a3 3 0 0 0 2 3V7z"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 2 3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6z"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><path d="M7 2h2v2h6V2h2v2h3v17H4V4h3zm11 7H6v10h12zM8 11h3v3H8z"/></svg>',
    share: '<svg viewBox="0 0 24 24" style="width:20px;height:20px;fill:currentColor"><path d="M18 16a3 3 0 0 0-2.2 1l-7-3.6a3 3 0 0 0 0-1.8l7-3.6A3 3 0 1 0 15 6l-7 3.6a3 3 0 1 0 0 4.8l7 3.6A3 3 0 1 0 18 16z"/></svg>',
  };
  const LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="12" width="36" height="44" rx="9" fill="#4D74FF" transform="rotate(-12 28 34)"/><rect x="18" y="10" width="36" height="44" rx="9" fill="#FF6B3D" transform="rotate(8 36 32)"/><rect x="14" y="10" width="36" height="44" rx="9" fill="#FBFCFD"/><path d="M22 42V22h4.6l5.4 9 5.4-9H42v20h-4.4V30.2L32 39l-5.6-8.8V42z" fill="#1C2335"/><circle cx="46" cy="16" r="5" fill="#3EF2E0"/></svg>';

  // ======================================================================
  // state + storage
  // ======================================================================
  const KEY = 'mocab.v1';
  const COLORS = ['orange', 'blue', 'pink', 'cyan', 'sun', 'violet'];
  const LADDER = [0, 1, 3, 7, 16, 35];            // days until next review, by stage
  const PROG = ['stage', 'ease', 'interval', 'due', 'lapses', 'seen', 'correct'];
  const XP = { 'mc-fa': 10, 'mc-en': 10, tiles: 15, type: 20, listen: 20, speed: 8 };
  const MY = 'My Words';
  const DEFAULT_PROFILE = {
    xp: 0, streak: 0, best: 0, lastDay: '', freezes: 0, daily: {}, goal: 150, newPerDay: 10,
    newDay: '', newCount: 0, sound: true, haptics: true, autoplay: true, accent: 'en-US', input: 'auto',
    theme: 'system', focus: MY, badges: {}, maxCombo: 0, speedBest: 0, name: '', avatar: 0, since: 0,
    courses: [{ name: MY, color: 'orange' }, { name: 'American English File', color: 'blue' }],
    updated: 0,
  };
  const freshProfile = () => JSON.parse(JSON.stringify(DEFAULT_PROFILE));
  const S = { words: {}, profile: freshProfile(), sync: { url: '', secret: '', srv: 0, pushedAt: 0, lastOk: 0, err: '' }, cloud: { uid: '', pushedAt: 0 }, account: { uid: '', name: '', localOnly: false } };

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      S.words = d.v >= 2 ? unpackWords(d) : (d.words || {});
      S.profile = Object.assign(freshProfile(), d.profile || {});
      S.sync = Object.assign(S.sync, d.sync || {});
      S.cloud = Object.assign(S.cloud, d.cloud || {});
      S.account = Object.assign(S.account, d.account || {});
    } catch (e) { /* first run or blocked storage */ }
  }
  let saveTimer = 0;
  function save() { clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 120); }
  function saveNow() {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(packState())); }
    catch (e) { toast('Could not save on this device. Free some space or connect Google Sheets.'); }
  }
  // compact storage: words as arrays, course + lesson names stored once
  const WCOLS2 = ['id', 'word', 'meaning', 'def', 'example', 'created', 'updated', 'deleted', 'stage', 'ease', 'interval', 'due', 'lapses', 'seen', 'correct'];
  const WCOLS = WCOLS2.concat(['au']);
  function packState() {
    const groups = [], gi = new Map(), w = [];
    for (const x of Object.values(S.words)) {
      const g = x.course + '\u0000' + x.lesson;
      let i = gi.get(g); if (i == null) { i = groups.length; gi.set(g, i); groups.push([x.course, x.lesson]); }
      const row = WCOLS.map((c) => x[c]); row.push(i); w.push(row);
    }
    return { v: 3, groups, w, profile: S.profile, sync: S.sync, cloud: S.cloud, account: S.account };
  }
  function unpackWords(d) {
    const out = {}; const cols = d.v === 3 ? WCOLS : WCOLS2;
    for (const row of d.w || []) {
      const o = {}; cols.forEach((c, j) => { o[c] = row[j]; });
      if (o.au == null) o.au = '';
      const g = (d.groups || [])[row[cols.length]] || [MY, 'Lesson 1'];
      o.course = g[0]; o.lesson = g[1]; out[o.id] = o;
    }
    return out;
  }
  function touchProfile() { S.profile.updated = now(); save(); queueSync(); }
  function touchWord(w, t = now()) { w.updated = t; }

  // ======================================================================
  // model
  // ======================================================================
  const live = () => Object.values(S.words).filter((w) => !w.deleted);
  const siblings = (w) => { const k = keyOf(w); return live().filter((x) => keyOf(x) === k); };
  const distinctKeys = () => new Set(live().map(keyOf)).size;
  const learnedCount = () => new Set(live().filter((w) => w.stage >= 1).map(keyOf)).size;
  const masteredCount = () => new Set(live().filter((w) => w.stage >= 5).map(keyOf)).size;

  function courseList() {
    const p = S.profile; const names = new Set(p.courses.map((c) => c.name));
    for (const w of live()) {
      if (!names.has(w.course)) { p.courses.push({ name: w.course, color: COLORS[p.courses.length % COLORS.length] }); names.add(w.course); }
    }
    return p.courses;
  }
  const courseColor = (name) => { const c = S.profile.courses.find((x) => x.name === name); return c ? c.color : 'violet'; };
  function lessonsOf(course) {
    const map = new Map();
    for (const w of live()) if (w.course === course) { if (!map.has(w.lesson)) map.set(w.lesson, []); map.get(w.lesson).push(w); }
    return Array.from(map.entries()).sort((a, b) => natCmp(a[0], b[0]))
      .map(([name, words]) => ({ name, words: words.sort((a, b) => a.created - b.created) }));
  }
  function lessonInfo(ws) {
    const n = ws.length, learned = ws.filter((w) => w.stage >= 1).length;
    const mastery = n ? ws.reduce((s, w) => s + Math.min(5, w.stage), 0) / (n * 5) : 0;
    return { n, learned, mastery, done: n > 0 && learned === n, fresh: n - learned };
  }
  const anyLessonDone = () => S.profile.courses.some((c) => lessonsOf(c.name).some((l) => lessonInfo(l.words).done));
  function autoLesson(course) {
    const ls = lessonsOf(course);
    if (!ls.length) return 'Lesson 1';
    const autos = ls.filter((l) => /^Lesson \d+$/.test(l.name));
    if (course === MY || autos.length === ls.length) {
      if (!autos.length) return 'Lesson 1';
      const last = autos[autos.length - 1];
      return last.words.length < 10 ? last.name : 'Lesson ' + (parseInt(last.name.slice(7), 10) + 1);
    }
    return ls[ls.length - 1].name;
  }
  function makeWord(f) {
    const t = now();
    const w = { id: uid(), course: f.course, lesson: f.lesson, word: f.word.trim(), meaning: f.meaning.trim(),
      def: (f.def || '').trim(), example: (f.example || '').trim(), created: t, updated: t, deleted: 0,
      stage: 0, ease: 2.5, interval: 0, due: 0, lapses: 0, seen: 0, correct: 0 };
    const sib = live().filter((x) => keyOf(x) === keyOf(w)).sort((a, b) => b.stage - a.stage)[0];
    if (sib && sib.stage >= 1) for (const k of PROG) w[k] = sib[k];
    S.words[w.id] = w;
    return { w, sib };
  }
  const isDue = (w, t = now()) => w.stage >= 1 && w.due <= t;
  function dedupe(ws) { const seen = new Set(); return ws.filter((w) => { const k = keyOf(w); if (seen.has(k)) return false; seen.add(k); return true; }); }
  function dueList(course) {
    const t = now();
    let ws = live().filter((w) => isDue(w, t));
    if (course) ws = ws.filter((w) => w.course === course);
    return dedupe(ws.sort((a, b) => a.due - b.due));
  }
  function newList(course, lesson) {
    let ws = live().filter((w) => w.stage === 0);
    if (course) ws = ws.filter((w) => w.course === course);
    if (lesson != null) ws = ws.filter((w) => w.lesson === lesson);
    const order = courseList().map((c) => c.name); const f = S.profile.focus;
    ws.sort((a, b) => ((b.course === f) - (a.course === f)) || (order.indexOf(a.course) - order.indexOf(b.course)) || natCmp(a.lesson, b.lesson) || (a.created - b.created));
    return dedupe(ws);
  }
  function newLeftToday() { const p = S.profile; return Math.max(0, p.newPerDay - (p.newDay === dayKey() ? p.newCount : 0)); }
  function trickyList() {
    return dedupe(live().filter((w) => w.stage >= 1 && (w.lapses >= 2 || w.ease < 2.15)).sort((a, b) => a.ease - b.ease || b.lapses - a.lapses)).slice(0, 12);
  }
  function forecast() {
    const t0 = startOfDay(); const out = new Array(7).fill(0);
    for (const w of dedupe(live().filter((x) => x.stage >= 1))) {
      const d = Math.floor((startOfDay(w.due) - t0) / DAY + 0.01);
      if (d < 7) out[Math.max(0, d)] += 1;
    }
    return out;
  }

  // ======================================================================
  // spaced repetition
  // ======================================================================
  function grade(w, ok, t) {
    if (ok) {
      if (w.stage < 5) { w.stage += 1; w.interval = LADDER[w.stage]; }
      else w.interval = Math.round(Math.max(w.interval, LADDER[5]) * w.ease);
      w.ease = Math.min(3, w.ease + 0.05);
    } else {
      w.lapses += 1; w.ease = Math.max(1.3, w.ease - 0.2);
      w.stage = Math.max(1, w.stage - 2); w.interval = 1;
    }
    w.due = addDays(t, w.interval); touchWord(w, t);
  }
  function review(w, ok) { const t = now(); for (const s of siblings(w)) if (s.stage >= 1) grade(s, ok, t); }
  function markLearned(w, known) {
    const t = now();
    for (const s of siblings(w)) {
      if (s.stage >= 1 && !known) continue;
      if (known) { s.stage = Math.max(s.stage, 3); s.interval = LADDER[3]; s.due = addDays(t, LADDER[3]); }
      else { s.stage = 1; s.interval = 1; s.due = addDays(t, 1); }
      touchWord(s, t);
    }
  }
  function countSeen(w, ok) { for (const s of siblings(w)) { s.seen += 1; if (ok) s.correct += 1; } }

  // ======================================================================
  // XP, streak, levels, badges
  // ======================================================================
  const levelOf = (xp) => Math.floor(Math.sqrt(xp / 40)) + 1;
  const levelStart = (lv) => 40 * (lv - 1) * (lv - 1);
  function streakNow() {
    const p = S.profile; if (!p.lastDay) return 0;
    const today = dayKey(), y = dayKey(addDays(now(), -1)), y2 = dayKey(addDays(now(), -2));
    if (p.lastDay === today || p.lastDay === y) return p.streak;
    if (p.lastDay === y2 && p.freezes > 0) return p.streak;
    return 0;
  }
  function touchStreak() {
    const p = S.profile, today = dayKey();
    if (p.lastDay === today) return;
    const y = dayKey(addDays(now(), -1)), y2 = dayKey(addDays(now(), -2));
    if (p.lastDay === y) p.streak += 1;
    else if (p.lastDay === y2 && p.freezes > 0) { p.freezes -= 1; p.streak += 1; toast('A streak freeze saved your streak', 'gold'); }
    else p.streak = 1;
    p.lastDay = today; p.best = Math.max(p.best, p.streak);
    if (p.streak > 0 && p.streak % 7 === 0 && p.freezes < 2) { p.freezes += 1; toast('You earned a streak freeze', 'gold'); }
  }
  function gainXP(x) {
    if (!x) return;
    const p = S.profile, k = dayKey(); const before = p.daily[k] || 0; const lvBefore = levelOf(p.xp);
    touchStreak();
    p.xp += x; p.daily[k] = before + x;
    if (before < p.goal && p.daily[k] >= p.goal) { if (SES) SES.goalHit = true; else toast('Daily goal reached!', 'gold'); sfx('combo'); }
    if (levelOf(p.xp) > lvBefore) toast('Level up! You are now level ' + levelOf(p.xp), 'gold');
    if (SES) SES.xp += x;
    touchProfile();
  }
  const BADGES = [
    { id: 'first', g: '1', c: 'var(--cyan)', name: 'First word', desc: 'Learn your first word', test: () => learnedCount() >= 1 },
    { id: 'w50', g: '50', c: 'var(--blue)', name: 'Fifty', desc: 'Learn 50 words', test: () => learnedCount() >= 50 },
    { id: 'w100', g: '100', c: 'var(--violet)', name: 'Century', desc: 'Learn 100 words', test: () => learnedCount() >= 100 },
    { id: 'w500', g: '500', c: 'var(--pink)', name: 'Word hoard', desc: 'Learn 500 words', test: () => learnedCount() >= 500 },
    { id: 'goal', g: 'XP', c: 'var(--sun)', name: 'On target', desc: 'Hit your daily goal', test: () => Object.values(S.profile.daily).some((v) => v >= S.profile.goal) },
    { id: 's7', g: '7d', c: 'var(--orange)', name: 'One week', desc: 'Keep a 7-day streak', test: () => S.profile.best >= 7 },
    { id: 's30', g: '30d', c: 'var(--orange)', name: 'Habit', desc: 'Keep a 30-day streak', test: () => S.profile.best >= 30 },
    { id: 'c10', g: '×10', c: 'var(--sun)', name: 'Combo', desc: '10 right answers in a row', test: () => S.profile.maxCombo >= 10 },
    { id: 'c25', g: '×25', c: 'var(--pink)', name: 'Unstoppable', desc: '25 right answers in a row', test: () => S.profile.maxCombo >= 25 },
    { id: 'lesson', g: 'L', c: 'var(--blue)', name: 'Lesson done', desc: 'Learn every word in a lesson', test: anyLessonDone },
    { id: 'master', g: '★', c: 'var(--sun)', name: 'Locked in', desc: 'Fully master 25 words', test: () => masteredCount() >= 25 },
    { id: 'speed', g: '60s', c: 'var(--cyan)', name: 'Fast hands', desc: '15 right in one speed review', test: () => S.profile.speedBest >= 15 },
  ];
  function checkBadges() {
    const got = [];
    for (const b of BADGES) if (!S.profile.badges[b.id] && b.test()) { S.profile.badges[b.id] = now(); got.push(b); }
    if (got.length) { touchProfile(); got.forEach((b, i) => setTimeout(() => toast('Badge unlocked: ' + b.name, 'gold'), 600 + i * 900)); }
  }

  // ======================================================================
  // sound, speech, haptics
  // ======================================================================
  const TTS = { ok: typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined', voice: null };
  function pickVoice() {
    if (!TTS.ok) return;
    const vs = speechSynthesis.getVoices() || []; const lang = S.profile.accent;
    const same = vs.filter((v) => v.lang && v.lang.replace('_', '-') === lang);
    TTS.voice = same.find((v) => /natural|enhanced|premium|google|samantha|daniel|aria|jenny/i.test(v.name)) || same[0] || vs.find((v) => /^en/i.test(v.lang)) || null;
  }
  if (TTS.ok) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) { /* old Safari */ } }
  // ---- recorded audio for library words (one MP3 per lesson, played by offset)
  let TTSCAP = null;
  const CLIPS = new Map(); let curSrc = null;
  function clipBuf(file) {
    if (!CLIPS.has(file)) {
      const a = ac(); if (!a) return Promise.reject(new Error('no audio'));
      const url = file.startsWith('audio/') ? 'library/' + file : file;
      const p = fetch(url).then((r) => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); })
        .then((b) => new Promise((res, rej) => a.decodeAudioData(b, res, rej)));
      p.catch(() => CLIPS.delete(file));
      CLIPS.set(file, p);
      if (CLIPS.size > 16) CLIPS.delete(CLIPS.keys().next().value);
    }
    return CLIPS.get(file);
  }
  async function playClip(au) {
    const parts = String(au).split('|'); const a = ac(); if (!a || parts.length < 3) return false;
    try {
      const buf = await clipBuf(parts[0]);
      if (curSrc) { try { curSrc.stop(); } catch (e) { /* already stopped */ } }
      const src = a.createBufferSource(); src.buffer = buf; src.connect(a.destination);
      src.start(0, Number(parts[1]), Number(parts[2]) + 0.08); curSrc = src;
      return true;
    } catch (e) { return false; }
  }
  const canSpeak = (w) => !!((w && w.au) || TTSCAP || TTS.ok);
  function speakWord(w) {
    if (!w) return;
    if (w.au) { playClip(w.au).then((ok) => { if (!ok) say(w.word); }); return; }
    say(w.word);
  }
  function prefetchAudio(ids) {
    const files = new Set(); for (const id of ids) { const w = S.words[id]; if (w && w.au) files.add(w.au.split('|')[0]); }
    Array.from(files).slice(0, 6).forEach((f) => clipBuf(f).catch(() => {}));
  }
  async function ttsInit() {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    try { TTSCAP = await window.claude.use('tts'); } catch (e) { TTSCAP = null; }
  }
  function say(text) {
    if (!text) return;
    if (TTSCAP) {
      TTSCAP.speak(primary(text).replace(/…/g, ' '), { language: S.profile.accent, rate: 0.9 }).catch((e) => {
        const c = e && e.code;
        if (c === 'not_granted' || c === 'unavailable') TTSCAP = null; // the viewer turned it off: don't read it another way
      });
      return;
    }
    sysSay(text);
  }
  function sysSay(text) {
    if (!TTS.ok || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(primary(text));
      u.lang = S.profile.accent; if (TTS.voice) u.voice = TTS.voice; u.rate = 0.92;
      speechSynthesis.speak(u);
    } catch (e) { /* speech unavailable */ }
  }
  let AC = null;
  function ac() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(freq, at, dur, type, gain) {
    const a = ac(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain || 0.1, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  }
  const SFX = {
    ok: () => { tone(660, 0, 0.12, 'triangle', 0.1); tone(990, 0.08, 0.2, 'triangle', 0.1); },
    bad: () => { tone(200, 0, 0.2, 'sawtooth', 0.05); tone(150, 0.1, 0.26, 'sawtooth', 0.045); },
    combo: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.06, 0.14, 'square', 0.045)),
    tap: () => tone(1100, 0, 0.04, 'sine', 0.035),
    flip: () => { tone(420, 0, 0.06, 'sine', 0.05); tone(620, 0.05, 0.08, 'sine', 0.04); },
    done: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.09, 0.28, 'triangle', 0.08)),
  };
  function sfx(n) { if (S.profile.sound) { try { SFX[n](); } catch (e) { /* audio blocked */ } } }
  function buzz(p) { if (S.profile.haptics) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* no vibration */ } } }

  // ======================================================================
  // toasts + confetti
  // ======================================================================
  function toast(msg, kind) {
    const box = $('#toasts'); if (!box) return;
    const el = document.createElement('div'); el.className = 'toast' + (kind ? ' ' + kind : ''); el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 2600);
  }
  function confetti() {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = $('#confetti'); const ctx = c.getContext('2d'); if (!ctx) return;
    const dpr = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight;
    c.width = W * dpr; c.height = H * dpr; c.hidden = false;
    const cs = getComputedStyle(document.documentElement);
    const cols = ['--cyan', '--pink', '--orange', '--blue', '--sun', '--violet'].map((v) => cs.getPropertyValue(v).trim());
    const P = Array.from({ length: 140 }, () => ({ x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.32, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 4, r: Math.random() * 6 + 5, c: pick(cols), a: Math.random() * 6, va: (Math.random() - 0.5) * 0.35 }));
    const t0 = performance.now();
    (function frame(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (const p of P) {
        p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
      }
      if (t - t0 < 2000) requestAnimationFrame(frame); else { ctx.clearRect(0, 0, W, H); c.hidden = true; }
    })(t0);
  }
  function flyXP(x) {
    const el = document.createElement('div'); el.className = 'fly'; el.textContent = '+' + x + ' XP';
    document.body.appendChild(el); setTimeout(() => el.remove(), 1000);
  }

  // ======================================================================
  // sessions
  // ======================================================================
  let SES = null;
  function adapt(t) {
    const p = S.profile.input;
    if (p === 'tiles' && t === 'type') return 'tiles';
    if (p === 'keyboard' && t === 'tiles') return 'type';
    return t;
  }
  function reviewType(w) {
    const mc = distinctKeys() >= 4, tts = canSpeak(w);
    let t;
    if (w.stage <= 1) t = pick([mc && 'mc-en', mc && 'mc-fa', 'tiles']);
    else if (w.stage === 2) t = pick(['tiles', mc && 'mc-en', 'type']);
    else t = pick(['type', 'type', tts && 'listen', 'tiles']);
    return adapt(t);
  }
  function startLearn(ws) {
    ws = ws.slice(0, 5);
    if (!ws.length) { toast('No new words to learn here. Add some first.'); return; }
    const mc = () => (distinctKeys() >= 4 ? 'mc-fa' : adapt('tiles'));
    const items = [];
    ws.forEach((w, i) => {
      items.push({ t: 'intro', id: w.id });
      if (i >= 1) items.push({ t: mc(), id: ws[i - 1].id });
      if (i >= 2) items.push({ t: adapt('tiles'), id: ws[i - 2].id });
    });
    const n = ws.length;
    items.push({ t: mc(), id: ws[n - 1].id });
    if (n >= 2) items.push({ t: adapt('tiles'), id: ws[n - 2].id });
    items.push({ t: adapt('tiles'), id: ws[n - 1].id });
    if (S.profile.focus !== ws[0].course) { S.profile.focus = ws[0].course; touchProfile(); }
    openSession({ mode: 'learn', items, learnIds: ws.map((w) => w.id) });
  }
  function startReview(ws, mode) {
    ws = ws.slice(0, 20);
    if (!ws.length) { toast('Nothing to review right now'); return; }
    openSession({ mode: mode || 'review', items: shuffle(ws).map((w) => ({ t: reviewType(w), id: w.id })) });
  }
  function speedItem() {
    const pool = dedupe(live().filter((w) => w.stage >= 1));
    const w = pick(pool);
    return { t: Math.random() < 0.5 ? 'mc-en' : 'mc-fa', id: w.id };
  }
  function startSpeed() {
    if (learnedCount() < 4 || distinctKeys() < 4) { toast('Learn at least 4 words to unlock speed review'); return; }
    openSession({ mode: 'speed', items: [speedItem()], ends: now() + 60000 });
  }
  function smartNext() {
    const due = dueList();
    if (due.length) return { kind: 'review', label: 'Review ' + plural(Math.min(due.length, 20), 'word'), sub: due.length > 20 ? due.length + ' due in total' : 'Keep them fresh', run: () => startReview(due) };
    const left = newLeftToday(), nw = newList();
    if (left > 0 && nw.length) { const n = Math.min(5, left, nw.length); return { kind: 'learn', label: 'Learn ' + plural(n, 'new word'), sub: nw[0].course + ' · ' + nw[0].lesson, run: () => startLearn(nw.slice(0, n)) }; }
    if (learnedCount() >= 4) return { kind: 'speed', calm: true, label: 'All caught up', sub: nw.length ? 'Daily new-word limit reached. Try a speed review?' : 'Try a 60-second speed review', run: startSpeed };
    if (nw.length) return { kind: 'learn', label: 'Learn ' + plural(Math.min(5, nw.length), 'new word'), sub: 'Over today’s limit, but go for it', run: () => startLearn(nw.slice(0, 5)) };
    return { kind: 'add', calm: true, label: 'Add some words', sub: 'Your lessons are empty', run: () => { location.hash = '#add'; } };
  }

  function openSession(cfg) {
    SES = Object.assign({ i: 0, combo: 0, maxCombo: 0, xp: 0, right: 0, wrong: 0, first: {}, tries: {}, known: new Set(), introSeen: new Set(), leveled: new Set(), answered: false, goalHit: false, done: false }, cfg);
    document.body.classList.add('in-session');
    const el = $('#session'); el.hidden = false;
    ac();
    if (SES.mode === 'speed') SES.timer = setInterval(tickSpeed, 200);
    prefetchAudio(SES.items.map((x) => x.id));
    renderItem();
  }
  function closeSession() {
    if (SES && SES.timer) clearInterval(SES.timer);
    SES = null;
    const el = $('#session'); el.hidden = true; el.innerHTML = '';
    document.body.classList.remove('in-session');
    if (TTS.ok) try { speechSynthesis.cancel(); } catch (e) { /* ignore */ }
    render();
  }
  function tickSpeed() {
    if (!SES || SES.done) return;
    const left = Math.max(0, SES.ends - now());
    const bar = $('#sprog i'); if (bar) bar.style.width = (left / 600) + '%';
    const tl = $('#stime'); if (tl) tl.textContent = Math.ceil(left / 1000) + 's';
    if (left <= 0) finishSession();
  }
  const cur = () => SES.items[SES.i];
  function comboLabel() {
    if (SES.combo < 2) return '';
    const m = SES.combo >= 10 ? 3 : SES.combo >= 5 ? 2 : 1;
    return SES.combo + '<small>' + (m > 1 ? '×' + m + ' XP' : 'in a row') + '</small>';
  }

  function distractors(w) {
    const seenK = new Set([keyOf(w)]), seenM = new Set([w.meaning.trim()]);
    const all = live(); const out = [];
    const tiers = [all.filter((x) => x.course === w.course && x.lesson === w.lesson), all.filter((x) => x.course === w.course), all];
    for (const tier of tiers) for (const x of shuffle(tier)) {
      if (out.length >= 3) break;
      const k = keyOf(x), m = x.meaning.trim();
      if (seenK.has(k) || seenM.has(m)) continue;
      seenK.add(k); seenM.add(m); out.push(x);
    }
    return out.length >= 3 ? out : null;
  }

  function renderItem() {
    const it = cur(); const w = it && S.words[it.id];
    if (!it) { finishSession(); return; }
    if (!w || w.deleted) { SES.i += 1; renderItem(); return; }
    SES.answered = false; SES.hint = false;
    let body = '';
    if ((it.t === 'mc-en' || it.t === 'mc-fa') && !distractors(w)) it.t = adapt('tiles');
    if (it.t === 'listen' && !canSpeak(w)) it.t = 'type';
    switch (it.t) {
      case 'intro': body = exIntro(w); SES.introSeen.add(w.id); break;
      case 'mc-en': body = exMC(w, 'en'); break;
      case 'mc-fa': body = exMC(w, 'fa'); break;
      case 'tiles': body = exTiles(w); break;
      case 'type': body = exType(w, false); break;
      case 'listen': body = exType(w, true); break;
    }
    const speed = SES.mode === 'speed';
    const pct = speed ? Math.max(0, (SES.ends - now()) / 600) : (SES.i / SES.items.length) * 100;
    $('#session').innerHTML = '<div class="s-wrap">' +
      '<div class="s-top"><button class="icon-btn" data-act="quit" aria-label="End session">' + I.x + '</button>' +
      '<div class="s-prog' + (speed ? ' timer' : '') + '" id="sprog"><i style="width:' + pct + '%"></i></div>' +
      (speed ? '<div class="combo on num" id="stime">' + Math.ceil(Math.max(0, SES.ends - now()) / 1000) + 's</div>' : '<div class="combo' + (SES.combo >= 2 ? ' on' : '') + '" id="combo">' + comboLabel() + '</div>') + '</div>' +
      '<div class="s-body" id="sbody">' + body + '</div><div class="s-foot" id="sfoot"></div></div>';
    afterRender(it, w);
  }
  function afterRender(it, w) {
    const auto = S.profile.autoplay;
    if (it.t === 'intro' && auto) setTimeout(() => speakWord(w), 250);
    if (it.t === 'mc-fa' && auto) setTimeout(() => speakWord(w), 200);
    if (it.t === 'listen') setTimeout(() => speakWord(w), 300);
    const inp = $('#ans'); if (inp) setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }, 60);
  }

  function exIntro(w) {
    return '<div class="ex">' +
      '<div class="eyebrow">New word · ' + esc(w.course) + ' · ' + esc(w.lesson) + '</div>' +
      '<div class="flip" id="flip" tabindex="0" role="button" aria-label="Flip the card"><div class="flip-in">' +
      '<div class="face front"><button class="spk" data-act="say" aria-label="Play pronunciation">' + I.spk + '</button>' +
      '<div class="w-big">' + esc(w.word) + '</div>' + (w.def ? '<div class="w-def">' + esc(w.def) + '</div>' : '') +
      '<div class="tap">Tap the card to see the meaning</div></div>' +
      '<div class="face back"><div class="fa big" lang="fa" dir="rtl">' + esc(w.meaning) + '</div>' +
      '<div class="w-small">' + esc(w.word) + '</div>' + (w.example ? '<div class="w-ex">' + hl(w.example, w.word) + '</div>' : '') + '</div>' +
      '</div></div>' +
      '<div class="ex-actions"><button class="btn" data-act="know">I know this</button><button class="btn primary" data-act="got" id="gotbtn">Show meaning</button></div></div>';
  }
  function exMC(w, dir) {
    const d = distractors(w); const opts = shuffle([w].concat(d));
    SES.mc = opts.map((o) => o.id);
    const prompt = dir === 'en'
      ? '<div class="eyebrow">Pick the English word</div><div class="fa big" lang="fa" dir="rtl">' + esc(w.meaning) + '</div>'
      : '<div class="eyebrow">What does it mean?</div><div class="w-big">' + esc(w.word) + '</div><button class="spk" data-act="say" aria-label="Play pronunciation">' + I.spk + '</button>';
    return '<div class="ex"><div class="prompt">' + prompt + '</div><div class="opts" id="opts">' +
      opts.map((o, i) => '<button class="opt" data-act="opt" data-id="' + esc(o.id) + '"><span class="k">' + (i + 1) + '</span>' +
        (dir === 'en' ? '<span class="tx">' + esc(o.word) + '</span>' : '<span class="tx fa" lang="fa" dir="rtl">' + esc(o.meaning) + '</span>') + '</button>').join('') +
      '</div></div>';
  }
  function exTiles(w) {
    const target = primary(w.word); const chars = Array.from(target);
    const letters = []; const slots = [];
    chars.forEach((ch) => { if (/[\p{L}\p{N}]/u.test(ch)) { slots.push({ fx: false }); letters.push(ch); } else slots.push({ fx: true, ch }); });
    let pool = letters.slice();
    if (w.stage >= 2 && SES.mode !== 'learn') { const abc = 'eatoinsrhldcum'; for (let i = 0; i < 2; i++) pool.push(abc[Math.floor(Math.random() * abc.length)]); }
    let tiles = shuffle(pool); let guard = 0;
    while (tiles.join('') === letters.join('') && letters.length > 1 && guard++ < 6) tiles = shuffle(pool);
    SES.tiles = { letters, slots, tiles, typed: [] };
    return '<div class="ex"><div class="prompt"><div class="eyebrow">Build the English word</div><div class="fa big" lang="fa" dir="rtl">' + esc(w.meaning) + '</div></div>' +
      '<div class="slots" id="slots">' + slotHTML() + '</div>' +
      '<div class="tiles" id="tiles">' + tiles.map((ch, i) => '<button class="tile" data-act="tile" data-k="' + i + '">' + esc(ch) + '</button>').join('') + '</div>' +
      '<div class="tools"><button class="btn small" data-act="undo">Undo</button><button class="btn small ghost" data-act="dunno">I don’t know</button></div></div>';
  }
  function slotHTML() {
    const T = SES.tiles; let li = 0;
    return T.slots.map((s) => {
      if (s.fx) return '<span class="slot fx">' + (s.ch === ' ' ? '&nbsp;' : esc(s.ch)) + '</span>';
      const k = T.typed[li]; const cls = li === T.typed.length ? ' cur' : ''; li += 1;
      return '<span class="slot' + cls + '">' + (k != null ? esc(T.tiles[k]) : '') + '</span>';
    }).join('');
  }
  function exType(w, listen) {
    const prompt = listen
      ? '<div class="eyebrow">Type what you hear</div><button class="spk huge" data-act="say" aria-label="Play the word again">' + I.spk + '</button><div class="hintline" id="hintline"><button class="btn small ghost" data-act="hint">Show meaning</button></div>'
      : '<div class="eyebrow">Type the English word</div><div class="fa big" lang="fa" dir="rtl">' + esc(w.meaning) + '</div><div class="hintline" id="hintline"><button class="btn small ghost" data-act="hint">Hint</button></div>';
    return '<div class="ex"><div class="prompt">' + prompt + '</div>' +
      '<form class="answer" id="typeform" autocomplete="off"><input class="inp" id="ans" lang="en" dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Your answer" aria-label="Your answer">' +
      '<button class="btn cyan" type="submit">Check</button></form>' +
      '<div class="tools"><button class="btn small ghost" data-act="dunno">I don’t know</button></div></div>';
  }

  function tilePress(k) {
    if (!SES || SES.answered || !SES.tiles) return;
    const T = SES.tiles;
    if (T.typed.length >= T.letters.length || T.typed.includes(k)) return;
    T.typed.push(k); sfx('tap'); buzz(8);
    const b = $('.tile[data-k="' + k + '"]'); if (b) b.classList.add('used');
    const sl = $('#slots'); sl.innerHTML = slotHTML();
    const filled = $$('.slot:not(.fx)', sl)[T.typed.length - 1]; if (filled) filled.classList.add('pop');
    if (T.typed.length === T.letters.length) {
      const built = T.typed.map((i) => T.tiles[i]).join('').toLowerCase();
      const ok = built === T.letters.join('').toLowerCase();
      if (ok) sl.classList.add('win'); else sl.classList.add('lose');
      setTimeout(() => answer(ok, { yours: built }), ok ? 120 : 300);
    }
  }
  function tileUndo() {
    if (!SES || SES.answered || !SES.tiles) return;
    const k = SES.tiles.typed.pop(); if (k == null) return;
    const b = $('.tile[data-k="' + k + '"]'); if (b) b.classList.remove('used');
    $('#slots').innerHTML = slotHTML();
  }
  function checkTyped() {
    const inp = $('#ans'); if (!inp || SES.answered) return;
    const w = S.words[cur().id]; const a = norm(inp.value);
    if (!a) { inp.focus(); return; }
    const alts = String(w.word).split('/').map(norm).filter(Boolean);
    if (alts.includes(a)) { answer(true, { yours: inp.value }); return; }
    const best = Math.min.apply(null, alts.map((x) => lev(a, x)));
    const tol = a.length >= 10 ? 2 : a.length >= 5 ? 1 : 0;
    if (best <= tol) answer(true, { almost: true, yours: inp.value });
    else answer(false, { yours: inp.value });
    inp.blur();
  }
  function useHint() {
    const it = cur(); const w = S.words[it.id]; SES.hint = true;
    const hl2 = $('#hintline'); if (!hl2) return;
    if (it.t === 'listen') hl2.innerHTML = '<span class="fa" lang="fa" dir="rtl">' + esc(w.meaning) + '</span>';
    else { const p = primary(w.word); hl2.innerHTML = 'Starts with <b>' + esc(p.slice(0, Math.max(1, Math.ceil(p.length / 4)))) + '</b>… · ' + plural(p.replace(/[^\p{L}\p{N}]/gu, '').length, 'letter'); }
    const inp = $('#ans'); if (inp) inp.focus();
  }

  function answer(ok, opts) {
    opts = opts || {};
    if (!SES || SES.answered) return;
    SES.answered = true;
    const it = cur(); const w = S.words[it.id];
    let x = 0;
    countSeen(w, ok);
    if (ok) {
      SES.combo += 1; SES.right += 1; SES.maxCombo = Math.max(SES.maxCombo, SES.combo);
      if (SES.combo > S.profile.maxCombo) S.profile.maxCombo = SES.combo;
      const mult = SES.combo >= 10 ? 3 : SES.combo >= 5 ? 2 : 1;
      x = (SES.mode === 'speed' ? XP.speed : XP[it.t] || 10) * mult;
      if (SES.hint) x = Math.ceil(x / 2);
      sfx('ok'); buzz(15);
      if (SES.combo === 5 || SES.combo === 10 || (SES.combo > 10 && SES.combo % 10 === 0)) setTimeout(() => sfx('combo'), 180);
      gainXP(x); flyXP(x);
    } else {
      SES.combo = 0; SES.wrong += 1; sfx('bad'); buzz([30, 40, 30]);
      if (SES.mode !== 'speed') {
        const tries = (SES.tries[it.id] = (SES.tries[it.id] || 0) + 1);
        if (tries <= 2) {
          const easier = it.t === 'type' || it.t === 'listen' ? adapt('tiles') : it.t === 'tiles' ? (distinctKeys() >= 4 ? 'mc-en' : 'tiles') : it.t;
          SES.items.splice(Math.min(SES.i + 3, SES.items.length), 0, { t: easier, id: it.id });
        }
      }
    }
    // scheduling
    const firstTime = !(it.id in SES.first);
    if (firstTime) SES.first[it.id] = ok;
    if (SES.mode === 'review' && firstTime) { const before = w.stage; review(w, ok); if (ok && w.stage > before) SES.leveled.add(w.id); }
    if (SES.mode === 'practice' && firstTime && !ok) review(w, false);
    if (SES.mode === 'speed' && !ok) { for (const s of siblings(w)) { s.due = Math.min(s.due, now()); touchWord(s); } }
    save();
    const comboEl = $('#combo'); if (comboEl) { comboEl.innerHTML = comboLabel(); comboEl.classList.toggle('on', SES.combo >= 2); comboEl.classList.remove('bump'); void comboEl.offsetWidth; if (ok && SES.combo >= 2) comboEl.classList.add('bump'); }
    markOptions(it, w, ok, opts);
    feedback(ok, w, x, opts, it);
  }
  function markOptions(it, w, ok, opts) {
    if (it.t !== 'mc-en' && it.t !== 'mc-fa') return;
    const box = $('#opts'); if (!box) return; box.classList.add('locked');
    $$('.opt', box).forEach((b) => { if (b.dataset.id === w.id) b.classList.add('ok'); else if (b.dataset.id === opts.chosen) b.classList.add('bad'); });
  }
  const PRAISE = ['Nice!', 'Great!', 'Spot on!', 'Yes!', 'Perfect!', 'Nailed it!', 'Sharp!'];
  function feedback(ok, w, x, opts, it) {
    const speed = SES.mode === 'speed';
    let html;
    if (ok) {
      html = '<div class="fb good"><div class="t"><span>' + (opts.almost ? 'Almost!' : pick(PRAISE)) + '</span><span class="xp num">+' + x + ' XP</span></div>' +
        (opts.almost ? '<div class="s">Watch the spelling: <b>' + esc(w.word) + '</b></div>' : '') +
        (speed ? '' : '<button class="btn primary block" data-act="next" id="nextbtn">Continue</button>') + '</div>';
    } else {
      html = '<div class="fb bad"><div class="t"><span>Not quite</span></div>' +
        '<div class="s"><b>' + esc(w.word) + '</b> · <span class="fa" lang="fa" dir="rtl">' + esc(w.meaning) + '</span></div>' +
        (opts.yours ? '<div class="s dim">You answered: ' + esc(opts.yours) + '</div>' : '') +
        (speed ? '' : '<button class="btn block" data-act="next" id="nextbtn">Continue</button>') + '</div>';
    }
    $('#sfoot').innerHTML = html;
    if (S.profile.autoplay && it.t !== 'mc-fa' && it.t !== 'listen') setTimeout(() => speakWord(w), 150);
    if (speed) setTimeout(nextItem, ok ? 380 : 1300);
    else if (ok && !opts.almost) SES.autoT = setTimeout(nextItem, 1100);
    const nb = $('#nextbtn'); if (nb) nb.focus({ preventScroll: true });
  }
  function nextItem() {
    if (!SES || SES.done) return;
    clearTimeout(SES.autoT);
    SES.i += 1;
    if (SES.mode === 'speed') { if (now() >= SES.ends) { finishSession(); return; } SES.items.push(speedItem()); }
    if (SES.i >= SES.items.length) finishSession(); else renderItem();
  }
  function knowIt() {
    const it = cur(); const w = S.words[it.id];
    SES.known.add(w.id); markLearned(w, true);
    SES.items = SES.items.filter((x, idx) => idx <= SES.i || x.id !== w.id);
    const card = $('.flip'); if (card) card.insertAdjacentHTML('beforeend', '<span class="stamp">KNOWN</span>');
    sfx('ok'); buzz(15); save();
    setTimeout(nextItem, 450);
  }
  function flipCard() {
    const f = $('#flip'); if (!f) return;
    f.classList.toggle('on'); sfx('flip');
    const g = $('#gotbtn'); if (g && f.classList.contains('on')) g.textContent = 'Got it';
  }

  function finalize() {
    if (!SES || SES.finalized) return;
    SES.finalized = true;
    if (SES.mode === 'learn') {
      let learned = 0;
      for (const id of SES.learnIds) {
        const w = S.words[id]; if (!w) continue;
        if (SES.known.has(id)) { learned += 1; continue; }
        if (!SES.introSeen.has(id)) continue;
        if (w.stage === 0) { markLearned(w, false); learned += 1; }
      }
      const p = S.profile; if (p.newDay !== dayKey()) { p.newDay = dayKey(); p.newCount = 0; }
      p.newCount += learned;
      SES.learnedN = learned;
      if (learned) gainXP(learned * 5);
    }
    if (SES.mode === 'speed') S.profile.speedBest = Math.max(S.profile.speedBest, SES.right);
    touchProfile(); checkBadges(); saveNow(); queueSync(800);
  }
  function finishSession() {
    if (!SES || SES.done) return;
    SES.done = true; if (SES.timer) clearInterval(SES.timer);
    clearTimeout(SES.autoT);
    finalize();
    const total = SES.right + SES.wrong; const acc = total ? Math.round((SES.right / total) * 100) : 0;
    if (total >= 10 && acc === 100) { gainXP(20); toast('Perfect session: +20 XP bonus', 'gold'); }
    let words = [];
    if (SES.mode === 'learn') words = SES.learnIds.map((id) => S.words[id]).filter(Boolean);
    else if (SES.mode === 'review') words = Array.from(SES.leveled).map((id) => S.words[id]).filter(Boolean);
    const p = S.profile, today = p.daily[dayKey()] || 0;
    const nxt = smartNext();
    const title = SES.mode === 'speed' ? 'Time!' : SES.mode === 'learn' ? 'Lesson step done' : 'Session complete';
    $('#session').innerHTML = '<div class="s-wrap"><div class="s-body"><div class="sum">' +
      '<h1>' + title + '</h1><div class="xpbig num">+' + SES.xp + ' XP</div>' +
      (SES.goalHit ? '<div class="goalmsg">Daily goal reached. Streak: ' + plural(streakNow(), 'day') + '</div>' : '<div class="dim num">Today: ' + today + ' / ' + p.goal + ' XP</div>') +
      '<div class="stats-g"><div class="stat"><b class="num">' + acc + '%</b><span>accuracy</span></div>' +
      '<div class="stat"><b class="num">' + (SES.mode === 'speed' ? SES.right : SES.maxCombo) + '</b><span>' + (SES.mode === 'speed' ? 'right answers' : 'best combo') + '</span></div>' +
      '<div class="stat"><b class="num">' + streakNow() + '</b><span>day streak</span></div></div>' +
      (words.length ? '<h2 class="sec" style="text-align:left">' + (SES.mode === 'learn' ? 'Planted in memory' : 'Levelled up') + '</h2><div class="wlist">' + words.map(wordRow).join('') + '</div>' : '') +
      '<div class="row">' + (nxt.kind === 'add' ? '' : '<button class="btn primary" data-act="sum-next">' + esc(nxt.label) + '</button>') +
      '<button class="btn" data-act="sum-done">Done</button></div>' +
      '</div></div></div>';
    sfx('done'); buzz([20, 50, 20]); confetti();
    SES.nextRun = nxt.run;
  }
  function quitSession() {
    if (!SES) return;
    if (SES.done || SES.i === 0 && !SES.answered) { finalize(); closeSession(); return; }
    const foot = $('#sfoot'); clearTimeout(SES.autoT);
    foot.innerHTML = '<div class="fb bad" style="background:var(--surface);border-color:var(--line)"><div class="t"><span style="color:var(--fg)">End this session?</span></div>' +
      '<div class="s dim">What you’ve done so far is saved.</div><div class="row"><button class="btn" data-act="keep">Keep going</button><button class="btn primary" data-act="end">End</button></div></div>';
  }

  // ======================================================================
  // views
  // ======================================================================
  let VIEW = { v: 'home', arg: '' };
  const UI = { addTab: 'quick', open: null };

  function ringsHTML(stage) {
    const s = Math.min(5, stage); let h = '<span class="rings' + (s >= 5 ? ' s5' : '') + '" title="Mastery ' + s + ' of 5">';
    for (let i = 1; i <= 5; i++) h += '<i class="' + (i <= s ? 'f' : '') + '"></i>';
    return h + '</span>';
  }
  function wordRow(w) {
    return '<button class="wrow" data-act="edit" data-id="' + esc(w.id) + '"><span class="w">' + esc(w.word) + '</span>' +
      '<span class="m fa" lang="fa" dir="rtl">' + esc(w.meaning) + '</span>' + ringsHTML(w.stage) + '</button>';
  }
  function header() {
    const st = streakNow(), p = S.profile;
    return '<header class="top"><div class="brand">' + LOGO + 'Mocab</div><div class="pills">' +
      '<span class="pill flame' + (p.lastDay === dayKey() ? ' on' : '') + '" title="Day streak">' + I.flame + st + '</span>' +
      (p.freezes ? '<span class="pill frz" title="Streak freezes">' + I.snow.replace('<svg', '<svg style="fill:none"') + p.freezes + '</span>' : '') +
      '<span class="pill lvl" title="Level">Lv ' + levelOf(p.xp) + '</span></div></header>';
  }
  function courseCard(c) {
    const ws = live().filter((w) => w.course === c.name);
    const ls = lessonsOf(c.name); const info = lessonInfo(ws);
    const curL = ls.find((l) => !lessonInfo(l.words).done);
    const due = dueList(c.name).length;
    const idx = S.profile.courses.indexOf(c);
    return '<a class="ccard cc-' + esc(c.color) + (ws.length ? '' : ' empty') + '" href="#course-' + idx + '">' +
      (due ? '<span class="due num">' + due + ' due</span>' : '') +
      '<span class="t">' + esc(c.name) + '</span>' +
      '<span class="s">' + (ws.length ? (curL ? 'Up next: ' + esc(curL.name) : 'All lessons learned') + ' · ' + plural(ls.length, 'lesson') : 'Empty. Add words to start') + '</span>' +
      '<span class="bar"><i style="width:' + Math.round(info.mastery * 100) + '%"></i></span>' +
      '<span class="meta"><span>' + info.learned + ' / ' + info.n + ' learned</span><span>' + Math.round(info.mastery * 100) + '% mastery</span></span></a>';
  }
  function vHome() {
    const p = S.profile; const ws = live();
    if (!ws.length) {
      return header() + '<section class="welcome"><div class="stack-art"><i></i><i></i><i>Aa</i></div>' +
        '<h1>Welcome to Mocab</h1><p>Add the words you meet every day, import lessons from your course books, and Mocab plans your reviews so the words stick.</p>' +
        '<div class="row"><a class="btn primary" href="#add">Add your first word</a></div>' +
        '<a class="btn" href="#courses">Browse ready-made courses</a>' +
        '<button class="btn ghost" data-act="sample">Try a sample lesson (8 words)</button></section>';
    }
    const today = p.daily[dayKey()] || 0; const frac = Math.min(1, today / p.goal);
    const C = 263.9;
    const week = []; for (let i = 6; i >= 0; i--) { const t = addDays(now(), -i); const k = dayKey(t); const v = p.daily[k] || 0; week.push({ l: 'SMTWTFS'[new Date(t).getDay()], on: v > 0, gold: v >= p.goal, today: i === 0 }); }
    const nx = smartNext();
    const due = dueList().length, nw = newList().length, tricky = trickyList().length, canSpeed = learnedCount() >= 4;
    const fc = forecast(); const mx = Math.max(1, ...fc);
    return header() +
      '<section class="goal"><div class="ring' + (frac >= 1 ? ' full' : '') + '"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="42" fill="none" stroke-width="10"/>' +
      '<circle class="bar" cx="50" cy="50" r="42" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - frac)).toFixed(1) + '"/></svg>' +
      '<div class="in"><b>' + today + '</b><span>/ ' + p.goal + ' XP</span></div></div>' +
      '<div class="goal-txt"><span class="t">' + (frac >= 1 ? 'Goal reached today' : 'Daily goal') + '</span>' +
      '<div class="week">' + week.map((d) => '<span class="d' + (d.on ? ' on' : '') + (d.gold ? ' gold' : '') + (d.today ? ' today' : '') + '"><i></i>' + d.l + '</span>').join('') + '</div></div></section>' +
      '<button class="go' + (nx.calm ? ' calm' : '') + '" data-act="go"><span><b>' + esc(nx.label) + '</b><span>' + esc(nx.sub) + '</span></span><span class="arrow">' + I.arrow + '</span></button>' +
      '<section class="quick">' +
      '<button class="q c1' + (due ? '' : ' dis') + '" data-act="q-review"><b>' + I.review + 'Review</b><span class="num">' + (due ? due + ' due now' : 'Nothing due') + '</span></button>' +
      '<button class="q c2' + (nw ? '' : ' dis') + '" data-act="q-learn"><b>' + I.sprout + 'Learn new</b><span class="num">' + (nw ? nw + ' waiting · ' + newLeftToday() + ' left today' : 'No new words') + '</span></button>' +
      '<button class="q c3' + (canSpeed ? '' : ' dis') + '" data-act="q-speed"><b>' + I.bolt + 'Speed review</b><span>' + (canSpeed ? '60 seconds · best ' + p.speedBest : 'Learn 4 words first') + '</span></button>' +
      '<button class="q c4' + (tricky ? '' : ' dis') + '" data-act="q-tricky"><b>' + I.target + 'Tricky words</b><span class="num">' + (tricky ? tricky + ' to practise' : 'None yet') + '</span></button>' +
      '</section>' +
      '<section class="fc"><h2 class="sec">Coming up <small>reviews per day</small></h2><div class="fc-bars">' +
      fc.map((n, i) => '<div class="fc-b' + (i === 0 ? ' today' : '') + '"><em>' + (n || '') + '</em><i style="height:' + Math.round((n / mx) * 64) + 'px"></i><span>' + (i === 0 ? 'Now' : 'SMTWTFS'[new Date(addDays(now(), i)).getDay()]) + '</span></div>').join('') +
      '</div></section>' +
      '<h2 class="sec">Your courses <small><a href="#courses">See all</a></small></h2>' +
      '<section class="courses">' + courseList().filter((c) => live().some((w) => w.course === c.name)).map(courseCard).join('') + '</section>';
  }
  function vCourses() {
    return '<h1 style="font-size:1.7rem">Courses</h1><section class="courses">' + courseList().map(courseCard).join('') + '</section>' +
      '<h2 class="sec">Library <small>ready-made courses</small></h2>' + libraryHTML() +
      '<form class="card" id="course-form"><h3>New course</h3><p class="dim" style="font-size:.88rem">For another book, a class, a TV show you’re watching…</p>' +
      '<div class="row"><input class="inp" id="course-name" maxlength="60" placeholder="Course name" style="flex:2" required><button class="btn cyan" type="submit">Create</button></div></form>';
  }
  function vCourse() {
    const c = S.profile.courses[parseInt(VIEW.arg, 10)];
    if (!c) { return '<a class="back" href="#courses">' + I.back + 'Courses</a><p class="dim">This course no longer exists.</p>'; }
    const ls = lessonsOf(c.name); const ws = live().filter((w) => w.course === c.name); const info = lessonInfo(ws);
    const due = dueList(c.name); const nw = newList(c.name);
    const curIdx = ls.findIndex((l) => !lessonInfo(l.words).done);
    const idx = S.profile.courses.indexOf(c);
    let path = '';
    ls.forEach((l, i) => {
      const li = lessonInfo(l.words); const state = li.done ? 'done' : i === curIdx ? 'current' : 'upcoming';
      const open = UI.open === c.name + '\u0000' + l.name;
      path += '<div class="lesson ' + state + '"><span class="lnode">' + (li.done ? I.check : i + 1) + '</span>' +
        '<button class="lhead" data-act="toggle-lesson" data-l="' + esc(l.name) + '" aria-expanded="' + open + '"><span class="n"><span>' + esc(l.name) + '</span><small>' + li.learned + '/' + li.n + ' learned</small></span>' +
        '<span class="mbar"><i style="width:' + Math.round(li.mastery * 100) + '%"></i></span></button>' +
        (open ? '<div class="lbody"><div class="wlist">' + l.words.map(wordRow).join('') + '</div><div class="row">' +
          '<button class="btn small primary" data-act="learn-lesson" data-l="' + esc(l.name) + '"' + (li.fresh ? '' : ' disabled') + '>Learn ' + (li.fresh ? li.fresh + ' new' : '') + '</button>' +
          '<button class="btn small" data-act="practice-lesson" data-l="' + esc(l.name) + '"' + (li.learned ? '' : ' disabled') + '>Practise</button>' +
          '<a class="btn small ghost" href="#add" data-act="add-here" data-l="' + esc(l.name) + '">Add word</a></div></div>' : '') +
        '</div>';
    });
    return '<a class="back" href="#courses">' + I.back + 'Courses</a>' +
      '<section class="chero cc-' + esc(c.color) + '"><h1>' + esc(c.name) + '</h1>' +
      '<div class="stats"><span><b>' + info.n + '</b>words</span><span><b>' + info.learned + '</b>learned</span><span><b>' + ws.filter((w) => w.stage >= 5).length + '</b>mastered</span><span><b>' + due.length + '</b>due</span></div>' +
      '<div class="row"><button class="btn" data-act="course-learn"' + (nw.length ? '' : ' disabled') + '>Learn next</button>' +
      '<button class="btn alt" data-act="course-review"' + (due.length ? '' : ' disabled') + '>Review ' + (due.length || '') + '</button></div></section>' +
      (ls.length ? '<section class="path cc-' + esc(c.color) + '">' + path + '</section>'
        : '<div class="card"><h3>No lessons yet</h3><p class="dim">Add words to this course from the Add tab, or paste a whole unit with “Import list”.</p><a class="btn primary" href="#add" data-act="add-here" data-l="">Add words</a></div>') +
      '<div class="row" style="margin-top:8px"><button class="btn small ghost" data-act="course-color" data-i="' + idx + '">Change colour</button>' +
      '<button class="btn small ghost danger" data-act="course-delete" data-i="' + idx + '">Delete course</button></div>';
  }
  function courseOptions(sel) {
    return courseList().map((c) => '<option' + (c.name === sel ? ' selected' : '') + '>' + esc(c.name) + '</option>').join('');
  }
  function lessonDatalist(course) {
    return lessonsOf(course).map((l) => '<option value="' + esc(l.name) + '"></option>').join('');
  }
  function vAdd() {
    const course = UI.addCourse && courseList().some((c) => c.name === UI.addCourse) ? UI.addCourse : MY;
    const lesson = UI.addLesson || autoLesson(course);
    const todayWords = live().filter((w) => dayKey(w.created) === dayKey()).sort((a, b) => b.created - a.created);
    const quick = UI.addTab === 'quick';
    return '<h1 style="font-size:1.7rem">Add words</h1>' +
      '<div class="seg" role="tablist"><button role="tab" class="' + (quick ? 'on' : '') + '" data-act="add-tab" data-t="quick" aria-selected="' + quick + '">Quick add</button>' +
      '<button role="tab" class="' + (quick ? '' : 'on') + '" data-act="add-tab" data-t="import" aria-selected="' + !quick + '">Import a list</button></div>' +
      (quick ?
        '<form class="card" id="add-form" autocomplete="off">' +
        '<label class="f">English word or phrase<span class="inp-wrap"><input class="inp" id="f-word" lang="en" dir="ltr" autocapitalize="off" spellcheck="false" required maxlength="80" placeholder="e.g. look forward to">' +
        '<button type="button" class="icon-btn spk-mini" data-act="say-field" aria-label="Hear it">' + I.spk.replace('<svg', '<svg style="fill:none;stroke:currentColor;stroke-width:2"') + '</button></span></label>' +
        '<div id="dup"></div>' +
        '<label class="f">Persian meaning<input class="inp fa" id="f-meaning" lang="fa" dir="rtl" required maxlength="120" placeholder="معنی فارسی"></label>' +
        '<label class="f">Simple English definition <span class="dim">(optional)</span><input class="inp" id="f-def" maxlength="160" placeholder="e.g. to feel happy about something that will happen"></label>' +
        '<label class="f">Example sentence <span class="dim">(optional)</span><input class="inp" id="f-ex" maxlength="200" placeholder="e.g. I’m looking forward to the weekend."></label>' +
        '<div class="two"><label class="f">Course<select class="inp" id="f-course">' + courseOptions(course) + '</select></label>' +
        '<label class="f">Lesson<input class="inp" id="f-lesson" list="lessons-dl" value="' + esc(lesson) + '" maxlength="60" required><datalist id="lessons-dl">' + lessonDatalist(course) + '</datalist></label></div>' +
        '<button class="btn primary block" type="submit">Add word</button></form>'
        :
        '<form class="card" id="import-form"><p class="dim" style="font-size:.9rem">Paste one word per line. Copying rows from Google Sheets or Excel works too.</p>' +
        '<ul class="hint-list"><li><code>word = meaning</code></li><li><code>word | meaning | definition | example</code></li><li>A line like <code># Unit 14</code> starts a new lesson</li></ul>' +
        '<textarea class="inp" id="f-import" spellcheck="false" placeholder="# Unit 14&#10;headache | سردرد | a pain in your head | I’ve got a terrible headache.&#10;cough = سرفه"></textarea>' +
        '<div id="import-preview" class="note">Nothing pasted yet.</div>' +
        '<div class="two"><label class="f">Course<select class="inp" id="i-course">' + courseOptions(course) + '</select></label>' +
        '<label class="f">Lesson (if no # line)<input class="inp" id="i-lesson" list="lessons-dl2" value="' + esc(lesson) + '" maxlength="60"><datalist id="lessons-dl2">' + lessonDatalist(course) + '</datalist></label></div>' +
        '<button class="btn primary block" type="submit" id="import-btn" disabled>Import</button></form>') +
      '<h2 class="sec">Added today <small class="num">' + plural(todayWords.length, 'word') + '</small></h2>' +
      (todayWords.length ? '<div class="card" style="padding:4px 14px"><div class="wlist">' + todayWords.slice(0, 30).map(wordRow).join('') + '</div></div>' : '<p class="dim" style="margin:0">Words you add today show up here.</p>');
  }
  // ---------------- profile
  const AVATARS = [['#FF4FA3', '#FF6B3D'], ['#4D74FF', '#9B7BFF'], ['#3EF2E0', '#4D74FF'], ['#FFC93C', '#FF6B3D'], ['#9B7BFF', '#FF4FA3'], ['#3EE08F', '#2FB8A8'], ['#FF5470', '#FFC93C'], ['#2B3A67', '#4D74FF']];
  const RANKS = [[1, 'First steps'], [3, 'Word explorer'], [5, 'Vocab climber'], [8, 'Word collector'], [12, 'Wordsmith'], [16, 'Lexicon hunter'], [20, 'Vocabulary master'], [30, 'Living dictionary']];
  const rankOf = (lv) => RANKS.filter((r) => lv >= r[0]).pop()[1];
  const displayName = () => S.profile.name || S.account.name || 'Learner';
  const initials = (n) => String(n).trim().split(/\s+/).slice(0, 2).map((x) => Array.from(x)[0] || '').join('').toUpperCase() || 'M';
  const avatarColors = () => AVATARS[(S.profile.avatar || 0) % AVATARS.length];
  function sinceDate() {
    let t = S.profile.since || 0;
    for (const w of Object.values(S.words)) if (w.created && (!t || w.created < t)) t = w.created;
    return t || now();
  }
  function stageCounts() {
    const c = [0, 0, 0, 0, 0, 0];
    for (const w of dedupe(live())) c[Math.min(5, w.stage)] += 1;
    return c;
  }
  function heatCells(weeks) {
    const p = S.profile, today = startOfDay(); const dow = new Date(today).getDay();
    const start = addDays(today, -(weeks * 7 - 1) - (6 - dow));
    const cells = [];
    for (let i = 0; i < weeks * 7; i++) {
      const t = addDays(start, i); const v = p.daily[dayKey(t)] || 0;
      const lvl = t > today ? -1 : v <= 0 ? 0 : v < p.goal / 2 ? 1 : v < p.goal ? 2 : v < p.goal * 2 ? 3 : 4;
      cells.push({ t, v, lvl });
    }
    return cells;
  }
  function profileHTML() {
    const p = S.profile, lv = levelOf(p.xp), a = levelStart(lv), b = levelStart(lv + 1), frac = (p.xp - a) / (b - a);
    const ws = live(); const seen = ws.reduce((s2, w) => s2 + w.seen, 0), corr = ws.reduce((s2, w) => s2 + w.correct, 0);
    const col = avatarColors(), C = 339.3;
    const active = Object.values(p.daily).filter((v) => v > 0).length;
    const cells = heatCells(18);
    const week = []; for (let i = 6; i >= 0; i--) { const t = addDays(now(), -i); week.push({ l: 'SMTWTFS'[new Date(t).getDay()], v: p.daily[dayKey(t)] || 0, today: i === 0 }); }
    const wmax = Math.max(p.goal, ...week.map((d) => d.v));
    const sc = stageCounts(), total = sc.reduce((x, y) => x + y, 0) || 1;
    const SN = ['New', 'Seen', 'Learning', 'Familiar', 'Strong', 'Mastered'];
    const tile = (icon, cls, val, label) => '<div class="ptile ' + cls + '">' + icon + '<b class="num">' + val + '</b><span>' + label + '</span></div>';
    const since = new Date(sinceDate()).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    return '<section class="phero" style="--a1:' + col[0] + ';--a2:' + col[1] + '">' +
      '<button class="icon-btn pedit" data-act="edit-profile" aria-label="Edit profile">' + I.pen + '</button>' +
      '<div class="avwrap"><svg class="lvring" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="lvg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + col[0] + '"/><stop offset="1" stop-color="' + col[1] + '"/></linearGradient></defs>' +
      '<circle cx="60" cy="60" r="54" class="trk"/><circle cx="60" cy="60" r="54" class="prg" stroke="url(#lvg)" stroke-dasharray="' + C + '" stroke-dashoffset="' + (C * (1 - frac)).toFixed(1) + '"/></svg>' +
      '<div class="av">' + esc(initials(displayName())) + '</div><span class="lvchip num">Lv ' + lv + '</span></div>' +
      '<h1 class="pname">' + esc(displayName()) + '</h1><div class="prank">' + esc(rankOf(lv)) + '</div>' +
      '<div class="pxp num"><b>' + fmt(p.xp) + '</b> XP · ' + fmt(b - p.xp) + ' to level ' + (lv + 1) + '</div>' +
      '<div class="psince">Learning since ' + esc(since) + '</div></section>' +
      '<section class="ptiles">' +
      tile(I.flame, 't-fire', streakNow(), 'day streak') + tile(I.trophy, 't-gold', p.best, 'best streak') + tile(I.sprout, 't-pink', learnedCount(), 'words learned') +
      tile(I.star, 't-sun', masteredCount(), 'mastered') + tile(I.target, 't-cyan', (seen ? Math.round((corr / seen) * 100) : 0) + '%', 'accuracy') + tile(I.cal, 't-violet', active, 'days active') + '</section>' +
      '<section class="pcard"><h2 class="sec">Activity <small class="num">' + cells.filter((c) => c.lvl > 0).length + ' active days · last 18 weeks</small></h2>' +
      '<div class="heat" role="img" aria-label="Daily activity for the last 18 weeks">' + cells.map((c) => '<i class="h' + c.lvl + '" title="' + esc(new Date(c.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ': ' + c.v + ' XP') + '"></i>').join('') + '</div>' +
      '<div class="heatleg"><span>Less</span><i class="h0"></i><i class="h1"></i><i class="h2"></i><i class="h3"></i><i class="h4"></i><span>More</span></div></section>' +
      '<section class="pcard"><h2 class="sec">This week <small class="num">' + fmt(week.reduce((x, d) => x + d.v, 0)) + ' XP</small></h2><div class="wbars">' +
      '<span class="goalline" style="bottom:' + Math.round((p.goal / wmax) * 100) + '%"><em>goal</em></span>' +
      week.map((d) => '<div class="wb' + (d.today ? ' today' : '') + (d.v >= p.goal ? ' hit' : '') + '"><i style="height:' + Math.max(2, Math.round((d.v / wmax) * 100)) + '%"></i><span>' + d.l + '</span></div>').join('') + '</div></section>' +
      '<section class="pcard"><h2 class="sec">Memory strength <small class="num">' + fmt(sc.reduce((x, y) => x + y, 0)) + ' words</small></h2>' +
      '<div class="mstack">' + sc.map((n, i) => n ? '<i class="s' + i + '" style="flex:' + n + '" title="' + SN[i] + ': ' + n + '"></i>' : '').join('') + '</div>' +
      '<div class="mleg">' + sc.map((n, i) => '<span><i class="s' + i + '"></i>' + SN[i] + ' <b class="num">' + n + '</b></span>').join('') + '</div></section>' +
      '<button class="btn primary block" data-act="share-card">' + I.share + 'Share my progress</button>';
  }
  function openProfileEdit() {
    const sh = $('#sheet'); const cur = S.profile.avatar || 0;
    sh.innerHTML = '<div class="sheet-bg" data-act="sheet-close"></div><form class="sheet" id="profile-form" autocomplete="off"><div class="grab"></div>' +
      '<h3 style="font-size:1.2rem">Edit profile</h3>' +
      '<label class="f">Display name<input class="inp" id="pf-name" maxlength="24" value="' + esc(displayName()) + '"></label>' +
      '<div class="f" style="font-size:.82rem;font-weight:600;color:var(--dim)">Avatar colour</div>' +
      '<div class="avpick" role="radiogroup">' + AVATARS.map((c, i) => '<button type="button" role="radio" aria-checked="' + (i === cur) + '" class="avopt' + (i === cur ? ' on' : '') + '" data-act="pick-av" data-i="' + i + '" style="background:linear-gradient(135deg,' + c[0] + ',' + c[1] + ')" aria-label="Colour ' + (i + 1) + '">' + esc(initials(displayName())) + '</button>').join('') + '</div>' +
      '<div class="row"><button type="button" class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>';
    sh.hidden = false; sh.dataset.av = String(cur);
  }
  function saveProfileEdit() {
    const name = ($('#pf-name').value || '').trim().slice(0, 24);
    S.profile.name = name; S.profile.avatar = Number($('#sheet').dataset.av || 0);
    if (FB.user && name) { S.account.name = name; FB.user.updateProfile({ displayName: name }).catch(() => {}); }
    touchProfile(); closeSheet(); render(); toast('Profile saved');
  }
  async function shareCard() {
    try { await document.fonts.ready; } catch (e) { /* fonts optional */ }
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); const col = avatarColors(); const p = S.profile, lv = levelOf(p.xp);
    g.fillStyle = '#0D0B1E'; g.fillRect(0, 0, W, H);
    let rg = g.createRadialGradient(W * 0.2, 0, 50, W * 0.2, 0, 900); rg.addColorStop(0, col[0] + 'AA'); rg.addColorStop(1, 'rgba(13,11,30,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    rg = g.createRadialGradient(W, H * 0.55, 50, W, H * 0.55, 800); rg.addColorStop(0, col[1] + '66'); rg.addColorStop(1, 'rgba(13,11,30,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    const disp = '"Bricolage Grotesque", Inter, sans-serif', body = 'Inter, sans-serif';
    g.fillStyle = '#F2EFFF'; g.font = '800 54px ' + disp; g.fillText('Mocab', 80, 120);
    // avatar
    const ag = g.createLinearGradient(80, 200, 300, 420); ag.addColorStop(0, col[0]); ag.addColorStop(1, col[1]);
    g.fillStyle = ag; g.beginPath(); g.arc(190, 310, 110, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.font = '800 92px ' + disp; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(initials(displayName()), 190, 316);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#F2EFFF'; g.font = '800 72px ' + disp; g.fillText(displayName().slice(0, 18), 340, 300);
    g.fillStyle = col[0]; g.font = '700 40px ' + body; g.fillText(rankOf(lv) + ' · Level ' + lv, 340, 362);
    // stats
    const stats = [[String(streakNow()), 'day streak', '#FF6B3D'], [String(learnedCount()), 'words learned', '#FF4FA3'], [String(masteredCount()), 'mastered', '#FFC93C'], [fmt(p.xp), 'total XP', '#3EF2E0']];
    stats.forEach((st, i) => {
      const x = 80 + (i % 2) * 470, y = 460 + Math.floor(i / 2) * 235;
      g.fillStyle = 'rgba(255,255,255,0.06)'; roundRect(g, x, y, 450, 210, 36); g.fill();
      g.fillStyle = st[2]; g.font = '800 110px ' + disp; g.fillText(st[0], x + 40, y + 128);
      g.fillStyle = '#A39BD3'; g.font = '600 36px ' + body; g.fillText(st[1], x + 44, y + 182);
    });
    // heatmap (last 10 weeks)
    const cells = heatCells(10); const hx = 80, hy = 990;
    g.fillStyle = '#A39BD3'; g.font = '600 32px ' + body; g.fillText('Last 10 weeks · ' + cells.filter((x) => x.lvl > 0).length + ' active days', hx, hy - 22);
    const shades = ['rgba(255,255,255,0.07)', col[0] + '55', col[0] + '99', col[0] + 'CC', col[0]];
    const sq = 34, sg = 7;
    cells.forEach((cl, i) => { if (cl.lvl < 0) return; const x = hx + Math.floor(i / 7) * (sq + sg), y = hy + (i % 7) * (sq + sg); g.fillStyle = shades[Math.max(0, cl.lvl)]; roundRect(g, x, y, sq, sq, 5); g.fill(); });
    g.fillStyle = '#6E66A0'; g.font = '500 30px ' + body; g.textAlign = 'right'; g.fillText(location.host + location.pathname.replace(/index\.html$/, ''), W - 80, H - 70);
    const blob = await new Promise((res) => c.toBlob(res, 'image/png'));
    if (!blob) { toast('Could not make the image'); return; }
    const file = new File([blob], 'mocab-progress.png', { type: 'image/png' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: 'My Mocab progress' }); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a2 = document.createElement('a'); a2.href = URL.createObjectURL(blob); a2.download = 'mocab-progress.png'; document.body.appendChild(a2); a2.click();
    setTimeout(() => { URL.revokeObjectURL(a2.href); a2.remove(); }, 1000); toast('Image saved');
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function vMe() {
    const p = S.profile; const lv = levelOf(p.xp); const a = levelStart(lv), b = levelStart(lv + 1);
    const ws = live(); const seen = ws.reduce((s, w) => s + w.seen, 0), corr = ws.reduce((s, w) => s + w.correct, 0);
    const sy = S.sync; const syncCls = SYNCING ? 'busy' : sy.err ? 'err' : sy.lastOk ? 'ok' : '';
    const syncTxt = SYNCING ? 'Syncing…' : sy.err ? 'Sync problem: ' + sy.err : sy.lastOk ? 'Synced ' + ago(sy.lastOk) : sy.url ? 'Not synced yet' : 'Not connected. Words stay on this device only.';
    const sel = (id, val, opts) => '<select class="inp" id="' + id + '">' + opts.map((o) => '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(val) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    const sw = (id, on, label, sub) => '<div class="set"><span>' + label + (sub ? '<small>' + sub + '</small>' : '') + '</span><button class="switch" role="switch" aria-checked="' + !!on + '" data-act="switch" data-k="' + id + '" aria-label="' + esc(label) + '"></button></div>';
    return profileHTML() +
      '<h2 class="sec">Badges <small class="num">' + Object.keys(p.badges).length + ' / ' + BADGES.length + '</small></h2>' +
      '<section class="badges">' + BADGES.map((bd) => '<div class="badge' + (p.badges[bd.id] ? ' on' : '') + '" style="--bc:' + bd.c + '"><span class="md">' + esc(bd.g) + '</span><b>' + esc(bd.name) + '</b><span>' + esc(bd.desc) + '</span></div>').join('') + '</section>' +
      '<h2 class="sec">Settings</h2><section class="card">' +
      '<div class="set"><span>Daily goal</span>' + sel('s-goal', p.goal, [[50, 'Casual · 50 XP'], [150, 'Regular · 150 XP'], [300, 'Serious · 300 XP'], [500, 'Intense · 500 XP']]) + '</div>' +
      '<div class="set"><span>New words per day</span>' + sel('s-new', p.newPerDay, [[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']]) + '</div>' +
      '<div class="set"><span>Voice</span>' + sel('s-accent', p.accent, [['en-US', 'American'], ['en-GB', 'British']]) + '</div>' +
      '<div class="set"><span>Spelling answers<small>Letter tiles are quicker on a phone</small></span>' + sel('s-input', p.input, [['auto', 'Mix both'], ['tiles', 'Letter tiles'], ['keyboard', 'Keyboard']]) + '</div>' +
      '<div class="set"><span>Theme</span>' + sel('s-theme', p.theme, [['system', 'System'], ['dark', 'Dark'], ['light', 'Light']]) + '</div>' +
      sw('autoplay', p.autoplay, 'Play pronunciation automatically') + sw('sound', p.sound, 'Sound effects') + sw('haptics', p.haptics, 'Vibration', 'Android phones') +
      (TTS.ok || TTSCAP ? '' : '<p class="note warn">Words from the library have recorded audio. This browser can’t read your own words aloud, so they skip listening exercises.</p>') + '</section>' +
      (FB.on ? '<h2 class="sec">Account</h2><section class="card">' + (FB.user
        ? '<div class="set"><span>Signed in as <b>' + esc(S.account.name || 'you') + '</b></span><button class="btn small ghost danger" data-act="signout">Sign out</button></div>'
        : '<div class="set"><span>Not signed in<small>Words stay on this device only</small></span><a class="btn small cyan" href="#account">Sign in</a></div>') + '</section>' : '') +
      (CLOUD.db ? '<h2 class="sec">Sync</h2><section class="card"><div class="sync-state ' + (CLOUD.busy ? 'busy' : CLOUD.err ? 'err' : 'ok') + '"><i></i><span>' +
        esc(CLOUD.busy ? 'Saving…' : CLOUD.err ? 'Sync problem (' + CLOUD.err + '). Your words are safe on this device and will upload later.' : (CLOUD.kind === 'fb' ? 'Saved to your Mocab account' : 'Saved to your Claude account') + (CLOUD.last ? ' · ' + ago(CLOUD.last) : '')) +
        '</span></div><p class="dim" style="font-size:.85rem">' + (CLOUD.kind === 'fb' ? 'Sign in on any phone or computer and your words and progress are there.' : 'Open Mocab on any device where you\u2019re signed in to Claude and your words and progress are there.') + '</p></section>' : '') +
      (CLOUD.db || FB.on ? '' : '<h2 class="sec">Google Sheets sync</h2>') + '<form class="card" id="sync-form" autocomplete="off"' + (CLOUD.db || FB.on ? ' hidden' : '') + '>' +
      '<div class="sync-state ' + syncCls + '"><i></i><span>' + esc(syncTxt) + '</span></div>' +
      '<label class="f">Web app link<input class="inp" id="sy-url" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec" value="' + esc(sy.url) + '"></label>' +
      '<label class="f">Secret key<input class="inp" id="sy-secret" type="password" placeholder="The SECRET you set in Code.gs" value="' + esc(sy.secret) + '"></label>' +
      '<div class="row"><button class="btn cyan" type="submit">Save and sync</button>' + (sy.url ? '<button class="btn" type="button" data-act="sync-now">Sync now</button>' : '') + '</div>' +
      '<details class="help"><summary>How to connect a Google Sheet</summary><ol>' +
      '<li>Create a new Google Sheet and open <b>Extensions → Apps Script</b>.</li>' +
      '<li>Paste the code from <code>apps-script/Code.gs</code> and change <code>SECRET</code> to a long phrase only you know.</li>' +
      '<li><b>Deploy → New deployment → Web app</b>. Execute as: <b>Me</b>. Who has access: <b>Anyone</b>. Copy the link.</li>' +
      '<li>Paste the link and your secret here, then tap <b>Save and sync</b>. Do the same on your other devices.</li></ol></details></form>' +
      '<h2 class="sec">Backup</h2><section class="card"><p class="dim" style="font-size:.88rem">A backup file holds every word and all your progress.</p>' +
      '<div class="row"><button class="btn" data-act="export">Export backup</button><label class="btn" for="imp-file">Import backup</label><input type="file" id="imp-file" accept="application/json,.json" class="sr"></div>' +
      '<button class="btn small ghost danger" data-act="reset">Erase everything on this device</button></section>' +
      '<p class="dim" style="text-align:center;font-size:.78rem">Mocab</p>';
  }

  function render() {
    const view = $('#view'); if (!view) return;
    applyTheme();
    let html = '';
    const gate = needsAccount() || VIEW.v === 'account';
    document.body.classList.toggle('gate', gate);
    if (gate) { view.innerHTML = vAccount(); return; }
    switch (VIEW.v) {
      case 'courses': html = vCourses(); break;
      case 'course': html = vCourse(); break;
      case 'add': html = vAdd(); break;
      case 'me': html = vMe(); break;
      default: html = vHome();
    }
    view.innerHTML = html;
    const tab = VIEW.v === 'course' ? 'courses' : VIEW.v;
    $$('.tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
    if (VIEW.v === 'add') { updateDup(); updateImportPreview(); }
  }
  function safeRender() {
    if (SES || VIEW.v === 'add') return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    render();
  }
  function applyTheme() {
    const t = S.profile.theme;
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    const meta = $('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0D0B1E');
  }
  function route() {
    const h = decodeURIComponent(location.hash.slice(1) || 'home');
    const m = h.match(/^course-(\d+)$/);
    const v = m ? 'course' : h, arg = m ? m[1] : '';
    VIEW = { v: ['home', 'courses', 'course', 'add', 'me', 'account'].includes(v) ? v : 'home', arg: arg || '' };
    if (VIEW.v !== 'add') { UI.addLesson = ''; }
    render(); window.scrollTo(0, 0);
  }

  // ======================================================================
  // add / import / edit
  // ======================================================================
  function updateDup() {
    const el = $('#dup'), f = $('#f-word'); if (!el || !f) return;
    const k = norm(primary(f.value));
    if (!k) { el.innerHTML = ''; return; }
    const hits = live().filter((w) => keyOf(w) === k);
    if (!hits.length) { el.innerHTML = ''; return; }
    const c = $('#f-course') ? $('#f-course').value : '';
    const same = hits.find((w) => w.course === c);
    el.innerHTML = '<div class="note' + (same ? ' warn' : '') + '">' + (same
      ? 'Already in this course (' + esc(same.lesson) + ': ' + esc(same.meaning) + ').'
      : 'Already in ' + esc(hits[0].course) + ' · ' + esc(hits[0].lesson) + '. Progress will be shared, so you won’t learn it twice.') + '</div>';
  }
  function addWord(form) {
    const word = $('#f-word').value.trim(), meaning = $('#f-meaning').value.trim();
    const course = $('#f-course').value, lesson = $('#f-lesson').value.trim() || autoLesson(course);
    if (!word || !meaning) return;
    const same = live().find((w) => keyOf(w) === norm(primary(word)) && w.course === course);
    if (same) { toast('That word is already in ' + course); return; }
    const { w, sib } = makeWord({ word, meaning, def: $('#f-def').value, example: $('#f-ex').value, course, lesson });
    UI.addCourse = course;
    UI.addLesson = course === MY ? '' : lesson;
    saveNow(); queueSync();
    toast('Added to ' + course + ' · ' + w.lesson + (sib && sib.stage >= 1 ? ' (already learned elsewhere)' : ''));
    sfx('tap'); buzz(10);
    render();
    const f = $('#f-word'); if (f) f.focus();
  }
  function parseImport(text, lesson0) {
    let lesson = lesson0; const out = [], bad = [];
    for (let line of String(text).split(/\r?\n/)) {
      line = line.trim(); if (!line) continue;
      if (/^#/.test(line)) { lesson = line.replace(/^#+\s*/, '').trim() || lesson; continue; }
      let parts;
      if (line.includes('\t')) parts = line.split('\t');
      else if (line.includes('|')) parts = line.split('|');
      else if (line.includes('=')) parts = line.split('=');
      else if (/\s[–—-]\s/.test(line)) parts = line.split(/\s[–—-]\s/);
      else parts = [line];
      parts = parts.map((s) => s.trim());
      if (parts.length < 2 || !parts[0] || !parts[1]) { bad.push(line); continue; }
      out.push({ word: parts[0].slice(0, 80), meaning: parts[1].slice(0, 120), def: (parts[2] || '').slice(0, 160), example: (parts[3] || '').slice(0, 200), lesson: lesson.slice(0, 60) });
    }
    return { out, bad };
  }
  function updateImportPreview() {
    const ta = $('#f-import'), box = $('#import-preview'), btn = $('#import-btn'); if (!ta || !box) return;
    const lesson = ($('#i-lesson').value || '').trim() || 'Lesson 1';
    const { out, bad } = parseImport(ta.value, lesson);
    if (!out.length && !bad.length) { box.className = 'note'; box.textContent = 'Nothing pasted yet.'; btn.disabled = true; return; }
    const lessons = Array.from(new Set(out.map((r) => r.lesson)));
    box.className = 'note' + (bad.length ? ' warn' : '');
    box.innerHTML = 'Ready: <b>' + plural(out.length, 'word') + '</b> in ' + plural(lessons.length, 'lesson') + ' (' + lessons.slice(0, 4).map(esc).join(', ') + (lessons.length > 4 ? '…' : '') + ').' +
      (bad.length ? '<br>Skipped ' + plural(bad.length, 'line') + ' without a meaning, e.g. “' + esc(bad[0].slice(0, 40)) + '”.' : '');
    btn.disabled = !out.length; btn.textContent = 'Import ' + plural(out.length, 'word');
  }
  function importWords() {
    const course = $('#i-course').value; const lesson = ($('#i-lesson').value || '').trim() || 'Lesson 1';
    const { out } = parseImport($('#f-import').value, lesson);
    let added = 0, skipped = 0;
    for (const r of out) {
      if (live().some((w) => w.course === course && keyOf(w) === norm(primary(r.word)))) { skipped += 1; continue; }
      makeWord(Object.assign({ course }, r)); added += 1;
    }
    saveNow(); queueSync();
    toast('Imported ' + plural(added, 'word') + (skipped ? ' · skipped ' + skipped + ' duplicates' : ''));
    UI.addCourse = course; UI.addTab = 'quick';
    const idx = S.profile.courses.findIndex((c) => c.name === course);
    location.hash = '#course-' + idx;
  }
  function openEdit(id) {
    const w = S.words[id]; if (!w) return;
    const sh = $('#sheet');
    sh.innerHTML = '<div class="sheet-bg" data-act="sheet-close"></div><form class="sheet" id="edit-form" data-id="' + esc(id) + '" autocomplete="off"><div class="grab"></div>' +
      '<div class="top"><h3 style="font-size:1.2rem">Edit word</h3>' + ringsHTML(w.stage) + '</div>' +
      '<label class="f">English<input class="inp" id="e-word" dir="ltr" value="' + esc(w.word) + '" required maxlength="80" autocapitalize="off" spellcheck="false"></label>' +
      '<label class="f">Persian meaning<input class="inp fa" id="e-meaning" dir="rtl" value="' + esc(w.meaning) + '" required maxlength="120"></label>' +
      '<label class="f">Definition<input class="inp" id="e-def" value="' + esc(w.def) + '" maxlength="160"></label>' +
      '<label class="f">Example<input class="inp" id="e-ex" value="' + esc(w.example) + '" maxlength="200"></label>' +
      '<div class="two"><label class="f">Course<select class="inp" id="e-course">' + courseOptions(w.course) + '</select></label>' +
      '<label class="f">Lesson<input class="inp" id="e-lesson" value="' + esc(w.lesson) + '" maxlength="60" required></label></div>' +
      '<p class="dim" style="font-size:.82rem;margin:0">' + (w.stage ? 'Next review: ' + (w.due <= now() ? 'now' : new Date(w.due).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })) + ' · seen ' + w.seen + ' times, ' + (w.seen ? Math.round((w.correct / w.seen) * 100) : 0) + '% right' : 'Not learned yet') + '</p>' +
      '<div class="row"><button type="button" class="btn small" data-act="say-edit">Hear it</button><button type="button" class="btn small ghost" data-act="reset-word">Reset progress</button><button type="button" class="btn small ghost danger" data-act="del-word">Delete</button></div>' +
      '<div class="row"><button type="button" class="btn" data-act="sheet-close">Cancel</button><button class="btn primary" type="submit">Save</button></div></form>';
    sh.hidden = false;
  }
  function closeSheet() { const sh = $('#sheet'); sh.hidden = true; sh.innerHTML = ''; }
  function saveEdit(form) {
    const w = S.words[form.dataset.id]; if (!w) return;
    w.word = $('#e-word').value.trim() || w.word; w.meaning = $('#e-meaning').value.trim() || w.meaning;
    w.def = $('#e-def').value.trim(); w.example = $('#e-ex').value.trim();
    w.course = $('#e-course').value; w.lesson = $('#e-lesson').value.trim() || w.lesson;
    touchWord(w); saveNow(); queueSync(); closeSheet(); render(); toast('Saved');
  }
  function armed(btn, label) {
    if (btn.dataset.armed) return true;
    btn.dataset.armed = '1'; const old = btn.textContent; btn.textContent = label;
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = old; } }, 3500);
    return false;
  }
  function addSample() {
    const L = 'Sample lesson';
    const rows = [
      ['improve', 'بهتر کردن، بهبود دادن', 'to make something better', 'Reading every day will improve your English.'],
      ['borrow', 'قرض گرفتن', 'to take something and give it back later', 'Can I borrow your pen for a minute?'],
      ['reliable', 'قابل اعتماد', 'that you can trust', 'My old car is still very reliable.'],
      ['afford', 'از پسِ هزینه‌اش برآمدن', 'to have enough money for something', 'We can’t afford a new phone this year.'],
      ['complain', 'شکایت کردن', 'to say that you are not happy about something', 'He always complains about the weather.'],
      ['recently', 'اخیراً', 'not long ago', 'I’ve recently started learning to cook.'],
      ['journey', 'سفر (مسیر رفتن)', 'travelling from one place to another', 'The journey to work takes forty minutes.'],
      ['look forward to', 'مشتاقانه منتظرِ چیزی بودن', 'to feel happy about something that will happen', 'I’m looking forward to the weekend.'],
    ];
    for (const r of rows) makeWord({ word: r[0], meaning: r[1], def: r[2], example: r[3], course: MY, lesson: L });
    saveNow(); queueSync(500); render(); toast('Sample lesson added. Tap the big button to start.');
  }

  // ======================================================================
  // backup
  // ======================================================================
  async function exportBackup() {
    const data = JSON.stringify({ app: 'mocab', version: 1, exported: new Date().toISOString(), words: Object.values(S.words), profile: S.profile }, null, 1);
    if (window.claude && typeof window.claude.use === 'function') {
      try {
        const dl = await window.claude.use('downloads');
        if (dl) { await dl.save({ filename: 'mocab-backup-' + dayKey() + '.json', data }); toast('Backup saved'); return; }
      } catch (e) { if (e && e.code === 'declined') return; toast('Could not save the backup here'); return; }
    }
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mocab-backup-' + dayKey() + '.json';
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Backup saved');
  }
  function mergeWords(rows) {
    let n = 0;
    for (const r of rows || []) {
      if (!r || !r.id) continue;
      const w = cleanWord(r); const l = S.words[w.id];
      if (!l || w.updated > (l.updated || 0)) { if (l && l.au && !w.au) w.au = l.au; S.words[w.id] = w; n += 1; }
    }
    return n;
  }
  function cleanWord(r) {
    const n = (v, d) => { const x = Number(v); return Number.isFinite(x) ? x : d; };
    return { id: String(r.id), course: String(r.course || MY), lesson: String(r.lesson || 'Lesson 1'), word: String(r.word || ''), meaning: String(r.meaning || ''),
      def: String(r.def || ''), example: String(r.example || ''), created: n(r.created, now()), updated: n(r.updated, 0), deleted: n(r.deleted, 0) ? 1 : 0,
      stage: n(r.stage, 0), ease: n(r.ease, 2.5), interval: n(r.interval, 0), due: n(r.due, 0), lapses: n(r.lapses, 0), seen: n(r.seen, 0), correct: n(r.correct, 0), au: String(r.au || '') };
  }
  function canon(o) {
    if (Array.isArray(o)) return '[' + o.map(canon).join(',') + ']';
    if (o && typeof o === 'object') return '{' + Object.keys(o).sort().map((k) => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}';
    return JSON.stringify(o);
  }
  function mergeProfile(remote) {
    if (!remote || typeof remote !== 'object') return false;
    const l = S.profile; const newer = (remote.updated || 0) > (l.updated || 0) ? remote : l;
    const m = Object.assign(freshProfile(), newer);
    m.xp = Math.max(l.xp || 0, remote.xp || 0); m.best = Math.max(l.best || 0, remote.best || 0);
    m.maxCombo = Math.max(l.maxCombo || 0, remote.maxCombo || 0); m.speedBest = Math.max(l.speedBest || 0, remote.speedBest || 0);
    m.daily = Object.assign({}, remote.daily || {}); for (const k in l.daily) m.daily[k] = Math.max(m.daily[k] || 0, l.daily[k]);
    m.badges = Object.assign({}, remote.badges || {}, l.badges || {});
    const changedLocal = canon(m) !== canon(l);
    const differsRemote = canon(Object.assign({}, m, { updated: 0 })) !== canon(Object.assign(freshProfile(), remote, { updated: 0 }));
    S.profile = m;
    if (differsRemote) S.profile.updated = now();
    return changedLocal;
  }
  function importBackup(file) {
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!d || d.app !== 'mocab' || !Array.isArray(d.words)) throw new Error('bad');
        const n = mergeWords(d.words); mergeProfile(d.profile); saveNow(); queueSync(); render();
        toast('Backup imported · ' + plural(n, 'word') + ' updated');
      } catch (e) { toast('That file is not a Mocab backup'); }
    };
    r.readAsText(file);
  }

  // ======================================================================
  // Google Sheets sync (Apps Script web app)
  // ======================================================================
  let SYNCING = false, syncTimer = 0;
  function queueSync(delay) {
    if (CLOUD.ready) { clearTimeout(CLOUD.timer); CLOUD.timer = setTimeout(cloudPush, delay == null ? 3000 : delay); }
    if (!S.sync.url || !S.sync.secret) return;
    clearTimeout(syncTimer); syncTimer = setTimeout(() => sync(false), delay == null ? 4000 : delay);
  }

  // ======================================================================
  // Claude account sync (when Mocab runs as a claude.ai page)
  // words live in 48 bucket documents under the viewer's private data/users/<id>/ path
  // ======================================================================
  const CLOUD = { db: null, uid: null, kind: '', base: '', ready: false, busy: false, known: new Set(), timer: 0, err: '', last: 0 };
  const NB = 48;
  function bucketOf(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return 'b' + (h % NB); }
  const profileRef = () => CLOUD.db.doc(CLOUD.base);
  const bucketsRef = () => profileRef().collection('w');
  async function cloudInit() {
    if (!window.claude || typeof window.claude.use !== 'function') return;
    try {
      const pair = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      const db = pair[0], user = pair[1];
      if (!db || !user) return;
      const id = await user.id();
      if (!id) return;
      await cloudStart('claude', db, id, 'data/users/' + id + '/profile');
    } catch (e) { CLOUD.err = (e && (e.message || e.code)) || 'unavailable'; safeRender(); }
  }
  async function cloudStart(kind, db, id, base) {
    CLOUD.kind = kind; CLOUD.db = db; CLOUD.uid = id; CLOUD.base = base; CLOUD.known = new Set(); CLOUD.ready = false;
    if (S.cloud.uid !== id) S.cloud = { uid: id, pushedAt: 0 };
    await cloudPull();
    CLOUD.ready = true;
    safeRender();
    cloudPush();
  }
  function cloudStop() { CLOUD.ready = false; CLOUD.db = null; CLOUD.uid = null; CLOUD.kind = ''; clearTimeout(CLOUD.timer); }
  async function cloudPull() {
    const snap = await bucketsRef().get();
    let changed = 0;
    for (const d of snap.docs) { CLOUD.known.add(d.id); const data = d.data() || {}; changed += mergeWords(Object.values(data.w || {})); }
    const ps = await profileRef().get();
    if (ps.exists && ps.data() && ps.data().p) { if (mergeProfile(ps.data().p)) changed += 1; }
    CLOUD.last = now(); CLOUD.err = '';
    if (changed) { saveNow(); safeRender(); }
    return changed;
  }
  async function cloudPush() {
    if (!CLOUD.ready || CLOUD.busy) return;
    if (navigator.onLine === false) return;
    CLOUD.busy = true;
    const t0 = now(); const since = S.cloud.pushedAt || 0;
    try {
      const groups = {};
      for (const w of Object.values(S.words)) if ((w.updated || 0) > since) (groups[bucketOf(w.id)] = groups[bucketOf(w.id)] || {})[w.id] = w;
      for (const b of Object.keys(groups)) {
        const ref = bucketsRef().doc(b);
        if (CLOUD.kind === 'fb') await ref.set({ w: groups[b] }, { merge: true });
        else if (CLOUD.known.has(b)) await ref.update({ w: groups[b] });
        else { const cur = await ref.get(); if (cur.exists) { CLOUD.known.add(b); await ref.update({ w: groups[b] }); } else { await ref.set({ w: groups[b] }); CLOUD.known.add(b); } }
      }
      if ((S.profile.updated || 0) > since) await profileRef().set(CLOUD.kind === 'fb' ? { p: JSON.parse(JSON.stringify(S.profile)), name: S.account.name || '' } : { p: S.profile });
      S.cloud.pushedAt = t0; CLOUD.last = now(); CLOUD.err = '';
      saveNow();
    } catch (e) {
      CLOUD.err = (e && (e.code || e.message)) || 'unavailable';
      if (e && e.code === 'quota_exceeded') toast('Your cloud storage is full. Delete some courses you no longer use.');
    } finally {
      CLOUD.busy = false;
      if (VIEW.v === 'me') safeRender();
      const dirty = Object.values(S.words).some((w) => (w.updated || 0) > S.cloud.pushedAt) || (S.profile.updated || 0) > S.cloud.pushedAt;
      if (dirty && !CLOUD.err) queueSync(2000);
    }
  }

  // ======================================================================
  // Mocab accounts (Firebase Auth + Firestore), when firebase-config.js has a config
  // ======================================================================
  const FB = { on: !!window.MOCAB_FIREBASE, loaded: false, user: null, auth: null, db: null, err: '', busy: false };
  function loadScript(src) {
    return new Promise((res, rej) => { const el = document.createElement('script'); el.src = src; el.onload = res; el.onerror = rej; document.head.appendChild(el); });
  }
  async function fbInit() {
    if (!FB.on) return;
    try {
      const base = 'https://www.gstatic.com/firebasejs/10.12.2/';
      await loadScript(base + 'firebase-app-compat.js');
      await Promise.all([loadScript(base + 'firebase-auth-compat.js'), loadScript(base + 'firebase-firestore-compat.js')]);
      window.firebase.initializeApp(window.MOCAB_FIREBASE);
      FB.auth = window.firebase.auth(); FB.db = window.firebase.firestore();
      await new Promise((res) => { let first = true; FB.auth.onAuthStateChanged((u) => { onFbUser(u); if (first) { first = false; res(); } }); });
    } catch (e) { FB.err = 'offline'; }
    FB.loaded = true; safeRender();
  }
  async function onFbUser(u) {
    FB.user = u || null;
    if (!u) { if (CLOUD.kind === 'fb') cloudStop(); safeRender(); return; }
    if (S.account.uid && S.account.uid !== u.uid) { S.words = {}; S.profile = freshProfile(); S.cloud = { uid: '', pushedAt: 0 }; }
    S.account = { uid: u.uid, name: u.displayName || String(u.email || '').replace(/@users\.mocab\.app$/, ''), localOnly: false };
    saveNow();
    if (VIEW.v === 'account') location.hash = '#home';
    try { await cloudStart('fb', FB.db, u.uid, 'users/' + u.uid); } catch (e) { CLOUD.err = (e && (e.code || e.message)) || 'unavailable'; safeRender(); }
    backfillAudio();
  }
  const userEmail = (name) => (name.includes('@') ? name.trim() : name.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') + '@users.mocab.app');
  function authError(e) {
    const c = (e && e.code) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(c)) return 'Wrong username or password.';
    if (/email-already-in-use/.test(c)) return 'That username is taken. Pick another one.';
    if (/weak-password/.test(c)) return 'Use a password of at least 6 characters.';
    if (/invalid-email/.test(c)) return 'Use letters and numbers for the username.';
    if (/network/.test(c)) return 'No connection. Check your internet and try again.';
    if (/popup-closed|cancelled-popup/.test(c)) return '';
    if (/too-many-requests/.test(c)) return 'Too many tries. Wait a minute and try again.';
    if (/unauthorized-domain|operation-not-allowed/.test(c)) return 'This sign-in method isn\u2019t switched on yet.';
    return 'Something went wrong (' + c + ').';
  }
  function showAuthError(msg) { const el = $('#auth-err'); if (el) { el.textContent = msg; el.hidden = !msg; } }
  async function authSubmit(create) {
    if (!FB.auth) { showAuthError('No connection. Check your internet and try again.'); return; }
    const name = ($('#a-user').value || '').trim(), pw = $('#a-pass').value || '';
    if (!name || !pw) { showAuthError('Enter a username and a password.'); return; }
    if (create && !/^[A-Za-z0-9._-]{3,30}$/.test(name) && !name.includes('@')) { showAuthError('Usernames use 3 to 30 letters, numbers, dots or dashes.'); return; }
    FB.busy = true; showAuthError(''); $$('#auth-form button').forEach((b) => { b.disabled = true; });
    try {
      if (create) { const cred = await FB.auth.createUserWithEmailAndPassword(userEmail(name), pw); await cred.user.updateProfile({ displayName: name.split('@')[0] }); S.account.name = name.split('@')[0]; }
      else await FB.auth.signInWithEmailAndPassword(userEmail(name), pw);
      toast(create ? 'Account created. Welcome!' : 'Signed in', 'gold');
    } catch (e) { showAuthError(authError(e)); }
    FB.busy = false; $$('#auth-form button').forEach((b) => { b.disabled = false; });
  }
  async function googleSignIn() {
    if (!FB.auth) { showAuthError('No connection. Check your internet and try again.'); return; }
    try { await FB.auth.signInWithPopup(new window.firebase.auth.GoogleAuthProvider()); }
    catch (e) { showAuthError(authError(e)); }
  }
  async function signOut() {
    try { clearTimeout(CLOUD.timer); await cloudPush(); } catch (e) { /* words already saved earlier */ }
    try { await FB.auth.signOut(); } catch (e) { /* ignore */ }
    S.words = {}; S.profile = freshProfile(); S.cloud = { uid: '', pushedAt: 0 }; S.account = { uid: '', name: '', localOnly: false };
    saveNow(); location.hash = '#home'; render(); toast('Signed out');
  }
  const needsAccount = () => FB.on && FB.loaded && !FB.err && !FB.user && !S.account.localOnly;
  function vAccount() {
    return '<section class="welcome"><div class="stack-art"><i></i><i></i><i>Aa</i></div>' +
      '<h1>Welcome to Mocab</h1><p>Sign in so your words and progress are saved to your account and follow you to any phone or computer.</p>' +
      '<button class="btn block" data-act="google"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.5z"/><path fill="#34A853" d="M12 23.5c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.5-2-6.4-4.8H1.8v3A11.5 11.5 0 0 0 12 23.5z"/><path fill="#FBBC05" d="M5.6 14.1a6.9 6.9 0 0 1 0-4.3v-3H1.8a11.5 11.5 0 0 0 0 10.3z"/><path fill="#EA4335" d="M12 4.6c1.7 0 3.2.6 4.4 1.7l3.3-3.3A11.5 11.5 0 0 0 1.8 6.8l3.8 3C6.5 6.6 9 4.6 12 4.6z"/></svg>Continue with Google</button>' +
      '<p class="dim" style="text-align:center;font-size:.82rem">or with a username</p>' +
      '<form id="auth-form" autocomplete="on" style="display:flex;flex-direction:column;gap:10px">' +
      '<input class="inp" id="a-user" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Username" maxlength="60">' +
      '<input class="inp" id="a-pass" type="password" autocomplete="current-password" placeholder="Password (6+ characters)" maxlength="100">' +
      '<div class="note warn" id="auth-err" hidden></div>' +
      '<div class="row"><button class="btn primary" type="submit">Sign in</button><button class="btn" type="button" data-act="signup">Create account</button></div></form>' +
      '<button class="btn ghost" data-act="local-only">Use without an account</button>' +
      '<p class="dim" style="font-size:.78rem;margin:0">Without an account your words stay on this device only. Passwords for username accounts can\u2019t be recovered, so write yours down.</p></section>';
  }

  // ======================================================================
  // library of ready-made courses (library/index.json + one file per course)
  // ======================================================================
  const LIB = { list: null, err: '', busy: {} };
  async function loadLibrary() {
    if (LIB.list) return;
    if (LIB.loading) return LIB.loading;
    LIB.loading = (async () => {
      try { const r = await fetch('library/index.json', { cache: 'no-cache' }); LIB.list = (await r.json()).courses || []; }
      catch (e) { LIB.err = 'Could not load the library. Check your connection.'; }
    })();
    await LIB.loading; LIB.loading = null;
    if (VIEW.v === 'courses' || VIEW.v === 'home') safeRender();
  }
  async function addPack(id) {
    const item = (LIB.list || []).find((x) => x.id === id); if (!item || LIB.busy[id]) return;
    LIB.busy[id] = true; render();
    try {
      const r = await fetch('library/' + item.file);
      const pack = await r.json();
      const n = importPack(pack);
      toast('Added ' + item.name + ' · ' + fmt(n) + ' words', 'gold');
      sfx('combo');
    } catch (e) { toast('Could not download that course. Try again.'); }
    LIB.busy[id] = false; render();
  }
  function importPack(pack) {
    const name = pack.name, t = now();
    if (!S.profile.courses.some((c) => c.name === name)) S.profile.courses.push({ name, color: pack.color || COLORS[S.profile.courses.length % COLORS.length] });
    S.profile.focus = name;
    const best = new Map();
    for (const w of live()) { const k = keyOf(w), b = best.get(k); if (!b || w.stage > b.stage) best.set(k, w); }
    const have = new Set(live().filter((w) => w.course === name).map((w) => w.lesson + '\u0000' + keyOf(w)));
    let n = 0;
    for (const L of pack.lessons || []) {
      for (const row of L.words || []) {
        const word = String(row[0] || '').trim(), fa = String(row[1] || '').trim(); if (!word || !fa) continue;
        const k = norm(primary(word)), lk = L.name + '\u0000' + k;
        if (have.has(lk)) continue; have.add(lk);
        const w = { id: uid() + n.toString(36), course: name, lesson: L.name, word, meaning: fa, def: '', example: String(row[2] || ''), created: t + n, updated: t, deleted: 0,
          stage: 0, ease: 2.5, interval: 0, due: 0, lapses: 0, seen: 0, correct: 0,
          au: L.audio && row[3] != null ? L.audio + '|' + row[3] + '|' + row[4] : '' };
        const sib = best.get(k); if (sib && sib.stage >= 1) for (const f of PROG) w[f] = sib[f];
        S.words[w.id] = w; n += 1;
      }
    }
    touchProfile(); saveNow(); queueSync(500);
    return n;
  }
  async function backfillAudio() {
    await loadLibrary();
    for (const item of LIB.list || []) {
      const ws = live().filter((w) => w.course === item.name);
      if (!ws.length || ws.every((w) => w.au)) continue;
      try {
        const pack = await (await fetch('library/' + item.file)).json();
        const map = new Map();
        for (const L of pack.lessons || []) if (L.audio) for (const row of L.words) if (row[3] != null) map.set(L.name + '\u0000' + norm(primary(row[0])), L.audio + '|' + row[3] + '|' + row[4]);
        for (const w of ws) if (!w.au) { const a = map.get(w.lesson + '\u0000' + keyOf(w)); if (a) w.au = a; }
        saveNow();
      } catch (e) { /* try again next time */ }
    }
  }
  function libraryHTML() {
    if (!LIB.list) { loadLibrary(); return '<p class="dim">' + esc(LIB.err || 'Loading the library…') + '</p>'; }
    return '<section class="lib">' + LIB.list.map((x) => {
      const added = S.profile.courses.some((c) => c.name === x.name) && live().some((w) => w.course === x.name);
      return '<div class="libcard cc-' + esc(x.color) + '"><span class="sw"></span><div class="lt"><b>' + esc(x.name) + '</b><span>' + esc(x.desc) + '</span><span class="num">' + x.units + ' units · ' + fmt(x.words) + ' words</span></div>' +
        (added ? '<span class="btn small ghost" aria-disabled="true">' + I.check.replace('<svg', '<svg style="width:18px;height:18px;fill:var(--good)"') + 'Added</span>'
          : '<button class="btn small cyan" data-act="add-pack" data-id="' + esc(x.id) + '"' + (LIB.busy[x.id] ? ' disabled' : '') + '>' + (LIB.busy[x.id] ? 'Adding…' : 'Add') + '</button>') + '</div>';
    }).join('') + '</section>';
  }
  async function sync(manual) {
    const c = S.sync;
    if (!c.url || !c.secret) { if (manual) toast('Add your Google Sheets link and secret first'); return; }
    if (SYNCING) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { if (manual) toast('You are offline. Mocab will sync later.'); return; }
    SYNCING = true; safeRender();
    const t0 = now();
    const words = Object.values(S.words).filter((w) => (w.updated || 0) > c.pushedAt);
    const profile = (S.profile.updated || 0) > c.pushedAt ? S.profile : null;
    try {
      const res = await fetch(c.url, { method: 'POST', body: JSON.stringify({ secret: c.secret, since: c.srv, words, profile }), redirect: 'follow' });
      const text = await res.text();
      let data; try { data = JSON.parse(text); } catch (e) { throw new Error('The link did not answer like Mocab’s script. Check the deployment.'); }
      if (data.error) throw new Error(data.error === 'bad_secret' ? 'Wrong secret key' : data.error);
      const changed = mergeWords(data.words) + (mergeProfile(data.profile) ? 1 : 0);
      c.srv = Number(data.now) || c.srv; c.pushedAt = t0; c.lastOk = now(); c.err = '';
      if (manual) toast(changed ? 'Synced · ' + plural(changed, 'update') : 'Everything is in sync');
      if (changed) safeRender();
      if (S.profile.updated > t0) queueSync(1500);
    } catch (e) {
      c.err = (e && e.message) || 'Network error';
      if (manual) toast('Sync failed: ' + c.err);
    } finally {
      SYNCING = false; saveNow();
      if (VIEW.v === 'me') safeRender();
    }
  }

  // ======================================================================
  // events
  // ======================================================================
  const ACT = {
    // home
    go: () => smartNext().run(),
    'q-review': () => startReview(dueList()),
    'q-learn': () => { const n = newList(); startLearn(n.slice(0, Math.min(5, Math.max(1, newLeftToday())))); },
    'q-speed': startSpeed,
    'q-tricky': () => { const t = trickyList(); if (!t.length) { toast('No tricky words yet. Nice!'); return; } startReview(t, 'practice'); },
    sample: addSample,
    'add-pack': (el) => addPack(el.dataset.id),
    google: googleSignIn,
    'edit-profile': openProfileEdit,
    'pick-av': (el) => { $('#sheet').dataset.av = el.dataset.i; $$('.avopt').forEach((b) => { const on = b === el; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); }); },
    'share-card': shareCard,
    signup: () => authSubmit(true),
    'local-only': () => { S.account.localOnly = true; saveNow(); location.hash = '#home'; render(); },
    signout: (el) => { if (!armed(el, 'Tap again to sign out')) return; signOut(); },
    // course
    'toggle-lesson': (el) => { const c = S.profile.courses[parseInt(VIEW.arg, 10)]; const k = c.name + '\u0000' + el.dataset.l; UI.open = UI.open === k ? null : k; render(); },
    'learn-lesson': (el) => { const c = S.profile.courses[parseInt(VIEW.arg, 10)]; startLearn(newList(c.name, el.dataset.l)); },
    'practice-lesson': (el) => { const c = S.profile.courses[parseInt(VIEW.arg, 10)]; startReview(dedupe(lessonsOf(c.name).find((l) => l.name === el.dataset.l).words.filter((w) => w.stage >= 1)), 'practice'); },
    'course-learn': () => { const c = S.profile.courses[parseInt(VIEW.arg, 10)]; startLearn(newList(c.name)); },
    'course-review': () => { const c = S.profile.courses[parseInt(VIEW.arg, 10)]; startReview(dueList(c.name)); },
    'add-here': (el) => { const c = S.profile.courses[parseInt(VIEW.arg, 10)]; UI.addCourse = c.name; UI.addTab = 'quick'; UI.pendingLesson = el.dataset.l || ''; },
    'course-color': (el) => { const c = S.profile.courses[parseInt(el.dataset.i, 10)]; c.color = COLORS[(COLORS.indexOf(c.color) + 1) % COLORS.length]; touchProfile(); render(); },
    'course-delete': (el) => {
      const i = parseInt(el.dataset.i, 10); const c = S.profile.courses[i]; const n = live().filter((w) => w.course === c.name).length;
      if (!armed(el, n ? 'Tap again to delete ' + plural(n, 'word') : 'Tap again to delete')) return;
      const t = now(); for (const w of live()) if (w.course === c.name) { w.deleted = 1; touchWord(w, t); }
      S.profile.courses.splice(i, 1); touchProfile(); saveNow(); toast('Course deleted'); location.hash = '#courses';
    },
    // add
    'add-tab': (el) => { UI.addTab = el.dataset.t; render(); },
    'say-field': () => { const f = $('#f-word'); if (f && f.value.trim()) say(f.value); },
    // words
    edit: (el) => openEdit(el.dataset.id),
    'sheet-close': closeSheet,
    'say-edit': () => { const w = S.words[$('#edit-form').dataset.id]; const v = $('#e-word').value; if (w && v.trim() === w.word) speakWord(w); else say(v); },
    'reset-word': (el) => {
      if (!armed(el, 'Tap again to reset')) return;
      const w = S.words[$('#edit-form').dataset.id]; const t = now();
      for (const s of siblings(w)) { Object.assign(s, { stage: 0, ease: 2.5, interval: 0, due: 0, lapses: 0 }); touchWord(s, t); }
      saveNow(); queueSync(); closeSheet(); render(); toast('Progress reset');
    },
    'del-word': (el) => {
      if (!armed(el, 'Tap again to delete')) return;
      const w = S.words[$('#edit-form').dataset.id]; w.deleted = 1; touchWord(w); saveNow(); queueSync(); closeSheet(); render(); toast('Word deleted');
    },
    // me
    switch: (el) => { const k = el.dataset.k; S.profile[k] = !S.profile[k]; touchProfile(); el.setAttribute('aria-checked', String(S.profile[k])); },
    'sync-now': () => sync(true),
    export: exportBackup,
    reset: (el) => {
      if (!armed(el, 'Tap again: this erases every word on this device')) return;
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      S.words = {}; S.profile = freshProfile(); S.sync = { url: '', secret: '', srv: 0, pushedAt: 0, lastOk: 0, err: '' };
      saveNow(); location.hash = '#home'; render(); toast('Everything on this device was erased');
    },
    // session
    quit: quitSession,
    keep: () => { $('#sfoot').innerHTML = ''; if (SES && SES.answered) nextItem(); },
    end: () => { finalize(); closeSession(); },
    say: () => { const it = SES && cur(); if (it) speakWord(S.words[it.id]); },
    know: knowIt,
    got: () => { const f = $('#flip'); if (f && !f.classList.contains('on')) flipCard(); else nextItem(); },
    opt: (el) => { const w = S.words[cur().id]; answer(el.dataset.id === w.id, { chosen: el.dataset.id, yours: el.textContent.replace(/^\d/, '').trim() }); },
    tile: (el) => tilePress(parseInt(el.dataset.k, 10)),
    undo: tileUndo,
    dunno: () => answer(false, {}),
    hint: useHint,
    next: nextItem,
    'sum-next': () => { const run = SES && SES.nextRun; closeSession(); if (run) setTimeout(run, 50); },
    'sum-done': () => closeSession(),
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el) {
      const fn = ACT[el.dataset.act];
      if (fn) { if (el.tagName === 'BUTTON' && el.type !== 'submit') e.preventDefault(); fn(el, e); }
      return;
    }
    const flip = e.target.closest('#flip'); if (flip && SES) flipCard();
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'auth-form') authSubmit(false);
    else if (f.id === 'profile-form') saveProfileEdit();
    else if (f.id === 'add-form') addWord(f);
    else if (f.id === 'import-form') importWords();
    else if (f.id === 'edit-form') saveEdit(f);
    else if (f.id === 'typeform') checkTyped();
    else if (f.id === 'course-form') {
      const name = $('#course-name').value.trim().slice(0, 60); if (!name) return;
      if (S.profile.courses.some((c) => c.name.toLowerCase() === name.toLowerCase())) { toast('You already have that course'); return; }
      S.profile.courses.push({ name, color: COLORS[S.profile.courses.length % COLORS.length] }); touchProfile();
      location.hash = '#course-' + (S.profile.courses.length - 1);
    } else if (f.id === 'sync-form') {
      const url = $('#sy-url').value.trim(), secret = $('#sy-secret').value.trim();
      if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { toast('That doesn’t look like an Apps Script web app link'); return; }
      const changed = url !== S.sync.url;
      S.sync.url = url; S.sync.secret = secret; S.sync.err = '';
      if (changed) { S.sync.srv = 0; S.sync.pushedAt = 0; S.sync.lastOk = 0; }
      saveNow(); if (url) sync(true); else render();
    }
  });
  document.addEventListener('input', (e) => {
    const id = e.target.id;
    if (id === 'f-word') updateDup();
    if (id === 'f-import' || id === 'i-lesson') updateImportPreview();
  });
  document.addEventListener('change', (e) => {
    const t = e.target; const p = S.profile;
    if (t.id === 'f-course' || t.id === 'i-course') {
      UI.addCourse = t.value; UI.addLesson = '';
      const li = $(t.id === 'f-course' ? '#f-lesson' : '#i-lesson'); if (li) li.value = autoLesson(t.value);
      const dl = $(t.id === 'f-course' ? '#lessons-dl' : '#lessons-dl2'); if (dl) dl.innerHTML = lessonDatalist(t.value);
      updateDup(); updateImportPreview();
    }
    const map = { 's-goal': ['goal', Number], 's-new': ['newPerDay', Number], 's-accent': ['accent', String], 's-input': ['input', String], 's-theme': ['theme', String] };
    if (map[t.id]) { p[map[t.id][0]] = map[t.id][1](t.value); touchProfile(); if (t.id === 's-accent') { pickVoice(); say('Hello'); } if (t.id === 's-theme') applyTheme(); }
    if (t.id === 'imp-file' && t.files && t.files[0]) importBackup(t.files[0]);
  });
  document.addEventListener('keydown', (e) => {
    if (!SES) { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); return; }
    const inInput = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';
    if (e.key === 'Escape') { quitSession(); return; }
    if (SES.done) { if (e.key === 'Enter') { e.preventDefault(); ACT['sum-done'](); } return; }
    const it = cur(); if (!it) return;
    if (SES.answered) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextItem(); } return; }
    if (inInput) return;
    if ((it.t === 'mc-en' || it.t === 'mc-fa') && /^[1-4]$/.test(e.key)) { const b = $$('.opt')[Number(e.key) - 1]; if (b) b.click(); return; }
    if (it.t === 'intro') { if (e.key === ' ' && e.target.id !== 'flip') { e.preventDefault(); flipCard(); } else if (e.key === 'Enter' && e.target.id === 'flip') { e.preventDefault(); flipCard(); } else if (e.key === 'Enter') { e.preventDefault(); ACT.got(); } return; }
    if (it.t === 'tiles') {
      if (e.key === 'Backspace') { e.preventDefault(); tileUndo(); return; }
      if (e.key.length === 1 && SES.tiles) {
        const T = SES.tiles; const k = T.tiles.findIndex((ch, i) => ch.toLowerCase() === e.key.toLowerCase() && !T.typed.includes(i));
        if (k >= 0) { e.preventDefault(); tilePress(k); }
      }
    }
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#add' && UI.pendingLesson != null) { UI.addLesson = UI.pendingLesson; UI.pendingLesson = null; route(); UI.addLesson = UI.addLesson || ''; return; }
    route();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { saveNow(); if (S.sync.url) sync(false); }
    else { if (!SES) render(); queueSync(500); if (CLOUD.ready) cloudPull().catch(() => {}); }
  });
  window.addEventListener('online', () => queueSync(500));

  // ======================================================================
  // boot
  // ======================================================================
  load();
  route();
  queueSync(800);
  ttsInit();
  cloudInit().then(backfillAudio);
  fbInit();
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !/claude|claudeusercontent/.test(location.hostname)) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* offline support unavailable */ }); });
  }
  window.Mocab = { S, sync, render }; // handy for debugging in the console
})();
