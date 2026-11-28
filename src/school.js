// 학생 시절 진행: 매달 성장, 나이별 진학, 진로 선택, 취업 준비로 넘어가기
import { ORIGINS, PREV_JOBS, FIELDS } from './data/config.js';
import { SCHOOL_FOCUS, FOCUS_BY_STAGE, DEFAULT_FOCUS, STAGE_NAMES, stageIdx, csatScore, allowanceOf, newyearAuto, STAGE_PAY } from './data/school.js';
import { gain, log, queue, applyEffects, focusGain } from './core.js';
import { randInt, pick } from './rules.js';

export { STAGE_NAMES };

export function schoolFocusOptions(s) {
  return (FOCUS_BY_STAGE[s.school.stage] || []).map((id) => ({ id, ...SCHOOL_FOCUS[id] }));
}

export function enterStage(s, stage, months = 0) {
  s.school.stage = stage;
  s.school.startT = s.t;
  s.school.until = months ? s.t + months : null;
  if (stage === 'retake') s.school.retook = true;
  s.focus = DEFAULT_FOCUS[stage].slice();
}

// ───── 병역 ─────
const needMilitary = (s) => s.gender === 'M' && !s.flags.milDone;

// 지금 할 일을 멈추고 병역을 먼저 치른다. after: 전역 후 이어서 할 일
function requireMilitary(s, after) {
  if (!needMilitary(s)) return false;
  s.school.after = after;
  enterStage(s, 'waiting', 0);
  queue(s, 'mil_final');
  return true;
}
export function enlistNow(s) {
  s.school.after = { kind: 'univ', remaining: Math.max(1, (s.school.until ?? s.t) - s.t), uni: s.school.uni, major: s.school.major, mm: s.school.mm, um: s.school.um };
  enterMilitary(s, 'military', 18);
}
export function enterMilitary(s, kind, months) {
  enterStage(s, kind, months);
  s.counters.milPaid = 0;
  if (kind === 'military') { log(s, 'chore', '입대했다. 머리를 짧게 잘랐다'); queue(s, 'mil_00'); }
  if (kind === 'skw') log(s, 'feat', '산업기능요원으로 IT 회사에 출근했다');
  if (kind === 'researcher') log(s, 'feat', '전문연구요원으로 연구실 생활을 시작했다');
}
function discharge(s) {
  const kind = s.school.stage;
  s.flags.milDone = true;
  if (kind === 'military') {
    log(s, 'release', `전역했다! 밖의 공기가 다르다 (복무 중 받은 월급 ${s.counters.milPaid || 0}만원)`, applyEffects(s, { mental: 10 }));
    if (s.counters.milSaved) {
      const total = s.counters.milSaved * 2;
      log(s, 'feat', `장병내일준비적금 만기: 원금 ${s.counters.milSaved}만원 + 정부 매칭 = ${total}만원을 받았다`, applyEffects(s, { assets: total }));
      s.counters.milSaved = 0;
    }
  }
  else {
    log(s, 'release', (kind === 'skw' ? '산업기능요원' : '전문연구요원') + ' 복무를 마쳤다 (경력 인정)', applyEffects(s, { mental: 6 }));
    s.careerMonths += kind === 'skw' ? 24 : 12;
  }
  const after = s.school.after || { kind: 'none' };
  s.school.after = null;
  if (after.kind === 'univ') {
    enterStage(s, 'univ', after.remaining);
    Object.assign(s.school, { uni: after.uni, major: after.major, mm: after.mm || 0, um: after.um || 0, milAsked: true });
    log(s, 'chore', '복학했다');
  } else if (after.kind === 'graduate') graduate(s, true);
  else if (after.kind === 'career') careerStart(s, after.origin, true);
}

export function enterUniv(s, uni, major) {
  enterStage(s, 'univ', 48);
  s.school.uni = uni;
  s.school.major = major;
  s.school.mm = 0; s.school.um = 0;
  queue(s, 'cer_admit');
  if (s.family === 'loan') log(s, 'chore', '학자금 대출을 받았다', applyEffects(s, { assets: -2000 }));
}

export function enterOtherJob(s) {
  s.prevJob = pick(PREV_JOBS);
  enterStage(s, 'otherjob', randInt(36, 60));
  log(s, 'feat', `${s.prevJob}로 첫 직장에 들어갔다. 개발은 퇴근 후에.`);
}

// 학생 시절 한 달
export function schoolMonth(s) {
  const st = s.school.stage;
  const idx = stageIdx(s);
  const hs = s.school.hs;
  const at = (v) => (Array.isArray(v) ? v[idx] : v || 0);
  for (const id of s.focus) {
    const F = SCHOOL_FOCUS[id];
    if (!F) continue;
    const sub = {};
    for (const [k, v] of Object.entries(F.sub || {})) sub[k] = at(v);
    let ac = at(F.academic);
    if (id === 'u_major') {
      if (s.school.major === 'cs') { sub.algo = 0.25; sub.design = 0.18; sub.coding = 0.05; ac = 0.5; } else { sub.comm = 0.15; ac = 0.7; }
      gain(s, 'mental', -0.5);
    }
    if (hs === 'vocational' && st === 'high') { if (sub.coding) sub.coding *= 1.3; if (ac > 0) ac *= 0.8; }
    if (hs === 'science' && st === 'high') { if (ac > 0) ac *= 1.1; if (sub.algo) sub.algo *= 1.15; }
    if (s.talent === 'otaku' && ['s_code', 'u_code', 'j_code'].includes(id)) { for (const k in sub) if (k !== 'comm') sub[k] *= 1.3; }
    if (st === 'academy' && id === 'b_code') sub.coding *= 0.85;
    for (const [k, v] of Object.entries(sub)) focusGain(s, id, k, v);
    focusGain(s, id, 'academic', ac);
    focusGain(s, id, 'mental', F.mental || 0);
    focusGain(s, id, 'health', F.health || 0);
    focusGain(s, id, 'network', F.network || 0);
    if (F.assets) { s.assets += F.assets; ((s.focusFx ??= {})[id] ??= {}).assets = F.assets; }
    if (id === 'u_major') s.school.mm = (s.school.mm || 0) + 1;
    if (id === 's_game') s.counters.gameMonths = (s.counters.gameMonths || 0) + 1;
    if (['s_code', 'u_code', 'j_code', 'b_code'].includes(id)) s.commits += 15;
  }
  if (st === 'univ') s.school.um = (s.school.um || 0) + 1;
  // 용돈
  s.assets += allowanceOf(s);
  // 복무 중 급여
  if (STAGE_PAY[st] && st !== 'otherjob') {
    const pay = STAGE_PAY[st];
    const months = s.t - s.school.startT;
    if (st === 'military' && s.flags.milSavings) {
      s.assets += pay - 40;
      s.counters.milSaved = (s.counters.milSaved || 0) + 40;
    } else s.assets += pay;
    s.counters.milPaid = (s.counters.milPaid || 0) + pay;
    if (months === 1) {
      log(s, 'feat', `첫 ${st === 'military' ? '군 월급' : '급여'} ${pay}만원이 들어왔다`);
      if (st === 'military') queue(s, 'mil_08');
    }
  }
  if (st === 'military' && s.flags.milAdmin && s.focus.includes('m_self')) { gain(s, 'coding', 0.1); gain(s, 'algo', 0.1); }
  // 단계별 기본 변화
  if (st === 'high' || st === 'retake') gain(s, 'mental', -0.25);
  if (st === 'otherjob') { s.assets += 150; gain(s, 'mental', -0.3); }
  if (st === 'baby' || st === 'elem') gain(s, 'health', 0.1);
  const { m } = s.monthOf();
  if (st === 'univ' && (m === 3 || m === 9) && ['tight', 'loan'].includes(s.family)) s.assets -= 300;
  // 학생 시절엔 바닥까지 떨어지지 않는다
  s.stats.mental = Math.max(10, s.stats.mental);
  s.stats.health = Math.max(15, s.stats.health);
}

// 나이와 기간에 따른 진학
export function schoolFixed(s) {
  const sc = s.school;
  // 설날 세뱃돈 (5~19세)
  if (s.monthOf().m === 2 && s.age >= 5 && s.age <= 19 && s.school.stage !== 'military') {
    // 한 번 고른 습관은 3년 동안 그대로, 그 뒤 다시 묻는다
    if (s.flags.newyearHabit && s.age - (s.flags.newyearAskAge ?? -99) < 3) log(s, 'chore', newyearAuto(s));
    else queue(s, 'pocket_02');
  }
  // 스무 살 무렵 엄마 은행 정산
  if (s.age === 19 && s.t % 12 === 6 && (s.counters.momBank || 0) > 0) queue(s, 'pocket_mombank');
  const birthday = s.t > 0 && s.t % 12 === 0;
  if (birthday) {
    if (s.age === 7 && sc.stage === 'baby') { enterStage(s, 'elem'); log(s, 'feat', '초등학교에 입학했다'); }
    if (s.age === 10) queue(s, 'sch_pc');
    if (s.age === 13 && sc.stage === 'elem') { enterStage(s, 'middle'); log(s, 'feat', '중학교에 입학했다'); }
    if (s.age === 16 && sc.stage === 'middle') { enterStage(s, 'high'); queue(s, 'sch_high'); }
    if (s.age === 19 && sc.stage === 'high') csat(s);
  }
  if (sc.stage === 'univ' && needMilitary(s) && !sc.milAsked && s.t - sc.startT >= 18) { sc.milAsked = true; queue(s, 'mil_notice'); }
  if (sc.until && s.t >= sc.until) {
    sc.until = null;
    if (sc.stage === 'retake') csat(s);
    else if (sc.stage === 'univ') graduate(s);
    else if (sc.stage === 'bootcamp') { log(s, 'feat', '부트캠프를 수료했다'); careerStart(s, 'bootcamp'); }
    else if (sc.stage === 'academy') { log(s, 'feat', '국비지원 과정을 수료했다'); careerStart(s, 'academy'); }
    else if (sc.stage === 'otherjob') queue(s, 'sch_switch');
    else if (['military', 'skw', 'researcher'].includes(sc.stage)) discharge(s);
  }
}

function csat(s) {
  s.school.csat = csatScore(s);
  log(s, 'chore', `수능을 봤다. ${s.school.csat}점`);
  queue(s, 'sch_csat');
}

function graduate(s, afterMil = false) {
  const sc = s.school;
  if (!afterMil && requireMilitary(s, { kind: 'graduate' })) {
    log(s, 'feat', '졸업을 앞두고 병역부터 마치기로 했다');
    return;
  }
  log(s, 'feat', `${sc.uni === 'abroad' ? '해외 대학' : sc.uni === 'seoul' ? '인서울 대학' : '지방 대학'} ${sc.major === 'cs' ? '컴퓨터공학과' : '비전공 학과'}를 졸업했다`);
  if (sc.major === 'cs') careerStart(s, sc.uni === 'abroad' ? 'abroad' : sc.uni === 'seoul' ? 'seoul_cs' : 'local_cs');
  else queue(s, 'sch_nonmajor');
}

// 출발 경로 확정: 여기서부터 기존 개발자 커리어가 시작된다
export function careerStart(s, originId, afterMil = false) {
  if (!afterMil && requireMilitary(s, { kind: 'career', origin: originId })) return;
  const o = ORIGINS.find((x) => x.id === originId);
  s.origin = o.id;
  s.originName = o.name;
  s.mode = 'jobless';
  s.careerT = s.t;
  s.careerAge = s.age;
  s.joblessMonths = 0;
  s.jobDeadline = 24;
  s.marketUntil = s.t + randInt(18, 36);
  s.lastTitle = '취업 준비생';
  s.focus = ['portfolio', 'study'];
  s.qAcc = { sum: 0, n: 0, work: 0 };
  if (o.id !== 'switch') s.assets += o.assets;
  // 학생 때 진 빚은 학자금 대출로 넘긴다 (취업하면 월 40씩 상환)
  if (s.assets < 0) { s.studentLoan = (s.studentLoan || 0) - s.assets; s.assets = 0; }
  if (s.school.um && s.gpa() >= 3.8) s.flags.honors = true;
  if (o.id === 'bootcamp') gain(s, 'network', 8);
  if (o.id === 'seoul_cs') gain(s, 'network', 5);
  if (s.prevJob === '회계사') s.flags.financeExp = true;
  if (s.prevJob === '영업직' || s.prevJob === '기획자') gain(s, 'network', 5);
  log(s, 'feat', `${s.name}, ${o.name}${s.prevJob ? `(전직 ${s.prevJob})` : ''} 출신으로 개발자 취업 준비 시작 (만 ${s.age}세)`);
  s.queue.unshift({ kind: 'event', id: 'sch_field' });
  if (s.familyStartup && s.assets >= 10000 && !s.flags.startupAsked) { s.flags.startupAsked = true; queue(s, 'sys_startup_now'); }
}

export const fieldList = FIELDS;
