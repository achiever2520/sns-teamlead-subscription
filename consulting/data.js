/* ============================================================
   data.js — S-FLIP 1:1 컨설팅 포털 데모 데이터
   · 12주 커리큘럼 + 수강생 6명 시드
   · 날짜는 접속 시점(오늘)을 기준으로 계산되어 항상 '지금'처럼 보입니다.
   · 실제 서비스에서는 이 파일이 API(MUSE 분석 · 과제 DB · 알림톡/이메일) 응답으로 대체됩니다.
   ============================================================ */

/* ---------- 날짜 유틸 ---------- */
const DAY_MS = 86400000;
function d0(x){ const d = new Date(x); d.setHours(0,0,0,0); return d; }
function today0(){ return d0(new Date()); }
function addDays(base, n){ const d = new Date(base); d.setDate(d.getDate()+n); return d; }
function ymd(d){ const p=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`; }
function parseYmd(s){ const [y,m,dd]=s.split('-').map(Number); return new Date(y,m-1,dd); }
const WD_KO = ['일','월','화','수','목','금','토'];
function mdLabel(d){ return `${d.getMonth()+1}/${d.getDate()}`; }
function mdwLabel(d){ return `${mdLabel(d)}(${WD_KO[d.getDay()]})`; }

/* ---------- 12주 커리큘럼 ---------- */
const CURRICULUM = [
  {
    n:1, tag:'진단', title:'포지셔닝 · 계정 진단',
    files:[{k:'pdf',name:'W01_포지셔닝과_계정진단.pdf',meta:'PDF · 18p'},{k:'ppt',name:'W01_슬라이드_32p.pptx',meta:'PPT · 32장'}],
    sum:'내 계정이 "누구에게 무엇을 파는지" 한 문장으로 정의하고, 프로필·피드 상단·하이라이트 세 곳에서 같은 문장이 보이게 맞춥니다. 겉포장이 아니라 누가 저장할 콘텐츠인지를 먼저 정하는 주차입니다.',
    chk:['포지셔닝 한 문장 확정','벤치마킹 계정 3개 분석','프로필 3종(사진·이름·소개) 정리','피드 상단 9칸 콘셉트 확정'],
    task:'포지셔닝 한 문장 + 벤치마킹 계정 3개 링크를 제출해 주세요.',
    cs:['한 문장 포지셔닝 확정 — "취향은 있는데 방향을 모르는 2030 직장인"으로 좁힘.','벤치마킹 3계정 중 저장률 상위 1개의 피드 구조를 상단 9칸에 이식.','다음 주까지 프로필 소개문 3안 중 1안 확정, 링크 동선까지 연결.']
  },
  {
    n:2, tag:'수익동선', title:'수익 동선 — 프로필 링크 · 폼 · 톡방',
    files:[{k:'pdf',name:'W02_수익동선_설계.pdf',meta:'PDF · 21p'},{k:'xls',name:'W02_링크동선_체크리스트.xlsx',meta:'XLSX'}],
    sum:'팔로워를 모으는 것과 돈이 되는 동선을 만드는 것은 별개입니다. 프로필 링크 하나로 구글폼 신청 → 오픈채팅 입장 → 상담까지 이어지는 3단 동선을 실제로 개설합니다.',
    chk:['구글폼 신청서 개설','프로필 링크 1개로 통합','오픈채팅방 개설','자동응답·인사 문구 세팅'],
    task:'프로필 링크 URL + 신청 폼 URL + 오픈채팅 링크를 제출해 주세요.',
    cs:['링크 4개를 프로필 1개로 통합 — 1차 이탈 지점 제거.','폼 제목을 "신청"이 아니라 "무료 진단 받기"로 바꿔 응답률 2배 확인.','오픈채팅 입장 인사 문구에 3줄 규칙 적용, 다음 주까지 자동응답 정리.']
  },
  {
    n:3, tag:'후킹', title:'후킹 3줄 — 후 · 신 · 씨',
    files:[{k:'pdf',name:'W03_후킹3줄_구조.pdf',meta:'PDF · 24p'},{k:'ppt',name:'W03_예시_20선.pptx',meta:'PPT · 20장'}],
    sum:'첫 3줄에서 독자의 속마음을 대신 말해주고, 중반에 정보·신뢰, 마지막에 댓글 CTA 하나만 남깁니다. 훅이 약하면 나머지 100줄은 읽히지 않습니다.',
    chk:['훅 20개 카피 라이팅','내 콘텐츠 훅 3개 교체','정보·신뢰 파트 재배치','CTA 1개로 축소'],
    task:'이번 주 업로드 3개 중 1개를 골라 "전 / 후" 훅을 비교해 제출해 주세요.',
    cs:['훅 첫 줄을 질문형에서 "속마음 대신 말해주기"로 교체.','정보 파트가 8줄로 길어 저장 전환이 떨어지던 부분을 3줄로 압축.','다음 주까지 CTA는 댓글 하나, 링크는 프로필로만.']
  },
  {
    n:4, tag:'캘린더', title:'콘텐츠 캘린더 · 주간 루틴',
    files:[{k:'pdf',name:'W04_주간_콘텐츠캘린더.pdf',meta:'PDF · 16p'},{k:'xls',name:'W04_4주_캘린더_템플릿.xlsx',meta:'XLSX'}],
    sum:'매일 쓰는 사람이 이깁니다. 다만 매일 "무엇을 쓸지" 고민하지 않도록, 4주치 주제를 미리 뽑아 두고 요일별 업로드 슬롯을 고정합니다.',
    chk:['4주 주제 20개 뽑기','요일별 업로드 슬롯 고정','촬영·작성 요일 분리','주간 회고 30분 루틴'],
    task:'4주 캘린더 표를 채워서 파일명 또는 링크로 제출해 주세요.',
    cs:['주제 20개 중 실제로 쓰는 12개로 압축 — 재탕 없이 돌려쓰는 구조로.','월·수·금 업로드 슬롯 고정, 일요일 저녁 30분 회고 루틴 합의.','다음 주까지 스레드 3개·릴스 1개를 슬롯에 맞춰 발행.']
  },
  {
    n:5, tag:'릴스', title:'릴스 기획 · 촬영 · 편집',
    files:[{k:'pdf',name:'W05_릴스_기획촬영편집.pdf',meta:'PDF · 28p'},{k:'ppt',name:'W05_컷예시_12컷.pptx',meta:'PPT · 12장'}],
    sum:'조회수는 편집이 아니라 첫 1.5초에서 갈립니다. 촬영 전에 첫 컷·자막·마지막 CTA를 정해두고, 12컷 이내로 끊는 편집 규칙을 만듭니다.',
    chk:['릴스 3편 콘티 작성','첫 1.5초 훅 3안','자막 템플릿 1종 고정','12컷 편집 규칙 적용'],
    task:'이번 주 릴스 1편 링크 + 콘티 이미지를 제출해 주세요.',
    cs:['첫 컷을 인사말에서 결과 화면으로 바꿔 3초 이탈률 개선.','자막을 2줄 이내로 제한, 컷 수 18컷 → 11컷.','다음 주까지 같은 포맷으로 2편 더 찍어 반복 검증.']
  },
  {
    n:6, tag:'스레드', title:'스레드 확산 구조',
    files:[{k:'pdf',name:'W06_스레드_확산구조.pdf',meta:'PDF · 22p'}],
    sum:'스레드는 "정보"보다 "공감 + 경험"이 확산됩니다. 한 개의 긴 글을 3~5개 연속 글로 쪼개는 구조와, 댓글을 다시 콘텐츠로 쓰는 방법을 다룹니다.',
    chk:['연속글 3편 구조 실습','댓글 → 콘텐츠 전환 1건','프로필 방문 유도 문장','주 3회 발행 고정'],
    task:'스레드 3편을 발행하고 가장 반응 좋은 1편의 지표를 제출해 주세요.',
    cs:['긴 글 1편을 4개 연속글로 분해 — 완독률 상승 확인.','댓글 12개 중 3개를 다음 콘텐츠 소재로 전환.','다음 주까지 주 3회 발행 유지 + 프로필 유도 문장 고정.']
  },
  {
    n:7, tag:'전환', title:'저장 · 공유 전환 설계',
    files:[{k:'pdf',name:'W07_저장공유_전환설계.pdf',meta:'PDF · 19p'}],
    sum:'팔로우보다 저장이 계정을 키웁니다. 저장하고 싶은 형태(체크리스트·표·문장)로 콘텐츠를 재가공하는 법과, 저장을 부르는 마지막 한 줄을 설계합니다.',
    chk:['저장형 콘텐츠 2개 제작','마지막 한 줄 저장 유도','캐러셀·표 템플릿 제작','저장수 3% 목표 세팅'],
    task:'저장수가 가장 높았던 콘텐츠의 스크린샷과 저장수를 제출해 주세요.',
    cs:['체크리스트형 카드 2종 제작, 저장률 1.1% → 2.7%.','마지막 줄을 "저장해두고 하나씩 해보세요"로 통일.','다음 주까지 저장 3% 목표로 카드 3종 추가 제작.']
  },
  {
    n:8, tag:'퍼널', title:'DM · 오픈채팅 전환 퍼널',
    files:[{k:'pdf',name:'W08_DM_톡방_퍼널.pdf',meta:'PDF · 25p'}],
    sum:'댓글 → DM → 톡방 → 상담으로 이어지는 대화 스크립트를 만듭니다. 첫 답장 3줄, 질문 3개, 상담 제안 1개로 고정해 매번 같은 결과가 나오게 합니다.',
    chk:['첫 답장 3줄 스크립트','질문 3개 고정','상담 제안 문구 작성','DM 응답 시간 2시간 내'],
    task:'DM 스크립트 최종본(첫 답장·질문·제안)을 텍스트로 제출해 주세요.',
    cs:['첫 답장을 "안녕하세요" 대신 결과물 링크로 시작 — 응답률 개선.','질문 7개 → 3개로 축소, 상담 전환 3건 발생.','다음 주까지 톡방 입장 후 24시간 내 인사 자동화.']
  },
  {
    n:9, tag:'톡방', title:'단톡방 운영 · 커뮤니티',
    files:[{k:'pdf',name:'W09_단톡방_운영매뉴얼.pdf',meta:'PDF · 20p'}],
    sum:'단톡방은 공지 채널이 아니라 재구매가 일어나는 곳입니다. 주간 루틴(월 공지·수 질문·금 후기)과 침묵 규칙까지 정해 운영 부담을 줄입니다.',
    chk:['주간 운영 루틴 표 작성','공지 템플릿 3종','질문 유도 장치 1개','후기 수집 방식 합의'],
    task:'단톡방 주간 루틴 표와 첫 공지문을 제출해 주세요.',
    cs:['주 3회 루틴(월 공지·수 질문·금 후기)으로 고정, 운영 시간 40분 이내.','후기 요청을 개인 DM에서 방 안 이벤트로 바꿔 7건 확보.','다음 주까지 방 인원 30% 늘리는 초대 문구 테스트.']
  },
  {
    n:10, tag:'도달', title:'광고 없이 도달 늘리기',
    files:[{k:'pdf',name:'W10_무광고_도달전략.pdf',meta:'PDF · 23p'}],
    sum:'광고 예산 없이 도달을 만드는 방법은 남의 유입 동선에 얹히는 것입니다. 콜라보·커뮤니티·댓글 활동 우선순위를 정해 주 3회 실행합니다.',
    chk:['콜라보 후보 5명 리스트','커뮤니티 3곳 활동','댓글 활동 20건','주간 도달 리포트 보기'],
    task:'콜라보 후보 5명과 접근 문구를 제출해 주세요.',
    cs:['동일 타겟 계정 5곳 추리고, 그중 2곳에 콜라보 제안 발송.','커뮤니티 3곳 활동으로 주간 도달 +38%.','다음 주까지 댓글 활동 20건 루틴화.']
  },
  {
    n:11, tag:'판매', title:'제안서 · 가격 · 상담 스크립트',
    files:[{k:'pdf',name:'W11_제안서와_가격설계.pdf',meta:'PDF · 26p'},{k:'ppt',name:'W11_제안서_템플릿.pptx',meta:'PPT'}],
    sum:'가격은 실력이 아니라 구조로 정합니다. 상품 3단 구성, 앵커 가격, 상담 3단 스크립트로 "얼마예요?"에 흔들리지 않는 답을 만듭니다.',
    chk:['상품 3단 구성 확정','앵커 가격 설계','상담 스크립트 3단','제안서 1장 템플릿'],
    task:'상품 3단 가격표와 제안서 1장을 제출해 주세요.',
    cs:['상품을 입문·핵심·프리미엄 3단으로 재구성, 앵커 가격 설정.','"얼마예요?" 답변을 3문장으로 고정 — 상담 전환 2건.','다음 주까지 제안서 1장 템플릿으로 3곳 발송.']
  },
  {
    n:12, tag:'리캡', title:'90일 시스템 리캡',
    files:[{k:'pdf',name:'W12_90일_시스템_리캡.pdf',meta:'PDF · 30p'},{k:'xls',name:'W12_90일_체크리스트.xlsx',meta:'XLSX'}],
    sum:'12주를 숫자로 되짚고, 내가 없어도 돌아가는 90일 루틴으로 고정합니다. 주간·월간·분기 루틴 3단과 중단 기준을 정해 마무리합니다.',
    chk:['12주 지표 정리','주간 루틴 문서화','월간·분기 루틴 설계','중단 기준·점검일 합의'],
    task:'12주 성과표(팔로워·저장·문의·매출)를 제출해 주세요.',
    cs:['12주 팔로워·저장·문의·매출 4개 지표로 정리.','주간 40분 루틴 문서화, 분기 점검일 지정.','다음 분기 목표: 문의 2배, 매출 구조 1개 추가.']
  }
];

/* ---------- 수강생 시드 ---------- */
const STUDENTS_SEED = [
  {
    id:'s1', name:'김도현', biz:'카페 대표', brand:'연남 코너커피', handle:'@corner.coffee',
    tone:'동네 카페인데 원두 설명이 너무 어려웠던 대표',
    start:'2026-10-06', consult:{dow:2, time:'20:00'},
    followers:[820, 910, 1040, 1180, 1360, 1520, 1710, 1920, 2180, 2460, 2820, 3120],
    threads:[2,3,3,4,4,5,5,6,5,6,6,5],
    insta:[2,2,3,3,4,4,3,4,4,5,5,4],
    revenue:{profile:true, form:true, chat:true},
    chat:{on:true, members:128},
    attend:{held:10, attended:9, logs:[{week:6, from:'목 20:00', to:'금 21:00', reason:'2호점 오픈 준비로 당일 변경'}]},
    muse:{hook:84, save:4.1, retention:62, points:['원두 설명을 "3줄 비교"로 바꾼 릴스가 저장률 4.1%로 계정 최고치.','첫 컷이 매장 인테리어로 고정돼 있어 후킹 편차가 큼 — 결과 컷으로 교체 권장.','프로필 링크가 예약 페이지 하나로 정리돼 전환 동선은 안정적.']},
    override:{ 9:{chk:[true,true,true,false], reason:'단톡방 후기 수집 방식을 아직 합의 못 함'},
               11:{chk:[true,true,false,false], reason:'가격표 확정이 늦어져 제안서 템플릿을 못 만듦'} },
    posts:[
      {off:-1, type:'스레드', title:'원두 3줄 비교법', at:'07:40'},
      {off:-1, type:'릴스', title:'라떼아트 12초', at:'19:20'},
      {off:-2, type:'스레드', title:'단골이 늘어난 이유 1가지', at:'08:10'},
      {off:-4, type:'릴스', title:'오픈 3주차 브이로그', at:'18:05'},
      {off:1, type:'스레드', title:'주말 예약 오픈 안내', at:'09:00', planned:true}
    ]
  },
  {
    id:'s2', name:'박서연', biz:'뷰티샵 원장', brand:'강남 서연살롱', handle:'@seoyeon.hair',
    tone:'시술 실력은 좋은데 사진이 늘 어둡게 나오던 원장',
    start:'2026-11-10', consult:{dow:4, time:'11:00'},
    followers:[2140, 2205, 2280, 2360, 2480, 2620, 2780, 0, 0, 0, 0, 0],
    threads:[1,2,2,2,3,2,0,0,0,0,0,0],
    insta:[3,3,4,3,4,4,0,0,0,0,0,0],
    revenue:{profile:true, form:true, chat:true},
    chat:{on:true, members:46},
    attend:{held:5, attended:5, logs:[{week:3, from:'목 11:00', to:'토 10:00', reason:'개인 사정으로 주말 변경'}]},
    muse:{hook:76, save:2.8, retention:58, points:['시술 전/후를 한 장에 담은 캐러셀이 저장률 1위.','조명이 어두운 사진이 절반 — 촬영 위치 고정 가이드 필요.','캡션 첫 줄이 인사말로 시작해 후킹이 약함.']},
    override:{ 4:{chk:[true,true,false,false], reason:'4주차 촬영 조명 세팅이 밀려 릴스 미완'} },
    posts:[
      {off:-1, type:'릴스', title:'레이어드 컷 전후', at:'11:30'},
      {off:-2, type:'스레드', title:'손상모 상담 기준', at:'09:15'},
      {off:-5, type:'릴스', title:'겨울 컬러 3가지', at:'20:10'},
      {off:2, type:'릴스', title:'예약 오픈 공지', at:'10:00', planned:true}
    ]
  },
  {
    id:'s3', name:'이준호', biz:'부동산 대표', brand:'송파 준호공인중개사', handle:'@junho.realty',
    tone:'매물은 많은데 신뢰가 안 쌓이던 20년차 대표',
    start:'2026-09-08', consult:{dow:4, time:'14:00'},
    followers:[410, 468, 540, 610, 705, 820, 960, 1120, 1310, 1540, 1760, 1980],
    threads:[3,4,4,5,5,6,6,6,7,6,6,0],
    insta:[1,2,2,3,3,3,4,4,4,4,5,0],
    revenue:{profile:true, form:true, chat:true},
    chat:{on:true, members:210},
    attend:{held:12, attended:11, logs:[{week:8, from:'목 14:00', to:'월 14:00', reason:'현장 미팅으로 순연'}]},
    muse:{hook:81, save:3.6, retention:64, points:['"계약 전 확인 5가지" 카드가 3주 연속 저장 1위.','지역 이슈를 다루는 스레드가 유입 상위 80%를 만듦.','프로필 링크가 3개로 분산 — 1개 통합 권장.']},
    override:{},
    posts:[
      {off:-1, type:'스레드', title:'등기부등본 보는 순서', at:'07:20'},
      {off:-2, type:'스레드', title:'잔금일 체크리스트', at:'07:25'},
      {off:-3, type:'릴스', title:'송파 33평 시세 60초', at:'19:00'}
    ]
  },
  {
    id:'s4', name:'한지우', biz:'1인 지식창업가', brand:'지우의 공부방', handle:'@jiwoo.study',
    tone:'노션 템플릿을 팔고 싶은데 팔로워가 없던 직장인',
    start:'2026-11-24', consult:{dow:3, time:'19:00'},
    followers:[1240, 1268, 1330, 1421, 0, 0, 0, 0, 0, 0, 0, 0],
    threads:[3,5,4,3,0,0,0,0,0,0,0,0],
    insta:[2,2,3,1,0,0,0,0,0,0,0,0],
    revenue:{profile:true, form:true, chat:false},
    chat:{on:false, members:0},
    attend:{held:3, attended:3, logs:[]},
    muse:{hook:78, save:3.4, retention:59, points:['"퇴근 후 30분" 시리즈가 저장률 3.4%로 계정 평균의 2배.','훅은 좋은데 본문 정보량이 많아 완독률이 41%에서 멈춤.','프로필 링크는 폼까지 연결됐지만 오픈채팅이 없어 재방문 접점이 없음.']},
    override:{ 4:{chk:[true,true,false,false], reason:'4주차 캘린더 표를 아직 안 올림 — 회사 야근으로 주말로 미룸'} },
    posts:[
      {off:-1, type:'스레드', title:'월요일 3줄 루틴', at:'07:40'},
      {off:-1, type:'스레드', title:'저장수 1위 글 다시 뜯기', at:'21:10'},
      {off:0, type:'스레드', title:'프로필 링크 하나로 정리한 이유', at:'08:05'},
      {off:-6, type:'릴스', title:'노션 템플릿 30초 소개', at:'19:30'},
      {off:2, type:'릴스', title:'4주 캘린더 공개', at:'20:00', planned:true}
    ]
  },
  {
    id:'s5', name:'정민아', biz:'필라테스 원장', brand:'마포 밸런스필라테스', handle:'@balance.pilates',
    tone:'회원은 많은데 온라인 문의가 0이던 원장',
    start:'2026-12-01', consult:{dow:5, time:'10:00'},
    followers:[3050, 3110, 3180, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    threads:[1,2,1,0,0,0,0,0,0,0,0,0],
    insta:[2,3,2,0,0,0,0,0,0,0,0,0],
    revenue:{profile:true, form:false, chat:false},
    chat:{on:true, members:62},
    attend:{held:2, attended:2, logs:[]},
    muse:{hook:71, save:2.2, retention:54, points:['자세 교정 릴스가 조회는 높지만 저장은 낮음 — 정보형 카드 병행 필요.','첫 컷이 항상 스튜디오 전경이라 차별화가 약함.','링크가 인스타 기본 링크로 남아 있어 신청 폼 연결 필요.']},
    override:{ 3:{chk:[true,false,false,false], reason:'3주차 요일 슬롯을 아직 못 정함 — 수업 시간표 확정 대기'} },
    posts:[
      {off:-1, type:'릴스', title:'골반 교정 3동작', at:'12:10'},
      {off:-2, type:'스레드', title:'처음 오는 분 체크리스트', at:'09:40'},
      {off:1, type:'릴스', title:'겨울 클래스 오픈', at:'11:00', planned:true}
    ]
  },
  {
    id:'s6', name:'최윤아', biz:'꽃집 대표', brand:'성수 윤아플라워', handle:'@yuna.flower',
    tone:'감은 좋은데 단골이 안 남던 꽃집 대표',
    start:'2026-12-08', consult:{dow:3, time:'15:00'},
    followers:[640, 702, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    threads:[1,1,0,0,0,0,0,0,0,0,0,0],
    insta:[2,2,0,0,0,0,0,0,0,0,0,0],
    revenue:{profile:false, form:false, chat:false},
    chat:{on:false, members:0},
    attend:{held:1, attended:1, logs:[]},
    muse:{hook:69, save:2.0, retention:51, points:['꽃 사진만 올라가고 사람 이야기가 없어 팔로우 전환이 낮음.','프로필 소개가 "꽃집" 한 줄 — 포지셔닝 문장 필요.','업로드 간격이 3주로 벌어짐 — 주 2회 루틴부터.']},
    override:{ 2:{chk:[false,false,false,false], reason:'2주차 과제 전부 미시작 — 시즌 주문 폭주'} },
    posts:[
      {off:-1, type:'릴스', title:'크리스마스 리스 만들기', at:'13:20'},
      {off:-4, type:'스레드', title:'꽃 고르는 기준 3가지', at:'10:00'}
    ]
  }
];

/* ---------- 월간 리포트 시드 (인천프 보고서 스타일) ---------- */
const REPORT_SEED = [
  { month:'2026-09', label:'9월', avgFollowers:1180, growth:0, progress:42, revenueRate:22, chatRate:33,
    insight:['첫 달은 세팅이다 — 링크·프로필·톡방 3종을 만드는 데 절반을 씀.','평균 팔로워 1,180명에서 시작, 주간 업로드 편차가 큼.'] },
  { month:'2026-10', label:'10월', avgFollowers:1460, growth:23.7, progress:58, revenueRate:38, chatRate:50,
    insight:['수익 동선 완료율 22% → 38%. 폼까지 연결한 수강생이 문의를 만들기 시작.','단톡방 보유율 50% — 톡방 있는 계정의 저장률이 평균 1.4배.'] },
  { month:'2026-11', label:'11월', label2:'', avgFollowers:1890, growth:29.5, progress:67, revenueRate:56, chatRate:67,
    insight:['팔로워 성장이 가장 컸던 달(+29.5%). 릴스 3편 이상 발행 계정이 성장의 80%를 만듦.','과제 이행률 67% — 미이행 사유 1위는 "촬영 편집 일정 지연".'] },
  { month:'2026-12', label:'12월', avgFollowers:2140, growth:13.2, progress:71, revenueRate:61, chatRate:72,
    insight:['연말 시즌으로 업로드 빈도는 줄었지만 저장률은 상승 — 질이 올라간 구간.','수익 동선 구축 완료율 61%. 남은 병목은 오픈채팅 미개설 2명.','다음 달 과제: 톡방 보유율 72% → 85%, 주간 업로드 최소 3회 고정.'] }
];

/* ---------- 칼럼 아카이브 시드 ---------- */
const COLUMNS_SEED = [
  { w:1, subject:'[성취자 SNS 칼럼] 팔로워가 아니라 저장을 보세요', sent:'2026-11-30 09:00', open:92, preview:'이번 주는 "조회수보다 저장" 이야기입니다. 저장이 계정을 키우는 이유와, 오늘 바로 바꿀 수 있는 마지막 한 줄을 3개 예시로 정리했습니다.' },
  { w:2, subject:'[성취자 SNS 칼럼] 3줄로 끝내는 훅 쓰기', sent:'2026-12-07 09:00', open:88, preview:'첫 3줄에서 독자의 속마음을 대신 말해주는 법. 후킹이 약할 때 생기는 일과, 제가 실제로 쓰는 3문장 공식을 공유합니다.' },
  { w:3, subject:'[성취자 SNS 칼럼] 매일 쓰는 사람이 이기는 구조', sent:'2026-12-14 09:00', open:81, preview:'매일 쓰는 게 아니라 매일 "고민하지 않는" 구조를 만드는 이야기. 4주 캘린더와 요일 슬롯 고정법을 정리했습니다.' },
  { w:4, subject:'[성취자 SNS 칼럼] 링크 하나로 정리하는 수익 동선', sent:'예약 · 12/21 09:00', open:null, preview:'프로필 링크가 4개면 4번 이탈합니다. 링크 하나로 폼·톡방·상담까지 잇는 3단 동선 설계법을 보내드립니다.' }
];
const NEXT_COLUMN_DEFAULT = '[성취자 SNS 칼럼] 12월 4주차 — 연말에 계정을 쉬지 않는 법\n\n연말엔 다들 멈춥니다. 그래서 이 시기에 3주만 꾸준히 올린 계정이 1월에 눈에 띄게 앞섭니다.\n\n이번 주는 ① 연말 콘텐츠 3개 소재 ② 1월 예약을 만드는 공지 문구 ③ 쉬는 동안에도 저장되는 카드형 콘텐츠 만드는 법, 이 세 가지를 보내드립니다.\n\n— 에스플립 김사은';

/* ---------- 개념 강의실 · 인천프 1기 8주 총정리 ----------
   · 유튜브 링크 16개 모두 2026-12-18 기준 재생 확인 (youtube oEmbed)
   · 4주차 '정리 및 과제안내'는 안내 영상(notice)으로 분류 — 진도(15강)에는 포함하지 않습니다.
*/
const COURSE_PHASES = [
  { n:1, label:'PHASE 1', sub:'팔로워 모으기', range:'1~4주차', weeks:[1,2,3,4] },
  { n:2, label:'PHASE 2', sub:'돈이 되는 계정', range:'5~8주차', weeks:[5,6,7,8] }
];

const COURSE = [
  {
    n:1, phase:1, title:'차별화 프로필 세팅',
    goal:"내 계정에 들어온 사람이 3초 안에 '팔로우할 이유'를 찾게 만들기",
    concepts:['명품 브랜딩 시트','프로필 9단계','첫인상 3초'],
    lectures:[
      { id:'w1-1', code:'1-1', title:'차별화 프로필 세팅 A-Z 9단계', video:'-SKmJFtsi-I' }
    ],
    resources:[
      { label:'명품 브랜딩 시트', sub:'복제해서 사용 · 노션', url:'https://invented-fruitadens-b15.notion.site/1-_-c98fbb0a24a2839898b8017db09cb7c2?source=copy_link' }
    ]
  },
  {
    n:2, phase:1, title:'콘텐츠 기획 & 팔로워 500 돌파',
    goal:'콘텐츠 주제를 찾고 세부적으로 쪼개 기획하는 법 + 팔로워 0명에서 첫 500명까지 빠르게 돌파하는 환경과 알고리즘',
    concepts:['관계(소통) 알고리즘','제대로 된 맞팔','맞팔 대상 빨리 찾기','첫 콘텐츠는 무료 자료형'],
    lectures:[
      { id:'w2-1', code:'2-1', title:'콘텐츠 기획 이론 + 실전편', video:'GFnRa3NvgF8' },
      { id:'w2-2', code:'2-2', title:'팔로워 첫 500명까지 빠르게 돌파하기', video:'vUziavEX26A' }
    ],
    resources:[
      { label:'알고리즘 최적화', sub:'노션', url:'https://invented-fruitadens-b15.notion.site/SNS-3fffbb0a24a2804d9d45f44b1e0227c9?source=copy_link' },
      { label:'캡컷 편집 기초', sub:'노션', url:'https://invented-fruitadens-b15.notion.site/3fbfbb0a24a28018a40fc9253bb4165c?source=copy_link' },
      { label:'돈이 되는 무료자료 + DM 자동화 가이드', sub:'노션', url:'https://invented-fruitadens-b15.notion.site/DM-405fbb0a24a2803c99ade6bdf70dc11e?source=copy_link' },
      { label:'터진 콘텐츠 10개 분석', sub:'복제용 · 노션', url:'https://invented-fruitadens-b15.notion.site/10-405fbb0a24a280768ee6cc0f8ca0b848?source=copy_link' },
      { label:'수익화 조사', sub:'복제용 · 노션', url:'https://invented-fruitadens-b15.notion.site/406fbb0a24a280be9a8ffdbd34af5101?source=copy_link' }
    ]
  },
  {
    n:3, phase:1, title:'콘텐츠 구조 & 빠른 수익화',
    goal:'콘텐츠를 어떤 구조로 활용해 빠르게 수익화까지 가는지',
    concepts:['수익화 테크트리','콘텐츠 기둥','떡상의 두 가지 원리','벤치마킹 정답지'],
    lectures:[
      { id:'w3-1', code:'3-1', title:'빠른 수익화를 위한 테크트리 로직 + 콘텐츠 루틴화·시간단축', video:'Ye9bBTDFTkw' },
      { id:'w3-2', code:'3-2', title:'콘텐츠가 마르지 않는 <콘텐츠 기둥>', video:'wyMhxYm9zQw' },
      { id:'w3-3', code:'3-3', title:'가장 크게 떡상하는 콘텐츠의 두 가지 원리', video:'IcbFKs-sYSE' }
    ],
    resources:[]
  },
  {
    n:4, phase:1, title:'찐팬이 생기는 모든 전략',
    goal:"팔로워 숫자보다, 나를 '좋아하는 사람'이 생기게 만들기",
    concepts:['찐팬 권위부여','고정피드 찐팬전략','포인트 발굴 3단계','연상포인트 · 쓰리믹스','수익화 단계의 팬 전략'],
    lectures:[
      { id:'w4-1', code:'4-1', title:'찐팬이 생기는 콘텐츠 전략 + 찐팬 권위부여 방법', video:'lWKZ_oPFlP8' },
      { id:'w4-2', code:'4-2', title:'어떤 레드오션에서도 살아남는 고정피드 찐팬전략', video:'zly0r7kyYhQ' },
      { id:'w4-3', code:'4-3', title:'찐팬이 생기는 포인트 발굴법 3단계 + 수익화 단계에서도 팬이 생기는 전략', video:'2FqN_jQgicw' },
      { id:'w4-4', code:'4-4', title:'4주차 총정리 및 과제 안내', video:'dcvNrUMyPes', notice:true }
    ],
    resources:[]
  },
  {
    n:5, phase:2, title:'팔로워 500명이면 충분한 첫 수익화',
    goal:'팔로워가 적어도 수익화를 미루지 않기 — 첫 수익화를 기획부터 모집까지 직접 열어보기',
    concepts:['SNS 수익구조','첫 상품 기획 공식','심리적 모집 방법','구글폼 필수 요소','수익화 형태 예시'],
    lectures:[
      { id:'w5-1', code:'5-1', title:'팔로워 500명이면 충분한 첫 수익화 오픈공식 (기획법)', video:'Q93G4q_mDMQ' },
      { id:'w5-2', code:'5-2', title:'팔로워 500명이면 충분한 첫 수익화 오픈공식 (모집편)', video:'EMZ3KII5E3k' }
    ],
    resources:[
      { label:'인스타 수익화 모델 8가지 자료집', sub:'노션', url:'https://invented-fruitadens-b15.notion.site/8-41bfbb0a24a281529713e51bf8398575?source=copy_link' }
    ]
  },
  {
    n:6, phase:2, title:'같은 오픈, 매출 5배 — 객단가 올리는 판매 설계',
    goal:'같은 상품, 같은 오픈이어도 설계와 문구에 따라 매출이 5배까지 차이 난다',
    concepts:['상세페이지 설계','구매 심리','마케팅','객단가 올리기','초과수요 전략'],
    lectures:[
      { id:'w6-1', code:'6-1', title:'같은 오픈, 매출 5배 — 객단가 올리는 판매 설계 (2시간)', video:'DTo1oVDWh34' },
      { id:'w6-2', code:'6-2', title:'[특별 영상] 어떤 모임이든 초과수요로 판매되는 전략 (10분)', video:'9RG0Y6cOzcM' }
    ],
    resources:[]
  },
  {
    n:7, phase:2, title:'사업화 입문 프로세스',
    goal:'월 200~300만원 단계에서 한 단계 더 퀀텀점프 (공방 운영 수강생이 이 방법으로 14배 이상 수익)',
    concepts:['수익구조의 핵심','세부 퍼널 설계','톡방으로 구매 연결','수익구조 피드백 사례'],
    lectures:[
      { id:'w7-1', code:'7-1', title:'객단가가 10배 이상 뛰는 수익구조의 핵심', video:'gwtuXa0sVNA' }
    ],
    resources:[]
  },
  {
    n:8, phase:2, title:'AI 자동화 · 위임',
    goal:'월 100~500만원 선에서 당장 적용할 수 있는 위임·자동화 AI 팁',
    concepts:['AI로 수익화 가치 높이기','랜딩페이지 제작','수수료 0원 자동발송','클로드로 내 홈페이지 만들기'],
    lectures:[
      { id:'w8-1', code:'8-1', title:'AI로 수익화의 가치를 끌어올리는 위임 · 자동화', video:'VvrBnYWAPgk' }
    ],
    resources:[
      { label:'클로드로 영상 편집하기', sub:'가장 중요 · 준비 중', url:'' },
      { label:'클로드 코드로 릴스 분석하기', sub:'준비 중', url:'' }
    ]
  }
];
