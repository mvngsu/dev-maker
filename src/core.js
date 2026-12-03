// 게임 상태를 다루는 공용 함수. DOM과 무관하다.
import { clamp, hex7, won } from './rules.js';
import { START_YEAR, RANKS, SECTORS, SURNAMES, GIVEN } from './data/config.js';
import { POLICY, PRICE, LOAN_RATE } from './data/company.js';
import { homeOf } from './data/life.js';
import { CATEGORIES, CAT, SUB_CAT, SUB_NAME, DEV_CATS, FIELD_BIAS } from './data/abilities.js';

export const STAT_LABEL = {
  ...SUB_NAME,
  skill: '실력', coding: '코딩', algo: '알고리즘', design: '설계', comm: '협업', grit: '정신력', growth: '성장', academic: '학업', mental: '멘탈', health: '건강', network: '인맥', assets: '자산',
  cash: '회사 현금', product: '완성도', users: '사용자', team: '팀원', burnout: '번아웃',
};
const SHOWN = ['skill', 'coding', 'algo', 'design', 'comm', 'grit', 'growth', 'academic', 'mental', 'health', 'network', 'assets', 'cash', 'product', 'users', 'team'];

// 상태 객체에 직렬화되지 않는 도우미를 붙인다 (이벤트 데이터에서 s.fmt(...) 처럼 쓴다)
export function attachHelpers(s) {
  const def = (k, fn) => Object.defineProperty(s, k, { value: fn, enumerable: false, configurable: true, writable: true });
  def('modMult', (key) => modMult(s, key));
  def('fmt', (v) => won(v));
  def('runway', () => runway(s));
  def('burn', () => burnOf(s));
  def('revenue', () => revenueOf(s));
  def('reflection', () => reflection(s));
  def('monthOf', () => dateOf(s));
  def('gpa', () => gpaOf(s));
  return s;
}

// 대학 학점: 전공 공부에 쓴 달의 비율과 학업 수치로 정해진다
export function gpaOf(s) {
  const sc = s.school;
  if (!sc || !sc.um) return 0;
  return Math.min(4.5, 2.2 + 1.7 * ((sc.mm || 0) / sc.um) + s.stats.academic / 250);
}

export function dateOf(s, t = s.t) {
  const m0 = s.startMonth - 1 + t;
  return { y: (s.baseYear ?? START_YEAR) + Math.floor(m0 / 12), m: (m0 % 12) + 1 };
}
export const dateStr = (s, t = s.t) => {
  const { y, m } = dateOf(s, t);
  return `${y}.${String(m).padStart(2, '0')}`;
};

// ───── 지속 효과 ─────
// key: skillPerMonth mentalPerMonth healthPerMonth networkPerMonth assetsPerMonth (가산)
//      skillGrowth mentalLoss mentalRecovery networkGrowth userGrowth churn productGrowth exerciseEff incidentRisk jobOffer (배율)
//      workEff (가산 비율)
export function addMod(s, key, value, months, opts = {}) {
  const start = s.t + (opts.delay || 0);
  s.mods.push({ key, value, from: start, until: months >= 9999 ? 1e9 : start + months, scope: opts.scope || null, tag: opts.tag || null });
}
const activeMods = (s, key) => s.mods.filter((m) => m.key === key && m.from <= s.t && m.until > s.t);
export function modMult(s, key) {
  return activeMods(s, key).reduce((p, m) => p * m.value, 1);
}
export function modSum(s, key) {
  return activeMods(s, key).reduce((p, m) => p + m.value, 0);
}
export const hasStatus = (s, tag) => s.mods.some((m) => m.tag === tag && m.until > s.t);
export function pruneMods(s) {
  s.mods = s.mods.filter((m) => m.until > s.t);
}
export function clearScope(s, scope) {
  s.mods = s.mods.filter((m) => m.scope !== scope);
}

// ───── 능력치 ─────
// 세부 능력(s.abil)이 진짜 값이고, 카테고리(stats.coding 등)는 세부 능력의 평균이다.
// 실력(skill)은 코딩·알고리즘·설계의 가중 평균.
export const SKILL_PARTS = { coding: 0.45, algo: 0.25, design: 0.3 };

export function recomputeSkill(s) {
  const st = s.stats;
  for (const c of CATEGORIES) {
    st[c.id] = c.subs.reduce((t, [id]) => t + (s.abil[id] || 0), 0) / c.subs.length;
  }
  st.skill = clamp(st.coding * 0.45 + st.algo * 0.25 + st.design * 0.3, 0, 100);
}

// 예전 세이브 호환
export function migrateStats(s) {
  const st = s.stats;
  if (st.coding === undefined) { st.coding = st.skill; st.algo = st.skill; st.design = st.skill; }
  if (st.comm === undefined) st.comm = Math.min(100, 20 + st.network * 0.5);
  if (st.academic === undefined) st.academic = 50;
  if (!s.abil) {
    s.abil = {};
    for (const c of CATEGORIES) {
      const base = c.id === 'grit' ? 30 + st.mental * 0.1 : c.id === 'growth' ? 25 + (st.academic || 0) * 0.15 : st[c.id] || 0;
      for (const [id] of c.subs) s.abil[id] = clamp(base, 0, 100);
    }
  }
  s.abilYear ??= {};
  recomputeSkill(s);
}

// 높을수록 오르기 어렵다
const curve = (v) => Math.max(0.05, Math.pow(1 - v / 105, 1.7));

function growthMult(s, sub) {
  const cat = SUB_CAT[sub];
  let m = 1;
  if (DEV_CATS.includes(cat)) {
    if (s.personality === 'perfect') m *= 1.1;
    if (s.origin === 'self') m *= 1.15;
    if (s.origin === 'bootcamp' && s.t - (s.careerT ?? 0) <= 6) m *= 1.2;
    if (s.items.ai > 0) m *= sub === 'impl' || sub === 'speed' ? 1.05 : 0.95;
    if (cat === 'algo' && s.talent === 'algo') m *= 1.2;
    if (sub === 'debug' && s.talent === 'debug') m *= 1.3;
    m *= modMult(s, 'skillGrowth');
    m *= 0.8 + (s.abil.learn || 0) / 250;
  }
  if (cat === 'comm') {
    if (s.talent === 'talk') m *= 1.3;
    if (s.personality === 'introvert') m *= 0.85;
    if (s.flags.manager && (sub === 'lead' || sub === 'talk')) m *= 1.5;
  }
  if (cat === 'grit' && s.personality === 'optimist' && sub === 'resilience') m *= 1.2;
  if (cat === 'growth' && s.personality === 'perfect' && sub === 'learn') m *= 1.1;
  const bias = (FIELD_BIAS[s.field] || {})[sub];
  if (bias) m *= bias;
  return m;
}

function gainSub(s, sub, d) {
  const before = s.abil[sub] || 0;
  let v = d;
  if (d > 0) v = d * growthMult(s, sub) * curve(before);
  s.abil[sub] = clamp(before + v, 0, 100);
  const real = s.abil[sub] - before;
  if (real) { s.abilYear ??= {}; s.abilYear[sub] = (s.abilYear[sub] || 0) + real; }
  return real;
}

// 카테고리에 준 변화는 세부 능력에 조금씩 다르게 나뉜다 (평균은 같게)
function gainCategory(s, cat, d) {
  const before = s.stats[cat];
  const subs = CAT[cat].subs;
  for (const [id] of subs) gainSub(s, id, d * (0.6 + Math.random() * 0.8));
  recomputeSkill(s);
  return s.stats[cat] - before;
}

// ───── 스탯 변화 (성격·재능·아이템 보정 포함) ─────
export function gain(s, key, d) {
  if (!d) return 0;
  const st = s.stats;
  if (key === 'skill') {
    const before = st.skill;
    for (const c of DEV_CATS) gainCategory(s, c, d);
    return st.skill - before;
  }
  if (CAT[key]) return gainCategory(s, key, d);
  if (SUB_CAT[key]) { const r = gainSub(s, key, d); recomputeSkill(s); return r; }
  if (key in st) return gainOne(s, key, d);
  if (key === 'assets') { s.assets += d; return d; }
  if (key === 'burnout') {
    const b = s.burnout;
    const dd = d > 0 ? d * (1 - (s.abil.persist || 0) / 300) : d;
    s.burnout = clamp(b + dd, 0, 100);
    return s.burnout - b;
  }
  if (key === 'commits') { s.commits += Math.round(d); return d; }
  if (key === 'promo') { s.promo = Math.max(0, s.promo + d); return d; }
  if (key === 'incidents') { s.incidents += d; return d; }
  const S = s.startup;
  if (S) {
    if (key === 'cash') { S.cash += d; return d; }
    if (key === 'product') { const b = S.product; S.product = clamp(b + d, 0, 100); return S.product - b; }
    if (key === 'users') { S.users = Math.max(0, S.users + d); return d; }
    if (key === 'team') { const b = S.team; S.team = Math.max(0, b + d); syncStaff(S); return S.team - b; }
  }
  return 0;
}

const diminish = (v) => (v > 50 ? Math.max(0.25, 1 - (v - 50) / 70) : 1);

// 컨디션 수치(멘탈·건강·인맥·학업)
function gainOne(s, key, d) {
  const st = s.stats;
  let mult = 1;
  if (key === 'academic' && d > 0) {
    if (s.personality === 'perfect') mult *= 1.1;
    mult *= diminish(st.academic) * (0.85 + (s.abil.learn || 0) / 300);
  } else if (key === 'mental' && d < 0) {
    if (s.personality === 'perfect') mult *= 1.15;
    if (s.personality === 'optimist') mult *= 0.8;
    if (s.personality === 'balance') mult *= 0.85;
    if (s.mode === 'employed' && s.company && s.company.culture === 2) mult *= 1.3;
    mult *= 1 - (s.abil.resilience || 0) / 300; // 회복탄력성
    mult *= modMult(s, 'mentalLoss');
  } else if (key === 'mental' && d > 0) {
    if (s.family === 'tight') mult *= 0.9;
    mult *= s.home ? homeOf(s.home.id).mental : 1;
    if (s.love && s.love.status === 'married') mult *= 1.05;
    mult *= modMult(s, 'mentalRecovery');
  } else if (key === 'health' && d < 0) {
    if (s.talent === 'iron') mult *= 0.7;
    if (s.personality === 'balance') mult *= 0.85;
    mult *= Math.pow(0.85, s.items.chair || 0);
  } else if (key === 'network' && d > 0) {
    if (s.personality === 'introvert') mult *= 0.8;
    mult *= modMult(s, 'networkGrowth');
  }
  const before = st[key];
  st[key] = clamp(before + d * mult, 0, 100);
  return st[key] - before;
}

// 집중 항목이 이번 달 실제로 바꾼 값을 기록한다 (화면에 '지난달: 코딩 +0.4' 로 보여 준다)
export function focusGain(s, fid, key, d) {
  const cat = SUB_CAT[key];
  const cb = cat ? s.stats[cat] : 0;
  let r = gain(s, key, d);
  if (cat) { r = s.stats[cat] - cb; key = cat; }
  if (Math.abs(r) > 0.001) {
    s.focusFx ??= {};
    const o = (s.focusFx[fid] ??= {});
    o[key] = (o[key] || 0) + r;
  }
  return r;
}

// 효과 객체를 적용하고 "(멘탈 -8, 인맥 +5)" 같은 요약을 돌려준다
export function applyEffects(s, eff) {
  if (!eff) return '';
  const parts = [];
  const catAcc = {};
  for (const k of Object.keys(eff)) {
    if (k === 'log' || k === 'run' || k === 'tag') continue;
    // 세부 능력은 화면에 드러내지 않고 소속 카테고리 변화로 보여 준다
    const cat = SUB_CAT[k];
    const cb = cat ? s.stats[cat] : 0;
    const real = gain(s, k, eff[k]);
    if (cat) { catAcc[cat] = (catAcc[cat] || 0) + (s.stats[cat] - cb); continue; }
    if (SHOWN.includes(k) && Math.round(real) !== 0) parts.push(fmtDelta(k, real));
  }
  for (const [c, v] of Object.entries(catAcc)) if (Math.abs(v) >= 0.05) parts.push(`${STAT_LABEL[c]} ${v > 0 ? '+' : ''}${Math.abs(v) >= 1 ? Math.round(v) : v.toFixed(1)}`);
  return parts.join(', ');
}
export function fmtDelta(k, v) {
  const sign = v > 0 ? '+' : '';
  if (k === 'assets' || k === 'cash') return `${STAT_LABEL[k]} ${v > 0 ? '+' : ''}${won(v)}`;
  // 사람 수: 30만명, 1.2만명, 350명
  if (k === 'users' || k === 'team') {
    const n = Math.abs(Math.round(v));
    const t = n >= 10000 ? `${+(n / 10000).toFixed(n >= 100000 ? 0 : 1)}만명` : `${n.toLocaleString()}명`;
    return `${STAT_LABEL[k]} ${v > 0 ? '+' : '-'}${t}`;
  }
  return `${STAT_LABEL[k]} ${sign}${Math.round(v)}`;
}

// ───── 로그 ─────
// 로그는 최근 600줄만 남긴다. 길이가 600에서 멈추므로 화면은 s.logN(지금까지 쌓인 줄 수)으로 새 줄을 알아챈다
export function log(s, tag, msg, delta = '', extra = {}) {
  s.logN = (s.logN ?? s.log.length) + 1;
  s.log.push({ h: hex7(), d: dateStr(s), tag, msg, delta, ...extra });
  if (s.log.length > 600) s.log.splice(0, s.log.length - 600);
}

// ───── 이벤트 큐 ─────
export function queue(s, id, extra = {}) {
  s.queue.push({ kind: 'event', id, ...extra });
}
export function schedule(s, id, months) {
  s.scheduled.push({ t: s.t + months, id });
}

// ───── 창업 지표 계산 ─────
// 버전이 높을수록 완성도를 올리기 어렵다 (올라가는 양 ÷ 버전^1.5)
// 사용자가 느끼는 품질: 메이저 업데이트(v2~) 뒤에는 이전 버전까지 쌓은 품질(70)이 깔려 있다.
// 그래서 출시 직후 완성도가 30으로 내려가도 매출·이탈·성장은 떨어지지 않는다 (완성도는 다음 버전까지의 진행도)
export const quality = (S) => ((S.version || 1) > 1 ? Math.max(70, S.product) : S.product);
export const productHard = (S) => Math.pow((S && S.version) || 1, 1.5);

export function ensureCompany(S) {
  if (!S) return S;
  S.policy ??= { work: 'normal', pay: 'market', welfare: 'basic', office: 'office' };
  S.price ??= 'standard';
  S.morale ??= 65;
  S.projects ??= [];
  S.debt ??= 0;
  S.contractRev ??= 0;
  S.contractCount ??= 0;
  S.arpuMult ??= 1;
  S.version ??= 1; // 제품 버전 (완성도 100마다 메이저 업데이트)
  S.capMult ??= 1;
  // 시장 확장 단계 (예전 저장: 끝낸 확장 개수, 그보다 전에는 해외 진출만 있었다)
  S.expandLv ??= S.expansions ? Object.keys(S.expansions).length : S.capMult > 1 ? 1 : 0;
  S.aiBoost ??= 0;
  S.goodHires ??= 0;
  S.hist ??= [];
  S.burnExtra ??= 0;
  S.logo ??= '🚀';
  S.staff ??= [];
  syncStaff(S);
  return S;
}
export function revenueOf(s) {
  const S = ensureCompany(s.startup);
  if (!S) return 0;
  const sec = SECTORS.find((x) => x.id === S.sector);
  const base = S.stage < 2 && S.users < 500 ? 0 : S.users * sec.arpu * PRICE[S.price].arpu * S.arpuMult * Math.min(1, quality(S) / 70) * (1 + 0.15 * ((S.version || 1) - 1));
  return Math.round(base + S.contractRev);
}
// 월 비용 내역
export function costsOf(s) {
  const S = ensureCompany(s.startup);
  if (!S) return {};
  const sec = SECTORS.find((x) => x.id === S.sector);
  const pay = POLICY.pay.options[S.policy.pay];
  const wf = POLICY.welfare.options[S.policy.welfare];
  const of = POLICY.office.options[S.policy.office];
  return {
    인건비: Math.round(staffPay(S) * pay.perHead),
    복지: S.team * wf.perHead,
    사무실: Math.round((100 + (S.stage >= 3 ? 300 : 0) + S.team * 20) * of.cost),
    서버: Math.round(sec.burn * (S.stage >= 3 ? 1 : 0.5) + S.users * 0.002),
    마케팅: s.focus.includes('marketing') ? 300 : 0,
    프로젝트: S.projects.reduce((t, p) => t + p.cost, 0),
    대표급여: S.ceoPay,
    PR: s.focus.includes('pr') ? 150 : 0,
    이자: Math.round(S.debt * LOAN_RATE),
    기타: Math.round(S.burnExtra),
  };
}
export function burnOf(s) {
  if (!s.startup) return 0;
  const total = Object.values(costsOf(s)).reduce((t, v) => t + v, 0);
  return Math.max(50, Math.round(total * (s.focus.includes('cost') ? 0.85 : 1)));
}
export function runway(s) {
  const S = s.startup;
  if (!S) return Infinity;
  const net = burnOf(s) - revenueOf(s);
  if (net <= 0) return Infinity;
  return Math.max(0, S.cash / net);
}

export function rankName(s) {
  const r = RANKS[s.rank];
  if (!r) return '';
  return s.flags.manager && r.managerName ? r.managerName : r.name;
}

export function reflection(s) {
  const yrs = Math.floor(s.careerMonths / 12);
  if (s.mode === 'ceo') return `${s.startup.name} 대표. 경력 ${yrs}년, 통장 ${won(s.assets)}. 회고: "잠은 나중에 자자."`;
  if (s.mode === 'jobless' && s.careerMonths === 0) return `아직 취준생. 통장 ${won(s.assets)}. 회고: "Hello World는 이미 충분히 출력했다."`;
  const where = s.company ? `${s.company.name} ${rankName(s)}` : '잠시 쉬는 중';
  return `${where}, 경력 ${yrs}년, 통장 ${won(s.assets)}. 회고: "${yrs >= 5 ? '버그보다 사람이 어렵다.' : '아직 배울 게 산더미다.'}"`;
}

// ───── 창업 회사 직원 ─────
// 역할마다 잘하는 능력이 다르다. 능력이 높을수록 월급(배율)도 높다.
export const ROLES = {
  dev: { name: '개발자', main: 'dev' },
  design: { name: '디자이너', main: 'design' },
  mkt: { name: '마케터', main: 'comm' },
  sales: { name: '영업', main: 'comm' },
};
export const STAFF_STATS = [['dev', '개발'], ['design', '설계·디자인'], ['comm', '소통·영업'], ['loyal', '충성도']];
const rnd = (a, b) => Math.round(a + Math.random() * (b - a));
const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function staffOvr(p) {
  const main = ROLES[p.role].main;
  return Math.round(p[main] * 0.6 + ((p.dev + p.design + p.comm - p[main]) / 2) * 0.25 + p.loyal * 0.15);
}
// quality: 0(평범) ~ 1(좋은 인재가 오기 쉬움)
export function genPerson(quality = 0.5, role) {
  role ??= pickOne(['dev', 'dev', 'dev', 'design', 'mkt', 'sales']);
  const base = 25 + quality * 25;
  const p = {
    id: Math.random().toString(36).slice(2, 8),
    name: pickOne(SURNAMES) + pickOne(GIVEN),
    role,
    dev: rnd(base - 15, base + 25),
    design: rnd(base - 15, base + 25),
    comm: rnd(base - 15, base + 25),
    loyal: rnd(30, 90),
  };
  const main = ROLES[role].main;
  p[main] = Math.min(95, p[main] + rnd(15, 35));
  for (const k of ['dev', 'design', 'comm']) p[k] = Math.max(5, Math.min(95, p[k]));
  p.ovr = staffOvr(p);
  p.payMult = Math.round((0.75 + p.ovr / 160) * 100) / 100;
  p.sign = 100 + Math.max(0, p.ovr - 50) * 15; // 채용 계약금
  return p;
}
// 팀원 수(S.team)와 직원 명단을 맞춘다 (이벤트로 팀원이 늘거나 줄 때)
export function syncStaff(S) {
  S.staff ??= [];
  while (S.staff.length < S.team) { const p = genPerson(0.45); p.joinedT = S.lastT ?? 0; S.staff.push(p); }
  while (S.staff.length > S.team) {
    let wi = 0;
    S.staff.forEach((p, i) => { if (p.loyal < S.staff[wi].loyal) wi = i; });
    S.staff.splice(wi, 1);
  }
}
export function staffPay(S) {
  return (S.staff || []).reduce((t, p) => t + (p.payMult || 1), 0);
}
