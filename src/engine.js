// 게임 엔진. DOM을 모른다. UI와 자동 테스트가 같은 함수를 쓴다.
import {
  ORIGINS, FAMILIES, TALENTS, PERSONALITIES, FIELDS, PREV_JOBS, COMPANY_TYPES, COMPANY_PREFIX, COMPANY_SUFFIX,
  RANKS, FOCUS, FOCUS_EMPLOYED, FOCUS_JOBLESS, CEO_FOCUS, FOCUS_MAX, CEO_FOCUS_MAX, MARKETS, OVERTIME_MULT, START_YEAR, SURNAMES, GIVEN, SECTORS,
} from './data/config.js';
import { EVENTS } from './data/events.js';
import { ENDINGS, TITLES } from './data/endings.js';
import { BAMBOO } from './data/bamboo.js';
import {
  attachHelpers, migrateStats, ensureCompany, recomputeSkill, focusGain, STAT_LABEL, dateOf, dateStr, addMod, modMult, modSum, pruneMods, clearScope, gain, applyEffects, log, queue, schedule, rankName,
} from './core.js';
import * as SU from './startup.js';
import * as SC from './school.js';
import * as CO from './company.js';
import * as HL from './health.js';
import { HEALTH_EVENTS } from './data/health.js';
import { DEV_EVENTS } from './data/devlife.js';
import { devScene, SNIPPETS } from './data/snippets.js';
const DEV_BY_ID = Object.fromEntries(DEV_EVENTS.map((e) => [e.id, e]));
import { CATEGORIES } from './data/abilities.js';
import { MOD_STATUS, TRAITS } from './data/status.js';
import { SCHOOL_EVENTS, allowanceOf, STAGE_PAY, STAGE_PAY_NAME } from './data/school.js';
import { LIFE_EVENTS } from './data/life.js';
import { SPOTLIGHT_EVENTS } from './data/spotlight.js';
import { CEREMONY_EVENTS } from './data/ceremony.js';
import * as LIFE from './life.js';
import { statCheck, clampP, clamp, rand, randInt, pick, chance, weighted, won, has } from './rules.js';

// 연봉이 높을수록 인상률이 줄어든다 (1억 언저리부터 체감)
export const damp = (s, pct) => pct * clamp(1.3 - s.salary / 14000, 0.05, 1);

const ALL_EVENTS = [...EVENTS, ...SCHOOL_EVENTS, ...LIFE_EVENTS, ...SPOTLIGHT_EVENTS, ...CEREMONY_EVENTS, ...HEALTH_EVENTS];
export const EV = Object.fromEntries(ALL_EVENTS.map((e) => [e.id, e]));
export const typeOf = (id) => COMPANY_TYPES.find((x) => x.id === id);
const W = (e, s) => (typeof e.weight === 'function' ? e.weight(s) : e.weight || 0);
// 같은 이벤트가 너무 자주 나오지 않게: 마지막으로 나온 뒤 cooldown개월 지나야 다시 뽑힌다
const cooled = (e, s) => s.t - ((s.seen || {})[e.id] ?? -999) >= (e.cooldown ?? (e.student ? 12 : 6));
const markSeen = (s, ev) => { s.seen ??= {}; s.seen[ev.id] = s.t; s.seenN ??= {}; s.seenN[ev.id] = (s.seenN[ev.id] || 0) + 1; };
// 이미 본 이벤트는 볼수록 뽑힐 확률이 크게 줄어든다 (안 본 이벤트를 먼저)
const fresh = (e, s) => 1 / Math.pow(1 + 2 * ((s.seenN || {})[e.id] || 0), 2);
// 원래 드문 이벤트(가중치 0.15 이하, 예: 인수 제안)는 안 봤다고 더 자주 뜨지 않게 풀 평균 배율을 따른다
function pickFresh(pool, s) {
  if (!pool.length) return null;
  const avg = pool.reduce((t, e) => t + fresh(e, s), 0) / pool.length;
  return weighted(pool, (e) => W(e, s) * (W(e, s) <= 0.15 ? Math.min(fresh(e, s), avg) : fresh(e, s)));
}

// ───────────── 탄생 ─────────────
export function randomName() {
  return pick(SURNAMES) + pick(GIVEN);
}

// 태어날 때 정해지는 것: 집안, 재능, 성격, 생일. 나머지는 플레이어의 선택으로 정해진다.
export function rollBirth(gender = 'random') {
  return {
    gender: gender === 'M' || gender === 'F' ? gender : Math.random() < 0.5 ? 'M' : 'F',
    family: weighted(FAMILIES),
    talent: pick(TALENTS),
    personality: pick(PERSONALITIES),
    birthMonth: randInt(1, 12),
  };
}

export const BIRTH_YEAR = 2004;

export function createGame(name, roll) {
  const s = {
    v: 2,
    name: name || randomName(),
    origin: null, originName: '학생', prevJob: null,
    family: roll.family.id, talent: roll.talent.id, personality: roll.personality.id, field: null, gender: roll.gender,
    baseYear: BIRTH_YEAR, startAge: 0, age: 0, startMonth: roll.birthMonth, t: 0,
    stats: { skill: 0, coding: 0, algo: 0, design: 0, comm: 10, academic: 0, mental: 70, health: 80, network: 5 },
    assets: 0, // 모든 집안이 0원에서 시작한다
    familyStartup: !!roll.family.startup,
    salary: 0, careerMonths: 0, burnout: 0, commits: 0, incidents: 0, jobChanges: 0, maxSalary: 0,
    mode: 'student', school: { stage: 'baby', startT: 0, until: null },
    joblessMonths: 0, jobDeadline: 24, job07Asked: false, firstJob: true,
    company: null, rank: 0, rankT: 0, promo: 0, lastTitle: '학생',
    focus: ['k_play', 'k_read'],
    items: { monitor: 0, keyboard: 0, chair: 0, ai: 0, gym: 0, house: 0, cert: 0 },
    flags: {}, counters: {}, done: [], mods: [], scheduled: [], queue: [], pending: null,
    market: 'normal', marketUntil: 1e9,
    log: [], quarters: [], qAcc: { sum: 0, n: 0, work: 0 },
    heldOffer: null, app: null, tmp: {},
    healthZero: 0, leaveMonths: 0, negMonths: 0, lastApplyT: -99, codingStreak: 0,
    codingPrep: 0, portfolioBonus: 0, lastSideT: -99,
    record: { bestCodingStreak: 0, longestTenure: 0, bigLead: false, reachedCTO: false, maxPivots: 0, maxValuation: 0, exitAmount: 0, startups: [], companies: [] },
    startup: null, startupCount: 0, lastStartup: null,
    ending: null, endT: null, result: null,
  };
  attachHelpers(s);
  s.abil = {};
  for (const c of CATEGORIES) for (const [id] of c.subs) s.abil[id] = c.id === 'comm' ? 6 : c.id === 'grit' ? 12 : c.id === 'growth' ? 15 : 0;
  s.abilYear = {};
  recomputeSkill(s);
  LIFE.ensureLife(s);
  log(s, 'chore', 'init: 응애. 세상에 Hello World를 출력했다');
  log(s, 'feat', `${s.name} 태어남 (${FAMILIES.find((f) => f.id === s.family).name} 집안)`);
  advance(s);
  return s;
}

export const fieldName = (s) => (FIELDS.find((f) => f.id === s.field) || { name: '분야 미정' }).name;
export function companyName(s) {
  let n;
  do n = pick(COMPANY_PREFIX) + pick(COMPANY_SUFFIX);
  while (s && s.company && s.company.name === n);
  return n;
}

// ───────────── 저장 ─────────────
export function serialize(s) {
  return JSON.stringify(s);
}
export function deserialize(str) {
  const s = attachHelpers(JSON.parse(str));
  migrateStats(s);
  LIFE.ensureLife(s);
  // 상점이 없어졌으니 예전에 산 장비 효과도 거둔다
  if (s.items) for (const k of ["monitor", "keyboard", "chair", "ai", "gym", "cert"]) s.items[k] = 0;
  if (s.startup) ensureCompany(s.startup);
  HL.ensureMed(s);
  return s;
}

// ───────────── 집중 ─────────────
export function focusOptions(s) {
  if (s.mode === 'student') return SC.schoolFocusOptions(s);
  const fam = s.love && (s.love.status === 'dating' || s.love.status === 'married' || s.kids.length) ? [{ id: 'family', ...FOCUS.family }] : [];
  if (s.mode === 'ceo') return Object.keys(CEO_FOCUS).map((id) => ({ id, ...CEO_FOCUS[id] })).concat(fam);
  const ids = s.mode === 'employed' ? FOCUS_EMPLOYED : s.mode === 'leave' ? FOCUS_JOBLESS.filter((x) => x !== 'portfolio') : FOCUS_JOBLESS;
  return ids.map((id) => ({ id, ...FOCUS[id] })).concat(fam);
}
// 집중 항목을 고르면 한 달 동안 무엇이 얼마나 바뀌는지 미리 계산한다.
// 지금 상태를 복사해 그 항목 하나만 한 달 돌려 본다 (성격·재능·장비·야근 보정과 스탯 상한이 그대로 반영된다).
// 같은 달·같은 스탯이면 다시 계산하지 않는다.
const previewCache = new Map();
export function focusPreview(s, fid) {
  const key = `${s.t}|${s.mode}|${fid}|${JSON.stringify(s.stats)}`;
  if (previewCache.has(key)) return previewCache.get(key);
  let out = {};
  try {
    const c = deserialize(serialize(s));
    c.focus = [fid];
    c.focusFx = {};
    // 이미 거의 꽉 찬 스탯(멘탈 100 등)은 더 오를 수 없어 0으로 보이므로, 잠깐 낮춰서 항목 본래의 효과를 보여 준다
    for (const k of Object.keys(c.stats)) if (typeof c.stats[k] === 'number' && c.stats[k] > 95) c.stats[k] = 90;
    c.pending = null;
    c.queue = [];
    if (c.mode === 'student') SC.schoolMonth(c);
    else if (c.mode === 'ceo') SU.startupMonth(c, ctx(c));
    else personMonth(c);
    out = (c.focusFx || {})[fid] || {};
  } catch { out = {}; }
  if (previewCache.size > 300) previewCache.clear();
  previewCache.set(key, out);
  return out;
}

// 대표일 때: 회사 경영 방침은 최대 2개, 개인 생활(휴식·운동·가족)은 따로 1개
export const PERSONAL_FOCUS = ['rest', 'exercise', 'family', 'selfdev'];
export function setFocus(s, list) {
  const allowed = focusOptions(s).map((f) => f.id);
  let next = list.filter((f) => allowed.includes(f));
  if (s.mode === 'ceo') {
    const co = next.filter((f) => !PERSONAL_FOCUS.includes(f)).slice(-CEO_FOCUS_MAX);
    const me = next.filter((f) => PERSONAL_FOCUS.includes(f)).slice(-1);
    next = [...co, ...me];
  } else next = next.slice(0, FOCUS_MAX);
  if (next.includes('side') && !s.focus.includes('side') && s.t - s.lastSideT >= 6) {
    s.counters.sideStarts = (s.counters.sideStarts || 0) + 1;
    s.lastSideT = s.t;
  }
  s.focus = next;
}
function sanitizeFocus(s) {
  const allowed = focusOptions(s).map((f) => f.id);
  let f = s.focus.filter((x) => allowed.includes(x));
  if (s.mode === 'employed') f = f.map((x) => x);
  if (!f.length && s.mode === 'student') f = SC.schoolFocusOptions(s).slice(0, 2).map((x) => x.id);
  if (!f.length) f = s.mode === 'employed' ? ['work', 'exercise'] : s.mode === 'ceo' ? ['product', 'sales'] : s.mode === 'leave' ? ['rest', 'exercise'] : ['portfolio', 'study'];
  if (s.mode === 'employed' && s.focus.includes('portfolio') && !f.includes('work')) f.unshift('work');
  s.focus = f.slice(0, FOCUS_MAX);
}

// ───────────── 한 달 ─────────────
export function tick(s) {
  if (s.ending || s.pending) return;
  if (s.queue.length) { advance(s); return; }
  s.t += 1;
  s.tmp = {};
  s.focusFx = {};
  if (s.t % 12 === 0) s.abilYear = {};
  s.age = s.startAge + Math.floor(s.t / 12);
  const { m } = dateOf(s);
  pruneMods(s);

  if (s.mode === 'student') {
    SC.schoolMonth(s);
    commonMonth(s);
    if (s.age >= 16) LIFE.lifeMonth(s);
    s.assets += modSum(s, 'assetsPerMonth');
    if (s.t - (s.lastRandT ?? -99) >= 3 && Math.random() < (s.school.stage === 'baby' ? 0.08 : s.school.stage === 'univ' ? 0.25 : 0.16)) {
      const pool = ALL_EVENTS.filter((e) => e.student && (!e.once || !s.done.includes(e.id)) && cooled(e, s) && (!e.cond || e.cond(s)) && W(e, s) > 0);
      const ev = pickFresh(pool, s);
      if (ev) { markSeen(s, ev); queue(s, ev.id); s.lastRandT = s.t; }
    }
    devRoll(s, 0.12);
    SC.schoolFixed(s);
    advance(s);
    return;
  }

  // 엔딩 뒤 다시 일하던 사람은 60세에 은퇴하며 게임이 끝난다. 예전 저장의 은퇴 생활도 여기서 끝낸다
  // (회사를 운영 중인 대표는 직접 물러날 때까지 계속 경영한다)
  if (s.ext && s.mode !== 'student' && s.mode !== 'ceo' && (s.age >= 60 || s.mode === 'retired')) { end(s, 'end_retire', true); return; }

  // 1. 집중 항목에 따른 스탯 변화
  if (s.mode === 'ceo') {
    SU.startupMonth(s, ctx(s));
    // 60세가 넘은 대표도 늙는다 (은퇴 생활과 같은 속도)
    if (s.ext && s.age >= 60 && s.mode === 'ceo') s.stats.health = Math.max(0, s.stats.health - (0.12 + (s.age - 60) * 0.012));
    // 65세부터는 몸이 갑자기 경영을 허락하지 않을 수 있다 (75세 연 12%, 85세 연 22% 정도)
    if (s.ext && s.age >= 65 && s.mode === 'ceo' && Math.random() < (s.age - 64) * 0.001) { stepDown(s, '갑자기 쓰러져 병원에 실려 갔다. ', 'end_health'); return; }
  } else personMonth(s);
  commonMonth(s);

  // 2. 연봉 정산과 생활비, 집·가족
  money(s);
  LIFE.lifeMonth(s);
  if (s.mode === 'employed' || s.mode === 'ceo') s.careerMonths += 1;
  if (s.mode === 'employed') {
    s.record.longestTenure = Math.max(s.record.longestTenure, s.t - s.company.joinedT);
    if (s.company.type === 'big' && !s.company.acquired && s.rank >= 3 && s.t - s.rankT >= 36) s.record.bigLead = true;
    if (s.rank >= 4) s.record.reachedCTO = true;
  }

  // 3. 랜덤 이벤트 (선택지) + 개발 일상 (로그)
  rollEvents(s);
  devRoll(s, 0.22);

  // 4. 고정 이벤트
  fixedEvents(s, m);

  // 5. 생활비 대출과 엔딩 조건
  LIFE.debtMonth(s, (id) => end(s, id));
  checkEndings(s);

  // 커리어 지도
  s.qAcc.sum += s.stats.mental; s.qAcc.n += 1;
  if (s.mode === 'employed' || s.mode === 'ceo') s.qAcc.work += 1;
  if (m % 3 === 0) {
    const avg = s.qAcc.sum / Math.max(1, s.qAcc.n);
    const code = s.qAcc.work * 2 < s.qAcc.n ? '-' : avg >= 60 ? 'A' : avg >= 30 ? 'B' : 'C';
    s.quarters.push(code);
    s.qAcc = { sum: 0, n: 0, work: 0 };
  }

  advance(s);
}

function personMonth(s) {
  const otm = s.mode === 'employed' && s.company ? OVERTIME_MULT[s.company.overtime] : 1;
  for (const f of s.focus) {
    const F = FOCUS[f];
    if (!F) continue;
    let { skill: sk = 0, mental: me, health: he, network: ne } = F;
    let subMult = 1;
    if (s.personality === 'introvert' && ['work', 'study', 'side', 'portfolio'].includes(f)) subMult *= 1.1;
    if (f === 'work') {
      subMult *= 1 + 0.1 * s.items.monitor;
      he *= otm;
      if (otm > 1) me *= 1.15;
      const eff = 1 + modSum(s, 'workEff') + (s.items.ai > 0 ? 0.15 : 0);
      s.promo += 2 * eff * (0.8 + (s.abil.focus || 0) / 250);
      s.commits += Math.round(40 * eff);
    }
    if (f === 'side') {
      if (s.talent === 'otaku') { subMult *= 2; ne *= 2; }
      s.counters.sideMonths = (s.counters.sideMonths || 0) + 1;
      s.commits += 25;
    }
    if (f === 'exercise') he *= (s.items.gym ? 1.5 : 1) * modMult(s, 'exerciseEff');
    if (f === 'rest') s.burnout = Math.max(0, s.burnout - 10);
    if (f === 'family' && s.mode === 'employed') s.promo = Math.max(0, s.promo - 0.5);
    if (f === 'study') { s.codingPrep = Math.min(0.2, s.codingPrep + 0.02); s.commits += 5; }
    if (f === 'portfolio') { s.portfolioBonus = Math.min(0.2, s.portfolioBonus + 0.02); s.commits += 30; }
    for (const [k, v] of Object.entries(F.sub || {})) focusGain(s, f, k, v * subMult);
    focusGain(s, f, 'skill', sk); focusGain(s, f, 'mental', me); focusGain(s, f, 'health', he); focusGain(s, f, 'network', ne);
  }
  if (!has(s, 'study')) s.codingPrep = Math.max(0, s.codingPrep - 0.005);

  if (s.mode === 'employed') {
    // 일하면서 자연히 느는 것: 코딩, 연차가 쌓일수록 설계와 소통
    gain(s, 'coding', 0.25);
    gain(s, 'design', 0.15 + 0.1 * Math.min(s.rank, 3));
    gain(s, 'comm', 0.1 + 0.08 * Math.min(s.rank, 3));
    gain(s, 'mental', -0.15 * otm);
    gain(s, 'health', -0.2 * otm);
    s.promo += 0.5;
    s.commits += Math.round(60 * otm);
  } else if (s.mode === 'jobless') {
    gain(s, 'mental', ['rich', 'comfy'].includes(s.family) ? -0.1 : -0.35);
  } else if (s.mode === 'leave') {
    gain(s, 'mental', 2); gain(s, 'health', 1.5);
    s.burnout = Math.max(0, s.burnout - 5);
  }
}

function commonMonth(s) {
  for (const k of ['skill', 'mental', 'health', 'network']) {
    const v = modSum(s, `${k}PerMonth`);
    if (v) gain(s, k, v);
  }
  if (s.items.keyboard) gain(s, 'mental', 0.2 * s.items.keyboard);
  if (s.age >= 40) gain(s, 'health', -0.15);
  HL.healthMonth(s);
  if (s.stats.mental < 30) s.burnout = Math.min(100, s.burnout + 5 * (s.personality === 'ambitious' ? 1.1 : 1));
  else if (s.stats.mental >= 60) s.burnout = Math.max(0, s.burnout - 1);
}

function money(s) {
  if (s.mode === 'employed') {
    // 월급의 70%가 쌓이되, 고연봉 구간은 세금·생활비로 저축률이 낮아진다
    const y = s.salary;
    const saved = Math.min(y, 6000) * 0.7 + Math.max(0, Math.min(y, 15000) - 6000) * 0.4 + Math.max(0, y - 15000) * 0.3;
    s.assets += Math.round(saved / 12);
    s.maxSalary = Math.max(s.maxSalary, s.salary);
  } else if (s.mode === 'jobless' || s.mode === 'leave') {
    if (!['rich', 'comfy'].includes(s.family) && s.home.id !== 'parents') s.assets -= 80;
  }
  s.assets -= [0, 3, 6][s.items.ai] + (s.items.gym ? 8 : 0);
  // 가족 생활비
  if (s.flags.married) s.assets -= 100;
  s.assets += modSum(s, 'assetsPerMonth');
}

function devRoll(s, p) {
  if (Math.random() >= p) return;
  const pool = DEV_EVENTS.filter((e) => cooled({ ...e, cooldown: e.cooldown ?? 12 }, s) && (!e.cond || e.cond(s)));
  const ev = weighted(pool, (e) => (typeof e.w === 'function' ? e.w(s) : e.w || 1) * fresh(e, s));
  if (!ev) return;
  markSeen(s, ev);
  // 창을 띄운다: 코드 자동 작성 / 버그 찾기 / 배포 타이밍
  const sc = devScene(ev);
  s.queue.push({ kind: 'dev', id: ev.id, key: sc.key, game: sc.game });
}

// 개발 창이 끝나면 결과 배율을 받아 효과를 적용한다 (성장은 배율만큼, 손해는 그대로)
export function devResolve(s, mult = 1, note = '') {
  const p = s.pending;
  if (!p || p.kind !== 'dev') return null;
  const ev = DEV_BY_ID[p.id];
  s.pending = null;
  const eff = {};
  for (const [k, v] of Object.entries(ev.eff)) eff[k] = v > 0 && k !== 'commits' ? v * mult : v;
  const before = s.log.length;
  log(s, ev.tag, ev.text + (note ? ` — ${note}` : ''), applyEffects(s, eff), { title: '개발 일상' });
  const lines = s.log.slice(before);
  advance(s);
  return lines;
}

function rollEvents(s) {
  if (s.t - (s.lastRandT ?? -99) >= 3 && Math.random() < 0.16) {
    const pool = ALL_EVENTS.filter((e) => !e.interview && !e.student && (!e.once || !s.done.includes(e.id)) && cooled(e, s) && (!e.cond || e.cond(s)) && W(e, s) > 0);
    const ev = pickFresh(pool, s);
    if (ev) { markSeen(s, ev); queue(s, ev.id); s.lastRandT = s.t; }
  }
  if (s.mode === 'employed') {
    let p = has(s, 'jobprep') ? 0.15 : 0;
    if (modMult(s, 'jobOffer') > 1) p = Math.max(p, 0.06) * modMult(s, 'jobOffer');
    if (chance(p)) {
      const tp = pickType(s, 'better');
      s.tmp.offerType = tp.id;
      s.tmp.offerTypeName = `(${tp.name})`;
      queue(s, 'car_00');
    }
  }
  if (has(s, 'side') && !s.done.includes('side_01') && chance(s.talent === 'otaku' ? 0.04 : 0.02)) {
    s.done.push('side_01');
    queue(s, 'side_01');
  }
  if (s.burnout >= 100 && s.mode !== 'leave' && !s.queue.some((q) => q.id === 'life_03')) queue(s, 'life_03');
  // 조기 은퇴 제안: 보통 1년마다, 두 번 이상 거절하면 3년·6년…으로 점점 뜸하게 묻는다
  const fireNo = s.counters.fireNo || 0;
  const fireGap = fireNo >= 2 ? 36 * (fireNo - 1) : 12;
  if (s.assets + LIFE.homeEquity(s) - s.debt >= 200000 && s.age < 45 && s.t - (s.flags.fireAsk ?? -99) >= fireGap) {
    s.flags.fireAsk = s.t;
    queue(s, 'sys_fire');
  }
}

function fixedEvents(s, m) {
  if (s.mode === 'employed' && s.t - s.company.joinedT >= 1) {
    const yrs = (s.t - s.company.joinedT) / 12;
    if (m === 1) {
      promotionReview(s);
      if (yrs >= 0.5) {
        const T = typeOf(s.company.type);
        s.tmp.raise = randInt(T.raise[0], T.raise[1]) + (s.market === 'boom' ? 2 : 0) - (s.market === 'freeze' ? 1 : 0);
        queue(s, 'sys_nego');
      }
    }
    if (m === 2 && yrs >= 0.5) queue(s, 'money_02');
  }
  if (m === 10) queue(s, 'life_04');
  if (s.age === 30 && !s.done.includes('life_08') && s.startAge < 30) queue(s, 'life_08');
  if (s.age === 40 && !s.done.includes('life_09')) queue(s, 'life_09');

  if (s.mode === 'jobless') {
    s.joblessMonths += 1;
    if (s.joblessMonths >= 12 && !s.job07Asked) { s.job07Asked = true; queue(s, 'job_07'); }
    if (s.joblessMonths >= s.jobDeadline) end(s, 'end_other');
    if (s.flags.lateFail && s.joblessMonths >= 12) end(s, 'end_startup_fail');
  }
  if (s.mode === 'leave') {
    s.leaveMonths -= 1;
    if (s.leaveMonths <= 0) {
      s.mode = s.company ? 'employed' : 'jobless';
      sanitizeFocus(s);
      log(s, 'chore', s.company ? '휴직을 마치고 복직했다' : '쉬는 기간이 끝났다');
    }
  }
  // 예약된 이벤트
  const due = s.scheduled.filter((x) => x.t <= s.t);
  s.scheduled = s.scheduled.filter((x) => x.t > s.t);
  for (const d of due) {
    const ev = EV[d.id];
    if (ev && (!ev.cond || ev.cond(s))) queue(s, d.id);
  }
  // 업계 상황
  if (s.t >= s.marketUntil) {
    const keys = Object.keys(MARKETS).filter((k) => k !== s.market);
    const next = weighted(keys, (k) => MARKETS[k].w);
    s.market = next;
    s.marketUntil = s.t + randInt(24, 48);
    log(s, 'hotfix', `업계 상황: ${MARKETS[next].name} — ${MARKETS[next].msg}`, '', { market: true });
  }
  // 회사 재무 상태 (분기)
  if (m % 3 === 0 && s.mode === 'employed') {
    const c = s.company;
    const T = typeOf(c.type);
    if (T.startup) c.finance = clamp(c.finance + randInt(-12, 11) + (s.market === 'boom' ? 4 : s.market === 'freeze' ? -6 : 0), 0, 100);
    else c.finance = clamp(c.finance + randInt(-3, 3) - (s.market === 'freeze' ? 1 : 0), 30, 95);
  }
}

function promotionReview(s) {
  if (s.t - s.company.joinedT < 6) return;
  const st = s.stats;
  const ok = [
    s.careerMonths >= 36,
    s.careerMonths >= 84 && st.skill >= 60 && st.design >= 55,
    s.t - s.rankT >= 24 && st.network >= 50 && st.comm >= 45 && !s.flags.manager,
  ][s.rank];
  if (!ok) return;
  const T = typeOf(s.company.type);
  let p = 0.18 + s.promo * 0.012 + (st.skill - 50) * 0.004 + (st.design - 50) * 0.003 + (st.comm - 40) * 0.004 + (st.network - 30) * 0.002 + T.promoMod;
  if (s.personality === 'ambitious') p += 0.1;
  if (s.personality === 'balance') p -= 0.1;
  if (s.talent === 'nunchi') p += 0.05;
  // 이 회사에서의 이력
  if (s.company.seniorAlly) p += 0.05;
  if (s.company.faction === 'win') p += 0.08;
  if (s.company.faction === 'lose') p -= 0.08;
  if (Math.random() < clampP(p)) {
    const old = RANKS[s.rank].mult;
    s.rank += 1;
    s.salary = Math.round(s.salary * (1 + damp(s, (RANKS[s.rank].mult / old - 1) * 100) / 100));
    s.rankT = s.t; s.promo = 0;
    log(s, 'feat', `${rankName(s)}(으)로 승진 — 연봉 ${won(s.salary)}`, applyEffects(s, { mental: 8 }));
  } else {
    log(s, 'revert', '승진 심사에서 떨어졌다', applyEffects(s, { mental: -10 }));
  }
}

function checkEndings(s) {
  if (s.ending) return;
  // 멘탈 0은 게임오버가 아니다. 회복 방법을 고르게 한다.
  if (s.stats.mental <= 0) {
    s.stats.mental = 5;
    s.counters.mentalBreaks = (s.counters.mentalBreaks || 0) + 1;
    if (!s.queue.some((q) => q.id === 'life_break' || q.id === 'life_03')) queue(s, 'life_break');
  }
  // 엔딩 뒤에도 경영하던 대표가 쓰러지면 경영에서 물러나 은퇴 생활로 간다
  if (s.stats.health <= 0 && s.ext && s.mode === 'ceo' && s.healthZero >= 1) return stepDown(s, '건강이 더는 버티지 못했다. ', 'end_health');
  if (s.stats.health <= 0) {
    if (s.healthZero >= 1) return end(s, 'end_health', true);
    s.healthZero = 1;
    s.stats.health = 35;
    queue(s, 'sys_health');
    if (s.mode === 'employed') doLeave(s, 3);
  }
  if (s.age >= 55) finalJudge(s);
}

function finalJudge(s) {
  if (s.startupCount >= 3) return end(s, 'end_serial');
  if (s.record.reachedCTO) return end(s, 'end_cto');
  if (s.flags.abroad) return end(s, 'end_global');
  if (s.flags.declinedManager && !s.flags.manager && s.stats.skill >= 85 && s.mode !== 'ceo') return end(s, 'end_master');
  return end(s, 'end_retire');
}

// 끝날 때 아직 운영 중인 회사의 가치와 내 지분 가치
function heldStake(s) {
  const S = s.startup;
  if (!S || s.mode !== 'ceo') return;
  const rec = s.record.startups[s.record.startups.length - 1];
  if (!rec || rec.exit) return;
  const val = Math.max(S.valuation || 0, CO.estValue(s));
  rec.maxValuation = Math.max(rec.maxValuation || 0, val);
  rec.endValuation = val;
  rec.held = Math.round(val * (S.equity ?? 1));
  s.record.maxValuation = Math.max(s.record.maxValuation, val);
}

// force: 엔딩 뒤 이어 사는 중에도 진짜로 끝낸다 (물러나기·정년·매각)
export function end(s, id, force = false) {
  if (s.ending) return;
  if (s.ext && !force) { if (id === 'end_bankrupt') personalRecovery(s); return; }
  s.ending = id;
  s.endT = s.t;
  if (s.mode === 'employed' && s.company) s.lastTitle = `${s.company.name} ${rankName(s)}`;
  if (s.mode === 'ceo' && s.startup) s.lastTitle = `${s.startup.name} 대표`;
  heldStake(s);
  const E = ENDINGS[id];
  log(s, E.tag, E.log, '', { ending: true });
  s.pending = null;
  s.queue = [];
  s.app = null;
  s.result = buildResult(s);
}

// 엔딩 뒤 계속 경영하던 대표가 물러난다 → 게임이 끝난다 (지분 가치는 결과 카드에 남는다)
export function stepDown(s, why = '', id = 'end_ceo_retire') {
  if (s.mode !== 'ceo' || !s.startup) return false;
  log(s, 'chore', `${why}${s.age}세, ${s.startup.name} 대표에서 물러난다`);
  end(s, id, true);
  return true;
}

// 엔딩 뒤 이어 사는 중에 플레이어가 직접 그만두고 결산한다 (설정 창의 버튼)
export function wrapUp(s) {
  if (!s.ext || s.ending) return false;
  s.pending = null;
  s.queue = [];
  s.app = null;
  if (s.mode === 'ceo' && s.startup) return stepDown(s, '이쯤에서 마무리하기로 했다. ');
  log(s, 'chore', `${s.age}세, 이쯤에서 이야기를 마무리하기로 했다`);
  end(s, s.age >= 55 ? 'end_retire' : 'end_wrapup', true);
  return true;
}

// 엔딩 뒤 이어 갈 수 있는가: 55세 전이면 다시 일을 찾고, 55세 이후에는 회사를 운영 중인 대표만 계속 경영한다
export function canContinue(s) {
  if (!s || !s.ending || s.ending === 'end_death' || s.ext) return false;
  if (s.age < 55) return true;
  return s.mode === 'ceo' && !!s.startup && !['end_exit', 'end_bankrupt', 'end_health'].includes(s.ending);
}

// 엔딩을 본 뒤 계속 살아간다
export function continueLife(s) {
  if (!canContinue(s)) return false;
  s.ext = { from: s.ending, fromName: ENDINGS[s.ending].name, age: s.age, t: s.t };
  s.ending = null;
  s.recorded = false;
  s.pending = null;
  s.queue = [];
  // 회사를 운영 중이면 은퇴하지 않고 계속 경영한다 (경영실에서 직접 물러날 수 있다)
  if (s.age >= 55 && s.mode === 'ceo' && s.startup) {
    s.healthZero = 0;
    s.stats.health = Math.max(s.stats.health, 35);
    s.stats.mental = Math.max(s.stats.mental, 35);
    sanitizeFocus(s);
    log(s, 'refactor', `${s.age}세, 은퇴는 아직이다. ${s.startup.name}를 계속 이끈다 (경영실에서 언제든 물러날 수 있다)`);
    return true;
  }
  // 다시 시작: 하던 일은 정리하고 취업 준비부터
  if (s.mode === 'ceo' && s.startup) { s.lastStartup = s.startup; s.startup = null; }
  if (s.mode === 'employed' || s.mode === 'leave') { s.company = null; s.salary = 0; }
  s.mode = 'jobless';
  s.joblessMonths = 0; s.jobDeadline = 9999; s.job07Asked = true; s.flags.lateFail = false;
  s.stats.health = Math.max(s.stats.health, 35); s.healthZero = 0;
  s.stats.mental = Math.max(s.stats.mental, 35); s.burnout = Math.min(s.burnout, 40);
  if (s.debt > 0 && s.debtDue !== null && s.t >= s.debtDue) personalRecovery(s);
  sanitizeFocus(s);
  log(s, 'refactor', `${s.age}세, 다시 시작한다. 60세가 되면 은퇴한다`);
  return true;
}

// 여생 중 파산 조건: 게임을 끝내지 않고 개인회생으로 빚을 정리한다
function personalRecovery(s) {
  s.debt = 0; s.debtDue = null;
  s.assets = Math.min(s.assets, 0);
  log(s, 'revert', '빚을 감당할 수 없어 개인회생을 신청했다. 빚은 정리됐지만 남은 것도 없다', applyEffects(s, { mental: -15 }));
}

// ───────────── 이벤트 처리 ─────────────
// 상장·신문 이벤트의 큰 제목
export function renderHeadline(s, ev) {
  if (!ev.headline) return '';
  return typeof ev.headline === 'function' ? ev.headline(s) : ev.headline;
}
export function renderText(s, ev) {
  const raw = typeof ev.text === 'function' ? ev.text(s) : ev.text;
  const cname = s.company ? s.company.name : s.startup ? s.startup.name : '회사';
  return raw.replaceAll('[이름]', s.name).replaceAll('[회사이름]', cname);
}

// 상태창: 지금 걸려 있는 상태(남은 기간 포함)와 과거 선택이 남긴 이력
export function statusList(s) {
  const out = [];
  const byTag = {};
  for (const m of s.mods) {
    if (!m.tag || !MOD_STATUS[m.tag] || m.from > s.t || m.until <= s.t) continue;
    byTag[m.tag] = Math.max(byTag[m.tag] || 0, m.until);
  }
  for (const [tag, until] of Object.entries(byTag)) {
    const M = MOD_STATUS[tag];
    out.push({ name: M.name, kind: M.kind, desc: M.desc, left: until >= 1e8 ? null : until - s.t });
  }
  if (s.mode === 'leave') out.push({ name: '휴직 중', kind: 'neutral', desc: '급여 없음, 회복', left: s.leaveMonths });
  if (s.burnout >= 80) out.push({ name: '번아웃 위험', kind: 'bad', desc: '곧 무너질 수 있다. 휴식이 필요하다' });
  else if (s.burnout >= 50) out.push({ name: '번아웃 조짐', kind: 'bad', desc: '멘탈이 낮은 달이 이어지고 있다' });
  if (s.stats.mental < 25) out.push({ name: '멘탈 위기', kind: 'bad', desc: '멘탈 0이 되면 위험하다' });
  for (const x of HL.healthStatus(s)) out.push(x);
  if (s.stats.health < 30) out.push({ name: '건강 위험', kind: 'bad', desc: '건강 0이면 휴직, 두 번째면 엔딩' });
  if (s.debt > 0) out.push({ name: '생활비 대출', kind: 'bad', desc: `${won(s.debt)} — 기한 안에 못 갚으면 파산`, left: Math.max(0, s.debtDue - s.t), unit: '주' });
  if (s.studentLoan > 0) out.push({ name: '학자금 상환', kind: 'neutral', desc: `남은 ${won(s.studentLoan)}` });
  if (s.flags.pregnant) out.push({ name: '출산 예정', kind: 'good', desc: '곧 아이가 태어난다', left: Math.max(0, s.flags.pregnant + 9 - s.t) });
  if (s.home && s.home.id === 'parents' && s.age >= 28 && s.mode !== 'student') out.push({ name: '독립 압박', kind: 'bad', desc: '부모님 집 · 멘탈 -0.15/월' });
  if (s.love && s.love.status === 'married' && s.t - s.love.since < 24) out.push({ name: '신혼', kind: 'good', desc: '결혼 2년 차까지' });
  if (s.love && s.love.status === 'dating') out.push({ name: '연애 중', kind: 'good', desc: `애정도 ${Math.round(s.love.affection)}` });
  if (s.mode === 'employed' && s.t - s.company.joinedT >= 3) {
    if (s.company.culture === 2) out.push({ name: '나쁜 조직 문화', kind: 'bad', desc: '멘탈 감소 +30%' });
    if (s.company.overtime === 2) out.push({ name: '잦은 야근', kind: 'bad', desc: '건강·멘탈 감소↑' });
  }
  if (s.heldOffer && s.heldOffer.until >= s.t) out.push({ name: '이직 오퍼 보유', kind: 'good', desc: '연봉협상 카드', left: s.heldOffer.until - s.t });
  const traits = TRAITS.filter((x) => { try { return x.show(s); } catch { return false; } }).map((x) => ({ name: x.name(s), kind: x.kind, desc: x.desc }));
  return { status: out, traits };
}

export function visibleChoices(s, ev) {
  return (ev.choices || []).filter((c) => !c.show || c.show(s)).map((c) => ({
    ...c,
    labelText: typeof c.label === 'function' ? c.label(s) : c.label,
    oddsVal: c.check ? c.check(s) : c.odds ? c.odds(s) : null,
    whyText: c.why ? (() => { try { return c.why(s); } catch { return []; } })() : [],
  }));
}

export function advance(s) {
  let guard = 0;
  while (!s.pending && !s.ending && s.queue.length && guard++ < 50) {
    const q = s.queue.shift();
    if (q.kind === 'event') {
      const ev = EV[q.id];
      if (!ev) continue;
      if (ev.cond && !ev.cond(s)) continue;
      if (ev.once && s.done.includes(ev.id)) continue;
      if (ev.once && !s.done.includes(ev.id)) s.done.push(ev.id);
      if (ev.pre) ev.pre(s);
      if (ev.type === 'auto') runAuto(s, ev);
      else s.pending = { kind: 'event', id: ev.id, text: renderText(s, ev), headline: renderHeadline(s, ev) };
    } else if (q.kind === 'apply') {
      openApply(s, q.opts || {});
    } else if (q.kind === 'dev') {
      if (!DEV_BY_ID[q.id]) continue;
      s.pending = { kind: 'dev', id: q.id, key: q.key, game: q.game, text: DEV_BY_ID[q.id].text };
    } else if (q.kind === 'found') {
      if (s.mode === 'ceo') continue;
      s.pending = { kind: 'found', opts: q.opts || {} };
    }
  }
}

function runAuto(s, ev) {
  const text = renderText(s, ev);
  const d = applyEffects(s, ev.effects);
  log(s, ev.tag, text, d, { title: ev.title });
  if (ev.effects && ev.effects.run) ev.effects.run(s, G(s));
}

export function choose(s, idx) {
  const p = s.pending;
  if (!p || p.kind !== 'event') return null;
  const ev = EV[p.id];
  const c = visibleChoices(s, ev)[idx];
  if (!c) return null;
  let ok = null;
  let prob = null;
  let out = c.effects || {};
  if (c.check) {
    prob = c.check(s);
    ok = Math.random() < prob;
    out = (ok ? c.success : c.fail) || {};
  }
  s.pending = null;
  const before = s.log.length;
  const d = applyEffects(s, out);
  // 판정 없는 두 번째 이후 선택지(거절, 미루기 등)는 기본적으로 chore
  const tag = out.tag || (ok === false ? 'revert' : !c.check && idx > 0 ? 'chore' : ev.tag);
  if (out.log !== '') log(s, tag, out.log || c.labelText, d, { title: ev.title });
  if (out.run) out.run(s, G(s));
  const lines = s.log.slice(before);
  advance(s);
  return { ok, prob, lines };
}

// 이벤트 데이터에서 쓰는 엔진 API
function G(s) {
  const last = () => s.log[s.log.length - 1];
  const appendLast = (d) => {
    if (!d) return;
    const L = last();
    if (L) L.delta = L.delta ? `${L.delta}, ${d}` : d;
  };
  return {
    treatDz: (how) => HL.treat(s, how),
    addMod: (k, v, m, o) => addMod(s, k, v, m, o),
    flag: (k, v = true) => { s.flags[k] = v; },
    count: (k, n = 1) => { s.counters[k] = (s.counters[k] || 0) + n; },
    queue: (id) => queue(s, id),
    schedule: (id, m) => schedule(s, id, m),
    apply: (eff) => appendLast(applyEffects(s, eff)),
    startApply: (opts) => { if (s.mode !== 'ceo') s.queue.unshift({ kind: 'apply', opts }); },
    setJobless: (reason) => setJobless(s, reason),
    leave: (m) => doLeave(s, m),
    // force: 플레이어가 직접 고른 엔딩은 엔딩 뒤 이어 사는 중에도 게임을 끝낸다
    end: (id, force = false) => end(s, id, force),
    found: (opts) => s.queue.unshift({ kind: 'found', opts }),
    salaryPct: (p) => { s.salary = Math.round(s.salary * (1 + damp(s, p) / 100)); s.maxSalary = Math.max(s.maxSalary, s.salary); },
    goAbroad: () => goAbroad(s),
    switchField: () => switchField(s),
    cashOptions: (mult) => cashOptions(s, mult),
    gameRelease: (b) => gameRelease(s, b),
    bonus: () => bonus(s, appendLast),
    nego: (k) => nego(s, k),
    coin: () => coin(s),
    closeStartup: () => SU.closeStartup(s, ctx(s)),
    pivot: () => SU.pivot(s),
    injectPersonal: () => SU.injectPersonal(s),
    demoDay: (st) => SU.demoDay(s, st),
    hire: () => SU.hire(s),
    startupLaunch: (b) => SU.startupLaunch(s, b),
    exit: () => SU.exitAcq(s, ctx(s)),
    ipo: () => SU.ipo(s, ctx(s)),
    pitch: (fit) => SU.pitch(s, fit),
    school: (patch) => Object.assign(s.school, patch),
    enterStage: (st, months) => SC.enterStage(s, st, months),
    enterUniv: (uni, major) => SC.enterUniv(s, uni, major),
    enterOtherJob: () => SC.enterOtherJob(s),
    careerStart: (id) => SC.careerStart(s, id),
    setField: (id) => { s.field = id; },
    companyBorrow: () => CO.borrow(s),
    startDating: () => LIFE.startDating(s),
    affection: (d) => LIFE.affection(s, d),
    marry: (kind) => LIFE.marry(s, kind),
    breakup: () => LIFE.breakup(s),
    addKid: (n) => LIFE.addKid(s, n),
    enlistNow: () => SC.enlistNow(s),
    enterMilitary: (k, m) => SC.enterMilitary(s, k, m),
    companyFire: () => CO.fire(s),
  };
}

function ctx(s) {
  return {
    quitCompany: (reason) => quitCompany(s, reason, 'refactor'),
    companyName: () => companyName(s),
    toJobless: () => toJobless(s),
    finalEnd: (id) => end(s, id, true),
    // force: 플레이어가 직접 고른 엔딩은 엔딩 뒤 이어 사는 중에도 게임을 끝낸다
    end: (id, force = false) => end(s, id, force),
  };
}

// ───────────── 고용 상태 ─────────────
function quitCompany(s, reason, tag) {
  const c = s.company;
  if (!c) return;
  s.record.longestTenure = Math.max(s.record.longestTenure, s.t - c.joinedT);
  s.lastTitle = `${c.name} ${rankName(s)}`;
  log(s, tag, `${c.name} ${reason}`);
  clearScope(s, 'company');
  s.company = null;
}
function toJobless(s) {
  s.mode = 'jobless';
  s.joblessMonths = 0;
  s.jobDeadline = 24;
  s.job07Asked = false;
  s.leaveMonths = 0;
  sanitizeFocus(s);
}
export function setJobless(s, reason) {
  if (s.mode === 'ceo') return;
  quitCompany(s, reason, 'revert');
  toJobless(s);
}
function doLeave(s, months) {
  if (s.mode !== 'employed') return;
  s.mode = 'leave';
  s.leaveMonths = months;
  sanitizeFocus(s);
  log(s, 'chore', `${months}개월 휴직에 들어갔다`);
}

function goAbroad(s) {
  const old = s.company;
  if (old) { s.record.longestTenure = Math.max(s.record.longestTenure, s.t - old.joinedT); clearScope(s, 'company'); }
  s.jobChanges += 1;
  s.company = { name: `${companyName(s)} (미국)`, type: 'foreign', culture: 0, overtime: 0, finance: 80, joinedT: s.t, abroad: true };
  s.salary = Math.round(Math.min(s.salary * 2, Math.max(s.salary * 1.3, 25000)));
  s.maxSalary = Math.max(s.maxSalary, s.salary);
  s.stats.network = Math.round(s.stats.network / 2);
  addMod(s, 'mentalLoss', 1.3, 12, { tag: 'abroad' });
  s.flags.abroad = true;
  s.record.companies.push(s.company.name);
  log(s, 'refactor', `해외 이직 — ${s.company.name}, 연봉 ${won(s.salary)}`);
}

function switchField(s) {
  const others = FIELDS.filter((f) => f.id !== s.field);
  s.field = pick(others).id;
  s.flags.switchedField = true;
  addMod(s, 'skillPerMonth', 0.8, 12, { tag: 'fieldSwitch' });
  log(s, 'refactor', `주력 분야를 ${fieldName(s)}(으)로 바꿨다`);
}

function cashOptions(s, mult) {
  const c = s.company;
  if (!c) return;
  const y = Math.min(1, (s.t - c.joinedT) / 48);
  let v = 0;
  if (c.type === 'unicorn') v = c.finance >= 70 ? rand(5000, 50000) : c.finance >= 40 ? rand(1000, 8000) : rand(0, 800);
  else if (c.type === 'early') v = c.finance >= 75 && chance(0.35) ? rand(10000, 50000) : c.finance >= 50 ? rand(500, 5000) : rand(0, 300);
  else v = rand(2000, 10000);
  v = Math.round(v * y * mult);
  c.optionsUsed = true;
  if (v < 100) log(s, 'revert', '스톡옵션을 행사했다 — 휴지 조각이 됐다');
  else log(s, 'feat', `스톡옵션을 행사했다 — ${won(v)}`, applyEffects(s, { assets: v, mental: v > 10000 ? 15 : 5 }));
}

function gameRelease(s, bonus) {
  const c = s.company;
  if (!c || c.type !== 'gameco') return;
  const r = Math.random();
  if (r < 0.3 + bonus) {
    log(s, 'release', `${c.name} 신작 흥행! 성과급 연봉 50%`, applyEffects(s, { assets: Math.round(s.salary * 0.35), mental: 10, promo: 5 }));
  } else if (r < 0.8 + bonus / 2) {
    log(s, 'release', '신작 출시 — 무난한 성적', applyEffects(s, { mental: 2 }));
  } else {
    log(s, 'revert', '신작 출시 — 망했다', applyEffects(s, { mental: -8 }));
    if (chance(0.4)) { setJobless(s, '팀 해체'); return; }
  }
  const k = randInt(24, 36);
  schedule(s, 'com_07', k - 3);
  schedule(s, 'com_06', k);
}

function bonus(s, appendLast) {
  const ranges = { big: [5, 30], foreign: [5, 20], unicorn: [0, 20], early: [0, 10], finance: [10, 40], gameco: [0, 15], si: [0, 5], sme: [0, 10] };
  const r = ranges[s.company.type] || [0, 10];
  let pct = rand(r[0], r[1]) * (0.6 + Math.min(s.promo, 30) / 50);
  if (typeOf(s.company.type).startup && s.company.finance < 40) pct *= 0.3;
  pct = Math.round(pct);
  const amt = Math.round((s.salary * pct) / 100 * 0.7);
  const L = s.log[s.log.length - 1];
  if (L) L.msg += ` 연봉의 ${pct}%.`;
  appendLast(applyEffects(s, { assets: amt, mental: pct >= 20 ? 5 : pct <= 2 ? -3 : 1 }));
  s.flags.bonusPost = { t: s.t, pct };
}

function nego(s, kind) {
  const raise = s.tmp.raise ?? 3;
  let pct = raise;
  if (kind === 'sign') {
    log(s, 'chore', `연봉협상: 기본 인상 ${raise}%에 사인했다`);
  } else if (kind === 'offer') {
    if (chance(clampP(0.4 + (s.talent === 'talk' ? 0.1 : 0) + (s.stats.comm - 40) * 0.005))) {
      pct = 15;
      log(s, 'feat', '이직 오퍼를 들고 협상해 +15%를 받아냈다', applyEffects(s, { mental: 5 }));
    } else {
      log(s, 'revert', `오퍼 협상 결렬 — 회사와 관계가 서먹해졌다 (인상 ${raise}%)`, applyEffects(s, { network: -3, mental: -3, promo: -5 }));
    }
    s.heldOffer = null;
  } else {
    if (Math.random() < statCheck(s.stats.comm * 0.6 + s.stats.design * 0.4, 50, s.talent === 'talk' ? 0.15 : 0)) {
      pct = raise + 5;
      log(s, 'feat', `성과 어필 성공 — 인상률 ${pct}%`, applyEffects(s, { mental: 3 }));
    } else {
      log(s, 'chore', `성과 어필은 통하지 않았다 — 인상률 ${raise}%`, applyEffects(s, { mental: -2 }));
    }
  }
  s.salary = Math.round(s.salary * (1 + damp(s, pct) / 100));
  s.maxSalary = Math.max(s.maxSalary, s.salary);
}

function coin(s) {
  const amt = Math.round(Math.min(s.assets * 0.2, 3000));
  const r = Math.random();
  if (r < 0.2) log(s, 'feat', `코인이 두 배가 됐다`, applyEffects(s, { assets: amt, mental: 5 }));
  else if (r < 0.7) log(s, 'revert', `코인이 반토막 났다`, applyEffects(s, { assets: -Math.round(amt / 2), mental: -5 }));
  else log(s, 'chore', '코인은 그대로다. 매일 차트만 봤다', applyEffects(s, { mental: -1 }));
}

// ───────────── 취업과 이직 ─────────────
export function canApply(s) {
  if (s.pending || s.ending) return false;
  if (s.t - s.lastApplyT < 1) return false;
  if (s.mode === 'jobless') return true;
  if (s.mode === 'employed' && has(s, 'jobprep')) return true;
  return false;
}
export function requestApply(s) {
  if (!canApply(s)) return false;
  openApply(s, {});
  return true;
}

export function docChance(s, typeId, opts = {}) {
  if (opts.referral) return 1;
  const T = typeOf(typeId);
  let b = MARKETS[s.market].doc;
  if (s.origin === 'seoul_cs' && ['big', 'finance'].includes(typeId)) b += 0.15;
  if (s.origin === 'self') b -= 0.2;
  if (s.origin === 'abroad' && typeId === 'foreign') b += 0.25;
  if (s.origin === 'academy' && s.firstJob) b += typeId === 'si' ? 0.25 : -0.1;
  if (s.mode === 'jobless') b += s.portfolioBonus;
  if (s.flags.startupExp) b += 0.1;
  if (s.flags.sidePortfolio) b += 0.2;
  if (s.flags.honors) b += 0.05;
  if (s.flags.mentorContact) b += 0.05;
  if (s.flags.intern) b += 0.05;
  if (s.flags.exchange && typeId === 'foreign') b += 0.1;
  if (s.flags.conference) b += 0.1;
  if (s.items.cert && s.field === 'infra') b += 0.1;
  b += Math.min(0.16, (s.careerMonths / 12) * 0.02);
  if (s.record.companies.length && s.lastBigName) b += 0.05;
  if (s.market === 'ai' && s.careerMonths < 36) b -= 0.2;
  if (s.joblessMonths >= 12 && s.careerMonths > 0) b -= 0.05;
  b += opts.docBonus || 0;
  return statCheck(s.stats.skill, T.req, b);
}
export function codingChance(s, typeId) {
  const T = typeOf(typeId);
  let b = s.codingPrep + (s.talent === 'algo' ? 0.2 : 0) + (s.flags.olympiad || s.flags.icpc ? 0.05 : 0);
  if (['si', 'sme'].includes(typeId)) b += 0.15;
  if (s.careerMonths >= 60) b -= 0.05;
  // 코딩테스트는 알고리즘 능력이 좌우한다
  return statCheck(s.stats.algo * 0.75 + s.stats.coding * 0.25, T.req - 5, b);
}
function interviewBase(s, typeId) {
  const T = typeOf(typeId);
  // 면접: 실력 + 소통 + 인맥
  const v = s.stats.skill * 0.5 + s.stats.comm * 0.35 + s.stats.network * 0.15;
  let b = MARKETS[s.market].doc * 0.5;
  if (s.talent === 'talk') b += 0.15;
  if (s.personality === 'ambitious') b += 0.05;
  b += ((s.abil.confidence || 0) - 30) * 0.002;
  if (s.prevJob === '기획자' || s.prevJob === '교사') b += 0.05;
  return statCheck(v, T.req * 0.8, b);
}

function pickType(s, mode) {
  const list = COMPANY_TYPES.map((T) => ({ T, p: docChance(s, T.id) }));
  if (mode === 'better') {
    const cur = s.company ? typeOf(s.company.type).salary[1] : 0;
    const better = list.filter((x) => x.T.salary[1] >= cur && x.p >= 0.2 && (!s.company || x.T.id !== s.company.type));
    const pool = better.length ? better : list.filter((x) => !s.company || x.T.id !== s.company.type);
    return weighted(pool, (x) => x.T.salary[1] / 1000).T;
  }
  const ok = list.filter((x) => x.p >= 0.35);
  return weighted(ok.length ? ok : list, (x) => x.p * x.T.salary[0]).T;
}

function openApply(s, opts) {
  if (s.mode === 'ceo' || s.mode === 'student') return;
  s.app = { opts, stage: 'pick', type: null };
  s.pending = { kind: 'apply' };
  let type = opts.type;
  if (!type && opts.pickAffordable) type = pickType(s, 'afford').id;
  if (!type && opts.better) type = pickType(s, 'better').id;
  if (type) appChooseType(s, type);
}

export function appTypes(s) {
  return COMPANY_TYPES.map((T) => ({ ...T, chance: docChance(s, T.id, s.app ? s.app.opts : {}) }));
}

export function appChooseType(s, typeId) {
  const T = typeOf(typeId);
  const a = s.app;
  a.type = typeId;
  a.company = {
    name: companyName(s),
    culture: weighted([0, 1, 2], (i) => T.culture[i]),
    overtime: weighted([0, 1, 2], (i) => T.overtime[i]),
  };
  a.docChance = docChance(s, typeId, a.opts);
  a.stage = a.opts.skipTo === 'interview' ? 'interview' : a.opts.referral ? 'coding' : 'doc';
  if (a.stage === 'interview') pickQuestion(s);
}

export function appDoc(s) {
  const a = s.app;
  const pass = Math.random() < a.docChance;
  if (pass) { a.stage = 'coding'; log(s, 'chore', `${a.company.name} 서류 합격`); }
  else { a.stage = 'fail'; a.failMsg = '서류 탈락'; log(s, 'revert', `${a.company.name} 서류 탈락`, applyEffects(s, { mental: -2 })); }
  return pass;
}

export function appCoding(s) {
  const a = s.app;
  const p = codingChance(s, a.type);
  const pass = Math.random() < p;
  const n = 10;
  let greens = pass ? (Math.random() < 0.7 ? 10 : 9) : randInt(2, 7);
  const cases = Array.from({ length: n }, (_, i) => i < greens);
  // 섞어서 연출
  for (let i = cases.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cases[i], cases[j]] = [cases[j], cases[i]]; }
  if (pass) {
    if (typeOf(a.type).req >= 45) s.codingStreak += 1;
    s.record.bestCodingStreak = Math.max(s.record.bestCodingStreak, s.codingStreak);
    a.stage = 'interview';
    pickQuestion(s);
    log(s, 'chore', `${a.company.name} 코딩테스트 통과 (${greens}/${n})`);
  } else {
    s.codingStreak = 0;
    a.stage = 'fail'; a.failMsg = '코딩테스트 탈락';
    log(s, 'revert', `${a.company.name} 코딩테스트 탈락 (${greens}/${n})`, applyEffects(s, { mental: -3 }));
  }
  return { pass, cases, chance: p };
}

function pickQuestion(s) {
  const a = s.app;
  if (a.type === 'foreign' && chance(0.7)) { a.q = 'iv_04'; return; }
  const pool = EVENTS.filter((e) => e.interview && W(e, s) > 0 && (!e.cond || e.cond(s)));
  a.q = weighted(pool, (e) => W(e, s)).id;
}

export function appInterview(s, idx) {
  const a = s.app;
  const ev = EV[a.q];
  const base = interviewBase(s, a.type);
  const c = ev.choices[idx];
  const p = clampP(c.chance ? c.chance(s, base) : base);
  const pass = Math.random() < p;
  if (pass) {
    a.stage = 'offer';
    a.offer = makeOffer(s, a.type);
    log(s, 'feat', `${a.company.name} 최종 합격 — 제시 연봉 ${won(a.offer.salary)}`);
  } else {
    a.stage = 'fail'; a.failMsg = '면접 탈락';
    log(s, 'revert', `${a.company.name} 면접 탈락`, applyEffects(s, { mental: -4 }));
  }
  return { pass, chance: p };
}

function makeOffer(s, typeId) {
  const T = typeOf(typeId);
  let rank = Math.min(s.rank, 3);
  if (s.mode !== 'employed' && s.careerMonths === 0) rank = 0;
  let salary = rand(T.salary[0], T.salary[1]) * (1 + (RANKS[rank].mult - 1) * 0.6) * MARKETS[s.market].salary;
  if (s.market === 'ai' && s.field === 'data') salary *= 1.25;
  if (s.salary > 0) salary = Math.max(salary, Math.min(s.salary, 30000) * (1 + damp(s, rand(5, 20)) / 100));
  return { salary: Math.round(salary / 10) * 10, rank };
}

export const negotiateChance = (s) => clampP(0.45 + (s.talent === 'talk' ? 0.15 : 0) + (s.stats.comm - 40) * 0.006 + (s.stats.network - 30) * 0.002);

export function appNegotiate(s) {
  const a = s.app;
  const p = negotiateChance(s);
  if (Math.random() < p) {
    a.offer.salary = Math.round((a.offer.salary * 1.1) / 10) * 10;
    a.negotiated = 'up';
    return 'up';
  }
  if (chance(0.15)) {
    a.stage = 'fail'; a.failMsg = '오퍼 취소';
    log(s, 'revert', `${a.company.name} 연봉을 더 불렀다가 오퍼가 취소됐다`, applyEffects(s, { mental: -6 }));
    return 'cancel';
  }
  a.negotiated = 'same';
  return 'same';
}

export function appAccept(s) {
  const a = s.app;
  const T = typeOf(a.type);
  const was = s.mode === 'employed' ? s.company : null;
  if (was) {
    s.record.longestTenure = Math.max(s.record.longestTenure, s.t - was.joinedT);
    clearScope(s, 'company');
    s.jobChanges += 1;
    if (was.type === 'big') s.lastBigName = true;
    log(s, 'refactor', `${was.name} → ${a.company.name} ${T.name} 이직 (연봉 ${won(a.offer.salary)})`);
  } else {
    log(s, 'feat', `${a.company.name} ${fieldName(s)} ${RANKS[a.offer.rank].name}(으)로 입사 (연봉 ${won(a.offer.salary)})`);
  }
  const prevRank = s.rank;
  s.company = {
    name: a.company.name, type: a.type, culture: a.company.culture, overtime: a.company.overtime,
    finance: a.type === 'unicorn' ? 60 : a.type === 'early' ? 45 : 70,
    joinedT: s.t, options: !!T.options,
  };
  s.mode = 'employed';
  s.salary = a.offer.salary;
  s.maxSalary = Math.max(s.maxSalary, s.salary);
  s.rank = a.offer.rank;
  if (s.rank !== prevRank || !was) s.rankT = s.t;
  s.joblessMonths = 0; s.jobDeadline = 24; s.job07Asked = false; s.heldOffer = null;
  s.flags.lateFail = false;
  if (a.type === 'finance') s.flags.financeExp = true;
  s.record.companies.push(a.company.name);
  if (s.firstJob) { queue(s, 'cer_hired'); schedule(s, 'work_01', 1); s.firstJob = false; }
  if (a.type === 'gameco') { const k = randInt(12, 30); schedule(s, 'com_07', k - 3); schedule(s, 'com_06', k); }
  s.focus = s.focus.map((f) => (f === 'portfolio' ? 'work' : f));
  sanitizeFocus(s);
  closeApp(s);
}

export function appDecline(s) {
  const a = s.app;
  if (s.mode === 'employed' && a.offer) {
    s.heldOffer = { salary: a.offer.salary, until: s.t + 6, name: a.company.name };
    log(s, 'chore', `${a.company.name} 오퍼를 보류했다 (연봉협상 카드로 6개월 유효)`);
  } else if (a.offer) {
    log(s, 'chore', `${a.company.name} 오퍼를 거절했다`);
  }
  closeApp(s);
}

// 회사 종류를 고르기 전에 취소하면 이번 달 지원 기회를 쓰지 않는다
export function appAbort(s) {
  s.app = null;
  if (s.pending && s.pending.kind === 'apply') s.pending = null;
  advance(s);
}

export function closeApp(s) {
  s.app = null;
  if (s.pending && s.pending.kind === 'apply') s.pending = null;
  s.lastApplyT = s.t;
  advance(s);
}

// ───────────── 창업 ─────────────
export const canFound = SU.canFound;
export function requestFound(s) {
  if (s.pending || !canFound(s)) return false;
  s.pending = { kind: 'found', opts: {} };
  return true;
}
export function foundStart(s, cfg) {
  const opts = (s.pending && s.pending.opts) || {};
  s.pending = null;
  SU.found(s, { ...cfg, fromSide: opts.fromSide }, ctx(s));
  advance(s);
}
export function foundCancel(s) {
  s.pending = null;
  advance(s);
}
export function foundCapitalRange(s) {
  const fromSide = s.pending && s.pending.opts && s.pending.opts.fromSide;
  const min = fromSide ? Math.min(3000, Math.max(0, s.assets)) : 3000;
  return { min, max: Math.max(min, s.assets) };
}


// ───────────── 대나무숲 ─────────────
export function bambooPosts(s, n = 8) {
  const pool = BAMBOO.filter((b) => { try { return b.cond(s); } catch { return false; } });
  const out = [];
  const used = new Set();
  if (s.flags.bonusPost && s.t - s.flags.bonusPost.t <= 3 && s.company) out.push(`${s.company.name} 성과급 ${s.flags.bonusPost.pct}% 나왔다는데 진짜임?`);
  let guard = 0;
  while (out.length < n && guard++ < 100) {
    const b = weighted(pool, (x) => x.w);
    if (!b || used.has(b)) continue;
    used.add(b);
    out.push(b.text(s));
  }
  return out;
}

// ───────────── 결과 ─────────────
export function buildResult(s) {
  const titles = TITLES.filter((x) => { try { return x.cond(s); } catch { return false; } }).sort((a, b) => b.rarity - a.rarity);
  const { y } = dateOf(s);
  return {
    name: s.name,
    birthYear: s.baseYear ?? START_YEAR - s.startAge,
    endYear: y,
    age: s.age,
    origin: s.originName,
    field: fieldName(s),
    talent: TALENTS.find((x) => x.id === s.talent).name,
    personality: PERSONALITIES.find((x) => x.id === s.personality).name,
    family: FAMILIES.find((x) => x.id === s.family).name,
    ending: s.ending,
    endingName: s.ext ? `${s.ext.fromName} → ${ENDINGS[s.ending].name}` : ENDINGS[s.ending].name,
    firstEnding: s.ext ? s.ext.fromName : null,
    diedAt: s.ending === 'end_death' ? s.age : null,
    endingLog: ENDINGS[s.ending].log,
    lastTitle: s.lastTitle,
    maxSalary: s.maxSalary,
    jobChanges: s.jobChanges,
    incidents: s.incidents,
    commits: s.commits,
    assets: s.assets,
    netWorth: Math.round(s.assets + LIFE.homeEquity(s) - (s.debt || 0) - (s.studentLoan || 0) + s.record.startups.reduce((t, x) => t + (x.held || 0), 0)),
    title: titles[0].name,
    titles: titles.map((x) => x.name),
    quarters: s.quarters.join(''),
    startups: s.record.startups.map((x) => ({ name: x.name, maxValuation: x.maxValuation, exit: x.exit, held: x.held || 0, endValuation: x.endValuation || 0 })),
    plain: s.talent === 'plain',
  };
}

export { dateStr, dateOf, rankName, won };
export const sectorName = (id) => SECTORS.find((x) => x.id === id).name;

export { CO };
export { CATEGORIES, SNIPPETS, DEV_BY_ID, STAT_LABEL };
export { LIFE, allowanceOf, STAGE_PAY, STAGE_PAY_NAME };

export function logNote(s, msg, tag = 'chore') { log(s, tag, msg); }
