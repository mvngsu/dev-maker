// 여생(엔딩 뒤 계속 살기): 은퇴 생활 집중, 노년 질병, 노년 이벤트.
import { statCheck as sc, clampP, pick } from '../rules.js';

// 은퇴 후 집중 (최대 2개). 수치는 매달 변화
export const ELDER_FOCUS = {
  walk: { name: '산책·운동', desc: '건강↑ 질병 위험↓', health: 0.6, mental: 0.2 },
  checkup: { name: '정기 검진', desc: '병을 일찍 발견, 치료 성공률↑ (월 10만)', health: 0.1 },
  family: { name: '가족과 시간', desc: '멘탈↑ 손주·배우자 이벤트', mental: 0.8 },
  hobby: { name: '취미 코딩', desc: '실력 유지, 치매 위험↓', mental: 0.4, skill: 0.15 },
  travel: { name: '여행', desc: '멘탈↑↑ (월 80만)', mental: 1.2, health: -0.1 },
  volunteer: { name: '봉사·멘토링', desc: '멘탈↑ 인맥↑', mental: 0.5, network: 0.3 },
};

// 노년 질병. hp/mp: 월 건강·멘탈 변화(방치 기준), cost: 관리 시 월 의료비(만원), sev: 사망 위험 가중치,
// minAge: 이 나이부터, cure: 적극 치료 성공 확률, cureCost: 치료비(만원)
export const DISEASES = {
  htn: { name: '고혈압', hp: -0.25, mp: 0, cost: 5, sev: 0.3, minAge: 50, cure: 0, cureCost: 0, desc: '평생 관리하는 병' },
  diabetes: { name: '당뇨', hp: -0.35, mp: -0.1, cost: 12, sev: 0.4, minAge: 50, cure: 0, cureCost: 0, desc: '혈당 관리가 필요하다' },
  joint: { name: '관절염', hp: -0.2, mp: -0.2, cost: 8, sev: 0.05, minAge: 55, cure: 0.6, cureCost: 1200, desc: '무릎이 시큰거린다 (인공관절 수술 가능)' },
  cataract: { name: '백내장', hp: 0, mp: -0.4, cost: 3, sev: 0, minAge: 58, cure: 0.95, cureCost: 300, desc: '눈앞이 뿌옇다 (수술하면 낫는다)' },
  disc: { name: '척추관 협착증', hp: -0.3, mp: -0.2, cost: 10, sev: 0.05, minAge: 58, cure: 0.55, cureCost: 1500, desc: '오래 앉아 있으면 다리가 저리다' },
  heart: { name: '심장질환', hp: -0.6, mp: -0.2, cost: 25, sev: 1.2, minAge: 60, cure: 0.7, cureCost: 3000, desc: '협심증 진단. 스텐트 시술이 필요할 수 있다' },
  stroke: { name: '뇌졸중 후유증', hp: -0.5, mp: -0.4, cost: 30, sev: 1.0, minAge: 65, cure: 0, cureCost: 0, desc: '재활이 필요하다' },
  cancer: { name: '암', hp: -1.2, mp: -0.6, cost: 60, sev: 2.5, minAge: 60, cure: 0.55, cureCost: 5000, desc: '정밀 검사에서 종양이 발견됐다' },
  dementia: { name: '경도 인지장애', hp: -0.1, mp: -0.5, cost: 20, sev: 0.6, minAge: 70, cure: 0, cureCost: 0, desc: '자꾸 깜빡한다. 진행을 늦추는 게 중요하다' },
};

const R = (s) => s.mode === 'retired';
const dz = (s) => (s.elder && s.elder.dz) || [];
const hasDz = (s, id) => dz(s).some((d) => d.id === id);
const married = (s) => s.love && s.love.status === 'married';

export const ELDER_EVENTS = [
  // ───── 진단 (질병이 생기면 엔진이 대기열에 넣는다) ─────
  {
    id: 'el_dx', title: '진단', type: 'choice', tag: 'hotfix', weight: 0, elder: true,
    text: (s) => { const D = DISEASES[s.elder.newDz]; return `병원에서 ${D.name} 진단을 받았다. ${D.desc}.${s.focus.includes('checkup') ? ' 정기 검진 덕분에 일찍 발견했다.' : ''}`; },
    choices: [
      { label: (s) => `적극적으로 치료한다 (${s.fmt(DISEASES[s.elder.newDz].cureCost)})`, show: (s) => DISEASES[s.elder.newDz].cure > 0,
        check: (s) => clampP(DISEASES[s.elder.newDz].cure + (s.focus.includes('checkup') ? 0.12 : 0) + (s.stats.health - 50) * 0.003),
        success: { mental: 6, tag: 'fix', log: '', run: (s, g) => g.elderTreat('cure') },
        fail: { mental: -6, log: '', run: (s, g) => g.elderTreat('cureFail') } },
      { label: (s) => `약으로 꾸준히 관리한다 (월 ${DISEASES[s.elder.newDz].cost}만)`, effects: { log: '', run: (s, g) => g.elderTreat('manage') } },
      { label: '그냥 지켜본다', effects: { mental: -2, log: '', run: (s, g) => g.elderTreat('ignore') } },
    ],
  },
  // ───── 노년의 일상 ─────
  {
    id: 'el_grandkid', title: '손주가 태어났다', type: 'choice', tag: 'release', weight: 1.6, once: true, elder: true,
    cond: (s) => R(s) && s.kids.length > 0 && s.age >= 58,
    text: (s) => `${s.kids[0].name}에게서 연락이 왔다. "아빠(엄마), 할아버지(할머니) 되셨어요!"`,
    choices: [
      { label: '출산 선물로 500만원을 보낸다', effects: { assets: -500, mental: 12, log: '손주가 태어났다. 처음 안아 본 손주가 너무 작았다' } },
      { label: '매주 손주를 봐 준다', effects: { mental: 10, health: -2, log: '손주 육아를 돕기로 했다. 허리는 아프지만 웃음이 늘었다', run: (s, g) => g.flag('grandcare') } },
    ],
  },
  {
    id: 'el_teach', title: '손주에게 코딩을', type: 'choice', tag: 'feat', weight: 1.1, once: true, elder: true,
    cond: (s) => R(s) && s.done.includes('el_grandkid') && s.age >= 64,
    text: '손주가 할아버지(할머니) 노트북을 신기하게 쳐다본다.',
    choices: [
      { label: '스크래치부터 같이 해 본다', effects: { mental: 8, log: '손주가 첫 게임을 만들었다. "내가 개발자 2대째야!"' } },
      { label: '"이건 하지 마라" 하고 덮는다', effects: { mental: -1, log: '노트북을 덮었다. 그래도 손주는 몰래 열어 봤다' } },
    ],
  },
  {
    id: 'el_advisor', title: '자문 요청', type: 'choice', tag: 'feat', weight: 1.2, cooldown: 84, elder: true,
    cond: (s) => R(s) && s.age < 75 && s.stats.skill >= 40,
    text: '옛 회사 후배가 연락했다. 오래된 시스템을 아는 사람이 이제 아무도 없다고 한다.',
    choices: [
      { label: '3개월 자문을 맡는다 (자문료 1,500만)', effects: { assets: 1500, mental: 4, health: -2, log: '레거시 시스템 자문을 맡았다. 내가 짠 코드가 아직 돌고 있었다' } },
      { label: '문서로만 정리해 준다', effects: { mental: 3, network: 2, log: '인수인계 문서를 써 줬다. 20년 만의 인수인계다' } },
      { label: '정중히 거절한다', effects: { mental: 1, log: '"이제 너희 시대다"' } },
    ],
  },
  {
    id: 'el_youtube', title: '할아버지 개발자 채널', type: 'choice', tag: 'feat', weight: 0.8, once: true, elder: true,
    cond: (s) => R(s) && s.age < 80,
    text: '"요즘 개발자들한테 옛날이야기를 들려주면 어떨까?" 손주가 유튜브 채널을 만들어 줬다.',
    choices: [
      { label: '"라떼는 말이야" 시리즈를 올린다', check: (s) => sc(s.stats.comm, 45),
        success: { mental: 10, network: 5, assets: 600, log: '영상이 떡상했다. "개발 할아버지" 구독자 10만', run: (s, g) => g.flag('elderYoutuber') },
        fail: { mental: -2, log: '조회수 37. 그중 30은 가족이다' } },
      { label: '부끄럽다', effects: { log: '채널은 그대로 비어 있다' } },
    ],
  },
  {
    id: 'el_phishing', title: '수상한 전화', type: 'choice', tag: 'hotfix', weight: 1, cooldown: 96, elder: true,
    cond: (s) => R(s) && s.assets > 3000,
    text: '"아드님(따님)이 사고를 당했습니다. 지금 바로 합의금을 보내 주셔야…"',
    choices: [
      { label: '일단 끊고 가족에게 전화한다', check: (s) => clampP(0.92 - (hasDz(s, 'dementia') ? 0.35 : 0)),
        success: { mental: 2, log: '보이스피싱이었다. 개발자 촉이 아직 살아 있다' },
        fail: { mental: -12, log: '', run: (s, g) => g.apply({ assets: -Math.min(3000, Math.round(s.assets * 0.1)) }) } },
      { label: '급하게 돈을 보낸다', effects: { mental: -15, log: '보이스피싱이었다…', run: (s, g) => g.apply({ assets: -Math.min(5000, Math.round(s.assets * 0.2)) }) } },
    ],
  },
  {
    id: 'el_reunion', title: '동창회', type: 'choice', tag: 'chore', weight: 0.9, cooldown: 96, elder: true,
    cond: (s) => R(s),
    text: '40년 만의 동창회 연락이 왔다.',
    choices: [
      { label: '간다', effects: { mental: 6, network: 3, assets: -30, log: '다들 늙었다. 그런데 웃는 얼굴은 그대로였다' } },
      { label: '단톡방에만 인사한다', effects: { mental: 1, log: '"다들 건강해라"' } },
    ],
  },
  {
    id: 'el_farewell', title: '친구의 부고', type: 'auto', tag: 'revert', weight: 0.7, cooldown: 96, elder: true,
    cond: (s) => R(s) && s.age >= 66,
    text: '첫 회사 입사 동기의 부고를 받았다. 같이 밤새 장애를 막던 사람이었다.',
    effects: { mental: -10 },
  },
  {
    id: 'el_garden', title: '텃밭', type: 'choice', tag: 'chore', weight: 0.9, once: true, elder: true,
    cond: (s) => R(s),
    text: '주말농장 분양 공고를 봤다.',
    choices: [
      { label: '상추부터 키워 본다 (연 30만)', effects: { assets: -30, health: 4, mental: 5, log: '텃밭을 분양받았다. 상추가 잘 자란다', run: (s, g) => g.addMod('healthPerMonth', 0.1, 9999, { tag: 'garden' }) } },
      { label: '스마트팜 자동화부터 만든다', effects: { mental: 6, skill: 1, log: '라즈베리파이로 물 주기를 자동화했다. 상추보다 센서가 많다', run: (s, g) => g.addMod('healthPerMonth', 0.1, 9999, { tag: 'garden' }) } },
    ],
  },
  {
    id: 'el_memoir', title: '자서전', type: 'choice', tag: 'feat', weight: 0.8, once: true, elder: true,
    cond: (s) => R(s) && s.age >= 65,
    text: '지나온 커리어를 글로 남겨 볼까.',
    choices: [
      { label: '「git log --reverse」를 출간한다', check: (s) => sc(s.stats.comm * 0.5 + s.stats.skill * 0.5, 45),
        success: { mental: 12, assets: 800, log: '자서전이 IT 분야 베스트셀러가 됐다', run: (s, g) => g.flag('memoir') },
        fail: { mental: 4, log: '자서전을 냈다. 가족과 옛 동료들이 한 권씩 샀다', run: (s, g) => g.flag('memoir') } },
      { label: '블로그에 조금씩 쓴다', effects: { mental: 4, log: '블로그에 옛날이야기를 연재하기 시작했다' } },
    ],
  },
  {
    id: 'el_will', title: '유언장', type: 'choice', tag: 'chore', weight: 0.8, once: true, elder: true,
    cond: (s) => R(s) && s.age >= 70,
    text: '변호사가 유언장을 미리 써 두는 게 좋겠다고 한다.',
    choices: [
      { label: '자녀들에게 고루 나눈다', show: (s) => s.kids.length > 0, effects: { mental: 4, log: '유언장을 써 뒀다. 마음이 가벼워졌다', run: (s, g) => g.flag('will') } },
      { label: '절반은 장학재단에 기부한다', show: (s) => s.assets >= 10000, effects: { mental: 8, network: 4, log: '후배 개발자들을 위한 장학재단에 기부하기로 했다', run: (s, g) => { g.flag('will'); g.flag('donor'); } } },
      { label: '아직 이르다', effects: { log: '유언장은 다음으로 미뤘다' } },
    ],
  },
  {
    id: 'el_fall', title: '낙상', type: 'choice', tag: 'hotfix', weight: 0.8, cooldown: 72, elder: true,
    cond: (s) => R(s) && s.age >= 70,
    text: '욕실에서 미끄러져 넘어졌다.',
    choices: [
      { label: '바로 병원에 간다 (200만)', effects: { assets: -200, health: -4, log: '골절은 아니었다. 욕실에 손잡이를 달았다' } },
      { label: '괜찮다고 버틴다', check: (s) => clampP(0.45 + (s.focus.includes('walk') ? 0.2 : 0)),
        success: { health: -2, log: '며칠 쉬니 나았다' },
        fail: { health: -15, mental: -6, log: '고관절 골절이었다. 오래 입원했다', run: (s, g) => g.apply({ assets: -800 }) } },
    ],
  },
  {
    id: 'el_couple_trip', title: '둘만의 여행', type: 'choice', tag: 'feat', weight: 1, cooldown: 72, elder: true,
    cond: (s) => R(s) && married(s) && s.age < 82,
    text: (s) => `${s.love.partner}가 여행 책자를 내밀었다. "우리 아직 못 가 본 데 많잖아."`,
    choices: [
      { label: '크루즈 세계 일주 (3,000만)', show: (s) => s.assets >= 8000, effects: { assets: -3000, mental: 15, log: '크루즈를 타고 세계를 돌았다', run: (s, g) => g.affection(12) } },
      { label: '제주도 한 달 살기 (400만)', effects: { assets: -400, mental: 9, health: 2, log: '제주도에서 한 달을 살았다', run: (s, g) => g.affection(8) } },
      { label: '"집이 최고야"', effects: { log: '여행은 다음으로 미뤘다', run: (s, g) => g.affection(-4) } },
    ],
  },
  {
    id: 'el_widow', title: '이별', type: 'auto', tag: 'revert', weight: 0.5, once: true, elder: true,
    cond: (s) => R(s) && married(s) && s.age >= 72,
    text: (s) => `${s.love.partner}가 먼저 떠났다. 마지막까지 손을 잡고 있었다.`,
    effects: { mental: -30, run: (s, g) => { s.love.status = 'single'; s.flags.married = false; g.flag('widowed', s.t); g.addMod('mentalPerMonth', -0.4, 24, { tag: 'grief' }); } },
  },
  {
    id: 'el_oss', title: '오래된 내 오픈소스', type: 'choice', tag: 'feat', weight: 0.7, once: true, elder: true,
    cond: (s) => R(s) && (s.counters.oss || 0) >= 1,
    text: '30년 전에 만든 라이브러리에 이슈가 올라왔다. "아직도 이거 쓰는 회사 많아요. 메인테이너 계세요?"',
    choices: [
      { label: '마지막 릴리스를 낸다', effects: { mental: 8, skill: 1, commits: 50, log: 'v9.9.9 — 마지막 릴리스를 냈다. 스타가 1만 개를 넘었다' } },
      { label: '젊은 메인테이너에게 넘긴다', effects: { mental: 6, network: 3, log: '저장소를 젊은 개발자에게 넘겼다' } },
    ],
  },
];
