// 삶 시스템: 집, 연애·결혼·육아, 생활비 대출
import { HOMES, homeOf } from './data/life.js';
import { log, queue, addMod, applyEffects, gain, dateOf } from './core.js';
import { won, rand, clamp } from './rules.js';

export { HOMES, homeOf };

export const DEBT_MONTHS = 3; // 12주
export const DEBT_RATE = 0.01; // 월 1%

export function ensureLife(s) {
  s.gender ??= 'M';
  s.home ??= { id: 'parents', deposit: 0, loan: 0, value: 0, since: 0 };
  s.love ??= { status: s.flags.married ? 'married' : s.flags.dating ? 'dating' : 'single', partner: '그 사람', affection: 60, since: s.t };
  s.kids ??= Array.from({ length: s.counters.kids || 0 }, (_, i) => ({ name: `아이${i + 1}`, birthT: s.t - 24, edu: 1 }));
  s.debt ??= 0;
  s.debtDue ??= null;
  s.studentLoan ??= 0;
  return s;
}

// ───── 연애·결혼 ─────
export function startDating(s) {
  const L = s.love;
  L.status = 'dating'; L.since = s.t; L.affection = 60; L.crushBonus = 0;
  s.flags.dating = s.t;
  log(s, 'feat', `${L.partner}와 사귀기 시작했다`);
}
export function affection(s, d) {
  s.love.affection = clamp((s.love.affection || 0) + d, 0, 100);
}
export function marry(s, kind = 'normal') {
  const L = s.love;
  L.status = 'married'; L.since = s.t; L.everMarried = true; L.weddingKind = kind;
  queue(s, 'cer_wedding');
  affection(s, 10);
  s.flags.married = s.t;
  if (s.flags.depression) cureDepression(s, '결혼 후 우울증이 나아졌다');
  if (s.home.id === 'parents') log(s, 'chore', '신혼집이 필요하다. 부모님 집에 같이 살면 멘탈이 깎인다 (집 메뉴에서 이사)');
}
export function breakup(s) {
  queue(s, 'love_breakup');
  s.love.status = 'single';
  s.flags.dating = false;
}
export function addKid(s, name) {
  s.kids.push({ name, birthT: s.t, edu: 1 });
  s.counters.kids = s.kids.length;
  s.flags.pregnant = false;
}
function cureDepression(s, msg) {
  s.mods = s.mods.filter((m) => m.tag !== 'depression');
  s.flags.depression = false;
  log(s, 'fix', msg);
}

// 아이 한 명의 월 지출
export function kidCost(s, k) {
  const a = (s.t - k.birthT) / 12;
  if (a < 7) return 70;
  if (a < 13) return 40 + [0, 60, 150][k.edu];
  if (a < 19) return 60 + [0, 100, 250][k.edu];
  if (a < 23) return k.college ? 80 : 20;
  return 0;
}

// ───── 집 ─────
export function homeEquity(s) {
  const h = s.home;
  const H = homeOf(h.id);
  if (H.kind === 'own') return Math.round(h.value - h.loan);
  return Math.round(h.deposit - h.loan);
}
export function homeMonthlyCost(s) {
  const h = s.home;
  const H = homeOf(h.id);
  let c = H.monthly;
  if (H.kind === 'jeonse') c += h.loan * 0.003;
  if (H.kind === 'own') c += h.loan * 0.0055;
  return Math.round(c);
}

// 이사 견적: 필요한 현금
export function moveQuote(s, id, useLoan) {
  const H = homeOf(id);
  const cur = homeOf(s.home.id);
  const refund = cur.kind === 'own' ? Math.round(s.home.value * 0.98 - s.home.loan) : s.home.deposit - s.home.loan;
  const loan = useLoan && H.loanRatio ? Math.round(H.cost * H.loanRatio) : 0;
  const fees = 100 + (H.kind === 'own' ? Math.round(H.cost * 0.02) : 0);
  const need = H.cost - loan + fees;
  return { need, loan, refund, fees, cashAfter: Math.round(s.assets + refund - need) };
}
export function homeOptions(s) {
  return HOMES.filter((H) => H.id !== s.home.id).map((H) => {
    const q0 = moveQuote(s, H.id, false);
    const q1 = H.loanRatio ? moveQuote(s, H.id, true) : null;
    // 대출은 소득이 있어야 나온다
    const canLoan = !!q1 && (s.mode === 'employed' || (s.mode === 'ceo' && s.startup && s.startup.ceoPay > 0));
    return { ...H, cash: q0, loanQ: canLoan ? q1 : null, okCash: q0.cashAfter >= 0, okLoan: canLoan && q1.cashAfter >= 0 };
  });
}
export function moveHome(s, id, useLoan) {
  if (s.mode === 'student') return false;
  const H = homeOf(id);
  const q = moveQuote(s, id, useLoan);
  if (q.cashAfter < 0) return false;
  s.assets = q.cashAfter;
  s.home = { id, deposit: H.kind === 'own' || H.kind === 'parents' ? 0 : H.cost, loan: q.loan, value: H.kind === 'own' ? H.cost : 0, since: s.t };
  log(s, H.kind === 'own' ? 'release' : 'refactor', H.kind === 'parents' ? '부모님 집으로 다시 들어갔다' : `${H.name}(으)로 이사했다${q.loan ? ` (대출 ${won(q.loan)})` : ''}`,
    applyEffects(s, { mental: H.kind === 'own' ? 12 : H.kind === 'parents' ? -5 : 5 }));
  if (H.kind === 'own') s.flags.ownHome = true;
  return true;
}

// ───── 매달 ─────
export function lifeMonth(s) {
  const h = s.home;
  const H = homeOf(h.id);
  const { m } = dateOf(s);
  // 집
  s.assets -= homeMonthlyCost(s);
  if (H.kind === 'own') {
    h.loan = Math.max(0, h.loan - h.loan * 0.0025);
    if (m === 1) h.value = Math.round(h.value * (1 + rand(-0.04, 0.09) + (s.market === 'boom' ? 0.02 : s.market === 'freeze' ? -0.03 : 0)));
  }
  if (H.kind === 'parents') {
    gain(s, 'health', 0.1);
    if (s.age >= 28) gain(s, 'mental', -0.15);
    if (s.love.status === 'married') gain(s, 'mental', -0.6);
  }

  // 연애·결혼
  const L = s.love;
  if (L.status === 'dating' || L.status === 'married') {
    let d = L.status === 'dating' ? -0.6 : -0.4;
    if (s.focus.includes('family')) d += 4;
    if (s.company && s.company.overtime === 2) d -= 0.5;
    if (s.mode === 'ceo') d -= 0.5;
    affection(s, d);
    if (L.status === 'married') gain(s, 'mental', 0.2);
    // 해마다 기념일, 사귄 지 1년이 넘고 애정도가 충분하면 해마다 프러포즈 기회
    const months = s.t - L.since;
    if (months > 0 && months % 12 === 0) queue(s, 'love_anniv');
    else if (L.status === 'dating' && months >= 12 && months % 6 === 3 && L.affection >= 48 && s.t - (L.proposeT ?? -99) >= 12) queue(s, 'love_propose');
    if (L.status === 'dating' && L.affection < 15) breakup(s);
    if (L.status === 'married' && L.affection <= 3 && Math.random() < 0.15) {
      queue(s, 'love_divorce');
      L.status = 'single'; s.flags.married = false; s.flags.dating = false;
    }
  }
  if (L.status !== 'married' && !L.everMarried) {
    if ((s.age === 35 || s.age === 38) && m === 2) queue(s, 'love_pressure');
    if (s.age >= 40 && !s.flags.depression && !s.flags.depressionHad) { s.flags.depressionHad = true; queue(s, 'love_depression'); }
  }
  if (s.flags.depression && dateOf(s).m === 6) queue(s, 'dep_care');
  if (s.flags.depression && (s.counters.therapyAfter || 0) >= 6) { s.counters.therapyAfter = 0; cureDepression(s, '꾸준한 상담 끝에 우울증이 나아졌다'); }

  // 아이
  s.kids.forEach((k, i) => {
    const am = s.t - k.birthT;
    s.assets -= kidCost(s, k);
    if (am < 84) gain(s, 'health', -0.1);
    if (am < 276) gain(s, 'mental', 0.3);
    if (am === 84 || am === 156) { s.eduKid = i; queue(s, 'fam_edu'); }
    if (am === 228) {
      const score = 40 + k.edu * 15 + (k.coder ? 10 : 0) + rand(-15, 20);
      k.college = score >= 45;
      s.tmp.collegeText = score >= 80 ? `${k.name}가 원하던 대학에 합격했다! 오늘은 온 가족이 울었다.` : score >= 45 ? `${k.name}가 대학에 합격했다.` : `${k.name}는 대학 대신 하고 싶은 일을 찾아 떠났다.`;
      queue(s, 'fam_college');
      applyEffects(s, { mental: score >= 80 ? 10 : 4 });
    }
    if (am === 276) log(s, 'feat', `${k.name}가 독립했다. 집이 조용해졌다`);
  });
}

// 생활비가 바닥나면 자동으로 대출. 12주(3개월) 안에 다 갚지 못하면 파산.
export function debtMonth(s, end) {
  if (s.studentLoan > 0 && s.mode === 'employed') {
    const pay = Math.min(s.studentLoan, 40);
    s.studentLoan -= pay; s.assets -= pay;
    if (s.studentLoan <= 0) log(s, 'fix', '학자금 대출을 다 갚았다');
  }
  if (s.debt > 0) {
    s.debt = Math.round(s.debt * (1 + DEBT_RATE));
    const pay = Math.min(Math.max(0, s.assets), s.debt);
    s.debt -= pay; s.assets -= pay;
    if (s.debt <= 0) {
      s.debt = 0; s.debtDue = null;
      log(s, 'fix', '생활비 대출을 모두 갚았다', applyEffects(s, { mental: 5 }));
    }
  }
  if (s.assets < 0) {
    const need = -s.assets;
    s.assets = 0;
    if (!s.debt) {
      s.debtDue = s.t + DEBT_MONTHS;
      log(s, 'hotfix', `생활비가 바닥나 ${won(need)}을 대출받았다. 12주 안에 모두 갚아야 한다${s.mode === 'ceo' && s.startup && s.startup.ceoPay < 400 ? ' — 대표 월급을 올리지 않으면 파산한다' : s.mode === 'jobless' && s.home.id !== 'parents' ? ' — 부모님 집에 들어가면 생활비가 줄어든다' : ''}`, applyEffects(s, { mental: -5 }));
    }
    s.debt += need;
  }
  if (s.debt > 0 && s.debtDue !== null && s.t >= s.debtDue) end('end_bankrupt');
}
