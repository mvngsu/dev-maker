// 학생 시절 데이터: 0세부터 취업 준비 전까지.
// 이벤트 형식은 events.js와 같다. student: true 인 이벤트만 학생 시절 랜덤 풀에 들어간다.
import { statCheck as sc, chance, rand } from '../rules.js';

export const STAGE_NAMES = {
  baby: '영유아', elem: '초등학생', middle: '중학생', high: '고등학생', retake: '재수생',
  univ: '대학생', bootcamp: '부트캠프 수강생', academy: '국비지원 학원생', otherjob: '직장인 (비개발)',
  military: '군인', skw: '산업기능요원', researcher: '전문연구요원', waiting: '진로 결정 중',
};

// 월 단위 효과. 배열은 [초등, 중등, 고등, 재수] 단계별 값.
// sub: 세부 능력치 (coding 코딩, algo 알고리즘, design 설계, comm 소통). 학생 시절 '실력'은 '프로그래밍'으로 표시된다.
export const SCHOOL_FOCUS = {
  k_play: { name: '뛰어놀기', mental: 1.0, health: 0.6, network: 0.3, sub: { talk: 0.15, curiosity: 0.1, persist: 0.05 }, desc: '멘탈·건강·소통' },
  k_read: { name: '책 읽기', academic: 0.35, mental: -0.1, sub: { docs: 0.05, learn: 0.1, focus: 0.05 }, desc: '학업 기초' },
  k_block: { name: '블록·퍼즐', academic: 0.15, sub: { algo: 0.12, design: 0.06, curiosity: 0.1, focus: 0.05 }, desc: '알고리즘·설계의 씨앗' },

  s_study: { name: '학업', academic: [0.5, 0.6, 0.8, 1.2], mental: -0.6, sub: { algo: [0.02, 0.04, 0.05, 0.05], focus: 0.1, learn: 0.1, persist: 0.05 }, desc: '학업↑ 멘탈↓' },
  s_code: { name: '프로그래밍', mental: -0.2, sub: { coding: [0.15, 0.22, 0.3, 0.18], algo: [0.06, 0.1, 0.12, 0.08], curiosity: 0.12 }, desc: '코딩·알고리즘↑' },
  s_algo: { name: '수학·퍼즐', mental: -0.4, academic: [0.15, 0.2, 0.25, 0.3], sub: { algo: [0.12, 0.18, 0.22, 0.15] }, desc: '알고리즘·학업↑' },
  s_game: { name: '게임', mental: 1.5, academic: -0.3, sub: { coding: 0.03, comm: 0.05 }, desc: '멘탈 회복, 학업↓' },
  s_sports: { name: '운동', health: 1.5, mental: 0.5, network: 0.2, sub: { talk: 0.08, persist: 0.15, resilience: 0.08 }, desc: '건강↑' },
  s_friends: { name: '친구', network: 0.6, mental: 0.8, academic: -0.1, sub: { talk: 0.4, negotiate: 0.1, confidence: 0.12 }, desc: '인맥·소통↑' },
  s_club: { name: '동아리·발표', network: 0.3, mental: -0.2, sub: { present: 0.5, lead: 0.25, confidence: 0.15 }, desc: '소통↑' },
  s_rest: { name: '휴식', mental: 2.0, health: 0.5, sub: { resilience: 0.08 }, desc: '멘탈 회복' },

  u_major: { name: '전공 공부', desc: '학점·알고리즘·설계' },
  u_code: { name: '사이드 프로젝트', mental: -0.3, sub: { coding: 0.35, design: 0.12 }, desc: '코딩·설계↑' },
  u_algo: { name: '알고리즘 스터디', mental: -0.4, sub: { algo: 0.45, coding: 0.08 }, desc: '알고리즘↑ 코테 대비' },
  u_club: { name: '동아리·네트워킹', network: 1.0, mental: 0.5, sub: { talk: 0.4, lead: 0.3, present: 0.2, confidence: 0.12 }, desc: '인맥·소통↑' },
  u_parttime: { name: '아르바이트', mental: -0.5, network: 0.2, assets: 60, sub: { comm: 0.25 }, desc: '자산 +60만/월, 소통↑' },

  j_work: { name: '본업 집중', network: 0.5, mental: -0.8, assets: 40, sub: { comm: 0.5 }, desc: '인맥·소통, 성과급' },
  j_code: { name: '퇴근 후 코딩', mental: -0.6, health: -0.3, sub: { coding: 0.3, algo: 0.08 }, desc: '코딩↑' },

  m_slack: { name: '놀기·쉬기', mental: 2.0, health: 0.3, sub: { resilience: 0.1 }, desc: '멘탈 회복. 전역까지 버티기' },
  m_self: { name: '자기계발', mental: -0.3, academic: 0.1, sub: { coding: 0.2, algo: 0.25 }, desc: '코딩·알고리즘↑ (행정병이면 더 잘 된다)' },
  m_fit: { name: '체력단련', health: 2.0, mental: 0.3, sub: { persist: 0.25 }, desc: '건강↑' },
  m_cert: { name: '자격증 공부', mental: -0.4, academic: 0.25, sub: { design: 0.12, algo: 0.08 }, desc: '학업·설계↑' },
  m_comrade: { name: '전우애', mental: 0.6, network: 0.4, sub: { talk: 0.3, lead: 0.15, resilience: 0.1 }, desc: '인맥·소통↑' },
  w_work: { name: '실무 몰입', mental: -0.8, health: -0.3, sub: { coding: 0.6, design: 0.35, comm: 0.15 }, desc: '코딩·설계↑ 실무 경력' },
  r_research: { name: '연구', mental: -0.6, academic: 0.3, sub: { algo: 0.5, design: 0.3 }, desc: '알고리즘·설계↑' },
  b_code: { name: '커리큘럼 따라가기', mental: -1.0, sub: { coding: 1.5, design: 0.35 }, desc: '코딩 급상승' },
  b_cs: { name: 'CS 기초 보충', academic: 0.3, mental: -0.4, sub: { algo: 1.2, design: 0.3 }, desc: '알고리즘↑ 코테 대비' },
};

const STAGE_IDX = { elem: 0, middle: 1, high: 2, retake: 3 };
export const stageIdx = (s) => STAGE_IDX[s.school.stage] ?? 0;

export const FOCUS_BY_STAGE = {
  baby: ['k_play', 'k_read', 'k_block'],
  elem: ['s_study', 's_code', 's_algo', 's_game', 's_sports', 's_friends', 's_rest'],
  middle: ['s_study', 's_code', 's_algo', 's_game', 's_sports', 's_friends', 's_club', 's_rest'],
  high: ['s_study', 's_code', 's_algo', 's_game', 's_sports', 's_friends', 's_club', 's_rest'],
  retake: ['s_study', 's_code', 's_algo', 's_game', 's_sports', 's_rest'],
  univ: ['u_major', 'u_code', 'u_algo', 's_game', 'u_club', 'u_parttime', 's_sports', 's_rest'],
  otherjob: ['j_work', 'j_code', 's_friends', 's_sports', 's_rest'],
  bootcamp: ['b_code', 'b_cs', 's_friends', 's_rest'],
  academy: ['b_code', 'b_cs', 's_friends', 's_rest'],
  military: ['m_slack', 'm_self', 'm_fit', 'm_cert', 'm_comrade'],
  skw: ['w_work', 'j_code', 's_friends', 's_sports', 's_rest'],
  researcher: ['r_research', 'u_code', 's_friends', 's_rest'],
  waiting: ['s_rest', 's_friends'],
};
export const DEFAULT_FOCUS = {
  baby: ['k_play', 'k_read'], elem: ['s_study', 's_game'], middle: ['s_study', 's_friends'], high: ['s_study', 's_rest'],
  retake: ['s_study', 's_rest'], univ: ['u_major', 'u_code'], otherjob: ['j_work', 'j_code'], bootcamp: ['b_code', 's_rest'], academy: ['b_code', 's_rest'],
  military: ['m_self', 'm_fit'], skw: ['w_work', 's_rest'], researcher: ['r_research', 's_rest'], waiting: ['s_rest', 's_friends'],
};

const stu = (s) => s.mode === 'student';
const stage = (...names) => (s) => stu(s) && names.includes(s.school.stage);
const ac = (s) => s.stats.academic;
const pg = (s) => s.stats.skill;
const fo = (s, id) => s.focus.includes(id);

// ───── 용돈 ─────
// 월 용돈(만원). 집안 형편과 학교급에 따라 다르다.
export const ALLOWANCE = {
  elem: { rich: 5, comfy: 3, normal: 2, tight: 1, loan: 1 },
  middle: { rich: 10, comfy: 6, normal: 4, tight: 2, loan: 1 },
  high: { rich: 15, comfy: 10, normal: 6, tight: 3, loan: 2 },
  retake: { rich: 15, comfy: 10, normal: 6, tight: 3, loan: 2 },
  univ: { rich: 50, comfy: 30, normal: 15, tight: 0, loan: 0 },
};
// 학생 시절 단계별 월 소득(만원): 군 월급, 병역특례 급여 등
export const STAGE_PAY = { military: 100, skw: 170, researcher: 200, otherjob: 150 };
export const STAGE_PAY_NAME = { military: '군 월급', skw: '산업기능요원 급여', researcher: '연구요원 급여', otherjob: '월급' };
export const allowanceOf = (s) => (ALLOWANCE[s.school.stage] || {})[s.family] || 0;
// 세뱃돈(만원)
export const NEWYEAR = { rich: 50, comfy: 30, normal: 20, tight: 10, loan: 8 };

function habit(s, h) { s.flags.newyearHabit = h; s.flags.newyearAskAge = s.age; }
// 습관대로 세뱃돈 처리 (선택창 없이 로그만)
export function newyearAuto(s) {
  const amt = NEWYEAR[s.family];
  const h = s.flags.newyearHabit;
  if (h === 'mom') { s.counters.momBank = (s.counters.momBank || 0) + amt; return `세뱃돈 ${amt}만원 — 올해도 엄마에게 맡겼다 (엄마 은행 ${s.counters.momBank}만원)`; }
  if (h === 'spend') return `세뱃돈 ${amt}만원 — 올해도 갖고 싶던 걸 바로 샀다`;
  s.assets += amt;
  if (h === 'laptop') s.counters.laptopFund = (s.counters.laptopFund || 0) + amt;
  else s.counters.saved = (s.counters.saved || 0) + 1;
  return `세뱃돈 ${amt}만원 — 올해도 ${h === 'laptop' ? '노트북 적금에' : '저금통에'} 넣었다`;
}
const pocket = (s) => s.mode === 'student' && ['elem', 'middle', 'high', 'retake'].includes(s.school.stage);
const spend = (s) => Math.max(1, allowanceOf(s));

export const SCHOOL_EVENTS = [
  {
    id: 'pocket_01', title: '용돈날', type: 'choice', tag: 'chore', weight: 2.5, student: true,
    cond: (s) => pocket(s) && s.t - (s.flags.pocketT ?? -99) >= 6,
    pre: (s) => { s.flags.pocketT = s.t; },
    text: (s) => `이번 달 용돈 ${allowanceOf(s)}만원을 받았다. 지갑에는 ${s.fmt(Math.max(0, s.assets))}이 있다.`,
    choices: [
      { label: '저금통에 넣는다', effects: { log: '용돈을 저금통에 넣었다. 묵직해지는 소리가 좋다', run: (s, g) => g.count('saved') } },
      { label: '서점에서 책을 산다', show: (s) => s.assets >= spend(s), effects: { academic: 2, comm: 1, log: '서점에서 책을 한 권 샀다', run: (s, g) => g.apply({ assets: -spend(s) }) } },
      { label: '코딩 책을 산다', show: (s) => s.age >= 10 && s.assets >= spend(s), effects: { coding: 2, algo: 1, log: '『처음 배우는 파이썬』을 샀다', run: (s, g) => g.apply({ assets: -spend(s) }) } },
      { label: '게임 아이템을 산다', show: (s) => s.assets >= spend(s), effects: { mental: 4, log: '한정판 스킨을 샀다', run: (s, g) => { g.apply({ assets: -spend(s) }); g.count('gameMonths', 1); } } },
      { label: '친구들과 떡볶이를 먹는다', show: (s) => s.assets >= spend(s), effects: { network: 2, comm: 1, mental: 2, log: '친구들과 떡볶이를 나눠 먹었다', run: (s, g) => g.apply({ assets: -spend(s) }) } },
    ],
  },
  {
    id: 'pocket_02', title: '세뱃돈', type: 'choice', tag: 'feat', weight: 0, student: true,
    text: (s) => `설날이다. 친척들에게 세뱃돈 ${NEWYEAR[s.family]}만원을 받았다.${s.counters.momBank ? ` (엄마 은행 잔고 ${s.counters.momBank}만원)` : ''}`,
    choices: [
      { label: '엄마에게 맡긴다', effects: { log: '"엄마가 잘 모아 둘게." 세뱃돈을 맡겼다', run: (s, g) => { g.count('momBank', NEWYEAR[s.family]); habit(s, 'mom'); } } },
      { label: '내 저금통에 넣는다', effects: { log: '세뱃돈을 저금통에 넣었다', run: (s, g) => { g.apply({ assets: NEWYEAR[s.family] }); g.count('saved'); habit(s, 'self'); } } },
      { label: '갖고 싶던 걸 바로 산다', effects: { mental: 5, log: '세뱃돈으로 갖고 싶던 걸 샀다', run: (s) => habit(s, 'spend') } },
      { label: '중고 노트북 살 돈에 보탠다', show: (s) => s.age >= 12, effects: { coding: 2, log: '중고 노트북 적금을 시작했다', run: (s, g) => { g.apply({ assets: NEWYEAR[s.family] }); g.count('laptopFund', NEWYEAR[s.family]); habit(s, 'laptop'); } } },
    ],
  },
  {
    id: 'pocket_03', title: '저금통이 꽉 찼다', type: 'choice', tag: 'feat', weight: 3, student: true,
    cond: (s) => pocket(s) && (s.counters.saved || 0) >= 4 && s.assets >= 20,
    pre: (s) => { s.counters.saved = 0; },
    text: (s) => `돼지 저금통이 묵직하다. 모은 돈이 ${s.fmt(s.assets)}나 된다.`,
    choices: [
      { label: '은행에 가서 통장을 만든다', effects: { academic: 1, log: '내 이름으로 된 첫 통장을 만들었다', run: (s, g) => { g.flag('bankbook'); g.apply({ assets: Math.round(s.assets * 0.05) }); } } },
      { label: '컴퓨터 부품을 산다', effects: { coding: 3, mental: 3, log: '그래픽카드를 바꿨다. 컴퓨터가 빨라졌다', run: (s, g) => g.apply({ assets: -Math.round(s.assets * 0.6) }) } },
      { label: '부모님 선물을 산다', effects: { mental: 6, network: 1, log: '어버이날 선물을 샀다. 엄마가 울었다', run: (s, g) => g.apply({ assets: -Math.round(s.assets * 0.3) }) } },
      { label: '계속 모은다', effects: { log: '저금통을 하나 더 샀다' } },
    ],
  },
  {
    id: 'pocket_04', title: '중고거래', type: 'choice', tag: 'chore', weight: 1.5, student: true, cond: (s) => stage('middle', 'high')(s) && s.t - (s.flags.usedT ?? -99) >= 18,
    pre: (s) => { s.flags.usedT = s.t; },
    text: '방 정리를 하다 안 쓰는 게임기를 발견했다.',
    choices: [
      { label: '중고로 판다', effects: { comm: 1, log: '중고거래 앱으로 게임기를 팔았다 (+15만원)', run: (s, g) => g.apply({ assets: 15 }) } },
      { label: '중고 개발 보드(아두이노)와 바꾼다', effects: { coding: 3, design: 1, log: 'LED를 깜빡이게 만드는 데 성공했다' } },
      { label: '동생에게 물려준다', effects: { mental: 3, log: '동생이 엄청 좋아했다' } },
    ],
  },
  {
    id: 'pocket_05', title: '첫 아르바이트', type: 'choice', tag: 'feat', weight: 2, once: true, student: true,
    cond: (s) => stage('high')(s) && ['tight', 'loan', 'normal'].includes(s.family) && s.age >= 17,
    text: '친구가 주말 아르바이트 자리를 소개해 줬다.',
    choices: [
      { label: '주말 카페 알바를 한다', effects: { comm: 2, log: '주말마다 카페에서 일했다 (6개월간 월 +20만, 학업 성장↓)', run: (s, g) => { g.addMod('assetsPerMonth', 20, 6, { tag: 'parttime' }); g.addMod('skillGrowth', 0.9, 6, { tag: 'parttime' }); } } },
      { label: '홈페이지 제작 알바를 한다', show: (s) => s.stats.coding >= 15, effects: { coding: 3, log: '동네 식당 홈페이지를 만들어 주고 30만원을 받았다', run: (s, g) => g.apply({ assets: 30 }) } },
      { label: '공부에 집중한다', effects: { academic: 2, log: '알바 대신 공부를 택했다' } },
    ],
  },
  {
    id: 'pocket_mombank', title: '엄마 은행 정산', type: 'auto', tag: 'feat', weight: 0, student: true,
    text: (s) => (s.family === 'tight' || s.family === 'loan'
      ? `엄마가 맡겨 둔 세뱃돈 이야기를 꺼냈다. "그거 네 학원비로 다 썼지." 그래도 ${Math.round(s.counters.momBank * 0.3)}만원은 남아 있었다.`
      : `엄마가 그동안 맡긴 세뱃돈 ${s.counters.momBank}만원에 이자까지 붙여서 돌려줬다!`),
    effects: { run: (s, g) => { const k = s.family === 'tight' || s.family === 'loan' ? 0.3 : 1.2; g.apply({ assets: Math.round(s.counters.momBank * k) }); s.counters.momBank = 0; } },
  },

  // ───── 어린 시절 ─────
  {
    id: 'kid_00', title: '첫 단어', type: 'auto', tag: 'feat', weight: 3, once: true, student: true, cond: stage('baby'),
    text: '처음으로 한 말은 "엄마"도 "아빠"도 아닌 "버그"였다. 아마 "벌레"를 잘못 말한 것 같다.',
    effects: { mental: 3 },
  },
  {
    id: 'kid_01', title: '받아쓰기 100점', type: 'auto', tag: 'feat', weight: 1.5, cooldown: 24, student: true, cond: (s) => stage('elem')(s) && ac(s) >= 30,
    text: '받아쓰기에서 100점을 받았다. 냉장고에 시험지가 붙었다.',
    effects: { academic: 2, mental: 3 },
  },
  {
    id: 'kid_02', title: '밤샘 게임 적발', type: 'auto', tag: 'revert', weight: 2, cooldown: 18, student: true, cond: (s) => stage('elem', 'middle')(s) && fo(s, 's_game'),
    text: '새벽 2시까지 게임하다 들켰다. 일주일간 컴퓨터 금지.',
    effects: { mental: -3, academic: -1 },
  },
  {
    id: 'kid_03', title: '학원 뺑뺑이', type: 'choice', tag: 'chore', weight: 1.2, student: true,
    cond: (s) => stage('elem', 'middle')(s) && s.t - (s.flags.hagwonT ?? -99) >= 24,
    pre: (s) => { s.flags.hagwonT = s.t; },
    text: '친구들이 다 학원을 세 군데씩 다닌다고 엄마가 걱정한다.',
    choices: [
      { label: '학원을 더 다닌다', effects: { academic: 4, mental: -5, log: '학원이 하나 늘었다' } },
      { label: '놀이터에 간다', effects: { mental: 5, network: 2, comm: 1, log: '놀이터에서 해 질 때까지 놀았다' } },
      { label: '코딩 학원으로 바꿔 달라고 한다', effects: { coding: 3, algo: 1, mental: -2, log: '수학 학원 대신 코딩 학원에 다니게 됐다' } },
      { label: '수학 학원만 다닌다', effects: { academic: 2, algo: 2, mental: -2, log: '수학 학원 하나만 다니기로 협상했다' } },
    ],
  },
  {
    id: 'kid_04', title: '첫 웹사이트', type: 'auto', tag: 'feat', weight: 3, once: true, student: true, cond: (s) => stu(s) && fo(s, 's_code') && pg(s) >= 5,
    text: '메모장으로 만든 홈페이지에 방문자 카운터를 달았다. 방문자 3명 중 2명은 나다.',
    effects: { skill: 2, mental: 3 },
  },
  {
    id: 'kid_05', title: '게임 대회', type: 'choice', tag: 'feat', weight: 3, student: true, cond: (s) => stage('middle', 'high')(s) && fo(s, 's_game'),
    text: '동네 PC방 게임 대회 포스터를 봤다.',
    choices: [
      {
        label: '나간다', check: () => 0.3,
        success: { network: 3, mental: 6, log: 'PC방 대회 우승! 상품은 문화상품권 5만원', run: (s, g) => g.flag('gameAward') },
        fail: { mental: 2, log: '8강에서 졌지만 재밌었다' },
      },
      { label: '공부한다', effects: { academic: 2, log: '대회 대신 문제집을 폈다' } },
      { label: '대회 운영 봇을 만들어 준다', show: (s) => s.stats.coding >= 10, effects: { coding: 3, network: 2, log: '대진표 자동 생성 프로그램을 만들어 줬다' } },
    ],
  },
  {
    id: 'kid_06', title: '정보올림피아드', type: 'choice', tag: 'feat', weight: 3, once: true, student: true, cond: (s) => stage('middle', 'high')(s) && pg(s) >= 15,
    text: '선생님이 정보올림피아드에 나가 보라고 했다.',
    choices: [
      {
        label: '나간다', hint: '알고리즘', check: (s) => sc(s.stats.algo, 25, s.talent === 'algo' ? 0.2 : 0),
        success: { skill: 3, academic: 3, mental: 5, log: '정보올림피아드 입상! 생활기록부에 한 줄', run: (s, g) => g.flag('olympiad') },
        fail: { skill: 2, mental: -3, log: '첫 문제부터 막혔다' },
      },
      { label: '아직 실력이 부족하다', effects: { log: '내년을 기약했다' } },
    ],
  },
  {
    id: 'kid_07', title: '사춘기', type: 'auto', tag: 'hotfix', weight: 2, once: true, student: true, cond: stage('middle'),
    text: '모든 게 다 싫다. 방문을 쾅 닫는 게 하루 일과가 됐다.',
    effects: { mental: -5, network: -1 },
  },
  {
    id: 'kid_08', title: '모의고사', type: 'auto', tag: 'chore', weight: 2, cooldown: 8, student: true, cond: stage('high', 'retake'),
    text: (s) => (ac(s) >= 70 ? '모의고사 성적표: 전 과목 1~2등급. 담임이 인서울 이야기를 꺼냈다.' : ac(s) >= 40 ? '모의고사 성적표: 3~5등급. 조금만 더 하면 될 것 같은데.' : '모의고사 성적표를 가방 깊숙이 숨겼다.'),
    effects: { run: (s, g) => { if (ac(s) < 40) g.apply({ mental: -3 }); } },
  },
  {
    id: 'kid_09', title: '친구와 싸움', type: 'choice', tag: 'hotfix', weight: 1.5, student: true,
    cond: (s) => stage('elem', 'middle', 'high')(s) && s.t - (s.flags.fightT ?? -99) >= 24,
    pre: (s) => { s.flags.fightT = s.t; },
    text: '단짝 친구와 사소한 일로 크게 싸웠다.',
    choices: [
      { label: '먼저 사과한다', effects: { network: 2, comm: 2, mental: 1, log: '먼저 사과했고 다시 단짝이 됐다' } },
      { label: '편지를 써서 마음을 전한다', effects: { comm: 3, academic: 1, log: '편지를 받은 친구가 울면서 전화했다' } },
      { label: '게임 한 판 같이 하자고 한다', effects: { mental: 3, network: 1, log: '게임 한 판에 다 풀렸다', run: (s, g) => g.count('gameMonths', 1) } },
      { label: '버틴다', effects: { mental: -3, network: -1, log: '한 달째 말을 안 한다' } },
    ],
  },
  {
    id: 'kid_10', title: '게임 모드 제작', type: 'choice', tag: 'feat', weight: 3, once: true, student: true,
    cond: (s) => stage('middle', 'high')(s) && (s.counters.gameMonths || 0) >= 24,
    text: '좋아하는 게임에 모드 툴이 공개됐다.',
    choices: [
      { label: '직접 모드를 만든다', effects: { skill: 4, mental: 3, log: '첫 게임 모드를 배포했다. 다운로드 1,200회', run: (s, g) => g.flag('modder') } },
      { label: '남이 만든 모드를 즐긴다', effects: { mental: 4, log: '모드 덕분에 게임이 두 배로 재밌어졌다' } },
    ],
  },
  {
    id: 'kid_11', title: '부모님 상담', type: 'auto', tag: 'chore', weight: 1, cooldown: 30, student: true, cond: stage('middle', 'high'),
    text: (s) => (ac(s) >= 60 ? '학부모 상담에서 칭찬만 듣고 오신 엄마가 치킨을 시켜 주셨다.' : fo(s, 's_game') ? '학부모 상담 후 엄마가 게임 계정 비밀번호를 바꿨다.' : '학부모 상담 후 저녁 식탁이 조용했다.'),
    effects: { run: (s, g) => g.apply(ac(s) >= 60 ? { mental: 4 } : { mental: -2 }) },
  },
  {
    id: 'kid_12', title: '독감', type: 'auto', tag: 'hotfix', weight: 1, student: true,
    cond: (s) => stage('elem', 'middle', 'high', 'baby')(s) && s.t - (s.flags.fluT ?? -99) >= 24,
    text: '독감에 걸려 일주일을 앓았다.',
    effects: { health: -5, mental: 2, run: (s, g) => { g.flag('fluT', s.t); g.addMod('healthPerMonth', -2, 1, { tag: 'flu' }); } },
  },
  {
    id: 'kid_13', title: '코딩 수업', type: 'choice', tag: 'feat', weight: 2, once: true, student: true, cond: stage('elem', 'middle'),
    text: '학교에 방과후 코딩 수업이 생겼다. 블록을 끌어다 고양이를 움직이는 수업이다.',
    choices: [
      { label: '신청한다', effects: { skill: 3, mental: 2, log: '고양이가 내 명령대로 움직였다' } },
      { label: '축구부에 간다', effects: { health: 3, network: 2, comm: 1, log: '방과후엔 공을 찼다' } },
      { label: '방송반에 들어간다', effects: { comm: 3, network: 2, log: '점심시간 교내 방송 DJ가 됐다' } },
    ],
  },

  {
    id: 'kid_b1', title: '첫걸음', type: 'auto', tag: 'feat', weight: 4, once: true, student: true, cond: (s) => stage('baby')(s) && s.age >= 1,
    text: '소파를 붙잡고 첫걸음을 뗐다. 온 가족이 박수를 쳤다.',
    effects: { health: 3, mental: 3 },
  },
  {
    id: 'kid_b2', title: '어린이집 첫날', type: 'auto', tag: 'feat', weight: 4, once: true, student: true, cond: (s) => stage('baby')(s) && s.age >= 3,
    text: '어린이집 첫날. 30분 울다가 블록 놀이에 빠져서 집에 안 가겠다고 했다.',
    effects: { network: 3 },
  },
  {
    id: 'kid_b3', title: '장난감 노트북', type: 'choice', tag: 'feat', weight: 3, once: true, student: true, cond: (s) => stage('baby')(s) && s.age >= 2,
    text: '장난감 노트북을 선물 받았다. 버튼을 누르면 노래가 나온다.',
    choices: [
      { label: '모든 버튼을 순서대로 눌러 본다', effects: { skill: 1, academic: 1, log: '버튼마다 다른 노래가 나오는 규칙을 알아냈다' } },
      { label: '던져 본다', effects: { mental: 3, log: '노트북이 날아갔다. 의외로 튼튼했다' } },
    ],
  },
  {
    id: 'kid_b4', title: '그림책', type: 'auto', tag: 'chore', weight: 2, student: true, cond: (s) => stage('baby')(s) && fo(s, 'k_read'),
    text: '같은 그림책을 서른 번째 읽어 달라고 했다.',
    effects: { academic: 1, mental: 1 },
  },
  {
    id: 'kid_b5', title: '놀이터 대장', type: 'auto', tag: 'feat', weight: 2, student: true, cond: (s) => stage('baby')(s) && fo(s, 'k_play'),
    text: '미끄럼틀 줄 서기 규칙을 만들었다. 놀이터의 질서가 생겼다.',
    effects: { network: 2, mental: 1 },
  },
  {
    id: 'kid_b6', title: '레고 성', type: 'auto', tag: 'feat', weight: 2, student: true, cond: (s) => stage('baby')(s) && fo(s, 'k_block'),
    text: '설명서 없이 레고로 3층짜리 성을 지었다. 어른들이 신기해했다.',
    effects: { skill: 1, academic: 1 },
  },
  {
    id: 'kid_14', title: '반장 선거', type: 'choice', tag: 'feat', weight: 1.5, student: true,
    cond: (s) => stage('elem', 'middle', 'high')(s) && s.t - (s.flags.electT ?? -99) >= 18,
    pre: (s) => { s.flags.electT = s.t; },
    text: '반장 선거 후보로 추천받았다.',
    choices: [
      { label: '나간다', hint: '소통', check: (s) => sc(s.stats.comm, 25, (s.talent === 'talk' ? 0.15 : 0) + Math.min(0.3, 0.15 * (s.counters.president || 0)) - 0.05 * (s.counters.lostElection || 0)),
        why: (s) => [(s.counters.president || 0) && `반장 경험 ${s.counters.president}회`, (s.counters.lostElection || 0) && `낙선 ${s.counters.lostElection}회`].filter(Boolean),
        success: { network: 4, mental: 4, comm: 2, log: '반장이 됐다', run: (s, g) => g.count('president') }, fail: { mental: -3, log: '2표 차로 떨어졌다', run: (s, g) => g.count('lostElection') } },
      { label: '사양한다', effects: { log: '조용히 지내기로 했다' } },
    ],
  },
  {
    id: 'kid_15', title: '용돈', type: 'choice', tag: 'chore', weight: 0, student: true, cond: stage('elem', 'middle', 'high'),
    text: '명절에 친척들에게 용돈을 받았다.',
    choices: [
      { label: '저금한다', effects: { assets: 30, log: '통장에 30만원을 넣었다' } },
      { label: '게임 아이템을 산다', effects: { mental: 4, log: '전설 등급 스킨을 샀다', run: (s, g) => g.count('gameMonths', 2) } },
      { label: '코딩 책을 산다', effects: { skill: 2, log: '두꺼운 파이썬 책을 샀다. 3장까지 읽었다' } },
    ],
  },

  {
    id: 'mil_08', title: '장병내일준비적금', type: 'choice', tag: 'chore', weight: 0, student: true,
    text: '첫 월급날. 행정반에서 장병내일준비적금 가입 안내를 한다. 월급 일부를 넣으면 전역할 때 정부가 같은 금액을 더 얹어 준다.',
    choices: [
      { label: '가입한다 (매달 40만원 적금)', effects: { log: '적금에 가입했다. 전역할 때 목돈이 생긴다', run: (s, g) => g.flag('milSavings') } },
      { label: '월급은 그냥 쓴다', effects: { mental: 2, log: '월급은 PX와 휴가비로 쓰기로 했다' } },
    ],
  },
  // ───── 어린 시절 추가 ─────
  {
    id: 'kb_07', title: '유치원 재롱잔치', type: 'choice', tag: 'feat', weight: 3, once: true, student: true, cond: (s) => stage('baby')(s) && s.age >= 4,
    text: '유치원 재롱잔치 날. 부모님이 맨 앞줄에서 휴대폰을 들고 있다.',
    choices: [
      { label: '맨 앞에서 신나게 춤춘다', effects: { comm: 2, mental: 3, log: '재롱잔치의 주인공이 됐다' } },
      { label: '뒷줄에서 입만 벙긋한다', effects: { mental: 1, log: '뒷줄에서 조용히 립싱크를 했다' } },
      { label: '무대에서 울음을 터뜨린다', effects: { mental: -1, network: 1, log: '울었지만 다들 귀엽다고 했다' } },
    ],
  },
  {
    id: 'kb_08', title: '첫 자전거', type: 'choice', tag: 'feat', weight: 3, once: true, student: true, cond: (s) => stage('baby', 'elem')(s) && s.age >= 5,
    text: '아빠가 자전거 보조바퀴를 떼 주겠다고 한다.',
    choices: [
      { label: '떼고 도전한다', check: () => 0.6, success: { health: 3, mental: 4, log: '열 번 넘어지고 결국 혼자 탔다' }, fail: { health: -2, mental: -2, log: '무릎이 까졌다. 다음에 다시 해 보기로 했다' } },
      { label: '아직 무섭다', effects: { log: '보조바퀴는 조금 더 달고 다니기로 했다' } },
    ],
  },
  {
    id: 'kb_09', title: '편식', type: 'choice', tag: 'chore', weight: 2, once: true, student: true, cond: (s) => stage('baby')(s) && s.age >= 3,
    text: '저녁 반찬에 브로콜리가 나왔다.',
    choices: [
      { label: '눈 딱 감고 먹는다', effects: { health: 3, log: '브로콜리를 먹었다. 생각보다 괜찮았다' } },
      { label: '몰래 강아지에게 준다', effects: { mental: 1, log: '강아지가 브로콜리를 먹었다' } },
    ],
  },
  {
    id: 'kb_10', title: '태블릿', type: 'choice', tag: 'chore', weight: 2, once: true, student: true, cond: (s) => stage('baby')(s) && s.age >= 4,
    text: '엄마가 바쁠 때 태블릿을 쥐여 줬다.',
    choices: [
      { label: '동영상만 본다', effects: { mental: 2, log: '동영상을 끝도 없이 봤다' } },
      { label: '숫자 퍼즐 앱을 한다', effects: { algo: 1, academic: 1, log: '숫자 퍼즐을 한 시간 동안 풀었다' } },
      { label: '그림 그리기 앱을 한다', effects: { design: 1, mental: 1, log: '태블릿으로 가족 그림을 그렸다' } },
    ],
  },
  {
    id: 'k_16', title: '과학의 날', type: 'choice', tag: 'feat', weight: 2, cooldown: 24, student: true, cond: stage('elem', 'middle'),
    text: '과학의 날 대회 종목을 하나 골라야 한다.',
    choices: [
      { label: '물로켓 만들기', hint: '설계', check: (s) => sc(s.stats.design * 0.5 + ac(s) * 0.5, 20), success: { design: 2, mental: 4, log: '물로켓이 운동장 끝까지 날아갔다. 금상!' }, fail: { design: 1, log: '물로켓이 출발하자마자 옆으로 쓰러졌다' } },
      { label: '과학 상상화 그리기', effects: { comm: 1, academic: 1, log: '로봇이 숙제를 해 주는 미래를 그렸다' } },
      { label: '코딩으로 미로 탈출 게임 만들기', show: (s) => pg(s) >= 5, hint: '코딩', check: (s) => sc(s.stats.coding, 12), success: { coding: 3, mental: 4, log: '미로 게임으로 상을 받았다' }, fail: { coding: 2, log: '버그 때문에 캐릭터가 벽을 뚫고 나갔다' } },
    ],
  },
  {
    id: 'k_17', title: '방학 숙제', type: 'choice', tag: 'chore', weight: 2, cooldown: 12, student: true, cond: stage('elem', 'middle'),
    text: '방학이 일주일 남았다. 일기장은 텅 비어 있다.',
    choices: [
      { label: '밤새 몰아서 쓴다', effects: { academic: 1, mental: -3, health: -1, log: '한 달 치 일기를 하룻밤에 썼다. 날씨는 전부 맑음' } },
      { label: '친구 것을 참고한다', check: () => 0.6, success: { mental: 2, log: '들키지 않았다' }, fail: { mental: -5, log: '선생님이 두 일기의 날씨가 똑같다는 걸 알아챘다' } },
      { label: '솔직하게 못 했다고 한다', effects: { mental: -1, comm: 1, log: '혼났지만 마음은 편했다' } },
    ],
  },
  {
    id: 'k_18', title: '체육대회', type: 'choice', tag: 'feat', weight: 2, cooldown: 12, student: true, cond: stage('elem', 'middle', 'high'),
    text: '체육대회 날이다. 반에서 역할을 나눈다.',
    choices: [
      { label: '계주 대표로 뛴다', check: (s) => sc(s.stats.health, 60), success: { health: 2, network: 3, mental: 4, log: '마지막 주자로 역전승! 반 친구들이 헹가래를 쳐 줬다' }, fail: { mental: -3, log: '바통을 떨어뜨렸다…' } },
      { label: '응원단장을 맡는다', effects: { comm: 2, network: 2, log: '목이 쉬도록 응원했다' } },
      { label: '그늘에서 쉰다', effects: { mental: 1, log: '그늘에서 친구와 수다를 떨었다' } },
    ],
  },
  {
    id: 'k_19', title: '첫 스마트폰', type: 'choice', tag: 'feat', weight: 3, once: true, student: true, cond: (s) => stage('elem', 'middle')(s) && s.age >= 10,
    text: '드디어 내 스마트폰이 생겼다!',
    choices: [
      { label: '게임부터 깐다', effects: { mental: 4, log: '게임 다섯 개를 깔았다', run: (s, g) => g.count('gameMonths', 3) } },
      { label: '코딩 앱을 깐다', effects: { coding: 2, algo: 1, log: '블록 코딩 앱으로 매일 한 문제씩 풀었다' } },
      { label: '부모님과 사용 규칙을 정한다', effects: { academic: 2, mental: -1, log: '하루 1시간 규칙을 정했다' } },
    ],
  },
  {
    id: 'k_20', title: '강아지 키우고 싶어', type: 'choice', tag: 'feat', weight: 2, once: true, student: true, cond: stage('elem'),
    text: '친구 집 강아지를 보고 온 뒤로 강아지 생각뿐이다.',
    choices: [
      { label: '부모님을 설득한다', hint: '소통', check: (s) => sc(s.stats.comm, 20, ['rich', 'comfy'].includes(s.family) ? 0.15 : s.family === 'tight' ? -0.2 : 0),
        success: { mental: 8, health: 1, log: '강아지 "코드"가 가족이 됐다. 매일 산책을 시킨다', run: (s, g) => g.flag('dog') },
        fail: { mental: -4, log: '"네가 다 돌볼 거야?" 결국 안 된다고 했다' } },
      { label: '유기견 봉사를 다닌다', effects: { comm: 2, mental: 3, log: '주말마다 유기견 보호소 봉사를 다녔다' } },
      { label: '포기한다', effects: { log: '강아지 사진만 모았다' } },
    ],
  },
  {
    id: 'k_21', title: '수학 경시대회', type: 'choice', tag: 'feat', weight: 2, cooldown: 24, student: true, cond: (s) => stage('elem', 'middle')(s) && ac(s) >= 30,
    text: '담임 선생님이 수학 경시대회에 나가 보라고 한다.',
    choices: [
      { label: '나간다', hint: '알고리즘', check: (s) => sc(s.stats.algo * 0.5 + ac(s) * 0.5, 30), success: { algo: 3, academic: 2, mental: 4, log: '수학 경시대회 은상!' }, fail: { algo: 1, mental: -2, log: '마지막 문제를 풀다 시간이 끝났다' } },
      { label: '안 나간다', effects: { mental: 1, log: '대회는 다음에 나가기로 했다' } },
    ],
  },
  {
    id: 'k_22', title: '전학 온 친구', type: 'choice', tag: 'chore', weight: 2, cooldown: 24, student: true, cond: stage('elem', 'middle', 'high'),
    text: '전학 온 친구가 쉬는 시간에 혼자 앉아 있다.',
    choices: [
      { label: '먼저 말을 건다', effects: { network: 3, comm: 2, log: '새 친구와 같이 하교했다. 알고 보니 게임 취향이 똑같았다' } },
      { label: '같이 축구하자고 한다', effects: { network: 2, health: 1, log: '새 친구와 운동장을 뛰었다' } },
      { label: '지켜본다', effects: { log: '말을 걸까 하다가 종이 쳤다' } },
    ],
  },
  {
    id: 'k_23', title: '방과후 로봇 교실', type: 'choice', tag: 'feat', weight: 2, once: true, student: true, cond: stage('elem', 'middle'),
    text: '방과후 로봇 교실 모집 공고가 붙었다. 재료비 10만원.',
    choices: [
      { label: '신청한다', show: (s) => s.assets >= 10 || s.family !== 'tight', effects: { design: 2, coding: 2, log: '라인 트레이서 로봇을 만들었다', run: (s, g) => g.apply({ assets: s.family === 'tight' ? -10 : 0 }) } },
      { label: '책으로 독학한다', effects: { design: 1, academic: 1, log: '도서관에서 로봇 책을 빌려 읽었다' } },
      { label: '관심 없다', effects: { log: '로봇보다 축구가 좋다' } },
    ],
  },
  {
    id: 'm_24', title: '시험 기간', type: 'choice', tag: 'chore', weight: 2.5, cooldown: 10, student: true, cond: stage('middle', 'high'),
    text: '중간고사가 일주일 남았다.',
    choices: [
      { label: '벼락치기를 한다', effects: { academic: 2, health: -2, mental: -2, log: '사흘 밤을 새워 시험을 봤다' } },
      { label: '평소처럼 공부한다', effects: { academic: 1, log: '평소처럼 준비했다' } },
      { label: '친구들과 스터디를 한다', effects: { academic: 1, network: 2, comm: 1, log: '독서실에서 친구들과 문제를 냈다' } },
      { label: '시험은 포기하고 게임한다', effects: { mental: 3, academic: -2, log: '시험 기간에 랭크를 올렸다' } },
    ],
  },
  {
    id: 'm_25', title: '유튜브 채널', type: 'choice', tag: 'feat', weight: 2, once: true, student: true, cond: stage('middle', 'high'),
    text: '친구들이 하나둘 유튜브 채널을 만든다.',
    choices: [
      { label: '게임 영상 채널을 만든다', check: () => 0.25, success: { comm: 3, network: 4, mental: 5, log: '영상 하나가 조회수 10만을 넘었다', run: (s, g) => g.apply({ assets: 30 }) }, fail: { comm: 1, log: '구독자 12명. 그중 7명이 친척이다' } },
      { label: '코딩 강의 영상을 찍는다', show: (s) => pg(s) >= 10, effects: { coding: 2, comm: 3, log: '"중학생이 알려주는 파이썬" 채널을 열었다' } },
      { label: '안 한다', effects: { log: '보는 쪽이 편하다' } },
    ],
  },
  {
    id: 'm_26', title: '첫사랑', type: 'choice', tag: 'feat', weight: 1.5, once: true, student: true, cond: stage('middle', 'high'),
    text: '옆 반 친구를 볼 때마다 심장이 빨리 뛴다.',
    choices: [
      { label: '편지를 쓴다', hint: '소통', check: (s) => sc(s.stats.comm, 30), success: { mental: 8, comm: 1, log: '답장이 왔다. 일주일 동안 날아다녔다' }, fail: { mental: -6, log: '편지가 반 전체에 공개됐다…' } },
      { label: '마음속에만 담아 둔다', effects: { mental: -1, log: '졸업식 날까지 아무 말도 못 했다' } },
    ],
  },
  {
    id: 'm_27', title: '진로 상담', type: 'choice', tag: 'chore', weight: 2, cooldown: 24, student: true, cond: stage('middle', 'high'),
    text: '담임 선생님이 꿈이 뭐냐고 물었다.',
    choices: [
      { label: '개발자가 되고 싶다고 한다', effects: { log: '"그럼 정보 과목을 열심히 해 보자." 동기부여가 됐다', run: (s, g) => g.addMod('skillGrowth', 1.1, 12, { tag: 'dream' }) } },
      { label: '부모님이 원하는 직업을 말한다', effects: { academic: 1, mental: -2, log: '의사가 꿈이라고 말했다. 진짜 꿈은 아니었다' } },
      { label: '아직 모르겠다고 한다', effects: { log: '"천천히 찾아보자."' } },
    ],
  },
  {
    id: 'm_28', title: '수련회', type: 'auto', tag: 'feat', weight: 1.5, cooldown: 24, student: true, cond: stage('middle', 'high'),
    text: '수련회 마지막 밤, 캠프파이어 앞에서 다 같이 울었다.',
    effects: { network: 3, mental: 3, health: -1 },
  },
  {
    id: 'm_29', title: '게임 시간 협상', type: 'choice', tag: 'hotfix', weight: 2.5, cooldown: 24, student: true, cond: (s) => stage('middle', 'high')(s) && (s.counters.gameMonths || 0) >= 24,
    text: '엄마가 게임 시간을 줄이라고 최후통첩을 했다.',
    choices: [
      { label: '게임을 끊는다', effects: { academic: 2, mental: -4, log: '게임을 지웠다. 손이 허전하다' } },
      { label: '하루 1시간으로 협상한다', hint: '소통', check: (s) => sc(s.stats.comm, 30), success: { mental: 2, comm: 1, log: '평일 1시간, 주말 2시간으로 합의했다' }, fail: { mental: -3, log: '협상 결렬. 와이파이 비밀번호가 바뀌었다' } },
      { label: '게임을 만드는 공부를 하겠다고 한다', show: (s) => pg(s) >= 8, effects: { coding: 2, log: '"게임 만드는 공부"라며 유니티를 깔았다' } },
    ],
  },
  {
    id: 'h_30', title: '야간 자율학습', type: 'choice', tag: 'chore', weight: 2.5, cooldown: 8, student: true, cond: stage('high'),
    text: '야자 시간. 교실이 조용하다.',
    choices: [
      { label: '끝까지 공부한다', effects: { academic: 2, health: -1, log: '밤 10시까지 문제집을 풀었다' } },
      { label: '몰래 코딩 책을 본다', effects: { coding: 2, academic: -1, log: '문제집 밑에 코딩 책을 숨겨 놓고 읽었다' } },
      { label: '몰래 빠져나간다', check: () => 0.6, success: { mental: 4, network: 1, log: '친구들과 PC방에 갔다. 들키지 않았다' }, fail: { mental: -4, log: '교문에서 학생부장 선생님과 마주쳤다' } },
    ],
  },
  {
    id: 'h_31', title: '고등부 해커톤', type: 'choice', tag: 'feat', weight: 2, cooldown: 18, student: true, cond: (s) => stage('high')(s) && (s.school.hs === 'vocational' || pg(s) >= 20),
    text: '청소년 해커톤 참가자를 모집한다.',
    choices: [
      { label: '팀을 꾸려 나간다', hint: '코딩', check: (s) => sc(s.stats.coding * 0.6 + s.stats.comm * 0.4, 25),
        success: { coding: 3, network: 3, mental: 5, log: '청소년 해커톤 대상!', run: (s, g) => { g.count('hackWin'); g.flag('sidePortfolio'); } },
        fail: { coding: 2, network: 2, log: '밤새 만들었지만 시연 중 서버가 죽었다' } },
      { label: '구경만 간다', effects: { network: 1, log: '해커톤을 구경하고 왔다. 언젠간 나도' } },
    ],
  },
  {
    id: 'h_32', title: '수능 D-100', type: 'auto', tag: 'hotfix', weight: 3, once: true, student: true, cond: (s) => stage('high', 'retake')(s) && s.age >= 18,
    text: '칠판에 "수능 D-100"이 적혔다. 교실 공기가 무거워졌다.',
    effects: { mental: -4, academic: 2 },
  },
  {
    id: 'h_33', title: '친구의 고민', type: 'choice', tag: 'chore', weight: 2, cooldown: 18, student: true, cond: stage('middle', 'high', 'univ'),
    text: '친한 친구가 진지하게 할 이야기가 있다고 한다.',
    choices: [
      { label: '밤새 이야기를 들어준다', effects: { comm: 3, network: 2, mental: -1, log: '친구가 고맙다며 울었다' } },
      { label: '해결책을 바로 말해 준다', effects: { comm: 1, log: '"그냥 들어줬으면 했는데…"' } },
      { label: '바쁘다고 한다', effects: { network: -2, log: '친구와 조금 멀어졌다' } },
    ],
  },
  {
    id: 'h_34', title: '대학 탐방', type: 'choice', tag: 'feat', weight: 2, once: true, student: true, cond: stage('high'),
    text: '학교에서 대학 학과 체험의 날을 열었다.',
    choices: [
      { label: '컴퓨터공학과 체험에 간다', effects: { coding: 1, academic: 1, log: '대학생 선배가 만든 게임을 보고 왔다', run: (s, g) => g.addMod('skillGrowth', 1.1, 12, { tag: 'dream' }) } },
      { label: '경영학과 체험에 간다', effects: { comm: 2, log: '창업 동아리 선배들의 발표를 들었다' } },
      { label: '체험 대신 공부한다', effects: { academic: 1, log: '독서실에 남았다' } },
    ],
  },

  // ───── 대학 ─────
  {
    id: 'uni_01', title: '학점 발표', type: 'auto', tag: 'chore', weight: 2, student: true, cond: stage('univ'),
    text: (s) => (fo(s, 'u_major') ? '이번 학기 학점 4.1. 장학금 명단에 이름이 올랐다.' : '이번 학기 학점 2.7. "재수강"이라는 단어가 익숙해졌다.'),
    effects: { run: (s, g) => g.apply(fo(s, 'u_major') ? { mental: 4, assets: 150 } : { mental: -3 }) },
  },
  {
    id: 'uni_02', title: '여름 인턴', type: 'choice', tag: 'feat', weight: 3, student: true,
    cond: (s) => stage('univ')(s) && s.school.major === 'cs' && s.t - s.school.startT >= 24 && !s.flags.intern,
    text: 'IT 회사 여름 인턴 공고가 떴다.',
    choices: [
      {
        label: '지원한다', hint: '코딩', check: (s) => sc(s.stats.coding, 30),
        success: { skill: 4, network: 4, assets: 400, log: '인턴 합격! 두 달 동안 실무를 맛봤다', run: (s, g) => g.flag('intern') },
        fail: { mental: -3, log: '인턴 서류에서 떨어졌다' },
      },
      { label: '여행을 간다', effects: { mental: 8, assets: -150, comm: 1, log: '배낭 하나 메고 여행을 다녀왔다' } },
      { label: '알고리즘 캠프에 참가한다', effects: { algo: 4, network: 2, mental: -3, log: '여름 알고리즘 캠프를 수료했다' } },
      { label: '스타트업 인턴을 한다', hint: '소통', check: (s) => sc(s.stats.comm * 0.5 + s.stats.coding * 0.5, 25),
        success: { coding: 3, comm: 2, network: 3, assets: 300, log: '작은 스타트업에서 별걸 다 해 봤다', run: (s, g) => g.flag('intern') },
        fail: { mental: -2, log: '스타트업 인턴도 경쟁이 치열했다' } },
    ],
  },
  {
    id: 'uni_03', title: '동아리 해커톤', type: 'choice', tag: 'feat', weight: 2, student: true, cond: stage('univ'),
    text: '동아리 선배가 주말 해커톤에 같이 나가자고 한다.',
    choices: [
      {
        label: '나간다', check: (s) => Math.min(0.75, 0.15 + s.stats.coding / 250 + 0.1 * (s.counters.hackWin || 0)), why: (s) => ((s.counters.hackWin || 0) ? [`해커톤 수상 ${s.counters.hackWin}회`] : []),
        success: { skill: 3, network: 4, assets: 50, log: '해커톤 수상! 포트폴리오에 한 줄', run: (s, g) => { g.flag('sidePortfolio'); g.count('hackWin'); } },
        fail: { skill: 3, network: 2, health: -2, log: '밤새 만들었지만 수상은 못 했다' },
      },
      { label: '쉰다', effects: { mental: 3, log: '주말엔 쉬었다' } },
      { label: '발표를 맡는다', effects: { comm: 3, network: 2, mental: -1, log: '최종 발표를 맡아 박수를 받았다' } },
    ],
  },
  {
    id: 'uni_04', title: '팀플 무임승차', type: 'auto', tag: 'revert', weight: 2, student: true, cond: stage('univ'),
    text: '팀플 조원 넷 중 셋이 단톡방에서 사라졌다. 발표까지 혼자 했다.',
    effects: { mental: -4, skill: 1 },
  },
  {
    id: 'uni_05', title: '학부연구생 제안', type: 'choice', tag: 'feat', weight: 2, once: true, student: true,
    cond: (s) => stage('univ')(s) && s.school.major === 'cs' && ac(s) >= 55,
    text: '교수님이 연구실에서 학부연구생으로 일해 보지 않겠냐고 한다.',
    choices: [
      { label: '연구실에 들어간다', effects: { academic: 3, skill: 3, mental: -3, log: '연구실 막내가 됐다. 머신러닝 논문을 읽기 시작했다', run: (s, g) => g.flag('lab') } },
      { label: '사이드 프로젝트에 집중한다', effects: { coding: 3, log: '연구실 대신 내 프로젝트를 택했다' } },
      { label: '알고리즘 대회 준비를 한다', effects: { algo: 4, mental: -2, log: 'ICPC 예선에 나가 본선에 올랐다', run: (s, g) => g.flag('icpc') } },
    ],
  },
  {
    id: 'uni_06', title: 'MT', type: 'auto', tag: 'chore', weight: 2, student: true, cond: stage('univ'),
    text: 'MT에서 밤새 마피아 게임을 했다.',
    effects: { network: 3, health: -1, mental: 2 },
  },
  {
    id: 'uni_07', title: '복수전공 고민', type: 'choice', tag: 'refactor', weight: 2, once: true, student: true,
    cond: (s) => stage('univ')(s) && s.school.major === 'other' && pg(s) >= 15,
    text: '전공보다 코딩이 더 재밌다. 컴퓨터공학 복수전공 신청 기간이다.',
    choices: [
      { label: '복수전공을 신청한다', effects: { skill: 4, mental: -3, log: '컴공 복수전공 시작. 졸업이 한 학기 늦어졌다', run: (s) => { s.school.major = 'cs'; s.school.until += 6; } } },
      { label: '본전공을 끝낸다', effects: { log: '본전공을 마치기로 했다' } },
    ],
  },

  // ───── 비개발 직장 / 부트캠프 ─────
  {
    id: 'oj_01', title: '이 일이 맞나', type: 'auto', tag: 'chore', weight: 3, student: true, cond: stage('otherjob'),
    text: (s) => `${s.prevJob}로 일한 지 꽤 됐다. 엑셀 매크로를 짤 때가 제일 즐겁다.`,
    effects: { mental: -3, skill: 1 },
  },
  {
    id: 'oj_02', title: '사내 자동화', type: 'choice', tag: 'feat', weight: 3, once: true, student: true, cond: (s) => stage('otherjob')(s) && pg(s) >= 10,
    text: '반복 업무를 파이썬으로 자동화할 수 있을 것 같다.',
    choices: [
      { label: '몰래 만들어 본다', effects: { skill: 4, network: 3, log: '하루 걸리던 일을 5분으로 줄였다. 팀장이 놀랐다' } },
      { label: '시키는 일만 한다', effects: { mental: -2, log: '오늘도 복사, 붙여넣기' } },
    ],
  },
  {
    id: 'bc_01', title: '부트캠프 동기', type: 'auto', tag: 'feat', weight: 3, student: true, cond: stage('bootcamp', 'academy'),
    text: '밤 11시까지 같이 남아 디버깅하던 동기들과 단톡방이 생겼다.',
    effects: { network: 4, mental: 2, run: (s, g) => g.flag('studyGroup') },
  },
  {
    id: 'bc_02', title: '수료 프로젝트', type: 'choice', tag: 'feat', weight: 3, once: true, student: true, cond: stage('bootcamp', 'academy'),
    text: '수료 프로젝트 팀장을 뽑는다.',
    choices: [
      { label: '팀장을 맡는다', effects: { skill: 3, network: 3, mental: -4, log: '팀장으로 수료 프로젝트를 이끌었다', run: (s, g) => g.flag('sidePortfolio') } },
      { label: '백엔드만 맡는다', effects: { skill: 4, log: 'API 서버를 맡았다' } },
    ],
  },

  // ───── 시스템 (나이·졸업 시점에 엔진이 직접 띄운다) ─────
  {
    id: 'sch_pc', title: '첫 컴퓨터', type: 'choice', tag: 'feat', weight: 0, once: true,
    text: '생일 선물로 컴퓨터가 생겼다.',
    choices: [
      { label: '게임부터 깐다', effects: { mental: 6, log: '첫 컴퓨터에 게임을 깔았다', run: (s, g) => g.count('gameMonths', 6) } },
      { label: '코딩 교실에 등록한다', effects: { skill: 4, log: '컴퓨터로 첫 "Hello World"를 출력했다' } },
      { label: '숙제용으로만 쓴다', effects: { academic: 3, log: '컴퓨터로 숙제를 했다' } },
    ],
  },
  {
    id: 'sch_high', title: '고등학교 진학', type: 'choice', tag: 'feat', weight: 0,
    text: (s) => `어느 고등학교에 갈까? (학업 ${Math.round(ac(s))}, 프로그래밍 ${Math.round(pg(s))})`,
    choices: [
      { label: '일반고', effects: { log: '일반고에 진학했다', run: (s, g) => g.school({ hs: 'general' }) } },
      {
        label: '소프트웨어 특성화고 (프로그래밍 성장 +30%, 학업 성장 -20%)', show: (s) => pg(s) >= 10,
        effects: { skill: 2, log: '소프트웨어 특성화고에 진학했다', run: (s, g) => g.school({ hs: 'vocational' }) },
      },
      {
        label: '과학고에 지원한다', hint: '학업', show: (s) => ac(s) >= 50, check: (s) => sc(ac(s), 65),
        success: { mental: 5, log: '과학고 합격!', run: (s, g) => g.school({ hs: 'science' }) },
        fail: { mental: -6, log: '과학고에 떨어져 일반고에 진학했다', run: (s, g) => g.school({ hs: 'general' }) },
      },
    ],
  },
  {
    id: 'sch_csat', title: '수능 성적표', type: 'choice', tag: 'feat', weight: 0,
    text: (s) => `수능 점수 ${s.school.csat}점. 진로를 정해야 한다.${s.school.csat >= 70 ? ' 인서울 컴공도 노려볼 만하다.' : ''}`,
    choices: [
      { label: '인서울 대학 컴퓨터공학과', show: (s) => s.school.csat >= 70, effects: { mental: 8, log: '인서울 컴퓨터공학과에 합격했다', run: (s, g) => g.enterUniv('seoul', 'cs') } },
      { label: '지방대 컴퓨터공학과', show: (s) => s.school.csat >= 25, effects: { log: '지방대 컴퓨터공학과에 진학했다', run: (s, g) => g.enterUniv('local', 'cs') } },
      {
        label: '해외 대학 CS 학위 (유학비 4000만)', show: (s) => ['rich', 'comfy'].includes(s.family) && ac(s) >= 55,
        effects: { assets: -4000, log: '해외 대학 컴퓨터과학과로 유학을 떠났다', run: (s, g) => g.enterUniv('abroad', 'cs') },
      },
      { label: '다른 학과에 진학한다', show: (s) => s.school.csat >= 25, effects: { log: '컴공이 아닌 학과에 진학했다', run: (s, g) => g.enterUniv(s.school.csat >= 70 ? 'seoul' : 'local', 'other') } },
      { label: '재수한다', show: (s) => !s.school.retook, effects: { mental: -5, log: '재수를 결심했다', run: (s, g) => g.enterStage('retake', 12) } },
      {
        label: '대학 대신 바로 취업 준비', effects: {
          log: '대학 대신 바로 개발자 취업에 도전하기로 했다',
          run: (s, g) => { if (s.school.hs === 'vocational') g.flag('vocational'); g.careerStart('self'); },
        },
      },
      { label: '국비지원 학원에 등록한다 (6개월)', effects: { log: '국비지원 개발자 과정에 등록했다', run: (s, g) => g.enterStage('academy', 6) } },
    ],
  },
  {
    id: 'sch_nonmajor', title: '졸업, 그리고', type: 'choice', tag: 'refactor', weight: 0,
    text: '전공과는 다른 길, 개발자가 되고 싶다. 어떻게 시작할까?',
    choices: [
      { label: '부트캠프 (6개월, 수강료 800만)', effects: { assets: -800, log: '부트캠프에 등록했다', run: (s, g) => g.enterStage('bootcamp', 6) } },
      { label: '국비지원 학원 (6개월, 무료)', effects: { log: '국비지원 학원에 등록했다', run: (s, g) => g.enterStage('academy', 6) } },
      { label: '일단 전공 쪽으로 취업한다 (몇 년 뒤 전향)', effects: { log: '', run: (s, g) => g.enterOtherJob() } },
    ],
  },
  {
    id: 'sch_switch', title: '전향 결심', type: 'choice', tag: 'refactor', weight: 0,
    text: (s) => `${s.prevJob}로 일한 지 ${Math.floor((s.t - s.school.startT) / 12)}년. 이제 정말 개발자가 되고 싶다.`,
    choices: [
      { label: '퇴사하고 개발자 취업을 준비한다', effects: { log: '사표를 내고 개발자로 전향을 시작했다', run: (s, g) => g.careerStart('switch') } },
      { label: '1년만 더 다닌다', effects: { assets: 500, log: '1년만 더 버티기로 했다', run: (s) => { s.school.until = s.t + 12; } } },
    ],
  },
  {
    id: 'sch_field', title: '주력 분야 정하기', type: 'choice', tag: 'feat', weight: 0,
    text: (s) => `어떤 개발자가 될까? ${s.flags.modder || (s.counters.gameMonths || 0) >= 48 ? '(게임을 좋아했다)' : ''}${s.flags.lab ? '(연구실에서 머신러닝을 접했다)' : ''}`,
    choices: [
      { label: '백엔드', effects: { log: '주력 분야: 백엔드', run: (s, g) => g.setField('backend') } },
      { label: '프론트엔드', effects: { log: '주력 분야: 프론트엔드', run: (s, g) => g.setField('frontend') } },
      { label: '모바일', effects: { log: '주력 분야: 모바일', run: (s, g) => g.setField('mobile') } },
      { label: '데이터·AI', effects: { log: '주력 분야: 데이터·AI', run: (s, g) => g.setField('data') } },
      { label: '인프라·DevOps', effects: { log: '주력 분야: 인프라·DevOps', run: (s, g) => g.setField('infra') } },
      { label: '게임 클라이언트', effects: { log: '주력 분야: 게임 클라이언트', run: (s, g) => g.setField('game') } },
    ],
  },
];

export const csatScore = (s) => Math.round(Math.max(0, Math.min(100,
  s.stats.academic * 0.95 + rand(-8, 8) + (s.school.hs === 'science' ? 5 : 0) + (s.flags.olympiad ? 3 : 0) + (s.school.retook ? 4 : 0))));

export { chance };
