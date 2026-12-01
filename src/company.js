// 창업 회사 경영: 유저가 직접 고르는 정책·가격·프로젝트·조직·자금, 매달 재무 기록
import { POLICY, PRICE, PROJECTS, HIRE_COST, SEVERANCE, LOAN_UNIT, EXPAND_MAX } from './data/company.js';
import { log, applyEffects, revenueOf, costsOf, burnOf, ensureCompany, genPerson, syncStaff, ROLES, schedule, productHard } from './core.js';
import { won, clamp, clampP, rand } from './rules.js';
import { SECTORS, REV_VALUE_K } from './data/config.js';
import { isListed, marketCap } from './stock.js';

export { POLICY, PRICE, PROJECTS, EXPAND_MAX, ensureCompany, ROLES };
// 다음에 할 수 있는 시장 확장 단계 (다 끝났으면 null)
export const nextExpansion = (S) => PROJECTS.find((P) => P.cap && P.expand === S.expandLv) || null;

const sectorOf = (S) => SECTORS.find((x) => x.id === S.sector);

export function setPolicy(s, key, value) {
  const S = s.startup;
  if (!S || !POLICY[key] || !POLICY[key].options[value] || S.policy[key] === value) return false;
  S.policy[key] = value;
  log(s, 'chore', `회사 정책 변경: ${POLICY[key].label} → ${POLICY[key].options[value].name}`);
  return true;
}

export function setPrice(s, value) {
  const S = s.startup;
  if (!S || !PRICE[value] || S.price === value) return false;
  S.price = value;
  log(s, 'chore', `가격 정책 변경: ${PRICE[value].name}`);
  return true;
}

export const projectSlots = (S) => Math.min(3, 1 + Math.floor(S.team / 3));

export function projectList(s) {
  const S = s.startup;
  const running = new Set(S.projects.map((p) => p.id));
  const full = S.projects.length >= projectSlots(S);
  // 시장 확장은 지금 단계 하나만 보인다
  return PROJECTS.filter((P) => !P.cap || P.expand === S.expandLv).map((P) => {
    let why = '';
    if (running.has(P.id)) why = '진행 중';
    else if (P.minStage && S.stage < P.minStage) why = `${['아이디어', 'MVP', 'PMF 탐색', '시드', '시리즈 A'][P.minStage]} 단계부터`;
    else if (P.minTeam && S.team < P.minTeam) why = `팀원 ${P.minTeam}명 이상`;
    else if (P.id === 'enterprise' && S.contractCount >= 5) why = '더 이상 영업할 곳이 없다';
    else if (full) why = '진행 슬롯이 꽉 찼다';
    return { ...P, can: !why, why, chance: projectChance(s, P) };
  });
}

// 직원들의 해당 능력 평균 (프로젝트 성공률에 반영)
const STAFF_KEY = { coding: 'dev', design: 'design', comm: 'comm' };
export function staffAvg(S, key) {
  const st = S.staff || [];
  if (!st.length) return 0;
  return st.reduce((t, p) => t + p[key], 0) / st.length;
}
export function projectChance(s, P) {
  const S = s.startup;
  const sk = P.skill ? s.stats[P.skill] : 60;
  const k = P.skill ? STAFF_KEY[P.skill] : null;
  const staffTerm = k && S.staff && S.staff.length ? (staffAvg(S, k) - 50) * 0.004 * Math.min(1, S.staff.length / 3) : 0;
  return clampP(0.45 + (sk - 40) * 0.006 + Math.min(S.team, 10) * 0.02 + (S.morale - 50) * 0.004 + S.product / 500 + staffTerm);
}

export function startProject(s, id) {
  const S = s.startup;
  const P = projectList(s).find((p) => p.id === id);
  if (!P || !P.can) return false;
  S.projects.push({ id, name: P.name, left: P.months, cost: P.cost, total: P.months });
  log(s, 'feat', `프로젝트 시작: ${P.name} (${P.months}개월, 월 ${won(P.cost)})`);
  return true;
}

export function cancelProject(s, id) {
  const S = s.startup;
  const i = S.projects.findIndex((p) => p.id === id);
  if (i < 0) return false;
  const [p] = S.projects.splice(i, 1);
  S.morale = clamp(S.morale - 4, 0, 100);
  log(s, 'revert', `프로젝트 중단: ${p.name}`);
  return true;
}

function finishProject(s, p) {
  const S = s.startup;
  const P = PROJECTS.find((x) => x.id === p.id);
  const ok = Math.random() < projectChance(s, P);
  const k = ok ? 1 : 0.3;
  let msg = '';
  if (p.id === 'feature') { S.product = clamp(S.product + (12 * k) / productHard(S), 0, 100); msg = '새 기능 출시'; }
  if (p.id === 'refactor') { S.product = clamp(S.product + (5 * k) / productHard(S), 0, 100); S.morale = clamp(S.morale + 5 * k, 0, 100); msg = '코드베이스가 가벼워졌다'; }
  if (p.id === 'campaign') { S.users = Math.round(S.users * (1 + 0.3 * k) + 2000 * k); msg = '캠페인 집행'; }
  if (p.id === 'enterprise') { if (ok) { S.contractRev += 800; S.contractCount = (S.contractCount || 0) + 1; } msg = ok ? '기업 고객과 연간 계약 체결 (월 +800만)' : '영업은 했지만 계약은 다음으로'; }
  if (p.id === 'paywall') { S.arpuMult *= 1 + 0.2 * k; msg = '유료 플랜 개편'; }
  if (p.id === 'aifeat') { S.product = clamp(S.product + (8 * k) / productHard(S), 0, 100); S.aiBoost += 0.2 * k; msg = 'AI 기능 탑재'; }
  // 시장 확장: 성공하면 시장 한도가 곱으로 늘고 다음 단계가 열린다 (실패하면 같은 단계에 다시 도전)
  if (P.cap && ok) { S.expandLv += 1; S.capMult *= P.cap; }
  if (p.id === 'adjacent') msg = ok ? '옆 업종 고객까지 품었다' : '인접 업종에서는 아직 낯선 이름이다';
  if (p.id === 'segment') msg = ok ? '새로운 고객층이 생겼다' : '새 고객층의 반응이 미지근했다';
  if (p.id === 'platform') { if (ok) S.product = clamp(S.product + 4 / productHard(S), 0, 100); msg = ok ? '외부 개발자들이 우리 위에 서비스를 만들기 시작했다' : 'API를 열었지만 쓰는 곳이 별로 없다'; }
  if (p.id === 'acquire') { if (ok) S.users = Math.round(S.users * 1.2); msg = ok ? '경쟁사를 인수해 고객을 흡수했다' : '인수 협상이 결렬됐다'; }
  if (p.id === 'global') { if (ok) S.users = Math.round(S.users * 1.3); msg = ok ? '해외 시장 진출 성공' : '해외 진출이 기대에 못 미쳤다'; }
  if (p.id === 'workshop') { S.morale = clamp(S.morale + 15, 0, 100); msg = '팀 워크숍으로 분위기가 살아났다'; }
  log(s, ok ? 'release' : 'revert', `프로젝트 ${ok ? '성공' : '부진'}: ${p.name} — ${msg}`);
}

// 채용 후보: 매달 새로 3명. 연봉 정책이 높을수록, 회사가 클수록, 인맥이 넓을수록 좋은 사람이 온다
export function candQuality(s) {
  const S = s.startup;
  return clamp({ low: 0.25, market: 0.45, high: 0.7 }[S.policy.pay] + S.stage * 0.05 + (s.stats.network - 40) * 0.004, 0.05, 1);
}
export function candidates(s) {
  const S = s.startup;
  if (!S.cands || S.candT !== s.t) {
    const q = candQuality(s);
    S.cands = [genPerson(q, 'dev'), genPerson(q), genPerson(q)];
    S.candT = s.t;
  }
  return S.cands;
}
export const HEADHUNT_COST = 100;
export function headhunt(s) {
  const S = s.startup;
  if (S.cash < HEADHUNT_COST) return false;
  S.cash -= HEADHUNT_COST;
  const q = Math.min(1, candQuality(s) + 0.2);
  S.cands = [genPerson(q, 'dev'), genPerson(q), genPerson(q)];
  S.candT = s.t;
  log(s, 'chore', `헤드헌터에게 후보 추천을 받았다 (${won(HEADHUNT_COST)})`);
  return true;
}
export function hireCand(s, id) {
  const S = s.startup;
  const list = candidates(s);
  const p = list.find((x) => x.id === id);
  if (!p || S.cash < p.sign) return false;
  S.cash -= p.sign;
  S.cands = list.filter((x) => x !== p);
  p.joinedT = s.t;
  S.staff.push(p);
  S.team = S.staff.length;
  S.morale = clamp(S.morale + 2, 0, 100);
  log(s, 'feat', `${p.name} ${ROLES[p.role].name} 채용 (능력 ${p.ovr}, 계약금 ${won(p.sign)}) — 팀 ${S.team}명`);
  return true;
}
// 아무나 1명 채용 — 이벤트·시뮬레이터에서 쓴다
export function hire(s) {
  const S = s.startup;
  if (!S || S.cash < HIRE_COST) return false;
  S.cash -= HIRE_COST;
  const p = genPerson(candQuality(s));
  p.joinedT = s.t;
  S.staff.push(p);
  S.team = S.staff.length;
  S.morale = clamp(S.morale + 2, 0, 100);
  log(s, 'feat', `${p.name} ${ROLES[p.role].name} 채용 (능력 ${p.ovr}) — 팀 ${S.team}명`);
  return true;
}

export function fire(s, id) {
  const S = s.startup;
  if (!S || S.team <= 0) return false;
  syncStaff(S);
  let i = id ? S.staff.findIndex((p) => p.id === id) : -1;
  if (i < 0) { i = 0; S.staff.forEach((p, k) => { if (p.ovr < S.staff[i].ovr) i = k; }); }
  const [p] = S.staff.splice(i, 1);
  S.team = S.staff.length;
  S.cash -= SEVERANCE;
  S.morale = clamp(S.morale - 12, 0, 100);
  log(s, 'revert', `구조조정 — ${p.name} ${ROLES[p.role].name}을(를) 내보냈다 (위로금 ${won(SEVERANCE)}, 팀 사기↓)`, applyEffects(s, { mental: -4 }));
  return true;
}

export function loanLimit(s) {
  const S = s.startup;
  const rev = revenueOf(s);
  return Math.round(5000 + Math.max(0, rev) * 6 + S.valuation * 0.05);
}
export function borrow(s) {
  const S = s.startup;
  if (S.debt + LOAN_UNIT > loanLimit(s)) return false;
  S.debt += LOAN_UNIT;
  S.cash += LOAN_UNIT;
  log(s, 'chore', `회사 명의로 ${won(LOAN_UNIT)} 대출 (부채 ${won(S.debt)}, 월 이자 0.5%)`);
  return true;
}
export function repay(s) {
  const S = s.startup;
  const amt = Math.min(S.debt, LOAN_UNIT, Math.max(0, S.cash));
  if (amt <= 0) return false;
  S.debt -= amt;
  S.cash -= amt;
  log(s, 'fix', `회사 대출 ${won(amt)} 상환 (남은 부채 ${won(S.debt)})`);
  return true;
}

// 대표 월급 상한: 월 5,000만원 또는 기업가치의 연 0.2% 중 큰 쪽
export const PAY_PCTS = [0.0005, 0.001, 0.002];
export function payCap(s) {
  return Math.max(5000, Math.round(estValue(s) * 0.002 / 12));
}
// 기업가치 비율로 정한 월급 (연봉 = 기업가치 × 비율)
export function pctPay(s, pct) {
  return Math.min(payCap(s), Math.round(estValue(s) * pct / 12));
}
export function setPay(s, v) {
  const S = s.startup;
  S.payPct = null;
  S.ceoPay = Math.round(Math.min(payCap(s), Math.max(0, +v || 0)));
}
export function setPayPct(s, pct) {
  const S = s.startup;
  S.payPct = pct;
  S.ceoPay = pctPay(s, pct);
}

// 배당: 회사 현금에서 주주에게 나눠 준다. 대표는 지분만큼 받고, 세금(약 25%)을 뗀다.
// 회사에는 6개월 치 지출을 남겨 둔다.
export const DIV_TAX = 0.25;
export function divReserve(s) {
  return Math.round(burnOf(s) * 6 + (s.startup.debt || 0));
}
export function divAvailable(s) {
  return Math.max(0, Math.round(s.startup.cash - divReserve(s)));
}
export function dividend(s, frac) {
  const S = s.startup;
  const total = Math.round(divAvailable(s) * frac);
  if (total < 100) return false;
  const mine = Math.round(total * S.equity);
  const net = Math.round(mine * (1 - DIV_TAX));
  S.cash -= total;
  s.assets += net;
  S.divPaid = (S.divPaid || 0) + total;
  log(s, 'release', `배당 ${won(total)} 실시 — 내 지분 ${(S.equity * 100).toFixed(1)}% 몫 ${won(mine)}, 세후 ${won(net)} 입금`);
  return net;
}

// 팀이 감당할 수 있는 사용자 수. 개발자가 가장 많이 감당한다
export const CAP_BASE = 5000;
export function capacityOf(S) {
  let c = CAP_BASE;
  for (const p of S.staff || []) {
    if (p.role === 'dev') c += 50000 * (0.5 + (p.dev || 50) / 100);
    else if (p.role === 'design') c += 15000;
    else c += 10000;
  }
  return Math.round(c);
}
// 지금 사용자 한도와 그 이유 (팀 / 시장)
export function userLimit(S) {
  const sec = SECTORS.find((x) => x.id === S.sector);
  const market = Math.round(sec.cap * (S.capMult || 1));
  const team = capacityOf(S);
  return team < market ? { limit: team, why: 'team', team, market } : { limit: market, why: 'market', team, market };
}

// 공개 채용: 한 번에 여러 명 (후보를 고를 수 없고 수준은 보통). 60%는 개발자
export const MASS_HIRE_N = 5;
export const MASS_HIRE_SIZES = [5, 20, 50];
export const massHireCost = (n) => HIRE_COST * n * 2;
export const MASS_HIRE_COST = massHireCost(MASS_HIRE_N);
export function massHire(s, n = MASS_HIRE_N) {
  const S = s.startup;
  n = Math.max(1, Math.round(n));
  const cost = massHireCost(n);
  if (!S || S.cash < cost) return false;
  S.cash -= cost;
  const devs = Math.round(n * 0.6);
  const names = [];
  for (let i = 0; i < n; i++) {
    const p = genPerson(candQuality(s) * 0.9, i < devs ? 'dev' : undefined);
    p.joinedT = s.t;
    S.staff.push(p);
    names.push(p.name);
  }
  S.team = S.staff.length;
  log(s, 'feat', `공개 채용으로 ${n}명 합류 (${n <= 6 ? names.join(', ') : `개발자 ${devs}명 포함`}) — 팀 ${S.team}명`);
  return true;
}

// '필요한 만큼 채용': 팀이 감당하는 사용자 수가 지금 사용자의 1.3배(최소 +5만 명)가 되도록 필요한 인원.
// 시장 한도보다 더 뽑지는 않는다. 공개 채용 수준의 사람 기준으로 어림한다.
export function hirePlan(s) {
  const S = s.startup;
  const L = userLimit(S);
  const target = Math.min(L.market, Math.max(S.users * 1.3, S.users + 50000));
  const gap = target - capacityOf(S);
  if (gap <= 0) return { n: 0, why: L.team >= L.market ? '이미 시장 한도만큼 감당한다' : '지금 팀으로 충분하다' };
  const devSkill = 25 + candQuality(s) * 0.9 * 25 + 30;
  const perDev = 50000 * (0.5 + devSkill / 100);
  const perHead = 0.6 * perDev + 0.4 * (0.5 * perDev + 0.5 * 12000); // 나머지 40%도 절반은 개발자
  const n = Math.ceil(gap / perHead);
  return { n, cost: massHireCost(n), target: Math.round(target) };
}

export function estValue(s) {
  const S = s.startup;
  if (isListed(S)) return marketCap(S); // 상장사는 시가총액이 곧 기업가치
  const rev = revenueOf(s);
  return Math.round(Math.max(S.valuation, rev * 12 * sectorOf(S).valueMult * REV_VALUE_K * (1 + S.aiBoost)));
}

// 회사 매각: 자문사에 맡기면 2~4개월 뒤 인수 희망자가 가격을 제시한다 (st_sale)
export const SALE_FEE = 300;
export const SALE_RANGE = [0.7, 1.1]; // 기업가치 대비 제시 가격
export function saleStatus(s) {
  const S = s.startup;
  let why = '';
  if (S.saleT != null) why = '인수자를 찾는 중';
  else if (S.stage < 2) why = 'PMF 탐색 단계부터';
  else if (S.saleCoolT && s.t < S.saleCoolT) why = `${S.saleCoolT - s.t}개월 뒤 다시 추진할 수 있다`;
  else if (S.cash < SALE_FEE) why = '자문 수수료가 부족하다';
  return { can: !why, why };
}
// 이 가격에 팔면 내 손에 남는 돈 (부채를 먼저 갚고 지분만큼)
export const saleShare = (s, price) => Math.round(Math.max(0, price - s.startup.debt) * s.startup.equity);
export function startSale(s) {
  const S = s.startup;
  if (!saleStatus(s).can) return false;
  S.cash -= SALE_FEE;
  S.saleT = s.t;
  schedule(s, 'st_sale', 2 + Math.floor(Math.random() * 3));
  log(s, 'chore', `매각 자문사에 회사 매각을 의뢰했다 (수수료 ${won(SALE_FEE)})`);
  return true;
}
export function declineSale(s) {
  const S = s.startup;
  S.saleT = null;
  S.saleOffer = 0;
  S.saleCoolT = s.t + 12;
  S.morale = clamp(S.morale - 5, 0, 100);
}

// 매달 경영 처리 (startupMonth에서 호출)
export function companyMonth(s) {
  const S = s.startup;
  S.lastT = s.t;
  syncStaff(S);
  const w = POLICY.work.options[S.policy.work];
  const pay = POLICY.pay.options[S.policy.pay];
  const wf = POLICY.welfare.options[S.policy.welfare];
  const of = POLICY.office.options[S.policy.office];
  let dm = w.morale + pay.morale + wf.morale + of.morale + (s.focus.includes('team') ? 3 : 0) + (60 - S.morale) * 0.03;
  if (S.cash < 0) dm -= 2;
  S.morale = clamp(S.morale + dm, 0, 100);
  if (S.policy.work === 'crunch') applyEffects(s, { health: -0.5 });

  // 사기가 낮으면 퇴사자가 생긴다
  if (S.team > 0 && S.morale < 45) {
    const p = ((45 - S.morale) / 250) * w.quit * pay.quit * (s.focus.includes('team') ? 0.5 : 1);
    if (Math.random() < p) {
      // 충성도가 낮은 사람이 먼저 나간다
      const tot = S.staff.reduce((t, x) => t + (100 - x.loyal), 0);
      let r = Math.random() * tot;
      let i = 0;
      for (; i < S.staff.length - 1; i++) { r -= 100 - S.staff[i].loyal; if (r <= 0) break; }
      const [q] = S.staff.splice(i, 1);
      S.team = S.staff.length;
      S.product = clamp(S.product - 2, 0, 100);
      log(s, 'revert', `${q.name} ${ROLES[q.role].name}이(가) 사기 저하로 퇴사했다 (${S.team}명 남음)`, applyEffects(s, { mental: -3 }));
    }
  }
  S.goodHires = S.staff.filter((p) => p.ovr >= 68).length;

  // 프로젝트 진행
  for (const p of S.projects.slice()) {
    p.left -= 1;
    if (p.left <= 0) {
      S.projects = S.projects.filter((x) => x !== p);
      finishProject(s, p);
    }
  }
}

export function companyRecord(s) {
  const S = s.startup;
  const rev = revenueOf(s);
  const cost = burnOf(s);
  S.hist.push({ t: s.t, rev, cost, profit: rev - cost, cash: Math.round(S.cash), debt: Math.round(S.debt), users: S.users, val: estValue(s) });
  if (S.hist.length > 240) S.hist.shift();
}

export function prodMult(S) {
  const w = POLICY.work.options[S.policy.work];
  const of = POLICY.office.options[S.policy.office];
  return w.prod * of.prod * (0.7 + S.morale / 200) * (1 + 0.1 * Math.min(S.goodHires || 0, 5));
}
export const priceGrowth = (S) => PRICE[S.price].growth;

export { costsOf };
