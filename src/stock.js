// 상장사 주가: 상장하면 엔딩 대신 주식 시장이 열린다.
// 돈은 만원 단위, 주가는 원 단위. 시가총액(만원) = 주가(원) × 발행주식 수 ÷ 10,000
import { log, queue, revenueOf, quality } from './core.js';
import { SECTORS, REV_VALUE_K } from './data/config.js';
import { clamp, won } from './rules.js';

export const LOCKUP_MONTHS = 6; // 보호예수: 상장 뒤 이 기간에는 대표 지분을 팔 수 없다
export const SELL_GAP = 3; // 지분 매각 뒤 다음 매각까지 개월
export const SELL_TAX = 0.22; // 지분 매각 세금
export const SELL_STEPS = [0.01, 0.05]; // 한 번에 파는 지분 (회사 전체 대비 %p)
export const BUYBACK_STEPS = [0.1, 0.3]; // 자사주 매입: 회사 현금의 비율
export const LIMIT_MOVE = 0.3; // 한 달 상·하한 (±30%)

const sectorOf = (S) => SECTORS.find((x) => x.id === S.sector);
export const isListed = (S) => !!(S && S.listed && S.stock);
export const marketCap = (S) => Math.round((S.stock.price * S.stock.shares) / 10000);

// 실적으로 본 적정 가치 (상장 전 추정 기업가치와 같은 식)
export function fairValue(s) {
  const S = s.startup;
  return Math.max(1, revenueOf(s) * 12 * sectorOf(S).valueMult * REV_VALUE_K * (1 + S.aiBoost));
}

function pushHist(S, t) {
  const K = S.stock;
  const last = K.hist[K.hist.length - 1];
  if (last && last.t === t) last.p = K.price;
  else K.hist.push({ t, p: K.price });
  if (K.hist.length > 240) K.hist.shift();
  K.peak = Math.max(K.peak, K.price);
  S.valuation = marketCap(S);
}

// 수요예측: 시장 분위기·최근 6개월 매출 성장·제품 완성도·운으로 0~1.2
export function ipoDemand(s) {
  const S = s.startup;
  const H = S.hist || [];
  const old = H.length > 6 ? H[H.length - 7].rev : 0;
  const growth = old > 0 ? clamp(revenueOf(s) / old - 1, -0.5, 1.5) : 0.3;
  const d = 0.45 + growth * 0.4 + (quality(S) - 60) / 200
    + (s.market === 'boom' ? 0.25 : s.market === 'freeze' ? -0.3 : 0)
    + (s.market === 'ai' && S.sector === 'ai' ? 0.25 : 0)
    + (Math.random() - 0.5) * 0.4;
  return clamp(d, 0, 1.2);
}
// 호가 단위로 다듬기
const tick = (p) => (p < 10000 ? Math.round(p / 50) * 50 : p < 100000 ? Math.round(p / 100) * 100 : Math.round(p / 1000) * 1000);

// 상장: 수요예측으로 공모가를 정하고, 신주 10%로 회사가 현금을 받고, 대표는 지분 10%를 판다(구주 매출).
// 상장 첫날 주가는 수요에 따라 크게 오르거나(따상) 공모가 아래로 떨어진다.
export function listCompany(s, val) {
  const S = s.startup;
  const demand = ipoDemand(s);
  const priced = val * (0.75 + demand * 0.45); // 수요가 좋으면 기업가치보다 비싸게
  // 공모가: 회사가 클수록 높다 (시총 300억 ≈ 3천원, 1조 ≈ 1만원, 10조 ≈ 2만원, 100조 ≈ 5만원) × 수요 × 운
  const base = 10000 * Math.pow(Math.max(priced, 1) / 100000000, 0.35);
  const ipoPrice = Math.max(1000, tick(base * (0.75 + demand * 0.45) * (0.7 + Math.random() * 0.7)));
  const preShares = Math.max(10000, Math.round((priced * 10000) / ipoPrice));
  const newShares = Math.round(preShares * 0.1);
  S.cash += Math.round((newShares * ipoPrice) / 10000);
  const ownerBefore = S.equity * preShares;
  const sold = ownerBefore * 0.1;
  const cash = Math.round(((sold * ipoPrice) / 10000) * (1 - SELL_TAX));
  s.assets += cash;
  const ratio = Math.round(10 + demand * demand * 1500 + Math.random() * 150);
  // 첫날 등락: 수요가 아주 좋아야 크게 뛴다 (최대 +160% = 따상)
  const pop = clamp(-0.08 + 1.5 * demand * demand + (Math.random() - 0.5) * 0.5, -0.3, 1.6);
  const first = tick(ipoPrice * (1 + pop));
  S.stock = {
    shares: preShares + newShares,
    price: ipoPrice,
    ipoPrice,
    ipoT: s.t,
    lockUntil: s.t + LOCKUP_MONTHS,
    lastSellT: -99,
    lastQRev: revenueOf(s),
    peak: ipoPrice,
    hist: [],
  };
  S.equity = (ownerBefore - sold) / S.stock.shares;
  S.listed = true;
  S.stock.price = first;
  pushHist(S, s.t);
  return { cash, ipoPrice, ratio, pop, first, ttasang: pop >= 1.55 };
}

// 주가를 바로 움직인다 (이벤트·행동의 결과). pct: +0.1 = 10% 상승
export function movePrice(s, pct) {
  const S = s.startup;
  if (!isListed(S)) return 0;
  const K = S.stock;
  const before = K.price;
  K.price = Math.max(100, Math.round(K.price * (1 + clamp(pct, -0.6, 2))));
  pushHist(S, s.t);
  return K.price / before - 1;
}

const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// 매달: 실적 쪽으로 끌려가고, 시장 분위기와 운에 따라 출렁인다
export function stockMonth(s) {
  const S = s.startup;
  if (!isListed(S)) return;
  const K = S.stock;
  const cap = marketCap(S);
  let r = clamp(0.12 * Math.log(fairValue(s) / Math.max(1, cap)), -0.12, 0.12);
  r += s.market === 'boom' ? 0.012 : s.market === 'freeze' ? -0.015 : 0;
  if (s.market === 'ai' && S.sector === 'ai') r += 0.015;
  if (s.focus.includes('invest')) r += 0.01; // IR 활동
  r += gauss() * (S.sector === 'game' ? 0.09 : 0.06);
  r = clamp(r, -LIMIT_MOVE, LIMIT_MOVE);
  K.price = Math.max(100, Math.round(K.price * Math.exp(r)));
  pushHist(S, s.t);
  if (r >= LIMIT_MOVE - 0.001) log(s, 'release', `📈 ${S.name} 상한가! 주가 ${K.price.toLocaleString()}원`);
  else if (r <= -LIMIT_MOVE + 0.001) log(s, 'hotfix', `📉 ${S.name} 하한가… 주가 ${K.price.toLocaleString()}원`);

  const age = s.t - K.ipoT;
  if (age > 0 && age % 3 === 0) queue(s, 'sk_earn');
  if (s.t === K.lockUntil) queue(s, 'sk_lockup');
  if (!K.tenbagger && K.price >= K.ipoPrice * 10) { K.tenbagger = true; s.record.tenbagger = true; queue(s, 'sk_tenbagger'); }
  if (!K.indexed && marketCap(S) >= 100000000) { K.indexed = true; queue(s, 'sk_index'); } // 시가총액 1조 돌파
  if (!K.warned && cap < 0.15 * (K.ipoPrice * K.shares) / 10000) { K.warned = true; queue(s, 'sk_delist'); }
}

// 분기 실적: 지난 분기보다 매출이 얼마나 늘었는지로 주가가 반응한다
export function earnings(s) {
  const S = s.startup;
  const K = S.stock;
  const rev = revenueOf(s);
  const g = K.lastQRev > 0 ? rev / K.lastQRev - 1 : 0;
  K.lastQRev = rev;
  let pct;
  if (g > 0.05) pct = 0.06 + Math.min(0.14, g * 0.5) + Math.random() * 0.04;
  else if (g < -0.02) pct = -0.08 + Math.max(-0.14, g * 0.6) - Math.random() * 0.04;
  else pct = (Math.random() - 0.5) * 0.06;
  return { g, pct, rev };
}

// 대표 지분 매각 (블록딜): 시가보다 3% 싸게 팔고, 세금을 떼고, 시장은 물량 부담으로 주가를 내린다
export function sellStatus(s, pp) {
  const S = s.startup;
  if (!isListed(S)) return { can: false, why: '상장사가 아니다' };
  const K = S.stock;
  if (s.t < K.lockUntil) return { can: false, why: `보호예수 ${K.lockUntil - s.t}개월 남음` };
  if (s.t - K.lastSellT < SELL_GAP) return { can: false, why: `${SELL_GAP - (s.t - K.lastSellT)}개월 뒤 다시 팔 수 있다` };
  if (S.equity - pp < 0.01) return { can: false, why: '지분이 부족하다' };
  return { can: true, why: '' };
}
export function sellProceeds(S, pp) {
  return Math.round(marketCap(S) * pp * 0.97 * (1 - SELL_TAX));
}
export function sellShares(s, pp) {
  const S = s.startup;
  if (!sellStatus(s, pp).can) return false;
  const cash = sellProceeds(S, pp);
  s.assets += cash;
  S.equity -= pp;
  S.stock.lastSellT = s.t;
  const d = movePrice(s, -pp * 1.5 - 0.01);
  log(s, 'chore', `보유 지분 ${(pp * 100).toFixed(0)}%p를 블록딜로 팔았다 — 세후 ${won(cash)} 입금, 주가 ${(d * 100).toFixed(1)}% (남은 지분 ${(S.equity * 100).toFixed(1)}%)`);
  return true;
}

// 자사주 매입: 회사 현금으로 주식을 사서 소각한다 → 발행주식이 줄어 내 지분율이 오르고, 주가도 오른다
export function buybackAmount(S, frac) { return Math.max(0, Math.round(S.cash * frac)); }
export function buyback(s, amount) {
  const S = s.startup;
  if (!isListed(S) || amount <= 0 || S.cash < amount) return false;
  const K = S.stock;
  const owner = S.equity * K.shares;
  const bought = Math.min(K.shares * 0.3, Math.round((amount * 10000) / K.price));
  if (bought < 1) return false;
  S.cash -= Math.round((bought * K.price) / 10000);
  K.shares -= bought;
  S.equity = Math.min(1, owner / K.shares);
  const d = movePrice(s, 0.02 + (bought / (K.shares + bought)) * 1.5);
  log(s, 'feat', `자사주 ${bought.toLocaleString()}주 매입·소각 (${won(amount)}) — 주가 +${(d * 100).toFixed(1)}%, 내 지분 ${(S.equity * 100).toFixed(1)}%`);
  return true;
}

// 액면분할: 1주를 5주로 (주가 1/5, 주식 수 ×5)
export function split(s, n = 5) {
  const K = s.startup.stock;
  K.price = Math.max(100, Math.round(K.price / n));
  K.shares *= n;
  K.ipoPrice = Math.round(K.ipoPrice / n);
  K.peak = Math.round(K.peak / n);
  for (const h of K.hist) h.p = Math.round(h.p / n);
}
