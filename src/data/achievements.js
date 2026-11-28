// 업적. 한 번 달성하면 이 브라우저에 영구히 남는다 (모든 판 공통).
// tier: 1 브론즈, 2 실버, 3 골드, 4 전설. hidden: 달성 전에는 이름·조건을 가린다.
import { homeOf } from './life.js';
const seen = (s, id) => !!(s.seen && s.seen[id]);
const C = (s, k) => (s.counters && s.counters[k]) || 0;
const R = (s) => s.record || {};
const su = (s) => s.startup;
const jo = 100000000; // 1조 (만원 단위)

export const ACH_CATS = [
  ['life', '🌱 인생'],
  ['school', '🎒 학창 시절'],
  ['career', '💼 커리어'],
  ['startup', '🚀 창업'],
  ['love', '💞 연애·가족'],
  ['money', '💰 돈'],
  ['secret', '🔒 숨겨진 업적'],
];

export const ACHIEVEMENTS = [
  // ───── 인생 ─────
  { id: 'first_birth', cat: 'life', tier: 1, icon: '👶', name: '응애', desc: '첫 인생을 시작한다', cond: (s) => s.t >= 1 },
  { id: 'age_20', cat: 'life', tier: 1, icon: '🎂', name: '어른이 되었다', desc: '20세가 된다', cond: (s) => s.age >= 20 },
  { id: 'age_40', cat: 'life', tier: 1, icon: '🕯️', name: '불혹', desc: '40세가 된다', cond: (s) => s.age >= 40 },
  { id: 'age_50', cat: 'life', tier: 2, icon: '🎋', name: '지천명', desc: '50세가 된다', cond: (s) => s.age >= 50 },
  { id: 'own_home', cat: 'life', tier: 2, icon: '🏠', name: '내 집 마련', desc: '아파트를 산다', cond: (s) => s.home && homeOf(s.home.id).kind === 'own' },
  { id: 'big_home', cat: 'life', tier: 3, icon: '🏡', name: '넓은 집', desc: '넓은 아파트로 이사한다', cond: (s) => s.home && s.home.id === 'apt_l' },
  { id: 'iron_body', cat: 'life', tier: 2, icon: '💪', name: '강철 체력', desc: '30세 이후 건강 90 이상', cond: (s) => s.age >= 30 && s.stats.health >= 90 },
  { id: 'zen', cat: 'life', tier: 2, icon: '🧘', name: '평정심', desc: '30세 이후 멘탈 90 이상', cond: (s) => s.age >= 30 && s.stats.mental >= 90 },
  { id: 'go_on', cat: 'life', tier: 1, icon: '🌅', name: '인생 2막', desc: '엔딩 뒤에도 계속 살아간다', cond: (s) => !!s.ext },
  { id: 'age_80', cat: 'life', tier: 2, icon: '🧓', name: '팔순', desc: '80세가 된다', cond: (s) => s.age >= 80 },
  { id: 'age_100', cat: 'life', tier: 4, icon: '💯', name: '백세 인생', desc: '100세가 된다', cond: (s) => s.age >= 100 },
  { id: 'cure_cancer', cat: 'life', tier: 3, icon: '🎗️', name: '투병 승리', desc: '암을 이겨 낸다', cond: (s) => !!(s.elder && (s.elder.cured || []).includes('cancer')) },
  { id: 'old_couple', cat: 'love', tier: 3, icon: '👴👵', name: '해로', desc: '80세까지 배우자와 함께한다', cond: (s) => s.age >= 80 && s.love && s.love.status === 'married' },
  { id: 'grandparent', cat: 'love', tier: 2, icon: '👶', name: '할머니·할아버지', desc: '손주가 태어난다', cond: (s) => !!(s.seen && s.seen.el_grandkid) },
  { id: 'end_good', cat: 'life', tier: 2, icon: '🌅', name: '해피 엔딩', desc: '정년 퇴직·조기 은퇴·CTO·상장·엑싯 중 하나로 끝낸다', cond: (s) => ['end_retire', 'end_fire', 'end_cto', 'end_ipo', 'end_exit', 'end_master', 'end_global'].includes(s.ending) },

  // ───── 학창 시절 ─────
  { id: 'science_hs', cat: 'school', tier: 2, icon: '🔬', name: '과학고 입학', desc: '과학고에 합격한다', cond: (s) => s.school && s.school.hs === 'science' },
  { id: 'csat_90', cat: 'school', tier: 2, icon: '📝', name: '수능 만점급', desc: '수능 90점 이상', cond: (s) => s.school && s.school.csat >= 90 },
  { id: 'seoul_uni', cat: 'school', tier: 1, icon: '🎓', name: '인서울', desc: '인서울 대학에 입학한다', cond: (s) => s.school && s.school.uni === 'seoul' },
  { id: 'abroad_uni', cat: 'school', tier: 3, icon: '✈️', name: '유학파', desc: '해외 대학으로 유학을 간다', cond: (s) => s.school && s.school.uni === 'abroad' },
  { id: 'intern', cat: 'school', tier: 1, icon: '🪪', name: '인턴 경험', desc: '대학 시절 인턴에 합격한다', cond: (s) => !!s.flags.intern },
  { id: 'hackathon', cat: 'career', tier: 2, icon: '🏁', name: '해커톤 입상', desc: '해커톤에서 입상한다', cond: (s) => C(s, 'hackWin') >= 1 },

  // ───── 커리어 ─────
  { id: 'first_job', cat: 'career', tier: 1, icon: '💼', name: '첫 출근', desc: '첫 직장에 입사한다', cond: (s) => seen(s, 'cer_hired') || (R(s).companies || []).length >= 1 },
  { id: 'big_co', cat: 'career', tier: 2, icon: '🏢', name: '대기업 입성', desc: '대기업에 입사한다', cond: (s) => s.mode === 'employed' && s.company && s.company.type === 'big' },
  { id: 'foreign_co', cat: 'career', tier: 3, icon: '🌏', name: '글로벌 빅테크', desc: '외국계 빅테크에 입사한다', cond: (s) => s.mode === 'employed' && s.company && s.company.type === 'foreign' },
  { id: 'senior', cat: 'career', tier: 1, icon: '⭐', name: '시니어', desc: '시니어로 승진한다', cond: (s) => s.mode === 'employed' && s.rank >= 2 },
  { id: 'lead', cat: 'career', tier: 2, icon: '🧭', name: '리더', desc: '테크 리드(팀장)가 된다', cond: (s) => s.mode === 'employed' && s.rank >= 3 },
  { id: 'cto', cat: 'career', tier: 3, icon: '👑', name: '회사원의 끝', desc: 'CTO(VP)가 된다', cond: (s) => (s.mode === 'employed' && s.rank >= 4) || s.ending === 'end_cto' },
  { id: 'emp_month', cat: 'career', tier: 1, icon: '🏅', name: '이달의 우수사원', desc: '이달의 우수사원에 뽑힌다', cond: (s) => seen(s, 'aw_month') },
  { id: 'dev_year', cat: 'career', tier: 3, icon: '🏆', name: '올해의 개발자', desc: '올해의 개발자상을 받는다', cond: (s) => seen(s, 'aw_year') },
  { id: 'job_hopper', cat: 'career', tier: 2, icon: '🐦', name: '철새', desc: '이직 5번', cond: (s) => (s.jobChanges || 0) >= 5 },
  { id: 'loyal', cat: 'career', tier: 3, icon: '🪨', name: '한 우물', desc: '한 회사에서 15년', cond: (s) => (R(s).longestTenure || 0) >= 180 || (s.mode === 'employed' && s.company && s.t - s.company.joinedT >= 180) },
  { id: 'incidents', cat: 'career', tier: 2, icon: '🚨', name: '새벽 3시의 수호자', desc: '장애 대응 3번', cond: (s) => (s.incidents || 0) >= 3 },
  { id: 'commits', cat: 'career', tier: 2, icon: '🌳', name: '잔디 농부', desc: '커밋 15,000개', cond: (s) => (s.commits || 0) >= 15000 },
  { id: 'oss', cat: 'career', tier: 2, icon: '🐙', name: '오픈소스 기여자', desc: '오픈소스에 기여한다', cond: (s) => C(s, 'oss') >= 1 },
  { id: 'skill_90', cat: 'career', tier: 3, icon: '🧠', name: '10x 개발자', desc: '실력 90 이상', cond: (s) => s.stats.skill >= 90 },
  { id: 'salary_1eok', cat: 'career', tier: 2, icon: '💵', name: '억대 연봉', desc: '연봉 1억 이상', cond: (s) => (s.maxSalary || 0) >= 10000 },
  { id: 'salary_3eok', cat: 'career', tier: 3, icon: '💎', name: '연봉 2억', desc: '연봉 2억 이상', cond: (s) => (s.maxSalary || 0) >= 20000 },

  // ───── 창업 ─────
  { id: 'found', cat: 'startup', tier: 1, icon: '🚀', name: '대표님', desc: '회사를 세운다', cond: (s) => !!su(s) || (s.startupCount || 0) >= 1 },
  { id: 'users_1m', cat: 'startup', tier: 2, icon: '📈', name: '사용자 100만', desc: '내 서비스 사용자 100만 명', cond: (s) => su(s) && su(s).users >= 1000000 },
  { id: 'series_a', cat: 'startup', tier: 2, icon: '🤝', name: '시리즈 A', desc: '투자를 두 번 받는다', cond: (s) => su(s) && su(s).rounds >= 2 },
  { id: 'pre_ipo', cat: 'startup', tier: 3, icon: '🏦', name: '프리 IPO', desc: '마지막 투자 라운드까지 간다', cond: (s) => su(s) && su(s).rounds >= 6 },
  { id: 'unicorn', cat: 'startup', tier: 3, icon: '🦄', name: '유니콘', desc: '기업가치 1조', cond: (s) => (R(s).maxValuation || 0) >= jo },
  { id: 'decacorn', cat: 'startup', tier: 4, icon: '🐉', name: '데카콘', desc: '기업가치 10조', cond: (s) => (R(s).maxValuation || 0) >= jo * 10 },
  { id: 'ipo', cat: 'startup', tier: 4, icon: '🔔', name: '상장의 종', desc: '회사를 상장시킨다', cond: (s) => s.ending === 'end_ipo' },
  { id: 'exit', cat: 'startup', tier: 3, icon: '🤑', name: '엑싯', desc: '회사를 매각한다', cond: (s) => s.ending === 'end_exit' },
  { id: 'team_30', cat: 'startup', tier: 2, icon: '👥', name: '30인 기업', desc: '팀원 30명', cond: (s) => su(s) && (su(s).team || 0) >= 30 },
  { id: 'dividend', cat: 'startup', tier: 2, icon: '💰', name: '배당금', desc: '배당을 실시한다', cond: (s) => su(s) && (su(s).divPaid || 0) > 0 },
  { id: 'news_tv', cat: 'startup', tier: 2, icon: '📺', name: '방송 출연', desc: '내 회사가 TV에 나온다', cond: (s) => seen(s, 'nw_tv') },
  { id: 'pivot3', cat: 'startup', tier: 2, icon: '🔄', name: '피봇 장인', desc: '피봇 3번', cond: (s) => (R(s).maxPivots || 0) >= 3 },

  // ───── 연애·가족 ─────
  { id: 'dating', cat: 'love', tier: 1, icon: '💌', name: '연애 시작', desc: '연인이 생긴다', cond: (s) => s.love && ['dating', 'married'].includes(s.love.status) },
  { id: 'married', cat: 'love', tier: 2, icon: '💍', name: '백년가약', desc: '결혼한다', cond: (s) => s.love && (s.love.status === 'married' || s.love.everMarried) },
  { id: 'hotel_wedding', cat: 'love', tier: 3, icon: '🏨', name: '호텔 웨딩', desc: '호텔에서 결혼식을 올린다', cond: (s) => s.love && s.love.weddingKind === 'hotel' },
  { id: 'parent', cat: 'love', tier: 2, icon: '🍼', name: '부모가 되다', desc: '아이가 태어난다', cond: (s) => (s.kids || []).length >= 1 },
  { id: 'three_kids', cat: 'love', tier: 3, icon: '👨‍👩‍👧‍👦', name: '다둥이', desc: '아이 셋', cond: (s) => (s.kids || []).length >= 3 },
  { id: 'remind', cat: 'love', tier: 2, icon: '📸', name: '리마인드 웨딩', desc: '결혼 10년 뒤에도 함께한다', cond: (s) => seen(s, 'mr_remind') },

  // ───── 돈 ─────
  { id: 'assets_1eok', cat: 'money', tier: 1, icon: '🪙', name: '첫 1억', desc: '자산 1억', cond: (s) => s.assets >= 10000 },
  { id: 'assets_10eok', cat: 'money', tier: 2, icon: '💰', name: '10억 자산가', desc: '자산 10억', cond: (s) => s.assets >= 100000 },
  { id: 'assets_100eok', cat: 'money', tier: 3, icon: '🏦', name: '100억 부자', desc: '자산 100억', cond: (s) => s.assets >= 1000000 },
  { id: 'assets_1jo', cat: 'money', tier: 4, icon: '🌌', name: '조만장자', desc: '자산 1조', cond: (s) => s.assets >= jo },
  { id: 'debt', cat: 'money', tier: 1, icon: '📉', name: '마이너스 인생', desc: '자산이 -5,000만 아래로 떨어진다', cond: (s) => s.assets <= -5000 },

  // ───── 숨겨진 업적 ─────
  { id: 'friday', cat: 'secret', tier: 2, hidden: true, icon: '🔥', name: '금요일의 용사', desc: '금요일 오후 배포를 2번 겪는다', cond: (s) => C(s, 'friday') >= 2 },
  { id: 'zero_pay', cat: 'secret', tier: 2, hidden: true, icon: '🥲', name: '대표님 월급은요', desc: '대표 월급 0원으로 2년 버틴다', cond: (s) => C(s, 'zeroPayMonths') >= 24 },
  { id: 'forgot', cat: 'secret', tier: 1, hidden: true, icon: '📅', name: '기념일이 언제였지', desc: '기념일을 3번 깜빡한다', cond: (s) => C(s, 'forgotAnniv') >= 3 },
  { id: 'ai_dep', cat: 'secret', tier: 1, hidden: true, icon: '🤖', name: '프롬프트 엔지니어', desc: 'AI에 3번 기댄다', cond: (s) => C(s, 'aiDepend') >= 3 },
  { id: 'layoff2', cat: 'secret', tier: 3, hidden: true, icon: '🛟', name: '살아남은 자', desc: '구조조정을 두 번 겪는다', cond: (s) => C(s, 'layoffs') >= 2 },
  { id: 'gamer', cat: 'secret', tier: 1, hidden: true, icon: '🎮', name: '게임 폐인', desc: '게임으로 6년을 보낸다', cond: (s) => C(s, 'gameMonths') >= 72 },
  { id: 'broke_prod', cat: 'secret', tier: 1, hidden: true, icon: '💥', name: 'rm -rf /', desc: '운영 서버를 날린다', cond: (s) => C(s, 'brokeProd') >= 1 },
  { id: 'bankrupt', cat: 'secret', tier: 1, hidden: true, icon: '🕳️', name: '바닥을 쳤다', desc: '파산 엔딩을 본다', cond: (s) => s.ending === 'end_bankrupt' },
  { id: 'burnout_end', cat: 'secret', tier: 1, hidden: true, icon: '🔌', name: '로그아웃', desc: '번아웃으로 업계를 떠난다', cond: (s) => s.ending === 'end_burnout' },
];
export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
export const TIER_NAME = { 1: '브론즈', 2: '실버', 3: '골드', 4: '전설' };

// 아직 안 딴 업적 중 이번 상태에서 달성한 것
export function checkAchievements(s, have) {
  const out = [];
  for (const a of ACHIEVEMENTS) {
    if (have[a.id]) continue;
    let ok = false;
    try { ok = !!a.cond(s); } catch { ok = false; }
    if (ok) out.push(a);
  }
  return out;
}
