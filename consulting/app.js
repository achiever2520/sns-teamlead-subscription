/* ============================================================
   app.js — S·FLIP 1:1 컨설팅 포털 v2.0
   Business-PT 톤 리디자인
   · 수강생: 이번 주 → 액션 바 → 요약 바 → 3칸 위젯 / 강의실 · 콘텐츠 · 칼럼
   · 관리자: 오늘 → 액션 바 → 요약 바 → 3칸 위젯 / 브리핑 · DB · 리포트 · 발송
   · localStorage 데모 상태 (MUSE·과제DB·알림톡 API 연결 지점은 화면에 표시)
   ============================================================ */
'use strict';

/* 페이지 모드 — 수강생 화면(index.html)과 관리자 화면(admin/index.html)은 서로 다른 페이지.
   각 페이지가 window.PORTAL_MODE를 선언하면 그 화면으로 고정되고, 전환 버튼은 노출되지 않는다. */
const PORTAL_MODE = window.PORTAL_MODE === 'admin' ? 'admin' : window.PORTAL_MODE === 'student' ? 'student' : null;
const LS_KEY = 'sflip.consulting.v1';
const TOTAL_WEEKS = 12;
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtNum = (n) => Number(n || 0).toLocaleString('ko-KR');
const p2 = (n) => String(n).padStart(2, '0');

/* ---------------- icons ---------------- */
const ICONS = {
  book:'<path d="M3.5 5A1.5 1.5 0 0 1 5 3.5h4.2A1.8 1.8 0 0 1 11 5.3v11.2H5A1.5 1.5 0 0 1 3.5 15z"/><path d="M16.5 5A1.5 1.5 0 0 0 15 3.5h-4.2A1.8 1.8 0 0 0 9 5.3v11.2h6A1.5 1.5 0 0 0 16.5 15z"/>',
  check:'<path d="M4 10.6l4 4 8-9.2"/>',
  chart:'<path d="M3.5 16.5V9M8 16.5V5.5M12.5 16.5v-5M17 16.5V8"/>',
  mic:'<rect x="8" y="3.5" width="4" height="8" rx="2"/><path d="M5.5 10.5a4.5 4.5 0 0 0 9 0M10 15v2.2"/>',
  mail:'<rect x="3" y="5" width="14" height="10" rx="1.5"/><path d="M3.6 6.2L10 11l6.4-4.8"/>',
  users:'<circle cx="7.6" cy="7.4" r="2.6"/><path d="M3 16.2c0-2.3 2-3.7 4.6-3.7s4.6 1.4 4.6 3.7"/><path d="M13.4 5.4a2.4 2.4 0 0 1 0 4.7M14.2 12.7c1.7.4 2.8 1.6 2.8 3.5"/>',
  doc:'<path d="M5 3.5h6l4 4v9H5z"/><path d="M11 3.5v4h4M7.5 11h5M7.5 13.4h3"/>',
  cal:'<rect x="3.5" y="5" width="13" height="11" rx="1.5"/><path d="M3.5 8.6h13M7 3.5v3M13 3.5v3"/>',
  send:'<path d="M3.6 10L16.4 3.6l-3 12.9-3.4-4.4z"/><path d="M10 12.1l-1.5 5-1.6-4.4"/>',
  plus:'<path d="M10 4.6v10.8M4.6 10h10.8"/>',
  print:'<path d="M6 7.5v-4h8v4"/><rect x="3.5" y="7.5" width="13" height="6" rx="1.5"/><path d="M6.5 11.5h7v5h-7z"/>',
  alert:'<path d="M10 3.6l6.9 12.8H3.1z"/><path d="M10 8.6v3.6M10 14.2v.3"/>',
  clock:'<circle cx="10" cy="10" r="6.4"/><path d="M10 6.6V10l2.4 1.4"/>',
  arrow:'<path d="M4 10h11M11.2 6.2L15 10l-3.8 3.8"/>',
  user:'<circle cx="10" cy="7.2" r="3"/><path d="M4.2 16.4c0-2.6 2.6-4.2 5.8-4.2s5.8 1.6 5.8 4.2"/>'
};
function ic(name, cls){ return `<svg class="icon ${cls || ''}" viewBox="0 0 20 20" aria-hidden="true">${ICONS[name] || ''}</svg>`; }

/* ---------------- 날짜 ---------------- */
function weekStart(s, n){ return addDays(parseYmd(s.start), 7 * (n - 1)); }
/* 시작일 기준 주차 (날짜만 보고 계산) */
function dateWeek(s){
  const diff = Math.floor((today0() - parseYmd(s.start)) / DAY_MS);
  return Math.max(1, Math.min(TOTAL_WEEKS, Math.floor(diff / 7) + 1));
}
function consultDateOf(s, n){
  const ws = weekStart(s, n);
  const off = (s.consult.dow - ws.getDay() + 7) % 7;
  return addDays(ws, off);
}

/* ---------------- 회차(세션) 타임라인 ----------------
   · 기본값: 날짜 기준으로 지난 회차는 완료, 이번 회차가 진행 중
   · 관리자가 회차를 완료 처리하거나 날짜를 바꾸면 s.sessions에 남고 그 값이 우선합니다. */
function buildSessions(s){
  const dw = dateWeek(s);
  const stored = Array.isArray(s.sessions) ? s.sessions : [];
  const out = [];
  for (let n = 1; n <= TOTAL_WEEKS; n++){
    const keep = stored.find(x => x && Number(x.n) === n) || {};
    out.push({
      n,
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(keep.date || '')) ? keep.date : ymd(consultDateOf(s, n)),
      done: keep.done === undefined ? n < dw : !!keep.done,
      doneAt: keep.doneAt || null
    });
  }
  return out;
}
function sessDate(s, n){ const arr = buildSessions(s); return parseYmd((arr[n - 1] || arr[0]).date); }
function curSess(s){
  const open = buildSessions(s).find(x => !x.done);
  return open ? open.n : TOTAL_WEEKS;
}
function allSessionsDone(s){ return buildSessions(s).every(x => x.done); }
function curWeek(s){ return Math.max(dateWeek(s), curSess(s)); }
function nextConsult(s){
  const t = today0(), ss = buildSessions(s);
  const open = ss.filter(x => !x.done);
  const cands = (open.length ? open : ss).map(x => ({ week: x.n, date: parseYmd(x.date) }));
  const pick = cands.find(c => c.date >= t) || cands[cands.length - 1];
  return { week: pick.week, date: pick.date, dday: Math.round((pick.date - t) / DAY_MS) };
}
function atTime(d, hhmm){
  const [h, m] = hhmm.split(':').map(Number);
  const x = new Date(d); x.setHours(h, m, 0, 0); return x;
}
function fmtAt(iso){
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getMonth()+1}/${d.getDate()} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
function fmtDate(iso){
  if (!iso) return '';
  const d = typeof iso === 'string' && iso.length === 10 ? parseYmd(iso) : new Date(iso);
  return `${d.getFullYear()}.${p2(d.getMonth()+1)}.${p2(d.getDate())}`;
}

/* ---------------- 계산 ---------------- */
function weekPct(w){
  const done = w.chk.filter(Boolean).length;
  const c = w.chk.length || 1;
  return Math.round((done / c) * 75 + (w.assign ? 25 : 0));
}
function overallPct(s){
  const sum = s.weeks.reduce((a, w) => a + weekPct(w), 0);
  return Math.round(sum / TOTAL_WEEKS);
}
function assignRate(s){
  const cw = curWeek(s);
  const done = s.weeks.slice(0, cw).filter(w => w.assign).length;
  return { done, of: cw, pct: Math.round((done / cw) * 100) };
}
function attendance(s){
  const a = s.attend || { held: 0, attended: 0, logs: [] };
  const held = a.held || 0;
  return { held, attended: a.attended || 0, pct: held ? Math.round((a.attended / held) * 100) : 100, logs: a.logs || [], markedWeek: a.markedWeek || 0 };
}
function compliance(s){
  const cw = curWeek(s);
  const held = Math.max(0, cw - 1);
  let ok = 0; const late = [];
  for (let n = 1; n <= held; n++){
    const w = s.weeks[n-1];
    if (!w.assign) continue;
    const deadline = atTime(sessDate(s, n), '00:00');
    const at = new Date(w.assign.at);
    if (at <= deadline) ok++; else late.push(n);
  }
  return { held, ok, late };
}
function buildWeeks(s){
  const cw = curWeek(s);
  const lateWeeks = s.lateWeeks || [];
  const out = [];
  for (let n = 1; n <= TOTAL_WEEKS; n++){
    let chk = [false, false, false, false];
    let assign = null;
    let cs = null;
    if (n < cw){
      chk = [true, true, true, true];
      const base = atTime(sessDate(s, n), '00:00');
      const submitAt = lateWeeks.includes(n) ? addDays(base, 0.4) : addDays(base, -0.14);
      assign = { kind: 'link', value: `https://www.notion.so/${escapeless(s.handle)}/w${n}`, at: submitAt.toISOString() };
      const cd = atTime(sessDate(s, n), s.consult.time);
      cs = { at: cd.toISOString(), text: CURRICULUM[n-1].cs.slice(), auto: true };
    } else if (n === cw){
      chk = [true, true, false, false];
    }
    out.push({ n, chk, assign, cs, reason: '', late: lateWeeks.includes(n) });
  }
  Object.keys(s.override || {}).forEach(k => {
    const n = Number(k), o = s.override[k], w = out[n-1];
    if (!w) return;
    if (o.chk) w.chk = o.chk.slice();
    if (o.reason) w.reason = o.reason;
    if (o.assign === null) w.assign = null;
  });
  return out;
}
function escapeless(handle){ return String(handle || '').replace(/^@/, '').replace(/[^a-zA-Z0-9._-]/g, ''); }

function seedState(){
  const students = STUDENTS_SEED.map(s => {
    const st = JSON.parse(JSON.stringify(s));
    delete st.override;
    st.weeks = buildWeeks(s);
    st.lateWeeks = s.lateWeeks || [];
    return st;
  });
  ['s1','s2','s3'].forEach(id => {
    const st = students.find(x => x.id === id);
    if (!st) return;
    const cw = curWeek(st);
    if (!st.weeks[cw-1].assign){
      st.weeks[cw-1].assign = { kind:'link', value:`https://www.notion.so/${escapeless(st.handle)}/w${cw}`, at: atTime(addDays(today0(), -1), '21:40').toISOString() };
    }
  });
  const jiwoo = students.find(x => x.id === 's4');
  if (jiwoo){
    jiwoo.weeks[1].assign.at = addDays(atTime(sessDate(jiwoo, 2), '00:00'), 0.42).toISOString();
    jiwoo.weeks[1].late = true;
  }
  return {
    v: 1,
    view: PORTAL_MODE || 'student',
    tab: 'home',
    studentId: 's4',
    openWeek: {},
    pickSess: {},
    columns: JSON.parse(JSON.stringify(COLUMNS_SEED)),
    report: JSON.parse(JSON.stringify(REPORT_SEED)),
    admin: {
      tab: 'today',
      briefFor: 's1',
      filter: 'all',
      q: '',
      month: '2026-12',
      remind: {},
      recoFor: null,
      upDraft: '',
      upFor: 's1',
      nextColumn: NEXT_COLUMN_DEFAULT,
      columnScheduled: false,
      drawer: null,
      drawerStudent: null
    },
    students
  };
}

let S = loadState();
function loadState(){
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw){
      const p = JSON.parse(raw);
      if (p && p.v === 1 && Array.isArray(p.students) && p.students.length){
        p.tab = p.tab || 'home';
        p.view = PORTAL_MODE || (p.view === 'admin' ? 'admin' : 'student');
        p.admin = Object.assign({ tab:'today', briefFor:'s1', filter:'all', q:'', month:'2026-12', remind:{}, recoFor:null, upDraft:'', upFor:'s1', nextColumn:NEXT_COLUMN_DEFAULT, columnScheduled:false, drawer:null }, p.admin || {});
        p.openWeek = p.openWeek || {};
        p.pickSess = p.pickSess || {};
        p.students.forEach(st => { if (!Array.isArray(st.weeks) || st.weeks.length !== TOTAL_WEEKS) st.weeks = buildWeeks(st); if (!st.reco || typeof st.reco !== 'object') st.reco = {}; });
        return p;
      }
    }
  } catch (e){ /* 손상된 저장값은 새 시드로 복구 */ }
  const s = seedState(); if (PORTAL_MODE) s.view = PORTAL_MODE; persist(s); return s;
}
function persist(state){
  try { localStorage.setItem(LS_KEY, JSON.stringify(state || S)); } catch (e){}
}
function save(){ persist(S); }

function student(id){ return S.students.find(s => s.id === id) || S.students[0]; }
function activeStudent(){ return student(S.studentId); }

/* ---------------- 조각 ---------------- */
function ddayLabel(n){ return n === 0 ? 'D-DAY' : n > 0 ? `D-${n}` : `D+${-n}`; }
function initials(name){ return String(name || '?').slice(0, 1); }
function deltaOf(s){
  const cw = curWeek(s);
  const arr = s.followers;
  if (cw < 2) return { d: 0, pct: 0 };
  const d = arr[cw-1] - arr[cw-2];
  const pct = arr[cw-2] ? (d / arr[cw-2]) * 100 : 0;
  return { d, pct };
}
function postsInRange(s, fromOff, toOff){
  return (s.posts || []).filter(p => p.off >= fromOff && p.off <= toOff && !p.planned);
}
function thisWeekPosts(s){
  const dow = today0().getDay();
  const monday = addDays(today0(), -(dow === 0 ? 6 : dow - 1));
  return (s.posts || []).filter(p => {
    const d = addDays(today0(), p.off);
    return d >= monday && d <= addDays(monday, 6);
  });
}
function countByType(list, type){ return list.filter(p => p.type === type).length; }
function recent7(s){ return postsInRange(s, -6, 0); }
function pbar(pct, cls){
  const c = cls || (pct >= 80 ? 'ok' : pct >= 50 ? 'warn' : 'bad');
  return `<div class="pbar"><i class="${c}" style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
}
function stateBadge(w, cw){
  if (w.n < cw) return '<span class="b ok">완료</span>';
  if (w.n === cw) return '<span class="b info">진행 중</span>';
  return '<span class="b">예정</span>';
}

/* ---------------- 회차 · 셀프 회고 조각 ---------------- */
const RECO_FIELDS = [
  ['m1', '오늘 가장 크게 깨달은 것', '예: 저장률이 낮은 건 훅이 아니라 마지막 한 줄 때문이었다'],
  ['m2', '오늘 가장 크게 배운 것', '예: 같은 소재도 표로 재가공하면 저장이 2배'],
  ['m3', '오늘 이후로 꼭 적용할 것', '예: 이번 주 3개 중 1개는 체크리스트 카드로']
];
function recoOf(s, n){
  const r = (s.reco || {})[String(n)] || {};
  return { m1: r.m1 || '', m2: r.m2 || '', m3: r.m3 || '', memo: r.memo || '', at: r.at || null };
}
function hasReco(s, n){ const r = recoOf(s, n); return !!(r.m1 || r.m2 || r.m3 || r.memo); }
function recoCount(s){ let c = 0; for (let n = 1; n <= TOTAL_WEEKS; n++) if (hasReco(s, n)) c++; return c; }
function pickedSess(s){
  const v = Number((S.pickSess || {})[s.id]);
  return (v >= 1 && v <= TOTAL_WEEKS) ? v : curWeek(s);
}
function sessBadge(x, cw){
  if (x.done) return '<span class="b ok">완료</span>';
  if (x.n === cw) return '<span class="b info">진행 중</span>';
  if (x.n < cw) return '<span class="b warn">미완료</span>';
  return '<span class="b">예정</span>';
}
function setSession(s, n, patch){
  if (!Array.isArray(s.sessions)) s.sessions = buildSessions(s);
  const row = s.sessions.find(x => Number(x.n) === n);
  if (!row) return;
  Object.assign(row, patch);
}

/* ---------------- shell ---------------- */
const STUDENT_TABS = [['home','이번 주'],['room','강의실'],['course','개념 강의'],['content','콘텐츠'],['column','칼럼']];
const ADMIN_TABS = [['today','오늘'],['brief','5분 브리핑'],['db','수강생 DB'],['report','월간 리포트'],['send','발송 센터']];

function renderSeg(){
  const seg = $('.seg');
  if (!seg) return;
  if (PORTAL_MODE){ seg.hidden = true; return; }
  $$('.seg button', seg).forEach(b => b.setAttribute('aria-selected', b.dataset.view === S.view ? 'true' : 'false'));
}
function renderNav(){
  const nav = $('#nav');
  if (S.view === 'student'){
    const st = activeStudent();
    nav.innerHTML = STUDENT_TABS.map(([k, l]) =>
      `<button type="button" data-tab="${k}" aria-current="${S.tab === k}">${l}${
        k === 'room' ? `<small>W${curWeek(st)}</small>`
        : k === 'course' ? `<small>${courseDone(st)}/${COURSE_TOTAL}</small>` : ''}</button>`).join('');
  } else {
    const d1 = S.students.filter(s => nextConsult(s).dday === 1).length;
    nav.innerHTML = ADMIN_TABS.map(([k, l]) => {
      const tail = k === 'db' ? `<small>${S.students.length}</small>` : k === 'brief' && d1 ? `<small>${d1}</small>` : '';
      return `<button type="button" data-tab="${k}" aria-current="${S.admin.tab === k}">${l}${tail}</button>`;
    }).join('');
  }
}

/* ---------------- 수강생 · 상단 ---------------- */
function heroStudentHTML(s){
  const cw = curWeek(s), nc = nextConsult(s), cur = CURRICULUM[cw-1], w = s.weeks[cw-1];
  const submitted = !!w.assign;
  const isD1 = nc.dday <= 1;
  const lead = `${cur.title} · 다음 컨설팅 ${mdwLabel(nc.date)} ${s.consult.time}`;
  const until = submitted ? atTime(nc.date, s.consult.time) : atTime(addDays(today0(), 1), '00:00');
  return `
  <section class="card hero">
    <div class="hero-l">
      <div class="kicker">
        <span>${fmtDate(ymd(today0()))} (${WD_KO[today0().getDay()]})</span><span class="sep"></span>
        <span>${cw}회차 · 총 ${TOTAL_WEEKS}회차</span>
      </div>
      <h1>${cw}회차 컨설팅 &amp; 과제</h1>
      <p class="lead">${esc(lead)}</p>
    </div>
    <div class="hero-r">
      <div class="hr-row">
        ${submitted ? '<span class="b ok"><span class="d"></span>과제 제출 완료</span>' : '<span class="b warn"><span class="d"></span>과제 미제출</span>'}
        ${isD1 ? `<span class="b ${nc.dday === 0 ? 'acc' : ''}">${nc.dday === 0 ? '오늘 컨설팅' : 'D-1'}</span>` : `<span class="b">${ddayLabel(nc.dday)}</span>`}
      </div>
      <div class="hr-row">
        <span class="meta">${submitted ? '컨설팅 시작까지' : '제출 마감까지'} <b class="cd" id="cdText" data-until="${until.toISOString()}">--:--:--</b></span>
        <button type="button" class="btn btn-dark" data-tab="room">${ic('book')}강의실 열기</button>
      </div>
    </div>
  </section>`;
}

function tilesStudentHTML(s){
  const cw = curWeek(s), nc = nextConsult(s), w = s.weeks[cw-1];
  const submitted = !!w.assign;
  const tw = thisWeekPosts(s);
  const csCount = s.weeks.filter(x => x.cs).length;
  const nextCol = S.columns.find(c => !c.open);
  const dueText = submitted ? `제출 ${fmtAt(w.assign.at)}` : (nc.dday <= 1 ? '마감 오늘 24:00' : `마감 D-${nc.dday - 1}`);
  const items = [
    ['room', 'book', 't-mint', '강의실', `W${p2(cw)} · 자료·요약`],
    ['room', 'check', submitted ? 't-slate' : 't-amber', submitted ? '과제 완료' : '과제 제출', dueText],
    ['content', 'chart', 't-blue', '콘텐츠 현황', `이번 주 ${tw.length}건`],
    ['room', 'mic', 't-violet', '컨설팅 요약', `${csCount}회 업로드`],
    ['column', 'mail', 't-rose', '칼럼 수신함', nextCol ? `W${p2(nextCol.w)} 예약` : '전체 열람']
  ];
  return `<div class="tiles">${items.map(([tab, icon, tint, label, meta]) =>
    `<button type="button" class="tile ${tint}" data-tab="${tab}">
       <span class="t-ic">${ic(icon)}</span>
       <span class="t-t"><b>${label}</b><span>${esc(meta)}</span></span>
     </button>`).join('')}</div>`;
}

function kpisStudentHTML(s){
  const cw = curWeek(s), at = attendance(s), ar = assignRate(s), cmp = compliance(s), dl = deltaOf(s);
  const followers = s.followers[cw-1] || 0;
  const spark = s.followers.slice(0, Math.max(2, cw));
  return `
  <div class="grid g3">
    <div class="kpi">
      <div class="k-l"><span>출석률</span>${at.logs.length ? `<span class="b">일정 변경 ${at.logs.length}회</span>` : ''}</div>
      <div class="k-v">${at.pct}<small>%</small></div>
      <div class="k-m"><span>${at.attended}/${at.held}회 출석</span></div>
      ${pbar(at.pct, at.pct >= 90 ? 'ok' : 'warn')}
    </div>
    <div class="kpi">
      <div class="k-l"><span>과제 이행률</span><span class="b ${ar.pct === 100 ? 'ok' : ar.pct >= 70 ? '' : 'warn'}">${ar.done}/${ar.of}주</span></div>
      <div class="k-v">${ar.pct}<small>%</small></div>
      <div class="k-m"><span>마감 준수 ${cmp.ok}/${cmp.held || 0}회</span>${cmp.late.length ? `<span>· ${cmp.late.map(n => 'W' + n).join(' ')} 지연</span>` : ''}</div>
      ${pbar(ar.pct, ar.pct === 100 ? 'ok' : 'ink')}
    </div>
    <div class="kpi">
      <div class="k-l"><span>콘텐츠 · 팔로워</span><span class="b ${dl.d >= 0 ? 'ok' : 'bad'}">${dl.d >= 0 ? '+' : ''}${dl.pct.toFixed(1)}%</span></div>
      <div class="k-v">${fmtNum(followers)}<small>명</small></div>
      <div class="k-m"><span>${dl.d >= 0 ? '+' : ''}${fmtNum(dl.d)}명 · 최근 7일 ${recent7(s).length}건</span></div>
      <div class="spark">${sparkSVG(spark)}</div>
    </div>
  </div>`;
}

function sparkSVG(vals){
  const W = 130, H = 30, pad = 2;
  const max = Math.max(...vals), min = Math.min(...vals), span = Math.max(1, max - min);
  const x = i => pad + (i * (W - pad * 2)) / Math.max(1, vals.length - 1);
  const y = v => pad + (1 - (v - min) / span) * (H - pad * 2 - 2);
  const d = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${d}" fill="none" stroke="#15171C" stroke-width="1.2" stroke-linejoin="round"/>
    <circle cx="${x(vals.length-1).toFixed(1)}" cy="${y(vals[vals.length-1]).toFixed(1)}" r="1.8" fill="#15171C"/>
  </svg>`;
}

/* ---------------- 수강생 · 요약 바 ---------------- */
function sbarStudentHTML(s){
  const cw = curWeek(s), nc = nextConsult(s), ar = assignRate(s), at = attendance(s);
  return `
  <div class="sbar">
    <div><span class="lb">다음 일정</span><span class="vv">${mdwLabel(nc.date)} ${s.consult.time}</span><span class="b ${nc.dday <= 1 ? 'acc' : ''}">${ddayLabel(nc.dday)}</span></div>
    <div><span class="lb">진행</span><span class="vv">${cw}회차</span><span class="lb sep">/ 총 12회차 · ${overallPct(s)}%</span></div>
    <div><span class="lb">출석</span><span class="vv">${at.pct}%</span><span class="lb">과제</span><span class="vv">${ar.pct}%</span></div>
    <div>
      <span class="lb">계정</span>
      <select class="sel-mini" data-sel="student" aria-label="데모 수강생 계정 전환">
        ${S.students.map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${esc(x.name)} · ${esc(x.biz)}</option>`).join('')}
      </select>
    </div>
  </div>`;
}

/* ---------------- 수강생 · 강의실 ---------------- */
function roomHTML(s){
  const cw = curWeek(s);
  const raw = S.openWeek[s.id];
  const open = raw === undefined ? cw : raw;
  const sel = open > 0 ? open : cw;
  return `
  <div class="between" style="margin:2px 0 -2px">
    <div class="kicker">강의실 · 12주 커리큘럼</div>
  </div>
  <div class="room">
    <div class="wlist">
      ${s.weeks.map(w => weekRowHTML(s, w, cw, open)).join('')}
    </div>
    <div class="side">
      ${sidePanelHTML(s, s.weeks[sel-1], cw)}
    </div>
  </div>`;
}

function weekRowHTML(s, w, cw, open){
  const cur = CURRICULUM[w.n-1];
  const on = open === w.n;
  const pct = weekPct(w);
  const meta = w.n > cw
    ? `${cur.tag} · 다음 주에 열립니다`
    : `${cur.tag} · 실행 포인트 ${w.chk.filter(Boolean).length}/${w.chk.length} · 과제 ${w.assign ? '제출' : '미제출'}`;
  return `
  <div class="wrow ${on ? 'on' : ''}">
    <button type="button" class="wbtn" data-act="toggleWeek" data-week="${w.n}" aria-expanded="${on}">
      <span class="w-n">W${p2(w.n)}</span>
      <span class="w-t"><b>${esc(cur.title)}</b><span>${esc(meta)}</span></span>
      <span class="w-badges">${w.n > cw ? '' : stateBadge(w, cw)}</span>
      <span class="w-p">${w.n > cw ? '' : `<span class="pw">${pbar(pct, w.n === cw ? 'ink' : 'ok')}<span>${pct}%</span></span>`}</span>
      <span class="w-caret">▼</span>
    </button>
    ${on ? weekBodyHTML(s, w, cur, cw) : ''}
  </div>`;
}

function weekBodyHTML(s, w, cur, cw){
  const files = cur.files.map(f => `
    <div class="file">
      <span class="fk">${f.k === 'pdf' ? 'PDF' : f.k === 'ppt' ? 'PPT' : 'XLS'}</span>
      <span class="ft"><b>${esc(f.name)}</b><span>${esc(f.meta)}</span></span>
      <button type="button" class="btn btn-xs" data-act="fileView" data-file="${esc(f.name)}">보기</button>
    </div>`).join('');
  const cs = w.cs;
  return bookingBody(files, cur, cs, w);
}
function bookingBody(files, cur, cs, w){
  return `
  <div class="wbody">
    <div class="grid g2">
      <div class="mini">
        <div class="mini-h"><h4>강의 자료</h4><span>${w.n}주차</span></div>
        ${files}
      </div>
      <div class="mini">
        <div class="mini-h"><h4>강의 요약본 — 3줄 핵심</h4><span>W${p2(w.n)}</span></div>
        <p>${esc(cur.sum)}</p>
      </div>
    </div>
    <div class="csbox" style="margin-top:10px">
      <div class="cs-h">
        <b>컨설팅 요약본</b>
        ${cs ? '<span class="b ok">자동 업로드</span>' : '<span class="b">컨설팅 후 반영</span>'}
        <span>${cs ? fmtAt(cs.at) + ' 업로드' : '녹음 · 메모 → 자동'}</span>
      </div>
      ${cs ? `<ul>${cs.text.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`
           : `<div class="empty">🎙 ${w.n}주차 컨설팅이 끝나면 요약이 이 자리에 자동으로 올라옵니다.</div>`}
    </div>
  </div>`;
}

function sidePanelHTML(s, w, cw){
  const cur = CURRICULUM[w.n-1];
  const future = w.n > cw;
  const doneN = w.chk.filter(Boolean).length;
  const chks = cur.chk.map((label, i) => `
    <div class="chk ${w.chk[i] ? 'on' : ''}" role="checkbox" aria-checked="${w.chk[i] ? 'true' : 'false'}"
      ${future ? 'aria-disabled="true"' : `tabindex="0" data-act="toggleChk" data-week="${w.n}" data-idx="${i}"`}
      aria-label="${esc(label)}">
      <span class="chk-box" aria-hidden="true"></span>
      <span class="chk-t">${esc(label)}${(!w.chk[i] && w.reason && i === 2) ? `<span class="note">수강생 메모: ${esc(w.reason)}</span>` : ''}</span>
    </div>`).join('');

  const deadline = w.n === cw ? 'D-1 자정' : mdwLabel(sessDate(s, w.n));
  const submitted = w.assign;
  const assign = submitted
    ? `<div class="done-box">
         <span class="di">✓</span>
         <div style="min-width:0">
           <b>제출 완료 · ${submitted.kind === 'link' ? '링크' : submitted.kind === 'text' ? '텍스트' : '파일명'}${w.late ? ' (마감 후)' : ''}</b>
           <span>${fmtAt(submitted.at)} · ${esc(String(submitted.value).slice(0, 60))}</span>
           <button type="button" class="btn btn-xs" style="margin-top:6px" data-act="unsubmit" data-week="${w.n}">다시 제출</button>
         </div>
       </div>`
    : future
      ? `<div class="note">🔒 ${w.n}주차 과제는 ${w.n - cw}주 뒤에 열립니다.</div>`
      : `<div class="af">
           <div class="kinds" role="group" aria-label="제출 형식">
             <button type="button" class="on" data-act="aKind" data-kind="link">링크</button>
             <button type="button" data-act="aKind" data-kind="text">텍스트</button>
             <button type="button" data-act="aKind" data-kind="file">파일명</button>
           </div>
           <input class="inp" id="af-${s.id}-${w.n}" placeholder="제출 링크를 붙여넣으세요" aria-label="${w.n}주차 과제 제출">
           <button type="button" class="btn btn-dark btn-block btn-sm" style="margin-top:10px" data-act="submitAssign" data-week="${w.n}">과제 제출</button>
         </div>`;

  return `
  <div class="card">
    <div class="card-h"><h3>실행 포인트</h3><span class="hint-t">${doneN}/${cur.chk.length} 완료 · W${p2(w.n)}</span></div>
    <div class="card-b">
      ${chks}
    </div>
  </div>
  <div class="card">
    <div class="card-h"><h3>${w.n}주차 과제</h3><span class="hint-t">마감 ${deadline}</span></div>
    <div class="card-b">
      <p class="task-t">${esc(cur.task)}</p>
      ${assign}
    </div>
  </div>`;
}

/* ---------------- 수강생 · 개념 강의실 (인천프 1기 · 8주 15강) ----------------
   · COURSE 데이터(data.js)에서 그대로 그립니다. 링크·제목은 데이터만 고치면 반영됩니다.
   · 수강 완료 체크는 학생별 s.course.done 에 저장 → localStorage 유지
   · 체크 시에는 사이드바만 다시 그려서 영상 재생 위치가 끊기지 않게 합니다. */
const COURSE_LECTURES = COURSE.reduce((a, w) => a.concat(w.lectures.map(l => Object.assign({ week: w.n, phase: w.phase }, l))), []);
const COURSE_TOTAL = COURSE_LECTURES.filter(l => !l.notice).length;

function courseOf(s){
  if (!s.course || typeof s.course !== 'object') s.course = {};
  if (!s.course.done || typeof s.course.done !== 'object') s.course.done = {};
  if (!s.course.cl || typeof s.course.cl !== 'object') s.course.cl = {};
  return s.course;
}
function clOf(s, n){
  const c = courseOf(s);
  if (!c.cl[n] || typeof c.cl[n] !== 'object') c.cl[n] = {};
  return c.cl[n];
}
function clCount(s, w){
  const m = clOf(s, w.n);
  return (w.checklist || []).filter((_, i) => m[i]).length;
}
function lectureById(id){ return COURSE_LECTURES.find(l => l.id === id) || COURSE_LECTURES[0]; }
function courseSel(s){
  const c = courseOf(s);
  return COURSE_LECTURES.find(l => l.id === c.sel)
    || COURSE_LECTURES.find(l => !l.notice && !c.done[l.id])
    || COURSE_LECTURES[0];
}
function courseDone(s){
  const c = courseOf(s);
  return COURSE_LECTURES.filter(l => !l.notice && c.done[l.id]).length;
}
function coursePct(s){ return Math.round((courseDone(s) / COURSE_TOTAL) * 100); }
function weekDone(s, w){
  const c = courseOf(s), ls = w.lectures.filter(l => !l.notice);
  return { done: ls.filter(l => c.done[l.id]).length, of: ls.length };
}

function courseHTML(s){
  const L = courseSel(s), W = COURSE[L.week - 1], c = courseOf(s);
  const i = COURSE_LECTURES.indexOf(L);
  const prev = i > 0 ? COURSE_LECTURES[i - 1] : null;
  const next = i < COURSE_LECTURES.length - 1 ? COURSE_LECTURES[i + 1] : null;
  const done = !!c.done[L.id];
  const ph = COURSE_PHASES[W.phase - 1];
  const res = W.resources.length
    ? W.resources.map(r => r.url
        ? `<a class="rescard" href="${esc(r.url)}" target="_blank" rel="noopener">
             <span class="rk">자료</span>
             <span class="rt"><b>${esc(r.label)}</b><span>${esc(r.sub)}</span></span>
             <span class="ra">열기 ↗</span>
           </a>`
        : `<div class="rescard soon">
             <span class="rk">자료</span>
             <span class="rt"><b>${esc(r.label)}</b><span>${esc(r.sub)}</span></span>
             <span class="ra"><span class="b">준비 중</span></span>
           </div>`).join('')
    : '<div class="note">이번 주는 별도 자료 없이 영상으로 진행합니다.</div>';

  return `
  <div class="between" style="margin:2px 0 -2px">
    <div class="kicker">개념 강의실 · 인천프 1기 8주 총정리</div>
    <span class="b ok" id="courseTopBadge">완료 ${courseDone(s)} / ${COURSE_TOTAL}강 · ${coursePct(s)}%</span>
  </div>
  <div class="course">
    <div class="cmain">
      <div class="card pcard">
        <div class="phead">
          <div class="kicker">
            <span>W${p2(W.n)}</span><span class="sep"></span>
            <span class="hide-sm">${esc(ph.label)} · ${esc(ph.sub)}</span><span class="sep hide-sm"></span>
            <span>${esc(L.code)}</span>
          </div>
          <span class="b${done ? ' ok' : ''}" id="pBadge">${done ? '수강 완료' : '미수강'}</span>
        </div>
        <div class="play">
          <iframe src="https://www.youtube.com/embed/${esc(L.video)}?rel=0"
            title="${esc(L.title)}" loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
        </div>
        <div class="pbody">
          <h2>${esc(L.title)}</h2>
          <p class="psub">${W.n}주차 「${esc(W.title)}」${L.notice ? ' · 안내 영상 (진도 제외)' : ''}</p>
          <div class="row" style="margin-top:16px;gap:10px">
            <a class="btn btn-dark" href="https://youtu.be/${esc(L.video)}" target="_blank" rel="noopener">유튜브에서 열기 ↗</a>
            <button type="button" class="btn${done ? '' : ' btn-dark'}" id="pToggle" data-act="toggleLecture" data-id="${L.id}">${done ? '✓ 수강 완료' : '수강 완료 체크'}</button>
          </div>

          <div class="goal">
            <span class="g-k">이번 주 목표</span>
            <p>${esc(W.goal)}</p>
          </div>

          <div class="block">
            <h4>이번 주 핵심 개념</h4>
            <ul class="ccpts">${W.concepts.map(x => `<li><b>${esc(x.t)}</b><span>${esc(x.d)}</span></li>`).join('')}</ul>
          </div>

          <div class="block">
            <h4>자료 · 링크</h4>
            <div class="reslist">${res}</div>
          </div>

          ${checklistHTML(s, W)}
          ${tasksHTML(W)}

          <div class="pfoot">
            ${prev ? `<button type="button" class="btn btn-sm" data-act="pickLecture" data-id="${prev.id}">← 이전 강의</button>` : '<span></span>'}
            ${next ? `<button type="button" class="btn btn-sm btn-dark" data-act="pickLecture" data-id="${next.id}">다음 강의 →</button>` : '<span class="mut" style="font-size:14px">8주 마지막 강의입니다</span>'}
          </div>
        </div>
      </div>
    </div>
    <aside class="ctoc" id="courseSide">${courseSideHTML(s)}</aside>
  </div>`;
}

function checklistHTML(s, W){
  const m = clOf(s, W.n), done = clCount(s, W), total = (W.checklist || []).length, full = done === total;
  if (!total) return '';
  return `
  <div class="block">
    <div class="blk-h">
      <h4>이번 주 세팅 체크리스트</h4>
      <span class="clk-count${full ? ' full' : ''}" id="clCount-${W.n}">${done} / ${total}${full ? ' · 이번 주 완료 🔥' : ''}</span>
    </div>
    <div class="clk-list">
      ${W.checklist.map((label, i) => `
        <button type="button" class="clk-item${m[i] ? ' on' : ''}" role="checkbox" aria-checked="${m[i] ? 'true' : 'false'}"
          data-act="toggleCl" data-week="${W.n}" data-idx="${i}" aria-label="${esc(label)}">
          <span class="bx" aria-hidden="true"></span>
          <span class="tx">${esc(label)}</span>
        </button>`).join('')}
    </div>
  </div>`;
}

function tasksHTML(W){
  const list = W.tasks || [];
  if (!list.length) return '';
  return `
  <div class="block">
    <div class="blk-h">
      <h4>과제 양식</h4>
      <span class="blk-sub">복사해서 채워 넣으세요 · 마감 ${esc(W.due)}</span>
    </div>
    <div class="task-list">
      ${list.map((task, i) => `
        <div class="tk">
          <div class="tk-h"><span class="tk-n">${p2(i + 1)}</span><b>${esc(task.title)}</b></div>
          <div class="tk-body">
            ${task.hint ? `<p class="tk-hint">${esc(task.hint)}</p>` : ''}
            <pre class="tk-pre">${esc(task.text)}</pre>
            <div class="tk-f">
              <button type="button" class="btn btn-xs btn-dark" data-act="copyTask" data-week="${W.n}" data-idx="${i}">복사하기</button>
              <span class="tk-note">붙여넣고 내용만 채우면 끝</span>
            </div>
          </div>
        </div>`).join('')}
    </div>
  </div>`;
}

function copyText(text){
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e){ return false; }
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext){
      return navigator.clipboard.writeText(text).then(() => true).catch(fallback);
    }
  } catch (e){ /* fallback */ }
  return Promise.resolve(fallback());
}

/* 체크리스트 체크: 그 줄과 카운터만 갱신 (영상 재생 유지) */
function refreshChecklist(s, w, idx){
  const m = clOf(s, w.n);
  $$(`[data-act="toggleCl"][data-week="${w.n}"]`).forEach(b => {
    if (Number(b.dataset.idx) !== idx) return;
    b.classList.toggle('on', !!m[idx]);
    b.setAttribute('aria-checked', m[idx] ? 'true' : 'false');
  });
  const done = clCount(s, w), total = (w.checklist || []).length, full = done === total;
  const el = $('#clCount-' + w.n);
  if (el){
    el.textContent = `${done} / ${total}${full ? ' · 이번 주 완료 🔥' : ''}`;
    el.classList.toggle('full', full);
  }
}

function courseSideHTML(s){  const c = courseOf(s), doneN = courseDone(s), pct = coursePct(s), cur = courseSel(s);
  const phrows = COURSE_PHASES.map(p => {
    const ls = COURSE_LECTURES.filter(l => l.phase === p.n && !l.notice);
    const dn = ls.filter(l => c.done[l.id]).length;
    return `<div class="phrow"><span>${esc(p.label)} · ${esc(p.sub)}</span><span class="phn">${dn}/${ls.length}</span>
      ${pbar(Math.round((dn / ls.length) * 100), 'ink')}</div>`;
  }).join('');
  return `
  <div class="card prog">
    <div class="card-b">
      <div class="prog-h"><span>전체 진도</span><span class="prog-p">${pct}%</span></div>
      <div class="prog-v">완료 <b>${doneN}</b> / ${COURSE_TOTAL}강 <span>· ${pct}%</span></div>
      ${pbar(pct, pct === 100 ? 'ok' : 'ink')}
      <div class="phrows">${phrows}</div>
    </div>
  </div>
  <div class="card toc">
    <div class="card-h"><h3>목차</h3><span class="hint-t">8주 · ${COURSE_TOTAL}강</span></div>
    <div class="toc-body">
      ${COURSE_PHASES.map(p => `
        <div class="tph"><span class="tph-l">${esc(p.label)} · ${esc(p.sub)}</span><span class="tph-r">${esc(p.range)}</span></div>
        ${p.weeks.map(n => tocWeekHTML(s, COURSE[n - 1], cur)).join('')}
      `).join('')}
      <div class="tnoms">4주차 '정리 및 과제 안내'는 안내 영상이라 진도(15강)에 포함하지 않습니다.</div>
    </div>
  </div>`;
}

function tocWeekHTML(s, w, cur){
  const c = courseOf(s), wd = weekDone(s, w);
  const rows = w.lectures.map(l => {
    const on = l.id === cur.id, done = !!c.done[l.id];
    return `<li class="lec${on ? ' on' : ''}${done ? ' done' : ''}">
      <button type="button" class="lec-chk${done ? ' on' : ''}" role="checkbox" aria-checked="${done}"
        aria-label="${esc(l.title)} 수강 완료" data-act="toggleLecture" data-id="${l.id}"><span aria-hidden="true"></span></button>
      <button type="button" class="lec-b" data-act="pickLecture" data-id="${l.id}" aria-current="${on}">
        <span class="lec-c">${esc(l.code)}</span>
        <span class="lec-t">${esc(l.title)}</span>
        ${l.notice ? '<span class="lec-k">안내</span>' : ''}
      </button>
    </li>`;
  }).join('');
  return `<div class="tweek">
    <div class="tw-h"><b>W${p2(w.n)}</b><span class="tw-n">${esc(w.title)}</span><span class="tw-c">${wd.done}/${wd.of}</span></div>
    <ul class="lecs">${rows}</ul>
  </div>`;
}

/* 체크 시: 사이드바·배지·내비만 갱신 (플레이어 iframe 은 그대로 → 재생 위치 유지) */
function refreshCourse(s, lec){
  const side = $('#courseSide');
  if (side) side.innerHTML = courseSideHTML(s);
  const top = $('#courseTopBadge');
  if (top) top.textContent = `완료 ${courseDone(s)} / ${COURSE_TOTAL}강 · ${coursePct(s)}%`;
  renderNav();
  const sel = courseSel(s);
  if (!lec || sel.id !== lec.id) return;
  const done = !!courseOf(s).done[lec.id];
  const badge = $('#pBadge');
  if (badge){ badge.textContent = done ? '수강 완료' : '미수강'; badge.className = 'b' + (done ? ' ok' : ''); }
  const btn = $('#pToggle');
  if (btn){ btn.textContent = done ? '✓ 수강 완료' : '수강 완료 체크'; btn.classList.toggle('btn-dark', !done); }
}

/* ---------------- 수강생 · 회차 타임라인 + 셀프 회고 ---------------- */
function timelineStudentHTML(s){
  const cw = curWeek(s), ss = buildSessions(s);
  const sel = pickedSess(s), pick = ss[sel - 1];
  const cur = CURRICULUM[sel - 1], w = s.weeks[sel - 1];
  const reco = recoOf(s, sel);
  const doneN = ss.filter(x => x.done).length;
  const allDone = allSessionsDone(s);
  const pct = Math.round((doneN / TOTAL_WEEKS) * 100);
  const locked = sel > cw;
  const d = parseYmd(pick.date);
  const cs = w.cs;

  const steps = ss.map(x => {
    const cls = x.done ? 'done' : (x.n === cw ? 'cur' : (x.n < cw ? 'late' : ''));
    const dd = parseYmd(x.date);
    const state = x.done ? '완료' : (x.n === cw ? '진행 중' : (x.n < cw ? '미완료' : '예정'));
    return `<button type="button" class="step ${cls} ${x.n === sel ? 'on' : ''}" data-act="pickSess" data-n="${x.n}"
      aria-pressed="${x.n === sel}" aria-label="${x.n}회차 ${mdwLabel(dd)} ${state}">
      <span class="s-dot">${x.done ? '✓' : x.n}</span>
      <span class="s-n">${x.n}회차</span>
      <span class="s-d">${mdLabel(dd)}</span>
    </button>`;
  }).join('');

  const record = cs
    ? `<ul class="cslist">${cs.text.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
       <div class="rf-src">${cs.auto ? '컨설팅 요약 자동 업로드' : '관리자 업로드'} · ${fmtAt(cs.at)}</div>`
    : `<div class="note" style="margin-top:2px">${locked
        ? `${sel}회차 컨설팅이 끝나면 요약이 올라옵니다.`
        : '이 회차 요약은 아직 없습니다.'}</div>`;

  const chkCount = w.chk.filter(Boolean).length;
  const chkList = `<div class="sess-chk">
      <div class="sch-h">실행 포인트 <span>${chkCount}/${w.chk.length}</span></div>
      <ul>${cur.chk.map((label, i) => `<li class="${w.chk[i] ? 'on' : ''}"><i></i>${esc(label)}</li>`).join('')}</ul>
    </div>`;

  const fields = RECO_FIELDS.map(([k, label, ph]) => `
    <label class="rf-l"><span class="rl">${label}</span>
      <textarea class="ta rf-ta" rows="2" data-reco="${k}" data-n="${sel}"${locked ? ' disabled' : ''}
        placeholder="${esc(ph)}" aria-label="${sel}회차 ${label}">${esc(reco[k])}</textarea>
    </label>`).join('');

  return `
  <section class="card sess">
    <div class="sess-top">
      <div class="sess-h">
        <div class="sess-total"><b>총 ${TOTAL_WEEKS}회차</b>
          <span>· 현재 <b class="cur-n">${allDone ? '수료' : cw + '회차'}</b></span></div>
      </div>
      <div class="sess-meta">
        <div class="row" style="gap:8px;justify-content:flex-end">
          <span class="b ok">완료 ${doneN}</span>
          <span class="b">예정 ${TOTAL_WEEKS - doneN - (allDone ? 0 : 1)}</span>
          <span class="b">회고 ${recoCount(s)}/${doneN}</span>
        </div>
        <div class="sess-bar"><span class="tnum">${pct}%</span><div class="pbar"><i class="ink" style="width:${pct}%"></i></div></div>
      </div>
    </div>
    <div class="steps" aria-label="회차 타임라인">${steps}</div>
    <div class="sess-body">
      <div>
        <div class="sess-rh"><h4>${sel}회차 컨설팅 기록</h4>${sessBadge(pick, cw)}</div>
        <div class="sess-sub">${esc(cur.title)} · ${mdwLabel(d)} ${s.consult.time}</div>
        ${record}
        ${chkList}
        <div class="sess-foot">
          <span>과제 <b>${w.assign ? '제출' : (locked ? '예정' : '미제출')}</b></span>
          <button type="button" class="btn btn-xs link-btn" data-act="openSessRoom" data-n="${sel}">강의실에서 보기</button>
        </div>
      </div>
      <div>
        <div class="sess-rh"><h4>셀프 회고</h4><span class="hint-t">${sel}회차 · ${reco.at ? `저장됨 ${fmtAt(reco.at)}` : '작성 전'}</span></div>
        ${locked
          ? `<div class="note" style="margin:0 0 12px">${sel}회차는 진행 전입니다. 컨설팅이 끝나면 회고를 남길 수 있습니다.</div>`
          : ''}
        <div class="rf">${fields}</div>
        <div class="rf-foot">
          <button type="button" class="btn btn-sm btn-dark" data-act="saveReco" data-n="${sel}"${locked ? ' disabled' : ''}>회고 저장</button>
          <span class="rf-hint">${reco.at ? `마지막 저장 ${fmtAt(reco.at)}` : '회차별 저장'}</span>
        </div>
        <input class="inp rf-memo" type="text" data-reco="memo" data-n="${sel}" value="${esc(reco.memo)}"
          placeholder="자유 메모 (선택)" aria-label="${sel}회차 자유 메모"${locked ? ' disabled' : ''}>
      </div>
    </div>
  </section>`;
}

/* ---------------- 수강생 · 콘텐츠 ---------------- */
function contentDashHTML(s){
  const cw = curWeek(s);
  const tw = thisWeekPosts(s);
  const th = countByType(tw, '스레드'), ig = countByType(tw, '인스타') + countByType(tw, '릴스');
  const r7 = recent7(s);
  const dow = today0().getDay();
  const monday = addDays(today0(), -(dow === 0 ? 6 : dow - 1));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const muse = s.muse || { hook: 0, save: 0, retention: 0, points: [] };
  const ringLen = 2 * Math.PI * 34;
  const ringOff = ringLen * (1 - muse.hook / 100);

  const cal = `<div class="wkdays">
    ${days.map(d => {
      const list = (s.posts || []).filter(p => addDays(today0(), p.off).getTime() === d.getTime());
      const isToday = d.getTime() === today0().getTime();
      return `<div class="wd ${isToday ? 'today' : ''}">
        <div class="wd-d">${mdLabel(d)} (${['일','월','화','수','목','금','토'][d.getDay()]})</div>
        <div class="wd-p">${list.length
          ? list.map(p => `<span class="pchip ${p.planned ? 'plan' : p.type === '스레드' ? 'th' : 'ig'}" title="${esc(p.title)}">${p.planned ? '예정' : p.type === '스레드' ? '스레드' : '인스타'} · ${p.at} <span style="opacity:.75">${esc(p.title)}</span></span>`).join('')
          : '<span class="mut">—</span>'}</div>
      </div>`;
    }).join('')}
  </div>`;

  return `
  <div class="between" style="margin:2px 0 -2px">
    <div class="kicker">콘텐츠 · @${esc(escapeless(s.handle))}</div>
    <div class="row" style="gap:8px"><span class="b ok">계정 연동됨</span></div>
  </div>

  <div class="grid g2">
    <div class="card">
      <div class="card-h"><h3>주간 업로드 트래킹</h3><span class="hint-t">${mdLabel(monday)} – ${mdLabel(addDays(monday, 6))}</span></div>
      <div class="card-b">
        <div class="stat3">
          <div><span>이번 주 스레드</span><b>${th}<small>개</small></b><em>목표 3개</em></div>
          <div><span>이번 주 인스타</span><b>${ig}<small>개</small></b><em>릴스 · 피드</em></div>
          <div><span>최근 7일</span><b>${r7.length}<small>건</small></b><em>스레드 ${countByType(r7,'스레드')} · IG ${r7.length - countByType(r7,'스레드')}</em></div>        </div>
        ${cal}
        <div class="legend">
          <span><i style="background:#F2F7FD;border-color:#DAE7F6"></i>스레드</span>
          <span><i style="background:#FDF6F7;border-color:#F3E1E4"></i>인스타</span>
          <span><i style="background:#F7F8FA;border-style:dashed"></i>예정</span>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-h"><h3>MUSE 1차 콘텐츠 분석</h3><span class="hint-t">최근 10개 기준</span></div>
      <div class="card-b">
        <div class="muse-top">
          <div class="ring" aria-label="후킹 점수 ${muse.hook}점">
            <svg viewBox="0 0 86 86">
              <circle cx="43" cy="43" r="34" fill="none" stroke="#EFF1F5" stroke-width="6"></circle>
              <circle cx="43" cy="43" r="34" fill="none" stroke="${muse.hook >= 80 ? '#12776A' : muse.hook >= 70 ? '#15171C' : '#D9543A'}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${ringLen.toFixed(1)}" stroke-dashoffset="${ringOff.toFixed(1)}"></circle>
            </svg>
            <div class="rv"><div><b>${muse.hook}</b><span>후킹 점수</span></div></div>
          </div>
          <div class="muse-scores">
            <div><span>저장 전환</span><b>${muse.save}<i>%</i></b></div>
            <div><span>완독률</span><b>${muse.retention}<i>%</i></b></div>
            <div><span>프로필 방문</span><b>${fmtNum(Math.round((s.followers[cw-1] || 0) * 0.28))}</b></div>
          </div>
        </div>
        <div style="margin-top:12px;padding-top:11px;border-top:1px solid var(--ln2)">
          <div class="mini-h"><h4>개선 포인트 3가지</h4><span>1차 진단</span></div>
          <ul class="plist">${muse.points.map((t, i) => `<li><span class="no">${i+1}</span><span>${esc(t)}</span></li>`).join('')}</ul>
        </div>
        <div class="note" style="margin-top:14px">계정 톤 · ${esc(s.tone)}</div>
      </div>
    </div>
  </div>

  <div class="grid g2">
    <div class="card">
      <div class="card-h"><h3>팔로워 증가 추세</h3><span class="hint-t">주차별 · ${cw}주</span></div>
      <div class="card-b">
        ${followerChart(s, cw)}
        <div class="legend"><span>시작 ${fmtNum(s.followers[0] || 0)} → 현재 ${fmtNum(s.followers[cw-1] || 0)}명</span></div>
      </div>
    </div>
    <div class="card">
      <div class="card-h"><h3>전환 지표</h3><span class="hint-t">MUSE 연동</span></div>
      <div class="card-b">
        <ul class="rates">
          <li><span class="rl">저장 전환율</span><span class="rv">${muse.save}%</span>${pbar(muse.save * 12, 'ink')}</li>
          <li><span class="rl">완독률</span><span class="rv">${muse.retention}%</span>${pbar(muse.retention, 'ink')}</li>
          <li><span class="rl">프로필 → 폼 전환</span><span class="rv">${Math.max(2, Math.round(muse.save * 1.4))}%</span>${pbar(muse.save * 1.4 * 6, 'ink')}</li>
          <li><span class="rl">주간 업로드 목표</span><span class="rv">${Math.min(100, Math.round(((th + ig) / 5) * 100))}%</span>${pbar(Math.min(100, Math.round(((th + ig) / 5) * 100)), 'ink')}</li>
        </ul>
      </div>
    </div>
  </div>`;
}

function followerChart(s, cw){
  const vals = s.followers.slice(0, Math.max(2, cw));
  const W = 520, H = 160, padL = 54, padR = 12, padT = 14, padB = 24;
  const max = Math.max(...vals) * 1.06, min = Math.min(...vals) * 0.92;
  const span = Math.max(1, max - min);
  const x = i => padL + (i * (W - padL - padR)) / Math.max(1, vals.length - 1);
  const y = v => padT + (1 - (v - min) / span) * (H - padT - padB);
  const pts = vals.map((v, i) => [x(i), y(v)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length-1][0].toFixed(1)},${(H-padB)} L${pts[0][0].toFixed(1)},${(H-padB)} Z`;
  const grid = [0, .5, 1].map(k => {
    const v = min + span * k, yy = y(v);
    return `<line class="gl" x1="${padL}" y1="${yy.toFixed(1)}" x2="${W-padR}" y2="${yy.toFixed(1)}"></line>
            <text x="4" y="${(yy+4).toFixed(1)}">${fmtNum(Math.round(v))}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="주차별 팔로워 증가 추세">
    <defs><linearGradient id="gInk" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#15171C" stop-opacity=".10"></stop>
      <stop offset="100%" stop-color="#15171C" stop-opacity="0"></stop>
    </linearGradient></defs>
    ${grid}
    <path class="ar" d="${area}"></path>
    <path class="ln" d="${line}"></path>
    ${pts.map((p, i) => `<circle class="pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length-1 ? 3.6 : 0}" style="stroke-width:1.6"><title>W${i+1} · ${fmtNum(vals[i])}명</title></circle>`).join('')}
    ${pts.map((p, i) => (i % Math.ceil(pts.length / 6) === 0 || i === pts.length-1)
      ? `<text x="${p[0].toFixed(1)}" y="${H-6}" text-anchor="middle">W${i+1}</text>` : '').join('')}
  </svg>`;
}

/* ---------------- 수강생 · 칼럼 ---------------- */
function columnHTML(){
  const nextCol = S.columns.find(c => !c.open);
  return `
  <div class="between" style="margin:2px 0 -2px">
    <div class="kicker">칼럼 수신함 · 주차별 SNS 칼럼</div>
    <div class="row" style="gap:8px">
      <span class="b ok"><span class="d"></span>매주 월요일 09:00 발송</span>
    </div>
  </div>
  <div class="card">
    <ul class="arch">
      ${S.columns.map(c => `
        <li>
          <span class="an">W${p2(c.w)}</span>
          <span class="at"><b>${esc(c.subject)}</b><span>${esc(c.preview)}</span></span>
          <span class="ab"><span class="b ${c.open ? 'ok' : 'warn'}">${c.open ? `수신 · 열람 ${c.open}%` : '발송 예약'}</span></span>
        </li>`).join('')}
    </ul>
    <div class="card-b flat" style="border-top:1px solid var(--ln2)">
      <div class="note">${nextCol ? `W${p2(nextCol.w)} 칼럼은 ${esc(fmtSent(nextCol.sent))} 발송 예약입니다.` : '발송 예약된 칼럼이 없습니다.'}</div>
    </div>
  </div>`;
}

function fmtSent(v){
  const t = String(v).replace('예약 · ', '');
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})$/);
  return m ? `${Number(m[2])}/${Number(m[3])} ${m[4]}` : t;
}

/* ---------------- 관리자 ---------------- */
function adminRows(){
  return S.students.map(s => ({ s, nc: nextConsult(s) }))
    .sort((a, b) => (a.nc.date - b.nc.date) || a.s.name.localeCompare(b.s.name));
}
function adminTodayHTML(){
  const t = today0();
  const rows = adminRows();
  const todayList = rows.filter(r => r.nc.dday === 0);
  const upcoming = rows.filter(r => r.nc.dday > 0 && r.nc.dday <= 7);
  const next = todayList[0] || upcoming[0] || rows[0];
  const d1Pending = rows.filter(r => r.nc.dday === 1 && !r.s.weeks[curWeek(r.s) - 1].assign);
  const head = todayList.length
    ? `오늘 컨설팅 ${todayList.length}건`
    : (next ? `오늘 예정 없음 · 다음 ${mdwLabel(next.nc.date)}` : '예정된 컨설팅 없음');
  const lead = next
    ? `${next.s.name} · ${next.s.brand} ${next.s.consult.time}`
    : `전체 ${S.students.length}명`;

  const list = (todayList.length ? todayList : upcoming).slice(0, 4);

  return `
  <section class="card hero">
    <div class="hero-l">
      <div class="kicker"><span>${mdwLabel(t)}</span><span class="sep"></span><span>수강생 ${S.students.length}명</span></div>
      <h1>${esc(head)}</h1>
      <p class="lead">${esc(lead)}</p>
    </div>
    <div class="hero-r">
      ${d1Pending.length ? `<span class="b warn"><span class="d"></span>D-1 미제출 ${d1Pending.length}명</span>` : '<span class="b ok"><span class="d"></span>D-1 제출 완료</span>'}
      <button type="button" class="btn btn-dark" data-act="briefFor" data-sid="${next ? next.s.id : S.students[0].id}" data-jump="1">${ic('clock')}5분 브리핑 열기</button>
    </div>
  </section>

  ${list.length ? `
  <div class="card">
    <div class="card-h"><h3>${todayList.length ? '오늘 · 이번 주 컨설팅' : '다가오는 컨설팅'}</h3></div>
    <div class="tbl-wrap hide-sm"><table class="tbl">
      <thead><tr><th style="width:32%">수강생</th><th style="width:28%">일정</th><th class="hide-sm" style="width:20%">주차</th><th style="width:12%">과제</th><th class="num hide-sm" style="width:8%">진행률</th></tr></thead>
      <tbody>
        ${list.map(r => {
          const cw = curWeek(r.s), w = r.s.weeks[cw-1];
          return `<tr class="clk" data-act="briefFor" data-sid="${r.s.id}" data-jump="1">
            <td><div class="who"><span class="av">${esc(initials(r.s.name))}</span><div><b>${esc(r.s.name)}</b><em>${esc(r.s.biz)} · ${esc(r.s.brand)}</em></div></div></td>
            <td class="mut" style="white-space:nowrap">${mdwLabel(r.nc.date)} ${r.s.consult.time} <span class="b ${r.nc.dday <= 0 ? 'acc' : ''}" style="margin-left:4px">${r.nc.dday < 0 ? '지남' : ddayLabel(r.nc.dday)}</span></td>
            <td class="mut hide-sm" style="white-space:nowrap">W${cw} · ${esc(CURRICULUM[cw-1].tag)}</td>
            <td>${w.assign ? '<span class="b ok">제출</span>' : '<span class="b warn">미제출</span>'}</td>
            <td class="num tnum hide-sm">${overallPct(r.s)}%</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table></div>
    <div class="dbcards only-sm">
      ${list.map(r => {
        const cw = curWeek(r.s), w = r.s.weeks[cw-1];
        return `<div class="dbc" data-act="briefFor" data-sid="${r.s.id}" role="button" tabindex="0">
          <div class="dbc-t">
            <span class="av">${esc(initials(r.s.name))}</span>
            <span class="nn"><b>${esc(r.s.name)} · ${esc(r.s.biz)}</b><em>${mdwLabel(r.nc.date)} ${r.s.consult.time}</em></span>
            <span class="b ${r.nc.dday <= 0 ? 'acc' : ''}">${r.nc.dday < 0 ? '지남' : ddayLabel(r.nc.dday)}</span>
          </div>
          <div class="dbc-m">
            <span>W${cw} ${esc(CURRICULUM[cw-1].tag)}</span>
            <span>${w.assign ? '<span class="b ok">과제 제출</span>' : '<span class="b warn">과제 미제출</span>'}</span>
            <span>진행 <b>${overallPct(r.s)}%</b></span>
          </div>
        </div>`;
      }).join('')}
    </div>
  </div>` : ''}

  ${tilesAdminHTML()}
  ${sbarAdminHTML()}
  ${kpisAdminHTML()}`;
}

function tilesAdminHTML(){
  const d1Pending = S.students.filter(s => nextConsult(s).dday === 1 && !s.weeks[curWeek(s)-1].assign).length;
  const items = [
    ['brief', 'clock', 't-mint', '5분 브리핑', d1Pending ? `D-1 미제출 ${d1Pending}명` : '오늘 첫 5분'],
    ['upload', 'mic', 't-violet', '요약 업로드', '컨설팅 후 반영'],
    ['db', 'users', 't-blue', '수강생 DB', `${S.students.length}명`],
    ['report', 'chart', 't-rose', '월간 리포트', 'PDF 인쇄'],
    ['send', 'send', 't-amber', '발송 센터', 'D-1 독촉 · 칼럼']
  ];
  return `<div class="tiles">${items.map(([tab, icon, tint, label, meta]) => {
    const act = tab === 'upload' ? `data-act="openUpload"` : `data-tab="${tab}"`;
    return `<button type="button" class="tile ${tint}" ${act}>
      <span class="t-ic">${ic(icon)}</span>
      <span class="t-t"><b>${label}</b><span>${esc(meta)}</span></span>
    </button>`;
  }).join('')}</div>`;
}

function sbarAdminHTML(){
  const rows = adminRows();
  const todayN = rows.filter(r => r.nc.dday === 0).length;
  const weekN = rows.filter(r => r.nc.dday >= 0 && r.nc.dday <= 7).length;
  const d1Pending = rows.filter(r => r.nc.dday === 1 && !r.s.weeks[curWeek(r.s)-1].assign).length;
  return `
  <div class="sbar">
    <div><span class="lb">수강생</span><span class="vv">${S.students.length}명</span></div>
    <div><span class="lb">오늘</span><span class="vv">${todayN}건</span><span class="lb sep">이번 주 ${weekN}건</span></div>
    <div><span class="lb">D-1 미제출</span><span class="vv">${d1Pending}명</span></div>
    <div class="hide-sm"><span class="lb">기준</span><span class="vv">${fmtDate(ymd(today0()))}</span></div>
  </div>`;
}

function kpisAdminHTML(){
  const m = S.report[S.report.length - 1];
  const arAll = Math.round(S.students.reduce((a, s) => a + assignRate(s).pct, 0) / S.students.length);
  const revRate = Math.round(S.students.filter(s => s.revenue.profile && s.revenue.form).length / S.students.length * 100);
  const chatRate = Math.round(S.students.filter(s => s.chat.on).length / S.students.length * 100);
  return `
  <div class="grid g3">
    <div class="kpi">
      <div class="k-l"><span>평균 팔로워 · ${m.label}</span><span class="b ${m.growth >= 0 ? 'ok' : 'bad'}">${m.growth >= 0 ? '+' : ''}${m.growth}% MoM</span></div>
      <div class="k-v">${fmtNum(m.avgFollowers)}<small>명</small></div>
      <div class="k-m"><span>${m.month.replace('-', '.')} 기준 · 시작 1,180명</span></div>
      <div class="spark">${sparkSVG(S.report.map(x => x.avgFollowers))}</div>
    </div>
    <div class="kpi">
      <div class="k-l"><span>과제 이행률</span><span class="b">${m.progress}% ${m.label}</span></div>
      <div class="k-v">${arAll}<small>%</small></div>
      <div class="k-m"><span>평균 · 수강생 ${S.students.length}명</span></div>
      ${pbar(arAll, arAll >= 80 ? 'ok' : 'warn')}
    </div>
    <div class="kpi">
      <div class="k-l"><span>수익 동선 · 단톡방</span></div>
      <div class="k-v">${revRate}<small>%</small></div>
      <div class="k-m"><span>링크+폼 완료</span><span>· 단톡방 ${chatRate}%</span></div>
      ${pbar(revRate)}
    </div>
  </div>`;
}

/* ---- 5분 브리핑 ---- */
function adminRecoSess(s){
  const v = Number(S.admin.recoFor);
  if (v >= 1 && v <= TOTAL_WEEKS) return v;
  const withReco = buildSessions(s).filter(x => hasReco(s, x.n));
  return withReco.length ? withReco[withReco.length - 1].n : Math.max(1, curWeek(s) - 1);
}
function briefHTML(briefId){
  const s = student(briefId);
  const cw = curWeek(s);
  const w = s.weeks[cw-1];
  const cur = CURRICULUM[cw-1];
  const ar = assignRate(s), cmp = compliance(s), at = attendance(s);
  const r7 = recent7(s);
  const th = countByType(r7, '스레드'), ig = r7.length - th;
  const miss = [];
  cur.chk.forEach((label, i) => { if (!w.chk[i]) miss.push({ label, reason: '' }); });
  if (!w.assign) miss.push({ label: `${cw}주차 과제 제출`, reason: '' });
  if (miss.length && w.reason) miss[0].reason = w.reason;
  const nc = nextConsult(s);
  const questions = buildQuestions(s, cur, w, miss);

  const ss = buildSessions(s);
  const doneN = ss.filter(x => x.done).length;
  const allDone = allSessionsDone(s);
  const curS = ss[cw - 1];
  const nextS = ss[Math.min(TOTAL_WEEKS, cw + 1) - 1];
  const recoN = adminRecoSess(s);
  const reco = recoOf(s, recoN);
  const recoD = parseYmd((ss[recoN - 1] || ss[0]).date);
  const withReco = ss.filter(x => hasReco(s, x.n));
  const prevDone = ss.filter(x => x.done && x.n < cw).pop() || null;

  return `
  <div class="card">
    <div class="card-b flat" style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
      <span class="hint-t" style="margin-right:2px">브리핑 대상</span>
      ${adminRows().map(r => {
        const on = r.s.id === s.id;
        return `<button type="button" class="fchip ${on ? 'on' : ''}" data-act="briefFor" data-sid="${r.s.id}">
          ${esc(r.s.name)} <span style="color:var(--i4);font-size:13px">${r.nc.dday < 0 ? '지남' : ddayLabel(r.nc.dday)}</span>
        </button>`;
      }).join('')}
    </div>
  </div>

  <div class="card">
    <div class="bh">
      <div style="min-width:0">
        <h3>${esc(s.name)} <span>${esc(s.brand)} · ${esc(s.biz)}</span></h3>
        <div class="bh-m">
          <span>${cw}회차 「${esc(cur.title)}」</span><span class="sep">·</span>
          <span>${mdwLabel(nc.date)} ${s.consult.time}</span><span class="sep">·</span>
          <span>${ddayLabel(nc.dday)}</span>
        </div>
      </div>
      <div class="row" style="gap:6px;flex:0 0 auto">
        <span class="b dark" id="timerBadge" hidden>05:00</span>
        <button type="button" class="btn btn-sm" data-act="timerStart" id="timerBtn">${ic('clock')}5분 타이머</button>
        <button type="button" class="btn btn-sm" data-act="goStudent" data-sid="${s.id}">수강생 화면</button>
      </div>
    </div>

    <div class="bgrid">
      <div class="bcell">
        <div class="lab">① 이번 주 과제 이행률</div>
        <div class="val">${weekPct(w)}<small>%</small></div>
        <div class="sub">체크 ${w.chk.filter(Boolean).length}/${w.chk.length} · ${w.assign ? '과제 제출' : '과제 미제출'}</div>
      </div>
      <div class="bcell">
        <div class="lab">② 미이행 항목</div>
        <div class="val">${miss.length}<small>건</small></div>
        <div class="sub">${miss.length ? esc(miss[0].label) : '미이행 없음'}${miss.length > 1 ? ` 외 ${miss.length-1}건` : ''}</div>
      </div>
      <div class="bcell">
        <div class="lab">③ D-1 마감 준수</div>
        <div class="val">${cmp.ok}<small>/${cmp.held || 0}회</small></div>
        <div class="sub">${cmp.late.length ? `${cmp.late.map(n => 'W' + n).join(' ')} 마감 후 제출` : '마감 준수 100%'}${!w.assign ? ' · 이번 주 미제출' : ''}</div>
      </div>
      <div class="bcell">
        <div class="lab">④ 최근 7일 업로드</div>
        <div class="val">${r7.length}<small>건</small></div>
        <div class="sub">스레드 ${th} · 인스타 ${ig}</div>
      </div>
    </div>

    <div class="two">
      <div class="bpanel">
        <h4>미이행 항목 · 수강생이 적은 사유 <span>${miss.length}</span></h4>
        ${miss.length
          ? `<ul class="ml">${miss.map((m, i) => `<li><span class="no">${p2(i+1)}</span><span>${esc(m.label)}<span class="rs">${m.reason ? '사유 · ' + esc(m.reason) : '사유 미기재'}</span></span></li>`).join('')}</ul>`
          : '<div class="note">이번 주 미이행 없음.</div>'}
      </div>
      <div class="bpanel">
        <h4>시작하자마자 물어볼 것 <span>5분 안에</span></h4>
        <ul class="ql">${questions.map(q => `<li>${esc(q)}</li>`).join('')}</ul>
      </div>
    </div>

    <div class="two">
      <div class="bpanel">
        <h4>수강생 셀프 회고 <span>${recoN}회차 · ${mdwLabel(recoD)}</span></h4>
        ${withReco.length > 1 ? `<div class="fchips" style="margin-bottom:8px">${withReco.map(x => `<button type="button" class="fchip ${x.n === recoN ? 'on' : ''}" data-act="recoFor" data-n="${x.n}">${x.n}회차</button>`).join('')}</div>` : ''}
        ${hasReco(s, recoN)
          ? `<ul class="rlist">
               <li><span class="rl">깨달은 것</span><span class="rv">${esc(reco.m1) || '—'}</span></li>
               <li><span class="rl">배운 것</span><span class="rv">${esc(reco.m2) || '—'}</span></li>
               <li><span class="rl">적용할 것</span><span class="rv">${esc(reco.m3) || '—'}</span></li>
               ${reco.memo ? `<li><span class="rl">메모</span><span class="rv">${esc(reco.memo)}</span></li>` : ''}
             </ul>`
          : `<div class="note">${recoN}회차 회고가 아직 없습니다.</div>`}
      </div>
      <div class="bpanel">
        <h4>회차 완료 · 날짜 관리 <span>총 ${TOTAL_WEEKS}회차 · ${doneN} 완료</span></h4>
        <div class="sman-row">
          <span class="sman-n">${cw}회차</span>
          <input class="inp" type="date" value="${curS.date}" data-sessdate data-sid="${s.id}" data-n="${cw}" aria-label="${cw}회차 날짜">
          ${curS.done
            ? `<span class="b ok">완료</span><button type="button" class="btn btn-xs link-btn" data-act="sessUndo" data-sid="${s.id}" data-n="${cw}">되돌리기</button>`
            : `<button type="button" class="btn btn-sm btn-dark" data-act="sessDone" data-sid="${s.id}" data-n="${cw}">회차 완료 처리</button>`}
        </div>
        <div class="wgrid" style="margin-top:14px">
          ${ss.map(x => `<div class="wcell ${x.done ? 'dn' : ''} ${(x.n === cw && !allDone) ? 'td' : ''}" title="${x.n}회차 · ${mdwLabel(parseYmd(x.date))} · ${x.done ? '완료' : '예정'}">${x.n}</div>`).join('')}
        </div>
        <div class="note" style="margin-top:12px">${curS.done
          ? `${cw}회차가 완료된 상태입니다. 되돌리면 다시 진행 중이 됩니다.`
          : `완료 처리하면 ${Math.min(TOTAL_WEEKS, cw + 1)}회차(${mdwLabel(parseYmd(nextS.date))})로 넘어갑니다.`}</div>
        ${prevDone ? `<div class="sman-prev">직전 완료 ${prevDone.n}회차 (${mdwLabel(parseYmd(prevDone.date))})
          <button type="button" class="link-btn" data-act="sessUndo" data-sid="${s.id}" data-n="${prevDone.n}">되돌리기</button></div>` : ''}
      </div>
    </div>

    <div class="brief-foot">
      <span class="f-i">진행률 <b>${overallPct(s)}%</b></span>
      <span class="f-i">출석 <b>${at.attended}/${at.held}</b>${at.logs.length ? ` · 일정변경 ${at.logs.length}회` : ''}</span>
      <span class="f-i">수익 동선 <b>${revenueBadges(s)}</b></span>
      <span class="f-i">단톡방 <b>${s.chat.on ? `${s.chat.members}명` : '없음'}</b></span>
      <div class="row" style="margin-left:auto;gap:6px">
        <button type="button" class="btn btn-sm ${at.markedWeek === cw ? 'btn-dark' : ''}" data-act="attend" data-sid="${s.id}">${at.markedWeek === cw ? `✓ ${cw}주차 출석 완료` : '출석 체크'}</button>
        <button type="button" class="btn btn-sm" data-act="remindOne" data-sid="${s.id}">과제 독촉</button>
        <button type="button" class="btn btn-sm btn-dark" data-act="openUpload" data-sid="${s.id}">요약 업로드</button>
      </div>
    </div>
  </div>`;
}

function buildQuestions(s, cur, w, miss){
  const out = [];
  if (!w.assign && miss.length){
    const rsn = (miss.find(m => m.reason) || {}).reason;
    out.push(rsn
      ? `과제를 못 올린 이유가 “${rsn}”라고 했는데, 이번 주에 실제로 쓸 수 있는 시간은 몇 시간인가요?`
      : '과제를 못 올렸는데, 이번 주에 실제로 쓸 수 있는 시간은 몇 시간인가요?');
  }
  if (w.chk[2] === false) out.push(`「${cur.chk[2]}」 항목이 비어 있는데, 이걸 막고 있는 건 시간인가요 손인가요?`);
  if (!s.chat.on) out.push('오픈채팅이 아직 없습니다. 이번 주 안에 만들 수 있는 가장 작은 버전은 무엇일까요?');
  else out.push(`톡방 ${s.chat.members}명 기준으로 이번 주 공지 1건, 어떤 내용으로 보낼까요?`);
  const d = deltaOf(s);
  out.push(`지난주 팔로워 ${d.d >= 0 ? '+' : ''}${fmtNum(d.d)}명인데, 어느 콘텐츠에서 왔다고 생각하세요?`);
  out.push('다음 주까지 “이거 하나는 무조건” 한다면 무엇으로 잡을까요?');
  return out.slice(0, 3);
}

function revenueBadges(s){
  const r = s.revenue || {};
  const items = [['링크', r.profile], ['폼', r.form], ['톡방', r.chat]];
  return `<span class="mini-badges">${items.map(([k, v]) => `<span class="c ${v ? 'on' : 'off'}">${v ? '✓' : '—'} ${k}</span>`).join('')}</span>`;
}

/* ---- 수강생 DB ---- */
function dbRows(){
  return adminRows().map(r => {
    const s = r.s, cw = curWeek(s);
    return { s, cw, w: s.weeks[cw-1], nc: r.nc, ar: assignRate(s), at: attendance(s), d: deltaOf(s) };
  }).filter(r => {
    const f = S.admin.filter, q = (S.admin.q || '').toLowerCase().trim();
    if (q && !(`${r.s.name} ${r.s.brand} ${r.s.biz} ${r.s.handle}`).toLowerCase().includes(q)) return false;
    if (f === 'risk') return !r.w.assign;
    if (f === 'revenue') return r.s.revenue.profile && r.s.revenue.form && r.s.revenue.chat;
    if (f === 'chat') return r.s.chat.on;
    if (f === 'new') return r.cw <= 4;
    return true;
  });
}

function dbHTML(){
  return `
  <div class="between" style="margin:2px 0 -2px">
    <div class="kicker">수강생 DB · ${S.students.length}명</div>
    <div class="row" style="gap:6px">
      <button type="button" class="btn btn-sm" data-act="openAdd">${ic('plus')}수강생 추가</button>
      <button type="button" class="btn btn-sm" data-act="printAll">${ic('print')}리포트 인쇄</button>
    </div>
  </div>

  <div class="card">
    <div class="card-h" style="gap:8px">
      <div class="toolbar">
        <div class="fchips">
          ${[['all','전체'],['risk','이번 주 미제출'],['revenue','수익 동선 완료'],['chat','단톡방 운영'],['new','신규(4주 이하)']].map(([k, l]) =>
            `<button type="button" class="fchip ${S.admin.filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${l}</button>`).join('')}
        </div>
      </div>
      <div class="search"><input class="inp" id="dbSearch" placeholder="이름 · 브랜드 검색" value="${esc(S.admin.q)}" aria-label="수강생 검색"></div>
    </div>
    <div class="tbl-wrap hide-sm" id="dbTableWrap">${dbTableHTML()}</div>
    <div class="dbcards only-sm" id="dbCardsWrap">${dbCardsHTML()}</div>
  </div>
  <div class="note">행을 누르면 상세 기록이 열립니다.</div>`;
}

function dbTableHTML(){
  const rows = dbRows();
  return `<table class="tbl">
    <thead><tr>
      <th style="width:30%">수강생</th><th style="width:24%">주차 · 진행률</th><th style="width:16%">이번 주 과제</th>
      <th style="width:17%">수익 동선</th><th style="width:8%">단톡방</th><th style="width:6%">다음</th>
    </tr></thead>
    <tbody>
      ${rows.map(r => {
        const { s, cw, w, nc } = r;
        return `<tr class="clk" data-act="openStudent" data-sid="${s.id}">
          <td><div class="who"><span class="av">${esc(initials(s.name))}</span><div><b>${esc(s.name)}</b><em>${esc(s.biz)} · ${esc(s.brand)}</em></div></div></td>
          <td><div class="pw" style="width:160px">${pbar(overallPct(s), 'ink')}<span>W${cw} ${overallPct(s)}%</span></div></td>
          <td>${w.assign ? '<span class="b ok">제출</span>' : '<span class="b warn">미제출</span>'}</td>
          <td>${revenueBadges(s)}</td>
          <td>${s.chat.on ? `<span class="b ok">${s.chat.members}명</span>` : '<span class="b">없음</span>'}</td>
          <td class="num">${cw >= TOTAL_WEEKS && nc.dday < 0 ? '<span class="b ok">수료</span>' : `<span class="b ${nc.dday <= 1 ? 'acc' : ''}">${ddayLabel(nc.dday)}</span>`}</td>
        </tr>`;
      }).join('') || '<tr><td colspan="6"><div class="empty">조건에 맞는 수강생이 없습니다.</div></td></tr>'}
    </tbody>
  </table>`;
}
function mdwShort(d){ return `${d.getMonth()+1}/${d.getDate()}`; }

function dbCardsHTML(){
  const rows = dbRows();
  if (!rows.length) return '<div class="empty">조건에 맞는 수강생이 없습니다.</div>';
  return rows.map(r => {
    const { s, cw, w, nc, at, d } = r;
    return `<div class="dbc" data-act="openStudent" data-sid="${s.id}" role="button" tabindex="0">
      <div class="dbc-t">
        <span class="av">${esc(initials(s.name))}</span>
        <span class="nn"><b>${esc(s.name)} · ${esc(s.biz)}</b><em>${esc(s.brand)} · W${cw} ${overallPct(s)}%</em></span>
        <span class="b ${nc.dday <= 1 ? 'acc' : ''}">${cw >= TOTAL_WEEKS && nc.dday < 0 ? '수료' : ddayLabel(nc.dday)}</span>
      </div>
      <div class="dbc-m">
        <span>출석 <b>${at.pct}%</b></span>
        <span>과제 <b>${r.ar.done}/${r.ar.of}주</b></span>
        <span>${w.assign ? '<span class="b ok">제출</span>' : '<span class="b warn">미제출</span>'}</span>
        <span>팔로워 <b>${fmtNum(s.followers[cw-1] || 0)}</b> <span class="${d.d > 0 ? 'up' : d.d < 0 ? 'dn' : ''}">${d.d > 0 ? '+' : ''}${fmtNum(d.d)}</span></span>
      </div>
    </div>`;
  }).join('');
}

/* ---- 월간 리포트 ---- */
function reportHTML(){
  const months = S.report;
  const m = months.find(x => x.month === S.admin.month) || months[months.length - 1];
  const idx = months.indexOf(m);
  const prev = months[idx-1];
  const avgP = Math.round(S.students.reduce((a, s) => a + overallPct(s), 0) / S.students.length);
  const revRate = Math.round(S.students.filter(s => s.revenue.profile && s.revenue.form).length / S.students.length * 100);
  const chatRate = Math.round(S.students.filter(s => s.chat.on).length / S.students.length * 100);
  const arAll = Math.round(S.students.reduce((a, s) => a + assignRate(s).pct, 0) / S.students.length);

  return `
  <section id="reportSec" style="display:flex;flex-direction:column;gap:20px">
    <div class="between no-print">
      <div class="kicker">월간 리포트 · 수강생 ${S.students.length}명</div>
      <div class="row" style="gap:10px">
        <div class="reptabs">${months.map(x => `<button type="button" class="${x.month === m.month ? 'on' : ''}" data-act="month" data-m="${x.month}">${x.label}</button>`).join('')}</div>
        <button type="button" class="btn btn-sm btn-dark" data-act="printReport">${ic('print')}PDF 인쇄</button>
      </div>
    </div>

    <div class="print-head">
      <h1>에스플립 1:1 컨설팅 · ${m.label} 성장 리포트</h1>
      <p>${m.month} · 수강생 ${S.students.length}명 · 작성 김사은 · 데이터 기준: 과제 DB + MUSE + 계정 연동</p>
    </div>

    <div class="grid g4">
      <div class="kpi"><div class="k-l"><span>평균 팔로워</span></div><div class="k-v">${fmtNum(m.avgFollowers)}<small>명</small></div><div class="k-m">${m.growth > 0 ? `+${m.growth}% MoM` : '기준월'}</div></div>
      <div class="kpi"><div class="k-l"><span>과제 이행률</span></div><div class="k-v">${m.progress}<small>%</small></div><div class="k-m">현재 ${arAll}%</div></div>
      <div class="kpi"><div class="k-l"><span>수익 동선 완료율</span></div><div class="k-v">${m.revenueRate}<small>%</small></div><div class="k-m">현재 ${revRate}%</div></div>
      <div class="kpi"><div class="k-l"><span>단톡방 보유율</span></div><div class="k-v">${m.chatRate}<small>%</small></div><div class="k-m">현재 ${chatRate}%</div></div>
    </div>

    <div class="grid g2">
      <div class="card">
        <div class="card-h"><h3>월별 평균 팔로워 추이</h3><span class="hint-t">${months[0].label} – ${months[months.length-1].label}</span></div>
        <div class="card-b">
          ${monthChart(months, m.month)}
          <div style="margin-top:12px;padding-top:11px;border-top:1px solid var(--ln2)">
            <div class="mini-h"><h4>과제 이행률 추이</h4><span>%</span></div>
            <ul class="rates">${months.map(x => `<li><span class="rl">${x.label}</span><span class="rv">${x.progress}%</span>${pbar(x.progress, 'ink')}</li>`).join('')}</ul>
          </div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:20px">
        <div class="card">
          <div class="card-h"><h3>구축 완료율</h3><span class="hint-t">${m.label} 기준</span></div>
          <div class="card-b">
            <ul class="rates">
              <li><span class="rl">수익 동선 (링크+폼)</span><span class="rv">${m.revenueRate}%</span>${pbar(m.revenueRate, 'ink')}</li>
              <li><span class="rl">단톡방 보유</span><span class="rv">${m.chatRate}%</span>${pbar(m.chatRate, 'ink')}</li>
              <li><span class="rl">과제 이행률</span><span class="rv">${m.progress}%</span>${pbar(m.progress, 'ink')}</li>
              <li><span class="rl">팔로워 성장 MoM</span><span class="rv">${m.growth}%</span>${pbar(Math.min(100, m.growth * 2), 'ink')}</li>
            </ul>
          </div>
        </div>
        <div class="insight">
          <h4>${m.label} 핵심 인사이트</h4>
          <ul>${m.insight.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
          ${prev ? `<div class="note" style="margin-top:14px">전월(${prev.label}) 대비 팔로워 ${m.avgFollowers >= prev.avgFollowers ? '증가' : '감소'} · 과제 이행률 ${m.progress - prev.progress >= 0 ? '+' : ''}${m.progress - prev.progress}%p</div>` : ''}
        </div>
      </div>
    </div>
  </section>`;
}

function monthChart(months, active){
  const W = 560, H = 176, padL = 46, padR = 14, padT = 16, padB = 26;
  const vals = months.map(m => m.avgFollowers);
  const max = Math.max(...vals) * 1.08, min = Math.min(...vals) * 0.86;
  const span = Math.max(1, max - min);
  const x = i => padL + (i * (W - padL - padR)) / Math.max(1, months.length - 1);
  const y = v => padT + (1 - (v - min) / span) * (H - padT - padB);
  const pts = vals.map((v, i) => [x(i), y(v)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length-1][0].toFixed(1)},${H-padB} L${pts[0][0].toFixed(1)},${H-padB} Z`;
  const grid = [0, .5, 1].map(k => {
    const v = min + span * k, yy = y(v);
    return `<line class="gl" x1="${padL}" y1="${yy.toFixed(1)}" x2="${W-padR}" y2="${yy.toFixed(1)}"></line>
            <text x="4" y="${(yy+3).toFixed(1)}">${fmtNum(Math.round(v))}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="월별 평균 팔로워 추이">
    <defs><linearGradient id="gInk2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#15171C" stop-opacity=".10"></stop>
      <stop offset="100%" stop-color="#15171C" stop-opacity="0"></stop>
    </linearGradient></defs>
    ${grid}
    <path d="${area}" fill="url(#gInk2)"></path>
    <path class="ln" d="${line}"></path>
    ${pts.map((p, i) => `<circle class="pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${months[i].month === active ? 3.8 : 2.2}">
        <title>${months[i].label} · ${fmtNum(vals[i])}명</title></circle>
      <text x="${p[0].toFixed(1)}" y="${H-7}" text-anchor="middle" style="${months[i].month === active ? 'fill:#15171C;font-weight:700' : ''}">${months[i].label}</text>`).join('')}
  </svg>`;
}

/* ---- 발송 센터 ---- */
function sendHTML(){
  const rows = adminRows();
  const d1 = rows.filter(r => r.nc.dday === 1);
  const sentCount = S.students.length;
  const nextSched = S.columns.find(c => !c.open);
  return `
  <div class="between" style="margin:2px 0 -2px">
    <div class="kicker">발송 센터 · 알림톡 · 이메일</div>
    <span class="b">데모 · 실제 발송되지 않습니다</span>
  </div>
  <div class="grid" style="grid-template-columns:1fr;align-items:start">
    <div class="card">
      <div class="card-h">
        <h3>D-1 과제 독촉</h3>
        <div class="row" style="gap:6px">
          <span class="b warn">내일 컨설팅 ${d1.length}명</span>
          <button type="button" class="btn btn-xs btn-dark" data-act="remindAll">미제출자 전체 발송</button>
        </div>
      </div>
      <div class="rmrow head"><span>수강생</span><span>컨설팅</span><span>과제</span><span>발송 상태</span><span></span></div>
      ${d1.length ? d1.map(r => remindRow(r)).join('') : '<div class="empty">내일 예정된 컨설팅이 없습니다.</div>'}
      <div class="card-b flat" style="border-top:1px solid var(--ln2)">
        <div class="mini-h"><h4>발송 문구 미리보기</h4><span>알림톡 · SMS</span></div>
        <div class="note">[에스플립] <b>{수강생}</b>님, 내일 <b>{시각}</b> 1:1 컨설팅입니다.<br>
        시작 전까지 이번 주 과제를 올려주세요. 첫 5분 브리핑에서 이행도와 사유를 먼저 확인합니다.<br>
        · 미제출 시 리마인드 1회(당일 오전 9시) 추가 발송</div>
        <div class="note" style="margin-top:10px;border:0;background:none;padding:0">전날 18:00 자동 발송 · 알림톡 실패 시 SMS → 이메일 폴백</div>
      </div>
    </div>

    <div class="card">
      <div class="card-h"><h3>주차별 SNS 칼럼 발송</h3><div class="row" style="gap:6px"><span class="b ok">매주 월요일 09:00</span><span class="b">수신 ${sentCount}명</span></div></div>
      <div class="clrow head"><span>주차</span><span>제목</span><span>발송일</span><span>오픈율</span><span>상태</span></div>
      ${S.columns.map(c => `
        <div class="clrow">
          <span class="cl-w mono">W${p2(c.w)}</span>
          <span class="cl-t"><b>${esc(c.subject)}</b><span class="cs">${esc(c.preview)}</span></span>
          <span class="cl-d mono">${esc(fmtSent(c.sent))}</span>
          <span class="cl-o mono">${c.open ? c.open + '%' : '—'}</span>
          <span class="cl-s">${c.open ? '<span class="b ok">발송 완료</span>' : (S.admin.columnScheduled ? '<span class="b ok">예약 ✓</span>' : '<span class="b warn">예약</span>')}</span>
        </div>`).join('')}
      <div class="card-b" style="border-top:1px solid var(--ln2)">
        <div class="mini-h"><h4>다음 주 예약 칼럼 미리보기 · 편집</h4><span>${nextSched ? `W${p2(nextSched.w)} · ${esc(fmtSent(nextSched.sent))}` : '예약 없음'}</span></div>
        <textarea class="ta" id="colText" aria-label="다음 주 칼럼 내용">${esc(S.admin.nextColumn)}</textarea>
        <div class="row" style="margin-top:8px;gap:8px">
          <button type="button" class="btn btn-sm ${S.admin.columnScheduled ? '' : 'btn-dark'}" data-act="scheduleColumn">${S.admin.columnScheduled ? '예약 완료 ✓' : '예약 확정'}</button>
          <span class="note" style="flex:1;border:0;background:none;padding:0">${S.admin.columnScheduled ? '월요일 09:00 발송 큐에 등록됨 (데모)' : '확정하면 월요일 09:00 큐에 등록됩니다'}</span>
        </div>
      </div>
    </div>
  </div>`;
}

function remindRow(r){
  const s = r.s, cw = curWeek(s), w = s.weeks[cw-1];
  const key = `${s.id}:${ymd(r.nc.date)}`;
  const st = S.admin.remind[key];
  const submitted = !!w.assign;
  return `
  <div class="rmrow">
    <div class="rm-n"><span class="av">${esc(initials(s.name))}</span><div style="min-width:0"><b>${esc(s.name)}</b> <span>${esc(s.biz)}</span></div></div>
    <div class="mut">${mdwLabel(r.nc.date)} ${s.consult.time}</div>
    <div>${submitted ? '<span class="b ok">제출</span>' : '<span class="b warn">미제출</span>'}</div>
    <div>${st ? `<span class="b ${st.test ? '' : 'ok'}">${st.test ? '테스트' : '발송'} · ${fmtAt(st.at)}</span>` : '<span class="b">미발송</span>'}</div>
    <div class="row" style="gap:4px">
      <button type="button" class="btn btn-xs" data-act="remindOne" data-sid="${s.id}">${st ? '재발송' : '발송'}</button>
      ${st ? '' : `<button type="button" class="btn btn-xs" data-act="remindTest" data-sid="${s.id}">테스트</button>`}
    </div>
  </div>`;
}

/* ---------------- 드로어 ---------------- */
function drawerStudentHTML(s){
  const cw = curWeek(s), at = attendance(s);
  const nc = nextConsult(s);
  const ss = buildSessions(s);
  const doneN = ss.filter(x => x.done).length;
  const recoList = ss.filter(x => hasReco(s, x.n)).sort((a, b) => b.n - a.n);
  const logs = at.logs.length
    ? `<ul class="loglist">${at.logs.map(l => `<li><span class="wk">W${l.week}</span><span>${esc(l.from)} → ${esc(l.to)} · ${esc(l.reason)}</span></li>`).join('')}</ul>`
    : '<div class="note">일정 변경 없음 — 전 회차 예정대로 진행.</div>';
  const cells = s.weeks.map(w => {
    const cls = w.assign ? 'f' : (w.n < cw ? 'p' : '');
    return `<div class="wcell ${cls} ${w.n === cw ? 'cur' : ''}" title="W${w.n} · ${w.assign ? '제출' : '미제출'} · 체크 ${w.chk.filter(Boolean).length}/4">${w.n}</div>`;
  }).join('');
  const miss = [];
  CURRICULUM[cw-1].chk.forEach((label, i) => { if (!s.weeks[cw-1].chk[i]) miss.push(label); });
  if (!s.weeks[cw-1].assign) miss.push(`${cw}주차 과제 제출`);
  return `
  <div class="dsec">
    <div class="kv"><span>브랜드 · 핸들</span><b>${esc(s.brand)} · ${esc(s.handle)}</b></div>
    <div class="kv"><span>시작일</span><b>${fmtDate(s.start)}</b></div>
    <div class="kv"><span>주차 · 진행률</span><b>W${cw} / 12 · ${overallPct(s)}%</b></div>
    <div class="kv"><span>출석률</span><b>${at.pct}% (${at.attended}/${at.held})</b></div>
    <div class="kv"><span>다음 컨설팅</span><b>${mdwLabel(nc.date)} ${s.consult.time} · ${ddayLabel(nc.dday)}</b></div>
    <div class="kv"><span>수익 동선</span><b>${revenueBadges(s)}</b></div>
    <div class="kv"><span>단톡방</span><b>${s.chat.on ? `운영 · ${s.chat.members}명` : '없음'}</b></div>
    <div class="kv"><span>팔로워 · 최근 7일</span><b>${fmtNum(s.followers[cw-1] || 0)}명 · ${recent7(s).length}건</b></div>
  </div>

  <div class="dsec"><h5>일정 변경 · 출석 로그</h5>${logs}</div>

  <div class="dsec">
    <h5>주차별 과제 이행 (${s.weeks.filter(w => w.assign).length}/12)</h5>
    <div class="wgrid">${cells}</div>
    <div class="legend" style="margin-top:12px"><span><i style="background:#F1FAF7;border-color:#D3EDE5"></i>제출</span><span><i style="background:#FDF8EE;border-color:#F0E2C6"></i>진행</span><span><i style="background:#FDF4F2;border-color:#F2DAD5"></i>미제출</span></div>
  </div>

  <div class="dsec">
    <h5>이번 주 미이행 · 사유</h5>
    ${miss.length ? `<ul class="loglist">${miss.map(m => `<li><span class="wk">!</span><span>${esc(m)}</span></li>`).join('')}</ul>
      ${s.weeks[cw-1].reason ? `<div class="note" style="margin-top:6px">수강생 메모 · ${esc(s.weeks[cw-1].reason)}</div>` : ''}`
      : '<div class="note">이번 주 미이행 없음.</div>'}
  </div>

  <div class="dsec">
    <h5>회차별 셀프 회고 (${recoList.length}/${doneN})</h5>
    ${recoList.length
      ? recoList.map(x => {
          const r = recoOf(s, x.n);
          return `<div class="recobox">
            <div class="reb-h"><b>${x.n}회차</b><span>${mdwLabel(parseYmd(x.date))}${r.at ? ' · ' + fmtAt(r.at) + ' 저장' : ''}</span></div>
            <ul class="rlist">
              <li><span class="rl">깨달은 것</span><span class="rv">${esc(r.m1) || '—'}</span></li>
              <li><span class="rl">배운 것</span><span class="rv">${esc(r.m2) || '—'}</span></li>
              <li><span class="rl">적용할 것</span><span class="rv">${esc(r.m3) || '—'}</span></li>
              ${r.memo ? `<li><span class="rl">메모</span><span class="rv">${esc(r.memo)}</span></li>` : ''}
            </ul>
          </div>`;
        }).join('')
      : '<div class="note">아직 작성된 회고가 없습니다. 수강생 화면 상단 회차 타임라인에서 작성합니다.</div>'}
  </div>

  <div class="dsec">
    <h5>회차 일정 · 완료 처리 (${doneN}/${TOTAL_WEEKS} 완료)</h5>
    <div class="srows">
      ${ss.map(x => `<div class="srow">
        <span class="sn">${x.n}회차</span>
        <input class="inp" type="date" value="${x.date}" data-sessdate data-sid="${s.id}" data-n="${x.n}" aria-label="${x.n}회차 날짜">
        <button type="button" class="${x.done ? 'on' : ''}" data-act="sessToggle" data-sid="${s.id}" data-n="${x.n}" aria-pressed="${x.done}" aria-label="${x.n}회차 완료 전환">${x.done ? '완료' : '예정'}</button>
      </div>`).join('')}
    </div>
    <div class="note" style="margin-top:14px">날짜를 바꾸면 타임라인·다음 컨설팅에 바로 반영됩니다.</div>
  </div>

  <div class="dsec">
    <div class="row" style="gap:6px">
      <button type="button" class="btn btn-sm" data-act="goStudent" data-sid="${s.id}">수강생 화면</button>
      <button type="button" class="btn btn-sm" data-act="briefFor" data-sid="${s.id}" data-jump="1">5분 브리핑</button>
      <button type="button" class="btn btn-sm" data-act="remindOne" data-sid="${s.id}">과제 독촉</button>
    </div>
  </div>`;
}

function drawerUploadHTML(){
  const s = student(S.admin.upFor || S.admin.briefFor);
  const cw = curWeek(s), cur = CURRICULUM[cw-1], w = s.weeks[cw-1];
  const draft = S.admin.upDraft || '';
  const lines = draft.split('\n').map(l => l.replace(/^[·\-\s]+/, '').trim()).filter(Boolean);
  return `
  <div class="dsec">
    <h5>반영 대상</h5>
    <select class="inp" data-sel="upload" aria-label="요약을 반영할 수강생">
      ${S.students.map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${esc(x.name)} · ${esc(x.brand)} (W${curWeek(x)})</option>`).join('')}
    </select>
    <div style="margin-top:9px">
      <div class="kv"><span>주차</span><b>${cw}주차 「${esc(cur.title)}」</b></div>
      <div class="kv"><span>컨설팅 일시</span><b>${mdwLabel(sessDate(s, cw))} ${s.consult.time}</b></div>
      <div class="kv"><span>현재 상태</span><b>${w.cs ? `업로드됨 · ${fmtAt(w.cs.at)}` : '미업로드'}</b></div>
    </div>
  </div>

  <div class="dsec">
    <h5>요약 입력 (3줄)</h5>
    <textarea class="ta" id="upText" placeholder="컨설팅에서 정한 것 3줄을 적으면 그대로 수강생 페이지에 올라갑니다.&#10;· 오늘 정한 것&#10;· 다음 주까지 할 것&#10;· 확인할 것" aria-label="컨설팅 요약 입력">${esc(draft)}</textarea>
    <div class="row" style="gap:6px;margin-top:8px">
      <button type="button" class="btn btn-sm" data-act="genSummary">✨ 요약 자동 생성</button>
      <button type="button" class="btn btn-sm btn-dark" data-act="applySummary" data-sid="${s.id}">수강생 페이지에 반영</button>
    </div>
    <div class="note" style="margin-top:8px">녹음 · 노션 회의록(STT)과 연결되는 지점입니다.</div>
  </div>

  <div class="dsec">
    <h5>수강생이 보게 될 화면</h5>
    <div class="csbox" id="upPreview">
      <div class="cs-h"><b>${cw}주차 컨설팅 요약본</b><span>${w.cs ? fmtAt(w.cs.at) : '반영 전'}</span></div>
      ${(w.cs ? w.cs.text : lines).length
        ? `<ul>${(w.cs ? w.cs.text : lines).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`
        : '<div class="empty">아직 요약이 없습니다. 자동 생성 후 반영을 누르면 이 자리에 그대로 올라갑니다.</div>'}
    </div>
  </div>`;
}

function drawerAddHTML(){
  return `
  <form id="addForm" class="dsec">
    <h5>기본 정보</h5>
    <div class="grid" style="gap:8px">
      <input class="inp" name="name" placeholder="이름" required aria-label="이름">
      <input class="inp" name="biz" placeholder="업종 (예: 베이커리 대표)" required aria-label="업종">
      <input class="inp" name="brand" placeholder="브랜드명" aria-label="브랜드명">
      <input class="inp" name="handle" placeholder="@인스타핸들" aria-label="인스타 핸들">
    </div>
    <h5 style="margin-top:14px">컨설팅 일정</h5>
    <div class="grid g2" style="gap:8px">
      <input class="inp" name="start" type="date" aria-label="시작일" value="${ymd(today0())}">
      <select class="inp" name="dow" aria-label="컨설팅 요일">
        ${['일','월','화','수','목','금','토'].map((d, i) => `<option value="${i}" ${i === 4 ? 'selected' : ''}>${d}요일</option>`).join('')}
      </select>
    </div>
    <input class="inp" name="time" placeholder="시간 (예: 19:00)" value="19:00" aria-label="컨설팅 시간" style="margin-top:8px">
    <button class="btn btn-dark btn-block" type="submit" style="margin-top:12px">수강생 추가</button>
    <div class="note" style="margin-top:9px">추가하면 그 주차부터 강의 · 과제 · 5분 브리핑이 자동 생성됩니다. (데모에서는 브라우저에만 저장)</div>
  </form>`;
}

function openDrawer(kind, sid){
  S.admin.drawer = kind;
  if (sid) S.admin.drawerStudent = sid;
  if (kind === 'upload' && sid) S.admin.upFor = sid;
  save();
  syncDrawer();
}
function closeDrawer(){
  S.admin.drawer = null;
  save();
  syncDrawer();
}
function syncDrawer(){
  const d = $('#drawer'), mask = $('#mask');
  const kind = S.admin.drawer;
  if (!kind){
    d.classList.remove('open');
    d.setAttribute('aria-hidden', 'true');
    mask.hidden = true;
    document.body.style.overflow = '';
    return;
  }
  const sid = S.admin.drawerStudent || S.admin.briefFor;
  if (kind === 'student'){ $('#drawerTitle').textContent = `${student(sid).name} · ${student(sid).biz}`; $('#drawerBody').innerHTML = drawerStudentHTML(student(sid)); }
  if (kind === 'upload'){ $('#drawerTitle').textContent = '컨설팅 요약 업로드'; $('#drawerBody').innerHTML = drawerUploadHTML(); }
  if (kind === 'add'){ $('#drawerTitle').textContent = '수강생 추가'; $('#drawerBody').innerHTML = drawerAddHTML(); }
  d.classList.add('open');
  d.setAttribute('aria-hidden', 'false');
  mask.hidden = false;
  document.body.style.overflow = 'hidden';
}

/* ---------------- 렌더 ---------------- */
function studentHTML(){
  const s = activeStudent();
  const tab = S.tab || 'home';
  let body = '';
  if (tab === 'room') body = roomHTML(s);
  else if (tab === 'course') body = courseHTML(s);
  else if (tab === 'content') body = contentDashHTML(s);
  else if (tab === 'column') body = columnHTML();
  return `
    ${tab === 'home' ? heroStudentHTML(s) + timelineStudentHTML(s) + tilesStudentHTML(s) : ''}
    ${sbarStudentHTML(s)}
    ${tab === 'home' ? kpisStudentHTML(s) : body}
    ${tab === 'home' ? '' : ''}
  `;
}

function adminHTML(){
  const tab = S.admin.tab || 'today';
  let body = '';
  if (tab === 'brief') body = briefHTML(S.admin.briefFor || S.students[0].id);
  else if (tab === 'db') body = dbHTML();
  else if (tab === 'report') body = reportHTML();
  else if (tab === 'send') body = sendHTML();
  return tab === 'today' ? adminTodayHTML() : body;
}

function render(opts){
  const o = opts || {};
  const y = o.keepScroll ? window.scrollY : 0;
  renderSeg();
  renderNav();
  $('#main').innerHTML = S.view === 'student' ? studentHTML() : adminHTML();
  startCountdown();
  if (o.keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  if (!o.skipDrawer) syncDrawer();
}

/* countdown */
let cdTimer = null;
function startCountdown(){
  if (cdTimer){ clearInterval(cdTimer); cdTimer = null; }
  const el = $('#cdText');
  if (!el || !el.dataset.until) return;
  const end = new Date(el.dataset.until);
  const tick = () => {
    const diff = Math.max(0, end - new Date());
    const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000), s = Math.floor((diff % 60000) / 1000);
    el.textContent = `${p2(h)}:${p2(m)}:${p2(s)}`;
  };
  tick();
  cdTimer = setInterval(tick, 1000);
}

let briefTimer = null;
function startBriefTimer(){
  const badge = $('#timerBadge'); if (!badge) return;
  if (briefTimer){ clearInterval(briefTimer); briefTimer = null; }
  badge.hidden = false;
  let left = 300;
  const draw = () => { badge.textContent = `${p2(Math.floor(left / 60))}:${p2(left % 60)}`; };
  draw();
  briefTimer = setInterval(() => {
    left--;
    if (left < 0){ clearInterval(briefTimer); briefTimer = null; badge.textContent = '00:00 · 시작!'; return; }
    draw();
  }, 1000);
}

/* ---------------- 토스트 ---------------- */
function toast(title, sub, kind){
  const root = $('#toastRoot');
  const el = document.createElement('div');
  el.className = 'toast' + (kind === 'acc' ? ' acc' : '');
  el.innerHTML = `<span class="ti">${kind === 'acc' ? '!' : '✓'}</span><div><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 2800);
  setTimeout(() => el.remove(), 3200);
}

/* ---------------- 이벤트 ---------------- */
document.addEventListener('click', (e) => {
  const viewBtn = e.target.closest('[data-view]');
  if (viewBtn){ setView(viewBtn.dataset.view); return; }

  const tabBtn = e.target.closest('[data-tab]');
  if (tabBtn){ setTab(tabBtn.dataset.tab); return; }

  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;

  switch (act){
    case 'toggleWeek': {
      const s = activeStudent(), n = Number(t.dataset.week);
      const cur = S.openWeek[s.id] === undefined ? curWeek(s) : S.openWeek[s.id];
      S.openWeek[s.id] = cur === n ? -1 : n;
      save(); render({ keepScroll: true });
      return;
    }
    case 'fileView':
      toast('강의 자료를 엽니다', `${t.dataset.file} · 데모에서는 뷰어가 열리지 않습니다`);
      return;
    case 'toggleChk': {
      const s = activeStudent(), n = Number(t.dataset.week), i = Number(t.dataset.idx);
      const w = s.weeks[n-1];
      w.chk[i] = !w.chk[i];
      save(); render({ keepScroll: true });
      return;
    }
    case 'aKind': {
      const form = t.closest('.af');
      $$('.kinds button', form).forEach(b => b.classList.toggle('on', b === t));
      const inp = $('input.inp', form);
      if (inp){
        const k = t.dataset.kind;
        inp.placeholder = k === 'link' ? '제출 링크를 붙여넣으세요' : k === 'text' ? '제출할 내용을 입력하세요' : '파일명 (예: W04_캘린더.xlsx)';
        inp.focus();
      }
      return;
    }
    case 'submitAssign': {
      const s = activeStudent(), n = Number(t.dataset.week);
      const form = t.closest('.af');
      const input = $('input.inp', form);
      const kindBtn = $('.kinds button.on', form);
      const kind = kindBtn ? kindBtn.dataset.kind : 'link';
      const val = (input.value || '').trim();
      if (!val){
        toast('제출 내용을 먼저 적어주세요', '링크 · 텍스트 · 파일명 중 하나는 있어야 합니다', 'acc');
        input.focus(); return;
      }
      s.weeks[n-1].assign = { kind, value: val, at: new Date().toISOString() };
      save(); render({ keepScroll: true });
      toast(`${n}주차 과제 제출 완료`, '컨설팅 첫 5분 브리핑에 자동 반영됩니다');
      return;
    }
    case 'unsubmit': {
      const s = activeStudent(), n = Number(t.dataset.week);
      s.weeks[n-1].assign = null; save(); render({ keepScroll: true });
      toast('다시 제출할 수 있게 열었습니다', `${n}주차 · 새 내용으로 제출해 주세요`);
      return;
    }

    /* 회차 타임라인 · 셀프 회고 */
    case 'pickSess': {
      const s = activeStudent();
      S.pickSess[s.id] = Number(t.dataset.n);
      save(); render({ keepScroll: true });
      return;
    }
    case 'openSessRoom': {
      const s = activeStudent();
      S.tab = 'room';
      S.openWeek[s.id] = Number(t.dataset.n);
      save(); render();
      return;
    }

    /* 개념 강의실 */
    case 'pickLecture': {
      const s = activeStudent();
      courseOf(s).sel = t.dataset.id;
      save(); render({ keepScroll: true });
      return;
    }
    case 'toggleLecture': {
      const s = activeStudent(), c = courseOf(s), lec = lectureById(t.dataset.id);
      c.done[lec.id] = !c.done[lec.id];
      save();
      refreshCourse(s, lec);
      toast(c.done[lec.id] ? '수강 완료 체크' : '완료 체크를 해제했습니다',
        c.done[lec.id] ? `완료 ${courseDone(s)} / ${COURSE_TOTAL}강 · ${coursePct(s)}%` : '진도율에 바로 반영됩니다');
      return;
    }
    case 'toggleCl': {
      const s = activeStudent(), n = Number(t.dataset.week), i = Number(t.dataset.idx);
      const w = COURSE[n - 1];
      if (!w) return;
      const m = clOf(s, n);
      m[i] = !m[i];
      save(); refreshChecklist(s, w, i);
      if (clCount(s, w) === w.checklist.length) toast(`${n}주차 세팅 체크리스트 완료 🔥`, '이번 주 준비 끝 — 과제 양식 채워서 제출하세요');
      return;
    }
    case 'copyTask': {
      const W = COURSE[Number(t.dataset.week) - 1];
      const task = W && (W.tasks || [])[Number(t.dataset.idx)];
      if (!task) return;
      const btn = t, label = btn.textContent;
      copyText(task.text).then(ok => {
        if (ok){
          toast('과제 양식을 복사했습니다', '붙여넣고 내용만 채우면 됩니다');
          btn.textContent = '복사됨 ✓';
          btn.classList.add('copied');
          setTimeout(() => { btn.textContent = label; btn.classList.remove('copied'); }, 1800);
        } else {
          toast('복사가 막혔습니다', '양식 영역을 길게 눌러 직접 복사해 주세요', 'acc');
        }
      });
      return;
    }
    case 'saveReco': {
      const s = activeStudent(), n = Number(t.dataset.n);
      const box = t.closest('.sess-body');
      const val = {};
      if (box) $$('[data-reco]', box).forEach(el => { val[el.dataset.reco] = (el.value || '').trim(); });
      s.reco = s.reco || {};
      s.reco[String(n)] = {
        m1: val.m1 || '', m2: val.m2 || '', m3: val.m3 || '', memo: val.memo || '',
        at: new Date().toISOString()
      };
      save(); render({ keepScroll: true });
      toast(`${n}회차 셀프 회고 저장`, '관리자 5분 브리핑 · 수강생 상세에 바로 보입니다');
      return;
    }

    /* admin */
    case 'briefFor': {
      S.admin.briefFor = t.dataset.sid;
      S.admin.upDraft = '';
      S.admin.recoFor = null;
      S.admin.tab = 'brief';
      save(); render();
      if (S.admin.drawer) closeDrawer();
      return;
    }
    case 'recoFor': {
      S.admin.recoFor = Number(t.dataset.n);
      save(); render({ keepScroll: true });
      return;
    }
    case 'sessDone': {
      const s = student(t.dataset.sid), n = Number(t.dataset.n);
      setSession(s, n, { done: true, doneAt: new Date().toISOString() });
      save(); render({ keepScroll: true });
      toast(`${s.name} 님 ${n}회차 완료 처리`, `다음 ${Math.min(TOTAL_WEEKS, n + 1)}회차로 넘어갑니다 · 타임라인·진행률 반영`);
      return;
    }
    case 'sessUndo': {
      const s = student(t.dataset.sid), n = Number(t.dataset.n);
      setSession(s, n, { done: false, doneAt: null });
      save(); render({ keepScroll: true });
      toast(`${n}회차를 다시 진행 중으로`, `${s.name} 님 회차 상태를 되돌렸습니다`);
      return;
    }
    case 'sessToggle': {
      const s = student(t.dataset.sid), n = Number(t.dataset.n);
      const x = buildSessions(s).find(r => r.n === n) || { done: false };
      setSession(s, n, { done: !x.done, doneAt: x.done ? null : new Date().toISOString() });
      save(); render({ keepScroll: true });
      toast(`${n}회차 ${x.done ? '완료 취소' : '완료 처리'}`, '타임라인·진행률에 바로 반영됩니다');
      return;
    }
    case 'goStudent': {
      S.studentId = t.dataset.sid;
      S.openWeek[t.dataset.sid] = curWeek(student(t.dataset.sid));
      S.tab = 'home';
      if (S.admin.drawer) closeDrawer();
      setView('student');
      return;
    }
    case 'openStudent': openDrawer('student', t.dataset.sid); return;
    case 'openUpload': openDrawer('upload', t.dataset.sid || S.admin.briefFor); return;
    case 'openAdd': openDrawer('add'); return;
    case 'closeDrawer': closeDrawer(); return;
    case 'filter': {
      S.admin.filter = t.dataset.f; save();
      const wrap = $('#dbTableWrap');
      if (wrap){ wrap.innerHTML = dbTableHTML(); $$('.toolbar .fchip').forEach(b => b.classList.toggle('on', b.dataset.f === S.admin.filter)); }
      const cards = $('#dbCardsWrap'); if (cards) cards.innerHTML = dbCardsHTML();
      return;
    }
    case 'genSummary': {
      S.admin.upDraft = genSummary(student(S.admin.upFor || S.admin.briefFor));
      save(); syncDrawer();
      toast('요약 초안을 만들었습니다', '내용을 다듬은 뒤 반영을 눌러주세요', 'acc');
      return;
    }
    case 'applySummary': {
      const s = student(t.dataset.sid);
      const cw = curWeek(s);
      const ta = $('#upText');
      const lines = (ta ? ta.value : S.admin.upDraft).split('\n').map(l => l.replace(/^[·\-\s]+/, '').trim()).filter(Boolean);
      if (!lines.length){
        toast('요약 내용이 비어 있습니다', '자동 생성으로 초안을 먼저 만들어 보세요', 'acc'); return;
      }
      s.weeks[cw-1].cs = { at: new Date().toISOString(), text: lines, auto: true };
      save(); render({ keepScroll: true }); syncDrawer();
      toast(`${s.name} 님 ${cw}주차 페이지에 업로드 완료`, '수강생 강의실 → 컨설팅 요약본에 바로 반영됨');
      return;
    }
    case 'timerStart': startBriefTimer(); toast('5분 타이머 시작', '첫 5분 브리핑에만 집중하세요'); return;
    case 'attend': {
      const s = student(t.dataset.sid), cw = curWeek(s);
      if (s.attend.markedWeek === cw){
        toast('이미 출석 처리된 주차입니다', `${cw}주차 · 출석 ${s.attend.attended}/${s.attend.held}`, 'acc'); return;
      }
      s.attend.held = (s.attend.held || 0) + 1;
      s.attend.attended = (s.attend.attended || 0) + 1;
      s.attend.markedWeek = cw;
      save(); render({ keepScroll: true });
      toast(`${s.name} 님 ${cw}주차 출석 체크`, `출석률 ${attendance(s).pct}% (${s.attend.attended}/${s.attend.held})`);
      return;
    }
    case 'month': S.admin.month = t.dataset.m; save(); render({ keepScroll: true }); return;
    case 'printReport': {
      document.body.classList.add('print-report');
      window.print();
      setTimeout(() => document.body.classList.remove('print-report'), 800);
      return;
    }
    case 'printAll': window.print(); return;
    case 'remindOne': {
      const s = student(t.dataset.sid), nc = nextConsult(s);
      S.admin.remind[`${s.id}:${ymd(nc.date)}`] = { sent: true, at: new Date().toISOString(), test: false };
      save(); render({ keepScroll: true });
      toast(`${s.name} 님에게 D-1 과제 안내 발송`, `${mdwLabel(nc.date)} ${s.consult.time} · 알림톡(데모)`);
      return;
    }
    case 'remindTest': {
      const s = student(t.dataset.sid), nc = nextConsult(s);
      S.admin.remind[`${s.id}:${ymd(nc.date)}`] = { sent: true, at: new Date().toISOString(), test: true };
      save(); render({ keepScroll: true });
      toast('테스트 발송 완료', '내 번호로 먼저 확인하는 단계 (데모)');
      return;
    }
    case 'remindAll': {
      let n = 0;
      S.students.forEach(s => {
        const nc = nextConsult(s);
        if (nc.dday === 1 && !s.weeks[curWeek(s)-1].assign){
          n++;
          S.admin.remind[`${s.id}:${ymd(nc.date)}`] = { sent: true, at: new Date().toISOString(), test: false };
        }
      });
      save(); render({ keepScroll: true });
      toast(n ? `미제출자 ${n}명에게 발송했습니다` : '발송할 미제출자가 없습니다', 'D-1 18:00 자동 발송 큐에 기록');
      return;
    }
    case 'scheduleColumn': {
      S.admin.columnScheduled = true; save(); render({ keepScroll: true });
      toast('다음 주 칼럼 예약 완료', '월요일 09:00 발송 큐에 등록 (데모)');
      return;
    }
  }
});

document.addEventListener('change', (e) => {
  const sd = e.target.closest('[data-sessdate]');
  if (sd){
    const s = student(sd.dataset.sid), n = Number(sd.dataset.n), v = sd.value;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)){
      setSession(s, n, { date: v });
      save(); render({ keepScroll: true, skipDrawer: true });
      toast(`${n}회차 날짜 변경`, `${fmtDate(v)} (${WD_KO[parseYmd(v).getDay()]}) · 타임라인에 반영`);
    }
    return;
  }
  const sel = e.target.closest('[data-sel]');
  if (!sel) return;
  if (sel.dataset.sel === 'student'){
    S.studentId = sel.value;
    S.openWeek[sel.value] = curWeek(student(sel.value));
    save(); render({ keepScroll: true });
  }
  if (sel.dataset.sel === 'upload'){
    S.admin.upFor = sel.value;
    S.admin.upDraft = '';
    save(); syncDrawer();
  }
});

document.addEventListener('input', (e) => {
  const rc = e.target.closest('[data-reco]');
  if (rc){
    const s = activeStudent(), n = rc.dataset.n;
    s.reco = s.reco || {};
    const row = Object.assign({ m1:'', m2:'', m3:'', memo:'', at:null }, s.reco[n] || {});
    row[rc.dataset.reco] = rc.value;
    s.reco[n] = row;
    save();
    return;
  }
  if (e.target.id === 'dbSearch'){
    S.admin.q = e.target.value;
    save();
    const wrap = $('#dbTableWrap');
    if (wrap) wrap.innerHTML = dbTableHTML();
    const cards = $('#dbCardsWrap');
    if (cards) cards.innerHTML = dbCardsHTML();
  }
  if (e.target.id === 'colText'){
    S.admin.nextColumn = e.target.value;
    save();
  }
  if (e.target.id === 'upText'){
    S.admin.upDraft = e.target.value;
    save();
    const box = $('#upPreview');
    if (box){
      const lines = e.target.value.split('\n').map(l => l.replace(/^[·\-\s]+/, '').trim()).filter(Boolean);
      box.querySelector('ul, .empty')?.remove();
      const head = box.querySelector('.cs-h');
      if (head) head.querySelector('span').textContent = '반영 전';
      box.insertAdjacentHTML('beforeend', lines.length
        ? `<ul>${lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`
        : '<div class="empty">아직 요약이 없습니다.</div>');
    }
  }
});

/* 키보드 접근 */
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && S.admin.drawer){ closeDrawer(); return; }
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('[role="checkbox"][data-act], [role="button"][data-act]');
  if (!el) return;
  e.preventDefault();
  el.click();
});

/* 수강생 추가 */
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'addForm') return;
  e.preventDefault();
  const f = e.target;
  const name = f.name.value.trim(), biz = f.biz.value.trim();
  if (!name || !biz) return;
  const start = f.start.value || ymd(today0());
  const id = 's' + (S.students.length + 1) + '_' + Date.now().toString(36).slice(-3);
  const stu = {
    id, name, biz,
    brand: f.brand.value.trim() || name,
    handle: f.handle.value.trim() || '@' + name.replace(/\s/g, '').toLowerCase(),
    tone: '신규 등록 — 1주차 진단 전',
    start, consult: { dow: Number(f.dow.value), time: f.time.value.trim() || '19:00' },
    followers: [0,0,0,0,0,0,0,0,0,0,0,0],
    threads: [0,0,0,0,0,0,0,0,0,0,0,0],
    insta: [0,0,0,0,0,0,0,0,0,0,0,0],
    revenue: { profile: false, form: false, chat: false },
    chat: { on: false, members: 0 },
    attend: { held: 0, attended: 0, logs: [] },
    muse: { hook: 0, save: 0, retention: 0, points: ['1주차 진단 전 — MUSE 분석 대기 중입니다.'] },
    posts: []
  };
  stu.weeks = buildWeeks(stu);
  S.students.push(stu);
  save(); closeDrawer(); render({ keepScroll: true });
  toast(`${name} 님을 추가했습니다`, `${fmtDate(start)} 시작 · ${WD_KO[stu.consult.dow]}요일 ${stu.consult.time}`);
});

/* 초기화 */
document.addEventListener('click', (e) => {
  if (e.target.id === 'resetBtn'){
    if (confirm('데모 데이터를 처음 상태로 되돌릴까요?')){
      try { localStorage.removeItem(LS_KEY); } catch (err){}
      S = seedState(); save(); closeDrawer(); render();
      toast('데모 초기화 완료', '처음 상태로 돌아갔습니다');
    }
  }
  if (e.target.id === 'mask' || e.target.id === 'drawerClose') closeDrawer();
});

/* 요약 자동 생성 */
function genSummary(s){
  const cw = curWeek(s), cur = CURRICULUM[cw-1], w = s.weeks[cw-1];
  const f = s.followers[cw-1] || 0;
  const miss = [];
  cur.chk.forEach((label, i) => { if (!w.chk[i]) miss.push(label); });
  return [
    `${cw}주차 「${cur.title}」 — ${s.name} 님(${s.handle}) 팔로워 ${fmtNum(f)}명 기준으로 점검.`,
    cur.cs[0],
    cur.cs[1],
    miss.length ? `미이행: ${miss.join(', ')} — ${w.reason || '사유는 다음 컨설팅에서 확인'}` : `이번 주 실행 포인트 ${cur.chk.length}개 전부 완료.`,
    `다음 컨설팅 전 확인: ${cur.cs[2]}`
  ].join('\n');
}

/* 네비게이션 */
function setTab(tab){
  if (S.view === 'student') S.tab = tab;
  else S.admin.tab = tab;
  save();
  render();
}
function setView(v){
  if (PORTAL_MODE){
    /* 화면이 페이지로 고정된 경우 — 다른 화면으로 가려면 해당 페이지로 이동 */
    if (v === 'admin' && PORTAL_MODE === 'student'){ location.href = 'admin/index.html'; return; }
    if (v === 'student' && PORTAL_MODE === 'admin'){ S.tab = 'home'; save(); location.href = '../index.html'; return; }
    return;
  }
  S.view = v;
  if (v === 'admin' && !S.admin.tab) S.admin.tab = 'today';
  save();
  try { history.replaceState(null, '', '#' + v); } catch (e){}
  render();
}

/* 시작 */
(function init(){
  const h = (location.hash || '').replace('#', '');
  if (PORTAL_MODE) S.view = PORTAL_MODE;
  else if (h === 'admin' || h === 'student') S.view = h;
  if (S.view === 'admin' && !ADMIN_TABS.some(([k]) => k === S.admin.tab)) S.admin.tab = 'today';
  if (S.view === 'student' && !STUDENT_TABS.some(([k]) => k === S.tab)) S.tab = 'home';
  render();
})();
