# S-FLIP · SNS 팀장 구독 (B2B) — v2

기존 `achiever2520/sflip-b2b`의 `index.html`은 건드리지 않고, 완전히 새 디자인·구조로 다시 만든 B2B 사이트입니다.
v2에서 성과·매출 전환 증거를 히어로 바로 아래로 올리고, 조회수 프레임 전환과 '본질 × 전환 설계' 논리를 추가했습니다.

## 구성

```
projects/sflip-teamlead/
├─ index.html          메인 — SNS 팀장 구독
├─ edu.html            서브 — 기업 단체 교육 · 정부 지원사업 연계
└─ assets/
   ├─ style.css        디자인 시스템 (ink / paper / brass, serif + mono) + 모션·신규 섹션
   ├─ app.js           스크롤 리빌(방향·스태거), 카운트업, 탭, 진행바, Formspree 전송
   └─ img/             성과 인증 캡처 + v2 신규 증거 4장
```

## 메인 페이지 섹션 (v2)

01 검증(Proof) — 히어로 직후. 카운트업 지표 4개 + 매출 1,400만원 대표 사례 + 전환 사례 4장
02 매출 전환(The Real Metric) — 조회수 프레임 전환 + 전환 설계 4단계 탭
03 배수(The Multiplier) — 일반인 수강생 vs 기업, 'SNS 팀장 구독'·'실행 포털' CTA
04 왜 팀장인가 · 05 포지셔닝 · 06 역할 경계 · 07 2중 케어 · 08 주간 리듬 · 09 사내 SNS OS ·
10 실행 포털 · 11 검증 기록(계정 성장 갤러리) · 12 트랙·가격 · 13 남는 것 · 14 FAQ · 15 상담

## 모션

- `IntersectionObserver` 스크롤 리빌: fade-up / scale-in / left / right + 형제 요소 스태거(`--d`)
- 성과 숫자 카운트업(`data-count`, `data-decimals`, `data-prefix/suffix`), 화면 진입 시 1회
- 상단 스크롤 진행바, 무한 티커, CTA 쉬머, 카드 리프트·이미지 줌, 탭 패널 전환
- `prefers-reduced-motion: reduce`에서 모든 이동·카운트업·티커를 끄고 최종값을 그대로 표시

## 가격

| 구분 | 가격 |
|---|---|
| 파트타임 SNS 팀장 | 월 150만 원 (최대 3인) |
| 전담 SNS 팀장 | 월 330만 원 · 3~6개월 · 후임자 무상 온보딩 |
| Enterprise 파일럿 | 1회 150만 원~ |
| 1:1 집중 컨설팅 | 1회 35만 원 / 월 80만 원(1·3·6개월 동일 단가) / 월 4회 100만 원 |
| 기업 단체 교육 | 1회 150만 원~ (edu.html) |

모든 금액 VAT 별도. 장기 계약 시 회차 단가 할인 대신 VOD 열람권·AI 피드백·우선 컨펌권을 추가.

## 성과 증거 (v2 추가)

| 사례 | 수치 | 출처 |
|---|---|---|
| 성취자 핸래너 1차 | 500부 완판 (이틀 200부) | 발주 엑셀·스토리 캡처 |
| 교육 수강생 | 인스타로 월 1,000만원 | 수강생 DM |
| B2B 단체 컨설팅 | 당일 첫 수익 40만원 | 참여자 후기 |
| 오프라인 공방 | 월 수익 100만원대 → 1,400만원 | 대표 달성 인증 |

## 문의 연결

- Formspree: `https://formspree.io/xbgowwea` (`https://formspree.io/f/xbgowwea`)
  - 메인 hidden `구분=팀장 구독 상담`
  - 교육 hidden `구분=기업단체교육`
- 카카오톡 채널: `https://pf.kakao.com/_xjxcBMG/chat`
- 인스타그램: `https://www.instagram.com/achiever2520/`

## 배포

- 저장소: `achiever2520/sns-teamlead-subscription` (`main`, `gh-pages`)
- 주소: https://achiever2520.github.io/sns-teamlead-subscription/
- `.nojekyll` 포함. `index.html`·`edu.html`·`assets/`를 두 브랜치에 동일하게 올립니다.

## 참고

- 실행 포털(10)은 HTML/CSS로 만든 예시 화면이며, 회사명·직원명은 가상입니다.
- 지표(3,000부·500부·100건·2배)와 사례 캡처는 당사자에게 받은 화면·기록 기준입니다.
- 기존 페이지의 12/18 이후 구축비 과소 표시, Latpeed 29.9만/513,500원 불일치 버튼은 새 사이트에 포함하지 않았습니다.
