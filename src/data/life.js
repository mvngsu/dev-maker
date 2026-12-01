// 삶: 집, 연애·결혼·육아, 대학 생활, 군대.
// 이벤트 형식은 events.js와 같다. student: true 는 학생 시절(대학·군대 포함) 풀에서만 뽑힌다.
import { statCheck as sc, clampP, pick } from '../rules.js';

// ───── 집 ─────
// kind: parents(부모님 집) rent(월세) jeonse(전세) own(매매)
// loanRatio: 전세대출·주택담보대출로 빌릴 수 있는 비율
export const HOMES = [
  { id: 'parents', name: '부모님 집', kind: 'parents', cost: 0, monthly: 0, mental: 1.0,
    buffs: ['월세 없음', '취준 중 생활비 0', '엄마 밥: 건강 +0.1/월'],
    debuffs: ['28세부터 독립 압박: 멘탈 -0.15/월', '고백 성공 가능성↓', '결혼 후 함께 살면 멘탈 -0.6/월'] },
  { id: 'oneroom', name: '월세 원룸', kind: 'rent', cost: 1000, monthly: 60, mental: 1.03, buffs: ['독립! 멘탈 회복 +3%'], debuffs: ['월세 60만'] },
  { id: 'officetel', name: '전세 오피스텔', kind: 'jeonse', cost: 18000, monthly: 15, loanRatio: 0.8, mental: 1.06, buffs: ['멘탈 회복 +6%', '전세대출 80% 가능 (월 이자 0.3%)'], debuffs: ['보증금 1억 8천'] },
  { id: 'villa', name: '전세 투룸 빌라', kind: 'jeonse', cost: 28000, monthly: 20, loanRatio: 0.8, mental: 1.08, family: true, buffs: ['멘탈 회복 +8%', '신혼집으로 충분'], debuffs: ['보증금 2억 8천'] },
  { id: 'apt_s', name: '소형 아파트 (매매)', kind: 'own', cost: 50000, monthly: 25, loanRatio: 0.6, mental: 1.15, family: true, buffs: ['멘탈 회복 +15%', '집값 변동 (자산)', '주택담보대출 60%'], debuffs: ['대출 원리금 상환'] },
  { id: 'apt_l', name: '넓은 아파트 (매매)', kind: 'own', cost: 120000, monthly: 45, loanRatio: 0.5, mental: 1.22, family: true, buffs: ['멘탈 회복 +22%', '아이 키우기 좋다'], debuffs: ['대출 원리금 상환'] },
  { id: 'penthouse', name: '한남동 펜트하우스 (매매)', kind: 'own', cost: 500000, monthly: 300, loanRatio: 0.4, mental: 1.35, family: true, buffs: ['멘탈 회복 +35%', '한강이 내려다보이는 테라스', '집값 변동 (자산)', '주택담보대출 40%'], debuffs: ['관리비 월 300만', '대출 원리금 상환'] },
];
export const homeOf = (id) => HOMES.find((h) => h.id === id) || HOMES[0];

const NAMES = ['지수', '민지', '서현', '하린', '유나', '수빈', '예린', '도현', '준호', '태민', '시윤', '민재', '은우', '하준', '서진', '나연'];
export const randomPartner = () => pick(NAMES);
export const KID_NAMES = ['콩이', '별이', '하늘', '봄', '다온', '이안', '로아', '시우', '아린', '도윤'];

const L = (s) => s.love;
const single = (s) => L(s).status === 'single';
const dating = (s) => L(s).status === 'dating';
const married = (s) => L(s).status === 'married';
const notStudent = (s) => s.mode !== 'student';
const st = (s) => s.stats;
const uni = (s) => s.mode === 'student' && s.school.stage === 'univ';
const mil = (s) => s.mode === 'student' && s.school.stage === 'military';

// 고백 성공 가능성
export function confessChance(s, bonus = 0) {
  let p = 0.3 + (st(s).comm - 40) * 0.006 + (st(s).mental - 50) * 0.003 + (st(s).health - 50) * 0.002 + bonus;
  if (s.home.id === 'parents' && s.age >= 28) p -= 0.1;
  if (s.assets >= 5000) p += 0.05;
  return clampP(p);
}

const crushChoices = [
  { label: '고백한다', hint: '소통', check: (s) => confessChance(s, L(s).crushBonus || 0),
    success: { mental: 12, tag: 'feat', log: '', run: (s, g) => g.startDating() },
    fail: { mental: -8, log: '고백했다가 차였다. "좋은 사람이지만…"', run: (s) => { L(s).status = 'single'; L(s).crushBonus = 0; } } },
  { label: '천천히 친해진다', effects: { comm: 1, log: '조금씩 가까워지기로 했다', run: (s, g) => { L(s).status = 'crush'; L(s).crushBonus = (L(s).crushBonus || 0) + 0.15; g.schedule('love_confess', 3); } } },
  { label: '마음을 접는다', effects: { mental: -2, log: '마음을 접었다', run: (s) => { L(s).status = 'single'; L(s).crushBonus = 0; } } },
];
const confessChoices = [
  { label: '이번엔 고백한다', hint: '소통', check: (s) => confessChance(s, L(s).crushBonus || 0),
    success: { mental: 12, tag: 'feat', log: '', run: (s, g) => g.startDating() },
    fail: { mental: -8, log: '용기를 냈지만 친구로 남자는 답을 들었다', run: (s) => { L(s).status = 'single'; L(s).crushBonus = 0; } } },
  { label: '조금만 더 친해진다', effects: { log: '고백을 조금 미뤘다', run: (s, g) => { L(s).crushBonus = (L(s).crushBonus || 0) + 0.1; g.schedule('love_confess', 3); } } },
  { label: '친구로 남는다', effects: { network: 2, log: '좋은 친구로 남기로 했다', run: (s) => { L(s).status = 'single'; L(s).crushBonus = 0; } } },
];

export const LIFE_EVENTS = [
  // ───── 연애 ─────
  {
    id: 'love_crush', title: '좋아하는 사람이 생겼다', type: 'choice', tag: 'feat', weight: (s) => (s.age < 36 ? 5.5 : 3), cooldown: 4,
    cond: (s) => notStudent(s) && single(s) && s.age >= 20 && s.age <= 48,
    pre: (s) => { L(s).partner = randomPartner(); },
    text: (s) => `${L(s).partner}에게 자꾸 눈이 간다. ${pick(['스터디에서', '회사 동호회에서', '친구 결혼식에서', '소개팅에서', '헬스장에서'])} 만났다.`,
    choices: crushChoices,
  },
  {
    id: 'love_crush_campus', title: '캠퍼스의 그 사람', type: 'choice', tag: 'feat', weight: 3, student: true,
    cond: (s) => uni(s) && single(s),
    pre: (s) => { L(s).partner = randomPartner(); },
    text: (s) => `같은 수업을 듣는 ${L(s).partner}와 자꾸 눈이 마주친다.`,
    choices: crushChoices,
  },
  { id: 'love_confess', title: '고백할까?', type: 'choice', tag: 'feat', weight: 0, cond: (s) => L(s).status === 'crush', text: (s) => `${L(s).partner}와 꽤 가까워졌다. 오늘따라 분위기가 좋다.`, choices: confessChoices },
  {
    id: 'love_anniv', title: '기념일', type: 'choice', tag: 'chore', weight: 0, cond: (s) => notStudent(s) && (dating(s) || married(s)),
    text: (s) => {
      const y = Math.max(1, Math.round((s.t - L(s).since) / 12));
      if (married(s)) return s.age >= 45 ? `결혼 ${y}주년. ${L(s).partner}와 함께한 시간이 혼자였던 시간보다 길어졌다.` : `결혼 ${y}주년이 다가온다.`;
      return s.age < 30 ? `${L(s).partner}와 사귄 지 ${y}주년! 뭘 해 줄까?` : `${L(s).partner}와 만난 지 ${y}년. 기념일이 다가온다.`;
    },
    choices: [
      { label: '커플링을 맞춘다 (40만원)', show: (s) => dating(s) && s.age < 30 && !s.flags.coupleRing, effects: { assets: -40, mental: 4, log: '커플링을 맞췄다. 자꾸 손을 보게 된다', run: (s, g) => { g.affection(10); g.flag('coupleRing'); } } },
      { label: '근사한 레스토랑을 예약한다 (50만원)', show: (s) => s.age < 45, effects: { assets: -50, log: '레스토랑에서 기념일을 보냈다', run: (s, g) => g.affection(8) } },
      { label: '호캉스를 간다 (90만원)', show: (s) => s.age >= 28 && s.assets >= 500, effects: { assets: -90, mental: 6, log: '호텔에서 1박을 하며 기념일을 보냈다', run: (s, g) => g.affection(10) } },
      { label: '처음 만난 곳에 다시 가 본다', show: (s) => s.age >= 38, effects: { mental: 5, log: '처음 만났던 곳에 둘이 다시 갔다', run: (s, g) => g.affection(9) } },
      { label: '아이를 맡기고 둘만 외식한다 (30만원)', show: (s) => married(s) && s.kids.length > 0, effects: { assets: -30, mental: 6, log: '오랜만에 둘만 저녁을 먹었다', run: (s, g) => g.affection(9) } },
      { label: '직접 만든 앱을 선물한다', show: (s) => st(s).coding >= 30, effects: { coding: 1, log: '우리 둘만 쓰는 앱을 만들어 선물했다', run: (s, g) => g.affection(12) } },
      { label: '손편지를 쓴다', effects: { comm: 1, log: '손편지를 썼다', run: (s, g) => g.affection(6) } },
      { label: '야근 때문에 깜빡했다', effects: { mental: -3, log: '기념일을 깜빡했다…', run: (s, g) => { g.affection(-12); g.count('forgotAnniv'); } } },
    ],
  },
  {
    id: 'love_fight', title: '다툼', type: 'choice', tag: 'hotfix', weight: (s) => 1.2 * (1 + 0.4 * (s.counters.forgotAnniv || 0)), cond: (s) => notStudent(s) && (dating(s) || married(s)),
    text: (s) => `${L(s).partner}와 ${pick(['연락 문제로', '주말 약속 때문에', '돈 문제로', '집안일 때문에'])} 크게 다퉜다.`,
    choices: [
      { label: '먼저 사과한다', effects: { mental: -2, log: '먼저 사과했다', run: (s, g) => g.affection(3) } },
      { label: '차분히 대화한다', hint: '소통', check: (s) => sc(st(s).comm, 45, Math.min(0.2, 0.07 * (s.counters.talkedOut || 0))), why: (s) => [(s.counters.talkedOut || 0) && '대화로 푼 경험', (s.counters.forgotAnniv || 0) && '기념일을 잊은 적 있음'].filter(Boolean),
        success: { comm: 1, log: '대화로 잘 풀었다', run: (s, g) => { g.affection(6); g.count('talkedOut'); } },
        fail: { mental: -4, log: '대화가 또 싸움이 됐다', run: (s, g) => g.affection(-6) } },
      { label: '냉전에 들어간다', effects: { mental: -4, log: '일주일째 말을 안 한다', run: (s, g) => g.affection(-10) } },
    ],
  },
  {
    id: 'love_parents', title: '부모님께 인사', type: 'choice', tag: 'feat', weight: 1.5, once: true,
    cond: (s) => notStudent(s) && dating(s) && s.t - L(s).since >= 6,
    text: (s) => `${L(s).partner}의 부모님을 뵙기로 했다.`,
    choices: [
      { label: '정장을 입고 간다', hint: '소통', check: (s) => sc(st(s).comm * 0.6 + (s.mode === 'employed' ? 60 : 30) * 0.4, 40),
        success: { mental: 5, log: '"믿음직하네" — 합격점을 받았다', run: (s, g) => { g.affection(8); g.flag('approved'); } },
        fail: { mental: -5, log: '"무슨 일 하신다고요?" 분위기가 싸했다', run: (s, g) => g.affection(-3) } },
      { label: '아직 이르다고 미룬다', effects: { log: '인사는 다음으로 미뤘다', run: (s, g) => g.affection(-4) } },
    ],
  },
  {
    id: 'love_propose', title: '프러포즈할까?', type: 'choice', tag: 'feat', weight: 0,
    cond: (s) => notStudent(s) && dating(s) && s.t - L(s).since >= 12 && L(s).affection >= 48 && s.t - (L(s).proposeT ?? -99) >= 12,
    pre: (s) => { L(s).proposeT = s.t; },
    text: (s) => `${L(s).partner}와 만난 지 ${Math.floor((s.t - L(s).since) / 12) || 1}년. 반지를 살까 고민된다.`,
    choices: [
      { label: '프러포즈한다', check: (s) => clampP(0.25 + (L(s).affection - 50) * 0.015 + (s.flags.approved ? 0.1 : 0) + (s.assets >= 3000 ? 0.05 : 0) - 0.05 * (s.counters.forgotAnniv || 0)),
        why: (s) => [s.flags.approved && '부모님께 합격점', (s.counters.forgotAnniv || 0) && `기념일 깜빡 ${s.counters.forgotAnniv}회`].filter(Boolean),
        success: { mental: 15, tag: 'release', log: '"응!" 프러포즈 성공', run: (s, g) => g.queue('love_wedding') },
        fail: { mental: -10, log: '"아직은 잘 모르겠어"', run: (s, g) => g.affection(-15) } },
      { label: '조금 더 만나 본다', effects: { log: '프러포즈는 다음으로 미뤘다' } },
    ],
  },
  {
    id: 'love_wedding', title: '결혼식', type: 'choice', tag: 'release', weight: 0,
    text: (s) => `${L(s).partner}와 결혼한다! 결혼식 규모를 정해야 한다. (자산 ${s.fmt(s.assets)})`,
    choices: [
      { label: '스몰웨딩 (1,000만원)', effects: { assets: -1000, mental: 6, log: '가까운 사람들만 모시고 결혼했다', run: (s, g) => g.marry('small') } },
      { label: '일반 예식 (3,000만원)', effects: { assets: -3000, mental: 8, network: 3, log: '예식장에서 결혼했다', run: (s, g) => g.marry('normal') } },
      { label: '호텔 웨딩 (7,000만원)', show: (s) => s.assets >= 5000, effects: { assets: -7000, mental: 12, network: 5, log: '호텔에서 성대하게 결혼했다', run: (s, g) => g.marry('hotel') } },
    ],
  },

  // ───── 나이대별 연애·부부 이벤트 ─────
  // 20대 연애
  {
    id: 'lv_trip', title: '첫 커플 여행', type: 'choice', tag: 'feat', weight: 1.4, once: true,
    cond: (s) => notStudent(s) && dating(s) && s.age < 30 && s.t - L(s).since >= 3,
    text: (s) => `${L(s).partner}가 여행 사진을 보여 주며 묻는다. "우리도 어디 가 볼래?"`,
    choices: [
      { label: '제주도 2박 3일 (100만원)', effects: { assets: -100, mental: 8, log: '제주도에서 렌터카를 빌려 해안도로를 달렸다', run: (s, g) => g.affection(10) } },
      { label: '기차 타고 당일치기 (20만원)', effects: { assets: -20, mental: 5, health: 1, log: '기차를 타고 바다를 보고 왔다', run: (s, g) => g.affection(6) } },
      { label: '마감이 있어서 다음에…', effects: { log: '여행을 다음으로 미뤘다', run: (s, g) => g.affection(-5) } },
    ],
  },
  {
    id: 'lv_date_young', title: '주말 데이트', type: 'choice', tag: 'chore', weight: 1.2, cooldown: 14,
    cond: (s) => notStudent(s) && dating(s) && s.age < 30,
    text: (s) => `${L(s).partner}: "이번 주말에 뭐 할까?"`,
    choices: [
      { label: '놀이공원에서 교복 데이트', effects: { assets: -15, mental: 6, log: '교복을 빌려 입고 놀이공원에 갔다', run: (s, g) => g.affection(7) } },
      { label: '한강에서 치킨', effects: { assets: -5, mental: 4, log: '한강에서 치킨을 먹으며 노을을 봤다', run: (s, g) => g.affection(5) } },
      { label: '같이 PC방에서 게임', effects: { mental: 3, log: '둘이 PC방에서 듀오를 했다', run: (s, g) => g.affection(s.stats.coding > 30 ? 4 : 2) } },
    ],
  },
  {
    id: 'lv_teach', title: '나도 코딩 배워 볼래', type: 'choice', tag: 'feat', weight: 0.9, once: true,
    cond: (s) => notStudent(s) && dating(s) && s.age < 33,
    text: (s) => `${L(s).partner}가 개발에 관심이 생겼다며 가르쳐 달란다.`,
    choices: [
      { label: '주말마다 과외해 준다', hint: '소통', check: (s) => sc(st(s).comm, 40),
        success: { comm: 2, mental: 4, log: '연인이 첫 웹페이지를 만들었다. 둘 다 신났다', run: (s, g) => g.affection(10) },
        fail: { mental: -3, log: '"왜 그것도 몰라?" 한마디에 분위기가 얼어붙었다', run: (s, g) => g.affection(-6) } },
      { label: '좋은 강의를 추천해 준다', effects: { log: '무료 강의 목록을 보내 줬다', run: (s, g) => g.affection(2) } },
    ],
  },
  {
    id: 'lv_jealous', title: '질투', type: 'choice', tag: 'hotfix', weight: 0.8, cooldown: 24,
    cond: (s) => notStudent(s) && dating(s) && s.age < 32,
    text: (s) => `회사 동기와 메신저를 주고받는 걸 본 ${L(s).partner}가 서운해한다.`,
    choices: [
      { label: '동기를 소개해 준다', effects: { network: 1, log: '셋이 밥을 먹었다. 오해가 풀렸다', run: (s, g) => g.affection(4) } },
      { label: '"별것도 아닌데" 하고 넘긴다', effects: { log: '대화가 거기서 끊겼다', run: (s, g) => g.affection(-7) } },
    ],
  },
  // 30대 연애
  {
    id: 'lv_reality', title: '현실 이야기', type: 'choice', tag: 'chore', weight: 1.2, once: true,
    cond: (s) => notStudent(s) && dating(s) && s.age >= 29 && s.age < 42 && s.t - L(s).since >= 8,
    text: (s) => `${L(s).partner}가 조심스럽게 묻는다. "우리 나중에 집은 어떻게 하지?" (자산 ${s.fmt(s.assets)})`,
    choices: [
      { label: '내 재정 상황을 솔직하게 보여 준다', check: (s) => clampP(0.45 + Math.min(0.4, Math.max(0, s.assets) / 20000)),
        success: { mental: 4, log: '같이 엑셀을 열고 계획을 짰다. 든든하다고 했다', run: (s, g) => g.affection(8) },
        fail: { mental: -4, log: '통장 잔고를 보고 둘 다 말이 없어졌다', run: (s, g) => g.affection(-4) } },
      { label: '"어떻게든 되겠지"', effects: { log: '대답을 얼버무렸다', run: (s, g) => g.affection(-5) } },
    ],
  },
  {
    id: 'lv_cohabit', title: '같이 살까?', type: 'choice', tag: 'feat', weight: 0.8, once: true,
    cond: (s) => notStudent(s) && dating(s) && s.age >= 28 && s.home.id !== 'parents' && s.t - L(s).since >= 12,
    text: (s) => `${L(s).partner}: "월세도 아깝고… 우리 같이 살아 볼래?"`,
    choices: [
      { label: '같이 산다', effects: { assets: 300, mental: 5, log: '연인과 같이 살기 시작했다. 생활비가 줄었다', run: (s, g) => g.affection(8) } },
      { label: '결혼하고 같이 살자', effects: { log: '"그럼 빨리 결혼하자"는 말이 돌아왔다', run: (s, g) => g.affection(3) } },
    ],
  },
  {
    id: 'lv_late', title: '늦게 찾아온 인연', type: 'choice', tag: 'chore', weight: 1, once: true,
    cond: (s) => notStudent(s) && dating(s) && s.age >= 40,
    text: (s) => `${L(s).partner}와 서로의 지난 시간을 이야기했다. 둘 다 서두르고 싶지 않다.`,
    choices: [
      { label: '천천히, 우리 속도로 간다', effects: { mental: 6, log: '조급해하지 않기로 했다', run: (s, g) => g.affection(8) } },
      { label: '가족들에게 먼저 소개한다', effects: { network: 1, log: '가족 모임에 함께 갔다', run: (s, g) => { g.affection(5); g.flag('approved'); } } },
    ],
  },
  // 신혼
  {
    id: 'mr_chores', title: '신혼의 집안일', type: 'choice', tag: 'chore', weight: 1.5, once: true,
    cond: (s) => married(s) && s.t - L(s).since <= 24,
    text: '설거지는 누가 하지? 신혼집에서 첫 번째 회의가 열렸다.',
    choices: [
      { label: '요일별 당번표를 만든다', effects: { log: '냉장고에 당번표를 붙였다', run: (s, g) => g.affection(5) } },
      { label: '식기세척기·로봇청소기를 산다 (200만원)', effects: { assets: -200, mental: 5, log: '가전이 집안일을 해 준다. 평화가 찾아왔다', run: (s, g) => g.affection(7) } },
      { label: '내가 다 한다', effects: { mental: -4, health: -1, log: '혼자 다 하기로 했다. 고맙다는 말을 들었다', run: (s, g) => g.affection(6) } },
    ],
  },
  {
    id: 'mr_holiday', title: '명절은 어디서?', type: 'choice', tag: 'chore', weight: 1, cooldown: 24,
    cond: (s) => married(s) && s.age < 50,
    text: '이번 명절, 양가 어디부터 갈지 정해야 한다.',
    choices: [
      { label: '번갈아 가기로 한다', effects: { log: '올해는 처가·시댁 순서를 바꿨다', run: (s, g) => g.affection(4) } },
      { label: '둘이 여행을 간다 (80만원)', effects: { assets: -80, mental: 6, log: '명절에 둘이 해외여행을 갔다. 양가 단톡방이 조용하다', run: (s, g) => g.affection(5) } },
      { label: '우리 집부터 간다', effects: { mental: 1, log: '우리 집부터 갔다. 돌아오는 차 안이 조용했다', run: (s, g) => g.affection(-6) } },
    ],
  },
  {
    id: 'mr_career', title: '배우자의 도전', type: 'choice', tag: 'feat', weight: 0.8, once: true,
    cond: (s) => married(s) && s.age >= 30 && s.age < 48,
    text: (s) => `${L(s).partner}가 회사를 그만두고 대학원에 가고 싶다고 한다. 2년 동안 외벌이가 된다.`,
    choices: [
      { label: '응원한다 (2년간 생활비 부담)', effects: { assets: -1200, mental: 2, log: '배우자의 도전을 응원하기로 했다', run: (s, g) => g.affection(14) } },
      { label: '지금은 어렵다고 말한다', effects: { log: '"그래, 알겠어." 목소리가 작았다', run: (s, g) => g.affection(-10) } },
    ],
  },
  // 40대 이후 부부
  {
    id: 'mr_rut', title: '권태기', type: 'choice', tag: 'hotfix', weight: 1, cooldown: 60,
    cond: (s) => married(s) && s.age >= 37 && s.t - L(s).since >= 60,
    text: '대화가 "밥 먹었어?"와 "택배 왔어"뿐이다. 언제부터 이랬지.',
    choices: [
      { label: '부부 상담을 받는다 (100만원)', effects: { assets: -100, comm: 1, log: '상담을 받으며 서로의 마음을 처음 제대로 들었다', run: (s, g) => g.affection(14) } },
      { label: '같이 할 취미를 찾는다', effects: { health: 2, mental: 3, log: '둘이 등산 동호회에 가입했다', run: (s, g) => g.affection(9) } },
      { label: '원래 다 이렇게 산다', effects: { log: '그냥 그렇게 지냈다', run: (s, g) => g.affection(-8) } },
    ],
  },
  {
    id: 'mr_health', title: '배우자의 건강검진', type: 'choice', tag: 'hotfix', weight: 0.9, once: true,
    cond: (s) => married(s) && s.age >= 44,
    text: (s) => `${L(s).partner}의 건강검진 결과에 재검 소견이 나왔다.`,
    choices: [
      { label: '연차를 내고 같이 병원에 간다', effects: { mental: -2, log: '같이 병원에 갔다. 다행히 큰 문제는 아니었다', run: (s, g) => g.affection(10) } },
      { label: '같이 운동을 시작한다', effects: { health: 3, log: '매일 저녁 둘이 걷기 시작했다', run: (s, g) => g.affection(7) } },
      { label: '바빠서 혼자 다녀오라고 한다', effects: { log: '혼자 병원에 다녀온 배우자가 아무 말도 하지 않았다', run: (s, g) => g.affection(-12) } },
    ],
  },
  {
    id: 'mr_remind', title: '리마인드 웨딩', type: 'choice', tag: 'feat', weight: 0.8, once: true,
    cond: (s) => married(s) && s.age >= 45 && s.t - L(s).since >= 120,
    text: (s) => `결혼한 지 ${Math.floor((s.t - L(s).since) / 12)}년. 옛날 웨딩 사진을 보다가 ${L(s).partner}가 웃었다.`,
    choices: [
      { label: '리마인드 웨딩 촬영 (150만원)', effects: { assets: -150, mental: 8, log: '그때 그 옷을 다시 입고 사진을 찍었다', run: (s, g) => g.affection(12) } },
      { label: '신혼여행지에 다시 간다 (300만원)', effects: { assets: -300, mental: 10, log: '신혼여행지에 둘이 다시 갔다', run: (s, g) => g.affection(14) } },
      { label: '사진첩을 같이 넘겨 본다', effects: { mental: 4, log: '밤새 사진첩을 넘기며 웃었다', run: (s, g) => g.affection(5) } },
    ],
  },
  {
    id: 'mr_retire', title: '은퇴 후에 뭐 할까', type: 'choice', tag: 'chore', weight: 0.9, once: true,
    cond: (s) => married(s) && s.age >= 50,
    text: (s) => `${L(s).partner}: "우리 은퇴하면 뭐 하고 살까?"`,
    choices: [
      { label: '바닷가 마을로 귀촌한다', effects: { mental: 5, log: '노후엔 바닷가 마을에 살기로 했다', run: (s, g) => g.affection(6) } },
      { label: '세계 여행 적금을 든다', effects: { assets: -500, mental: 6, log: '둘이 세계 여행 적금을 들었다', run: (s, g) => g.affection(8) } },
      { label: '"난 평생 코딩할 건데?"', effects: { coding: 1, log: '배우자가 웃었다. 반쯤은 진심인 걸 안다', run: (s, g) => g.affection(2) } },
    ],
  },
  { id: 'love_breakup', title: '이별', type: 'auto', tag: 'revert', weight: 0, text: (s) => `${L(s).partner}와 헤어졌다. 마음이 멀어진 지 오래였다.`, effects: { mental: -15 } },
  { id: 'love_divorce', title: '이혼', type: 'auto', tag: 'revert', weight: 0, text: (s) => `${L(s).partner}와 이혼했다. 재산을 나눴다.`, effects: { mental: -25, run: (s, g) => g.apply({ assets: -Math.round(Math.max(0, s.assets) / 2) }) } },
  { id: 'love_pressure', title: '명절 잔소리', type: 'auto', tag: 'hotfix', weight: 0, text: '"결혼은 언제 하니?" 명절마다 같은 질문을 들었다.', effects: { mental: -5 } },
  { id: 'love_depression', title: '우울증', type: 'auto', tag: 'hotfix', weight: 0,
    text: '마흔. 텅 빈 집에 돌아오는 게 견디기 어렵다. 병원에서 우울증 진단을 받았다. (멘탈 -0.4/월, 회복력↓ — 결혼하거나 상담을 두 번 받으면 나아진다)',
    effects: { mental: -8, run: (s, g) => { g.flag('depression', s.t); g.addMod('mentalPerMonth', -0.4, 9999, { tag: 'depression' }); g.addMod('mentalRecovery', 0.9, 9999, { tag: 'depression' }); } } },

  {
    id: 'dep_care', title: '마음 돌보기', type: 'choice', tag: 'chore', weight: 0, cooldown: 12, cond: (s) => s.flags.depression,
    text: '요즘 무기력하다. 이대로 두면 안 될 것 같다.',
    choices: [
      { label: '정신건강의학과 상담을 다닌다 (60만원)', show: (s) => s.assets >= 60, effects: { assets: -60, mental: 8, log: '상담을 다니기 시작했다', run: (s, g) => { g.count('therapyAfter', 3); g.apply({ resilience: 2 }); } } },
      { label: '매일 아침 산책을 한다', effects: { health: 2, mental: 4, log: '아침 산책을 시작했다', run: (s, g) => { g.count('therapyAfter', 1); g.apply({ persist: 1 }); } } },
      { label: '괜찮은 척한다', effects: { mental: -3, log: '괜찮은 척했다' } },
    ],
  },
  // ───── 아이 ─────
  {
    id: 'fam_baby', title: '아이를 가질까?', type: 'choice', tag: 'feat', weight: 2,
    cond: (s) => married(s) && s.kids.length < 3 && s.age < 46 && !s.flags.dink && !s.flags.pregnant && s.t - L(s).since >= 12 && s.t - (s.flags.babyAsk ?? -99) >= 18,
    pre: (s) => { s.flags.babyAsk = s.t; },
    text: (s) => (s.kids.length ? `${L(s).partner}가 둘째 이야기를 꺼냈다.` : `${L(s).partner}가 아이 이야기를 꺼냈다. 육아비는 아이가 클수록 늘어난다.`),
    choices: [
      { label: '아이를 갖기로 한다', effects: { mental: 5, log: '아이를 갖기로 했다', run: (s, g) => { g.flag('pregnant', s.t); g.schedule('fam_birth', 9); } } },
      { label: '아직은 이르다', effects: { log: '조금 더 생각해 보기로 했다' } },
      { label: '아이 없이 둘이 살기로 한다', show: (s) => !s.kids.length, effects: { mental: 2, log: '둘이서 행복하게 살기로 했다', run: (s, g) => g.flag('dink') } },
    ],
  },
  {
    id: 'fam_birth', title: '아이가 태어났다', type: 'choice', tag: 'release', weight: 0, style: 'birth', paper: '우리 가족 신문',
    headline: (s) => `${s.tmp.kidName}, 세상에 오다`,
    pre: (s) => { s.tmp.kidName = pick(KID_NAMES); },
    text: (s) => `${s.tmp.kidName}가 태어났다! 3.2kg. 세상에서 제일 작은 손을 잡았다.`,
    choices: [
      { label: '육아휴직을 쓴다 (1년)', show: (s) => s.mode === 'employed', effects: { mental: 20, log: '육아휴직 1년', run: (s, g) => { g.addKid(s.tmp.kidName); s.promo = 0; g.leave(12); } } },
      { label: '계속 일하고 주말에 몰아서 돌본다', effects: { mental: 8, health: -3, log: '아이 사진을 바탕화면에 깔았다', run: (s, g) => g.addKid(s.tmp.kidName) } },
      { label: '배우자와 번갈아 돌본다', effects: { mental: 10, health: -2, promo: -3, log: '배우자와 육아를 나눴다', run: (s, g) => { g.addKid(s.tmp.kidName); g.affection(8); } } },
    ],
  },
  {
    id: 'fam_edu', title: '아이 교육 방침', type: 'choice', tag: 'chore', weight: 0,
    text: (s) => { const k = s.kids[s.eduKid]; const age = Math.floor((s.t - k.birthT) / 12); return `${k.name}가 ${age >= 13 ? '중학교' : '초등학교'}에 들어간다. 교육비를 얼마나 쓸까?`; },
    choices: [
      { label: '자유롭게 키운다 (교육비 최소)', effects: { mental: 2, log: '하고 싶은 걸 하게 두기로 했다', run: (s) => { s.kids[s.eduKid].edu = 0; } } },
      { label: '적당히 학원을 보낸다', effects: { log: '학원 두 군데를 보내기로 했다', run: (s) => { s.kids[s.eduKid].edu = 1; } } },
      { label: '사교육에 올인한다 (교육비 큼)', effects: { mental: -2, log: '대치동 학원 일정표를 짰다', run: (s) => { s.kids[s.eduKid].edu = 2; } } },
      { label: '코딩을 직접 가르친다', show: (s) => st(s).coding >= 50, effects: { comm: 2, mental: 3, log: '주말마다 아이와 파이썬으로 게임을 만든다', run: (s) => { s.kids[s.eduKid].edu = 1; s.kids[s.eduKid].coder = true; } } },
    ],
  },
  { id: 'fam_firstword', title: '아이의 첫마디', type: 'auto', tag: 'feat', weight: 2, cond: (s) => s.kids.some((k) => s.t - k.birthT >= 10 && s.t - k.birthT <= 20), once: true, text: '아이가 처음으로 "아빠/엄마"라고 했다. 야근하다 영상으로 봤다.', effects: { mental: 10 } },
  { id: 'fam_sick', title: '아이가 아프다', type: 'choice', tag: 'hotfix', weight: 1.2, cond: (s) => s.kids.some((k) => s.t - k.birthT < 120),
    text: '새벽에 아이가 열이 39도까지 올랐다. 오전에 중요한 회의가 있다.',
    choices: [
      { label: '휴가를 내고 병원에 간다', effects: { mental: 2, promo: -2, log: '회의를 미루고 아이 곁을 지켰다', run: (s, g) => g.affection(4) } },
      { label: '배우자에게 부탁하고 출근한다', show: married, effects: { mental: -4, promo: 1, log: '회의 내내 휴대폰만 봤다', run: (s, g) => g.affection(-4) } },
    ] },
  { id: 'fam_school_play', title: '학예회', type: 'choice', tag: 'chore', weight: 1, cond: (s) => s.kids.some((k) => { const a = (s.t - k.birthT) / 12; return a >= 7 && a < 13; }),
    text: '아이 학예회가 평일 오후에 열린다.',
    choices: [
      { label: '반차를 쓰고 간다', effects: { mental: 8, promo: -1, log: '맨 앞줄에서 영상을 찍었다' } },
      { label: '영상으로 본다', effects: { mental: -3, log: '배우자가 보내 준 영상을 화장실에서 봤다' } },
    ] },
  { id: 'fam_college', title: '아이의 대학 입시', type: 'auto', tag: 'release', weight: 0, text: (s) => s.tmp.collegeText, effects: {} },

  // ───── 대학 생활 ─────
  {
    id: 'uni_08', title: '대학 축제', type: 'choice', tag: 'feat', weight: 2, student: true, cond: uni,
    text: '축제 기간이다. 학과에서 할 일을 정한다.',
    choices: [
      { label: '학과 주점을 운영한다', effects: { network: 4, comm: 2, health: -2, assets: 30, log: '주점 매출 1등! 밤새 전을 부쳤다' } },
      { label: '밴드 공연에 선다', effects: { mental: 6, network: 3, comm: 2, log: '무대에서 기타를 쳤다. 떨렸지만 최고였다' } },
      { label: '코딩 동아리 부스에서 게임을 만든다', effects: { coding: 3, network: 2, log: '부스에서 직접 만든 게임으로 경품을 줬다' } },
      { label: '도서관에서 공부한다', effects: { academic: 2, mental: -1, log: '축제 소리를 들으며 공부했다' } },
    ],
  },
  {
    id: 'uni_09', title: '교환학생', type: 'choice', tag: 'feat', weight: 2, once: true, student: true,
    cond: (s) => uni(s) && st(s).academic >= 55 && s.t - s.school.startT >= 12 && s.t - s.school.startT <= 30,
    text: '교환학생 모집 공고가 떴다. 한 학기 동안 해외 대학에서 공부할 수 있다.',
    choices: [
      { label: '간다 (생활비 1,500만원, 졸업 6개월 연장)', show: (s) => s.assets >= 1500 || ['rich', 'comfy'].includes(s.family),
        effects: { comm: 6, network: 4, mental: 8, log: '교환학생으로 한 학기를 보냈다', run: (s, g) => { g.apply({ assets: ['rich', 'comfy'].includes(s.family) ? 0 : -1500 }); s.school.until += 6; g.flag('exchange'); } } },
      { label: '장학금으로 도전한다', hint: '학업', check: (s) => sc(st(s).academic, 70),
        success: { comm: 6, network: 4, mental: 10, log: '장학생으로 교환학생에 선발됐다', run: (s, g) => { s.school.until += 6; g.flag('exchange'); } },
        fail: { mental: -3, log: '장학생 선발에서 떨어졌다' } },
      { label: '안 간다', effects: { log: '한국에 남기로 했다' } },
    ],
  },
  {
    id: 'uni_10', title: '휴학 고민', type: 'choice', tag: 'refactor', weight: 1.5, once: true, student: true,
    cond: (s) => uni(s) && s.t - s.school.startT >= 18,
    text: '학교생활에 지쳤다. 한 학기 휴학할까?',
    choices: [
      { label: '휴학하고 스타트업 인턴을 한다', hint: '코딩', check: (s) => sc(st(s).coding, 30),
        success: { coding: 5, comm: 3, network: 3, assets: 600, log: '6개월 인턴으로 실무를 배웠다', run: (s, g) => { s.school.until += 6; g.flag('intern'); } },
        fail: { mental: -4, log: '인턴 자리를 못 구하고 6개월을 보냈다', run: (s) => { s.school.until += 6; } } },
      { label: '휴학하고 여행을 다닌다', effects: { mental: 15, comm: 2, assets: -400, log: '6개월 동안 여행을 다녔다', run: (s) => { s.school.until += 6; } } },
      { label: '그대로 다닌다', effects: { mental: -2, log: '그냥 버티기로 했다' } },
    ],
  },
  {
    id: 'uni_11', title: '졸업 작품', type: 'choice', tag: 'feat', weight: 3, once: true, student: true,
    cond: (s) => uni(s) && s.t - s.school.startT >= 36,
    text: '졸업 작품 팀이 꾸려졌다. 역할을 정한다.',
    choices: [
      { label: '팀장을 맡는다', effects: { comm: 3, design: 3, mental: -4, log: '팀장으로 졸업 작품을 이끌었다', run: (s, g) => g.flag('sidePortfolio') } },
      { label: '핵심 기능 개발을 맡는다', effects: { coding: 4, mental: -2, log: '졸업 작품의 핵심 기능을 만들었다' } },
      { label: '발표와 문서를 맡는다', effects: { comm: 4, academic: 1, log: '졸업 작품 발표를 맡았다' } },
      { label: '조용히 묻어간다', effects: { mental: 3, log: '팀원들 덕분에 졸업 작품을 냈다' } },
    ],
  },
  { id: 'uni_12', title: '장학금', type: 'auto', tag: 'feat', weight: 2, student: true, cond: (s) => uni(s) && s.gpa() >= 4.0, text: (s) => `학점 ${s.gpa().toFixed(2)}. 성적 장학금을 받았다.`, effects: { assets: 200, mental: 4 } },
  { id: 'uni_13', title: '과제 폭탄', type: 'auto', tag: 'hotfix', weight: 2, student: true, cond: uni, text: '중간고사 주간에 과제 다섯 개가 겹쳤다.', effects: { mental: -4, academic: 1, health: -1 } },
  {
    id: 'uni_14', title: '동아리 회장 선거', type: 'choice', tag: 'feat', weight: 1.5, once: true, student: true, cond: (s) => uni(s) && s.t - s.school.startT >= 12,
    text: '동아리 회장을 맡아 달라는 이야기가 나왔다.',
    choices: [
      { label: '회장 선거에 나간다', hint: '소통', check: (s) => sc(st(s).comm, 40, Math.min(0.3, 0.1 * (s.counters.president || 0))), why: (s) => ((s.counters.president || 0) ? [`반장 경험 ${s.counters.president}회`] : []),
        success: { comm: 4, network: 4, mental: -3, log: '동아리 회장이 됐다', run: (s, g) => g.count('president') },
        fail: { mental: -3, log: '회장 선거에서 졌다', run: (s, g) => g.count('lostElection') } },
      { label: '부회장 정도만 한다', effects: { comm: 2, network: 2, log: '부회장을 맡았다' } },
      { label: '거절한다', effects: { log: '회장은 사양했다' } },
    ],
  },
  {
    id: 'uni_15', title: '수강신청 전쟁', type: 'choice', tag: 'chore', weight: 1.5, student: true, cond: uni,
    text: '수강신청 오전 10시. 서버가 벌써 느리다.',
    choices: [
      { label: '새벽부터 PC방에서 대기한다', effects: { academic: 2, mental: -1, log: '원하던 전공 수업을 잡았다' } },
      { label: '매크로를 짜 본다', show: (s) => st(s).coding >= 15, hint: '코딩', check: (s) => sc(st(s).coding, 25),
        success: { coding: 2, academic: 1, log: '매크로로 0.3초 만에 성공했다' },
        fail: { mental: -3, log: '매크로가 꼬여서 교양만 6과목 잡혔다' } },
      { label: '남는 수업을 듣는다', effects: { mental: 1, log: '남는 수업을 들었다. 의외로 재밌었다' } },
    ],
  },

  // ───── 군대 ─────
  {
    id: 'mil_notice', title: '입영 통지서', type: 'choice', tag: 'chore', weight: 0, student: true,
    text: '입영 통지서가 나왔다. 언제 갈까?',
    choices: [
      { label: '지금 휴학하고 입대한다', effects: { log: '휴학하고 입대하기로 했다', run: (s, g) => g.enlistNow() } },
      { label: '졸업 후로 미룬다', effects: { log: '입대를 졸업 후로 미뤘다' } },
    ],
  },
  {
    id: 'mil_final', title: '병역', type: 'choice', tag: 'chore', weight: 0, student: true,
    text: '취업 전에 병역을 마쳐야 한다.',
    choices: [
      { label: '현역으로 입대한다 (18개월)', effects: { log: '현역 입대', run: (s, g) => g.enterMilitary('military', 18) } },
      { label: '산업기능요원으로 일한다 (34개월, 경력 인정)', show: (s) => st(s).coding >= 22, hint: '코딩', check: (s) => sc(st(s).coding, 28),
        success: { log: '산업기능요원으로 IT 회사에 들어갔다', run: (s, g) => g.enterMilitary('skw', 34) },
        fail: { mental: -5, log: '산업기능요원 자리를 못 구해 현역으로 입대했다', run: (s, g) => g.enterMilitary('military', 18) } },
      { label: '전문연구요원으로 연구실에 남는다 (36개월)', show: (s) => s.flags.lab, effects: { log: '전문연구요원으로 대학원 연구실에 남았다', run: (s, g) => g.enterMilitary('researcher', 36) } },
    ],
  },
  {
    id: 'mil_00', title: '보직 분류', type: 'choice', tag: 'chore', weight: 0, student: true,
    text: '훈련소 수료. 자대 보직이 정해진다.',
    choices: [
      { label: '행정병에 지원한다', hint: '소통', check: (s) => sc(st(s).comm * 0.5 + st(s).academic * 0.5, 40),
        success: { log: '행정병이 됐다. 개인 시간이 많다', run: (s, g) => g.flag('milAdmin') },
        fail: { health: 2, log: '보병으로 배치됐다' } },
      { label: '전산병에 지원한다', hint: '코딩', check: (s) => sc(st(s).coding, 25),
        success: { log: '전산병이 됐다. 부대 서버를 관리한다', run: (s, g) => { g.flag('milIT'); g.addMod('skillPerMonth', 0.15, 18, { tag: 'milIT' }); } },
        fail: { health: 2, log: '전산병 자리는 이미 찼다. 보병으로 배치됐다' } },
      { label: '아무 데나 간다', effects: { health: 3, log: '보병으로 배치됐다. 몸은 건강해질 것 같다' } },
    ],
  },
  {
    id: 'mil_01', title: '선임의 갈굼', type: 'choice', tag: 'hotfix', weight: 2, student: true, cond: mil,
    text: '선임이 사소한 일로 계속 트집을 잡는다.',
    choices: [
      { label: '참는다', effects: { mental: -5, log: '전역 날짜만 세며 참았다' } },
      { label: '정중하게 이야기한다', hint: '소통', check: (s) => sc(st(s).comm, 45),
        success: { comm: 2, mental: 2, log: '대화로 오해가 풀렸다' },
        fail: { mental: -7, log: '더 미움받았다' } },
      { label: '간부에게 상담한다', effects: { mental: 2, network: -1, log: '간부 상담 후 생활관이 바뀌었다' } },
    ],
  },
  {
    id: 'mil_02', title: '사이버지식정보방', type: 'choice', tag: 'chore', weight: 2.5, student: true, cond: mil,
    text: '개인정비 시간. 사지방 자리가 하나 남았다.',
    choices: [
      { label: '온라인 코딩 강의를 듣는다', effects: { coding: 2, algo: 1, log: '사지방에서 강의 한 챕터를 끝냈다' } },
      { label: '알고리즘 문제를 푼다', effects: { algo: 2, mental: -1, log: '사지방에서 문제 세 개를 풀었다' } },
      { label: '게임 공략을 본다', effects: { mental: 4, log: '전역하면 할 게임 목록을 정리했다' } },
      { label: '연인에게 편지를 쓴다', show: (s) => dating(s), effects: { comm: 1, log: '인터넷 편지를 보냈다', run: (s, g) => g.affection(6) } },
    ],
  },
  { id: 'mil_03', title: '휴가', type: 'auto', tag: 'feat', weight: 2, student: true, cond: mil, text: '정기 휴가를 나왔다. 엄마가 해 준 밥이 제일 맛있다.', effects: { mental: 8, assets: -50 } },
  {
    id: 'mil_04', title: '행정반 엑셀 지옥', type: 'choice', tag: 'feat', weight: 2, once: true, student: true, cond: (s) => mil(s) && (s.flags.milAdmin || s.flags.milIT),
    text: '매주 손으로 하던 보고서 정리를 자동화할 수 있을 것 같다.',
    choices: [
      { label: '엑셀 매크로를 짠다', effects: { coding: 3, mental: 4, log: '보고서 자동화로 포상휴가를 받았다' } },
      { label: '모른 척한다', effects: { log: '시키는 일만 했다' } },
    ],
  },
  { id: 'mil_05', title: '혹한기 훈련', type: 'auto', tag: 'hotfix', weight: 1.5, student: true, cond: mil, text: '영하 20도에서 텐트를 쳤다. 동기들과 끈끈해졌다.', effects: { health: -3, mental: -3, network: 2, comm: 1 } },
  {
    id: 'mil_06', title: '전우의 제안', type: 'choice', tag: 'feat', weight: 1.5, once: true, student: true, cond: mil,
    text: '동기가 전역하면 같이 창업하자고 한다.',
    choices: [
      { label: '진지하게 사업 아이템을 이야기한다', effects: { network: 4, design: 1, log: '전역 후 같이 일하기로 약속했다', run: (s, g) => g.flag('studyGroup') } },
      { label: '웃어넘긴다', effects: { mental: 2, log: '"전역하면 연락해"' } },
    ],
  },
  {
    id: 'mil_07', title: '곰신·꽃신', type: 'auto', tag: 'hotfix', weight: 3, once: true, student: true, cond: (s) => mil(s) && dating(s),
    text: (s) => (L(s).affection >= 50 ? `${L(s).partner}가 면회를 왔다. "기다릴게."` : `${L(s).partner}에게서 연락이 뜸해졌다.`),
    effects: { run: (s, g) => { if (L(s).affection >= 50) { g.affection(10); g.apply({ mental: 8 }); } else g.breakup(); } },
  },
  { id: 'mil_skw', title: '산업기능요원 근무', type: 'auto', tag: 'chore', weight: 2, student: true, cond: (s) => s.mode === 'student' && s.school.stage === 'skw', text: '병역특례 회사에서 실무 코드를 짰다. 경력이 쌓인다.', effects: { coding: 2, design: 1 } },
];
