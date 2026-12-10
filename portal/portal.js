/* ============================================================
   S-FLIP 인하우스 내재화 운영 포털
   대시보드 · 주간 루틴 · 강의실(퀴즈 게이트) · 성과/매출 · 멤버/초대
   데모 데이터는 localStorage 에 저장됩니다.
   ============================================================ */
(function () {
  'use strict';

  var LS_KEY = 'sflip.portal.v1';
  var NOW = new Date();
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------------- utils ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nf(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function won(n) { return '₩' + nf(n); }
  function sum(arr, k) { return arr.reduce(function (s, x) { return s + (Number(x[k]) || 0); }, 0); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function uid(p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoAt(daysAgo, h, m) {
    var d = new Date(NOW);
    d.setDate(d.getDate() - (daysAgo || 0));
    d.setHours(h || 10, m || 0, 0, 0);
    return d.toISOString();
  }
  function ymd(iso) {
    var d = new Date(iso);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function fmtDay(iso) {
    var d = new Date(iso);
    return fmtDate(iso) + ' (' + DAYS[d.getDay()] + ')';
  }
  function fmtDT(iso) {
    var d = new Date(iso);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function relTime(iso) {
    var diff = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    if (diff < 1) return '방금 전';
    if (diff < 60) return diff + '분 전';
    if (diff < 1440) return Math.floor(diff / 60) + '시간 전';
    return Math.floor(diff / 1440) + '일 전';
  }
  function todayYmd() { return ymd(new Date().toISOString()); }

  /* ---------------- companies / roles ---------------- */
  var COMPANIES = [
    { id: 'mare', name: '마레씨푸드', code: 'MARE-7F3K', sector: '수산 식자재 · 급식 납품', emoji: '🐟',
      owner: '홍윤태', since: '2026-11-23', plan: 'SNS 팀장 구독 · Plan B', week: 3, fee: 1800000, tone: '#0E5A4E' },
    { id: 'building', name: '33부동산', code: '33RE-9Q2M', sector: '강남 3구 빌딩·상가·사무실', emoji: '🏢',
      owner: '정재훈', since: '2026-11-30', plan: 'SNS 팀장 구독 · Plan B', week: 2, fee: 1800000, tone: '#1F3557' },
    { id: 'aimee', name: '아이미뷰티', code: 'AIMB-4T8N', sector: '속눈썹·피부관리 3개 지점', emoji: '💄',
      owner: '서지안', since: '2026-12-07', plan: '1:1 실무자 집중 교육 · Plan A', week: 1, fee: 800000, tone: '#6E3358' }
  ];
  var ROLES = [
    { id: 'owner', emoji: '🏢', label: '대표', name: '홍윤태', sub: '마레씨푸드 · 대표', avatar: '홍' },
    { id: 'staff', emoji: '👩‍💻', label: '직원', name: '김민지', sub: '마레씨푸드 · 마케팅팀', avatar: '민' },
    { id: 'creator', emoji: '🎬', label: '전속 크리에이터', name: '사은 스텝', sub: '에스플립 · 담당 3개사', avatar: '사' },
    { id: 'admin', emoji: '👑', label: '총괄 어드민', name: '김사은', sub: '에스플립 · 대표', avatar: '은' }
  ];
  var NAV = [
    { id: 'dashboard', t: '대시보드', ico: '◧' },
    { id: 'routine', t: '주간 루틴', ico: '⟳' },
    { id: 'class', t: '강의실', ico: '▤' },
    { id: 'performance', t: '성과·매출', ico: '↗' },
    { id: 'members', t: '멤버·초대', ico: '◎', roles: ['owner', 'admin', 'creator'] },
    { id: 'notices', t: '대표 알림 로그', ico: '🚨', roles: ['owner', 'admin', 'creator'] }
  ];
  var STAGES = [
    { k: 'plan', t: '기획' },
    { k: 'ai', t: 'AI 피드백' },
    { k: 'shoot', t: '촬영' },
    { k: 'uploaded', t: '업로드 완료' }
  ];
  var NOTICE_META = {
    quiz_fail: { ico: '🚨', t: '퀴즈 실패', cls: '' },
    quiz_skip: { ico: '🚨', t: '퀴즈 미응시', cls: '' },
    late: { ico: '⏰', t: '기획본 미제출', cls: 'late' },
    join: { ico: '✓', t: '초대 링크 가입', cls: 'join' }
  };

  function companyById(id) {
    for (var i = 0; i < COMPANIES.length; i++) if (COMPANIES[i].id === id) return COMPANIES[i];
    return COMPANIES[0];
  }
  function roleDef(id) {
    for (var i = 0; i < ROLES.length; i++) if (ROLES[i].id === id) return ROLES[i];
    return ROLES[0];
  }

  /* ---------------- lectures ---------------- */
  var LECTURES = [
    {
      week: 1, title: '후킹 설계 — 3초 안에 손가락을 멈추게 하는 법', dur: '18:40', tone: '#0E5A4E',
      desc: '첫 1.5초 자막 · 첫 컷 · 소리 없이 보는 시청자까지 계산하는 도입 설계',
      points: ['첫 1.5초에 시청자 이익이 보이는 카피를 자막으로 고정한다', '첫 컷은 사람 · 움직임 · 현장 중 하나로 시작한다', '소리 없이 봐도 이해되는 자막 1줄을 넣는다'],
      task: '우리 회사 제품·서비스로 3초 후킹 카피 3개와, 각 카피에 쓸 첫 컷을 한 줄씩 적어 주세요.',
      quiz: [
        { q: '첫 3초 안에 반드시 들어가야 하는 것은?', a: 1, opts: ['회사 연혁과 인사말', '시청자 이익이 한 문장으로 보이는 카피', '배경음악 인트로', '로고 애니메이션'], why: '첫 3초는 정보가 아니라 "나에게 이득이 있다"는 신호입니다.' },
        { q: '조회수는 높은데 문의가 없다면 가장 먼저 점검할 곳은?', a: 2, opts: ['해시태그 개수', '팔로워 수', '영상 안의 증거(전후 · 수치 · 후기)', '업로드 시간'], why: '조회는 관심, 문의는 신뢰에서 나옵니다. 신뢰 구간의 증거를 먼저 봅니다.' },
        { q: '떡상 분석본에 반드시 남겨야 하는 한 줄은?', a: 1, opts: ['조회수 자랑', '"왜 떴는지" 구조 한 줄', '다음 영상 아이디어 10개', '경쟁사 비판'], why: '숫자가 아니라 구조를 남겨야 우리 콘텐츠에 다시 쓸 수 있습니다.' }
      ]
    },
    {
      week: 2, title: '신뢰 설계 — 조회수를 문의로 바꾸는 증거 배치', dur: '21:15', tone: '#1F3557',
      desc: '전후 컷 · 수치 · 제3자 후기를 40초 안에 배치하는 순서',
      points: ['주장보다 증거를 먼저 보여준다 (전후 · 수치 · 현장)', '전문성은 과정을 날것으로 노출할수록 빨리 전달된다', '신뢰 구간 끝에 "그래서 우리 기준은 이렇습니다"로 기준을 남긴다'],
      task: '우리 콘텐츠에 넣을 수 있는 증거 3종(수치·전후·후기)을 찾아 각각 어느 컷에 넣을지 적어 주세요.',
      quiz: [
        { q: '신뢰 구간에서 가장 강한 증거는?', a: 1, opts: ['회사 연혁', '실사용 전후 컷과 수치', '회사 로고', '대표 인터뷰'], why: '비포·애프터와 숫자는 시청자가 직접 검증할 수 있는 증거입니다.' },
        { q: 'B2B(급식·부동산) 콘텐츠에서 전문성을 가장 빨리 보여주는 방법은?', a: 1, opts: ['말로 설명하기', '작업 현장·공정 과정을 날것으로 노출', '전문 용어 나열', '임직원 수 자랑'], why: '현장 컷은 "이 사람은 진짜 한다"를 3초에 만듭니다.' },
        { q: '신뢰 구간이 끝난 뒤 자연스러운 연결은?', a: 0, opts: ['"그래서 우리 기준은 이 2가지입니다"로 기준 제시', '바로 가격 공개', '구독 요청', '회사 주소 안내'], why: '기준을 남기면 시청자가 다음 영상을 볼 이유가 생깁니다.' }
      ]
    },
    {
      week: 3, title: '전환 설계 — 댓글·DM·톡방으로 이어지는 CTA', dur: '19:50', tone: '#6E3358',
      desc: '한 문장 CTA · 고정 댓글 · 톡방 첫 메시지까지 설계',
      points: ['CTA는 영상 마지막 3초 + 고정 댓글 두 곳에 같은 문장으로', '받는 것과 방법을 한 문장에 붙인다 ("댓글에 OO 남기면 OO 보내드립니다")', 'CTA를 두 개 이상 넣으면 선택이 늘어 전환이 떨어진다'],
      task: '우리 계정의 CTA 문장 1개를 만들고, 고정 댓글에 넣을 문구까지 같이 적어 주세요.',
      quiz: [
        { q: 'CTA를 넣기에 가장 좋은 위치는?', a: 2, opts: ['영상 첫 3초', '영상 중간', '영상 마지막 3초 + 고정 댓글', '프로필에만'], why: '마지막 3초와 고정 댓글 두 곳이 행동 전환의 기본값입니다.' },
        { q: '톡방·DM 전환의 첫 메시지에서 가장 중요한 것은?', a: 0, opts: ['무엇을 받게 되는지 즉시 안내', '긴 회사 소개', '할인율 강조', '팔로우 요청'], why: '첫 메시지는 "지금 무엇을 받는지"가 보여야 이탈하지 않습니다.' },
        { q: 'CTA를 여러 개 넣으면?', a: 1, opts: ['전환이 오른다', '선택이 늘어 전환이 떨어진다', '조회수가 오른다', '차이가 없다'], why: '한 영상에는 한 가지 행동만 남깁니다.' }
      ]
    },
    {
      week: 4, title: '내재화 — 직원이 혼자 돌리는 주간 운영 리듬', dur: '23:05', tone: '#0A0A0C',
      desc: '월·목 기획 → 익일 피드백 → 주 1회 촬영·업로드 → 지표 점검',
      points: ['주간 리듬을 요일이 아니라 산출물로 고정한다', '템플릿·체크리스트로 사람이 바뀌어도 같은 결과가 나오게 한다', '조회수 · 문의 · 매출 3개 지표만 본다'],
      task: '우리 회사의 주간 운영 리듬(요일별 산출물)을 표로 만들고, 담당자와 검토자를 적어 주세요.',
      quiz: [
        { q: '주간 운영 리듬의 핵심 순서는?', a: 0, opts: ['월·목 기획 → 익일 피드백 → 주 1회 촬영·업로드', '매일 업로드 → 주 1회 회의', '아이디어 회의 → 분기 업로드', '촬영 → 기획 → 피드백'], why: '기획이 먼저 고정되어야 피드백과 촬영이 밀리지 않습니다.' },
        { q: '직원이 혼자 돌게 만드는 핵심은?', a: 1, opts: ['대표가 매번 검토', '템플릿·체크리스트·주간 보드', '외주 재계약', '업로드 횟수 늘리기'], why: '사람이 아니라 구조가 돌아가게 만듭니다.' },
        { q: '성과를 볼 때 남겨야 하는 지표 3종은?', a: 2, opts: ['팔로워·좋아요·댓글', '노출·도달·저장', '조회수·문의·매출', '업로드 수·해시태그·시간'], why: '조회(관심) → 문의(신뢰) → 매출(전환) 세 축이면 충분합니다.' }
      ]
    }
  ];
  function lectureOf(w) {
    for (var i = 0; i < LECTURES.length; i++) if (LECTURES[i].week === w) return LECTURES[i];
    return LECTURES[0];
  }

  /* ---------------- AI review engines ---------------- */
  function reviewPlan(p) {
    var hook = p.hook || '', body = p.body || '', cta = p.cta || '';
    var all = hook + ' ' + body + ' ' + cta;
    var hs = 58, ts = 56, cs = 52;
    if (hook.length >= 14) hs += 6;
    if (hook.length > 34) hs -= 5;
    if (/[?？]|까|나요|이유|왜|안 |못 |없/.test(hook)) hs += 12;
    if (/\d/.test(hook)) hs += 8;
    if (hook.split(' ').length <= 14) hs += 3;
    if (/\d+(만|억|원|개|컷|초|년|배|%|시)/.test(all)) { ts += 12; }
    if (/전후|비포|후기|실제|현장|공정|인증|납품|견적|사례|데이터|후기/.test(body)) ts += 10;
    if ((body.match(/→|->|>|·/g) || []).length >= 2) ts += 8;
    if (body.length >= 25) ts += 4;
    if (/댓글|디엠|DM|톡|문의|견적|신청|프로필|링크/.test(cta)) cs += 24;
    else cs -= 12;
    if (cta.length > 46) cs -= 8;
    if (cta.replace(/\s/g, '').length >= 10) cs += 4;
    hs = clamp(hs, 40, 98); ts = clamp(ts, 40, 98); cs = clamp(cs, 35, 98);
    var score = Math.round(hs * 0.34 + ts * 0.36 + cs * 0.30);
    score = clamp(score, 54, 97);
    var dayName = p.day === 'mon' ? '월요일' : '목요일';
    var points = [
      '첫 1.5초 · <b>"' + esc(hook.slice(0, 40)) + (hook.length > 40 ? '…' : '') + '"</b> — ' +
        (hs >= 80
          ? '시청자 이익이 바로 보입니다. 첫 자막은 1.2초 안에 끝내고, 첫 컷은 움직임(손·상자 개방)으로 시작하세요.'
          : '문장은 맞지만 대상이 넓습니다. "급식 사장님"처럼 <b>누구의 문제인지</b>를 첫 단어에 박아 주세요.'),
      '신뢰 구간 · ' +
        (ts >= 78
          ? '수치와 현장 컷이 들어가 좋습니다. 여기에 <b>"왜 우리가 거르는지" 기준 2가지</b>를 3초로 압축하면 저장률이 올라갑니다.'
          : '지금 구성은 주장이 먼저입니다. <b>전후 컷 1개 + 숫자 1개</b>(예: 폐기율 8%→2%)를 2번째 컷에 고정하세요.'),
      'CTA · ' +
        (cs >= 78
          ? '행동이 한 문장으로 명확합니다. 같은 문장을 <b>고정 댓글</b>에 복사해 두고, 첫 댓글에는 답장 예시를 남기세요.'
          : '행동이 흐립니다. "댓글에 <b>새벽</b> 남기면 견적 양식 보내드립니다"처럼 <b>받는 것 + 방법</b>을 한 문장에 붙이세요.'),
      '구성 · 본문 ' + body.length + '자 / 컷 흐름 ' + ((body.match(/→|->/g) || []).length + 1) + '단. 40초 기준 <b>컷 6~8개</b>가 적정하며, 마지막 컷에 결과 화면을 한 번 더 보여 주세요.'
    ];
    return {
      score: score,
      dims: { hook: hs, trust: ts, cta: cs },
      points: points,
      next: '다음 액션 · ' + dayName + ' 촬영 전, ' + (cs < 78 ? 'CTA 문장' : (hs < 78 ? '첫 3초 자막' : '마지막 결과 컷')) + ' 1개만 수정해 다시 올려 주세요.',
      at: new Date().toISOString(),
      source: '에스플립 AI 1차 피드백'
    };
  }

  function reviewAssignment(week, text, link) {
    var len = (text || '').trim().length;
    var score = 60;
    if (len > 80) score += 8;
    if (len > 200) score += 6;
    if (len > 400) score += 3;
    if (/\d/.test(text)) score += 5;
    if (/댓글|디엠|톡|문의|링크|프로필|견적/.test(text)) score += 6;
    if (link) score += 9;
    if (len < 40) score -= 10;
    score = clamp(score, 55, 96);
    var theme = {
      1: ['첫 1.5초 카피가 <b>시청자 이익</b>으로 시작하는가', '첫 컷이 사람·움직임·현장 중 하나인가'],
      2: ['증거(수치·전후·후기)가 <b>2번째 컷 안에</b> 나오는가', '기준 2가지로 마무리되는가'],
      3: ['CTA가 <b>한 문장</b>이고 받는 것이 명확한가', '고정 댓글 문구까지 준비했는가'],
      4: ['요일별 <b>산출물</b>이 사람이 아니라 표로 고정됐는가', '담당자·검토자가 이름으로 지정됐는가']
    }[week] || ['핵심이 한 문장으로 정리됐는가', '실행할 사람과 날짜가 있는가'];
    var first = (text || '').trim().slice(0, 34);
    return {
      score: score,
      dims: { hook: clamp(score + (len > 120 ? 4 : -6), 45, 97), trust: clamp(score + (link ? 6 : -3), 45, 97), cta: clamp(score + (/(댓글|디엠|톡|문의|링크|프로필|견적)/.test(text) ? 5 : -8), 40, 97) },
      points: [
        '제출물 · <b>"' + esc(first) + (len > 34 ? '…' : '') + '"</b> (' + len + '자' + (link ? ' + 링크' : '') + '). ' +
          (len >= 120 ? '분량은 충분합니다. 이제 실행 문장만 남기면 됩니다.' : '좋습니다. 다만 실행 단위로 한 번 더 쪼개 주세요(누가·언제·무엇을).'),
        theme[0] + ' — ' + (/\d/.test(text) ? '숫자가 들어가 판단 기준이 생겼습니다. 그 숫자를 <b>첫 컷 자막</b>으로 올려 보세요.' : '아직 주장입니다. <b>숫자 1개</b>를 넣으면 설득력이 두 배가 됩니다.'),
        theme[1] + ' — ' + (link ? '레퍼런스 링크까지 첨부해 비교가 가능합니다. 다음 과제에서는 <b>내 콘텐츠</b> 링크도 함께 주세요.' : '레퍼런스 링크를 1개 첨부하면 피드백 정확도가 올라갑니다.')
      ],
      next: '다음 액션 · ' + week + '주차 과제는 이번 주 금요일 점검에서 5분만 다시 확인합니다. 수정본은 강의실에서 바로 다시 제출할 수 있습니다.',
      at: new Date().toISOString()
    };
  }

  /* ---------------- seed ---------------- */
  function seed() {
    var s = {
      v: 1,
      session: { role: 'owner', scope: 'mare', view: 'dashboard' },
      unlocks: { mare: 1, building: 2, aimee: 1 },
      members: [
        { id: 'm1', name: '홍윤태', role: 'owner', companyId: 'mare', team: '대표', email: 'yt.hong@marefoods.kr', joinedAt: '2026-11-23' },
        { id: 'm2', name: '김민지', role: 'staff', companyId: 'mare', team: '마케팅팀', email: 'mj.kim@marefoods.kr', joinedAt: '2026-11-23' },
        { id: 'm3', name: '이도현', role: 'staff', companyId: 'mare', team: '영업팀', email: 'dh.lee@marefoods.kr', joinedAt: '2026-11-23' },
        { id: 'm4', name: '최유진', role: 'staff', companyId: 'mare', team: '디자인', email: 'yj.choi@marefoods.kr', joinedAt: '2026-11-28' },
        { id: 'm5', name: '정재훈', role: 'owner', companyId: 'building', team: '대표', email: 'jh.jung@33realty.kr', joinedAt: '2026-11-30' },
        { id: 'm6', name: '한지원', role: 'staff', companyId: 'building', team: '콘텐츠팀', email: 'jw.han@33realty.kr', joinedAt: '2026-11-30' },
        { id: 'm7', name: '배성훈', role: 'staff', companyId: 'building', team: '영업팀', email: 'sh.bae@33realty.kr', joinedAt: '2026-12-01' },
        { id: 'm8', name: '서지안', role: 'owner', companyId: 'aimee', team: '대표', email: 'ja.seo@aimee.kr', joinedAt: '2026-12-07' },
        { id: 'm9', name: '오하늘', role: 'staff', companyId: 'aimee', team: '마케팅', email: 'hn.oh@aimee.kr', joinedAt: '2026-12-07' },
        { id: 'c1', name: '사은 스텝', role: 'creator', companyId: 'mare', team: '에스플립 전속 크리에이터', email: 'step@sflip.kr', joinedAt: '2026-11-02' }
      ],
      contents: [
        { id: 'c_m1', companyId: 'mare', emoji: '🦐', topic: '수산 · 새벽 경매', grad: ['#0E5A4E', '#06231F'], title: '새벽 4시 경매, 급식 식자재는 여기서 갈립니다', uploadedAt: isoAt(2, 7), views: 128400, growth: 312, inquiries: 14, revenue: 3200000 },
        { id: 'c_m2', companyId: 'mare', emoji: '🍤', topic: '급식 · 원가', grad: ['#134E5E', '#071B23'], title: '급식업체가 절대 안 쓰는 냉동 새우, 이유 3가지', uploadedAt: isoAt(6, 7), views: 84200, growth: 168, inquiries: 9, revenue: 1850000 },
        { id: 'c_m3', companyId: 'mare', emoji: '🐟', topic: '식자재 · 견적', grad: ['#14524A', '#08201D'], title: '월 300만 원 식자재, 30초에 짜는 법', uploadedAt: isoAt(9, 8), views: 51900, growth: 96, inquiries: 6, revenue: 980000 },
        { id: 'c_m4', companyId: 'mare', emoji: '🦑', topic: '현장 · 신뢰', grad: ['#0F4A57', '#061A1F'], title: '횟집 사장님이 새벽에 전화하는 이유', uploadedAt: isoAt(16, 7), views: 33100, growth: 41, inquiries: 4, revenue: 620000 },
        { id: 'c_m5', companyId: 'mare', emoji: '📋', topic: '견적 · 실무', grad: ['#1A4F42', '#08201A'], title: '급식 납품 견적서, 이 3줄이 전부입니다', uploadedAt: isoAt(23, 9), views: 22700, growth: 18, inquiries: 3, revenue: 410000 },
        { id: 'c_m6', companyId: 'mare', emoji: '📦', topic: '포장 · 재구매', grad: ['#0D4B4B', '#051C1C'], title: '10년 단골이 끊기지 않는 포장법', uploadedAt: isoAt(31, 8), views: 15300, growth: 7, inquiries: 1, revenue: 150000 },

        { id: 'c_b1', companyId: 'building', emoji: '🏙', topic: '빌딩 · 매각', grad: ['#1F3557', '#0A1320'], title: '강남 빌딩, 3개월 안에 파는 방법', uploadedAt: isoAt(3, 9), views: 212000, growth: 540, inquiries: 22, revenue: 12000000 },
        { id: 'c_b2', companyId: 'building', emoji: '🏬', topic: '상가 · 임대', grad: ['#243A5E', '#0B1422'], title: '상가 임대료, 이 숫자 하나로 결정됩니다', uploadedAt: isoAt(7, 9), views: 96400, growth: 222, inquiries: 11, revenue: 4500000 },
        { id: 'c_b3', companyId: 'building', emoji: '🏢', topic: '사무실 · 이전', grad: ['#1B2F4D', '#080F19'], title: '사무실 이전, 이 조건 놓치면 2년을 잃습니다', uploadedAt: isoAt(12, 9), views: 61200, growth: 88, inquiries: 7, revenue: 2800000 },
        { id: 'c_b4', companyId: 'building', emoji: '🪟', topic: '상가 · 공실', grad: ['#26374F', '#0C1219'], title: '1층 상가가 안 팔리는 진짜 이유', uploadedAt: isoAt(19, 10), views: 44500, growth: 64, inquiries: 5, revenue: 1600000 },
        { id: 'c_b5', companyId: 'building', emoji: '📊', topic: '건물주 · 지표', grad: ['#1D3050', '#0A1018'], title: '건물주가 절대 말 안 하는 공실률', uploadedAt: isoAt(26, 9), views: 28900, growth: 31, inquiries: 3, revenue: 900000 },

        { id: 'c_a1', companyId: 'aimee', emoji: '👁', topic: '속눈썹 · 유지', grad: ['#6E3358', '#24101D'], title: '속눈썹 4주 유지, 손님이 모르는 3가지', uploadedAt: isoAt(4, 11), views: 74300, growth: 184, inquiries: 18, revenue: 1440000 },
        { id: 'c_a2', companyId: 'aimee', emoji: '💬', topic: '재방문 · 카톡', grad: ['#7A3E62', '#2A1222'], title: '피부관리실 재방문율 2배 만든 카톡 한 통', uploadedAt: isoAt(8, 11), views: 42800, growth: 121, inquiries: 12, revenue: 960000 },
        { id: 'c_a3', companyId: 'aimee', emoji: '🎥', topic: '시술 · 촬영', grad: ['#63304F', '#1F0D19'], title: '원장님이 직접 찍는 시술 영상 각도', uploadedAt: isoAt(14, 11), views: 31600, growth: 72, inquiries: 6, revenue: 480000 },
        { id: 'c_a4', companyId: 'aimee', emoji: '📵', topic: '예약 · 노쇼', grad: ['#713B5C', '#26101E'], title: '예약 노쇼, 이 문자로 끝냈습니다', uploadedAt: isoAt(21, 11), views: 24100, growth: 45, inquiries: 4, revenue: 320000 }
      ],
      plans: [
        { id: 'p_m1', companyId: 'mare', week: 3, day: 'mon', title: '새벽 경매 3부작 ① — "새벽 4시, 이 상자는 안 삽니다"',
          hook: '새벽 4시 노량진 경매장. 이 상자는 우리가 아예 안 삽니다.', body: '경매장 입구 2초 → 상자 개방 손 3초 → 등급 판별 3컷 → 우리가 거르는 기준 2가지 자막',
          cta: '급식 식자재 견적이 궁금하면 댓글에 "새벽" 남겨 주세요.', author: '김민지', createdAt: isoAt(3, 9, 12), pipeline: 'ai', status: 'feedback', feedback: null },
        { id: 'p_m2', companyId: 'mare', week: 3, day: 'thu', title: '급식 견적서 30초에 짜는 법 — 원가 공개',
          hook: '급식 견적서, 30초면 끝납니다. 단 이 3줄이 없으면 다시 씁니다.', body: '견적서 클로즈업 → 원가 3항목 자막 → 실수 2가지 → 30초 완성 화면',
          cta: '견적 양식 필요하시면 댓글에 "견적" 남겨 주세요.', author: '이도현', createdAt: isoAt(1, 9, 40), pipeline: 'shoot', status: 'submitted', feedback: null },
        { id: 'p_m3', companyId: 'mare', week: 2, day: 'mon', title: '냉동 새우 vs 생새우, 급식은 왜 냉동을 쓸까',
          hook: '급식에서 생새우를 쓰면 안 되는 이유가 있습니다.', body: '해동 컷 → 수율 비교 수치 → 위생 기준 자막',
          cta: '새우 규격표 필요하시면 댓글에 "규격" 남겨 주세요.', author: '김민지', createdAt: isoAt(10, 9, 5), pipeline: 'uploaded', status: 'uploaded', feedback: null },
        { id: 'p_m4', companyId: 'mare', week: 2, day: 'thu', title: '월 300만 원 식자재 구성 공개',
          hook: '월 300만 원으로 4주 식단을 돌리는 구성입니다.', body: '장부 화면 → 품목 5개 → 원가율 자막',
          cta: '식단표 필요하시면 댓글에 "식단" 남겨 주세요.', author: '이도현', createdAt: isoAt(8, 9, 20), pipeline: 'uploaded', status: 'uploaded', feedback: null },
        { id: 'p_b1', companyId: 'building', week: 2, day: 'mon', title: '강남 빌딩 3개월 매각, 첫 3초에 숫자를 박는 법',
          hook: '강남 빌딩, 3개월 만에 팔린 이유는 딱 하나였습니다.', body: '빌딩 외관 → 임대 수익률 숫자 → 매수자 3명 반응 → 계약 컷',
          cta: '매각 검토 중이면 댓글에 "빌딩" 남겨 주세요.', author: '한지원', createdAt: isoAt(4, 10, 10), pipeline: 'ai', status: 'feedback', feedback: null },
        { id: 'p_a1', companyId: 'aimee', week: 1, day: 'thu', title: '속눈썹 4주 유지 — 손님이 모르는 3가지',
          hook: '속눈썹이 2주 만에 빠지는 이유, 시술이 아닙니다.', body: '시술 전후 컷 → 세안 방법 3컷 → 유지 기간 수치',
          cta: '유지 관리 체크리스트 필요하면 댓글에 "유지" 남겨 주세요.', author: '오하늘', createdAt: isoAt(2, 11, 20), pipeline: 'plan', status: 'submitted', feedback: null }
      ],
      analyses: [
        { id: 'a_m1', companyId: 'mare', url: 'https://www.instagram.com/reel/DNx8k2pSq/', views: 412000, point: '첫 컷이 손 클로즈업 + "이 상자는 안 삽니다" 자막 → 3초 이탈률 9%', author: '김민지', date: ymd(isoAt(1, 8)) },
        { id: 'a_m2', companyId: 'mare', url: 'https://www.instagram.com/reel/DNv2mQ1Tf/', views: 288000, point: '냉동고 문 여는 소리(ASMR)만으로 시선 고정, 자막은 2줄', author: '김민지', date: ymd(isoAt(2, 8)) },
        { id: 'a_m3', companyId: 'mare', url: 'https://www.instagram.com/reel/DNt9sL4Uc/', views: 190400, point: '견적서 화면을 3초에 먼저 보여주고 설명은 뒤로 뺀 구조', author: '이도현', date: ymd(isoAt(3, 9)) },
        { id: 'a_b1', companyId: 'building', url: 'https://www.instagram.com/reel/DOa1k9Rtq/', views: 512000, point: '"3개월" 숫자를 첫 자막에 넣고 계약서 사인 컷으로 끝냄', author: '한지원', date: ymd(isoAt(1, 9)) },
        { id: 'a_a1', companyId: 'aimee', url: 'https://www.instagram.com/reel/DNr4pT2Wm/', views: 96000, point: '시술 전 눈 클로즈업 → 후 컷 사이 0.8초 컷 전환', author: '오하늘', date: ymd(isoAt(7, 11)) },
        { id: 'a_a2', companyId: 'aimee', url: 'https://www.instagram.com/reel/DNo8rK3Vb/', views: 64000, point: '카톡 캡처를 그대로 노출, 개인정보만 모자이크', author: '오하늘', date: ymd(isoAt(8, 11)) }
      ],
      assignments: [
        { id: 'as_m1', companyId: 'mare', week: 1, author: '김민지', text: '1) 새벽 4시, 이 상자는 안 삽니다 / 첫 컷: 경매장 손이 상자를 여는 장면\n2) 급식 사장님이 새우를 바꾸는 순간 / 첫 컷: 냉동고 문 열리는 클로즈업\n3) 견적서 3줄이면 충분합니다 / 첫 컷: 견적서 위에 펜이 내려오는 장면', link: 'https://www.instagram.com/reel/DNx8k2pSq/', at: isoAt(9, 21), feedback: null },
        { id: 'as_b1', companyId: 'building', week: 1, author: '한지원', text: '1) 강남 빌딩 3개월 매각, 첫 3초에 숫자를 박아라\n2) 상가 임대료는 이 숫자 하나로 결정된다\n3) 사무실 이전, 이 조건 놓치면 2년을 잃는다', link: '', at: isoAt(3, 20), feedback: null }
      ],
      onetoone: [
        { id: 'o_m1', companyId: 'mare', week: 2, date: '2026-12-09 (수) 19:00', memo: '첫 1.5초 자막 없음 → 3편 촬영을 2편으로 줄이고 컷 길이 1.2초 유지', done: true },
        { id: 'o_m2', companyId: 'mare', week: 3, date: '2026-12-16 (수) 19:00', memo: '', done: false },
        { id: 'o_b1', companyId: 'building', week: 2, date: '2026-12-12 (금) 14:00', memo: '', done: false },
        { id: 'o_a1', companyId: 'aimee', week: 1, date: '2026-12-15 (화) 11:00', memo: '', done: false }
      ],
      notices: [
        { id: 'n_seed_join', companyId: 'mare', type: 'join', text: '최유진 님이 초대 링크로 가입했습니다 · 디자인', member: '최유진', at: isoAt(13, 15), read: true }
      ]
    };
    s.plans.forEach(function (p) { if (p.status === 'feedback' && !p.feedback) p.feedback = reviewPlan(p); });
    s.assignments.forEach(function (a) { if (!a.feedback) a.feedback = reviewAssignment(a.week, a.text, a.link); });
    return s;
  }

  /* ---------------- state ---------------- */
  var state = load();
  var ui = { quiz: null, invite: null, classCompany: null, openWeek: {}, drawerOpen: false, sort: 'recent', noticeFilter: 'all', reviewing: null, noticeLoaded: false };

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var s = JSON.parse(raw);
        if (s && s.v === 1 && s.plans && s.contents) return s;
      }
    } catch (e) { /* ignore */ }
    return seed();
  }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  /* ---------------- scope helpers ---------------- */
  function scopeIds() {
    var r = state.session.role, sc = state.session.scope;
    if (r === 'admin') return sc === 'all' ? COMPANIES.map(function (c) { return c.id; }) : [sc];
    if (r === 'creator') return [sc && companyById(sc) ? sc : 'mare'];
    return ['mare'];
  }
  function primaryCompany() { return companyById(scopeIds()[0]); }
  function noticesIn(ids) {
    return state.notices.filter(function (n) { return ids.indexOf(n.companyId) >= 0; });
  }
  function unreadCount() {
    return noticesIn(scopeIds()).filter(function (n) { return !n.read; }).length;
  }
  function addNotice(o) {
    state.notices.unshift({
      id: uid('n'), companyId: o.companyId, type: o.type, text: o.text,
      member: o.member || '', at: new Date().toISOString(), read: false
    });
  }
  function missingDays(cid) {
    var c = companyById(cid);
    var wd = new Date().getDay();
    var out = [];
    ['mon', 'thu'].forEach(function (day) {
      var due = day === 'mon' ? (wd >= 2 || wd === 0) : (wd >= 5 || wd === 0);
      if (!due) return;
      var has = state.plans.some(function (p) { return p.companyId === cid && p.week === c.week && p.day === day; });
      if (!has) out.push(day);
    });
    return out;
  }
  function syncLateNotices() {
    if (ui.noticeLoaded) return;
    ui.noticeLoaded = true;
    COMPANIES.forEach(function (c) {
      missingDays(c.id).forEach(function (day) {
        var nid = 'late-' + c.id + '-' + c.week + '-' + day;
        if (state.notices.some(function (n) { return n.id === nid; })) return;
        state.notices.push({
          id: nid, companyId: c.id, type: 'late',
          text: c.name + ' · ' + c.week + '주차 ' + (day === 'mon' ? '월요일' : '목요일') + ' 기획본 미제출',
          member: '', at: isoAt(0, 9, 0), read: false
        });
      });
    });
  }

  /* ---------------- AI feedback helpers ---------------- */
  function fbCard(fb) {
    if (!fb) return '';
    if (!fb.dims) fb.dims = { hook: fb.score, trust: fb.score, cta: fb.score };
    return '<div class="fb">' +
      '<div class="fb-top"><span class="fb-tag">에스플립 AI 1차 피드백</span><b class="fb-score">' + fb.score + '<small>/100</small></b></div>' +
      '<div class="fbb"><span class="fbb-l">후킹 3초</span><span class="fbb-track"><i class="fbb-fill" style="width:' + fb.dims.hook + '%"></i></span><span class="fbb-v">' + fb.dims.hook + '</span></div>' +
      '<div class="fbb"><span class="fbb-l">신뢰 증거</span><span class="fbb-track"><i class="fbb-fill" style="width:' + fb.dims.trust + '%"></i></span><span class="fbb-v">' + fb.dims.trust + '</span></div>' +
      '<div class="fbb"><span class="fbb-l">CTA 전환</span><span class="fbb-track"><i class="fbb-fill" style="width:' + fb.dims.cta + '%"></i></span><span class="fbb-v">' + fb.dims.cta + '</span></div>' +
      '<ul class="fb-ul">' + fb.points.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>' +
      (fb.next ? '<div class="fb-next">' + fb.next + '</div>' : '') +
      '<div class="fb-foot">에스플립 AI 1차 · 익일 08:00 자동 발송 · 김사은 지식 기반</div>' +
      '</div>';
  }
  function sumFeedback(list) {
    if (!list.length) return null;
    var f = { score: 0, dims: { hook: 0, trust: 0, cta: 0 }, points: [], next: '', at: new Date().toISOString() };
    list.forEach(function (x) {
      f.score += x.score; f.dims.hook += x.dims.hook; f.dims.trust += x.dims.trust; f.dims.cta += x.dims.cta;
    });
    var n = list.length;
    f.score = Math.round(f.score / n); f.dims.hook = Math.round(f.dims.hook / n); f.dims.trust = Math.round(f.dims.trust / n); f.dims.cta = Math.round(f.dims.cta / n);
    f.points = list.map(function (x, i) { return '<b>' + (x.title || (i + 1) + '번') + '</b> · ' + x.points[0].replace(/^첫 1\.5초 · /, ''); });
    f.next = list.filter(function (x) { return x.score < 80; }).length ? '다음 액션 · 점수가 낮은 항목의 ' + '첫 3초 자막' + '부터 수정하세요.' : '다음 액션 · 전 항목 80점 이상. 이번 주 촬영은 그대로 진행하세요.';
    return f;
  }

  /* ---------------- render: shell ---------------- */
  function renderBar() {
    var role = state.session.role, r = roleDef(role);
    var rolesEl = $('#roles');
    rolesEl.innerHTML = ROLES.map(function (x) {
      return '<button class="role' + (x.id === role ? ' on' : '') + '" data-act="role" data-role="' + x.id + '" role="tab" aria-selected="' + (x.id === role) + '">' +
        '<span class="r-emoji">' + x.emoji + '</span>' + x.label + '<span class="r-name">' + esc(x.name) + '</span></button>';
    }).join('');

    var sc = $('#scope');
    if (role === 'creator') {
      sc.classList.remove('hide');
      sc.innerHTML = '<span class="sc-l">담당 회사</span><select id="scopeSel" aria-label="담당 회사 전환">' +
        COMPANIES.map(function (c) {
          return '<option value="' + c.id + '"' + (state.session.scope === c.id ? ' selected' : '') + '>' + c.emoji + ' ' + c.name + '</option>';
        }).join('') + '</select>';
    } else if (role === 'admin') {
      sc.classList.remove('hide');
      sc.innerHTML = '<span class="sc-l">조회 범위</span><select id="scopeSel" aria-label="조회 범위 전환">' +
        '<option value="all"' + (state.session.scope === 'all' ? ' selected' : '') + '>전체 3개사</option>' +
        COMPANIES.map(function (c) {
          return '<option value="' + c.id + '"' + (state.session.scope === c.id ? ' selected' : '') + '>' + c.emoji + ' ' + c.name + '</option>';
        }).join('') + '</select>';
    } else {
      sc.classList.add('hide');
      sc.innerHTML = '';
    }

    $('#who').innerHTML = '<span class="avatar">' + r.avatar + '</span><span class="who-meta"><b>' + r.name + '</b><small>' + r.sub + '</small></span>';

    var bell = $('#bell'), n = unreadCount(), canSee = role !== 'staff';
    bell.classList.toggle('hide', !canSee);
    bell.setAttribute('aria-label', '대표 알림 ' + n + '건');
    bell.innerHTML = '🔔' + (n ? '<span class="bell-dot" id="bellDot">' + n + '</span>' : '');
  }

  function allowedNav() {
    var role = state.session.role;
    return NAV.filter(function (n) { return !n.roles || n.roles.indexOf(role) >= 0; });
  }
  function renderSide() {
    var cur = state.session.view;
    var list = allowedNav();
    if (!list.some(function (n) { return n.id === cur; })) { cur = 'dashboard'; state.session.view = cur; }
    var badge = unreadCount();
    var html = list.map(function (n) {
      return '<button class="nav-i' + (n.id === cur ? ' on' : '') + '" data-act="view" data-view="' + n.id + '">' +
        '<span class="nav-ico">' + n.ico + '</span><span>' + n.t + '</span>' +
        (n.id === 'notices' && badge ? '<span class="nav-badge">' + badge + '</span>' : '') + '</button>';
    }).join('');
    $('#sideNav').innerHTML = html;

    var c = primaryCompany();
    var pct = Math.round((c.week / 4) * 100);
    $('#sideFoot').innerHTML =
      '<div class="plan-mini"><div class="pm-k">' + (state.session.role === 'admin' ? '에스플립 운영' : esc(c.name)) + '</div>' +
      '<div class="pm-v">' + esc(c.plan) + '</div>' +
      '<div class="pm-d">12주 중 ' + c.week + '주차 · 4주 커리큘럼 ' + pct + '%</div>' +
      '<div class="pm-bar"><i style="width:' + pct + '%"></i></div></div>' +
      '<button class="side-reset" data-act="reset">데모 데이터 초기화</button>' +
      '<div class="side-note">데모용 데이터입니다. 실제 고객사 정보가 아닙니다.</div>';
  }

  function pageHead(eyebrow, title, sub, actions) {
    return '<div class="mhead"><div class="mhead-l"><div class="eyebrow">' + eyebrow + '</div>' +
      '<h1 class="h1">' + title + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div>' +
      (actions ? '<div class="mhead-r">' + actions + '</div>' : '') + '</div>';
  }

  /* ---------------- shared partials ---------------- */
  function kpiCard(o) {
    return '<div class="kpi' + (o.cls ? ' ' + o.cls : '') + '"><div class="kpi-l">' + o.label + '</div>' +
      '<div class="kpi-v">' + o.value + (o.unit ? '<small>' + o.unit + '</small>' : '') + '</div>' +
      '<div class="kpi-d">' + o.foot + '</div>' + (o.spark ? o.spark : '') + '</div>';
  }
  function sparkHTML(arr) {
    var max = Math.max.apply(null, arr.concat([1]));
    return '<div class="spark">' + arr.map(function (v) {
      return '<i style="height:' + Math.max(6, Math.round(v / max * 100)) + '%"></i>';
    }).join('') + '</div>';
  }
  function weeklyViews(contents) {
    var buckets = [0, 0, 0, 0, 0, 0];
    contents.forEach(function (c) {
      var diff = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(c.uploadedAt).setHours(0, 0, 0, 0)) / 86400000);
      var idx = 5 - Math.floor(diff / 7);
      if (idx >= 0 && idx < 6) buckets[idx] += c.views;
    });
    return buckets;
  }
  function tcard(c) {
    return '<article class="tcard" data-act="openperf" data-id="' + c.id + '">' +
      '<div class="thumb" style="background:linear-gradient(165deg,' + c.grad[0] + ',' + c.grad[1] + ')">' +
      '<span class="thumb-reels">REELS · 9:16</span>' +
      '<span class="thumb-em">' + c.emoji + '</span>' +
      '<span class="thumb-grow">+' + c.growth + '%</span>' +
      '<div class="thumb-topic">' + esc(c.topic) + '</div>' +
      '<div class="thumb-title">' + esc(c.title) + '</div></div>' +
      '<div class="tb-b">' +
      '<div class="tb-m">' + fmtDay(c.uploadedAt) + ' 업로드</div>' +
      '<div class="tb-s"><span class="v">' + nf(c.views) + '<small>회</small></span><span class="r">+' + c.growth + '%</span></div>' +
      '<div class="tb-iq">문의 <b>' + nf(c.inquiries) + '건</b> · 매출 <b>' + won(c.revenue) + '</b></div></div>' +
      '</article>';
  }
  function noticeRow(n, opts) {
    opts = opts || {};
    var meta = NOTICE_META[n.type] || NOTICE_META.late;
    var c = companyById(n.companyId);
    return '<div class="alert-i ' + (meta.cls || '') + (n.read ? '' : ' unread') + '">' +
      '<span class="alert-ico">' + meta.ico + '</span>' +
      '<div><div class="alert-ttl">' + esc(n.text) + '</div>' +
      '<div class="alert-meta">' + meta.t + ' · ' + c.name + ' · ' + relTime(n.at) + '</div></div>' +
      (opts.action && !n.read ? '<span class="alert-act"><button class="btn btn-line btn-sm" data-act="read" data-id="' + n.id + '">확인</button></span>' : '') +
      '</div>';
  }
  function companyCard(c, on) {
    var ct = state.contents.filter(function (x) { return x.companyId === c.id; });
    var mem = state.members.filter(function (m) { return m.companyId === c.id; }).length;
    var g = Math.round(sum(ct, 'views') / (ct.length || 1));
    return '<button class="ccard' + (on ? ' on' : '') + '" data-act="scope" data-scope="' + c.id + '">' +
      '<div class="ccard-h"><span class="ccard-em">' + c.emoji + '</span><div><div class="ccard-n">' + esc(c.name) + '</div>' +
      '<div class="ccard-k">' + c.week + '주차 · ' + mem + '명</div></div>' +
      '<span class="chip ' + (missingDays(c.id).length ? 'warn' : 'ok') + '" style="margin-left:auto">' + (missingDays(c.id).length ? '미제출 ' + missingDays(c.id).length : '정상') + '</span></div>' +
      '<div class="ccard-m"><div>누적 조회<b>' + nf(sum(ct, 'views')) + '</b></div><div>콘텐츠<b>' + ct.length + '건</b></div><div>평균 조회<b>' + nf(g) + '</b></div></div>' +
      '</button>';
  }

  /* ---------------- view: dashboard ---------------- */
  function vDashboard() {
    var ids = scopeIds(), cs = ids.map(companyById);
    var ct = state.contents.filter(function (c) { return ids.indexOf(c.companyId) >= 0; });
    var tv = sum(ct, 'views'), tr = sum(ct, 'revenue'), tq = sum(ct, 'inquiries');
    var wg = tv ? Math.round(ct.reduce(function (s, c) { return s + c.growth * c.views; }, 0) / tv) : 0;
    var missing = ids.reduce(function (s, id) { return s + missingDays(id).length; }, 0);
    var week = cs[0].week;
    var multi = cs.length > 1;
    var scopeName = multi ? cs.length + '개사 통합' : cs[0].name;
    var weekPlans = state.plans.filter(function (p) { return ids.indexOf(p.companyId) >= 0 && p.week === companyById(p.companyId).week; });
    var withFb = weekPlans.filter(function (p) { return p.feedback; }).length;
    var shoot = weekPlans.filter(function (p) { return p.pipeline === 'shoot'; }).length;
    var uploaded = weekPlans.filter(function (p) { return p.pipeline === 'uploaded'; }).length;
    var todayAnalysis = state.analyses.filter(function (a) { return ids.indexOf(a.companyId) >= 0 && a.date === todayYmd(); });
    var notices = noticesIn(ids).slice(0, 4);
    var role = state.session.role;

    var h = pageHead(
      multi ? 'ADMIN · ' + ids.length + ' COMPANIES' : 'COMPANY · ' + cs[0].id.toUpperCase(),
      '운영 대시보드',
      esc(scopeName) + ' · 12주 프로그램 ' + week + '주차 · ' + fmtDay(new Date().toISOString()) + ' 기준',
      '<button class="btn btn-line" data-act="openplan">＋ 기획본 제출</button>' +
      '<button class="btn btn-acc" data-act="opencontent">＋ 성과 등록</button>'
    );

    h += '<div class="grid g4">' +
      kpiCard({ label: '누적 조회수', value: nf(tv), unit: '회', foot: '<span class="up">▲ ' + wg + '%</span> 콘텐츠 ' + ct.length + '건', spark: sparkHTML(weeklyViews(ct)) }) +
      kpiCard({ label: '평균 성장세', value: '+' + wg, unit: '%', foot: '전주 대비 · 조회수 가중 평균' }) +
      kpiCard({ label: '콘텐츠발 추정 매출', value: won(tr), foot: '유입 문의 <b style="color:#0A0A0C">' + nf(tq) + '건</b> 기준' }) +
      kpiCard({ label: '이번 주 미제출', value: missing, unit: '건', cls: missing ? 'warnk' : '', foot: missing ? '<span class="down">월·목 기획본 기준</span> · 확인 필요' : '<span class="up">월·목 모두 제출 완료</span>' }) +
      '</div>';

    h += '<div class="sec-h"><div class="sec-t">이번 주 운영 리듬</div><div class="sec-s">' + esc(scopeName) + ' · ' + week + '주차</div></div>';
    h += '<div class="rhythm">' +
      '<div class="rstep ' + (weekPlans.length >= cs.length * 2 ? 'done' : 'now') + '"><div class="rnum">STEP 01 · 월/목</div><div class="rt">기획본 제출</div><div class="rm">' + weekPlans.length + ' / ' + (cs.length * 2) + '건 제출</div></div>' +
      '<div class="rstep ' + (withFb >= weekPlans.length && weekPlans.length ? 'done' : '') + '"><div class="rnum">STEP 02 · 익일</div><div class="rt">AI 1차 피드백</div><div class="rm">' + withFb + '건 완료</div></div>' +
      '<div class="rstep ' + (shoot ? 'now' : (uploaded ? 'done' : '')) + '"><div class="rnum">STEP 03 · 주 1회</div><div class="rt">촬영</div><div class="rm">' + (shoot ? shoot + '건 촬영 대기' : '대기 없음') + '</div></div>' +
      '<div class="rstep ' + (uploaded ? 'done' : '') + '"><div class="rnum">STEP 04 · 주 1회</div><div class="rt">업로드 확정</div><div class="rm">' + uploaded + '건 완료</div></div>' +
      '</div>';

    /* left: checklist */
    var c0 = cs[0];
    var wplans = state.plans.filter(function (p) { return p.companyId === c0.id && p.week === c0.week; });
    var mon = wplans.some(function (p) { return p.day === 'mon'; });
    var thu = wplans.some(function (p) { return p.day === 'thu'; });
    var one = state.onetoone.filter(function (o) { return o.companyId === c0.id && o.week === c0.week; })[0];
    var todo = [
      { t: '월요일 기획본 제출', m: mon ? '제출 완료' : '월요일 09:00 마감', done: mon, act: mon ? '' : '<button class="btn btn-line btn-sm" data-act="openplan">제출</button>' },
      { t: '목요일 기획본 제출', m: thu ? '제출 완료' : '목요일 09:00 마감', done: thu, act: thu ? '' : '<button class="btn btn-line btn-sm" data-act="openplan">제출</button>' },
      { t: '오늘 떡상 콘텐츠 분석본', m: todayAnalysis.length ? '오늘 ' + todayAnalysis.length + '건 등록' : '하루 1건 · 스트릭 유지', done: todayAnalysis.length > 0, act: todayAnalysis.length ? '' : '<button class="btn btn-line btn-sm" data-act="view" data-view="routine">등록</button>' },
      { t: '스텝 1:1 점검', m: one && one.done ? '완료 · ' + one.date : (one ? one.date + ' 예정' : '주 1회'), done: !!(one && one.done), act: '' },
      { t: '업로드 확정 1건', m: uploaded ? uploaded + '건 업로드 완료' : '촬영 후 업로드 확정', done: uploaded > 0, act: '' }
    ];

    h += '<div class="grid g-dash" style="margin-top:14px">';
    h += '<div class="card"><div class="card-h"><div><div class="card-t">이번 주 할 일</div><div class="card-s">' + esc(c0.name) + ' · ' + c0.week + '주차 산출물</div></div>' +
      '<div class="card-act"><span class="chip ' + (todo.filter(function (t) { return t.done; }).length === todo.length ? 'ok' : 'acc') + '">' + todo.filter(function (t) { return t.done; }).length + '/' + todo.length + ' 완료</span></div></div>';
    h += todo.map(function (t) {
      return '<div class="todo-i' + (t.done ? ' done' : '') + '"><span class="todo-ck">✓</span><div><div class="todo-t">' + t.t + '</div><div class="todo-m">' + t.m + '</div></div>' +
        (t.act ? '<span class="todo-act">' + t.act + '</span>' : '') + '</div>';
    }).join('');
    h += '<div class="inline-note">주간 리듬은 요일이 아니라 <b>산출물</b>로 고정합니다. 월·목 기획 → 익일 피드백 → 촬영 → 업로드.</div></div>';

    if (role === 'staff') {
      var unlocked = state.unlocks.mare || 1;
      h += '<div class="card"><div class="card-h"><div><div class="card-t">내 학습 진행</div><div class="card-s">김민지 · 마케팅팀</div></div>' +
        '<div class="card-act"><span class="chip acc">' + unlocked + '/4주차</span></div></div>' +
        '<div class="todo-i' + (true ? '' : '') + '"><span class="todo-ck">✓</span><div><div class="todo-t">1주차 테스트</div><div class="todo-m">' + (unlocked >= 1 ? '통과 · 2주차 열림' : '응시 필요') + '</div></div></div>' +
        (state.unlocks.mare < 4 ? '<div class="todo-i"><span class="todo-ck">✓</span><div><div class="todo-t">' + (state.unlocks.mare + 1) + '주차 테스트 응시</div><div class="todo-m">통과하면 다음 강의가 열립니다</div></div>' +
          '<span class="todo-act"><button class="btn btn-dark btn-sm" data-act="view" data-view="class">응시</button></span></div>' : '') +
        '<div class="inline-note">오늘 퀴즈를 미응시하면 대표님 화면에 알림이 갑니다. 먼저 응시해 주세요.</div>' +
        '<button class="btn btn-line" style="width:100%;margin-top:10px" data-act="view" data-view="class">강의실 열기</button></div>';
    } else {
      h += '<div class="card"><div class="card-h"><div><div class="card-t">🚨 대표 알림</div><div class="card-s">미응시 · 퀴즈 실패 · 미제출</div></div>' +
        '<div class="card-act">' + (unreadCount() ? '<span class="chip bad">' + unreadCount() + '건 새 알림</span>' : '<span class="chip ok">모두 확인</span>') + '</div></div>';
      h += notices.length ? notices.map(function (n) { return noticeRow(n, { action: true }); }).join('') : '<div class="empty">알림이 없습니다.</div>';
      h += '<button class="btn btn-ghost btn-sm" style="margin-top:8px" data-act="view" data-view="notices">전체 로그 보기 →</button></div>';
    }
    h += '</div>';

    if (multi || role === 'creator' || role === 'admin') {
      h += '<div class="sec-h"><div class="sec-t">' + (role === 'admin' ? '회사별 현황' : '담당 3개사') + '</div><div class="sec-s">카드를 누르면 해당 회사로 전환됩니다</div></div>';
      h += '<div class="ccards">' + COMPANIES.map(function (c) { return companyCard(c, ids.length === 1 && ids[0] === c.id); }).join('') + '</div>';
    }

    h += '<div class="sec-h"><div class="sec-t">최근 성과 콘텐츠</div><div class="sec-s">9:16 썸네일 · 조회·성장·문의·매출</div>' +
      '<div class="card-act"><button class="btn btn-line btn-sm" data-act="view" data-view="performance">성과 전체 보기 →</button></div></div>';
    var sorted = ct.slice().sort(function (a, b) { return new Date(b.uploadedAt) - new Date(a.uploadedAt); }).slice(0, 6);
    h += '<div class="gal">' + sorted.map(tcard).join('') + '</div>';

    return h;
  }

  /* ---------------- view: routine ---------------- */
  function vRoutine() {
    var ids = scopeIds(), cs = ids.map(companyById), c0 = cs[0];
    var week = c0.week;
    var role = state.session.role;
    var h = pageHead('ROUTINE · WEEK ' + week, '주간 루틴 보드',
      '월·목 기획본 → 익일 AI 피드백 → 매일 떡상 분석 → 주 1회 1:1 → 주 1회 업로드 확정',
      '<button class="btn btn-line" data-act="openanalysis">떡상 분석 등록</button><button class="btn btn-acc" data-act="openplan">＋ 기획본 제출</button>');

    /* A. 기획본 */
    var plans = state.plans.filter(function (p) { return p.companyId === c0.id && p.week === week; });
    h += '<div class="grid g2">';
    h += '<div class="card span2"><div class="card-h"><div><div class="card-t">월/목 기획본 + 익일 AI 피드백</div>' +
      '<div class="card-s">' + esc(c0.name) + ' · ' + week + '주차 · 월·목 09:00 제출 → 익일 08:00 자동 피드백</div></div>' +
      '<div class="card-act"><button class="btn btn-dark btn-sm" data-act="openplan">＋ 기획본 작성</button></div></div>';

    ['mon', 'thu'].forEach(function (day) {
      var p = plans.filter(function (x) { return x.day === day; })[0];
      if (!p) {
        h += '<div class="plan-row"><span class="day ' + (day === 'mon' ? 'mon' : '') + '">' + (day === 'mon' ? '월' : '목') + '</span>' +
          '<div class="plan-main"><div class="plan-empty">아직 제출 전 · <b>' + (day === 'mon' ? '월요일' : '목요일') + ' 09:00 마감</b><br>' +
          '<button class="btn btn-line btn-sm" style="margin-top:8px" data-act="openplan" data-day="' + day + '">기획본 작성하기</button></div></div></div>';
        return;
      }
      var stage = STAGES.filter(function (s) { return s.k === p.pipeline; })[0] || STAGES[0];
      h += '<div class="plan-row"><span class="day ' + (day === 'mon' ? 'mon' : '') + '">' + (day === 'mon' ? '월' : '목') + '</span>' +
        '<div class="plan-main"><div class="plan-t">' + esc(p.title) + '</div>' +
        '<div class="plan-m"><span>' + esc(p.author) + '</span><span>' + fmtDT(p.createdAt) + ' 제출</span><span class="chip mono">' + stage.t + '</span></div>' +
        (p.feedback
          ? fbCard(p.feedback)
          : '<div class="plan-empty" style="text-align:left">익일 08:00 자동 피드백 예정 · <b>지금 바로 확인하려면 아래 버튼</b>' +
            '<div style="margin-top:8px"><button class="btn btn-acc btn-sm" data-act="review" data-id="' + p.id + '"' + (ui.reviewing === p.id ? ' disabled' : '') + '>' +
            (ui.reviewing === p.id ? '피드백 생성 중…' : '익일 AI 피드백 즉시 생성 시뮬레이션') + '</button></div></div>') +
        '</div>' +
        '<div class="plan-side"><span class="chip ' + (p.status === 'uploaded' ? 'ok' : p.status === 'feedback' ? 'acc' : '') + '">' +
        (p.status === 'uploaded' ? '업로드 완료' : p.status === 'feedback' ? '피드백 도착' : '제출 완료') + '</span>' +
        (p.feedback ? '<button class="btn btn-ghost btn-sm" data-act="review" data-id="' + p.id + '">다시 평가</button>' : '') + '</div></div>';
    });
    h += '<div class="inline-note">AI 1차 피드백은 김사은 대표의 기준(후킹 3초 · 신뢰 증거 · CTA 전환)으로 채점됩니다. 최종 판단은 스텝 1:1에서 합니다.</div></div>';

    /* B. 떡상 분석 */
    var an = state.analyses.filter(function (a) { return a.companyId === c0.id; }).slice(0, 4);
    var last7 = [];
    for (var i = 6; i >= 0; i--) {
      var dd = new Date(); dd.setDate(dd.getDate() - i);
      var key = ymd(dd.toISOString());
      last7.push({ key: key, d: dd, on: state.analyses.some(function (a) { return a.companyId === c0.id && a.date === key; }) });
    }
    var streak = 0;
    for (var k = 0; k < 60; k++) {
      var d2 = new Date(); d2.setDate(d2.getDate() - k);
      var key2 = ymd(d2.toISOString());
      var has = state.analyses.some(function (a) { return a.companyId === c0.id && a.date === key2; });
      if (has) streak++;
      else if (k > 0) break;
      else if (k === 0) { /* today not yet */ }
    }
    h += '<div class="card"><div class="card-h"><div><div class="card-t">매일 떡상 콘텐츠 분석본</div>' +
      '<div class="card-s">하루 1건 · 링크 + 조회수 + 벤치마킹 포인트 1줄</div></div>' +
      '<div class="card-act"><span class="chip acc">🔥 ' + streak + '일 연속</span></div></div>';
    h += '<div class="streak">' + last7.map(function (x) {
      return '<span class="sdot' + (x.on ? ' on' : '') + (x.key === todayYmd() ? ' today' : '') + '" title="' + x.key + '">' + x.d.getDate() + '</span>';
    }).join('') + '<span class="streak-n">이번 주 <b>' + last7.filter(function (x) { return x.on; }).length + '/7</b></span></div>';
    h += '<form data-form="analysis"><div class="field"><span>콘텐츠 링크</span><input class="inp" name="url" placeholder="https://www.instagram.com/reel/…" required></div>' +
      '<div class="frow"><div class="field"><span>조회수</span><input class="inp" name="views" type="number" min="0" placeholder="예: 310000" required></div>' +
      '<div class="field"><span>벤치마킹 포인트 (1줄)</span><input class="inp" name="point" placeholder="첫 컷이 손 클로즈업 + 숫자 자막" required></div></div>' +
      '<button class="btn btn-dark btn-sm" type="submit" style="width:100%">분석본 제출하고 스트릭 적립</button></form>';
    h += '<div style="margin-top:12px">' + (an.length ? an.map(function (a) {
      return '<div class="alert-i" style="padding:9px 0"><span class="alert-ico" style="background:var(--mist);color:var(--mut)">↗</span>' +
        '<div><div class="alert-ttl" style="font-weight:600">' + esc(a.point) + '</div><div class="alert-meta">' + a.date + ' · ' + nf(a.views) + '회 · ' + esc(a.author) + '</div></div></div>';
    }).join('') : '<div class="empty">아직 분석본이 없습니다.</div>') + '</div></div>';

    /* C. 1:1 */
    var one = state.onetoone.filter(function (o) { return o.companyId === c0.id && o.week === week; })[0] ||
      state.onetoone.filter(function (o) { return o.companyId === c0.id; })[0];
    h += '<div class="card"><div class="card-h"><div><div class="card-t">주 1회 스텝 1:1 점검</div>' +
      '<div class="card-s">담당 사은 스텝 · 30분 · 예약과 점검 메모를 남깁니다</div></div>' +
      '<div class="card-act"><span class="chip ' + (one && one.done ? 'ok' : 'acc') + '">' + (one && one.done ? '점검 완료' : '예정') + '</span></div></div>';
    if (one) {
      h += '<div class="plan-row" style="border-top:0;padding-top:0"><span class="day">1:1</span><div class="plan-main">' +
        '<div class="plan-t">' + esc(one.date) + '</div><div class="plan-m"><span>사은 스텝</span><span>' + c0.week + '주차 점검</span></div></div></div>';
      h += '<form data-form="one"><input type="hidden" name="id" value="' + one.id + '">' +
        '<div class="field"><span>점검 메모</span><textarea class="inp" name="memo" placeholder="이번 주 잘된 점 / 고칠 점 / 다음 주 촬영 계획">' + esc(one.memo || '') + '</textarea></div>' +
        '<label class="todo-i" style="border:0;padding:0;margin-bottom:10px"><input type="checkbox" name="done"' + (one.done ? ' checked' : '') + ' style="width:16px;height:16px;accent-color:#FF4D00">' +
        '<span class="todo-t">이번 주 점검 완료로 표시</span></label>' +
        '<button class="btn btn-dark btn-sm" type="submit" style="width:100%">예약 · 점검 메모 저장</button></form>';
    }
    h += '<div class="inline-note">점검 메모와 다음 주 촬영 계획이 대표 화면에 그대로 공유됩니다.</div></div>';

    /* D. pipeline */
    h += '<div class="card span2"><div class="card-h"><div><div class="card-t">주 1회 업로드 확정 — 제작 파이프라인</div>' +
      '<div class="card-s">' + esc(c0.name) + ' · ' + week + '주차 · 기획 → AI 피드백 → 촬영 → 업로드 완료</div></div>' +
      '<div class="card-act"><span class="chip mono">' + plans.length + '개 작업</span></div></div>';
    h += '<div class="pipe">' + STAGES.map(function (st) {
      var items = plans.filter(function (p) { return p.pipeline === st.k; });
      return '<div class="pcol"><div class="pcol-h">' + st.t + '<span class="n">' + items.length + '</span></div>' +
        (items.length ? items.map(function (p) {
          var nextI = STAGES.findIndex(function (x) { return x.k === st.k; }) + 1;
          var next = STAGES[nextI];
          return '<div class="pcard" data-act="openplan" data-id="' + p.id + '"><div class="pcard-t">' + esc(p.title) + '</div>' +
            '<div class="pcard-m"><span>' + esc(p.day === 'mon' ? '월' : '목') + '</span><span>·</span><span>' + esc(p.author) + '</span></div>' +
            (next ? '<button class="btn btn-line btn-sm" data-act="advance" data-id="' + p.id + '">' + next.t + '으로 →</button>' : '') + '</div>';
        }).join('') : '<div class="pcard-m" style="color:#A9A9B1">비어 있음</div>') + '</div>';
    }).join('') + '</div>';
    h += '<div class="inline-note">업로드가 확정되면 성과·매출에서 조회수·문의·매출을 등록하세요. 숫자가 다음 주 기획의 근거가 됩니다.</div></div>';
    h += '</div>';
    return h;
  }

  /* ---------------- view: class ---------------- */
  function vClass() {
    var ids = scopeIds();
    var cid = ui.classCompany && ids.indexOf(ui.classCompany) >= 0 ? ui.classCompany : ids[0];
    var c = companyById(cid);
    var unlocked = state.unlocks[cid] || 1;
    var openWeek = ui.openWeek && ui.openWeek[cid] ? ui.openWeek[cid] : unlocked;
    var lec = lectureOf(openWeek);
    var locked = openWeek > unlocked;
    var asg = state.assignments.filter(function (a) { return a.companyId === cid && a.week === openWeek; })[0];

    var h = pageHead('CLASSROOM · ' + c.name.toUpperCase(), '강의실',
      '주차별 강의 · 통과 퀴즈로 다음 주차 잠금 해제 · 과제 AI 피드백',
      (ids.length > 1 ? '<div class="seg">' + ids.map(function (id) {
        var cc = companyById(id);
        return '<button class="' + (id === cid ? 'on' : '') + '" data-act="classco" data-id="' + id + '">' + cc.name + '</button>';
      }).join('') + '</div>' : ''));

    h += '<div class="class-wrap">';

    /* list */
    h += '<div class="lec-list">' + LECTURES.map(function (L) {
      var isUnlocked = L.week <= unlocked;
      var isOpen = L.week === openWeek;
      var doneAssign = state.assignments.some(function (a) { return a.companyId === cid && a.week === L.week; });
      return '<button class="lec-row' + (isOpen ? ' on' : '') + (doneAssign ? ' done' : '') + '" data-act="week" data-week="' + L.week + '">' +
        '<span class="wk">' + (isUnlocked ? 'W' + L.week : '🔒') + '</span>' +
        '<div class="lec-info"><div class="lec-t">' + L.week + '주차 · ' + esc(L.title) + '</div>' +
        '<div class="lec-m"><span>' + L.dur + '</span><span>·</span><span>' + (isUnlocked ? (doneAssign ? '과제 완료' : '수강 가능') : '퀴즈 통과 필요') + '</span></div>' +
        '<div class="lec-prog"><i style="width:' + (isUnlocked ? (doneAssign ? 100 : 55) : 0) + '%"></i></div></div>' +
        '<span class="lec-act">' + (isUnlocked ? (doneAssign ? '✓' : '▶') : '🔒') + '</span></button>';
    }).join('') + '</div>';

    /* detail */
    if (locked) {
      var cur = lectureOf(unlocked);
      h += '<div class="lecture"><div class="video" style="aspect-ratio:16/9"><span class="vp-tag">LOCKED</span><span class="vp-play">🔒</span>' +
        '<span class="vp-cap">' + openWeek + '주차 · ' + esc(lec.title) + '</span></div>' +
        '<div class="lecture-b"><h3>' + openWeek + '주차는 아직 잠겨 있습니다</h3>' +
        '<p class="lecture-sub">' + unlocked + '주차 테스트를 통과하면 즉시 열립니다. 퀴즈는 3문항, 한 번에 통과해야 다음 주차가 열립니다.</p>' +
        '<div class="pts">' + lec.points.map(function (p, i) { return '<div class="pt"><b>' + (i + 1) + '</b><span>' + esc(p) + '</span></div>'; }).join('') + '</div>' +
        '<button class="btn btn-acc" data-act="quiz" data-week="' + unlocked + '">' + unlocked + '주차 테스트 응시하고 잠금 해제</button>' +
        '<button class="btn btn-ghost" data-act="skip" data-week="' + unlocked + '">오늘 퀴즈 미응시로 기록 (대표 알림 테스트)</button>' +
        '</div></div>';
    } else {
      h += '<div class="lecture"><div class="video"><span class="vp-tag">WEEK ' + openWeek + ' · DEMO LECTURE</span>' +
        '<span class="vp-play">▶</span><span class="vp-dur">' + lec.dur + '</span>' +
        '<span class="vp-cap">' + openWeek + '주차 · ' + esc(lec.title) + '</span></div>' +
        '<div class="lecture-b"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><h3>' + openWeek + '주차 · ' + esc(lec.title) + '</h3>' +
        '<span class="chip ' + (openWeek === unlocked ? 'acc' : 'ok') + '">' + (openWeek === unlocked ? '현재 주차' : '수강 완료') + '</span></div>' +
        '<p class="lecture-sub">' + esc(lec.desc) + '</p>' +
        '<div class="pts">' + lec.points.map(function (p, i) { return '<div class="pt"><b>' + (i + 1) + '</b><span>' + esc(p) + '</span></div>'; }).join('') + '</div>' +
        '<div class="assign"><div class="assign-h"><h4>과제 · ' + openWeek + '주차</h4>' + (asg ? '<span class="chip ok">제출 완료</span>' : '<span class="chip">미제출</span>') + '</div>' +
        '<div class="assign-p">' + esc(lec.task) + '</div>' +
        (asg ?
          '<div class="alert-i" style="border-top:0"><span class="alert-ico" style="background:var(--mist);color:var(--mut)">✎</span><div><div class="alert-ttl">' + esc(asg.author) + ' 제출 · ' + fmtDT(asg.at) + '</div>' +
          '<div class="alert-meta" style="white-space:pre-wrap;font-family:inherit;color:#5B5B63;margin-top:5px">' + esc(asg.text) + '</div></div></div>' + fbCard(asg.feedback) +
          '<form data-form="assign" style="margin-top:10px"><input type="hidden" name="week" value="' + openWeek + '"><input type="hidden" name="id" value="' + asg.id + '">' +
          '<div class="frow"><div class="field"><span>수정본 (다시 제출)</span><textarea class="inp" name="text" placeholder="수정한 과제 내용"></textarea></div>' +
          '<div class="field"><span>콘텐츠 링크</span><input class="inp" name="link" placeholder="https://…" value="' + esc(asg.link || '') + '"></div></div>' +
          '<button class="btn btn-line btn-sm" type="submit">수정본 제출하고 다시 피드백 받기</button></form>'
          :
          '<form data-form="assign"><input type="hidden" name="week" value="' + openWeek + '">' +
          '<div class="field"><span>과제 내용</span><textarea class="inp" name="text" placeholder="' + esc(lec.task) + '" required></textarea></div>' +
          '<div class="field"><span>콘텐츠 링크 (선택)</span><input class="inp" name="link" placeholder="https://www.instagram.com/reel/…"></div>' +
          '<button class="btn btn-acc btn-sm" type="submit">과제 제출 → AI 피드백 즉시 받기</button></form>') +
        '</div>' +
        (openWeek === unlocked && unlocked < 4 ?
          '<div style="border-top:1px solid var(--line);margin-top:16px;padding-top:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
          '<span class="chip">다음 주차 잠금</span><span style="font-size:11.5px;color:var(--mut)">' + unlocked + '주차 테스트를 통과하면 ' + (unlocked + 1) + '주차가 열립니다.</span>' +
          '<button class="btn btn-dark btn-sm" style="margin-left:auto" data-act="quiz" data-week="' + unlocked + '">퀴즈 응시</button></div>' : '') +
        '</div></div>';
    }
    h += '</div>';
    return h;
  }

  /* ---------------- view: performance ---------------- */
  function vPerf() {
    var ids = scopeIds(), cs = ids.map(companyById);
    var ct = state.contents.filter(function (c) { return ids.indexOf(c.companyId) >= 0; });
    var tv = sum(ct, 'views'), tr = sum(ct, 'revenue'), tq = sum(ct, 'inquiries');
    var wg = tv ? Math.round(ct.reduce(function (s, c) { return s + c.growth * c.views; }, 0) / tv) : 0;
    var sorted = ct.slice();
    if (ui.sort === 'views') sorted.sort(function (a, b) { return b.views - a.views; });
    else if (ui.sort === 'growth') sorted.sort(function (a, b) { return b.growth - a.growth; });
    else if (ui.sort === 'revenue') sorted.sort(function (a, b) { return b.revenue - a.revenue; });
    else sorted.sort(function (a, b) { return new Date(b.uploadedAt) - new Date(a.uploadedAt); });

    var h = pageHead('PERFORMANCE · ' + (cs.length > 1 ? 'ALL COMPANIES' : cs[0].name.toUpperCase()), '콘텐츠 성과 & 매출',
      '업로드된 콘텐츠의 조회 · 성장세 · 문의 · 매출을 한 화면에서',
      '<button class="btn btn-acc" data-act="opencontent">＋ 새 콘텐츠 성과 등록</button>');

    h += '<div class="grid g4">' +
      kpiCard({ label: '누적 조회수', value: nf(tv), unit: '회', foot: '콘텐츠 ' + ct.length + '건 합계', spark: sparkHTML(weeklyViews(ct)) }) +
      kpiCard({ label: '평균 성장세', value: '+' + wg, unit: '%', foot: '전주 대비 (조회수 가중)' }) +
      kpiCard({ label: '콘텐츠발 문의', value: nf(tq), unit: '건', foot: '댓글·DM·톡 환산' }) +
      kpiCard({ label: '콘텐츠발 추정 매출', value: won(tr), foot: '문의 → 계약 전환 기준' }) +
      '</div>';

    var wv = weeklyViews(ct);
    h += '<div class="card" style="margin-top:14px"><div class="card-h"><div><div class="card-t">주간 조회수 추이</div>' +
      '<div class="card-s">최근 6주 · 이번 주 업로드분 강조</div></div>' +
      '<div class="card-act"><span class="chip acc">이번 주 ' + nf(wv[5]) + '회</span></div></div>' +
      '<div class="hchart">' + wv.map(function (v, i) {
        var max = Math.max.apply(null, wv.concat([1]));
        return '<div class="hrow' + (i === 5 ? ' now' : '') + '"><span>' + (i === 5 ? '이번 주' : (5 - i) + '주 전') + '</span>' +
          '<span class="htrack"><i style="width:' + Math.max(2, Math.round(v / max * 100)) + '%"></i></span>' +
          '<b>' + (v ? nf(v) : '–') + '</b></div>';
      }).join('') + '</div></div>';

    h += '<div class="perf-top" style="margin-top:18px"><span class="chip mono">' + sorted.length + '개 콘텐츠</span>' +
      '<div class="seg">' +
      [['recent', '최신순'], ['views', '조회수순'], ['growth', '성장순'], ['revenue', '매출순']].map(function (x) {
        return '<button class="' + (ui.sort === x[0] ? 'on' : '') + '" data-act="sort" data-sort="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<span style="font-size:11px;color:var(--mut-d);margin-left:auto">카드를 누르면 상세 성과</span></div>';

    h += '<div class="gal">' + sorted.map(tcard).join('') + '</div>';
    return h;
  }

  /* ---------------- view: members ---------------- */
  function vMembers() {
    var ids = scopeIds(), cs = ids.map(companyById);
    var h = pageHead('TEAM · INVITE', '멤버 · 초대 링크',
      '회사 코드가 담긴 초대 링크로 직원이 직접 가입합니다',
      '');
    h += '<div class="grid g2">' + cs.map(function (c) {
      var mem = state.members.filter(function (m) { return m.companyId === c.id; });
      return '<div class="card"><div class="card-h"><div><div class="card-t">' + c.emoji + ' ' + esc(c.name) + '</div>' +
        '<div class="card-s">' + esc(c.sector) + ' · 대표 ' + esc(c.owner) + ' · ' + c.since + ' 개강</div></div>' +
        '<div class="card-act"><span class="chip mono">' + c.week + '주차</span></div></div>' +
        '<div class="mem-head"><span class="code">' + c.code + '</span><span class="chip">' + mem.length + '명</span>' +
        '<span class="chip">' + esc(c.plan) + '</span></div>' +
        '<div class="assign-p" style="margin-bottom:10px">초대 링크 · https://achiever2520.github.io/sns-teamlead-subscription/portal/?join=' + c.code + '</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-dark btn-sm" data-act="copy" data-id="' + c.id + '">초대 링크 복사</button>' +
        '<button class="btn btn-line btn-sm" data-act="inviteJoin" data-id="' + c.id + '">모의 직원 초대 가입 체험</button></div></div>';
    }).join('') + '</div>';

    h += '<div class="tbl-wrap" style="margin-top:16px"><div class="card-h"><div><div class="card-t">멤버 목록</div>' +
      '<div class="card-s">가입일 · 역할 · 최근 활동</div></div><div class="card-act"><span class="chip">' +
      state.members.filter(function (m) { return ids.indexOf(m.companyId) >= 0; }).length + '명</span></div></div>';
    h += '<div class="tbl-scroll"><table class="tbl"><thead><tr><th>이름</th><th>회사</th><th>팀</th><th>역할</th><th>가입일</th><th>최근 활동</th><th></th></tr></thead><tbody>';
    h += state.members.filter(function (m) { return ids.indexOf(m.companyId) >= 0; }).map(function (m) {
      var c = companyById(m.companyId);
      var isCreator = m.role === 'creator';
      var act = m.role === 'staff'
        ? (state.plans.filter(function (p) { return p.author === m.name; }).length + '건 기획 제출')
        : isCreator ? '담당 3개사 점검' : '대표 계정';
      return '<tr><td><div class="name">' + esc(m.name) + '</div><div class="sub2">' + esc(m.email) + '</div></td>' +
        '<td>' + (isCreator ? '에스플립 · 담당 3개사' : c.emoji + ' ' + esc(c.name)) + '</td><td>' + (isCreator ? '전속 크리에이터' : esc(m.team)) + '</td>' +
        '<td><span class="chip ' + (m.role === 'owner' ? 'dark' : m.role === 'creator' ? 'acc' : '') + '">' +
        (m.role === 'owner' ? '대표' : m.role === 'staff' ? '직원' : '전속 크리에이터') + '</span></td>' +
        '<td class="mono" style="font-size:11px;color:#6E6E76">' + m.joinedAt + '</td><td style="font-size:11.5px;color:#5B5B63">' + act + '</td>' +
        '<td><span class="chip ok"><span class="dot"></span>활성</span></td></tr>';
    }).join('');
    h += '</tbody></table></div></div>';
    return h;
  }

  /* ---------------- view: notices ---------------- */
  function vNotices() {
    var ids = scopeIds(), cs = ids.map(companyById);
    var all = noticesIn(ids).slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    var f = ui.noticeFilter;
    var list = f === 'all' ? all : all.filter(function (n) {
      if (f === 'quiz') return n.type === 'quiz_fail' || n.type === 'quiz_skip';
      return n.type === f;
    });
    var counts = {
      quiz: all.filter(function (n) { return n.type === 'quiz_fail' || n.type === 'quiz_skip'; }).length,
      late: all.filter(function (n) { return n.type === 'late'; }).length,
      join: all.filter(function (n) { return n.type === 'join'; }).length,
      unread: all.filter(function (n) { return !n.read; }).length
    };
    var h = pageHead('ALERT LOG · OWNER', '🚨 직원 미응시/퀴즈 실패 알림',
      '직원이 퀴즈를 통과하지 못하거나 미응시한 즉시 대표 화면에 기록됩니다',
      '<button class="btn btn-line" data-act="readall">모두 확인</button>');

    h += '<div class="nstat"><div><span>QUIZ FAIL</span><b>' + counts.quiz + '</b></div>' +
      '<div><span>MISSED PLAN</span><b>' + counts.late + '</b></div>' +
      '<div><span>INVITED JOIN</span><b>' + counts.join + '</b></div>' +
      '<div><span>UNREAD</span><b style="color:#FF4D00">' + counts.unread + '</b></div></div>';

    h += '<div class="perf-top"><div class="seg">' +
      [['all', '전체'], ['quiz', '퀴즈 실패·미응시'], ['late', '미제출'], ['join', '가입']].map(function (x) {
        return '<button class="' + (f === x[0] ? 'on' : '') + '" data-act="nfilter" data-f="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div><span class="chip mono">' + list.length + '건</span></div>';

    h += '<div class="tbl-wrap"><div class="tbl-scroll"><table class="tbl"><thead><tr><th>유형</th><th>내용</th><th>회사</th><th>시각</th><th>상태</th><th></th></tr></thead><tbody>';
    h += list.length ? list.map(function (n) {
      var meta = NOTICE_META[n.type] || NOTICE_META.late;
      var c = companyById(n.companyId);
      return '<tr><td><span class="chip ' + (n.type === 'join' ? 'ok' : n.type === 'late' ? 'warn' : 'bad') + '">' + meta.ico + ' ' + meta.t + '</span></td>' +
        '<td>' + esc(n.text) + '</td><td>' + esc(c.name) + '</td>' +
        '<td class="mono" style="font-size:11px;color:#6E6E76">' + fmtDT(n.at) + '</td>' +
        '<td>' + (n.read ? '<span class="chip">확인</span>' : '<span class="chip bad"><span class="dot"></span>새 알림</span>') + '</td>' +
        '<td>' + (n.read ? '' : '<button class="btn btn-line btn-sm" data-act="read" data-id="' + n.id + '">확인</button>') + '</td></tr>';
    }).join('') : '<tr><td colspan="6" style="text-align:center;color:#9B9BA5;padding:28px">해당 알림이 없습니다.</td></tr>';
    h += '</tbody></table></div></div>';
    h += '<div class="inline-note">이 로그는 데모에서 즉시 생성됩니다. 실제 운영에서는 슬랙 DM과 대표 메일로도 동시에 발송됩니다.</div>';
    return h;
  }

  /* ---------------- render: view ---------------- */
  function renderView() {
    var v = state.session.view;
    var html = '';
    if (v === 'routine') html = vRoutine();
    else if (v === 'class') html = vClass();
    else if (v === 'performance') html = vPerf();
    else if (v === 'members') html = vMembers();
    else if (v === 'notices') html = vNotices();
    else html = vDashboard();
    $('#main').innerHTML = html;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function renderDrawer() {
    var ids = scopeIds();
    var list = noticesIn(ids).slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); }).slice(0, 8);
    var n = unreadCount();
    $('#drawerRoot').innerHTML =
      '<div class="drawer' + (ui.drawerOpen ? ' open' : '') + '" id="drawer"><div class="drawer-in" role="dialog" aria-label="알림">' +
      '<div class="dr-h"><span style="font-size:15px">🔔</span><span class="t">대표 알림</span>' +
      '<span class="chip ' + (n ? 'bad' : '') + '">' + n + '건 새 알림</span>' +
      '<button class="m-x" data-act="closeDrawer" aria-label="닫기">✕</button></div>' +
      '<div class="dr-list">' + (list.length ? list.map(function (x) { return noticeRow(x, { action: true }); }).join('')
        : '<div class="empty" style="padding:24px 0;text-align:center;color:#9B9BA5;font-size:12px">알림이 없습니다.</div>') + '</div>' +
      '<div class="dr-f"><button class="btn btn-line btn-sm" data-act="readall">모두 확인</button>' +
      '<button class="btn btn-dark btn-sm" style="margin-left:auto" data-act="view" data-view="notices">전체 로그</button></div>' +
      '</div></div>';
  }

  function render() {
    renderBar();
    renderSide();
    renderView();
    renderDrawer();
    save();
  }

  /* ---------------- toast ---------------- */
  function toast(msg, kind) {
    var root = $('#toastRoot');
    var el = document.createElement('div');
    el.className = 'toast' + (kind === 'bad' ? ' bad' : '');
    el.innerHTML = '<span class="tic">' + (kind === 'bad' ? '!' : '✓') + '</span><span>' + esc(msg) + '</span>';
    root.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; el.style.transition = 'all .25s'; }, 2600);
    setTimeout(function () { el.remove(); }, 3000);
  }

  /* ---------------- modal ---------------- */
  function openModal(html, cls) {
    $('#modalRoot').innerHTML = '<div class="modal" id="modal"><div class="modal-card ' + (cls || '') + '" role="dialog" aria-modal="true">' + html + '</div></div>';
  }
  function closeModal() { $('#modalRoot').innerHTML = ''; }
  function modalHead(title, sub) {
    return '<div class="m-h"><div><h3>' + title + '</h3>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><button class="m-x" data-act="closeModal" aria-label="닫기">✕</button></div>';
  }

  /* ---------------- plan / content / analysis forms ---------------- */
  function openPlanModal(day) {
    var c = primaryCompany();
    var d = day || (new Date().getDay() === 4 ? 'thu' : 'mon');
    openModal(modalHead('기획본 제출', esc(c.name) + ' · ' + c.week + '주차 · 제출하면 바로 목록에 올라갑니다') +
      '<form data-form="plan">' +
      '<div class="frow"><div class="field"><span>주차</span><select class="inp" name="week">' +
      LECTURES.map(function (L) { return '<option value="' + L.week + '"' + (L.week === c.week ? ' selected' : '') + '>' + L.week + '주차</option>'; }).join('') +
      '</select></div><div class="field"><span>요일</span><select class="inp" name="day">' +
      '<option value="mon"' + (d === 'mon' ? ' selected' : '') + '>월요일</option><option value="thu"' + (d === 'thu' ? ' selected' : '') + '>목요일</option></select></div></div>' +
      '<div class="field"><span>콘텐츠 제목</span><input class="inp" name="title" placeholder="예: 새벽 경매 3부작 ① — 이 상자는 안 삽니다" required></div>' +
      '<div class="field"><span>3초 후킹 카피 (첫 자막)</span><input class="inp" name="hook" placeholder="새벽 4시 경매장. 이 상자는 우리가 아예 안 삽니다." required></div>' +
      '<div class="field"><span>본문 구성 (컷 흐름)</span><textarea class="inp" name="body" placeholder="경매장 입구 2초 → 상자 개방 3초 → 등급 판별 3컷 → 기준 2가지 자막" required></textarea></div>' +
      '<div class="field"><span>CTA (마지막 3초 · 고정 댓글)</span><input class="inp" name="cta" placeholder="댓글에 &quot;새벽&quot; 남기면 견적 양식 보내드립니다" required></div>' +
      '<div class="field"><span>작성자</span><input class="inp" name="author" value="' + esc(state.session.role === 'staff' ? '김민지' : state.session.role === 'creator' ? '사은 스텝' : '김민지') + '" readonly></div>' +
      '<div class="m-f"><span class="left" style="font-size:10.5px;color:#9B9BA5">제출 후 익일 08:00에 AI 1차 피드백이 자동 도착합니다.</span>' +
      '<button class="btn btn-ghost" type="button" data-act="closeModal">취소</button>' +
      '<button class="btn btn-acc" type="submit">기획본 제출</button></div></form>');
  }

  function openContentModal() {
    var c = primaryCompany();
    openModal(modalHead('새 콘텐츠 성과 등록', esc(c.name) + ' · 업로드한 콘텐츠의 조회·문의·매출을 등록합니다') +
      '<form data-form="content">' +
      '<div class="field"><span>콘텐츠 제목</span><input class="inp" name="title" placeholder="예: 새벽 4시 경매, 급식 식자재는 여기서 갈립니다" required></div>' +
      '<div class="field"><span>주제 (한 줄)</span><input class="inp" name="topic" placeholder="수산 · 새벽 경매" required></div>' +
      '<div class="frow"><div class="field"><span>업로드일</span><input class="inp" name="uploadedAt" type="date" value="' + todayYmd() + '" required></div>' +
      '<div class="field"><span>조회수</span><input class="inp" name="views" type="number" min="0" placeholder="128400" required></div></div>' +
      '<div class="frow-3"><div class="field"><span>전주 대비 성장(%)</span><input class="inp" name="growth" type="number" placeholder="312" required></div>' +
      '<div class="field"><span>유입 문의</span><input class="inp" name="inquiries" type="number" min="0" placeholder="14" required></div>' +
      '<div class="field"><span>발생 매출(원)</span><input class="inp" name="revenue" type="number" min="0" placeholder="3200000" required></div></div>' +
      '<div class="m-f"><span class="left" style="font-size:10.5px;color:#9B9BA5">등록하면 대시보드 KPI와 성장 추이에 즉시 반영됩니다.</span>' +
      '<button class="btn btn-ghost" type="button" data-act="closeModal">취소</button>' +
      '<button class="btn btn-acc" type="submit">성과 등록</button></div></form>');
  }

  function openAnalysisModal() {
    var c = primaryCompany();
    openModal(modalHead('떡상 콘텐츠 분석본 등록', esc(c.name) + ' · 하루 1건, 스트릭이 적립됩니다') +
      '<form data-form="analysis">' +
      '<div class="field"><span>콘텐츠 링크</span><input class="inp" name="url" placeholder="https://www.instagram.com/reel/…" required></div>' +
      '<div class="frow"><div class="field"><span>조회수</span><input class="inp" name="views" type="number" min="0" required></div>' +
      '<div class="field"><span>벤치마킹 포인트 (1줄)</span><input class="inp" name="point" placeholder="첫 컷이 손 클로즈업 + 숫자 자막" required></div></div>' +
      '<div class="m-f"><button class="btn btn-ghost" type="button" data-act="closeModal">취소</button>' +
      '<button class="btn btn-acc" type="submit">분석본 제출</button></div></form>');
  }

  /* ---------------- quiz ---------------- */
  function openQuiz(week, cid) {
    var company = cid || scopeIds()[0];
    ui.quiz = { week: week, companyId: company, answers: {}, result: null };
    renderQuiz();
  }
  function renderQuiz() {
    var q = ui.quiz; if (!q) return;
    var L = lectureOf(q.week);
    var answered = Object.keys(q.answers || {}).length;
    var body = '';
    if (q.result) {
      if (q.result.ok) {
        body = '<div class="q-res ok"><div class="big">🎉</div><h4>' + q.week + '주차 테스트 통과 — ' + q.result.total + '/' + q.result.total + '</h4>' +
          '<p>' + (q.week + 1 <= 4 ? (q.week + 1) + '주차 강의 잠금이 해제되었습니다.' : '4주차까지 모두 통과했습니다. 수료 조건을 충족했습니다.') + '</p>' +
          '<div class="unlocked">✓ ' + (q.week + 1) + '주차 강의 즉시 열림</div></div>';
      } else if (q.result.skipped) {
        body = '<div class="q-res bad"><div class="big">⏱</div><h4>오늘 퀴즈 미응시로 기록되었습니다</h4>' +
          '<p>대표 화면의 알림 로그에 즉시 기록되었습니다. 벨 배지와 알림 드로어를 확인해 보세요.</p>' +
          '<div class="notified">🚨 대표 알림 발생 · 직원 ' + esc(q.result.member) + ' · ' + q.week + '주차 테스트 미응시</div></div>';
      } else {
        body = '<div class="q-res bad"><div class="big">✕</div><h4>아직 통과하지 못했습니다 — ' + q.result.correct + '/' + q.result.total + '</h4>' +
          '<p>' + esc(q.result.why || '') + '</p>' +
          '<div class="notified">🚨 대표 알림 전송됨 · ' + esc(q.result.member) + ' · ' + q.week + '주차 테스트 실패 (' + q.result.correct + '/' + q.result.total + ')</div></div>';
      }
    } else {
      body = L.quiz.map(function (qq, qi) {
        return '<div class="q-block"><div class="q-t"><span class="qn">Q' + (qi + 1) + '</span>' + esc(qq.q) + '</div><div class="q-opts">' +
          qq.opts.map(function (op, oi) {
            var on = q.answers[qi] === oi;
            return '<button class="q-opt' + (on ? ' on' : '') + '" data-act="qopt" data-qi="' + qi + '" data-oi="' + oi + '"><span class="q-key">' + 'ABCD'[oi] + '</span><span>' + esc(op) + '</span></button>';
          }).join('') + '</div></div>';
      }).join('');
    }

    var foot;
    if (!q.result) {
      foot = '<div class="m-f"><button class="btn btn-ghost left" data-act="skip" data-week="' + q.week + '">오늘 퀴즈 미응시로 기록</button>' +
        '<button class="btn btn-ghost" data-act="closeModal">닫기</button>' +
        '<button class="btn btn-acc" data-act="qsubmit"' + (answered < L.quiz.length ? ' disabled' : '') + '>제출하고 다음 주차 열기</button></div>';
    } else if (q.result.ok) {
      foot = '<div class="m-f"><button class="btn btn-ghost" data-act="closeModal">닫기</button>' +
        '<button class="btn btn-dark" data-act="openNextWeek" data-week="' + q.week + '">' + Math.min(q.week + 1, 4) + '주차 강의 열기 →</button></div>';
    } else {
      foot = '<div class="m-f"><button class="btn btn-ghost" data-act="closeModal">닫기</button>' +
        '<button class="btn btn-acc" data-act="qretry">다시 응시</button></div>';
    }

    openModal(
      modalHead('WEEK ' + q.week + ' 테스트 · ' + esc(companyById(q.companyId).name),
        '3문항을 모두 맞히면 ' + (q.week + 1) + '주차 강의가 즉시 열립니다. 틀리면 대표 알림이 발생합니다.') +
      '<div class="m-b quiz">' +
      '<div class="q-prog">' + L.quiz.map(function (_, i) { return '<i class="' + (q.answers[i] != null ? 'on' : '') + '"></i>'; }).join('') + '</div>' +
      body + '</div>' + foot, 'quiz');
  }

  function submitQuiz() {
    var q = ui.quiz; if (!q || q.result) return;
    var L = lectureOf(q.week);
    var correct = 0, firstWrong = null;
    L.quiz.forEach(function (qq, i) {
      if (q.answers[i] === qq.a) correct++;
      else if (firstWrong === null) firstWrong = qq.why;
    });
    var member = state.session.role === 'staff' ? '김민지' : (state.session.role === 'owner' ? '홍윤태' : state.session.role === 'creator' ? '사은 스텝' : '김사은');
    var total = L.quiz.length;
    if (correct === total) {
      state.unlocks[q.companyId] = Math.max(state.unlocks[q.companyId] || 1, Math.min(4, q.week + 1));
      q.result = { ok: true, correct: correct, total: total };
      toast(q.week + '주차 테스트 통과 — ' + Math.min(q.week + 1, 4) + '주차 잠금 해제!');
      render(); renderQuiz();
      return;
    }
    q.result = { ok: false, correct: correct, total: total, why: firstWrong, member: member };
    addNotice({
      companyId: q.companyId, type: 'quiz_fail',
      text: member + ' · ' + q.week + '주차 테스트 실패 (' + correct + '/' + total + ')',
      member: member
    });
    toast('대표 알림이 발생했습니다 · 벨 배지를 확인하세요', 'bad');
    render(); renderQuiz();
  }

  function skipQuiz(week) {
    var cid = scopeIds()[0];
    var member = state.session.role === 'staff' ? '김민지' : '김사은';
    addNotice({ companyId: cid, type: 'quiz_skip', text: member + ' · ' + week + '주차 테스트 미응시 (오늘)', member: member });
    ui.quiz = { week: week, companyId: cid, answers: {}, result: { skipped: true, member: member } };
    toast('미응시로 기록 · 대표 알림 발생', 'bad');
    render(); renderQuiz();
  }

  /* ---------------- invite ---------------- */
  function inviteLink(c) {
    return 'https://achiever2520.github.io/sns-teamlead-subscription/portal/?join=' + c.code;
  }
  function copyText(t) {
    var done = function () { toast('초대 링크를 복사했습니다'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(done).catch(function () { fallbackCopy(t); });
    } else fallbackCopy(t);
  }
  function fallbackCopy(t) {
    try {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      toast('초대 링크를 복사했습니다');
    } catch (e) { toast(t); }
  }
  function openInvite(cid, fromLink) {
    ui.invite = { companyId: cid, step: fromLink ? 'join' : 'code', fromLink: !!fromLink };
    renderInvite();
  }
  function renderInvite() {
    var inv = ui.invite; if (!inv) return;
    var c = companyById(inv.companyId);
    var head = modalHead('초대 링크로 직원 가입', esc(c.name) + ' · 회사 코드 ' + c.code + ' 가 포함된 링크입니다');
    if (inv.step === 'code') {
      openModal(head + '<div class="m-b">' +
        '<div class="assign-p" style="margin-bottom:12px">' + inviteLink(c) + '</div>' +
        '<div class="mem-head"><span class="code">회사 코드 ' + c.code + '</span><span class="chip">' + c.week + '주차</span>' +
        '<span class="chip">' + esc(c.plan) + '</span></div>' +
        '<div class="inline-note">직원이 이 링크로 들어오면 회사 코드가 자동 입력되고, 이름·팀만 넣으면 가입이 끝납니다.</div>' +
        '<div class="m-f"><button class="btn btn-ghost" data-act="closeModal">닫기</button>' +
        '<button class="btn btn-line" data-act="copy" data-id="' + c.id + '">초대 링크 복사</button>' +
        '<button class="btn btn-acc" data-act="inviteJoin" data-id="' + c.id + '">모의 직원 초대 가입 체험</button></div></div>');
    } else if (inv.step === 'join') {
      openModal(head + '<div class="m-b"><div class="join">' +
        '<div class="join-brand"><span class="ccard-em">' + c.emoji + '</span><div><h4>' + esc(c.name) + ' 실행 포털</h4>' +
        '<p>초대 링크로 접속했습니다 · 담당 스텝: 사은 스텝</p></div><span class="jcode">' + c.code + '</span></div>' +
        '<form data-form="join"><input type="hidden" name="companyId" value="' + c.id + '">' +
        '<div class="frow"><div class="field"><span>이름</span><input class="inp" name="name" value="김하늘" required></div>' +
        '<div class="field"><span>이메일</span><input class="inp" name="email" value="hn.kim@' + (c.id === 'mare' ? 'marefoods.kr' : c.id === 'building' ? '33realty.kr' : 'aimee.kr') + '" required></div></div>' +
        '<div class="field"><span>팀</span><select class="inp" name="team"><option>마케팅팀</option><option>영업팀</option><option>디자인</option><option>현장팀</option></select></div>' +
        '<button class="btn btn-acc" type="submit" style="width:100%">가입 완료하고 입장</button></form>' +
        '<div class="inline-note">데모: 가입하면 멤버 목록에 실제로 추가되고 대표 알림에 기록됩니다.</div></div></div>');
    } else {
      openModal(head + '<div class="m-b"><div class="q-res ok"><div class="big">✓</div>' +
        '<h4>' + esc(inv.name || '김하늘') + ' 님이 ' + esc(c.name) + '에 가입했습니다</h4>' +
        '<p>' + esc(inv.team || '마케팅팀') + ' · 초대 링크 가입 · 멤버 목록에 추가되었습니다.</p>' +
        '<div class="unlocked">✓ 대표 알림에도 기록됨</div></div>' +
        '<div class="m-f"><button class="btn btn-ghost" data-act="closeModal">닫기</button>' +
        '<button class="btn btn-dark" data-act="view" data-view="members">멤버 목록에서 확인 →</button></div></div>');
    }
  }

  /* ---------------- reset ---------------- */
  function confirmReset() {
    openModal(modalHead('데모 데이터 초기화', '이 브라우저에 저장된 데모 기록이 모두 지워집니다') +
      '<div class="m-b"><div class="assign-p">기획본·성과·멤버·알림 기록이 처음 상태로 돌아갑니다. 실제 고객 데이터는 없습니다.</div></div>' +
      '<div class="m-f"><button class="btn btn-ghost" data-act="closeModal">취소</button>' +
      '<button class="btn btn-acc" data-act="doReset">초기화</button></div>');
  }

  /* ---------------- content detail ---------------- */
  function openContentDetail(id) {
    var c = state.contents.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    var co = companyById(c.companyId);
    openModal(modalHead(esc(c.title), co.name + ' · ' + fmtDay(c.uploadedAt) + ' 업로드 · ' + c.topic) +
      '<div class="m-b"><div style="display:grid;grid-template-columns:170px 1fr;gap:16px">' +
      '<div class="thumb" style="border-radius:12px;background:linear-gradient(165deg,' + c.grad[0] + ',' + c.grad[1] + ')">' +
      '<span class="thumb-em">' + c.emoji + '</span><span class="thumb-grow">+' + c.growth + '%</span>' +
      '<div class="thumb-topic">' + esc(c.topic) + '</div><div class="thumb-title">' + esc(c.title) + '</div></div>' +
      '<div><div class="kpi" style="border:0;padding:0"><div class="kpi-l">조회수</div><div class="kpi-v">' + nf(c.views) + '<small>회</small></div>' +
      '<div class="kpi-d"><span class="up">▲ ' + c.growth + '%</span> 전주 대비</div></div>' +
      '<div class="kpi" style="border:0;padding:12px 0 0"><div class="kpi-l">유입 문의 · 발생 매출</div>' +
      '<div class="kpi-v">' + nf(c.inquiries) + '<small>건</small> <span style="font-size:16px;color:#5B5B63">/ ' + won(c.revenue) + '</span></div></div></div></div>' +
      '<div class="inline-note" style="margin-top:14px">이 성과는 다음 주 기획본의 근거로 쓰입니다. 떡상 분석본에 "왜 떴는지" 한 줄을 남겨 두세요.</div></div>' +
      '<div class="m-f"><button class="btn btn-ghost" data-act="closeModal">닫기</button>' +
      '<button class="btn btn-dark" data-act="openanalysis">떡상 분석에 기록</button></div>');
  }

  /* ---------------- actions ---------------- */
  function setRole(r) {
    state.session.role = r;
    if (r === 'admin') state.session.scope = 'all';
    else if (r === 'creator') state.session.scope = 'mare';
    else state.session.scope = 'mare';
    var allowed = allowedNav().map(function (n) { return n.id; });
    if (allowed.indexOf(state.session.view) < 0) state.session.view = 'dashboard';
    render();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) {
      if (e.target.classList && e.target.classList.contains('modal')) closeModal();
      var dr = e.target.closest ? e.target.closest('#drawer') : null;
      if (e.target.id === 'drawer') closeDrawer();
      return;
    }
    var act = t.dataset.act, id = t.dataset.id;
    switch (act) {
      case 'role': setRole(t.dataset.role); break;
      case 'view':
        if (t.dataset.view) { state.session.view = t.dataset.view; closeDrawer(); closeModal(); render(); }
        else { closeModal(); }
        break;
      case 'scope':
        state.session.scope = t.dataset.scope;
        if (state.session.role !== 'admin') state.session.role = 'creator';
        ui.classCompany = null;
        render(); break;
      case 'classco': ui.classCompany = id; render(); break;
      case 'week': {
        var wcid = ui.classCompany && scopeIds().indexOf(ui.classCompany) >= 0 ? ui.classCompany : scopeIds()[0];
        ui.openWeek = ui.openWeek || {};
        ui.openWeek[wcid] = Number(t.dataset.week);
        render();
        break;
      }
      case 'sort': ui.sort = t.dataset.sort; render(); break;
      case 'nfilter': ui.noticeFilter = t.dataset.f; render(); break;
      case 'read':
        state.notices.forEach(function (n) { if (n.id === id) n.read = true; });
        render(); break;
      case 'readall':
        noticesIn(scopeIds()).forEach(function (n) { n.read = true; });
        toast('알림을 모두 확인했습니다'); render(); break;
      case 'openplan': openPlanModal(t.dataset.day); break;
      case 'opencontent': openContentModal(); break;
      case 'openanalysis': openAnalysisModal(); break;
      case 'openperf': openContentDetail(id); break;
      case 'closeModal': closeModal(); break;
      case 'copy': copyText(inviteLink(companyById(id))); break;
      case 'invite': openInvite(id); break;
      case 'inviteJoin': ui.invite = { companyId: id, step: 'join' }; renderInvite(); break;
      case 'reset': confirmReset(); break;
      case 'doReset':
        try { localStorage.removeItem(LS_KEY); } catch (err) {}
        state = seed(); ui.classCompany = null; ui.quiz = null; ui.invite = null;
        closeModal(); render(); toast('데모 데이터를 초기화했습니다'); break;
      case 'review': {
        var pid = id;
        ui.reviewing = pid; render();
        setTimeout(function () {
          var p = state.plans.filter(function (x) { return x.id === pid; })[0];
          if (p) { p.feedback = reviewPlan(p); p.status = 'feedback'; if (p.pipeline === 'plan') p.pipeline = 'ai'; }
          ui.reviewing = null;
          toast('익일 AI 피드백이 도착했습니다');
          render();
        }, 850);
        break;
      }
      case 'advance': {
        var pl = state.plans.filter(function (x) { return x.id === id; })[0];
        if (pl) {
          var i = STAGES.findIndex(function (s) { return s.k === pl.pipeline; });
          var nx = STAGES[i + 1];
          if (nx) {
            pl.pipeline = nx.k;
            if (nx.k === 'uploaded') { pl.status = 'uploaded'; toast('업로드 완료 · 성과 등록에서 조회수를 입력하세요'); }
            else toast('"' + pl.title.slice(0, 18) + '…" → ' + nx.t + ' 단계로 이동');
            render();
          }
        }
        break;
      }
      case 'quiz': openQuiz(Number(t.dataset.week), (ui.classCompany && scopeIds().indexOf(ui.classCompany) >= 0 ? ui.classCompany : scopeIds()[0])); break;
      case 'qopt':
        if (ui.quiz && !ui.quiz.result) {
          ui.quiz.answers[t.dataset.qi] = Number(t.dataset.oi);
          renderQuiz();
        }
        break;
      case 'qsubmit': submitQuiz(); break;
      case 'qretry': ui.quiz.answers = {}; ui.quiz.result = null; renderQuiz(); break;
      case 'skip': skipQuiz(Number(t.dataset.week)); break;
      case 'openNextWeek': {
        var wk = Math.min(Number(t.dataset.week) + 1, 4);
        ui.openWeek = ui.openWeek || {};
        ui.openWeek[ui.quiz ? ui.quiz.companyId : scopeIds()[0]] = wk;
        closeModal(); state.session.view = 'class'; render();
        break;
      }
      case 'closeDrawer': closeDrawer(); break;
      case 'openDrawer': ui.drawerOpen = true; renderDrawer(); break;
      default: break;
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target.id === 'scopeSel') {
      state.session.scope = e.target.value;
      ui.classCompany = null;
      render();
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target.closest('form[data-form]');
    if (!f) return;
    e.preventDefault();
    var kind = f.dataset.form, fd = new FormData(f), c = primaryCompany();
    if (kind === 'plan') {
      var title = (fd.get('title') || '').trim(), hook = (fd.get('hook') || '').trim(), body = (fd.get('body') || '').trim(), cta = (fd.get('cta') || '').trim();
      if (!title || !hook || !body || !cta) return;
      state.plans.unshift({
        id: uid('p'), companyId: c.id, week: Number(fd.get('week')), day: fd.get('day'),
        title: title, hook: hook, body: body, cta: cta, author: fd.get('author') || '김민지',
        createdAt: new Date().toISOString(), pipeline: 'plan', status: 'submitted', feedback: null
      });
      closeModal(); state.session.view = 'routine'; render();
      toast('기획본이 제출되었습니다 · 익일 08:00 AI 피드백 예정');
    } else if (kind === 'content') {
      var ttl = (fd.get('title') || '').trim();
      if (!ttl) return;
      var palettes = [['#0E5A4E', '#06231F'], ['#1F3557', '#0A1320'], ['#6E3358', '#24101D'], ['#2A2A31', '#0A0A0C'], ['#7A3E2A', '#26100A']];
      var pal = palettes[state.contents.length % palettes.length];
      state.contents.unshift({
        id: uid('c'), companyId: c.id, emoji: c.emoji, topic: (fd.get('topic') || '콘텐츠'),
        grad: pal, title: ttl, uploadedAt: new Date(fd.get('uploadedAt') + 'T10:00:00').toISOString(),
        views: Number(fd.get('views') || 0), growth: Number(fd.get('growth') || 0),
        inquiries: Number(fd.get('inquiries') || 0), revenue: Number(fd.get('revenue') || 0)
      });
      closeModal(); state.session.view = 'performance'; render();
      toast('성과가 등록되었습니다 · KPI에 반영');
    } else if (kind === 'analysis') {
      var pt = (fd.get('point') || '').trim();
      if (!pt) return;
      state.analyses.unshift({
        id: uid('a'), companyId: c.id, url: (fd.get('url') || '').trim(), views: Number(fd.get('views') || 0),
        point: pt, author: state.session.role === 'staff' ? '김민지' : '사은 스텝', date: todayYmd()
      });
      render(); toast('분석본 제출 완료 · 스트릭 적립 🔥');
    } else if (kind === 'one') {
      var oid = fd.get('id');
      state.onetoone.forEach(function (o) {
        if (o.id === oid) { o.memo = (fd.get('memo') || '').trim(); o.done = !!fd.get('done'); }
      });
      render(); toast('1:1 예약 · 점검 메모를 저장했습니다');
    } else if (kind === 'assign') {
      var text = (fd.get('text') || '').trim();
      var link = (fd.get('link') || '').trim();
      var wk = Number(fd.get('week'));
      var aid = fd.get('id');
      var author = state.session.role === 'staff' ? '김민지' : state.session.role === 'creator' ? '사은 스텝' : '김민지';
      if (!text) { toast('과제 내용을 입력해 주세요', 'bad'); return; }
      var fb = reviewAssignment(wk, text, link);
      if (aid) {
        state.assignments.forEach(function (a) {
          if (a.id === aid) { a.text = text; a.link = link; a.feedback = fb; a.at = new Date().toISOString(); }
        });
        toast('수정본이 제출되었습니다 · AI 피드백 갱신');
      } else {
        state.assignments.push({ id: uid('as'), companyId: c.id, week: wk, author: author, text: text, link: link, at: new Date().toISOString(), feedback: fb });
        toast('과제 제출 완료 · AI 피드백 도착');
      }
      render();
    } else if (kind === 'join') {
      var name = (fd.get('name') || '').trim(), email = (fd.get('email') || '').trim(), team = fd.get('team');
      if (!name) { toast('이름을 입력해 주세요', 'bad'); return; }
      var cid = fd.get('companyId');
      state.members.push({ id: uid('m'), name: name, role: 'staff', companyId: cid, team: team, email: email, joinedAt: todayYmd() });
      addNotice({ companyId: cid, type: 'join', text: name + ' 님이 초대 링크로 가입했습니다 · ' + team, member: name });
      ui.invite = { companyId: cid, step: 'done', name: name, team: team };
      toast(name + ' 님이 ' + companyById(cid).name + '에 가입했습니다');
      render(); renderInvite();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeModal(); closeDrawer(); }
  });

  function closeDrawer() {
    ui.drawerOpen = false;
    var d = $('#drawer');
    if (d) d.classList.remove('open');
  }

  window.addEventListener('click', function (e) {
    if (e.target.id === 'drawer') closeDrawer();
  });

  /* ---------------- init ---------------- */
  function init() {
    syncLateNotices();
    var params = new URLSearchParams(location.search);
    var code = params.get('join');
    render();
    if (code) {
      var c = COMPANIES.filter(function (x) { return x.code === code; })[0];
      if (c) { toast('초대 링크로 접속했습니다 · ' + c.name); openInvite(c.id, true); }
    }
  }

  /* expose for tests */
  window.SFLIP = { state: function () { return state; }, render: render };

  init();
})();
