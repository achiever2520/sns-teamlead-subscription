/* ============================================================
   app.js — S-FLIP B2B 1:1 컨설팅 관리 포털
   · 수강생 뷰 / 관리자 뷰 · localStorage 상태 저장
   · 프론트엔드 데모: 실제 MUSE·과제DB·알림톡/이메일 API 연결 지점을 화면에 표시
   ============================================================ */
'use strict';

const LS_KEY = 'sflip.consulting.v1';
const TOTAL_WEEKS = 12;
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtNum = (n) => Number(n || 0).toLocaleString('ko-KR');
const p2 = (n) => String(n).padStart(2, '0');

/* ---------------- 날짜 계산 ---------------- */
function weekStart(s, n){ return addDays(parseYmd(s.start), 7 * (n - 1)); }
function curWeek(s){
  const diff = Math.floor((today0() - parseYmd(s.start)) / DAY_MS);
  return Math.max(1, Math.min(TOTAL_WEEKS, Math.floor(diff / 7) + 1));
}
function consultDateOf(s, n){          // n주차 컨설팅 예정일
  const ws = weekStart(s, n);
  const off = (s.consult.dow - ws.getDay() + 7) % 7;
  return addDays(ws, off);
}
function nextConsult(s){
  const t = today0(), cw = curWeek(s);
  const cands = [];
  for (let n = Math.max(1, cw - 1); n <= TOTAL_WEEKS; n++) cands.push({ week: n, date: consultDateOf(s, n) });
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
function relDay(iso){
  const d = typeof iso === 'string' ? parseYmd(iso) : new Date(iso);
  const diff = Math.round((today0() - d0(d)) / DAY_MS);
  if (diff === 0) return '오늘';
  if (diff === 1) return '어제';
  if (diff < 7) return `${diff}일 전`;
  return mdwLabel(d);
}

/* ---------------- 시드 상태 ---------------- */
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
    const deadline = atTime(consultDateOf(s, n), '00:00');
    const at = new Date(w.assign.at);
    if (at <= deadline) ok++; else late.push(n);
  }
  return { held, ok, late };
}
function weekCS(s, n){
  const w = s.weeks[n-1];
  return w && w.cs ? w.cs : null;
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
      const base = atTime(consultDateOf(s, n), '00:00');
      const submitAt = lateWeeks.includes(n) ? addDays(base, 0.4) : addDays(base, -0.14);
      assign = { kind: 'link', value: `https://www.notion.so/${escapeless(s.handle)}/w${n}`, at: submitAt.toISOString() };
      const cd = atTime(consultDateOf(s, n), s.consult.time);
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
  // 한지우: 2주차 마감 후 제출 (데모용)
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
    jiwoo.weeks[1].assign.at = addDays(atTime(consultDateOf(jiwoo, 2), '00:00'), 0.42).toISOString();
    jiwoo.weeks[1].late = true;
  }
  return {
    v: 1,
    view: 'student',
    studentId: 's4',
    openWeek: {},
    columns: JSON.parse(JSON.stringify(COLUMNS_SEED)),
    report: JSON.parse(JSON.stringify(REPORT_SEED)),
    admin: {
      briefFor: 's1',
      filter: 'all',
      q: '',
      month: '2026-12',
      remind: {},
      upDraft: '',
      nextColumn: NEXT_COLUMN_DEFAULT,
      columnScheduled: false,
      addOpen: false,
      timerStart: null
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
      if (p && p.v === 1 && Array.isArray(p.students) && p.students.length) return p;
    }
  } catch (e){ /* 손상된 저장값은 새 시드로 복구 */ }
  const s = seedState(); persist(s); return s;
}
function persist(state){
  try { localStorage.setItem(LS_KEY, JSON.stringify(state || S)); } catch (e){}
}
function save(){ persist(S); }

function student(id){ return S.students.find(s => s.id === id) || S.students[0]; }
function activeStudent(){ return student(S.studentId); }

/* ---------------- 공통 조각 ---------------- */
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

/* ---------------- 헤더 ---------------- */
function renderWho(){
  const w = $('#who');
  if (S.view === 'student'){
    const s = activeStudent();
    w.innerHTML = `<span class="av">${esc(initials(s.name))}</span>
      <span class="who-t"><b>${esc(s.name)} 님</b><span>STUDENT · W${curWeek(s)}</span></span>`;
  } else {
    w.innerHTML = `<span class="av">김</span>
      <span class="who-t"><b>김사은</b><span>ADMIN · S-FLIP</span></span>`;
  }
  $$('.role').forEach(b => {
    const on = b.dataset.view === S.view;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
}

/* ---------------- 수강생 뷰 ---------------- */
function studentHTML(){
  const s = activeStudent();
  const cw = curWeek(s);
  const nc = nextConsult(s);
  const ar = assignRate(s), at = attendance(s), ov = overallPct(s);
  const dl = deltaOf(s);
  const cwAssign = s.weeks[cw-1].assign;
  const cur = CURRICULUM[Math.min(cw, TOTAL_WEEKS)-1];
  const isD1 = nc.dday <= 1;

  const heroNums = `
    <div class="hero-nums">
      <div class="bn"><span>컨설팅 진행률</span><b>${ov}<small>%</small></b><em>${cw}주차 / 12주</em></div>
      <div class="bn"><span>출석률</span><b>${at.pct}<small>%</small></b><em>${at.attended}/${at.held}회 출석</em></div>
      <div class="bn ${ar.pct < 100 ? 'hot' : ''}"><span>과제 이행률</span><b>${ar.pct}<small>%</small></b><em>${ar.done}/${ar.of}주 제출</em></div>
      <div class="bn"><span>팔로워</span><b>${fmtNum(s.followers[cw-1] || 0)}</b><em>${dl.d >= 0 ? '+' : ''}${fmtNum(dl.d)} (${dl.pct >= 0 ? '+' : ''}${dl.pct.toFixed(1)}%)</em></div>
    </div>`;

  const d1 = cwAssign
    ? `<div class="d1 ok">
         <div class="d1-ic">✓</div>
         <div class="d1-t"><b>${cw}주차 과제 제출 완료</b>
           <p>${fmtAt(cwAssign.at)} 제출 · 컨설팅 입장 시 첫 5분 브리핑에 자동 반영됩니다.</p></div>
         <div class="d1-act"><button class="btn btn-sm" data-act="jumpWeek" data-week="${cw}">제출 내용 보기</button></div>
       </div>`
    : isD1
      ? `<div class="d1 warn">
         <div class="d1-ic">!</div>
         <div class="d1-t"><b>내일 컨설팅 진행 전까지 오늘 밤 자정 전 과제 제출을 완료해 주세요</b>
           <p>${nc.date.getMonth()+1}/${nc.date.getDate()}(${WD_KO[nc.date.getDay()]}) ${s.consult.time} · ${cw}주차 「${esc(cur.title)}」 · 마감까지 <b id="cdInline" data-until="${atTime(addDays(today0(), 1), '00:00').toISOString()}">--:--:--</b></p></div>
         <div class="d1-act"><button class="btn btn-acc btn-sm" data-act="jumpWeek" data-week="${cw}">과제 제출하기</button></div>
       </div>`
      : `<div class="d1 idle">
         <div class="d1-ic">🗓</div>
         <div class="d1-t"><b>다음 컨설팅까지 ${ddayLabel(nc.dday)} · ${nc.date.getMonth()+1}/${nc.date.getDate()}(${WD_KO[nc.date.getDay()]}) ${s.consult.time}</b>
           <p>${cw}주차 「${esc(cur.title)}」 · 과제는 컨설팅 하루 전 자정까지 제출하면 됩니다.</p></div>
         <div class="d1-act"><button class="btn btn-sm" data-act="jumpWeek" data-week="${cw}">이번 주차 열기</button></div>
       </div>`;

  return `
  <section class="hero">
    <div class="hero-grid">
      <div class="hero-id">
        <div class="hero-top">
          <div class="av-lg">${esc(initials(s.name))}</div>
          <div style="min-width:0">
            <div class="hero-name">${esc(s.name)} 님</div>
            <div class="hero-sub"><span class="hs-b">${esc(s.brand)}</span><i></i><span class="mono">${esc(s.handle)}</span><i></i><span>${esc(s.biz)}</span></div>
          </div>
        </div>
        <div class="hero-sub" style="gap:6px">
          <span class="pill"><span class="pd"></span>에스플립 1:1 컨설팅 · 12주</span>
          <span class="pill">${fmtDate(s.start)} 시작</span>
          <span class="pill">👑 담당 김사은</span>
        </div>
        ${heroNums}
        <div class="hero-sub" style="margin-top:2px">
          <span class="mono" style="font-size:10.5px;color:#7F7F8B">데모 계정 전환</span>
          <select id="studentSwitch" data-sel="student" class="sel-mini" aria-label="데모 수강생 계정 전환">
            ${S.students.map(x => `<option value="${x.id}" ${x.id === s.id ? 'selected' : ''}>${esc(x.name)} · ${esc(x.biz)} (W${curWeek(x)})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="hero-right">
        <div class="next-box">
          <div class="next-lb">NEXT 1:1 CONSULTING</div>
          <div class="next-when">${nc.date.getMonth()+1}/${nc.date.getDate()}(${WD_KO[nc.date.getDay()]}) ${s.consult.time}
            <span class="dday">${ddayLabel(nc.dday)}</span></div>
          <div class="next-meta"><span>${nc.week}주차 · ${esc(CURRICULUM[Math.min(nc.week, 12)-1].title)}</span><span>60분 · 줌</span></div>
          <div class="cd-wrap"><span>${nc.dday === 0 ? '컨설팅 시작까지' : (cwAssign ? '제출 완료 · 마감' : '과제 제출 마감까지')}</span>
            <span class="cd" id="cdText" data-until="${(nc.dday === 0 ? atTime(nc.date, s.consult.time) : atTime(addDays(today0(), 1), '00:00')).toISOString()}">--:--:--</span></div>
        </div>
        <div class="next-box" style="padding:12px 14px">
          <div class="next-lb">이번 주 한 줄</div>
          <div style="font-size:12.5px;color:#D6D6DE;margin-top:5px;line-height:1.55">${esc(cwAssign ? '과제 제출 완료. 컨설팅에서 이행 결과만 확인하고 다음 주를 설계합니다.' : '아직 과제가 비어 있어요. 자정 전에 한 줄이라도 올리면 5분 브리핑이 달라집니다.')}</div>
        </div>
      </div>
    </div>
  </section>

  ${d1}

  <section class="sec">
    <div class="sec-head">
      <div class="sh-l">
        <h2>주차별 강의 &amp; 컨설팅 허브</h2>
        <span class="sh-n">W1–W12</span>
      </div>
      <div class="sh-r">
        <span class="chip">강의자료 12주 전체 열람</span>
        <span class="chip ok">컨설팅 요약 자동 업로드</span>
      </div>
    </div>
    <div class="wks">${s.weeks.map(w => weekHTML(s, w, cw)).join('')}</div>
  </section>

  ${contentDashHTML(s, cw)}
  ${columnInboxHTML()}

  <div class="note no-print" style="margin-top:18px">
    <b>연동 안내</b> · 이 화면은 데모입니다. 계정 연동(@${esc(escapeless(s.handle))})·MUSE 1차 분석·과제 DB는 실제 서비스에서 API로 채워지고, 과제 제출 시각과 컨설팅 요약은 관리자 화면과 같은 DB를 봅니다.
  </div>`;
}

function weekHTML(s, w, cw){
  const cur = CURRICULUM[w.n-1];
  const isOpen = (S.openWeek[s.id] || cw) === w.n;
  const pct = weekPct(w);
  const done = w.n < cw;
  const isCur = w.n === cw;
  const future = w.n > cw;
  const badges = [
    `<span class="chip">자료 ${cur.files.length + 1}</span>`,
    w.cs ? `<span class="chip acc">컨설팅 요약</span>` : (future ? '' : `<span class="chip" style="opacity:.6">컨설팅 전</span>`),
    w.assign ? `<span class="chip ok">과제 제출</span>` : (future ? '' : `<span class="chip warn">과제 미제출</span>`)
  ].filter(Boolean).join('');

  const body = isOpen ? weekBodyHTML(s, w, cur, cw) : '';

  return `
  <article class="wk ${isOpen ? 'on' : ''} ${done && pct === 100 ? 'done' : ''}">
    <button class="wk-top" data-act="toggleWeek" data-week="${w.n}" aria-expanded="${isOpen}">
      <span class="wk-n">W${p2(w.n)}</span>
      <span class="wk-t">
        <b>${esc(cur.title)}</b>
        <span>${future ? '다음 주에 열립니다' : `${cur.tag} · 실행 포인트 ${w.chk.filter(Boolean).length}/${w.chk.length} · 과제 ${w.assign ? '제출 완료' : '미제출'}`}</span>
      </span>
      <span class="wk-badges">${badges}</span>
      <span class="wk-prog">${pbar(pct)}<span>${pct}%</span></span>
    </button>
    ${body}
  </article>`;
}

function weekBodyHTML(s, w, cur, cw){
  const future = w.n > cw;
  const cs = w.cs;
  const doneN = w.chk.filter(Boolean).length;

  const files = cur.files.map(f => `
    <div class="lect-line">
      <div class="lect-ic">${f.k === 'pdf' ? 'PDF' : f.k === 'ppt' ? 'PPT' : 'XLS'}</div>
      <div class="lect-t"><b>${esc(f.name)}</b><span>${esc(f.meta)}</span></div>
      <button class="btn btn-xs" data-act="fileView" data-file="${esc(f.name)}">보기</button>
    </div>`).join('');

  const chks = cur.chk.map((label, i) => `
    <div class="chk-l ${w.chk[i] ? 'on' : ''}" role="checkbox" aria-checked="${w.chk[i] ? 'true' : 'false'}"
      ${future ? 'aria-disabled="true"' : `tabindex="0" data-act="toggleChk" data-week="${w.n}" data-idx="${i}"`}
      aria-label="${esc(label)}">
      <span class="chk-box" aria-hidden="true"></span>
      <span class="chk-t">${esc(label)}${(!w.chk[i] && w.reason && i === 2) ? `<span class="chk-note">수강생 메모: ${esc(w.reason)}</span>` : ''}</span>
    </div>`).join('');

  const assignBlock = w.assign
    ? `<div class="submitted">
         <div class="si">✓</div>
         <div style="min-width:0"><b>과제 제출 완료 · ${w.assign.kind === 'link' ? '링크' : w.assign.kind === 'text' ? '텍스트' : '파일명'}</b>
           <span>${fmtAt(w.assign.at)} 제출${w.late ? ' (마감 후)' : ''} · ${esc(String(w.assign.value).slice(0, 46))}${String(w.assign.value).length > 46 ? '…' : ''}</span></div>
         <div class="sb"><button class="btn btn-xs" data-act="unsubmit" data-week="${w.n}">다시 제출</button></div>
       </div>`
    : future
      ? `<div class="cs-empty">🔒 ${w.n}주차 과제는 ${w.n - cw}주 뒤에 열립니다. 미리 읽어두는 건 좋아요.</div>`
      : `<div class="af">
           <div class="af-row" role="group" aria-label="제출 형식">
             <button type="button" class="af-k on" data-act="aKind" data-kind="link">링크</button>
             <button type="button" class="af-k" data-act="aKind" data-kind="text">텍스트</button>
             <button type="button" class="af-k" data-act="aKind" data-kind="file">파일명</button>
           </div>
           <input class="inp" id="af-${s.id}-${w.n}" placeholder="${esc(cur.task)}" aria-label="${w.n}주차 과제 제출">
           <div class="af-foot">
             <span class="fi">제출하면 컨설팅 입장 시 첫 5분 브리핑에 자동 반영됩니다.</span>
             <button class="btn btn-acc btn-sm" data-act="submitAssign" data-week="${w.n}">과제 제출</button>
           </div>
         </div>`;

  return `
  <div class="wk-body">
    <div class="wk-cols">
      <div class="mini">
        <div class="mini-h"><h4>📎 강의 자료</h4><span class="mono">${w.n}주차</span></div>
        ${files}
      </div>
      <div class="mini">
        <div class="mini-h"><h4>📝 강의 요약본</h4><span class="mono">3줄 핵심</span></div>
        <p>${esc(cur.sum)}</p>
      </div>
      <div class="mini dark" style="grid-column:1/-1">
        <div class="mini-h">
          <h4>🎧 컨설팅 요약본 ${cs ? '<span class="auto-badge">자동 업로드</span>' : ''}</h4>
          <span class="mono">${cs ? fmtAt(cs.at) + ' 업로드' : '컨설팅 후 자동 반영'}</span>
        </div>
        ${cs
          ? `<ul class="cs-list" style="margin-top:0">${cs.text.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`
          : `<div class="cs-empty" style="background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.16);color:#A9A9B4">
               🎙 ${w.n}주차 컨설팅이 끝나면 녹음·메모 요약이 이 자리에 자동으로 올라옵니다.
             </div>`}
      </div>
    </div>

    <div class="mini" style="margin-top:-2px">
      <div class="mini-h"><h4>✅ 핵심 실행 포인트</h4><span class="mono">${doneN}/${cur.chk.length} 완료 · 이번 주차 ${weekPct(w)}%</span></div>
      <div class="chks">${chks}</div>
      ${w.reason && doneN < cur.chk.length ? `<div class="hint" style="color:#8A6A2A">직접 남긴 사유: ${esc(w.reason)} — 컨설팅 5분 브리핑에 함께 전달됩니다.</div>` : ''}
      ${future ? '<div class="hint">이번 주차가 열리면 체크가 활성화 됩니다.</div>' : '<div class="hint">체크할 때마다 진행률이 바로 올라갑니다.</div>'}
    </div>

    <div class="mini">
      <div class="mini-h"><h4>📮 ${w.n}주차 과제</h4><span class="mono">마감 ${w.n === cw ? 'D-1 자정' : mdwLabel(consultDateOf(s, w.n))}</span></div>
      <p style="color:#5B5B63;font-size:12px">${esc(cur.task)}</p>
      ${assignBlock}
    </div>
  </div>`;
}

/* ---- 콘텐츠 대시보드 ---- */
function contentDashHTML(s, cw){
  const tw = thisWeekPosts(s);
  const th = countByType(tw, '스레드'), ig = countByType(tw, '인스타') + countByType(tw, '릴스');
  const r7 = recent7(s);
  const dow = today0().getDay();
  const monday = addDays(today0(), -(dow === 0 ? 6 : dow - 1));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const cal = `
    <div class="cal">
      ${WD_KO.slice(1).concat(['일']).map((d, i) => `<div class="cal-h">${['월','화','수','목','금','토','일'][i]}</div>`).join('')}
      ${days.map(d => {
        const list = (s.posts || []).filter(p => addDays(today0(), p.off).getTime() === d.getTime());
        const isToday = d.getTime() === today0().getTime();
        return `<div class="cal-d ${isToday ? 'today' : ''}">
          <div class="cd-d">${mdLabel(d)}</div>
          <div class="cal-p">
            ${list.map(p => `<span class="${p.planned ? 'plan' : p.type === '스레드' ? 'th' : 'ig'}" title="${esc(p.title)} · ${p.at}">${p.planned ? '예정 ' : ''}${p.type === '스레드' ? 'TH' : 'IG'} ${p.at}</span>`).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>`;

  const muse = s.muse || { hook: 0, save: 0, retention: 0, points: [] };
  const ringLen = 2 * Math.PI * 40;
  const ringOff = ringLen * (1 - muse.hook / 100);

  return `
  <section class="sec">
    <div class="sec-head">
      <div class="sh-l"><h2>내 콘텐츠 대시보드</h2><span class="sh-n">@${esc(escapeless(s.handle))} 연동</span></div>
      <div class="sh-r"><span class="chip ok">계정 연동됨</span><span class="chip acc">MUSE 1차 분석</span></div>
    </div>
    <div class="grid-2">
      <div class="card">
        <div class="card-h"><h3>📅 주간 업로드 트래킹</h3><span class="chip">${mdLabel(monday)}–${mdLabel(addDays(monday,6))}</span></div>
        <div class="card-b">
          <div class="stat-row">
            <div class="st"><span>이번 주 스레드</span><b>${th}<small>개</small></b><em>목표 3개</em></div>
            <div class="st"><span>이번 주 인스타</span><b>${ig}<small>개</small></b><em>릴스·피드</em></div>
            <div class="st"><span>최근 7일 업로드</span><b>${r7.length}<small>건</small></b><em>스레드 ${countByType(r7,'스레드')} · 인스타 ${r7.length - countByType(r7,'스레드')}</em></div>
          </div>
          <div style="margin-top:10px">${cal}</div>
          <div class="legend"><span><i style="background:#EEF3FB;border:1px solid #D6E2F5"></i>스레드</span><span><i style="background:#FCEFF4;border:1px solid #F3D4E0"></i>인스타</span><span><i style="background:#F4F4F1;border:1px dashed #D2D2CB"></i>예정</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-h"><h3>🧪 MUSE 1차 콘텐츠 분석</h3><span class="chip acc">최근 10개 기준</span></div>
        <div class="card-b">
          <div class="ring-wrap">
            <div class="ring" aria-label="후킹 점수 ${muse.hook}점">
              <svg width="96" height="96" viewBox="0 0 96 96">
                <circle cx="48" cy="48" r="40" fill="none" stroke="#EDEDE8" stroke-width="8"></circle>
                <circle cx="48" cy="48" r="40" fill="none" stroke="${muse.hook >= 80 ? '#0E7C66' : muse.hook >= 70 ? '#FF4D00' : '#C42B1C'}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${ringLen}" stroke-dashoffset="${ringOff}"></circle>
              </svg>
              <div class="rv"><div><b>${muse.hook}</b><span>후킹 점수</span></div></div>
            </div>
            <div class="muse-list">
              <div class="score-row" style="margin-bottom:2px">
                <div class="sc"><span>저장 전환</span><b>${muse.save}<i>%</i></b></div>
                <div class="sc"><span>완독률</span><b>${muse.retention}<i>%</i></b></div>
                <div class="sc"><span>프로필 방문</span><b>${fmtNum(Math.round((s.followers[cw-1]||0) * 0.28))}</b></div>
              </div>
            </div>
          </div>
          <div class="hr"></div>
          <div class="mini-h" style="margin-bottom:6px"><h4>개선 포인트 3가지</h4><span class="mono">MUSE · 1차 진단</span></div>
          <ul class="muse-list">
            ${muse.points.map((t, i) => `<li><span class="mn">${i+1}</span><span>${esc(t)}</span></li>`).join('')}
          </ul>
          <div class="hint-line"><span class="dot-acc"></span>계정 톤 분석 · ${esc(s.tone)}</div>
        </div>
      </div>
    </div>

    <div class="grid-2b" style="margin-top:14px">
      <div class="card">
        <div class="card-h"><h3>📈 팔로워 증가 추세</h3><span class="chip">주차별 · ${cw}주</span></div>
        <div class="card-b">${followerChart(s, cw)}
          <div class="legend"><span><i style="background:#FF4D00"></i>팔로워</span><span>시작 ${fmtNum(s.followers[0]||0)} → 현재 ${fmtNum(s.followers[cw-1]||0)}</span></div>
        </div>
      </div>
      <div class="card">
        <div class="card-h"><h3>🔁 전환 지표</h3><span class="chip">MUSE 연동</span></div>
        <div class="card-b">
          <div class="rate-rows">
            <div class="rate-r"><div class="rr-t"><span>저장 전환율</span><b>${muse.save}%</b></div>${pbar(muse.save * 12, 'acc')}</div>
            <div class="rate-r"><div class="rr-t"><span>완독률</span><b>${muse.retention}%</b></div>${pbar(muse.retention, 'acc')}</div>
            <div class="rate-r"><div class="rr-t"><span>프로필 → 폼 전환 (추정)</span><b>${Math.max(2, Math.round(muse.save * 1.4))}%</b></div>${pbar(muse.save * 1.4 * 6, 'acc')}</div>
            <div class="rate-r"><div class="rr-t"><span>주간 업로드 목표 달성</span><b>${Math.min(100, Math.round(((th + ig) / 5) * 100))}%</b></div>${pbar(Math.min(100, Math.round(((th + ig) / 5) * 100)))}</div>
          </div>
          <div class="hint">초기 진단 수치입니다. 컨설팅에서 개선 포인트 3가지를 그대로 짚습니다.</div>
        </div>
      </div>
    </div>
  </section>`;
}

function followerChart(s, cw){
  const vals = s.followers.slice(0, Math.max(2, cw));
  const W = 520, H = 168, padL = 38, padR = 12, padT = 16, padB = 24;
  const max = Math.max(...vals) * 1.08, min = Math.min(...vals) * 0.9;
  const span = Math.max(1, max - min);
  const x = i => padL + (i * (W - padL - padR)) / Math.max(1, vals.length - 1);
  const y = v => padT + (1 - (v - min) / span) * (H - padT - padB);
  const pts = vals.map((v, i) => [x(i), y(v)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length-1][0].toFixed(1)},${(H-padB)} L${pts[0][0].toFixed(1)},${(H-padB)} Z`;
  const grid = [0, .5, 1].map(k => {
    const v = min + span * k, yy = y(v);
    return `<line class="gl" x1="${padL}" y1="${yy.toFixed(1)}" x2="${W-padR}" y2="${yy.toFixed(1)}"></line>
            <text x="2" y="${(yy+3).toFixed(1)}">${fmtNum(Math.round(v))}</text>`;
  }).join('');
  const dots = pts.map((p, i) => `<circle class="pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length-1 ? 4 : 2.6}">
      <title>W${i+1} · ${fmtNum(vals[i])}명</title></circle>`).join('');
  const labels = pts.map((p, i) => (i % Math.ceil(pts.length / 6) === 0 || i === pts.length-1)
    ? `<text x="${p[0].toFixed(1)}" y="${H-6}" text-anchor="middle">W${i+1}</text>` : '').join('');

  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="주차별 팔로워 증가 추세">
    <defs><linearGradient id="gAcc" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FF4D00" stop-opacity=".28"></stop>
      <stop offset="100%" stop-color="#FF4D00" stop-opacity="0"></stop>
    </linearGradient></defs>
    ${grid}
    <path class="ar" d="${area}"></path>
    <path class="ln" d="${line}"></path>
    ${dots}${labels}
  </svg>`;
}

/* ---- 칼럼 수신함 ---- */
function columnInboxHTML(){
  return `
  <section class="sec">
    <div class="sec-head">
      <div class="sh-l"><h2>주차별 SNS 칼럼 수신함</h2><span class="sh-n">EMAIL ARCHIVE</span></div>
      <div class="sh-r"><span class="chip ok">매주 월요일 오전 9시 자동 발송 중</span><span class="chip">심리적 페이스메이커</span></div>
    </div>
    <div class="card"><div class="card-b tight">
      <div class="arch">
        ${S.columns.map(c => `
          <div class="arch-i">
            <div class="arch-n">W${p2(c.w)}</div>
            <div class="arch-t"><b>${esc(c.subject)}</b><span>${esc(c.preview)}</span></div>
            <span class="chip ${c.open ? 'ok' : 'warn'}">${c.open ? '수신 · 열람' : '발송 예약'}</span>
          </div>`).join('')}
      </div>
      <div class="hint-line"><span class="dot-acc"></span>칼럼이 매주 도착한다는 사실만으로 수강생은 "계속 하고 있다"는 감각을 유지합니다. 열람률은 관리자 발송 센터에서 확인합니다.</div>
    </div></div>
  </section>`;
}

/* ---------------- 관리자 뷰 ---------------- */
function adminHTML(){
  const t = today0();
  const rows = S.students.map(s => ({ s, nc: nextConsult(s) }))
    .sort((a, b) => (a.nc.date - b.nc.date) || a.s.name.localeCompare(b.s.name));
  const todayList = rows.filter(r => r.nc.dday === 0);
  const upcoming = rows.filter(r => r.nc.dday > 0 && r.nc.dday <= 7);
  const d1 = rows.filter(r => r.nc.dday === 1);
  const d1Pending = d1.filter(r => !r.s.weeks[curWeek(r.s)-1].assign);
  const briefId = S.admin.briefFor || (todayList[0] ? todayList[0].s.id : rows[0].s.id);

  return `
  <section class="sec">
    <div class="sec-head">
      <div class="sh-l"><h2>오늘 · 다가오는 컨설팅</h2><span class="sh-n">TODAY ${mdwLabel(t)}</span></div>
      <div class="sh-r">
        <span class="chip acc">D-1 미제출 ${d1Pending.length}명</span>
        <span class="chip">이번 주 ${todayList.length + upcoming.length}건</span>
      </div>
    </div>
    <div class="today-strip">
      ${(todayList.length ? todayList : []).map(r => todayCard(r, briefId, true)).join('')}
      ${upcoming.slice(0, 4).map(r => todayCard(r, briefId, false)).join('')}
    </div>
    ${todayList.length === 0 ? `<div class="hint" style="margin-top:8px">오늘 예정된 컨설팅은 없습니다. 아래 다가오는 일정에서 대상을 선택하면 5분 브리핑이 열립니다.</div>` : ''}
  </section>

  ${briefHTML(briefId)}
  ${uploaderHTML(briefId)}
  ${dbHTML()}
  ${reportHTML()}
  ${sendCenterHTML(d1)}
  <div class="note no-print" style="margin-top:18px">
    <b>백엔드 연결 지점</b> · 계정 연동(OAuth) → MUSE 분석 API → 과제 DB → 알림톡/SMS·이메일 발송 → 컨설팅 요약(STT·노션 회의록). 이 데모에서는 localStorage에 저장되고, 실서비스에서는 같은 상태 구조가 서버 DB로 대체됩니다.
  </div>`;
}

function todayCard(r, briefId, isToday){
  const s = r.s, cw = curWeek(s);
  const submitted = !!s.weeks[cw-1].assign;
  return `
  <button class="td-card ${briefId === s.id ? 'on' : ''}" data-act="briefFor" data-sid="${s.id}">
    <div class="td-top">
      <span class="td-time">${isToday ? '오늘' : ddayLabel(r.nc.dday)} · ${mdwLabel(r.nc.date)} ${s.consult.time}</span>
      <span class="chip ${submitted ? 'ok' : 'warn'}">${submitted ? '과제 완료' : '과제 미제출'}</span>
    </div>
    <div class="td-who">
      <span class="td-av">${esc(initials(s.name))}</span>
      <div style="min-width:0"><b>${esc(s.name)} · ${esc(s.biz)}</b><span>${esc(s.brand)} · ${cw}주차 ${overallPct(s)}%</span></div>
    </div>
    <div class="td-badges">
      <span class="chip">${esc(CURRICULUM[cw-1].tag)}</span>
      <span class="chip">${esc(CURRICULUM[cw-1].title)}</span>
    </div>
  </button>`;
}

function briefHTML(briefId){
  const s = student(briefId);
  const cw = curWeek(s);
  const w = s.weeks[cw-1];
  const cur = CURRICULUM[cw-1];
  const ar = assignRate(s), cmp = compliance(s);
  const r7 = recent7(s);
  const th = countByType(r7, '스레드'), ig = r7.length - th;
  const miss = [];
  cur.chk.forEach((label, i) => { if (!w.chk[i]) miss.push({ label, reason: w.reason || '' }); });
  if (!w.assign) miss.push({ label: `${cw}주차 과제 제출`, reason: w.reason || '' });
  const nc = nextConsult(s);
  const questions = buildQuestions(s, cur, w, miss);

  return `
  <section class="sec">
    <div class="sec-head">
      <div class="sh-l"><h2>5분 브리핑</h2><span class="sh-n">입장 후 첫 5분</span></div>
      <div class="sh-r">
        <button class="btn btn-sm" data-act="timerStart" id="timerBtn">⏱ 브리핑 타이머 5:00</button>
        <span class="chip acc" id="timerBadge" style="display:none">05:00</span>
      </div>
    </div>
    <div class="brief">
      <div class="brief-h">
        <div class="bh-l">
          <span class="av-lg" style="width:44px;height:44px;border-radius:13px;font-size:15px">${esc(initials(s.name))}</span>
          <div>
            <h3>${esc(s.name)} 님 · ${esc(s.brand)}</h3>
            <div class="bh-sub">
              <span>${cw}주차 「${esc(cur.title)}」</span><i></i>
              <span>${mdwLabel(nc.date)} ${s.consult.time}</span><i></i>
              <span>${esc(s.biz)}</span>
            </div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span class="timer-badge">${ddayLabel(nextConsult(s).dday)} · 컨설팅 예정</span>
          <button class="btn btn-sm" data-act="goStudent" data-sid="${s.id}" style="background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);color:#fff">수강생 뷰로 보기</button>
        </div>
      </div>

      <div class="brief-grid">
        <div class="bq ${w.assign ? 'ok' : 'bad'}">
          <div class="bq-n">① 이번 주 과제 이행률</div>
          <div class="bq-v">${weekPct(w)}<small>%</small></div>
          <div class="bq-l">${cw}주차 체크 ${w.chk.filter(Boolean).length}/${w.chk.length} · <b>${w.assign ? '과제 제출' : '과제 미제출'}</b><br>누적 이행률 ${ar.pct}% (${ar.done}/${ar.of}주)</div>
        </div>
        <div class="bq ${miss.length ? 'warn' : 'ok'}">
          <div class="bq-n">② 미이행 항목 · 사유</div>
          <div class="bq-v">${miss.length}<small>건</small></div>
          <div class="bq-l">${miss.length ? esc(miss[0].label) : '미이행 없음 — 바로 다음 설계로'}${miss.length > 1 ? `<br>외 ${miss.length-1}건` : ''}</div>
        </div>
        <div class="bq ${cmp.late.length ? 'warn' : 'ok'}">
          <div class="bq-n">③ D-1 마감 준수</div>
          <div class="bq-v">${cmp.ok}<small>/${cmp.held || 0}회</small></div>
          <div class="bq-l">${cmp.late.length ? `<b>${cmp.late.map(n => n + '주차').join('·')} 마감 후 제출</b>` : '마감 준수 100%'}${!w.assign ? '<br>이번 주 미제출' : ''}</div>
        </div>
        <div class="bq">
          <div class="bq-n">④ 최근 7일 업로드</div>
          <div class="bq-v">${r7.length}<small>건</small></div>
          <div class="bq-l">스레드 ${th} · 인스타 ${ig}<br>주간 목표 ${th + ig >= 5 ? '<b>달성</b>' : '미달'}</div>
        </div>
      </div>

      <div class="brief-2">
        <div class="bpanel">
          <h4>미이행 항목 · 수강생이 적은 사유 <span class="mono">${miss.length}</span></h4>
          ${miss.length ? `<ul class="miss-list">${miss.map((m, i) => `
            <li><span class="mi">${p2(i+1)}</span><span>${esc(m.label)}${m.reason ? `<span class="mr">사유 · ${esc(m.reason)}</span>` : '<span class="mr">사유 미기재</span>'}</span></li>`).join('')}</ul>`
            : '<div style="font-size:12px;color:#8E8E99">이번 주 미이행 항목이 없습니다. 지난 주 결과를 1분 복기하고 다음 주 설계로 넘어가세요.</div>'}
        </div>
        <div class="bpanel">
          <h4>시작하자마자 물어볼 것 <span class="mono">5분 안에</span></h4>
          <ul class="ask-list">${questions.map(q => `<li>${esc(q)}</li>`).join('')}</ul>
        </div>
      </div>

      <div class="brief-foot">
        <span class="bf-i">진행률 <b>${overallPct(s)}%</b></span>
        <span class="bf-i">출석 <b>${attendance(s).attended}/${attendance(s).held}</b>${attendance(s).logs.length ? ` <span class="chip dk" style="font-size:9.5px">일정변경 ${attendance(s).logs.length}회</span>` : ''}</span>
        <span class="bf-i">수익 동선 <b>${revenueBadges(s, true)}</b></span>
        <span class="bf-i">단톡방 <b>${s.chat.on ? `있음 · ${s.chat.members}명` : '없음'}</b></span>
        <div style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm ${attendance(s).markedWeek === cw ? 'btn-ok' : ''}" data-act="attend" data-sid="${s.id}" style="background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);color:#fff">${attendance(s).markedWeek === cw ? `✓ ${cw}주차 출석 완료` : '✓ 출석 체크'}</button>
          <button class="btn btn-sm" data-act="remindOne" data-sid="${s.id}" style="background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.2);color:#fff">📮 과제 독촉</button>
          <button class="btn btn-sm btn-acc" data-act="focusUpload">🎙 요약 업로드</button>
        </div>
      </div>
    </div>
  </section>`;
}

function buildQuestions(s, cur, w, miss){
  const out = [];
  if (!w.assign && miss.length){
    const rsn = (miss.find(m => m.reason) || {}).reason;
    out.push(rsn
      ? `과제를 못 올린 이유가 "${rsn}"라고 했는데, 이번 주에 실제로 쓸 수 있는 시간은 몇 시간인가요?`
      : '과제를 못 올렸는데, 이번 주에 실제로 쓸 수 있는 시간은 몇 시간인가요?');
  }
  if (w.chk[2] === false) out.push(`「${cur.chk[2]}」 항목이 비어 있는데, 이걸 막고 있는 건 시간인가요 손인가요?`);
  if (!s.chat.on) out.push(`오픈채팅이 아직 없습니다. 이번 주 안에 만들 수 있는 가장 작은 버전은 무엇일까요?`);
  else out.push(`톡방 ${s.chat.members}명 기준으로 이번 주 공지 1건, 어떤 내용으로 보낼까요?`);
  const d = deltaOf(s);
  out.push(`지난주 팔로워 ${d.d >= 0 ? '+' : ''}${fmtNum(d.d)}명인데, 어느 콘텐츠에서 왔다고 생각하세요?`);
  out.push(`다음 주까지 "이거 하나는 무조건" 한다면 무엇으로 잡을까요?`);
  return out.slice(0, 3);
}

function revenueBadges(s, dark){
  const r = s.revenue || {};
  const items = [['프로필 링크', r.profile], ['구글폼', r.form], ['오픈채팅', r.chat]];
  return items.map(([k, v]) => `<span class="chip ${v ? (dark ? 'dk' : 'ok') : ''}" style="font-size:9.5px;${v ? '' : 'opacity:.55'}">${v ? '✓' : '—'} ${k}</span>`).join(' ');
}

function uploaderHTML(briefId){
  const s = student(briefId);
  const cw = curWeek(s);
  const cur = CURRICULUM[cw-1];
  const w = s.weeks[cw-1];
  const draft = S.admin.upDraft || '';
  const lines = draft.split('\n').map(l => l.replace(/^[·\-\s]+/, '').trim()).filter(Boolean);

  return `
  <section class="sec" id="uploadSec">
    <div class="sec-head">
      <div class="sh-l"><h2>컨설팅 요약본 자동 업로드</h2><span class="sh-n">컨설팅 종료 → 수강생 페이지 즉시 반영</span></div>
      <div class="sh-r"><span class="chip acc">${esc(s.name)} · ${cw}주차</span></div>
    </div>
    <div class="up-grid">
      <div class="card">
        <div class="card-h"><h3>🎙 요약 입력</h3><span class="chip">녹음 → STT → 요약 자동</span></div>
        <div class="card-b">
          <div class="up-meta">
            <div class="row"><span>수강생</span><b>${esc(s.name)} · ${esc(s.brand)}</b></div>
            <div class="row"><span>반영될 주차</span><b>${cw}주차 「${esc(cur.title)}」</b></div>
            <div class="row"><span>컨설팅 일시</span><b>${mdwLabel(consultDateOf(s, cw))} ${s.consult.time}</b></div>
            <div class="row"><span>현재 상태</span><b>${w.cs ? `업로드됨 · ${fmtAt(w.cs.at)}` : '미업로드'}</b></div>
          </div>
          <textarea class="ta" id="upText" placeholder="컨설팅에서 정한 것 3줄을 적으면 그대로 수강생 페이지에 올라갑니다.&#10;· 오늘 정한 것&#10;· 다음 주까지 할 것&#10;· 확인할 것" aria-label="컨설팅 요약 입력">${esc(draft)}</textarea>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
            <button class="btn btn-sm" data-act="genSummary">✨ 요약 자동 생성</button>
            <button class="btn btn-sm btn-acc" data-act="applySummary" data-sid="${s.id}">수강생 페이지에 반영</button>
            <span class="hint" style="margin:0;align-self:center">녹음 파일·노션 회의록과 연결되는 지점</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-h"><h3>👁 수강생이 보게 될 화면</h3><span class="chip ok">${w.cs ? '반영 완료' : '미리보기'}</span></div>
        <div class="card-b">
          <div class="preview-box">
            <div class="pv-h"><b>🎧 ${cw}주차 컨설팅 요약본</b><span class="mono">${w.cs ? fmtAt(w.cs.at) : '컨설팅 후 자동 반영'}</span></div>
            ${((w.cs ? w.cs.text : lines).length)
              ? `<ul class="cs-list" style="margin-top:0">${(w.cs ? w.cs.text : lines).map(t => `<li style="color:#D6D6DE">${esc(t)}</li>`).join('')}</ul>`
              : '<div style="color:#8E8E99;font-size:12px;padding:10px 0">아직 요약이 없습니다. 왼쪽에서 자동 생성 후 반영을 누르면 이 자리에 그대로 올라갑니다.</div>'}
          </div>
          <div class="hint-line"><span class="dot-acc"></span>반영 즉시 수강생 페이지 ${cw}주차에 <b>자동 업로드</b> 배지와 시각이 함께 표시됩니다.</div>
        </div>
      </div>
    </div>
  </section>`;
}

function dbRows(){
  return S.students.map(s => {
    const cw = curWeek(s), w = s.weeks[cw-1], nc = nextConsult(s);
    const ar = assignRate(s), at = attendance(s), d = deltaOf(s);
    return { s, cw, w, nc, ar, at, d };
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
  const rows = dbRows();
  return `
  <section class="sec">
    <div class="sec-head">
      <div class="sh-l"><h2>수강생 DB</h2><span class="sh-n">${S.students.length}명 · 집계</span></div>
      <div class="sh-r">
        <button class="btn btn-sm" data-act="toggleAdd">＋ 수강생 추가</button>
        <button class="btn btn-sm btn-dk" data-act="printAll">리포트 인쇄</button>
      </div>
    </div>
    ${S.admin.addOpen ? addFormHTML() : ''}
    <div class="card">
      <div class="card-h" style="gap:8px">
        <div class="toolbar">
          <div class="fchips">
            ${[['all','전체'],['risk','이번주 미제출'],['revenue','수익 동선 완료'],['chat','단톡방 운영'],['new','신규(4주 이하)']].map(([k, l]) =>
              `<button class="fchip ${S.admin.filter === k ? 'on' : ''}" data-act="filter" data-f="${k}">${l}</button>`).join('')}
          </div>
        </div>
        <div class="search"><input class="inp" id="dbSearch" placeholder="이름 · 브랜드 검색" value="${esc(S.admin.q)}" aria-label="수강생 검색"></div>
      </div>

      <div class="tbl-wrap">
        <table class="db">
          <thead><tr>
            <th>수강생</th><th>시작일</th><th>주차 · 진행률</th><th>출석률</th><th>이번 주 과제</th>
            <th>수익 동선</th><th>단톡방</th><th>최근 업로드</th><th class="num">팔로워</th><th>다음 컨설팅</th>
          </tr></thead>
          <tbody>
            ${rows.map(r => dbRowHTML(r)).join('') || `<tr><td colspan="10"><div class="empty">조건에 맞는 수강생이 없습니다.</div></td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="card-b" style="padding:12px">
        <div class="db-cards">
          ${rows.map(r => dbCardHTML(r)).join('') || `<div class="empty">조건에 맞는 수강생이 없습니다.</div>`}
        </div>
      </div>
    </div>
    <div class="hint-line"><span class="dot-acc"></span>행을 누르면 일정 변경 로그 · 주차별 과제 이행 · 미이행 사유가 펼쳐집니다.</div>
  </section>`;
}

function dbRowHTML(r){
  const { s, cw, w, nc, ar, at, d } = r;
  const ov = overallPct(s);
  const open = S.admin.expandId === s.id;
  return `
  <tr class="${open ? 'on' : ''}" data-act="expandRow" data-sid="${s.id}">
    <td><div class="tb-who"><span class="tb-av ${s.id}">${esc(initials(s.name))}</span>
      <div><b>${esc(s.name)}</b><span>${esc(s.biz)} · ${esc(s.brand)}</span></div></div></td>
    <td class="nowrap mut">${fmtDate(s.start)}</td>
    <td><div class="bg-wrap">${pbar(ov)}<span>W${cw} · ${ov}%</span></div></td>
    <td><div class="bg-wrap">${pbar(at.pct, at.pct >= 90 ? 'ok' : 'warn')}<span>${at.pct}% (${at.attended}/${at.held})</span></div></td>
    <td>${w.assign ? '<span class="chip ok">제출</span>' : '<span class="chip warn">미제출</span>'} <span class="mono" style="font-size:10px;color:#9B9BA5">${ar.done}/${ar.of}주</span></td>
    <td><div class="mini-badges">
      <span class="c ${s.revenue.profile ? 'on' : 'off'}">링크</span>
      <span class="c ${s.revenue.form ? 'on' : 'off'}">폼</span>
      <span class="c ${s.revenue.chat ? 'on' : 'off'}">톡방</span></div></td>
    <td>${s.chat.on ? `<span class="chip ok">유 · ${s.chat.members}명</span>` : '<span class="chip">무</span>'}</td>
    <td class="nowrap"><span class="mono" style="font-size:11px">${recent7(s).length}건</span></td>
    <td class="num"><div>${fmtNum(s.followers[cw-1] || 0)}</div>
      <div class="delta ${d.d > 0 ? 'up' : d.d < 0 ? 'dn' : 'fl'}">${d.d > 0 ? '+' : ''}${fmtNum(d.d)}</div></td>
    <td class="nowrap"><span class="chip ${nc.dday <= 1 ? 'acc' : ''}">${cw >= TOTAL_WEEKS && nc.dday < 0 ? '수료' : ddayLabel(nc.dday)}</span> <span class="mut mono" style="font-size:10.5px">${mdwLabel(nc.date)}</span></td>
  </tr>
  ${open ? `<tr class="tr-detail"><td colspan="10">${rowDetailHTML(s)}</td></tr>` : ''}`;
}

function dbCardHTML(r){
  const { s, cw, w, nc, at, d } = r;
  const ov = overallPct(s);
  const open = S.admin.expandId === s.id;
  return `
  <div class="db-c ${open ? 'on' : ''}">
    <div class="dc-t" data-act="expandRow" data-sid="${s.id}" role="button" tabindex="0">
      <div class="tb-who"><span class="tb-av ${s.id}">${esc(initials(s.name))}</span>
        <div><b>${esc(s.name)} · ${esc(s.biz)}</b><span>${esc(s.brand)} · ${fmtDate(s.start)} 시작</span></div></div>
      <span class="chip ${nc.dday <= 1 ? 'acc' : ''}">${cw >= 12 && nc.dday < 0 ? '수료' : ddayLabel(nc.dday)}</span>
    </div>
    <div class="dc-m">
      <div class="st"><span>주차·진행률</span><b>W${cw}<small> ${ov}%</small></b></div>
      <div class="st"><span>출석률</span><b>${at.pct}<small>%</small></b></div>
      <div class="st"><span>팔로워</span><b>${fmtNum(s.followers[cw-1]||0)}</b><em class="delta ${d.d > 0 ? 'up' : 'fl'}">${d.d > 0 ? '+' : ''}${fmtNum(d.d)}</em></div>
    </div>
    <div class="dc-b">
      ${w.assign ? '<span class="chip ok">과제 제출</span>' : '<span class="chip warn">과제 미제출</span>'}
      ${revenueBadges(s, false)}
      <span class="chip">${s.chat.on ? `톡방 ${s.chat.members}명` : '톡방 없음'}</span>
    </div>
    ${open ? `<div style="border-top:1px dashed var(--line);padding-top:10px">${rowDetailHTML(s)}</div>` : ''}
  </div>`;
}

function rowDetailHTML(s){
  const cw = curWeek(s);
  const at = attendance(s);
  const logs = at.logs.length
    ? `<ul class="log-list">${at.logs.map(l => `<li><span class="wk-n2">W${l.week}</span><span>${esc(l.from)} → ${esc(l.to)} · ${esc(l.reason)}</span></li>`).join('')}</ul>`
    : `<div class="hint" style="margin:0">일정 변경 없음 — ${at.held}회 전부 예정대로 진행.</div>`;

  const cells = s.weeks.map(w => {
    const cls = w.assign ? 'f' : (w.n < cw ? 'e' : (w.n === cw ? 'p' : ''));
    return `<div class="wm-c ${cls} ${w.n === cw ? 'cur' : ''}" title="W${w.n} · ${w.assign ? '과제 제출' : '미제출'} · 체크 ${w.chk.filter(Boolean).length}/4">${w.n}</div>`;
  }).join('');

  const miss = [];
  CURRICULUM[cw-1].chk.forEach((label, i) => { if (!s.weeks[cw-1].chk[i]) miss.push(label); });
  if (!s.weeks[cw-1].assign) miss.push(`${cw}주차 과제 제출`);

  return `
  <div class="det">
    <div>
      <h5>일정 변경 · 출석 로그 (${at.pct}%)</h5>
      ${logs}
      <h5 style="margin-top:12px">수익 동선</h5>
      <div class="mini-badges">${revenueBadges(s, false)}</div>
      <h5 style="margin-top:12px">미이행 · 사유</h5>
      ${miss.length ? `<ul class="log-list">${miss.map(m => `<li><span class="wk-n2">!</span><span>${esc(m)}</span></li>`).join('')}</ul>
        ${s.weeks[cw-1].reason ? `<div class="hint" style="margin-top:4px">수강생 메모 · ${esc(s.weeks[cw-1].reason)}</div>` : ''}`
        : '<div class="hint" style="margin:0">이번 주 미이행 없음.</div>'}
    </div>
    <div>
      <h5>주차별 과제 이행 (${s.weeks.filter(w => w.assign).length}/12)</h5>
      <div class="week-mini">${cells}</div>
      <div class="legend" style="margin-top:6px">
        <span><i style="background:#0E7C66"></i>제출</span>
        <span><i style="background:#E8C77A"></i>진행 중</span>
        <span><i style="background:#FDECE9"></i>미제출</span>
      </div>
      <h5 style="margin-top:12px">바로가기</h5>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-xs" data-act="goStudent" data-sid="${s.id}">수강생 뷰로 보기</button>
        <button class="btn btn-xs" data-act="briefFor" data-sid="${s.id}">5분 브리핑</button>
        <button class="btn btn-xs" data-act="remindOne" data-sid="${s.id}">과제 독촉</button>
      </div>
    </div>
  </div>`;
}

function addFormHTML(){
  return `
  <div class="card" style="margin-bottom:10px">
    <div class="card-h"><h3>＋ 수강생 추가</h3><span class="chip">데모 · 실제로는 초대 메일 발송</span></div>
    <div class="card-b">
      <form id="addForm" class="add-form">
        <div class="form-grid">
          <input class="inp" name="name" placeholder="이름" required aria-label="이름">
          <input class="inp" name="biz" placeholder="업종 (예: 베이커리 대표)" required aria-label="업종">
          <input class="inp" name="brand" placeholder="브랜드명" aria-label="브랜드명">
          <input class="inp" name="handle" placeholder="@인스타핸들" aria-label="인스타 핸들">
          <input class="inp" name="start" type="date" aria-label="시작일" value="${ymd(today0())}">
          <select class="inp" name="dow" aria-label="컨설팅 요일">
            ${['일','월','화','수','목','금','토'].map((d, i) => `<option value="${i}" ${i === 4 ? 'selected' : ''}>${d}요일</option>`).join('')}
          </select>
          <input class="inp" name="time" placeholder="시간 (예: 19:00)" value="19:00" aria-label="컨설팅 시간">
          <button class="btn btn-acc" type="submit">추가하기</button>
        </div>
      </form>
      <div class="hint">추가하면 그 주차부터 강의·과제·5분 브리핑이 자동으로 생성됩니다. (데모에서는 브라우저에만 저장)</div>
    </div>
  </div>`;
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
  <section class="sec" id="reportSec">
    <div class="sec-head">
      <div class="sh-l"><h2>월간 성장 추이 리포트</h2><span class="sh-n">인천프 보고서 스타일</span></div>
      <div class="sh-r no-print">
        <div class="rep-tabs">
          ${months.map(x => `<button class="rep-tab ${x.month === m.month ? 'on' : ''}" data-act="month" data-m="${x.month}">${x.label}</button>`).join('')}
        </div>
        <button class="btn btn-sm btn-dk" data-act="printReport">🖨 PDF 인쇄 / 내보내기</button>
      </div>
    </div>

    <div class="print-head">
      <h1>에스플립 1:1 컨설팅 · ${m.label} 성장 리포트</h1>
      <p>${m.month} · 수강생 ${S.students.length}명 · 작성 김사은 · 데이터 기준: 과제 DB + MUSE + 계정 연동</p>
    </div>

    <div class="kpis">
      <div class="kpi"><span>평균 팔로워</span><b>${fmtNum(m.avgFollowers)}<small>명</small></b><em>${m.growth > 0 ? `+${m.growth}% MoM` : '기준월'}</em></div>
      <div class="kpi"><span>과제 이행률</span><b>${m.progress}<small>%</small></b><em>현재 ${arAll}%</em></div>
      <div class="kpi"><span>수익 동선 완료율</span><b>${m.revenueRate}<small>%</small></b><em>현재 ${revRate}%</em></div>
      <div class="kpi"><span>단톡방 보유율</span><b>${m.chatRate}<small>%</small></b><em>현재 ${chatRate}%</em></div>
    </div>

    <div class="rep-grid" style="margin-top:14px">
      <div class="card">
        <div class="card-h"><h3>📊 월별 추이</h3><span class="chip">${months[0].label}–${months[months.length-1].label}</span></div>
        <div class="card-b">
          ${monthChart(months, m.month)}
          <div class="hr"></div>
          <div class="mini-h" style="margin-bottom:8px"><h4>과제 이행률 추이</h4><span class="mono">%</span></div>
          ${progressBars(months)}
        </div>
      </div>
      <div style="display:grid;gap:14px">
        <div class="card">
          <div class="card-h"><h3>🔁 구축 완료율</h3><span class="chip">${m.label} 기준</span></div>
          <div class="card-b">
            <div class="rate-rows">
              <div class="rate-r"><div class="rr-t"><span>수익 동선 (링크+폼)</span><b>${m.revenueRate}%</b></div>${pbar(m.revenueRate)}</div>
              <div class="rate-r"><div class="rr-t"><span>단톡방 보유</span><b>${m.chatRate}%</b></div>${pbar(m.chatRate)}</div>
              <div class="rate-r"><div class="rr-t"><span>과제 이행률</span><b>${m.progress}%</b></div>${pbar(m.progress)}</div>
              <div class="rate-r"><div class="rr-t"><span>팔로워 성장 (MoM)</span><b>${m.growth}%</b></div>${pbar(Math.min(100, m.growth * 2))}</div>
            </div>
          </div>
        </div>
        <div class="rep-insight">
          <h4>📌 ${m.label} 핵심 인사이트</h4>
          <ul>${m.insight.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
          ${prev ? `<div style="margin-top:10px;font-size:11px;color:#8E8E99">전월(${prev.label}) 대비 팔로워 ${prev.avgFollowers > 0 ? (m.avgFollowers > prev.avgFollowers ? '증가' : '감소') : '—'} · 과제 이행률 ${m.progress - prev.progress >= 0 ? '+' : ''}${m.progress - prev.progress}%p</div>` : ''}
        </div>
      </div>
    </div>
  </section>`;
}

function monthChart(months, active){
  const W = 560, H = 180, padL = 46, padR = 14, padT = 18, padB = 26;
  const vals = months.map(m => m.avgFollowers);
  const max = Math.max(...vals) * 1.1, min = Math.min(...vals) * 0.82;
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
    <defs><linearGradient id="gAcc" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FF4D00" stop-opacity=".28"></stop>
      <stop offset="100%" stop-color="#FF4D00" stop-opacity="0"></stop>
    </linearGradient></defs>
    ${grid}
    <path class="ar" d="${area}"></path>
    <path class="ln" d="${line}"></path>
    ${pts.map((p, i) => `<circle class="pt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${months[i].month === active ? 4.5 : 2.8}">
        <title>${months[i].label} · ${fmtNum(vals[i])}명</title></circle>
      <text x="${p[0].toFixed(1)}" y="${H-7}" text-anchor="middle" style="${months[i].month === active ? 'fill:#C13A00;font-weight:700' : ''}">${months[i].label}</text>`).join('')}
  </svg>`;
}

function progressBars(months){
  return `<div style="display:grid;gap:7px">
    ${months.map(m => `<div class="rate-r"><div class="rr-t"><span>${m.label}</span><b>${m.progress}%</b></div>${pbar(m.progress, 'acc')}</div>`).join('')}
  </div>`;
}

/* ---- 발송 센터 ---- */
function fmtSent(v){
  const t = String(v).replace('예약 · ', '');
  const m = t.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})$/);
  return m ? `${Number(m[2])}/${Number(m[3])} ${m[4]}` : t;
}
function sendCenterHTML(d1){
  const sentCount = S.students.length;
  return `
  <section class="sec">
    <div class="sec-head">
      <div class="sh-l"><h2>D-1 과제 독촉 · 칼럼 발송 센터</h2><span class="sh-n">알림톡 · 이메일</span></div>
      <div class="sh-r"><span class="chip">데모 · 실제 발송되지 않습니다</span></div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-h">
          <h3>📮 D-1 과제 독촉</h3>
          <div class="ch-r">
            <span class="chip warn">내일 컨설팅 ${d1.length}명</span>
            <button class="btn btn-xs btn-acc" data-act="remindAll">미제출자 전체 발송</button>
          </div>
        </div>
        <div class="rm-table">
          <div class="rm-h"><span>수강생</span><span>컨설팅</span><span>과제</span><span>발송 상태</span><span></span></div>
          ${d1.length ? d1.map(r => remindRow(r)).join('') : `<div class="empty" style="margin:12px">내일 예정된 컨설팅이 없습니다.</div>`}
        </div>
        <div class="card-b" style="padding:12px 14px;border-top:1px solid var(--line)">
          <div class="mini-h" style="margin-bottom:7px"><h4>발송 문구 미리보기</h4><span class="mono">알림톡 · SMS</span></div>
          <div class="note" style="background:#FAFAF7">
            [에스플립] <b>{수강생}</b>님, 내일 <b>{시각}</b> 1:1 컨설팅입니다.<br>
            시작 전까지 이번 주 과제를 올려주세요. 첫 5분 브리핑에서 이행도와 사유를 먼저 확인합니다.<br>
            <span style="color:#9B9BA5">· 미제출 시 리마인드 1회(당일 오전 9시) 추가 발송</span>
          </div>
        </div>
        <div class="card-b" style="padding:0 14px 12px">
          <div class="hint-line"><span class="dot-acc"></span>컨설팅 하루 전 오후 6시에 자동 발송 · 알림톡 실패 시 SMS → 이메일 순으로 폴백</div>
        </div>
      </div>

      <div class="card">
        <div class="card-h"><h3>✉️ 주차별 SNS 칼럼 발송</h3><div class="ch-r"><span class="chip ok">매주 월요일 09:00</span><span class="chip">수신 ${sentCount}명</span></div></div>
        <div class="cl-table">
          <div class="cl-row head"><span>주차</span><span>제목</span><span>발송일</span><span>오픈율</span><span>상태</span></div>
          ${S.columns.map(c => `
            <div class="cl-row">
              <span class="mono">W${p2(c.w)}</span>
              <span class="cl-t"><b>${esc(c.subject)}</b><span>${esc(c.preview.slice(0, 48))}…</span></span>
              <span class="mono cl-o" style="font-size:10.5px" title="${esc(c.sent)}">${esc(fmtSent(c.sent))}</span>
              <span class="mono" style="font-size:11px">${c.open ? c.open + '%' : '—'}</span>
              <span>${c.open ? '<span class="chip ok">발송 완료</span>' : (S.admin.columnScheduled ? '<span class="chip ok">예약 완료 ✓</span>' : '<span class="chip warn">예약</span>')}</span>
            </div>`).join('')}
        </div>
        <div class="card-b" style="border-top:1px solid var(--line)">
          <div class="mini-h" style="margin-bottom:8px"><h4>다음 주 예약 칼럼 미리보기 · 편집</h4>
            <span class="mono">W${p2(S.columns.length + 1)} · 12/21 09:00</span></div>
          <textarea class="ta" id="colText" aria-label="다음 주 칼럼 내용" style="min-height:110px">${esc(S.admin.nextColumn)}</textarea>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center">
            <button class="btn btn-sm btn-acc" data-act="scheduleColumn">${S.admin.columnScheduled ? '예약 완료 ✓' : '예약 확정'}</button>
            <span class="hint" style="margin:0">${S.admin.columnScheduled ? '12/21 09:00 발송 큐에 등록됨 (데모)' : '확정하면 월요일 09:00 큐에 등록됩니다'}</span>
          </div>
        </div>
      </div>
    </div>
  </section>`;
}

function remindRow(r){
  const s = r.s, cw = curWeek(s), w = s.weeks[cw-1];
  const key = `${s.id}:${ymd(r.nc.date)}`;
  const st = S.admin.remind[key];
  const submitted = !!w.assign;
  return `
  <div class="rm-r">
    <div class="rh"><span class="tb-av ${s.id}" style="width:26px;height:26px;font-size:10px">${esc(initials(s.name))}</span>
      <div style="min-width:0"><b>${esc(s.name)}</b> <span>${esc(s.biz)}</span></div></div>
    <div class="rm-meta mono" style="font-size:11px">${mdwLabel(r.nc.date)} ${s.consult.time}</div>
    <div class="rm-meta">${submitted ? '<span class="chip ok">제출</span>' : '<span class="chip warn">미제출</span>'}</div>
    <div class="rm-meta">${st ? `<span class="chip ${st.test ? '' : 'ok'}">${st.test ? '테스트' : '발송'} · ${fmtAt(st.at)}</span>` : '<span class="chip">미발송</span>'}</div>
    <div class="rm-act">
      <button class="btn btn-xs" data-act="remindOne" data-sid="${s.id}">${st ? '재발송' : '알림 발송'}</button>
      ${st ? '' : `<button class="btn btn-xs" data-act="remindTest" data-sid="${s.id}">테스트</button>`}
    </div>
  </div>`;
}

/* ---------------- 인터랙션 ---------------- */
function toast(title, sub, kind){
  const root = $('#toastRoot');
  const el = document.createElement('div');
  el.className = 'toast' + (kind === 'acc' ? ' acc' : '');
  el.innerHTML = `<span class="ti">${kind === 'acc' ? '!' : '✓'}</span><div><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
  root.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = 'all .3s'; }, 2800);
  setTimeout(() => el.remove(), 3200);
}

function render(){
  const y = window.scrollY;
  renderAll();
  requestAnimationFrame(() => window.scrollTo(0, y));
}
function renderAll(){
  renderWho();
  $('#main').innerHTML = S.view === 'student' ? studentHTML() : adminHTML();
  startCountdown();
}

/* countdown to midnight */
let cdTimer = null;
function startCountdown(){
  if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
  const els = [$('#cdText'), $('#cdInline')].filter(Boolean);
  if (!els.length) return;
  const tick = () => {
    const now = new Date();
    const until = els[0].dataset.until ? new Date(els[0].dataset.until) : null;
    const end = until || (() => { const d = new Date(now); d.setHours(24, 0, 0, 0); return d; })();
    const diff = Math.max(0, end - now);
    const h = Math.floor(diff / 3600000), m = Math.floor((diff % 3600000) / 60000), s = Math.floor((diff % 60000) / 1000);
    const txt = `${p2(h)}:${p2(m)}:${p2(s)}`;
    els.forEach(el => { el.textContent = txt; });
    const urgent = h < 6;
    const cd = $('#cdText'); if (cd) cd.classList.toggle('urgent', urgent);
  };
  tick();
  cdTimer = setInterval(tick, 1000);
}

let briefTimer = null;
function startBriefTimer(){
  const badge = $('#timerBadge'); if (!badge) return;
  if (briefTimer){ clearInterval(briefTimer); briefTimer = null; }
  badge.style.display = '';
  let left = 300;
  const draw = () => {
    const m = Math.floor(left / 60), s = left % 60;
    badge.textContent = `${p2(m)}:${p2(s)}`;
    badge.style.background = left <= 60 ? '#C42B1C' : '';
  };
  draw();
  briefTimer = setInterval(() => {
    left--;
    if (left < 0){ clearInterval(briefTimer); briefTimer = null; badge.textContent = '00:00 · 시작!'; return; }
    draw();
  }, 1000);
}

/* --- 이벤트 --- */
document.addEventListener('click', (e) => {
  const roleBtn = e.target.closest('.role');
  if (roleBtn){ setView(roleBtn.dataset.view); return; }

  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.dataset.act;

  switch (act){
    case 'reset':
      if (confirm('데모 데이터를 처음 상태로 되돌릴까요?')){
        try { localStorage.removeItem(LS_KEY); } catch (err){}
        S = seedState(); save(); renderAll();
        toast('데모를 초기화했습니다', '처음 상태로 돌아갔습니다');
      }
      return;

    case 'toggleWeek': {
      const s = activeStudent(), n = Number(t.dataset.week);
      const cur = S.openWeek[s.id] || curWeek(s);
      S.openWeek[s.id] = cur === n ? -1 : n;
      save(); renderAll();
      return;
    }
    case 'jumpWeek': {
      const n = Number(t.dataset.week), s = activeStudent();
      S.openWeek[s.id] = n; save(); renderAll();
      const el = $$('.wk')[n-1];
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    case 'fileView':
      toast('강의 자료를 엽니다', `${t.dataset.file} · 데모에서는 파일 뷰어가 열리지 않아요`);
      return;

    case 'toggleChk': {
      const s = activeStudent(), n = Number(t.dataset.week), i = Number(t.dataset.idx);
      const w = s.weeks[n-1];
      w.chk[i] = !w.chk[i];
      save(); renderAll();
      return;
    }
    case 'aKind': {
      const form = t.closest('.af');
      $$('.af-k', form).forEach(b => b.classList.toggle('on', b === t));
      return;
    }
    case 'submitAssign': {
      const s = activeStudent(), n = Number(t.dataset.week);
      const form = t.closest('.af');
      const input = $('input.inp', form);
      const kind = ($('.af-k.on', form) || {}).dataset ? $('.af-k.on', form).dataset.kind : 'link';
      const val = (input.value || '').trim();
      if (!val){
        toast('제출 내용을 먼저 적어주세요', '링크·텍스트·파일명 중 하나는 있어야 합니다', 'acc');
        input.focus(); return;
      }
      s.weeks[n-1].assign = { kind, value: val, at: new Date().toISOString() };
      save(); renderAll();
      toast(`${n}주차 과제 제출 완료`, '컨설팅 첫 5분 브리핑에 자동 반영됩니다');
      return;
    }
    case 'unsubmit': {
      const s = activeStudent(), n = Number(t.dataset.week);
      s.weeks[n-1].assign = null; save(); renderAll();
      toast('다시 제출할 수 있게 열었습니다', `${n}주차 · 새 내용으로 제출해 주세요`);
      return;
    }

    /* ---- admin ---- */
    case 'briefFor': {
      S.admin.briefFor = t.dataset.sid;
      S.admin.upDraft = '';
      save(); render();
      const el = $('#uploadSec');
      if (el && t.dataset.jump) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    case 'goStudent': {
      S.studentId = t.dataset.sid;
      S.openWeek[t.dataset.sid] = curWeek(student(t.dataset.sid));
      setView('student');
      return;
    }
    case 'expandRow': {
      S.admin.expandId = S.admin.expandId === t.dataset.sid ? null : t.dataset.sid;
      save(); renderDB();
      return;
    }
    case 'filter': {
      S.admin.filter = t.dataset.f; save(); renderDB();
      return;
    }
    case 'toggleAdd': {
      S.admin.addOpen = !S.admin.addOpen; save(); renderDB();
      return;
    }
    case 'genSummary': {
      S.admin.upDraft = genSummary(student(S.admin.briefFor));
      save(); renderUploader();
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
      save(); render();
      toast(`${s.name} 님 ${cw}주차 페이지에 업로드 완료`, '수강생 뷰 주차 허브 → 컨설팅 요약본에 바로 반영됨');
      return;
    }
    case 'focusUpload': {
      const el = $('#uploadSec');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const ta = $('#upText'); if (ta) ta.focus();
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
      save(); render();
      toast(`${s.name} 님 ${cw}주차 출석 체크`, `출석률 ${attendance(s).pct}% (${s.attend.attended}/${s.attend.held}) · 수강생 화면에도 반영`);
      return;
    }

    case 'month': {
      S.admin.month = t.dataset.m; save(); render();
      return;
    }
    case 'printReport': {
      document.body.classList.add('print-report');
      window.print();
      setTimeout(() => document.body.classList.remove('print-report'), 800);
      return;
    }
    case 'printAll': {
      window.print(); return;
    }

    case 'remindOne': {
      const s = student(t.dataset.sid), nc = nextConsult(s);
      const key = `${s.id}:${ymd(nc.date)}`;
      S.admin.remind[key] = { sent: true, at: new Date().toISOString(), test: false };
      save(); render();
      toast(`${s.name} 님에게 D-1 과제 안내 발송`, `${mdwLabel(nc.date)} ${s.consult.time} 컨설팅 · 알림톡(데모)`);
      return;
    }
    case 'remindTest': {
      const s = student(t.dataset.sid), nc = nextConsult(s);
      const key = `${s.id}:${ymd(nc.date)}`;
      S.admin.remind[key] = { sent: true, at: new Date().toISOString(), test: true };
      save(); render();
      toast('테스트 발송 완료', '내 번호로 먼저 확인하는 단계 (데모)');
      return;
    }
    case 'remindAll': {
      const t0 = today0();
      let n = 0;
      S.students.forEach(s => {
        const nc = nextConsult(s);
        if (nc.dday === 1 && !s.weeks[curWeek(s)-1].assign){ n++; S.admin.remind[`${s.id}:${ymd(nc.date)}`] = { sent: true, at: new Date().toISOString(), test: false }; }
      });
      save(); render();
      toast(n ? `미제출자 ${n}명에게 발송했습니다` : '발송할 미제출자가 없습니다', 'D-1 오후 6시 자동 발송 큐에 기록');
      return;
    }
    case 'scheduleColumn': {
      S.admin.columnScheduled = true; save(); render();
      toast('다음 주 칼럼 예약 완료', '월요일 09:00 발송 큐에 등록 (데모)');
      return;
    }
  }
});

document.addEventListener('change', (e) => {
  const sel = e.target.closest('[data-sel]');
  if (sel && sel.dataset.sel === 'student'){
    S.studentId = sel.value;
    S.openWeek[sel.value] = curWeek(student(sel.value));
    save(); renderAll();
  }
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'dbSearch'){
    S.admin.q = e.target.value;
    save(); renderDB(true);
  }
  if (e.target.id === 'colText'){
    S.admin.nextColumn = e.target.value;
    save();
  }
  if (e.target.id === 'upText'){
    S.admin.upDraft = e.target.value;
    save();
    const box = $('.preview-box ul');
    if (box){
      const lines = e.target.value.split('\n').map(l => l.replace(/^[·\-\s]+/, '').trim()).filter(Boolean);
      box.innerHTML = lines.map(l => `<li style="color:#D6D6DE">${esc(l)}</li>`).join('') || '<li style="color:#8E8E99">아직 요약이 없습니다.</li>';
    }
  }
});

/* 키보드 접근: role=checkbox / 데이터 액션 요소 */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const el = e.target.closest('[role="checkbox"][data-act], [role="button"][data-act]');
  if (!el) return;
  e.preventDefault();
  el.click();
});

/* add form */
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
  S.admin.addOpen = false;
  save(); render();
  toast(`${name} 님을 추가했습니다`, `${fmtDate(start)} 시작 · ${WD_KO[stu.consult.dow]}요일 ${stu.consult.time}`);
});

/* reset button in header */
document.addEventListener('click', (e) => {
  if (e.target.id === 'resetBtn'){
    if (confirm('데모 데이터를 처음 상태로 되돌릴까요?')){
      try { localStorage.removeItem(LS_KEY); } catch (err){}
      S = seedState(); save(); renderAll();
      toast('데모 초기화 완료', '처음 상태로 돌아갔습니다');
    }
  }
});

/* 부분 렌더 */
function renderDB(keepSearch){
  const y = window.scrollY;
  const q = S.admin.q;
  const focusId = document.activeElement && document.activeElement.id;
  $('#main').innerHTML = adminHTML();
  if (focusId === 'dbSearch'){
    const inp = $('#dbSearch');
    if (inp){ inp.value = q; inp.focus(); inp.setSelectionRange(q.length, q.length); }
  }
  window.scrollTo(0, y);
  startCountdown();
}
function renderUploader(){
  const y = window.scrollY;
  $('#main').innerHTML = adminHTML();
  window.scrollTo(0, y);
  startCountdown();
}

/* 요약 자동 생성 */
function genSummary(s){
  const cw = curWeek(s), cur = CURRICULUM[cw-1], w = s.weeks[cw-1];
  const f = s.followers[cw-1] || 0;
  const miss = [];
  cur.chk.forEach((label, i) => { if (!w.chk[i]) miss.push(label); });
  const lines = [
    `${cw}주차 「${cur.title}」 — ${s.name} 님(${s.handle}) 팔로워 ${fmtNum(f)}명 기준으로 점검.`,
    cur.cs[0],
    cur.cs[1],
    miss.length ? `미이행: ${miss.join(', ')} — ${w.reason || '사유는 다음 컨설팅에서 확인'}` : `이번 주 실행 포인트 ${cur.chk.length}개 전부 완료.`,
    `다음 컨설팅 전 확인: ${cur.cs[2]}`
  ];
  return lines.join('\n');
}

/* 뷰 전환 */
function setView(v){
  S.view = v;
  save();
  if (typeof location.hash !== 'undefined') history.replaceState(null, '', '#' + v);
  renderAll();
  window.scrollTo(0, 0);
}

/* 시작 */
(function init(){
  const h = (location.hash || '').replace('#', '');
  if (h === 'admin' || h === 'student') S.view = h;
  if (h === 'admin') S.admin.briefFor = S.admin.briefFor || 's1';
  renderAll();
})();
