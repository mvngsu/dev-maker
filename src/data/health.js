// 질병과 손주: 나이가 들면 병이 생기고, 자녀가 크면 손주가 태어난다.
import { clampP } from '../rules.js';

// hp/mp: 월 건강·멘탈 변화(방치 기준), cost: 약으로 관리할 때 월 의료비(만원), sev: 위험도(상태창 정렬용),
// minAge: 이 나이부터, cure: 적극 치료 성공 확률, cureCost: 치료비(만원)
export const DISEASES = {
  disc: { name: '허리 디스크', hp: -0.3, mp: -0.2, cost: 10, sev: 0.05, minAge: 38, cure: 0.55, cureCost: 1500, desc: '오래 앉아 있으면 다리가 저리다' },
  htn: { name: '고혈압', hp: -0.25, mp: 0, cost: 5, sev: 0.3, minAge: 40, cure: 0, cureCost: 0, desc: '평생 관리하는 병' },
  diabetes: { name: '당뇨', hp: -0.35, mp: -0.1, cost: 12, sev: 0.4, minAge: 42, cure: 0, cureCost: 0, desc: '혈당 관리가 필요하다' },
  cancer: { name: '암', hp: -1.2, mp: -0.6, cost: 60, sev: 2.5, minAge: 45, cure: 0.55, cureCost: 5000, desc: '정밀 검사에서 종양이 발견됐다' },
  joint: { name: '관절염', hp: -0.2, mp: -0.2, cost: 8, sev: 0.05, minAge: 48, cure: 0.6, cureCost: 1200, desc: '무릎이 시큰거린다 (인공관절 수술 가능)' },
  heart: { name: '심장질환', hp: -0.6, mp: -0.2, cost: 25, sev: 1.2, minAge: 50, cure: 0.7, cureCost: 3000, desc: '협심증 진단. 스텐트 시술이 필요할 수 있다' },
  cataract: { name: '백내장', hp: 0, mp: -0.4, cost: 3, sev: 0, minAge: 52, cure: 0.95, cureCost: 300, desc: '눈앞이 뿌옇다 (수술하면 낫는다)' },
  stroke: { name: '뇌졸중 후유증', hp: -0.5, mp: -0.4, cost: 30, sev: 1.0, minAge: 55, cure: 0, cureCost: 0, desc: '재활이 필요하다' },
  dementia: { name: '경도 인지장애', hp: -0.1, mp: -0.5, cost: 20, sev: 0.6, minAge: 65, cure: 0, cureCost: 0, desc: '자꾸 깜빡한다. 진행을 늦추는 게 중요하다' },
};

const newDz = (s) => DISEASES[s.med.newDz];
const kidAge = (s, k) => (s.t - k.birthT) / 12;

export const HEALTH_EVENTS = [
  // 진단 (병이 생기면 엔진이 대기열에 넣는다)
  {
    id: 'el_dx', title: '진단', type: 'choice', tag: 'hotfix', weight: 0,
    cond: (s) => !!(s.med && s.med.newDz),
    text: (s) => `병원에서 ${newDz(s).name} 진단을 받았다. ${newDz(s).desc}.`,
    choices: [
      { label: (s) => `적극적으로 치료한다 (${s.fmt(newDz(s).cureCost)})`, show: (s) => newDz(s).cure > 0,
        check: (s) => clampP(newDz(s).cure + (s.stats.health - 50) * 0.003),
        success: { mental: 6, tag: 'fix', log: '', run: (s, g) => g.treatDz('cure') },
        fail: { mental: -6, log: '', run: (s, g) => g.treatDz('cureFail') } },
      { label: (s) => `약으로 꾸준히 관리한다 (월 ${newDz(s).cost}만)`, effects: { log: '', run: (s, g) => g.treatDz('manage') } },
      { label: '그냥 지켜본다', effects: { mental: -2, log: '', run: (s, g) => g.treatDz('ignore') } },
    ],
  },
  {
    id: 'el_grandkid', title: '손주가 태어났다', type: 'choice', tag: 'release', weight: 1.6, once: true,
    cond: (s) => s.mode !== 'student' && s.kids.some((k) => kidAge(s, k) >= 25),
    text: (s) => `${s.kids[0].name}에게서 연락이 왔다. "아빠(엄마), 할아버지(할머니) 되셨어요!"`,
    choices: [
      { label: '출산 선물로 500만원을 보낸다', effects: { assets: -500, mental: 12, log: '손주가 태어났다. 처음 안아 본 손주가 너무 작았다' } },
      { label: '주말마다 손주를 봐 준다', effects: { mental: 10, health: -2, log: '주말마다 손주를 봐 주기로 했다. 허리는 아프지만 웃음이 늘었다', run: (s, g) => g.flag('grandcare') } },
    ],
  },
];
