// 이벤트 데이터. 엔진 코드를 고치지 않고 여기만 추가·수정하면 된다.
//
// 필드
//  id, title, type: 'auto' | 'choice', tag: 로그 접두어(feat/fix/chore/refactor/revert/hotfix/release)
//  weight: 숫자 또는 (s) => 숫자. 0이면 랜덤으로 뽑히지 않는다(시스템이 직접 큐에 넣는 이벤트)
//  once: 한 판에 한 번만
//  cond: (s) => boolean
//  text: 문자열 또는 (s) => 문자열. [이름], [회사이름] 치환
//  effects: auto 효과. { 실력/멘탈 등 수치..., log, tag, run(s, g) }
//  choices: [{ label, show?(s), check?(s) => 확률, success, fail, effects }]
//  interview: true 면 면접 압박 질문. 선택지에 chance(s, base) => 최종 통과 확률
//
// 효과 키: skill mental health network assets burnout commits promo incidents
//          cash product users team (창업)
// g(엔진 API): addMod(key, value, months, opts) flag(k, v) count(k, n) queue(id) schedule(id, months)
//          startApply(opts) setJobless(reason) leave(months) end(id) found(opts) salaryPct(p) closeStartup()

import { hasStatus } from '../core.js';
import { pitchChance, canAskIpo } from '../startup.js';
import { estValue, saleShare, declineSale, SALE_RANGE } from '../company.js';
import { statCheck as sc, chance, pick, rand, randInt, has, employed, jobless, ceo, working, isType, yearsAt } from '../rules.js';

const st = (s) => s.stats;
const su = (s) => s.startup;

export const EVENTS = [
  // ───────────── 취준 ─────────────
  {
    id: 'job_01', title: '서류 광탈', type: 'auto', tag: 'revert', weight: 3, cond: jobless,
    text: '지원한 12곳 중 11곳에서 탈락 메일이 왔다.',
    effects: { mental: -5 },
  },
  {
    id: 'job_02', title: '코테 한 문제 차이', type: 'choice', tag: 'chore', weight: 2, cond: jobless,
    text: '4문제 중 3문제를 풀었는데 마지막 문제가 아깝다.',
    choices: [
      { label: '바로 다음 코테를 준비한다', effects: { skill: 3, mental: -3, log: '다음 코테 준비에 돌입' } },
      { label: '하루 쉰다', effects: { mental: 5, log: '하루 푹 쉬었다' } },
      { label: '틀린 문제를 블로그에 풀이로 정리한다', effects: { algo: 3, comm: 2, mental: -1, log: '풀이 글을 올렸다. 댓글로 더 좋은 풀이를 배웠다' } },
      { label: '같이 준비할 스터디원을 모은다', effects: { algo: 2, network: 3, mental: 1, log: '코테 스터디를 만들었다', run: (s, g) => g.flag('studyGroup') } },
    ],
  },
  {
    id: 'job_03', title: '과제 전형', type: 'choice', tag: 'feat', weight: 2, cond: jobless,
    text: '주말 동안 API 서버를 만들어 오라는 과제를 받았다.',
    choices: [
      {
        label: '밤새 완성도를 높인다', hint: '코딩', check: (s) => sc(st(s).coding, 40),
        success: { health: -2, log: '과제 통과, 면접으로 직행', run: (s, g) => g.startApply({ pickAffordable: true, skipTo: 'interview' }) },
        fail: { mental: -5, health: -2, log: '밤샜는데 탈락' },
      },
      {
        label: '요구사항만 맞춘다', check: () => 0.5,
        success: { log: '과제 통과, 면접으로', run: (s, g) => g.startApply({ pickAffordable: true, skipTo: 'interview' }) },
        fail: { mental: -2, log: '과제 탈락' },
      },
      {
        label: '설계 문서와 테스트까지 꼼꼼히 챙긴다', hint: '설계', check: (s) => sc(st(s).design, 35),
        success: { design: 2, log: '"README가 인상적이었어요" — 면접으로', run: (s, g) => g.startApply({ pickAffordable: true, skipTo: 'interview' }) },
        fail: { design: 2, mental: -3, log: '문서는 좋았는데 기능이 덜 됐다' },
      },
    ],
  },
  {
    id: 'job_04', title: '부트캠프 동기 합격 소식', type: 'auto', tag: 'chore', weight: 2,
    cond: (s) => jobless(s) && s.origin === 'bootcamp',
    text: '같이 공부한 동기가 먼저 합격했다.',
    effects: { mental: -3, network: 2 },
  },
  {
    id: 'job_05', title: '아르바이트', type: 'choice', tag: 'chore', weight: 6,
    cond: (s) => jobless(s) && s.family === 'tight' && !s.mods.some((m) => m.tag === 'parttime'),
    text: '생활비가 바닥났다.',
    choices: [
      {
        label: '주 4일 편의점 알바를 한다', effects: {
          log: '편의점 알바 시작 (3개월간 자산 +80/월, 실력 성장 절반)',
          run: (s, g) => { g.addMod('assetsPerMonth', 80, 3, { tag: 'parttime' }); g.addMod('skillGrowth', 0.5, 3, { tag: 'parttime' }); },
        },
      },
      { label: '버틴다', effects: { mental: -8, log: '라면으로 버텼다' } },
      {
        label: '과외를 한다', show: (s) => st(s).academic >= 50, effects: {
          comm: 2, log: '과외를 시작했다 (3개월간 자산 +120/월)',
          run: (s, g) => { g.addMod('assetsPerMonth', 120, 3, { tag: 'parttime' }); g.addMod('skillGrowth', 0.8, 3, { tag: 'parttime' }); },
        },
      },
      { label: '외주 개발을 받는다', show: (s) => st(s).coding >= 30, hint: '코딩', check: (s) => sc(st(s).coding, 40),
        success: { assets: 300, coding: 3, log: '외주 개발로 300만원을 벌었다', run: (s, g) => g.addMod('parttimeDone', 1, 3, { tag: 'parttime' }) },
        fail: { assets: 100, mental: -6, log: '외주 요구사항이 끝없이 바뀌었다' } },
    ],
  },
  {
    id: 'job_06', title: '포트폴리오 피드백', type: 'choice', tag: 'chore', weight: 2, cond: jobless,
    text: '현업 개발자에게 포트폴리오 피드백을 받을 기회가 생겼다.',
    choices: [
      {
        label: '신청한다', hint: '코딩', check: (s) => sc(st(s).coding, 25),
        success: { network: 3, skill: 2, log: '알찬 피드백을 받았다' },
        fail: { network: 3, skill: 2, mental: -5, log: '"이건 다시 만드는 게 낫겠어요"' },
      },
      { label: '아직 자신이 없다', effects: { log: '다음 기회로 미뤘다' } },
      { label: '현업 개발자에게 커피챗을 요청한다', hint: '소통', check: (s) => sc(st(s).comm, 30),
        success: { network: 5, comm: 2, log: '커피챗에서 레퍼럴 이야기까지 나왔다', run: (s, g) => g.flag('mentorContact') },
        fail: { mental: -2, log: '읽씹당했다' } },
    ],
  },
  {
    id: 'job_07', title: '눈 낮추기', type: 'choice', tag: 'refactor', weight: 0,
    text: '1년째 취업이 안 된다.',
    choices: [
      { label: 'SI 업체에 지원한다 (서류 거의 통과)', effects: { log: 'SI 업체에 지원', run: (s, g) => g.startApply({ type: 'si', docBonus: 0.6 }) } },
      { label: '조금만 더 버틴다', effects: { mental: -10, log: '6개월만 더 해보기로 했다', run: (s) => { s.jobDeadline += 6; } } },
      { label: '다른 길을 알아본다', effects: { log: '다른 길을 알아보기로 했다', run: (s, g) => g.end('end_other') } },
    ],
  },

  // ───────────── 면접 압박 질문 ─────────────
  {
    id: 'job_08', title: '압박 면접', type: 'choice', interview: true, weight: 3,
    text: '"그 프로젝트에서 본인이 한 게 정확히 뭐죠?"',
    choices: [
      { label: '솔직하게 맡은 부분만 말한다', chance: (s, base) => base + Math.max(0, (st(s).network - 30) * 0.005) + 0.1 },
      { label: '팀 전체 성과처럼 말한다', hint: '소통', chance: (s) => sc(st(s).comm, 55) },
      { label: '화이트보드에 구조를 그려 가며 설명한다', hint: '설계', chance: (s, base) => base * 0.5 + sc(st(s).design, 45) * 0.5 + 0.05 },
    ],
  },
  {
    id: 'car_07', title: '경력 공백 질문', type: 'choice', interview: true, weight: 6,
    cond: (s) => jobless(s) && s.joblessMonths >= 6 && s.careerMonths > 0,
    text: '"공백 기간에 뭐 하셨어요?"',
    choices: [
      { label: '사이드 프로젝트를 보여준다', chance: (s, base) => base + (s.counters.sideMonths > 3 ? 0.25 : -0.1) },
      { label: '쉬었다고 솔직히 말한다', hint: '소통', chance: (s) => sc(st(s).comm * 0.6 + st(s).network * 0.4, 35) },
      { label: '그동안 공부한 알고리즘 노트를 보여준다', hint: '알고리즘', chance: (s, base) => base + (st(s).algo >= 45 ? 0.15 : -0.1) },
    ],
  },
  {
    id: 'iv_01', title: '5년 뒤', type: 'choice', interview: true, weight: 2,
    text: '"5년 뒤 본인은 어떤 모습일 것 같나요?"',
    choices: [
      { label: '기술로 인정받는 전문가', chance: (s, base) => base + (st(s).skill >= 50 ? 0.08 : -0.05) },
      { label: '시스템 전체를 설계하는 아키텍트', hint: '설계', chance: (s, base) => base + (st(s).design >= 50 ? 0.1 : -0.08) },
      { label: '팀을 이끄는 사람', hint: '소통', chance: (s, base) => base + (st(s).comm >= 45 ? 0.08 : -0.05) + Math.min(0.12, 0.04 * (s.counters.president || 0)), why: (s) => ((s.counters.president || 0) ? [`반장 경험 ${s.counters.president}회`] : []) },
      { label: '솔직히 잘 모르겠습니다', chance: (s, base) => base - 0.1 },
    ],
  },
  {
    id: 'iv_02', title: '라이브 코딩', type: 'choice', interview: true, weight: 2,
    text: '"화이트보드에 LRU 캐시를 구현해 보시겠어요?"',
    choices: [
      { label: '생각을 말하면서 천천히 푼다', chance: (s, base) => base + 0.05 },
      { label: '최적해부터 바로 쓴다', hint: '알고리즘', chance: (s) => sc(st(s).algo, 55, (s.talent === 'algo' ? 0.15 : 0) + (s.flags.olympiad || s.flags.icpc ? 0.1 : 0)), why: (s) => (s.flags.olympiad || s.flags.icpc ? ['알고리즘 대회 경험'] : []) },
      { label: '테스트 케이스부터 적고 구현한다', hint: '코딩', chance: (s) => sc(st(s).coding * 0.6 + st(s).algo * 0.4, 45) },
    ],
  },
  {
    id: 'iv_03', title: '연봉 질문', type: 'choice', interview: true, weight: 2,
    text: '"희망 연봉은 어느 정도 생각하세요?"',
    choices: [
      { label: '회사 내규를 따르겠습니다', chance: (s, base) => base + 0.03 },
      { label: '구체적인 숫자를 말한다', hint: '소통', chance: (s, base) => base + (st(s).comm - 45) * 0.006 },
      { label: '"다른 오퍼와 비교해 보겠습니다"', hint: '소통', chance: (s, base) => base + (st(s).comm >= 55 ? 0.08 : -0.12) },
    ],
  },
  {
    id: 'iv_04', title: '영어 면접', type: 'choice', interview: true, weight: 0,
    text: '"Tell me about a time you disagreed with your manager."',
    choices: [
      { label: 'STAR 기법으로 차분하게 답한다', chance: (s, base) => base + (s.origin === 'abroad' ? 0.2 : 0) },
      { label: 'Uh... so... 일단 말해 본다', hint: '소통', chance: (s, base) => base - 0.1 + (st(s).comm - 40) * 0.006 },
    ],
  },

  // ───────────── 재직 중 일상 ─────────────
  {
    id: 'work_01', title: '첫 PR 머지', type: 'auto', tag: 'feat', weight: 0, once: true, cond: employed,
    text: '첫 PR이 머지됐다. 리뷰 코멘트는 37개였다.',
    effects: { skill: 2, mental: 3, commits: 12 },
  },
  {
    id: 'work_02', title: '레거시 코드', type: 'choice', tag: 'refactor', weight: 2, cond: employed,
    text: '10년 된 코드에 "절대 건드리지 마시오"라는 주석이 있다.',
    choices: [
      {
        label: '리팩터링한다', hint: '설계', check: (s) => sc(st(s).design, 55, (s.flags.legacyHero ? 0.1 : 0) - 0.08 * (s.counters.brokeProd || 0)),
        why: (s) => [s.flags.legacyHero && '레거시 해결사', (s.counters.brokeProd || 0) && `장애 낸 전력 ${s.counters.brokeProd}회`].filter(Boolean),
        success: { design: 6, coding: 2, network: 3, commits: 120, log: '레거시를 깔끔하게 걷어냈다', run: (s, g) => g.flag('legacyHero') },
        fail: { log: '건드리지 말라는 데는 이유가 있었다', run: (s, g) => { g.count('brokeProd'); g.queue('inc_01'); } },
      },
      { label: '주석을 하나 더 단다', effects: { mental: 2, log: '"정말로 건드리지 마시오" 주석 추가' } },
      {
        label: '테스트 코드부터 붙인다', hint: '코딩', check: (s) => sc(st(s).coding, 45),
        success: { coding: 3, design: 2, commits: 80, tag: 'fix', log: '테스트로 감싸 두니 레거시가 덜 무섭다' },
        fail: { mental: -4, log: '테스트를 짜다가 한 달이 갔다' },
      },
      { label: '원작자를 수소문해 물어본다', hint: '소통', check: (s) => sc(st(s).comm * 0.5 + st(s).network * 0.5, 45),
        success: { network: 3, design: 2, log: '퇴사한 원작자가 메신저로 비밀을 알려 줬다' },
        fail: { mental: -2, log: '원작자도 기억이 안 난다고 했다' } },
    ],
  },
  {
    id: 'work_03', title: '금요일 오후 배포', type: 'choice', tag: 'hotfix', weight: 2, cond: employed,
    text: 'PM이 오늘 꼭 배포해야 한다고 한다. 금요일 오후 5시다.',
    choices: [
      {
        label: '배포한다', check: (s) => Math.max(0.35, 0.75 - 0.06 * (s.counters.friday || 0) + (s.flags.rollbackReady ? 0.12 : 0)),
        why: (s) => [(s.counters.friday || 0) && `금요일 배포 ${s.counters.friday}회째`, s.flags.rollbackReady && '롤백 준비 습관'].filter(Boolean),
        success: { commits: 30, log: '금요일 배포가 무사히 끝났다', run: (s, g) => g.count('friday') },
        fail: { mental: -10, health: -5, log: '주말 내내 장애 대응', run: (s, g) => g.count('friday') },
      },
      {
        label: '월요일로 미루자고 설득한다', hint: '소통', check: (s) => sc(st(s).comm, 40),
        success: { mental: 2, log: '배포를 월요일로 미뤘다' },
        fail: { mental: -4, network: -2, log: '설득 실패, 결국 금요일 밤 배포', run: (s, g) => g.count('friday') },
      },
      {
        label: '배포하되 롤백 스크립트를 먼저 준비한다', hint: '설계', check: (s) => sc(st(s).design, 50),
        success: { design: 2, mental: 1, log: '롤백 준비 덕분에 마음 편히 퇴근했다', run: (s, g) => { g.count('friday'); g.flag('rollbackReady'); } },
        fail: { mental: -7, health: -3, log: '롤백 스크립트에도 버그가 있었다', run: (s, g) => g.count('friday') },
      },
      { label: '기능 플래그로 꺼 둔 채 배포한다', show: (s) => st(s).coding >= 45, effects: { coding: 2, mental: 1, log: '기능 플래그 뒤에 숨겨서 배포했다. 월요일에 켜면 된다' } },
    ],
  },
  {
    id: 'work_04', title: '코드리뷰 전쟁', type: 'choice', tag: 'chore', weight: 2, cond: employed,
    text: '시니어와 변수명 하나로 코멘트가 40개째 오가고 있다.',
    choices: [
      {
        label: '내 의견을 끝까지 설명한다', hint: '설계', check: (s) => sc(st(s).design, 50, (s.talent === 'nunchi' ? 0.15 : 0) + (s.company && s.company.seniorAlly ? 0.15 : 0)),
        why: (s) => (s.company && s.company.seniorAlly ? ['선배의 신뢰'] : []),
        success: { skill: 2, log: '논리로 설득했다' },
        fail: { skill: 2, network: -3, log: '이겼지만 관계가 서먹해졌다' },
      },
      { label: '그냥 바꾼다', effects: { mental: -2, log: '변수명을 바꿨다' } },
      { label: '커피 마시면서 이야기하자고 한다', hint: '소통', check: (s) => sc(st(s).comm, 45),
        success: { network: 3, comm: 2, log: '5분 대화로 40개 코멘트가 정리됐다. 선배와 가까워졌다', run: (s) => { if (s.company) s.company.seniorAlly = true; } },
        fail: { mental: -3, log: '커피 마시면서도 변수명 이야기만 했다' } },
      { label: '팀 코딩 컨벤션 문서를 만들자고 제안한다', effects: { design: 2, comm: 1, mental: -1, promo: 1, log: '다음부터는 컨벤션 문서로 결론 내기로 했다' } },
    ],
  },
  {
    id: 'work_05', title: '회의만 6개', type: 'auto', tag: 'chore', weight: 2,
    cond: (s) => employed(s) && s.rank >= 1,
    text: '하루에 회의가 6개라 코드는 퇴근 후에 짰다.',
    effects: { mental: -4, health: -2 },
  },
  {
    id: 'work_06', title: '기획 변경', type: 'choice', tag: 'revert', weight: 2, cond: employed,
    text: '2주 동안 만든 기능이 출시 직전에 기획 변경으로 사라졌다.',
    choices: [
      { label: '받아들인다', effects: { mental: -6, log: '만든 기능을 조용히 지웠다' } },
      { label: 'PM에게 변경 이유를 묻는다', hint: '소통', check: (s) => sc(st(s).comm, 45),
        success: { comm: 2, network: 2, mental: -2, tag: 'chore', log: 'PM이 미안해하며 다음 분기 우선순위를 약속했다' },
        fail: { mental: -8, log: '"위에서 정한 거라서요"' } },
      { label: '재사용할 수 있는 부분을 모듈로 살린다', hint: '설계', check: (s) => sc(st(s).design, 45),
        success: { design: 3, mental: -2, tag: 'refactor', log: '절반은 공용 모듈로 살렸다' },
        fail: { mental: -6, log: '살릴 게 별로 없었다' } },
    ],
  },
  {
    id: 'work_07', title: '신입 멘토링', type: 'choice', tag: 'feat', weight: 2,
    cond: (s) => employed(s) && s.careerMonths >= 24,
    text: '신입의 멘토를 맡게 됐다.',
    choices: [
      { label: '열심히 가르친다', effects: { network: 5, mental: -3, promo: 3, log: '신입이 무럭무럭 자랐다', run: (s, g) => { g.flag('goodMentor'); g.schedule('work_mentee', 30); } } },
      { label: '문서만 던져준다', effects: { mental: 1, log: '위키 링크를 보냈다', run: (s, g) => g.flag('mentee_neglect', s.t + 12) } },
      { label: '페어 프로그래밍으로 같이 짠다', effects: { coding: 2, comm: 3, mental: -2, promo: 2, log: '같이 짜면서 나도 배웠다', run: (s, g) => { g.flag('goodMentor'); g.schedule('work_mentee', 30); } } },
    ],
  },
  {
    id: 'work_08', title: '기술 부채 회의', type: 'choice', tag: 'refactor', weight: 2, cond: employed,
    text: '리팩터링 기간을 달라고 할 기회가 왔다.',
    choices: [
      {
        label: '데이터로 설득한다', hint: '설계·소통', check: (s) => sc(st(s).design * 0.5 + st(s).comm * 0.5, 45, (s.flags.legacyHero ? 0.12 : 0) - 0.08 * (s.counters.brokeProd || 0)),
        why: (s) => [s.flags.legacyHero && '레거시 해결사', (s.counters.brokeProd || 0) && '장애 낸 전력'].filter(Boolean),
        success: { skill: 2, promo: 2, log: '리팩터링 스프린트 확보', run: (s, g) => g.addMod('incidentRisk', 0.5, 12, { scope: 'company', tag: 'techDebt' }) },
        fail: { mental: -3, log: '"그건 다음 분기에 하죠"' },
      },
      { label: '기능 개발을 우선한다', effects: { promo: 1, log: '기능 개발 우선' } },
      { label: '기능 개발하면서 조금씩 갚는다', effects: { design: 2, mental: -2, log: '보이스카우트 규칙: 만진 코드는 조금 더 깨끗하게', run: (s, g) => g.addMod('incidentRisk', 0.8, 12, { scope: 'company', tag: 'techDebt' }) } },
    ],
  },
  {
    id: 'work_09', title: 'AI 코딩 도구 도입', type: 'choice', tag: 'feat', weight: 3, once: true, cond: (s) => employed(s) && s.t >= 6,
    text: '회사가 AI 코딩 도구를 전면 도입했다.',
    choices: [
      { label: '적극 활용한다', effects: { log: 'AI와 페어 프로그래밍 시작 (업무 효율 +20%)', run: (s, g) => { g.flag('aiAdopt'); g.addMod('workEff', 0.2, 9999, { tag: 'aiPair' }); } } },
      { label: '핵심 로직은 직접 짠다', effects: { skill: 1, log: '핵심 로직은 손으로 짜기로 했다', run: (s, g) => g.flag('aiManual') } },
    ],
  },
  {
    id: 'work_10', title: 'AI가 짠 코드', type: 'choice', tag: 'hotfix', weight: 3,
    cond: (s) => working(s) && (s.flags.aiAdopt || s.items.ai > 0),
    text: '리뷰 없이 머지한 AI 생성 코드에서 이상한 동작이 발견됐다.',
    choices: [
      {
        label: '직접 원인을 찾는다', hint: '코딩', check: (s) => sc(st(s).coding, 50, s.talent === 'debug' ? 0.2 : 0),
        success: { skill: 3, log: '원인을 찾아 고쳤다', run: (s, g) => g.count('aiDepend') },
        fail: { mental: -5, log: '하루 종일 헤맸다', run: (s, g) => g.count('aiDepend') },
      },
      {
        label: 'AI에게 다시 고쳐 달라고 한다', check: () => 0.6,
        success: { mental: 1, log: 'AI가 고쳤다. 왜 고쳐졌는지는 모른다', run: (s, g) => g.count('aiDepend') },
        fail: { mental: -6, log: '더 꼬였다', run: (s, g) => g.count('aiDepend') },
      },
      { label: '팀에 AI 코드 리뷰 규칙을 제안한다', hint: '소통', check: (s) => sc(st(s).comm * 0.5 + st(s).design * 0.5, 45),
        success: { design: 2, promo: 2, log: 'AI 생성 코드도 리뷰 필수로 바뀌었다', run: (s, g) => g.addMod('incidentRisk', 0.8, 12, { scope: 'company', tag: 'techDebt' }) },
        fail: { mental: -3, log: '"그럼 속도가 느려지잖아요"' } },
    ],
  },
  {
    id: 'work_11', title: '야근 시즌', type: 'auto', tag: 'chore', weight: 3,
    cond: (s) => employed(s) && s.company.overtime === 2,
    text: '이번 달 퇴근 시간은 평균 밤 11시였다.',
    effects: { health: -6, mental: -5, commits: 200 },
  },
  {
    id: 'work_12', title: '사내 해커톤', type: 'choice', tag: 'feat', weight: 1.5, cond: employed,
    text: '사내 해커톤이 열렸다.',
    choices: [
      {
        label: '참가한다', check: (s) => Math.min(0.7, 0.25 + 0.1 * (s.counters.hackWin || 0)), why: (s) => ((s.counters.hackWin || 0) ? [`해커톤 수상 ${s.counters.hackWin}회`] : []),
        success: { network: 4, skill: 3, promo: 5, commits: 80, log: '해커톤 입상!', run: (s, g) => g.count('hackWin') },
        fail: { network: 4, skill: 3, commits: 80, log: '입상은 못 했지만 재밌었다' },
      },
      { label: '쉰다', effects: { mental: 3, log: '해커톤 대신 휴식' } },
      { label: '심사위원을 맡는다', show: (s) => st(s).comm >= 50 && s.rank >= 1, effects: { network: 5, comm: 2, promo: 2, log: '해커톤 심사위원을 맡았다' } },
    ],
  },
  {
    id: 'work_13', title: '점심 메뉴', type: 'auto', tag: 'chore', weight: 1.5, cond: employed,
    text: '오늘도 점심 메뉴를 정하는 데 20분이 걸렸다.',
    effects: {},
  },
  {
    id: 'work_14', title: '재택 근무 종료', type: 'auto', tag: 'hotfix', weight: 1, once: true, cond: (s) => employed(s) && s.t > 12,
    text: '회사가 전면 출근으로 바꿨다. 통근 왕복 2시간.',
    effects: { mental: -5, run: (s, g) => g.addMod('healthPerMonth', -0.3, 9999, { scope: 'company', tag: 'commute' }) },
  },
  {
    id: 'work_15', title: '칭찬 메시지', type: 'auto', tag: 'feat', weight: 1.5, cond: employed,
    text: 'CS 팀에서 "이번 개선 덕분에 문의가 절반으로 줄었어요"라는 메시지가 왔다.',
    effects: { mental: 6 },
  },
  {
    id: 'work_16', title: '사내 정치', type: 'choice', tag: 'chore', weight: 1.2, cond: (s) => employed(s) && s.rank >= 1,
    text: '두 팀장이 서로 내 프로젝트를 가져가겠다고 한다.',
    choices: [
      {
        label: '힘 있는 쪽에 붙는다', check: (s) => (s.talent === 'nunchi' ? 0.8 : 0.45),
        success: { promo: 6, network: 2, log: '줄을 잘 섰다', run: (s) => { s.company.faction = 'win'; } },
        fail: { promo: -4, mental: -5, log: '줄을 잘못 섰다', run: (s) => { s.company.faction = 'lose'; } },
      },
      { label: '중립을 지킨다', effects: { mental: -2, log: '양쪽 다 서운해했다' } },
      { label: '두 팀장과 각각 1:1로 이야기한다', hint: '소통', check: (s) => sc(st(s).comm, 55, s.talent === 'nunchi' ? 0.15 : 0),
        success: { promo: 4, network: 3, log: '양쪽 다 내 편으로 만들었다', run: (s) => { s.company.faction = 'win'; } },
        fail: { mental: -4, log: '양쪽 모두에게 박쥐로 찍혔다' } },
    ],
  },

  {
    id: 'work_18', title: '새 프레임워크 논쟁', type: 'choice', tag: 'refactor', weight: 1.5, cond: (s) => employed(s) && s.careerMonths >= 12,
    text: '팀에서 요즘 뜨는 새 프레임워크로 갈아타자는 이야기가 나왔다.',
    choices: [
      { label: '도입을 주도한다', hint: '설계', check: (s) => sc(st(s).design, 55),
        success: { design: 4, coding: 2, promo: 4, log: '마이그레이션을 성공적으로 이끌었다' },
        fail: { mental: -6, promo: -2, log: '마이그레이션이 반년째 끝나지 않는다' } },
      { label: '작은 프로젝트에 먼저 실험해 보자고 한다', hint: '소통', check: (s) => sc(st(s).comm * 0.5 + st(s).design * 0.5, 45),
        success: { design: 2, comm: 2, promo: 2, log: 'PoC 결과로 팀이 합리적인 결정을 내렸다' },
        fail: { mental: -2, log: '실험은 흐지부지됐다' } },
      { label: '기존 스택을 지키자고 한다', effects: { mental: 1, log: '"지루한 기술이 최고다"' } },
      { label: '조용히 따라간다', effects: { coding: 1, log: '결정되는 대로 따라가기로 했다' } },
    ],
  },
  {
    id: 'work_19', title: '주니어의 질문 폭탄', type: 'choice', tag: 'chore', weight: 1.5, cond: (s) => employed(s) && s.rank >= 1,
    text: '옆자리 주니어가 하루에 질문을 스무 개씩 한다.',
    choices: [
      { label: '하나하나 자세히 설명한다', effects: { comm: 3, network: 2, mental: -3, promo: 1, log: '주니어가 눈에 띄게 성장했다' } },
      { label: '자주 묻는 질문을 문서로 만든다', effects: { design: 2, comm: 1, mental: -1, promo: 2, log: '온보딩 문서가 팀 표준이 됐다' } },
      { label: '하루 30분 질문 시간을 정한다', hint: '소통', check: (s) => sc(st(s).comm, 40),
        success: { comm: 2, mental: 2, log: '질문 시간이 생기자 서로 편해졌다' },
        fail: { network: -2, log: '주니어가 서운해했다' } },
      { label: '바쁘다고 한다', effects: { mental: 1, network: -2, log: '주니어가 더 이상 묻지 않는다' } },
    ],
  },
  {
    id: 'work_20', title: '설계 리뷰', type: 'choice', tag: 'feat', weight: 1.5, cond: (s) => employed(s) && s.careerMonths >= 24,
    text: '새 서비스의 설계 리뷰에서 발표를 맡았다.',
    choices: [
      { label: '다이어그램을 정성껏 그려 간다', hint: '설계', check: (s) => sc(st(s).design, 50),
        success: { design: 3, promo: 3, log: '"이 설계 문서 템플릿으로 써도 돼요?"' },
        fail: { design: 1, mental: -4, log: '질문 공세에 무너졌다' } },
      { label: '트레이드오프를 솔직히 공유한다', hint: '소통', check: (s) => sc(st(s).comm * 0.6 + st(s).design * 0.4, 45),
        success: { comm: 2, design: 2, network: 2, log: '모두가 납득한 결정을 내렸다' },
        fail: { mental: -3, log: '결정이 다음 회의로 미뤄졌다' } },
      { label: '시니어에게 발표를 넘긴다', effects: { mental: 2, promo: -1, log: '발표를 넘기고 메모만 했다' } },
    ],
  },
  {
    id: 'job_09', title: '사이드 프로젝트 팀원 모집', type: 'choice', tag: 'feat', weight: 1.5, cond: jobless,
    text: '커뮤니티에 사이드 프로젝트 팀원 모집 글이 올라왔다.',
    choices: [
      { label: '개발자로 합류한다', effects: { coding: 3, network: 3, mental: -2, log: '사이드 프로젝트 팀에 합류했다', run: (s, g) => g.count('sideMonths', 3) } },
      { label: '팀장을 자원한다', hint: '소통', check: (s) => sc(st(s).comm, 40),
        success: { comm: 3, design: 2, network: 4, log: '팀을 이끌어 서비스를 출시했다', run: (s, g) => g.flag('sidePortfolio') },
        fail: { mental: -4, log: '팀이 한 달 만에 흩어졌다' } },
      { label: '포트폴리오에 집중한다', effects: { coding: 1, log: '혼자 하는 게 낫다고 생각했다' } },
    ],
  },

  {
    id: 'work_mentee', title: '예전 멘티의 연락', type: 'choice', tag: 'feat', weight: 0, cond: employed,
    text: '예전에 가르쳤던 신입이 다른 회사 팀장이 됐다며 연락이 왔다. "선배, 저희 팀에 오실래요?"',
    choices: [
      { label: '이야기를 들어본다', effects: { network: 4, mental: 5, log: '멘티의 레퍼럴로 지원', run: (s, g) => { if (s.mode === 'employed') g.startApply({ better: true, referral: true }); } } },
      { label: '고맙다고만 한다', effects: { network: 5, mental: 6, log: '뿌듯한 마음으로 거절했다' } },
    ],
  },
  {
    id: 'inc_audit', title: '보안 감사', type: 'choice', tag: 'hotfix', weight: 0, cond: (s) => employed(s) && s.flags.coverUp,
    text: '보안 감사팀이 예전 DB 로그를 하나씩 들여다보고 있다. 그날 밤의 기록도 거기 있다.',
    choices: [
      { label: '먼저 털어놓는다', effects: { mental: -8, network: -3, promo: -10, log: '예전 실수를 고백했다. 징계는 받았지만 마음은 편하다', run: (s) => { s.flags.coverUp = false; } } },
      { label: '모른 척한다', check: () => 0.5,
        success: { mental: -4, log: '감사는 그냥 지나갔다. 아직은.', run: (s, g) => g.schedule('inc_audit', 24) },
        fail: { mental: -15, network: -8, log: '감사에서 은폐가 드러나 해고됐다', run: (s, g) => { s.flags.coverUp = false; g.setJobless('해고'); } } },
    ],
  },
  {
    id: 'ill_01', title: '독감', type: 'auto', tag: 'hotfix', weight: 1, cond: (s) => s.mode !== 'student' && s.t - (s.flags.fluT ?? -99) >= 24,
    text: '독감에 걸렸다. 열이 39도까지 올랐다.',
    effects: { health: -4, run: (s, g) => { g.flag('fluT', s.t); g.addMod('healthPerMonth', -3, 1, { tag: 'flu' }); g.addMod('mentalPerMonth', -1, 1, { tag: 'flu' }); } },
  },
  {
    id: 'ill_02', title: '허리 디스크', type: 'choice', tag: 'hotfix', weight: 1.5, cond: (s) => s.mode !== 'student' && st(s).health < 40 && s.age >= 28 && !hasStatus(s, 'back'),
    text: '아침에 허리를 펴다 비명을 질렀다. 디스크 진단을 받았다.',
    choices: [
      { label: '병원 치료를 꾸준히 받는다 (150만원)', effects: { assets: -150, log: '도수치료를 3개월 받았다', run: (s, g) => g.addMod('healthPerMonth', -0.5, 3, { tag: 'back' }) } },
      { label: '필라테스를 시작한다 (60만원)', effects: { assets: -60, mental: 1, log: '코어 근육을 키우기로 했다', run: (s, g) => { g.addMod('healthPerMonth', -0.3, 4, { tag: 'back' }); g.addMod('exerciseEff', 1.3, 4, { tag: 'back' }); } } },
      { label: '참는다', effects: { mental: -2, log: '파스를 붙이고 출근했다', run: (s, g) => { g.addMod('healthPerMonth', -1, 9, { tag: 'back' }); g.addMod('mentalPerMonth', -0.3, 9, { tag: 'back' }); } } },
    ],
  },
  {
    id: 'ill_03', title: '위염', type: 'auto', tag: 'hotfix', weight: 1.5, cond: (s) => s.mode !== 'student' && st(s).mental < 35 && !hasStatus(s, 'gastritis'),
    text: '스트레스 때문인지 속이 계속 쓰리다. 위염 진단을 받았다.',
    effects: { assets: -20, run: (s, g) => { g.addMod('healthPerMonth', -0.7, 3, { tag: 'gastritis' }); g.addMod('mentalPerMonth', -0.3, 3, { tag: 'gastritis' }); } },
  },
  {
    id: 'ill_04', title: '불면증', type: 'choice', tag: 'hotfix', weight: 2, cond: (s) => s.mode !== 'student' && s.burnout >= 60 && !hasStatus(s, 'insomnia'),
    text: '새벽 4시인데 잠이 오지 않는다. 내일 할 일이 머릿속을 떠다닌다.',
    choices: [
      { label: '병원에서 상담을 받는다 (30만원)', effects: { assets: -30, log: '수면 클리닉에 다니기 시작했다', run: (s, g) => g.addMod('mentalPerMonth', -0.5, 2, { tag: 'insomnia' }) } },
      { label: '휴대폰을 끄고 운동을 시작한다', effects: { health: 2, log: '밤 10시 이후엔 휴대폰을 끄기로 했다', run: (s, g) => g.addMod('mentalPerMonth', -0.4, 3, { tag: 'insomnia' }) } },
      { label: '그냥 참는다', effects: { log: '불면이 몇 달째 이어졌다', run: (s, g) => g.addMod('mentalPerMonth', -1, 6, { tag: 'insomnia' }) } },
    ],
  },
  {
    id: 'ill_05', title: '안구건조증', type: 'auto', tag: 'chore', weight: 1, cond: (s) => s.mode === 'employed' && !hasStatus(s, 'eyes'),
    text: '모니터를 하루 14시간 봤더니 눈이 뻑뻑하다. 인공눈물이 필수품이 됐다.',
    effects: { run: (s, g) => g.addMod('mentalPerMonth', -0.2, 4, { tag: 'eyes' }) },
  },
  {
    id: 'ill_06', title: '운동 부상', type: 'auto', tag: 'hotfix', weight: 2, cond: (s) => s.focus.includes('exercise') && !hasStatus(s, 'injury'),
    text: '의욕이 앞서서 무게를 너무 올렸다. 어깨를 다쳤다.',
    effects: { health: -3, run: (s, g) => g.addMod('exerciseEff', 0.3, 2, { tag: 'injury' }) },
  },

  // ───────────── 장애와 위기 ─────────────
  {
    id: 'inc_01', title: '새벽 3시 호출', type: 'choice', tag: 'fix',
    weight: (s) => (['infra', 'backend'].includes(s.field) ? 4 : 2) * (s.modMult('incidentRisk')),
    cond: working,
    text: '새벽 3시, 장애 알림이 울렸다.',
    choices: [
      {
        label: '혼자 해결한다', hint: '코딩·설계', check: (s) => sc((st(s).coding + st(s).design) / 2, 55, s.talent === 'debug' ? 0.2 : 0),
        success: { skill: 4, network: 3, health: -2, incidents: 1, commits: 20, log: '새벽 3시 장애를 혼자 막아냈다', run: (s, g) => { if (chance(0.5)) g.queue('inc_05'); } },
        fail: { mental: -10, health: -3, log: '해결 못 하고 아침을 맞았다', run: (s, g) => g.queue('inc_05') },
      },
      { label: '팀원을 깨운다', effects: { network: -2, incidents: 1, tag: 'fix', log: '팀원과 함께 장애를 해결했다' } },
      { label: '일단 직전 배포로 롤백한다', hint: '설계', check: (s) => sc(st(s).design, 40),
        success: { incidents: 1, mental: -2, tag: 'fix', log: '롤백 5분 만에 복구. 원인은 아침에 찾기로 했다' },
        fail: { mental: -6, log: 'DB 마이그레이션 때문에 롤백이 안 됐다', run: (s, g) => g.queue('inc_05') } },
    ],
  },
  {
    id: 'inc_02', title: '프로덕션 DB 실수', type: 'choice', tag: 'hotfix',
    weight: (s) => (st(s).skill < 40 ? 2 : 0.6) * s.modMult('incidentRisk'), cond: employed,
    text: 'WHERE 없는 UPDATE를 실행해버렸다.',
    choices: [
      { label: '바로 보고한다', effects: { mental: -10, skill: 2, log: '바로 보고했고 백업에서 복구했다' } },
      { label: 'DBA에게 조용히 도움을 요청한다', effects: { mental: -6, network: -1, comm: 1, tag: 'fix', log: 'DBA가 한숨을 쉬며 복구해 줬다. 커피 한 달 쿠폰을 샀다' } },
      {
        label: '몰래 복구를 시도한다', check: () => 0.3,
        success: { mental: -3, log: '아무도 모르게 복구했다', run: (s, g) => { g.flag('coverUp'); g.schedule('inc_audit', 12 + Math.floor(Math.random() * 24)); } },
        fail: { mental: -15, network: -8, log: '은폐 시도가 들통나 해고됐다', run: (s, g) => g.setJobless('해고') },
      },
    ],
  },
  {
    id: 'inc_03', title: '보안 사고', type: 'auto', tag: 'hotfix', weight: 0.5, cond: working,
    text: '회사 서버가 털렸다. 한 달 내내 보고서를 썼다.',
    effects: { mental: -12, health: -4 },
  },
  {
    id: 'inc_04', title: '대규모 트래픽', type: 'choice', tag: 'fix', weight: 1.5,
    cond: (s) => isType(s, 'big', 'unicorn', 'early', 'gameco'),
    text: '이벤트 오픈 첫날 트래픽이 평소의 50배다.',
    choices: [
      {
        label: '밤새 스케일 대응한다', hint: '설계', check: (s) => sc(st(s).design, 60, s.talent === 'debug' ? 0.2 : 0),
        success: { network: 8, skill: 3, health: -3, incidents: 1, promo: 4, log: '50배 트래픽을 버텨냈다' },
        fail: { mental: -8, health: -3, log: '서버가 결국 내려갔다', run: (s, g) => g.flag('outage', s.t + 6) },
      },
      { label: '대기열 페이지를 띄운다', effects: { log: '대기열 페이지로 무난하게 넘겼다' } },
      { label: '캐시 레이어를 급히 붙인다', hint: '코딩', check: (s) => sc(st(s).coding, 55),
        success: { coding: 3, incidents: 1, promo: 2, tag: 'fix', log: '캐시 한 줄로 DB 부하가 90% 줄었다' },
        fail: { mental: -6, log: '캐시가 오래된 가격을 보여줘서 더 큰일이 났다', run: (s, g) => g.flag('outage', s.t + 6) } },
    ],
  },
  {
    id: 'inc_05', title: '장애 회고', type: 'auto', tag: 'chore', weight: 0,
    text: (s) => (s.company && s.company.culture === 2 ? '"그래서 이거 누가 배포했어요?" 책임자 찾기 회의가 열렸다.' : '비난 없는 회고 문화 덕분에 오히려 배운 게 많았다.'),
    effects: { run: (s, g) => { if (s.company && s.company.culture === 2) g.apply({ mental: -8 }); else g.apply({ skill: 3 }); } },
  },

  // ───────────── 이직과 커리어 전환 ─────────────
  {
    id: 'car_00', title: '이직 기회', type: 'choice', tag: 'refactor', weight: 0, cond: employed,
    text: (s) => `채용 공고를 보다가 괜찮은 자리를 발견했다. ${s.tmp.offerTypeName || ''}`,
    choices: [
      { label: '지원한다', effects: { log: '이직 지원', run: (s, g) => g.startApply({ type: s.tmp.offerType }) } },
      { label: '지금은 아니다', effects: { log: '공고를 북마크만 했다' } },
    ],
  },
  {
    id: 'car_01', title: '헤드헌터 연락', type: 'choice', tag: 'refactor', weight: 1.5,
    cond: (s) => employed(s) && s.careerMonths >= 24,
    text: '"좋은 포지션이 있어서 연락드렸습니다."',
    choices: [
      { label: '이야기를 들어본다', effects: { log: '헤드헌터와 통화했다', run: (s, g) => g.startApply({ better: true, docBonus: 0.2 }) } },
      { label: '정중히 거절한다', effects: { log: '헤드헌터 제안을 거절했다' } },
      { label: '연봉 정보만 물어본다', effects: { log: '시장 시세를 알게 됐다', run: (s, g) => g.addMod('jobOffer', 1.5, 6, { tag: 'headhunt' }) } },
    ],
  },
  {
    id: 'car_02', title: '레퍼럴 제안', type: 'choice', tag: 'refactor', weight: 1.5,
    cond: (s) => employed(s) && st(s).network >= 50,
    text: '전 동료가 자기 회사로 오라고 한다. 서류는 면제란다.',
    choices: [
      { label: '지원한다', effects: { log: '레퍼럴로 지원', run: (s, g) => g.startApply({ better: true, referral: true }) } },
      { label: '의리를 지킨다', effects: { network: 2, log: '지금 회사에 남기로 했다' } },
    ],
  },
  {
    id: 'car_03', title: '해외 오퍼', type: 'choice', tag: 'refactor', weight: 0.15, once: true,
    cond: (s) => employed(s) && st(s).skill >= 75 && s.rank >= 2 && !s.flags.abroad,
    text: '해외 회사에서 오퍼가 왔다. 연봉은 지금의 두 배.',
    choices: [
      { label: '간다', effects: { log: '짐을 싸서 비행기에 올랐다', run: (s, g) => g.goAbroad() } },
      { label: '한국에 남는다', effects: { log: '한국에 남기로 했다' } },
    ],
  },
  {
    id: 'car_04', title: '관리자 트랙', type: 'choice', tag: 'feat', weight: 2, once: true,
    cond: (s) => employed(s) && s.rank === 2 && s.t - s.rankT >= 24,
    text: '팀장을 맡아 달라는 제안이 왔다.',
    choices: [
      {
        label: '매니저가 된다', effects: {
          log: '개발 팀장이 됐다', tag: 'feat',
          run: (s, g) => { g.flag('manager'); s.rank = 3; g.salaryPct(20); s.rankT = s.t; g.addMod('skillGrowth', 0.5, 9999, { tag: 'manager' }); g.addMod('networkGrowth', 2, 9999, { tag: 'manager' }); },
        },
      },
      { label: '개발자로 남는다', effects: { skill: 1, log: '개발자로 남기로 했다', run: (s, g) => g.flag('declinedManager') } },
    ],
  },
  {
    id: 'car_05', title: '분야 전환', type: 'choice', tag: 'refactor', weight: 1,
    cond: (s) => employed(s) && s.careerMonths >= 36 && !s.flags.switchedField,
    text: '다른 분야가 궁금해졌다.',
    choices: [
      { label: '사내 이동을 신청한다', effects: { skill: -10, log: '분야를 바꿨다', run: (s, g) => g.switchField() } },
      { label: '지금 분야를 판다', effects: { skill: 2, log: '한 우물을 더 깊게 파기로 했다' } },
      { label: '사이드로 다른 분야를 맛만 본다', effects: { coding: 2, design: 1, mental: -2, log: '주말마다 다른 분야 튜토리얼을 따라 했다' } },
    ],
  },
  {
    id: 'car_06', title: '같은 팀 퇴사 러시', type: 'auto', tag: 'revert', weight: 1, cond: (s) => employed(s) && yearsAt(s) >= 1,
    text: '6개월 사이 팀원 넷이 나갔다. 업무가 두 배가 됐다.',
    effects: { mental: -8, run: (s, g) => g.addMod('jobOffer', 1.5, 6, { tag: 'headhunt' }) },
  },
  {
    id: 'car_cto', title: 'CTO 제안', type: 'choice', tag: 'feat', weight: (s) => (s.company && ['early', 'unicorn'].includes(s.company.type) ? 0.8 : 0.25), once: true,
    cond: (s) => employed(s) && s.rank === 3 && st(s).skill >= 70 && st(s).network >= 60 && s.t - s.rankT >= 24,
    text: (s) => `대표가 저녁을 먹자고 했다. "${s.flags.manager ? 'VP of Engineering' : 'CTO'} 맡아 줄 수 있어요?"`,
    choices: [
      { label: '맡는다', effects: { mental: -3, network: 5, log: '개발 조직의 수장이 됐다', tag: 'feat', run: (s, g) => { s.rank = 4; s.rankT = s.t; g.salaryPct(25); } } },
      { label: '아직은 실무가 좋다', effects: { skill: 2, log: '실무에 남기로 했다' } },
    ],
  },

  // ───────────── 회사 흥망 ─────────────
  {
    id: 'com_01', title: '투자 유치', type: 'auto', tag: 'feat', weight: 2,
    cond: (s) => isType(s, 'unicorn', 'early') && s.company.finance >= 60 && s.t - (s.flags.lastFunding || -99) > 18,
    text: '회사가 대규모 투자를 받았다. 스톡옵션 가치도 올랐다.',
    effects: { mental: 5, run: (s, g) => { g.salaryPct(10); s.company.finance = Math.min(100, s.company.finance + 20); g.flag('lastFunding', s.t); } },
  },
  {
    id: 'com_02', title: '권고사직', type: 'choice', tag: 'revert',
    weight: (s) => (s.company && s.company.finance < 20 ? 6 : 0.6),
    cond: (s) => employed(s) && (s.company.finance < 20 || s.market === 'freeze'),
    text: '면담에서 권고사직 이야기가 나왔다.',
    choices: [
      { label: '위로금 받고 나간다', effects: { mental: -5, log: '위로금 받고 퇴사', run: (s, g) => { g.apply({ assets: Math.round(s.salary / 4) }); g.count('layoffs'); g.setJobless('권고사직'); } } },
      {
        label: '버틴다', check: () => 0.5,
        success: { mental: -4, log: '버텼다. 일단은.' },
        fail: { mental: -6, log: '버텼지만 다음 분기 구조조정이 또 예고됐다', run: (s, g) => g.schedule('com_02', 3) },
      },
    ],
  },
  {
    id: 'com_03', title: '폐업', type: 'auto', tag: 'revert', weight: 10,
    cond: (s) => isType(s, 'early', 'unicorn') && s.company.finance < 5,
    text: '회사가 문을 닫았다. 마지막 달 월급은 체불됐다.',
    effects: { mental: -15, run: (s, g) => { g.apply({ assets: -Math.round(s.salary / 12) }); g.count('layoffs'); g.setJobless('폐업'); } },
  },
  {
    id: 'com_04', title: '인수합병', type: 'choice', tag: 'refactor', weight: 0.5,
    cond: (s) => isType(s, 'unicorn', 'early') && s.company.finance >= 40 && yearsAt(s) >= 1,
    text: '회사가 대기업에 인수됐다.',
    choices: [
      { label: '남는다', effects: { mental: -5, log: '인수된 회사에 남았다', run: (s) => { s.company.finance = 85; s.company.type = 'big'; s.company.acquired = true; s.company.optionsLocked = true; } } },
      { label: '락업 끝나고 나간다', effects: { log: '스톡옵션을 현금화하고 나왔다', run: (s, g) => { g.cashOptions(1.2); g.setJobless('자발적 퇴사'); } } },
    ],
  },
  {
    id: 'com_05', title: '정리해고', type: 'auto', tag: 'revert',
    weight: (s) => (s.company && s.company.type === 'foreign' ? 1 : 0.3) * (s.market === 'freeze' ? 2 : 1),
    cond: (s) => employed(s) && (s.company.type === 'foreign' || s.market === 'freeze') && yearsAt(s) >= 0.5,
    text: '새벽 메일 한 통으로 사내 계정이 잠겼다.',
    effects: { mental: -15, run: (s, g) => { g.apply({ assets: Math.round(s.salary / 3) }); g.count('layoffs'); g.setJobless('정리해고'); } },
  },
  {
    id: 'com_06', title: '게임 출시', type: 'choice', tag: 'release', weight: 0, cond: (s) => isType(s, 'gameco'),
    text: '3년 동안 만든 게임이 드디어 출시된다.',
    choices: [
      { label: '출시 버튼을 누른다', effects: { log: '', run: (s, g) => g.gameRelease(0) } },
      { label: '마지막 QA를 한 번 더 돌린다', effects: { health: -3, log: '', run: (s, g) => g.gameRelease(0.08) } },
    ],
  },
  {
    id: 'com_07', title: '크런치', type: 'auto', tag: 'hotfix', weight: 0, cond: (s) => isType(s, 'gameco'),
    text: '출시 전 크런치가 시작됐다. 3개월간 야근이 이어진다.',
    effects: { commits: 300, run: (s, g) => { g.addMod('healthPerMonth', -3, 3, { scope: 'company', tag: 'crunch' }); g.addMod('mentalPerMonth', -3, 3, { scope: 'company', tag: 'crunch' }); } },
  },
  {
    id: 'com_08', title: '파견', type: 'auto', tag: 'chore', weight: 1.5,
    cond: (s) => isType(s, 'si') && !s.mods.some((m) => m.tag === 'dispatch'),
    text: '고객사로 파견을 나갔다. 출퇴근 왕복 3시간.',
    effects: { run: (s, g) => { g.addMod('healthPerMonth', -1, 6, { scope: 'company', tag: 'dispatch' }); g.addMod('skillGrowth', 0.7, 6, { scope: 'company', tag: 'dispatch' }); } },
  },
  {
    id: 'com_09', title: '갑의 요구사항', type: 'choice', tag: 'hotfix', weight: 1.5, cond: (s) => isType(s, 'si'),
    text: '고객사가 오픈 전날 요구사항을 바꿨다.',
    choices: [
      { label: '밤새 반영한다', effects: { health: -5, network: 3, commits: 150, log: '밤새 요구사항을 반영했다' } },
      { label: '변경 범위를 쪼개서 필수만 반영한다', hint: '설계', check: (s) => sc(st(s).design, 45),
        success: { design: 2, network: 2, log: '필수만 넣고 나머지는 2차 오픈으로 넘겼다' },
        fail: { health: -3, mental: -4, log: '"전부 필수입니다"' } },
      {
        label: '일정 조정을 요청한다', hint: '소통', check: (s) => sc(st(s).comm * 0.6 + st(s).network * 0.4, 40),
        success: { mental: 2, log: '일정을 조정했다' },
        fail: { mental: -6, health: -3, log: '조정 실패, 결국 밤샘' },
      },
    ],
  },
  {
    id: 'com_10', title: '레거시 메인프레임', type: 'auto', tag: 'chore', weight: 2, cond: (s) => isType(s, 'finance'),
    text: 'COBOL로 된 정산 배치를 열어 봤다. 작성자는 이미 정년퇴직했다.',
    effects: { mental: -2, skill: 1 },
  },

  // ───────────── 사이드 프로젝트와 성장 ─────────────
  {
    id: 'side_01', title: '사이드 프로젝트 대박', type: 'choice', tag: 'release', weight: 0,
    text: '주말에 만든 서비스가 커뮤니티에서 화제가 됐다. 사용자 1만 명.',
    choices: [
      { label: '퇴사하고 창업한다', show: (s) => s.mode !== 'ceo', effects: { log: '사이드 프로젝트로 창업을 결심했다', run: (s, g) => g.found({ fromSide: true }) } },
      { label: '부업으로 유지한다', effects: { log: '부업으로 굴리기로 했다 (월 +50)', run: (s, g) => { g.addMod('assetsPerMonth', 50, 36, { tag: 'sideIncome' }); g.addMod('mentalPerMonth', -2, 36, { tag: 'sideIncome' }); } } },
      { label: '포트폴리오로만 쓴다', effects: { network: 3, log: '포트폴리오에 한 줄 추가 (이직 서류 +20%)', run: (s, g) => g.flag('sidePortfolio') } },
    ],
  },
  {
    id: 'side_02', title: '기술 블로그 바이럴', type: 'auto', tag: 'feat', weight: 1.5,
    cond: (s) => has(s, 'side') || has(s, 'network'),
    text: '회고 글이 개발자 커뮤니티 메인에 올랐다.',
    effects: { network: 8, run: (s, g) => g.flag('blogViral', s.t + 6) },
  },
  {
    id: 'side_03', title: '오픈소스 기여', type: 'choice', tag: 'feat', weight: 1.5, cond: (s) => s.mode !== 'student' && st(s).coding >= 45,
    text: '자주 쓰는 라이브러리에서 버그를 찾았다.',
    choices: [
      {
        label: 'PR을 보낸다', hint: '코딩', check: (s) => sc(st(s).coding, 40, Math.min(0.24, 0.08 * (s.counters.oss || 0))), why: (s) => ((s.counters.oss || 0) ? [`오픈소스 기여 ${s.counters.oss}회`] : []),
        success: { skill: 3, network: 4, commits: 15, log: 'PR이 머지됐다. 컨트리뷰터 명단에 이름이 올랐다', run: (s, g) => g.count('oss') },
        fail: { skill: 1, log: 'PR이 3개월째 리뷰 대기 중이다' },
      },
      { label: '이슈만 올린다', effects: { network: 1, log: '이슈를 올렸다' } },
      { label: '재현 코드와 함께 꼼꼼한 이슈를 쓴다', effects: { comm: 2, design: 1, network: 2, log: '메인테이너가 "완벽한 이슈"라며 고맙다고 했다' } },
    ],
  },
  {
    id: 'side_04', title: '컨퍼런스 발표 제안', type: 'choice', tag: 'feat', weight: (s) => 1.2 + 0.5 * (s.counters.oss || 0) + (s.counters.hackWin ? 0.5 : 0),
    cond: (s) => s.mode !== 'student' && st(s).network >= 40 && (st(s).skill >= 55 || st(s).comm >= 55),
    text: '개발자 컨퍼런스에서 발표 제안이 왔다.',
    choices: [
      { label: '수락한다', effects: { network: 10, comm: 3, log: '컨퍼런스에서 발표했다', run: (s, g) => { g.addMod('mentalPerMonth', -5, 1, { tag: 'conference' }); g.flag('conference'); } } },
      { label: '거절한다', effects: { log: '발표 제안을 거절했다' } },
      { label: '라이트닝 토크(5분)만 한다', effects: { network: 4, comm: 2, log: '5분짜리 짧은 발표를 했다' } },
    ],
  },
  {
    id: 'side_05', title: '외부 해커톤', type: 'choice', tag: 'feat', weight: 1, cond: (s) => employed(s) || jobless(s),
    text: '주말 해커톤에 팀장으로 나가자는 제안이 왔다.',
    choices: [
      {
        label: '나간다', check: (s) => Math.min(0.75, 0.15 + st(s).coding / 300 + st(s).comm / 400 + 0.1 * (s.counters.hackWin || 0)), why: (s) => ((s.counters.hackWin || 0) ? [`해커톤 수상 ${s.counters.hackWin}회`] : []),
        success: { network: 6, assets: 100, skill: 3, health: -2, commits: 60, log: '해커톤 수상! 상금 100만원', run: (s, g) => g.count('hackWin') },
        fail: { skill: 3, health: -2, commits: 60, log: '수상은 못 했지만 실력이 늘었다' },
      },
      { label: '쉰다', effects: { mental: 2, log: '주말엔 쉰다' } },
      { label: '멘토로 참가한다', show: (s) => st(s).comm >= 50, effects: { network: 5, comm: 2, health: -1, log: '해커톤 멘토로 참가했다' } },
    ],
  },
  {
    id: 'side_06', title: '스터디 모임', type: 'auto', tag: 'feat', weight: 1.5,
    cond: (s) => has(s, 'network') && !s.mods.some((m) => m.tag === 'study'),
    text: '주 1회 스터디를 시작했다.',
    effects: { run: (s, g) => { g.addMod('skillPerMonth', 0.5, 6, { tag: 'study' }); g.addMod('networkPerMonth', 0.5, 6, { tag: 'study' }); g.flag('studyGroup'); } },
  },
  {
    id: 'side_07', title: '사이드 프로젝트 방치', type: 'auto', tag: 'chore', weight: 3, once: true,
    cond: (s) => (s.counters.sideStarts || 0) >= 3,
    text: '깃허브에 완성 안 된 저장소가 7개가 됐다.',
    effects: { mental: -2, run: (s, g) => g.flag('repoCollector') },
  },

  // ───────────── 몸과 마음 ─────────────
  {
    id: 'life_01', title: '거북목', type: 'auto', tag: 'hotfix', weight: 2, cond: (s) => st(s).health < 50 && !hasStatus(s, 'neck'),
    text: '목이 안 돌아간다. 정형외과에 다니기 시작했다.',
    effects: { health: -3, assets: -30, run: (s, g) => g.addMod('healthPerMonth', -0.3, 6, { tag: 'neck' }) },
  },
  {
    id: 'life_02', title: '번아웃 신호', type: 'choice', tag: 'hotfix', weight: 5,
    cond: (s) => s.burnout >= 70 && s.mode !== 'leave',
    text: '아침에 노트북을 여는 게 무섭다.',
    choices: [
      { label: '휴가를 쓴다', effects: { mental: 15, burnout: -30, log: '휴가를 다녀왔다' } },
      { label: '심리상담을 받는다 (10만원)', show: (s) => s.assets >= 10, effects: { mental: 10, burnout: -25, assets: -10, log: '상담 선생님 앞에서 처음으로 힘들다고 말했다' } },
      { label: '업무 범위를 줄여 달라고 한다', show: employed, hint: '소통', check: (s) => sc(st(s).comm, 45),
        success: { mental: 8, burnout: -25, promo: -3, log: '팀장이 업무를 나눠 줬다' },
        fail: { mental: -3, log: '"다들 힘들어요"' } },
      { label: '휴직한다 (3개월, 무급)', show: employed, effects: { log: '3개월 휴직', run: (s, g) => { s.burnout = 0; g.leave(3); } } },
      { label: '버틴다', effects: { burnout: 10, log: '버티기로 했다' } },
    ],
  },
  {
    id: 'life_03', title: '번아웃', type: 'choice', tag: 'revert', weight: 0,
    text: '번아웃이 왔다. 더는 코드를 볼 수가 없다. 어떻게 회복할까?',
    choices: [
      { label: '연차를 몰아 쓰고 푹 쉰다', show: (s) => s.mode === 'employed', effects: { mental: 30, promo: -3, log: '연차를 몰아 쓰고 2주를 쉬었다', run: (s) => { s.burnout = Math.max(0, s.burnout - 40); } } },
      { label: '해외여행을 떠난다 (300만원)', show: (s) => s.assets >= 300, effects: { assets: -300, mental: 45, comm: 1, log: '아무 계획 없이 비행기 표를 끊었다. 바다를 보고 돌아왔다', run: (s) => { s.burnout = Math.max(0, s.burnout - 60); } } },
      { label: '국내 여행을 다녀온다 (50만원)', show: (s) => s.assets >= 50, effects: { assets: -50, mental: 25, log: '기차를 타고 바닷가 마을에 다녀왔다', run: (s) => { s.burnout = Math.max(0, s.burnout - 30); } } },
      { label: '휴직한다 (3개월, 무급)', show: (s) => s.mode === 'employed', effects: { mental: 15, log: '3개월 휴직', run: (s, g) => { s.burnout = 0; g.leave(3); } } },
      { label: '심리상담을 시작한다 (50만원)', show: (s) => s.assets >= 50, effects: { assets: -50, mental: 20, log: '상담을 받으며 천천히 회복하기로 했다', run: (s, g) => { s.burnout = Math.max(0, s.burnout - 30); g.addMod('mentalRecovery', 1.5, 6, { tag: 'recovery' }); g.apply({ resilience: 2 }); if (s.flags.depression) g.count('therapyAfter', 3); } } },
      { label: '퇴사하고 쉰다', show: (s) => s.mode === 'employed' || s.mode === 'ceo', effects: { mental: 20, log: '퇴사하고 쉬기로 했다', run: (s, g) => { s.burnout = 20; if (s.mode === 'ceo') g.closeStartup(); else g.setJobless('번아웃 퇴사'); g.addMod('mentalRecovery', 2, 6, { tag: 'recovery' }); } } },
      { label: '집에서 아무것도 안 하고 쉰다', effects: { mental: 18, log: '일주일 동안 휴대폰을 끄고 잠만 잤다', run: (s) => { s.burnout = Math.max(0, s.burnout - 25); if (s.mode === 'employed') s.promo = Math.max(0, s.promo - 2); } } },
      { label: '업계를 떠난다 (게임 종료)', effects: { log: '', run: (s, g) => g.end('end_burnout') } },
    ],
  },
  {
    id: 'life_break', title: '멘탈 붕괴', type: 'choice', tag: 'hotfix', weight: 0,
    text: '멘탈이 바닥났다. 아침에 일어날 수가 없고 아무것도 손에 잡히지 않는다. 회복할까, 여기서 그만둘까?',
    choices: [
      { label: '연차를 몰아 쓰고 푹 쉰다', show: (s) => s.mode === 'employed', effects: { mental: 30, promo: -3, log: '연차를 몰아 쓰고 2주를 쉬었다', run: (s) => { s.burnout = Math.max(0, s.burnout - 40); } } },
      { label: '해외여행을 떠난다 (300만원)', show: (s) => s.assets >= 300, effects: { assets: -300, mental: 45, comm: 1, log: '아무 계획 없이 비행기 표를 끊었다. 바다를 보고 돌아왔다', run: (s) => { s.burnout = Math.max(0, s.burnout - 60); } } },
      { label: '국내 여행을 다녀온다 (50만원)', show: (s) => s.assets >= 50, effects: { assets: -50, mental: 25, log: '기차를 타고 바닷가 마을에 다녀왔다', run: (s) => { s.burnout = Math.max(0, s.burnout - 30); } } },
      { label: '휴직한다 (3개월, 무급)', show: (s) => s.mode === 'employed', effects: { mental: 15, log: '3개월 휴직', run: (s, g) => { s.burnout = 0; g.leave(3); } } },
      { label: '심리상담을 시작한다 (50만원)', show: (s) => s.assets >= 50, effects: { assets: -50, mental: 20, log: '상담을 받으며 천천히 회복하기로 했다', run: (s, g) => { s.burnout = Math.max(0, s.burnout - 30); g.addMod('mentalRecovery', 1.5, 6, { tag: 'recovery' }); g.apply({ resilience: 2 }); if (s.flags.depression) g.count('therapyAfter', 3); } } },
      { label: '퇴사하고 쉰다', show: (s) => s.mode === 'employed' || s.mode === 'ceo', effects: { mental: 20, log: '퇴사하고 쉬기로 했다', run: (s, g) => { s.burnout = 20; if (s.mode === 'ceo') g.closeStartup(); else g.setJobless('번아웃 퇴사'); g.addMod('mentalRecovery', 2, 6, { tag: 'recovery' }); } } },
      { label: '집에서 아무것도 안 하고 쉰다', effects: { mental: 18, log: '일주일 동안 휴대폰을 끄고 잠만 잤다', run: (s) => { s.burnout = Math.max(0, s.burnout - 25); if (s.mode === 'employed') s.promo = Math.max(0, s.promo - 2); } } },
      { label: '업계를 떠난다 (게임 종료)', effects: { log: '', run: (s, g) => g.end('end_burnout') } },
    ],
  },
  {
    id: 'life_04', title: '건강검진', type: 'auto', tag: 'chore', weight: 0,
    text: (s) => (st(s).health >= 70 ? '건강검진 결과: 특이사항 없음.' : st(s).health < 40 ? '건강검진 결과: 운동 권고. 의사가 한숨을 쉬었다.' : '건강검진 결과: 경계. 체중 관리 필요.'),
    effects: { run: (s, g) => { if (st(s).health < 40) g.addMod('exerciseEff', 1.5, 3, { tag: 'checkup' }); } },
  },
  {
    id: 'life_05', title: '연애', type: 'choice', tag: 'feat', weight: 0,
    cond: (s) => !s.flags.dating && !s.flags.married && s.age >= 24 && s.age <= 45,
    text: '스터디에서 마음 맞는 사람을 만났다.',
    choices: [
      { label: '만나 본다', effects: { mental: 8, log: '연애를 시작했다', run: (s, g) => g.flag('dating', s.t) } },
      { label: '지금은 일이 먼저다', effects: { log: '일이 먼저라고 생각했다', run: (s, g) => g.flag('dating', false) } },
      { label: '친구로 지내자고 한다', effects: { network: 2, comm: 1, log: '좋은 친구가 생겼다', run: (s, g) => g.flag('dating', false) } },
    ],
  },
  {
    id: 'life_06', title: '결혼', type: 'choice', tag: 'feat', weight: 0,
    cond: (s) => s.flags.dating && !s.flags.married && s.t - s.flags.dating >= 24,
    text: '결혼 이야기가 나왔다.',
    choices: [
      { label: '결혼한다', effects: { assets: -3000, mental: 10, log: '결혼했다', run: (s, g) => g.flag('married', s.t) } },
      { label: '아직이다', effects: { mental: -2, log: '조금 더 생각해 보기로 했다', run: (s) => { s.flags.dating = s.t; } } },
    ],
  },
  {
    id: 'life_07', title: '아이가 태어났다', type: 'choice', tag: 'feat', weight: 0,
    cond: (s) => s.flags.married && (s.counters.kids || 0) < 2 && s.t - s.flags.married >= 12 && s.age < 45,
    text: '아이가 태어났다.',
    choices: [
      { label: '육아휴직을 쓴다 (1년)', show: employed, effects: { mental: 20, log: '육아휴직 1년', run: (s, g) => { g.count('kids'); s.promo = 0; g.leave(12); } } },
      { label: '계속 일한다', effects: { mental: -5, health: -3, log: '아이 사진을 바탕화면에 깔았다', run: (s, g) => g.count('kids') } },
    ],
  },
  { id: 'life_08', title: '서른', type: 'auto', tag: 'chore', weight: 0, once: true, text: (s) => `서른이 됐다. ${s.reflection()}`, effects: {} },
  {
    id: 'life_09', title: '마흔', type: 'auto', tag: 'chore', weight: 0, once: true,
    text: '대나무숲에 "40대 개발자 어디로 가나요" 글이 보인다.',
    effects: { run: (s, g) => { if (s.mode !== 'ceo' && s.rank <= 1) g.apply({ mental: -8 }); } },
  },

  // ───────────── 돈 ─────────────
  {
    id: 'money_01', title: '스톡옵션 행사', type: 'choice', tag: 'feat', weight: 2,
    cond: (s) => employed(s) && s.company.options && !s.company.optionsLocked && yearsAt(s) >= 2 && !s.company.optionsUsed,
    text: '스톡옵션 행사 기간이 됐다.',
    choices: [
      { label: '행사하고 판다', effects: { log: '', run: (s, g) => g.cashOptions(1) } },
      { label: '더 기다린다', effects: { log: '더 기다리기로 했다', run: (s, g) => g.schedule('money_01', 12) } },
    ],
  },
  {
    id: 'money_02', title: '성과급', type: 'auto', tag: 'feat', weight: 0, cond: employed,
    text: (s) => `${s.company ? s.company.name : ''} 성과급이 나왔다.`,
    effects: { run: (s, g) => g.bonus() },
  },
  {
    id: 'money_03', title: '내 집 마련', type: 'choice', tag: 'feat', weight: 0,
    cond: (s) => s.items.house < 3 && (s.assets >= 20000 || (s.flags.married && s.assets >= 5000)) && s.t - (s.flags.houseAsked || -99) > 24,
    text: '부동산 앱을 매일 보고 있다.',
    choices: [
      { label: '대출 끼고 산다', effects: { mental: 10, log: '내 집 마련! 대출 30년', run: (s, g) => { g.apply({ assets: -Math.round(Math.max(5000, s.assets * 0.7)) }); g.addMod('assetsPerMonth', -150, 240, { tag: 'mortgage' }); s.items.house = 3; } } },
      { label: '전세로 산다', effects: { log: '전세로 지내기로 했다', run: (s, g) => g.flag('houseAsked', s.t) } },
    ],
  },
  {
    id: 'money_04', title: '투자 권유', type: 'choice', tag: 'chore', weight: 0.8, cond: (s) => s.assets >= 300,
    text: '동료가 요즘 뜨는 코인을 권한다.',
    choices: [
      { label: '산다', effects: { log: '', run: (s, g) => g.coin() } },
      { label: '안 산다', effects: { log: '코인 대신 커피를 샀다' } },
      { label: '백서를 끝까지 읽어 본다', effects: { algo: 1, design: 1, mental: -1, log: '백서를 읽고 안 사기로 했다. 합의 알고리즘은 재밌었다' } },
      { label: '조금만 산다 (50만원)', effects: { log: '코인을 50만원어치만 샀다', run: (s, g) => { const r = Math.random(); g.apply({ assets: r < 0.2 ? 50 : r < 0.7 ? -25 : 0 }); } } },
    ],
  },

  // ───────────── 시스템 이벤트 ─────────────
  {
    id: 'sys_nego', title: '연봉협상', type: 'choice', tag: 'chore', weight: 0, cond: employed,
    text: (s) => `올해 기본 인상률은 ${s.tmp.raise}%다.`,
    choices: [
      { label: '그냥 사인한다', effects: { log: '', run: (s, g) => g.nego('sign') } },
      { label: '이직 오퍼를 들고 협상한다', hint: '소통', odds: (s) => Math.min(0.95, Math.max(0.05, 0.4 + (s.talent === 'talk' ? 0.1 : 0) + (st(s).comm - 40) * 0.005)), show: (s) => s.heldOffer && s.heldOffer.until >= s.t, effects: { log: '', run: (s, g) => g.nego('offer') } },
      { label: '성과를 정리해서 어필한다', hint: '소통·설계', odds: (s) => sc(st(s).comm * 0.6 + st(s).design * 0.4, 50, s.talent === 'talk' ? 0.15 : 0), effects: { log: '', run: (s, g) => g.nego('appeal') } },
    ],
  },
  {
    id: 'sys_fire', title: '조기 은퇴', type: 'choice', tag: 'chore', weight: 0,
    text: (s) => `통장 잔고가 ${s.fmt(s.assets)}을 넘었다. 마흔다섯이 되기 전에 노트북을 덮을 수도 있다.`,
    choices: [
      { label: '노트북을 덮는다', effects: { log: '', run: (s, g) => g.end('end_fire') } },
      { label: '아직 할 일이 남았다', effects: { log: '조금 더 일하기로 했다', run: (s, g) => g.count('fireNo') } },
    ],
  },
  {
    id: 'sys_startup_now', title: '바로 창업?', type: 'choice', tag: 'feat', weight: 0, cond: (s) => s.assets >= 10000,
    text: (s) => `집에서 사업 자금을 대 줄 수 있다고 한다. 통장에는 ${s.fmt(s.assets)}. 돈이 있으니 바로 차릴까, 경험부터 쌓을까?`,
    choices: [
      { label: '바로 창업한다', effects: { log: '졸업하자마자 법인을 세우기로 했다', run: (s, g) => { g.flag('silverSpoon'); g.found({}); } } },
      { label: '경험부터 쌓는다', effects: { log: '일단 취업부터 하기로 했다' } },
    ],
  },
  {
    id: 'sys_health', title: '건강 악화', type: 'auto', tag: 'hotfix', weight: 0,
    text: '응급실에 실려 갔다. 의사가 당분간 일을 쉬라고 했다.',
    effects: {},
  },

  // ───────────── 창업 ─────────────
  {
    id: 'st_01', title: '법인 설립', type: 'auto', tag: 'feat', weight: 0, cond: ceo,
    text: (s) => `등기를 마치고 사업자등록증이 나왔다. ${su(s).name} 대표이사 ${s.name}.`,
    effects: { mental: 5 },
  },
  {
    id: 'st_02', title: '창업 지원사업', type: 'choice', tag: 'chore', weight: 1.5,
    cond: (s) => ceo(s) && su(s).stage <= 1 && s.t - (su(s).grantT || -99) > 12,
    text: '정부 창업 지원사업 공고가 떴다. 서류만 40쪽이다.',
    choices: [
      {
        label: '쓴다', hint: '소통', check: (s) => Math.min(0.7, 0.2 + st(s).comm / 300),
        success: { cash: 5000, product: 3, mental: -2, log: '지원사업 선정! 현금 +5000', run: (s) => { su(s).grantT = s.t; } },
        fail: { product: 3, mental: -3, log: '탈락했지만 사업계획은 정리됐다', run: (s) => { su(s).grantT = s.t; } },
      },
      { label: '제품에 집중한다', effects: { product: 2, log: '제품 개발에 집중', run: (s) => { su(s).grantT = s.t; } } },
    ],
  },
  {
    id: 'st_03', title: '아무도 안 쓴다', type: 'choice', tag: 'revert', weight: 3,
    cond: (s) => ceo(s) && su(s).stage === 1 && s.t - su(s).stageT >= 3 && su(s).users < 100 && s.t - (su(s).noUseT || -99) > 6,
    text: '런칭했는데 가입자가 37명이다. 그중 12명은 지인이다.',
    choices: [
      { label: '고객 인터뷰를 다시 한다', effects: { network: 3, log: '고객 30명을 만났다', run: (s, g) => { su(s).noUseT = s.t; g.addMod('userGrowth', 1.5, 3, { tag: 'interview' }); } } },
      {
        label: '기능을 더 붙인다', check: () => 0.6,
        success: { product: 5, log: '기능을 붙였다', run: (s) => { su(s).noUseT = s.t; } },
        fail: { log: '기능을 붙였는데 아무 변화가 없다', run: (s) => { su(s).noUseT = s.t; } },
      },
      { label: '피봇한다', effects: { log: '', run: (s, g) => { su(s).noUseT = s.t; g.pivot(); } } },
    ],
  },
  {
    id: 'st_04', title: '첫 유료 고객', type: 'auto', tag: 'feat', weight: 0, cond: ceo,
    text: '처음으로 돈을 내는 고객이 생겼다. 월 9,900원.',
    effects: { mental: 15 },
  },
  {
    id: 'st_05', title: '공동창업자 갈등', type: 'choice', tag: 'hotfix', weight: (s) => (has(s, 'team') ? 0.4 : 1.2),
    cond: (s) => ceo(s) && su(s).cofounder !== 'solo' && s.t - su(s).foundedT >= 6,
    text: '방향을 두고 공동창업자와 크게 다퉜다.',
    choices: [
      {
        label: '내 뜻대로 간다', check: () => 0.5,
        success: { mental: -2, log: '공동창업자가 결국 따라왔다' },
        fail: { mental: -8, log: '공동창업자가 회사를 떠났다. 지분 일부를 회수했다', run: (s) => { su(s).cofounder = 'solo'; su(s).equity = Math.min(1, su(s).equity + 0.2); } },
      },
      { label: '공동창업자 의견을 따른다', effects: { mental: -5, log: '공동창업자 뜻을 따랐다' } },
      {
        label: '외부 멘토에게 중재를 부탁한다', hint: '소통', check: (s) => sc(st(s).network * 0.5 + st(s).comm * 0.5, 40),
        success: { network: 2, log: '멘토 덕분에 화해했다' },
        fail: { mental: -6, log: '중재가 실패했다. 사이가 더 나빠졌다' },
      },
    ],
  },
  {
    id: 'st_06', title: '급여일', type: 'auto', tag: 'chore', weight: 3,
    cond: (s) => ceo(s) && su(s).team > 0 && s.runway() < 3,
    text: '25일이 다가오는 게 무섭다.',
    effects: { mental: -8 },
  },
  {
    id: 'st_07', title: '개인 돈 투입', type: 'choice', tag: 'hotfix', weight: 0, cond: (s) => ceo(s) && su(s).cash <= 0,
    text: (s) => `회사 통장이 바닥났다. 잔고 ${s.fmt(su(s).cash)}.`,
    choices: [
      { label: '개인 자산을 넣는다', show: (s) => s.assets > 0, effects: { log: '', run: (s, g) => g.injectPersonal() } },
      { label: '대표 연대보증 대출을 받는다 (현금 +1억)', show: (s) => !su(s).loan, effects: { mental: -10, log: '대표 연대보증으로 1억을 빌렸다', run: (s) => { su(s).cash += 10000; su(s).loan = 10000; } } },
      { label: '회사 명의로 대출을 받는다', show: (s) => s.startup.debt + 5000 <= 5000 + Math.max(0, s.revenue()) * 6 + s.startup.valuation * 0.05, effects: { log: '', run: (s, g) => g.companyBorrow() } },
      { label: '팀원 일부를 내보낸다', show: (s) => s.startup.team > 0, effects: { log: '', run: (s, g) => g.companyFire() } },
      { label: '폐업한다', effects: { log: '', run: (s, g) => g.closeStartup() } },
    ],
  },
  {
    id: 'st_08', title: '경쟁사 등장', type: 'auto', tag: 'hotfix',
    weight: (s) => (su(s) && su(s).sector === 'ai' ? 2.4 : 1.2) * (s.market === 'ai' && su(s) && su(s).sector === 'ai' ? 1.3 : 1),
    cond: (s) => ceo(s) && su(s).stage >= 2 && !s.mods.some((m) => m.tag === 'competitor'),
    text: '투자를 100억 받은 경쟁사가 같은 기능을 무료로 풀었다.',
    effects: { mental: -5, run: (s, g) => g.addMod('userGrowth', 0.5, 3, { tag: 'competitor' }) },
  },
  {
    id: 'st_09', title: '대기업 카피', type: 'choice', tag: 'hotfix', weight: 1, once: true,
    cond: (s) => ceo(s) && su(s).stage >= 4,
    text: '대형 플랫폼이 비슷한 서비스를 냈다.',
    choices: [
      { label: '니치 시장으로 좁힌다', effects: { log: '니치 시장에 집중하기로 했다', run: (s, g) => { g.addMod('userGrowth', 0.8, 9999, { tag: 'niche' }); g.addMod('churn', 0.5, 9999, { tag: 'niche' }); } } },
      {
        label: '정면 승부한다', check: (s) => clampProduct(s),
        success: { mental: -5, log: '정면 승부에서 이겼다', run: (s, g) => { su(s).burnExtra += 300; su(s).users = Math.round(su(s).users * 1.5); } },
        fail: { mental: -10, log: '정면 승부에서 밀렸다', run: (s, g) => { su(s).burnExtra += 300; su(s).users = Math.round(su(s).users * 0.6); } },
      },
      { label: '그 대기업에 인수 제안을 넣는다', effects: { log: '인수 제안서를 보냈다', run: (s, g) => g.queue('st_17') } },
    ],
  },
  {
    id: 'st_10', title: '핵심 개발자 퇴사', type: 'auto', tag: 'revert', weight: (s) => (has(s, 'team') ? 0.2 : 1.5),
    cond: (s) => ceo(s) && su(s).team >= 3,
    text: '첫 직원이 대기업으로 이직했다.',
    effects: { product: -5, mental: -6, team: -1 },
  },
  {
    id: 'st_11', title: '첫 직원 채용', type: 'choice', tag: 'feat', weight: 0, once: true, cond: (s) => ceo(s) && su(s).team === 0,
    text: '첫 직원 후보가 두 명이다.',
    choices: [
      { label: '실력 좋은 경력자 (소진액 +800)', effects: { log: '경력자를 첫 직원으로 뽑았다', run: (s, g) => { su(s).team += 1; su(s).burnExtra += 300; g.addMod('productGrowth', 1.3, 9999, { tag: 'firstHire' }); } } },
      { label: '열정 넘치는 신입 (소진액 +400)', effects: { log: '신입을 첫 직원으로 뽑았다', run: (s, g) => { su(s).team += 1; su(s).burnExtra -= 100; g.addMod('productGrowth', 1.3, 9999, { delay: 12, tag: 'firstHire' }); } } },
    ],
  },
  {
    id: 'st_12', title: '서버비 폭탄', type: 'auto', tag: 'hotfix', weight: 0, cond: ceo,
    text: '클라우드 청구서가 평소의 8배로 나왔다.',
    effects: { run: (s, g) => g.apply({ cash: -Math.round(s.burn()) }) },
  },
  {
    id: 'st_13', title: '데모데이', type: 'choice', tag: 'feat', weight: 0, cond: ceo,
    text: '300명 앞에서 5분 피칭을 한다.',
    choices: [
      { label: '숫자 위주로 말한다', effects: { log: '', run: (s, g) => g.demoDay('numbers') } },
      { label: '비전 위주로 말한다', effects: { log: '', run: (s, g) => g.demoDay('vision') } },
    ],
  },
  {
    id: 'st_14', title: '액셀러레이터 선정', type: 'auto', tag: 'feat', weight: 0.8, once: true,
    cond: (s) => ceo(s) && su(s).stage >= 1,
    text: '액셀러레이터 프로그램에 선정됐다.',
    effects: { cash: 3000, network: 8, run: (s, g) => { su(s).equity *= 0.95; g.schedule('st_13', 3); } },
  },
  {
    id: 'st_15', title: '바이럴', type: 'auto', tag: 'feat', weight: 0.6,
    cond: (s) => ceo(s) && has(s, 'marketing') && su(s).stage >= 1,
    text: '서비스 캡처가 SNS에서 퍼졌다. 사용자가 3배가 됐다.',
    effects: { mental: 6, run: (s, g) => { su(s).users = Math.round(su(s).users * 3 + 200); if (chance(0.6)) g.schedule('st_12', 1); } },
  },
  {
    id: 'st_16', title: '투자 미팅 노쇼', type: 'auto', tag: 'revert', weight: 1.2, cond: (s) => ceo(s) && has(s, 'invest'),
    text: '2주 기다린 투자 미팅이 당일 취소됐다.',
    effects: { mental: -4 },
  },
  {
    id: 'st_17', title: '인수 제안', type: 'choice', tag: 'release', weight: 0.1, cooldown: 30,
    cond: (s) => ceo(s) && su(s).stage >= 4,
    text: (s) => `대기업에서 인수 제안이 왔다. 제시 금액 ${s.fmt(s.tmp.acqPrice || 0)}. 내 지분 ${(su(s).equity * 100).toFixed(1)}%.`,
    pre: (s) => { s.tmp.acqPrice = Math.round(su(s).valuation * rand(0.8, 1.5)); },
    choices: [
      { label: '매각한다', effects: { log: '', run: (s, g) => g.exit('acq') } },
      { label: '더 키운다', effects: { log: '인수 제안을 거절했다' } },
    ],
  },
  {
    // 회사 탭의 '매각 추진'으로만 온다
    id: 'st_sale', title: '인수 희망자 등장', type: 'choice', tag: 'release', weight: 0,
    cond: (s) => ceo(s) && su(s).saleT != null,
    pre: (s) => { su(s).saleOffer = Math.round(estValue(s) * rand(SALE_RANGE[0], SALE_RANGE[1])); },
    text: (s) => `매각 자문사가 인수 희망자를 찾아왔다. 제시 금액 ${s.fmt(su(s).saleOffer)}.${su(s).debt > 0 ? ` 회사 부채 ${s.fmt(su(s).debt)}부터 갚고,` : ""} 내 지분 ${(su(s).equity * 100).toFixed(1)}%만큼 받으면 내 몫은 ${s.fmt(saleShare(s, su(s).saleOffer))}.`,
    choices: [
      { label: '매각한다', effects: { log: '', run: (s, g) => { s.tmp.acqPrice = su(s).saleOffer; g.exit('acq'); } } },
      { label: '이 가격엔 못 판다', effects: { log: '매각을 접었다. 소문을 들은 팀이 술렁인다 (1년 뒤 다시 추진 가능)', run: (s) => declineSale(s) } },
    ],
  },
  {
    id: 'st_18', title: '대표 번아웃', type: 'choice', tag: 'hotfix', weight: 6,
    cond: (s) => ceo(s) && s.burnout >= 80,
    text: '6개월째 주 7일 일했다.',
    choices: [
      { label: '공동창업자에게 한 달 맡긴다', show: (s) => su(s).cofounder !== 'solo', effects: { mental: 15, burnout: -40, log: '한 달 쉬었다' } },
      { label: '버틴다', effects: { burnout: 15, log: '버텼다' } },
      { label: '회사를 정리한다', effects: { log: '', run: (s, g) => g.closeStartup() } },
    ],
  },
  {
    id: 'st_19', title: '상장 심사', type: 'choice', tag: 'release', weight: 2,
    cond: (s) => ceo(s) && canAskIpo(s),
    pre: (s) => { su(s).ipoAskT = s.t; },
    text: '상장 주관사와 미팅을 했다.',
    choices: [
      { label: '상장을 준비한다', effects: { log: '상장 준비 시작 (2년간 멘탈 -1/월)', run: (s, g) => { su(s).ipoAskT = s.t; g.addMod('mentalPerMonth', -1, 24, { tag: 'ipoPrep' }); g.schedule('st_ipo', 24); } } },
      { label: '아직 이르다', effects: { log: '상장은 다음으로 미뤘다', run: (s) => { su(s).ipoAskT = s.t; } } },
    ],
  },
  {
    // 제품 완성도가 100에 닿으면 startup.js의 majorRelease가 넣는다
    id: 'st_major', title: '메이저 업데이트', type: 'choice', tag: 'release', style: 'news', paper: '테크데일리', weight: 0, cond: ceo,
    headline: (s) => `${su(s).name} v${su(s).version}.0 공개… "완전히 새로워졌다"`,
    text: (s) => `완성도 100을 찍은 제품을 v${su(s).version}.0으로 내놓는다. 객단가 +15%, 사용자 증가 +10%가 영구로 붙는다. 대신 사용자 기대치도 높아져, 이제 매달 완성도가 ${Math.min(1.5, 0.3 * (su(s).version - 1)).toFixed(1)}씩 깎인다.`,
    choices: [
      { label: (s) => `대규모 런칭 행사를 연다 (${s.fmt(Math.max(500, Math.round(su(s).users * 0.002)))})`, show: (s) => su(s).cash > 0,
        effects: { mental: 4, log: '런칭 행사가 화제가 됐다. 신규 가입이 몰렸다', run: (s, g) => { const S = su(s); S.cash -= Math.max(500, Math.round(S.users * 0.002)); S.users = Math.round(S.users * 1.12) + 1000; if (S.listed && S.stock) g.stockMove(0.06); } } },
      { label: '조용히 배포하고 다음 버전을 준비한다', effects: { log: '조용히 배포했다. 팀은 벌써 다음 버전 이야기를 한다', run: (s) => { su(s).morale = Math.min(100, su(s).morale + 6); } } },
    ],
  },
  {
    id: 'st_20', title: '폐업 후', type: 'auto', tag: 'revert', weight: 0,
    text: '사무실 열쇠를 반납했다. 남은 건 경험과 깃허브 저장소.',
    effects: {},
  },
  {
    id: 'st_ipo', title: '상장 심사 결과', type: 'auto', tag: 'release', weight: 0, cond: ceo,
    text: '거래소에서 연락이 왔다.',
    effects: { run: (s, g) => g.ipo() },
  },
  {
    id: 'st_pitch', title: '투자 미팅', type: 'choice', tag: 'feat', weight: 0, cond: ceo,
    pre: (s) => { s.tmp.pitchQ = pick(PITCH_QUESTIONS); },
    text: (s) => `${s.tmp.roundName} 투자 미팅. 심사역이 묻는다. "${s.tmp.pitchQ.q}"`,
    choices: [0, 1, 2].map((i) => ({
      label: (s) => s.tmp.pitchQ.a[i].label,
      odds: (s) => pitchChance(s, s.tmp.pitchQ.a[i].fit),
      effects: { log: '', run: (s, g) => g.pitch(s.tmp.pitchQ.a[i].fit) },
    })),
  },
  {
    id: 'st_hire', title: '채용 면접', type: 'choice', tag: 'feat', weight: 0, cond: ceo,
    text: '괜찮은 지원자가 왔다.',
    choices: [
      { label: '채용한다 (소진액 +500)', effects: { log: '', run: (s, g) => g.hire() } },
      { label: '이번엔 보류한다', effects: { log: '채용을 보류했다' } },
    ],
  },
  {
    id: 'st_reg', title: '규제 이슈', type: 'choice', tag: 'hotfix', weight: 2,
    cond: (s) => ceo(s) && su(s).sector === 'fintech' && su(s).stage >= 1 && s.t - (su(s).regT || -99) > 12,
    text: '금융당국에서 서비스 구조에 대해 질의서가 왔다.',
    choices: [
      {
        label: '규제 샌드박스를 신청한다', check: (s) => (s.flags.financeExp ? 0.75 : 0.45),
        success: { log: '샌드박스 승인! 금융권 경험이 빛났다', run: (s, g) => { su(s).regT = s.t; g.addMod('userGrowth', 1.3, 6, { tag: 'regulation' }); } },
        fail: { mental: -6, log: '심사가 6개월 밀렸다', run: (s, g) => { su(s).regT = s.t; g.addMod('userGrowth', 0.3, 6, { tag: 'regulation' }); } },
      },
      { label: '기능을 축소한다', effects: { product: -5, log: '문제 되는 기능을 뺐다', run: (s) => { su(s).regT = s.t; } } },
    ],
  },
  {
    id: 'st_launch', title: '게임 출시', type: 'choice', tag: 'release', weight: 0, cond: (s) => ceo(s) && !su(s).launched,
    text: '우리 첫 게임을 스토어에 올린다. 결과는 출시 첫 주에 갈린다.',
    choices: [
      { label: '출시한다', effects: { log: '', run: (s, g) => g.startupLaunch(0) } },
      { label: '베타 테스트를 한 달 더 한다', effects: { mental: -3, log: '', run: (s, g) => g.startupLaunch(0.1) } },
    ],
  },
  {
    id: 'st_pivot_count', title: '팀 회식', type: 'auto', tag: 'chore', weight: 1,
    cond: (s) => ceo(s) && su(s).team >= 2,
    text: '첫 팀 회식. 메뉴는 대표 카드로 삼겹살.',
    effects: { mental: 4, cash: -20 },
  },
];

const clampProduct = (s) => Math.max(0.1, Math.min(0.8, (s.startup.product - 40) / 80 + (s.stats.network - 40) / 200));

export const PITCH_QUESTIONS = [
  {
    q: '경쟁사가 대기업이 되면 어떻게 하실 건가요?',
    a: [
      { label: '우리는 니치 시장을 먼저 장악합니다', fit: 'users' },
      { label: '매출 구조가 이미 다릅니다', fit: 'revenue' },
      { label: '저희 팀이 더 빠릅니다', fit: 'product' },
    ],
  },
  {
    q: '지금 숫자로 보여줄 수 있는 게 뭔가요?',
    a: [
      { label: '월 매출 추이를 보여준다', fit: 'revenue' },
      { label: '사용자 증가 그래프를 보여준다', fit: 'users' },
      { label: '아직 숫자보다 비전이 중요합니다', fit: 'vision' },
    ],
  },
  {
    q: '이 시장, 진짜 큰가요?',
    a: [
      { label: 'TAM-SAM-SOM 슬라이드를 넘긴다', fit: 'vision' },
      { label: '이미 돈을 내는 고객이 있습니다', fit: 'revenue' },
      { label: '사용자가 먼저 찾아오고 있습니다', fit: 'users' },
    ],
  },
  {
    q: '왜 하필 이 팀이어야 하죠?',
    a: [
      { label: '제품 완성도로 증명하겠습니다', fit: 'product' },
      { label: '창업자의 업계 경험을 강조한다', fit: 'vision' },
      { label: '지금까지의 성장률을 보여준다', fit: 'users' },
    ],
  },
];
