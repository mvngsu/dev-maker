// 대표 모드: 회사 지표 계산과 창업 관련 행동
import { SECTORS, STARTUP_STAGES, ROUND_NAMES, ROUND_MIN_VAL, ROUND_DILUTION, ROUND_REV_TARGET, ROUND_USER_TARGET, ROUND_MAX_VAL, ROUND_GAP, REV_VALUE_K } from './data/config.js';
import { gain, log, queue, schedule, addMod, modMult, revenueOf, burnOf, runway, applyEffects, ensureCompany, focusGain, genPerson, ROLES, productHard, quality } from './core.js';
import { companyMonth, companyRecord, prodMult, priceGrowth, estValue, pctPay, capacityOf } from './company.js';
import { rand, randInt, chance, clamp, clampP, won, pick } from './rules.js';
import { listCompany, stockMonth, isListed } from './stock.js';

export const sectorOf = (S) => SECTORS.find((x) => x.id === S.sector);

export function cofounderOptions(s) {
  return [
    { id: 'solo', name: '혼자', ok: true, equity: 1, desc: '지분 100%. 혼자 다 해서 성장 -30%' },
    { id: 'colleague', name: '전 회사 동료', ok: s.stats.network >= 40, equity: 0.6, desc: '지분 60%. 개발 속도 +30% (인맥 40 이상)' },
    { id: 'sales', name: '영업·기획 출신 지인', ok: s.stats.network >= 30, equity: 0.6, desc: '지분 60%. 영업 효율 +40% (인맥 30 이상)' },
    { id: 'buddy', name: '부트캠프·스터디 동기', ok: s.origin === 'bootcamp' || !!s.flags.studyGroup, equity: 0.5, desc: '지분 50%. 팀워크 좋음, 둘 다 경험 부족' },
  ];
}

export function canFound(s) {
  if (!(s.mode === 'employed' || s.mode === 'jobless')) return false;
  // 창업 기준: 자산 1억 이상
  return s.assets >= 10000;
}

export function found(s, cfg, ctx) {
  const cof = cofounderOptions(s).find((c) => c.id === cfg.cofounder) || cofounderOptions(s)[0];
  const capital = Math.max(0, Math.round(cfg.capital));
  if (s.mode === 'employed') ctx.quitCompany('퇴사, 창업 준비');
  s.assets -= capital;
  s.mode = 'ceo';
  s.startupCount += 1;
  s.startup = {
    name: cfg.name || ctx.companyName(),
    logo: cfg.logo || '🚀',
    sector: cfg.sector,
    cash: capital,
    equity: cof.equity,
    cofounder: cof.id,
    ceoPay: cfg.ceoPay,
    product: cfg.fromSide ? 35 : 0,
    users: cfg.fromSide ? 10000 : 0,
    team: 0,
    stage: cfg.fromSide ? 1 : 0,
    stageT: s.t,
    foundedT: s.t,
    valuation: 0,
    rounds: 0,
    pivots: 0,
    burnExtra: 0,
    paid: false,
    loan: 0,
    launched: cfg.sector !== 'game',
    pitchBonus: 0,
    lastUsers: cfg.fromSide ? 10000 : 0,
  };
  ensureCompany(s.startup);
  s.record.startups.push({ name: s.startup.name, sector: cfg.sector, maxValuation: 0, exit: 0 });
  s.focus = ['product', 'sales'];
  log(s, 'feat', `${s.startup.name} 창업 (${sectorOf(s.startup).name}, 자본금 ${won(capital)}, ${cof.name})`);
  queue(s, 'st_01');
}

export function startupMonth(s, ctx) {
  const S = ensureCompany(s.startup);
  const sec = sectorOf(S);
  const f = (id) => s.focus.includes(id);
  companyMonth(s);

  // 대표 집중 효과
  // 직원 능력: 개발자·디자이너는 완성도, 마케터·영업은 사용자 증가
  let prodGain = (S.staff || []).reduce((t, p) => t + (p.role === 'dev' ? 0.15 + p.dev / 150 : p.role === 'design' ? 0.1 + p.design / 200 : 0.08), 0);
  const staffGrowth = (S.staff || []).reduce((t, p) => t + (p.role === 'mkt' || p.role === 'sales' ? p.comm / 1000 : 0), 0);
  let userMult = 1;
  if (f('product')) {
    let m = 5;
    if (S.cofounder === 'colleague') m *= 1.3;
    if (S.cofounder === 'solo') m *= 0.7;
    if (S.cofounder === 'buddy') m *= 0.9;
    prodGain += m;
    focusGain(s, 'product', 'coding', 0.5); focusGain(s, 'product', 'design', 0.4); focusGain(s, 'product', 'mental', -1);
    s.commits += 60;
  }
  prodGain *= modMult(s, 'productGrowth') * prodMult(S);
  if (f('sales')) {
    let m = 0.4;
    if (S.cofounder === 'sales') m *= 1.4;
    if (S.sector === 'edu' && s.origin === 'bootcamp') m *= 1.3;
    userMult += m; focusGain(s, 'sales', 'network', 0.8); focusGain(s, 'sales', 'comm', 0.5);
    ((s.focusFx ??= {}).sales ??= {}).users = Math.round(m * 100);
  }
  if (f('invest')) focusGain(s, 'invest', 'mental', -2);
  if (f('marketing')) { userMult += 0.6; ((s.focusFx ??= {}).marketing ??= {}).users = 60; }
  if (f('team')) focusGain(s, 'team', 'mental', 0.3);
  if (f('exercise')) { focusGain(s, 'exercise', 'health', 2 * (s.items.gym ? 1.5 : 1)); focusGain(s, 'exercise', 'mental', 0.5); focusGain(s, 'exercise', 'persist', 0.2); }
  if (f('rest')) { focusGain(s, 'rest', 'mental', 2); focusGain(s, 'rest', 'health', 1); s.burnout = Math.max(0, s.burnout - 10); }
  userMult += staffGrowth;
  if (S.cofounder === 'solo') userMult *= 0.7;
  userMult *= priceGrowth(S);
  if (f('family')) { focusGain(s, 'family', 'mental', 1); }
  if (f('selfdev')) { focusGain(s, 'selfdev', 'coding', 0.4); focusGain(s, 'selfdev', 'design', 0.3); focusGain(s, 'selfdev', 'algo', 0.3); focusGain(s, 'selfdev', 'learn', 0.1); focusGain(s, 'selfdev', 'mental', -0.5); s.commits += 15; }
  // 새 경영 방침
  if (f('cost')) S.morale = Math.max(0, (S.morale ?? 60) - 0.5);
  if (f('quality')) { prodGain += 1; }
  if (f('pr')) { userMult += 0.2; focusGain(s, 'pr', 'network', 0.3); focusGain(s, 'pr', 'comm', 0.2); ((s.focusFx ??= {}).pr ??= {}).users = 20; }
  if (f('partner')) {
    focusGain(s, 'partner', 'network', 0.5);
    if (S.stage >= 3 && chance(0.12)) {
      const amt = Math.round(1500 + revenueOf(s) * rand(1, 3));
      S.cash += amt;
      log(s, 'feat', `${pick(['대기업', '통신사', '은행', '유통사', '해외 기업'])}과 제휴 계약을 맺었다 — 계약금 ${won(amt)}`);
    }
  }

  // 대표 기본 스트레스
  gain(s, 'mental', -0.5); gain(s, 'health', -0.4); gain(s, 'skill', 0.2);

  const pb = S.product;
  // 버전이 높을수록 사용자 기대치가 높아져 완성도가 조금씩 깎인다 (v2 -0.3, v3 -0.6 … 최대 -1.5)
  const expect = Math.min(1.5, 0.3 * (S.version - 1));
  S.product = clamp(S.product + (prodGain > 0 ? prodGain / productHard(S) : prodGain) - expect, 0, 100);
  if (f('product') && S.product > pb) ((s.focusFx ??= {}).product ??= {}).product = S.product - pb;
  // 완성도 100: 메이저 업데이트 출시 → 버전이 오르고(영구 효과) 완성도는 30부터 다시 쌓는다
  if (S.product >= 100 && S.stage >= 1) majorRelease(s);

  // 사용자
  if (S.stage >= 1) {
    let g = sec.growth * (0.4 + quality(S) / 80) * versionGrowth(S) * userMult * modMult(s, 'userGrowth');
    g *= s.market === 'boom' ? 1.1 : s.market === 'freeze' ? 0.9 : 1;
    if (s.market === 'ai' && S.sector === 'ai') g *= 1.2;
    g *= S.sector === 'game' ? rand(0.1, 2.2) : rand(0.4, 1.6);
    const seed = 3 + (f('sales') ? 15 : 0) + (f('marketing') ? 40 : 0);
    const churn = S.users * (quality(S) < 40 ? (40 - quality(S)) / 400 : 0.01) * modMult(s, 'churn') * (f('quality') ? 0.6 : 1);
    let cap = sec.cap * S.capMult;
    if (S.sector === 'game' && !S.launched) cap = 2000;
    // 팀·시장이 감당할 수 있는 만큼만 스스로 큰다.
    // 이벤트로 한도를 넘게 얻은 사용자는 바로 사라지지 않고, 넘친 만큼만 매달 조금씩 빠진다
    const limit = Math.min(capacityOf(S), cap);
    let over = 0;
    const fill = S.users / limit;
    if (fill >= 1) { g = 0; over = (S.users - limit) * 0.015; }
    else if (fill >= 0.8) g *= 1 - (fill - 0.8) / 0.2 * 0.85;
    const grown = S.users + S.users * g + seed - churn - over;
    // 스스로 크는 건 한도까지만 (이미 넘어 있으면 줄어들기만 한다)
    S.users = Math.round(Math.max(0, S.users > limit ? Math.min(S.users, grown) : Math.min(grown, limit)));
    const capT = capacityOf(S);
    if (S.users >= capT * 0.95 && capT < cap && s.t - (S.capWarnT ?? -99) >= 12) {
      S.capWarnT = s.t;
      log(s, 'hotfix', `서버도 사람도 한계다. 지금 팀(${S.team}명)으로는 사용자 ${capT.toLocaleString()}명까지 — 개발자를 더 뽑아야 큰다 (경영실 → 인력)`);
    }
  }
  if (S.lastUsers > 500 && S.users > S.lastUsers * 1.5 && chance(f('quality') ? 0.12 : 0.4)) schedule(s, 'st_12', 1);
  S.lastUsers = S.users;

  const rev = revenueOf(s);
  if (rev > 0 && !S.paid) { S.paid = true; queue(s, 'st_04'); }
  const burn = burnOf(s);
  S.cash += rev - burn;

  // 개인 재정 (기업가치 비율 월급이면 매달 다시 계산한다)
  if (S.payPct) S.ceoPay = pctPay(s, S.payPct);
  s.maxSalary = Math.max(s.maxSalary || 0, S.ceoPay * 12);
  if (S.ceoPay > 0) s.assets += Math.round(S.ceoPay * 0.85);
  else {
    s.counters.zeroPayMonths = (s.counters.zeroPayMonths || 0) + 1;
    gain(s, 'mental', -1);
    if (!['rich', 'comfy'].includes(s.family)) s.assets -= 80;
  }

  // 단계 전환
  const adv = (msg) => { S.stage += 1; S.stageT = s.t; log(s, 'feat', msg); };
  if (S.stage === 0 && S.product >= 30) { adv(`MVP 출시 — ${S.name}가 세상에 나왔다`); S.users += 10; }
  else if (S.stage === 1 && S.users >= 1000) adv('사용자 1000명 돌파 — PMF 탐색 단계');
  else if (S.stage === 2 && (rev >= 1000 || S.users >= 30000)) adv('지표가 나오기 시작했다 — 시드 투자 단계');
  else if (S.stage === 4 && rev >= 5000) adv(`월 매출 ${won(rev)} — 시리즈 B 이후 단계`);

  // 게임 출시 판정
  if (S.sector === 'game' && !S.launched && S.product >= 50 && !s.queue.some((q) => q.id === 'st_launch')) queue(s, 'st_launch');

  // 대표 집중 이벤트
  // 상장 뒤에는 투자 라운드 대신 주식 시장 (투자 유치 방침은 IR 활동이 되어 주가를 받친다)
  if (f('invest') && chance(0.3) && !isListed(S)) {
    if (S.rounds < ROUND_NAMES.length && s.t - (S.lastRoundT ?? -99) >= ROUND_GAP) {
      s.tmp.roundName = ROUND_NAMES[S.rounds];
      queue(s, 'st_pitch');
    } else if (canAskIpo(s)) queue(s, 'st_19');
  }
  if (f('hire') && chance(0.4)) queue(s, 'st_hire');

  // 현금 바닥
  if (S.cash <= 0) queue(s, 'st_07');
  stockMonth(s);
  companyRecord(s);
  S.valuation = Math.max(S.valuation, 0);

  // 기록
  const rec = s.record.startups[s.record.startups.length - 1];
  const est = estValue(s);
  const val = Math.max(S.valuation, Math.min(est, S.prevEst ?? est));
  S.prevEst = est;
  if (rec) rec.maxValuation = Math.max(rec.maxValuation, val);
  s.record.maxValuation = Math.max(s.record.maxValuation, val);
  s.record.maxPivots = Math.max(s.record.maxPivots, S.pivots);
}

function roundScore(s) {
  const S = s.startup;
  const r = Math.min(S.rounds, ROUND_REV_TARGET.length - 1);
  const rev = revenueOf(s);
  const rs = rev / ROUND_REV_TARGET[r];
  const us = S.users / ROUND_USER_TARGET[r];
  // 매출과 사용자 둘 다 봐야 한다 (한쪽만 좋으면 절반)
  return { r, rs, us, score: Math.min(1.5, (Math.min(rs, 1.5) + Math.min(us, 1.5)) / 2) };
}

export function pitchChance(s, fit) {
  const S = s.startup;
  const { rs, us, score } = roundScore(s);
  let p = 0.02 + 0.32 * score + S.product / 400 + Math.min(0.08, (s.stats.network - 30) * 0.0015) + Math.min(0.08, (s.stats.comm - 40) * 0.002) + S.pitchBonus;
  if (s.talent === 'talk') p += 0.1;
  if (S.sector === 'ai') p += 0.1;
  if (s.market === 'boom') p += 0.1;
  if (s.market === 'freeze') p -= 0.15;
  if (s.market === 'ai' && S.sector === 'ai') p += 0.1;
  const good = (fit === 'revenue' && rs >= us && rs > 0.3) || (fit === 'users' && us >= rs && us > 0.3) ||
    (fit === 'product' && S.product >= 60) || (fit === 'vision' && s.talent === 'talk');
  p += good ? 0.1 : -0.05;
  return clampP(p);
}

export function pitch(s, fit) {
  const S = s.startup;
  const sec = sectorOf(S);
  const { r, score } = roundScore(s);
  const p = pitchChance(s, fit);
  S.pitchBonus = 0;
  const roundName = ROUND_NAMES[Math.min(S.rounds, ROUND_NAMES.length - 1)];
  if (Math.random() < p) {
    const rev = revenueOf(s);
    const valuation = Math.round(Math.min(ROUND_MAX_VAL[r] * rand(0.8, 1), Math.max(
      ROUND_MIN_VAL[r] * (0.5 + score * 0.7) * rand(0.85, 1.2),
      rev * 12 * sec.valueMult * REV_VALUE_K * rand(0.8, 1.3),
    )));
    const dil = ROUND_DILUTION[r];
    const raised = Math.round(valuation * dil);
    S.cash += raised;
    S.equity *= 1 - dil;
    S.rounds += 1;
    S.lastRoundT = s.t;
    S.valuation = valuation;
    const d = applyEffects(s, { mental: 8 });
    log(s, 'feat', `${roundName} 투자 유치 성공: ${won(raised)} (기업가치 ${won(valuation)})`, d);
    if (S.stage === 3) { S.stage = 4; S.stageT = s.t; log(s, 'feat', '시리즈 A 단계 진입'); }
    if (S.rounds === 1 && S.team === 0) schedule(s, 'st_11', 1);
    s.record.maxValuation = Math.max(s.record.maxValuation, valuation);
    return true;
  }
  const d = applyEffects(s, { mental: -5 });
  log(s, 'revert', `${roundName} 투자 미팅에서 고배를 마셨다`, d);
  return false;
}

export function demoDay(s, style) {
  const { score } = roundScore(s);
  const p = style === 'numbers' ? clampP(0.15 + score * 0.6) : clampP(0.1 + (s.talent === 'talk' ? 0.2 : 0) + s.stats.comm * 0.005 + s.stats.network * 0.001);
  if (Math.random() < p) {
    s.startup.pitchBonus = 0.2;
    log(s, 'feat', `데모데이 피칭 성공 — 투자사 미팅 요청이 쏟아졌다`, applyEffects(s, { network: 4, mental: 4 }));
    if (s.startup.rounds < ROUND_NAMES.length && s.t - (s.startup.lastRoundT ?? -99) >= ROUND_GAP) {
      s.tmp.roundName = ROUND_NAMES[s.startup.rounds];
      queue(s, 'st_pitch');
    }
  } else {
    log(s, 'revert', '데모데이 피칭 — 박수는 받았는데 연락은 없다', applyEffects(s, { mental: -4 }));
  }
}

export function hire(s) {
  const S = s.startup;
  const p = genPerson(chance(0.4) ? 0.85 : 0.45);
  p.joinedT = s.t;
  S.staff.push(p);
  S.team = S.staff.length;
  log(s, 'feat', `${p.name} ${ROLES[p.role].name} 채용 (능력 ${p.ovr}) — 팀 ${S.team}명`);
}

export function pivot(s) {
  const S = s.startup;
  const others = SECTORS.filter((x) => x.id !== S.sector);
  S.sector = pick(others).id;
  S.product = 0; S.users = 0; S.stage = 0; S.stageT = s.t; S.paid = false; S.lastUsers = 0;
  S.launched = S.sector !== 'game';
  S.pivots += 1;
  s.record.maxPivots = Math.max(s.record.maxPivots, S.pivots);
  log(s, 'refactor', `피봇 — ${sectorOf(S).name}로 방향을 틀었다 (피봇 ${S.pivots}회)`);
}

export function injectPersonal(s) {
  const S = s.startup;
  const need = Math.max(1000, -S.cash + burnOf(s) * 6);
  const amt = Math.round(Math.min(Math.max(0, s.assets), need));
  s.assets -= amt; S.cash += amt;
  log(s, 'fix', `개인 자산 ${won(amt)}을 회사에 넣었다`, applyEffects(s, { mental: -4 }));
}

export function startupLaunch(s, bonus) {
  const S = s.startup;
  S.launched = true;
  const r = Math.random();
  if (r < 0.25 + bonus) {
    S.users = Math.round(S.users * randInt(8, 20) + 5000);
    log(s, 'release', `출시 대박 — 스토어 인기 1위! 사용자 ${S.users.toLocaleString()}명`, applyEffects(s, { mental: 15 }));
  } else if (r < 0.7 + bonus) {
    S.users = Math.round(S.users * 2 + 1000);
    log(s, 'release', `출시 — 무난한 성적. 사용자 ${S.users.toLocaleString()}명`, applyEffects(s, { mental: 3 }));
  } else {
    S.users = Math.round(S.users * 0.3);
    log(s, 'revert', '출시 — 리뷰 평점 2.1. 아무도 다운받지 않았다', applyEffects(s, { mental: -10 }));
  }
}

export function closeStartup(s, ctx) {
  const S = s.startup;
  if (!S) return;
  if (S.loan) s.assets -= S.loan;
  if (S.cash > 0) s.assets += Math.round(S.cash * S.equity * 0.5);
  log(s, 'revert', `${S.name} 폐업${S.loan ? ` — 연대보증 대출 ${won(S.loan)}이 개인 빚으로 남았다` : ''}`);
  s.lastStartup = { name: S.name };
  s.startup = null;
  s.flags.startupExp = true;
  if (s.age >= 50) s.flags.lateFail = s.t;
  ctx.toJobless();
  s.focus = ['portfolio', 'rest'];
  queue(s, 'st_20');
}

export function exitAcq(s, ctx) {
  const S = s.startup;
  const price = s.tmp.acqPrice || S.valuation;
  const mine = Math.round(Math.max(0, price - S.debt) * S.equity);
  s.assets += mine - (S.loan || 0);
  const rec = s.record.startups[s.record.startups.length - 1];
  if (rec) { rec.exit = mine; rec.maxValuation = Math.max(rec.maxValuation, price); }
  s.record.exitAmount = Math.max(s.record.exitAmount, mine);
  log(s, 'release', `${S.name}를 ${won(price)}에 매각. 내 몫 ${won(mine)}`);
  ctx.end('end_exit');
}

export function ipo(s, ctx) {
  const S = s.startup;
  const rev = revenueOf(s);
  const p = rev >= 150000 ? 0.45 : rev >= 80000 ? 0.25 : 0.1;
  if (Math.random() < p) {
    // 상장해도 게임은 이어진다: 주식 시장이 열리고 기업가치는 매달 주가로 정해진다 (stock.js)
    const val = Math.round(Math.max(S.valuation * 1.3, rev * 12 * sectorOf(S).valueMult * REV_VALUE_K * 1.5));
    const L = listCompany(s, val);
    s.tmp.ipo = L;
    const rec = s.record.startups[s.record.startups.length - 1];
    if (rec) { rec.ipo = true; rec.maxValuation = Math.max(rec.maxValuation, S.valuation); }
    s.record.maxValuation = Math.max(s.record.maxValuation, S.valuation);
    s.record.ipo = true;
    log(s, 'release', `🔔 상장 승인! 수요예측 경쟁률 ${L.ratio.toLocaleString()}:1, 공모가 ${L.ipoPrice.toLocaleString()}원 — 구주 매출로 세후 ${won(L.cash)} 입금, 내 지분 ${(S.equity * 100).toFixed(1)}%`);
    log(s, L.pop >= 0 ? 'release' : 'revert', `상장 첫날 ${L.ttasang ? '따상! ' : ''}종가 ${L.first.toLocaleString()}원 (공모가 대비 ${L.pop >= 0 ? '+' : ''}${Math.round(L.pop * 100)}%) — 시가총액 ${won(S.valuation)}`);
    queue(s, 'sk_bell');
  } else {
    S.ipoAskT = s.t + 12;
    log(s, 'revert', '상장 심사에서 미승인 통보를 받았다', applyEffects(s, { mental: -15 }));
  }
}

// 상장 주관사 미팅을 다시 열 수 있는가 (상장 준비 중이 아니고, 2년에 한 번. 심사 탈락 뒤에는 3년)
export function canAskIpo(s) {
  const S = s.startup;
  return !!S && !S.listed && S.stage >= 5 && S.rounds >= 4 && revenueOf(s) >= 120000 && !s.mods.some((m) => m.tag === 'ipoPrep' && m.until > s.t) &&
    s.t - (S.ipoAskT ?? -99) >= 24 && !s.queue.some((q) => q.id === 'st_19' || q.id === 'st_ipo');
}

// 제품 버전: 메이저 업데이트마다 객단가 +15%(core.js revenueOf), 사용자 증가 +10%
export const versionGrowth = (S) => 1 + 0.1 * ((S.version || 1) - 1);
export function majorRelease(s) {
  const S = s.startup;
  S.version = (S.version || 1) + 1;
  S.product = 30;
  log(s, 'release', `🚀 ${S.name} v${S.version}.0 출시 — 메이저 업데이트 (객단가 +15%, 사용자 증가 +10% 영구). 완성도는 30부터 다시 쌓는다`);
  queue(s, 'st_major');
}

export function stageName(S) {
  return STARTUP_STAGES[S.stage];
}

export { runway, burnOf, revenueOf };
