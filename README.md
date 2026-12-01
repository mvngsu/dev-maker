# 개발자 키우기

태어나서 55세 정년까지 한 개발자의 삶을 살아보는 웹 게임. 0세부터 학업, 프로그래밍, 게임 등에 집중하며 자라고 진학과 진로 선택에 따라 출발 경로(인서울 컴공, 고졸 독학, 부트캠프 등)가 정해진다. 취업과 이직, 승진, 연애와 결혼, 집 장만, 질병을 겪고 창업하면 회사를 키워 매각하거나 상장할 수 있다.

- 플레이: [https://dev-maker.vercel.app](https://dev-maker.vercel.app)
- 기획 원문: [개발자로_살아가기_기획서.md](개발자로_살아가기_기획서.md)
- 작업 지침(구조, 규칙, 설계 결정): [CLAUDE.md](CLAUDE.md)

## 주요 내용

- **성장기**: 0세부터 취업 준비 전까지. 나이별 진학, 수능, 대학, 군대, 부트캠프, 비개발 직장
- **직장인**: 취업과 이직, 승진과 연봉협상, 개발 일상 이벤트, 세부 능력치, 대나무숲
- **삶**: 연애, 결혼, 육아, 월세 원룸부터 한남동 펜트하우스까지 집, 생활비 대출, 38세부터 질병
- **창업(대표 모드)**: 경영실에서 정책, 프로젝트(시장 확장 5단계), 채용, 대출, 배당 결정. 투자 라운드, 피봇, 폐업, 매각 추진
- **제품 버전**: 완성도 100이면 메이저 업데이트(v2.0…). 버전마다 객단가와 사용자 증가 영구 상승
- **상장**: 수요예측으로 공모가를 정하고 이후 매달 주가가 움직인다. 지분 매각, 자사주 매입, 액면분할, 분기 실적, 공매도, 지수 편입 등 주식 이벤트
- **엔딩**: 55세 정년에 판정(상장사 대표, 연쇄 창업가, CTO, 해외 정착, 장인, 정년 퇴직). 엑싯, 조기 은퇴, 업계 이탈 같은 중간 엔딩도 있다
- **그 밖**: 업적, 결과 카드(이미지와 공유 링크), 신문형 연출, 효과음, 로그인 시 클라우드 세이브와 명예의 전당

## 실행

빌드 과정 없는 정적 사이트다. ES 모듈을 쓰므로 파일을 더블클릭하지 말고 서버로 연다.

```
npm start                 # http://localhost:5173 (의존성 없음). 포트 지정: node tools/serve.js 5179
npm run sim               # 자동 플레이 500판. 마지막 줄이 games=500 errors=0 이어야 한다
node tools/sim.js 2000    # 판 수 지정
```

엔진(`src/engine.js`)은 DOM을 모르므로 Node에서 바로 import해 `createGame → tick → choose`로 테스트할 수 있다.

## 구조

| 파일 | 역할 |
|---|---|
| `index.html`, `styles.css` | 게임 화면과 스타일 |
| `privacy.html` | 개인정보처리방침 |
| `src/engine.js` | 매달 처리, 이벤트 큐, 취업과 이직, 승진과 연봉, 엔딩 판정, 저장과 마이그레이션, 집중 미리보기 |
| `src/core.js` | 스탯 변화, 지속 효과, 로그, 회사 기본값, 매출, 완성도 |
| `src/rules.js` | 공용 작은 함수, 금액 표시(`won()`, 경 단위까지) |
| `src/school.js` | 학생 시절 진행: 나이별 진학, 수능, 대학, 부트캠프, 출발 경로 확정 |
| `src/life.js` | 집(이사, 대출, 집값), 연애와 결혼, 육아, 생활비 대출 |
| `src/health.js` | 질병(38세부터) 진단과 치료 |
| `src/startup.js` | 대표 모드 한 달: 완성도, 사용자, 매출, 투자, 상장, 매각, 폐업, 메이저 업데이트 |
| `src/company.js` | 경영실 행동: 정책, 프로젝트, 채용, 대출과 배당, 매각 추진, 기업가치 |
| `src/stock.js` | 상장사 주가: 공모, 월별 주가, 지분 매각, 자사주 매입, 액면분할 |
| `src/ui.js` | 화면 전체: 모달, 패널, 설정, 엔딩, 결과 |
| `src/ui-company.js` | 경영실(대시보드, 방침, 인력, 정책, 자금, 주식 탭)과 재무 차트 |
| `src/ui-ceremony.js`, `src/ui-achieve.js` | 입학, 입사, 결혼 등 신문형 연출 / 업적 창 |
| `src/card.js` | 결과 카드 HTML, 텍스트, PNG, 공유 링크 |
| `src/fx.js`, `src/sfx.js` | 화면 연출 / Web Audio 효과음 |
| `src/cloud.js`, `src/config.js` | 수파베이스 로그인, 클라우드 세이브, 명예의 전당 / 연결 정보(공개 키) |
| `src/data/events.js` | 이벤트 전부. 데이터만 추가하면 된다(필드 설명은 파일 맨 위) |
| `src/data/config.js` | 출발 경로, 집안, 재능, 성격, 회사 종류, 직급, 집중, 창업 분야, 업계 수치 |
| `src/data/school.js`, `life.js`, `health.js` | 학생 시절 / 집, 연애, 육아, 대학, 군대 / 질병과 손주 |
| `src/data/company.js`, `stock.js` | 경영 정책, 가격, 프로젝트 / 주식 이벤트 |
| `src/data/endings.js`, `achievements.js` | 엔딩과 칭호 / 업적 |
| `src/data/abilities.js`, `devlife.js`, `snippets.js` | 세부 능력치 / 개발 일상 이벤트 / 코드 조각 |
| `src/data/spotlight.js`, `ceremony.js`, `status.js`, `bamboo.js` | 수상, 신문 기사 연출 이벤트 / 인생 이벤트 연출 / 상태창 / 대나무숲 |
| `tools/serve.js`, `tools/sim.js` | 로컬 서버 / 자동 플레이 시뮬레이션 |
| `supabase/schema.sql` | `saves`, `hall_of_fame` 테이블과 RLS 정책 |

## 저장

- 브라우저 `localStorage`: 진행 중인 판 `devlife.save.v1`(매달 자동 저장), 지난 기록 `devlife.history.v1`, 설정 `devlife.pref.v1`, 업적 `devlife.ach.v1`
- 로그인하면 수파베이스에 클라우드 세이브(본인만 접근)와 명예의 전당 기록을 남긴다. `src/config.js`를 비우면 브라우저 저장만 쓴다
- 공유 링크는 결과를 URL 해시(`#r=...`)에 담는다

## 배포

Vercel 정적 배포(빌드 명령 없음, 출력 디렉터리 `.`, 설정은 `vercel.json`).

```
npx vercel@latest deploy --prod --yes
```

`.vercelignore`가 `tools/`, `supabase/`, `*.md`, `.env*`를 배포에서 뺀다.
