// 개발 일상 이벤트: 선택지 없이 로그로 지나간다. 세부 능력이 조금씩 자란다.
// 매달 일정 확률로 하나가 뽑힌다 (engine.js의 devRoll). cooldown 기본 12개월.

const emp = (s) => s.mode === 'employed';
const work = (s) => s.mode === 'employed' || s.mode === 'ceo' || (s.mode === 'student' && ['skw', 'researcher', 'otherjob'].includes(s.school.stage));
const dev = (s) => s.mode === 'employed' || s.mode === 'ceo' || (s.mode === 'student' && ['skw', 'researcher'].includes(s.school.stage));
const ceo = (s) => s.mode === 'ceo';
const field = (f) => (s) => dev(s) && s.field === f;
const foc = (...f) => (s) => f.some((x) => s.focus.includes(x));
const stg = (...st) => (s) => s.mode === 'student' && st.includes(s.school.stage);

export const DEV_EVENTS = [
  // ───── 공통 개발 일상 ─────
  { id: 'dv_01', cond: dev, tag: 'fix', text: '빌드가 깨졌다. 범인은 세미콜론 하나였다.', eff: { debug: 1.5, mental: -1, commits: 3 } },
  { id: 'dv_02', cond: dev, tag: 'chore', text: '리뷰어가 300줄짜리 PR에 "LGTM"만 남겼다. 불안하다.', eff: { quality: 0.8, speed: 0.8, commits: 20 } },
  { id: 'dv_03', cond: dev, tag: 'fix', text: '프로덕션에서만 재현되는 버그를 사흘 만에 잡았다. 원인은 타임존이었다.', eff: { debug: 2.5, persist: 1, mental: -2, commits: 8 } },
  { id: 'dv_04', cond: dev, tag: 'feat', text: '테스트 커버리지를 30%에서 70%로 올렸다. 이제 리팩터링이 무섭지 않다.', eff: { test: 2.5, quality: 1, commits: 60 } },
  { id: 'dv_05', cond: dev, tag: 'refactor', text: '800줄짜리 함수를 열두 개로 쪼갰다. 이름 짓는 게 제일 어려웠다.', eff: { quality: 2, arch: 1, commits: 40 } },
  { id: 'dv_06', cond: dev, w: (s) => (s.field === 'backend' ? 2 : 1), tag: 'fix', text: 'N+1 쿼리를 찾아서 API 응답을 3초에서 200ms로 줄였다.', eff: { db: 2.5, perf: 2, mental: 2, commits: 12 } },
  { id: 'dv_07', cond: dev, tag: 'fix', text: '서버가 일주일마다 죽던 이유를 찾았다. 메모리 누수였다.', eff: { perf: 2, debug: 1.5, commits: 10 } },
  { id: 'dv_08', cond: dev, tag: 'hotfix', text: 'git rebase를 하다 커밋을 날렸다. reflog로 겨우 살렸다.', eff: { debug: 1, resilience: 1, mental: -2 } },
  { id: 'dv_09', cond: dev, tag: 'chore', text: '의존성을 업데이트했더니 경고가 50개 떴다. 하루가 사라졌다.', eff: { impl: 1, persist: 1, mental: -2, commits: 30 } },
  { id: 'dv_10', cond: (s) => dev(s) || stg('univ')(s), tag: 'feat', text: '스택오버플로우에 쓴 답변이 채택됐다. 추천 52개.', eff: { docs: 1.5, talk: 0.5, mental: 2, network: 1 } },
  { id: 'dv_11', cond: emp, tag: 'feat', text: '사내 기술 세미나에서 30분 발표를 했다. 질문이 많이 나왔다.', eff: { present: 2.5, confidence: 1.5, network: 2 } },
  { id: 'dv_12', cond: dev, tag: 'chore', text: '아무도 안 쓰던 팀 위키를 정리했다. 신입들이 고맙다고 했다.', eff: { docs: 2.5, network: 1 } },
  { id: 'dv_13', cond: (s) => dev(s) || stg('univ')(s), tag: 'chore', text: '퇴근길에 디자인 패턴 책을 다 읽었다.', eff: { arch: 2, learn: 1 } },
  { id: 'dv_14', cond: (s) => dev(s) || stg('univ')(s), tag: 'feat', text: '주말에 Rust를 맛봤다. 컴파일러와 싸우다 친해졌다.', eff: { learn: 2, curiosity: 2, impl: 0.5, commits: 15 } },
  { id: 'dv_15', cond: dev, tag: 'fix', text: '코드 리뷰에서 SQL 인젝션 취약점을 찾아냈다.', eff: { security: 2.5, quality: 1 } },
  { id: 'dv_16', cond: dev, tag: 'feat', text: 'CI 파이프라인을 30분에서 8분으로 줄였다. 팀 전체가 박수를 쳤다.', eff: { infra: 2, speed: 1.5, network: 1, commits: 20 } },
  { id: 'dv_17', cond: emp, tag: 'chore', text: '장애 회고 문서를 썼다. 비슷한 장애를 막을 방법도 정리했다.', eff: { docs: 1.5, arch: 1 } },
  { id: 'dv_18', cond: (s) => emp(s) && s.rank >= 1, tag: 'feat', text: '주니어와 페어 프로그래밍으로 기능 하나를 끝냈다.', eff: { lead: 1.5, talk: 1, commits: 30 } },
  { id: 'dv_19', cond: emp, tag: 'chore', text: '스프린트 회고에서 솔직한 의견을 냈다. 다음 스프린트가 바뀌었다.', eff: { talk: 1.5, confidence: 1 } },
  { id: 'dv_20', cond: emp, tag: 'revert', text: '이틀이면 된다던 작업이 2주가 걸렸다. 추정은 늘 틀린다.', eff: { persist: 1, negotiate: 0.5, mental: -3, commits: 50 } },
  { id: 'dv_21', cond: emp, tag: 'hotfix', text: '금요일 저녁 6시, 긴급 핫픽스를 배포하고 퇴근했다.', eff: { speed: 1.5, debug: 0.5, mental: -3, health: -1, commits: 5 } },
  { id: 'dv_22', cond: (s) => (dev(s) || s.mode === 'jobless') && foc('study', 'jobprep')(s), tag: 'chore', text: '출퇴근길에 알고리즘 문제를 매일 한 개씩 풀었다.', eff: { algorithm: 2, ds: 1 } },
  { id: 'dv_23', cond: (s) => foc('study', 'jobprep')(s), tag: 'chore', text: '코딩테스트 스터디에서 그래프 문제를 정복했다.', eff: { ds: 2, algorithm: 1, solve: 1 } },
  { id: 'dv_24', cond: foc('side'), w: 1.5, tag: 'feat', text: '사이드 프로젝트 저장소에 스타가 100개 넘게 달렸다.', eff: { curiosity: 2, impl: 1.5, confidence: 2, mental: 3, commits: 40 } },
  { id: 'dv_25', cond: foc('side'), tag: 'chore', text: '사이드 프로젝트를 하다 보니 새벽 3시였다.', eff: { impl: 2, curiosity: 1, health: -2, commits: 60 } },
  { id: 'dv_26', cond: (s) => dev(s) || s.mode === 'jobless', tag: 'feat', text: '기술 블로그에 글을 하나 올렸다. 쓰면서 더 많이 배웠다.', eff: { docs: 2, present: 0.5, learn: 1 } },
  { id: 'dv_27', cond: (s) => s.items.ai > 0 || s.flags.aiAdopt, tag: 'chore', text: 'AI가 테스트 코드를 만들어 줬다. 절반은 쓸 만했다.', eff: { test: 1, speed: 1.5, quality: -0.3, commits: 25 } },
  { id: 'dv_28', cond: dev, tag: 'feat', text: '오랜만에 완전히 몰입했다. 시간이 순삭됐다.', eff: { focus: 2, impl: 1.5, mental: 2, commits: 150 } },
  { id: 'dv_29', cond: (s) => dev(s) && s.stats.mental < 40, tag: 'revert', text: '모니터만 보고 있는데 코드가 한 줄도 안 써진다. 슬럼프다.', eff: { focus: -1, mental: -2 } },
  { id: 'dv_30', cond: emp, tag: 'chore', text: '이번 주 온콜을 무사히 넘겼다. 휴대폰이 울릴 때마다 심장이 떨어졌다.', eff: { resilience: 1.5, infra: 1, mental: -1 } },
  { id: 'dv_31', cond: emp, tag: 'chore', text: '1on1에서 "문서를 더 잘 남겨 달라"는 피드백을 받았다.', eff: { docs: 1, learn: 1 } },
  { id: 'dv_32', cond: (s) => emp(s) && s.rank >= 2, tag: 'feat', text: '기술 면접관으로 들어갔다. 반대편에 앉으니 보이는 게 많다.', eff: { talk: 1.5, algorithm: 1, lead: 0.5 } },
  { id: 'dv_33', cond: (s) => emp(s) && s.rank >= 2, tag: 'feat', text: '새 서비스의 아키텍처 리뷰를 주도했다.', eff: { arch: 2.5, lead: 1.5, present: 1, promo: 2 } },
  { id: 'dv_34', cond: emp, tag: 'chore', text: '연례 보안 교육을 들었다. 피싱 메일 테스트에는 걸리지 않았다.', eff: { security: 1.5 } },
  { id: 'dv_35', cond: dev, tag: 'feat', text: '부하 테스트를 돌려서 병목을 찾았다.', eff: { perf: 2, test: 1 } },
  { id: 'dv_36', cond: dev, tag: 'chore', text: '로그만 보고 장애 원인을 맞혔다. 경험이 쌓이는 게 느껴진다.', eff: { debug: 1.5, solve: 1 } },
  { id: 'dv_37', cond: dev, tag: 'refactor', text: '설정 파일 지옥을 정리하고 환경 변수를 통일했다.', eff: { infra: 1, quality: 1, commits: 25 } },
  { id: 'dv_38', cond: dev, tag: 'feat', text: '내가 만든 기능이 배포 첫날 사용자 반응이 좋았다.', eff: { impl: 1, confidence: 2, mental: 3, commits: 20 } },
  { id: 'dv_39', cond: (s) => dev(s) && s.items.keyboard >= 1, tag: 'chore', text: '옆자리에서 기계식 키보드 소리 이야기가 나왔다. 저소음 축으로 바꿨다.', eff: { talk: 0.5, mental: -1 } },
  { id: 'dv_40', cond: (s) => s.mode === 'jobless', tag: 'chore', text: '포트폴리오 저장소의 README를 처음부터 다시 썼다.', eff: { docs: 1.5, quality: 0.5 } },
  { id: 'dv_41', cond: (s) => s.mode === 'jobless', tag: 'chore', text: '토이 프로젝트에 로그인 기능을 붙였다. 보안이 생각보다 어렵다.', eff: { security: 1.5, impl: 1, commits: 30 } },

  // ───── 분야별 ─────
  { id: 'fe_01', cond: field('frontend'), w: 2, tag: 'refactor', text: '프로젝트를 TypeScript로 옮겼다. 숨어 있던 버그 30개가 드러났다.', eff: { quality: 2, test: 0.5, commits: 80 } },
  { id: 'fe_02', cond: field('frontend'), w: 2, tag: 'chore', text: '디자이너와 1px를 두고 한 시간 동안 이야기했다.', eff: { quality: 1, persist: 1.5, talk: 0.5, mental: -2 } },
  { id: 'fe_03', cond: field('frontend'), w: 2, tag: 'fix', text: '사파리에서만 깨지는 레이아웃을 고쳤다.', eff: { debug: 2, quality: 0.5 } },
  { id: 'mo_01', cond: field('mobile'), w: 2, tag: 'revert', text: '앱 심사에서 반려됐다. 사유는 스크린샷 한 장이었다.', eff: { docs: 1, resilience: 1, mental: -2 } },
  { id: 'mo_02', cond: field('mobile'), w: 2, tag: 'fix', text: '크래시율을 1.2%에서 0.1%로 줄였다.', eff: { debug: 2, quality: 1, promo: 2 } },
  { id: 'mo_03', cond: field('mobile'), w: 2, tag: 'feat', text: '오프라인 모드를 구현했다. 지하철에서도 앱이 돈다.', eff: { arch: 1.5, impl: 1, commits: 60 } },
  { id: 'da_01', cond: field('data'), w: 2, tag: 'hotfix', text: '사흘 동안 학습시킨 모델에 데이터 누수가 있었다.', eff: { math: 1.5, debug: 1, mental: -3 } },
  { id: 'da_02', cond: field('data'), w: 2, tag: 'chore', text: 'SQL 윈도우 함수로 리포트 쿼리를 한 줄로 줄였다.', eff: { db: 2, math: 1 } },
  { id: 'da_03', cond: field('data'), w: 2, tag: 'feat', text: '추천 모델 A/B 테스트에서 클릭률이 12% 올랐다.', eff: { math: 2, present: 1, promo: 3 } },
  { id: 'in_01', cond: field('infra'), w: 2, tag: 'chore', text: '쿠버네티스 YAML 300줄과 씨름했다.', eff: { infra: 2.5, persist: 1, mental: -1 } },
  { id: 'in_02', cond: field('infra'), w: 2, tag: 'feat', text: '클라우드 비용을 40% 줄였다. CFO가 이름을 외웠다.', eff: { infra: 2, perf: 1.5, promo: 3 } },
  { id: 'in_03', cond: field('infra'), w: 2, tag: 'fix', text: '인증서 만료 1시간 전에 갱신했다. 아무도 모르는 영웅이 됐다.', eff: { security: 1.5, infra: 1, resilience: 1 } },
  { id: 'gm_01', cond: field('game'), w: 2, tag: 'fix', text: '보스전 프레임 드랍을 잡아서 60fps를 회복했다.', eff: { perf: 2.5, math: 1 } },
  { id: 'gm_02', cond: field('game'), w: 2, tag: 'fix', text: '캐릭터가 벽을 뚫고 나가는 물리 버그를 고쳤다.', eff: { debug: 2, math: 1 } },
  { id: 'gm_03', cond: field('game'), w: 2, tag: 'feat', text: '게임 잼에서 48시간 만에 게임 하나를 만들었다.', eff: { speed: 2, curiosity: 1.5, health: -2, commits: 120 } },
  { id: 'be_01', cond: field('backend'), w: 2, tag: 'feat', text: '무중단 DB 마이그레이션에 성공했다.', eff: { db: 2.5, arch: 1, persist: 1 } },
  { id: 'be_02', cond: field('backend'), w: 2, tag: 'chore', text: 'API 문서를 정리해서 프론트엔드 팀의 질문이 반으로 줄었다.', eff: { docs: 2, talk: 0.5 } },
  { id: 'be_03', cond: field('backend'), w: 2, tag: 'fix', text: '가끔만 터지는 레이스 컨디션을 잡았다.', eff: { debug: 2, ds: 1 } },

  // ───── 대표 ─────
  { id: 'ce_01', cond: ceo, w: 2, tag: 'chore', text: '고객 문의 전화를 직접 받았다. 불만에서 기능 아이디어가 나왔다.', eff: { talk: 2, negotiate: 1 } },
  { id: 'ce_02', cond: ceo, w: 2, tag: 'chore', text: '투자 유치용 IR 자료를 열두 번째 고쳤다.', eff: { present: 2, negotiate: 1.5, mental: -1 } },
  { id: 'ce_03', cond: ceo, w: 2, tag: 'hotfix', text: '새벽 2시, 혼자 서버를 배포했다. 대표 겸 인프라 담당이다.', eff: { infra: 1.5, impl: 1, health: -2 } },
  { id: 'ce_04', cond: (s) => ceo(s) && s.startup.team >= 1, w: 2, tag: 'feat', text: '팀원들과 첫 OKR을 세웠다.', eff: { lead: 2, talk: 1 } },

  // ───── 학생·복무 ─────
  { id: 'st_c1', cond: (s) => stg('univ')(s) && s.school.major === 'cs', w: 2, tag: 'chore', text: '자료구조 과제로 레드블랙 트리를 구현했다. 밤을 새웠다.', eff: { ds: 2, persist: 1, health: -1 } },
  { id: 'st_c2', cond: (s) => stg('univ')(s) && s.school.major === 'cs', w: 2, tag: 'chore', text: '운영체제 수업에서 스케줄러를 직접 짜 봤다.', eff: { infra: 1, debug: 1, ds: 0.5 } },
  { id: 'st_c3', cond: stg('univ'), w: 1.5, tag: 'hotfix', text: '팀 프로젝트 마감 전날 git 충돌이 터졌다. 다 같이 화면 공유를 했다.', eff: { talk: 1, debug: 1, mental: -1 } },
  { id: 'st_c4', cond: (s) => stg('middle', 'high')(s) && s.focus.includes('s_code'), w: 2, tag: 'feat', text: '처음 만든 웹페이지를 친구들에게 공유했다.', eff: { impl: 1.5, curiosity: 1, confidence: 1 } },
  { id: 'st_c5', cond: (s) => stg('middle', 'high')(s) && (s.focus.includes('s_code') || s.focus.includes('s_algo')), w: 2, tag: 'chore', text: '알고리즘 사이트에서 100문제를 채웠다.', eff: { algorithm: 2, persist: 1 } },
  { id: 'st_c6', cond: stg('bootcamp', 'academy'), w: 2, tag: 'chore', text: '밤 11시까지 남아 팀 프로젝트 API를 붙였다.', eff: { impl: 2, speed: 1, health: -1 } },
  { id: 'st_c7', cond: (s) => stg('military')(s) && s.flags.milIT, w: 2, tag: 'chore', text: '부대 서버 점검을 했다. 리눅스 명령어가 손에 붙었다.', eff: { infra: 1.5 } },
  { id: 'st_c8', cond: stg('military'), tag: 'chore', text: '연등 시간에 코딩 책을 몇 장 읽었다.', eff: { learn: 1, impl: 0.5 } },
  { id: 'st_c9', cond: stg('skw'), w: 2, tag: 'chore', text: '사수의 코드 리뷰를 받으며 실무 코드를 배웠다.', eff: { quality: 1.5, speed: 1 } },
];
