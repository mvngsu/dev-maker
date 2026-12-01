// 상장사 주식 이벤트. 주가 변화는 stock.js의 movePrice로 바로 반영한다.
import { statCheck as sc, ceo } from '../rules.js';
import { isListed, marketCap, movePrice, earnings, buyback, buybackAmount, split, fairValue } from '../stock.js';

const su = (s) => s.startup;
const listed = (s) => ceo(s) && isListed(su(s));
const K = (s) => su(s).stock;
const pctStr = (d) => `${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}%`;
// 주가를 움직이고 그 결과를 로그 끝에 붙인다
const mv = (s, g, pct, msg) => {
  const d = movePrice(s, pct);
  const L = s.log[s.log.length - 1];
  const add = `${msg ? msg + ', ' : ''}주가 ${pctStr(d)} → ${K(s).price.toLocaleString()}원`;
  if (L) L.delta = L.delta ? `${L.delta}, ${add}` : add;
  return d;
};

export const STOCK_EVENTS = [
  {
    id: 'sk_bell', title: '상장 기념식', type: 'choice', tag: 'release', style: 'news', paper: '한국경제신문', weight: 0, cond: listed,
    headline: (s) => `${su(s).name}, 오늘 증시 입성… 공모가 ${K(s).ipoPrice.toLocaleString()}원`,
    text: (s) => `거래소 단상에서 개장 종을 쳤다. 시가총액 ${s.fmt(marketCap(su(s)))}, 내 지분 ${(su(s).equity * 100).toFixed(1)}%. 이제 매달 주가가 회사의 성적표다. (경영실 → 📈 주식)`,
    choices: [{ label: '종을 친다', effects: { mental: 12, log: '상장 첫날, 종을 쳤다' } }],
  },
  // ───── 정기 ─────
  {
    id: 'sk_earn', title: '분기 실적 발표', type: 'auto', tag: 'release', weight: 0, cond: listed,
    pre: (s) => { s.tmp.earn = earnings(s); },
    text: (s) => {
      const e = s.tmp.earn || { g: 0, pct: 0 };
      const how = e.g > 0.05 ? '어닝 서프라이즈! 시장 예상을 웃돌았다' : e.g < -0.02 ? '어닝 쇼크. 실적이 뒷걸음쳤다' : '실적이 시장 예상에 부합했다';
      return `분기 실적 발표 — 매출 전 분기 대비 ${pctStr(e.g)}. ${how}`;
    },
    effects: { run: (s, g) => { const e = s.tmp.earn; if (e) mv(s, g, e.pct); } },
  },
  {
    id: 'sk_lockup', title: '보호예수 해제', type: 'auto', tag: 'hotfix', weight: 0, cond: listed,
    text: '상장 6개월, 보호예수가 풀렸다. 초기 투자자들이 물량을 쏟아낸다. 이제 대표 지분도 팔 수 있다.',
    effects: { run: (s, g) => mv(s, g, -0.06 - Math.random() * 0.05) },
  },
  // ───── 랜덤 ─────
  {
    id: 'sk_short', title: '공매도 리포트', type: 'choice', tag: 'hotfix', style: 'news', paper: '마켓워치', weight: 0.6, cooldown: 30, cond: listed,
    headline: (s) => `"${su(s).name}, 매출 부풀리기 의혹" — 해외 공매도 펀드 보고서`,
    text: '해외 공매도 펀드가 우리 회사를 저격하는 보고서를 냈다. 장 시작과 동시에 주가가 흔들린다.',
    choices: [
      { label: '반박 자료를 내고 IR을 연다', hint: '소통', check: (s) => sc(s.stats.comm, 45),
        success: { mental: 3, log: '조목조목 반박했다. 시장이 우리 편을 들었다', run: (s, g) => mv(s, g, 0.05) },
        fail: { mental: -6, log: '해명이 오히려 의혹을 키웠다', run: (s, g) => mv(s, g, -0.16) } },
      { label: '대응하지 않는다', effects: { mental: -3, log: '무대응으로 일관했다', run: (s, g) => mv(s, g, -0.1) } },
    ],
  },
  {
    id: 'sk_analyst', title: '증권사 리포트', type: 'auto', tag: 'chore', weight: 0.9, cooldown: 12, cond: listed,
    pre: (s) => { s.tmp.up = fairValue(s) > marketCap(su(s)); },
    text: (s) => (s.tmp.up ? '대형 증권사가 목표주가를 올렸다. "실적 대비 저평가"' : '증권사가 목표주가를 내렸다. "성장 둔화 우려"'),
    effects: { run: (s, g) => mv(s, g, s.tmp.up ? 0.05 + Math.random() * 0.04 : -0.04 - Math.random() * 0.04) },
  },
  {
    id: 'sk_index', title: '대표 지수 편입', type: 'choice', tag: 'release', style: 'news', paper: '한국경제신문', weight: 0, once: true, cond: listed,
    headline: (s) => `${su(s).name}, 시가총액 1조 돌파… 대표 지수 편입 확정`,
    text: '시가총액이 1조원을 넘어 대표 지수에 편입된다. 지수를 따라가는 펀드들의 매수가 몰려온다.',
    choices: [{ label: '종을 다시 한 번 쳐 보고 싶다', effects: { mental: 8, log: '대표 지수에 편입됐다', run: (s, g) => mv(s, g, 0.08) } }],
  },
  {
    id: 'sk_split', title: '액면분할', type: 'choice', tag: 'feat', weight: 1.5, cooldown: 36,
    cond: (s) => listed(s) && K(s).price >= 500000,
    text: (s) => `주가가 ${K(s).price.toLocaleString()}원이다. 개인 투자자들이 "한 주가 너무 비싸다"고 한다.`,
    choices: [
      { label: '1주를 5주로 액면분할한다', effects: { log: '액면분할 (1주 → 5주)', run: (s, g) => { split(s, 5); mv(s, g, 0.05, '거래량 급증'); } } },
      { label: '그대로 둔다', effects: { log: '"비싼 주식이 좋은 주식이다"' } },
    ],
  },
  {
    id: 'sk_meme', title: '테마주', type: 'auto', tag: 'release', weight: (s) => (s.market === 'ai' || su(s).sector === 'ai' ? 0.6 : 0.25), cooldown: 36, cond: listed,
    text: '커뮤니티에서 우리 회사가 갑자기 테마주로 엮였다. 이유를 아는 사람은 아무도 없다.',
    effects: { run: (s, g) => mv(s, g, 0.2 + Math.random() * 0.2) },
  },
  {
    id: 'sk_activist', title: '행동주의 펀드', type: 'choice', tag: 'hotfix', style: 'news', paper: '마켓워치', weight: 0.5, once: true,
    cond: (s) => listed(s) && su(s).cash >= 10000 && K(s).price < K(s).ipoPrice * 1.5,
    headline: (s) => `행동주의 펀드, ${su(s).name} 지분 5% 확보… "쌓아 둔 현금을 주주에게"`,
    text: '행동주의 펀드가 지분을 사 모았다. 쌓아 둔 현금으로 자사주를 사라고 요구한다.',
    choices: [
      { label: (s) => `요구를 받아들여 자사주를 산다 (${s.fmt(buybackAmount(su(s), 0.3))})`, effects: { log: '행동주의 펀드의 요구를 받아들였다', run: (s) => buyback(s, buybackAmount(su(s), 0.3)) } },
      { label: '경영권 간섭이라며 거절한다', effects: { mental: -5, log: '요구를 거절했다. 펀드가 주주 서한을 공개했다', run: (s, g) => mv(s, g, -0.08) } },
    ],
  },
  {
    id: 'sk_agm', title: '주주총회', type: 'choice', tag: 'chore', weight: 1, cooldown: 12, cond: (s) => listed(s) && s.t - K(s).ipoT >= 10,
    text: (s) => {
      const k = K(s);
      const d = k.price / k.ipoPrice - 1;
      return d >= 0 ? `정기 주주총회. 주가는 공모가보다 ${pctStr(d)}. 주주들 표정이 밝다.` : `정기 주주총회. 주가는 공모가보다 ${pctStr(d)}. 성난 소액주주들이 마이크를 잡았다.`;
    },
    choices: [
      { label: (s) => `배당을 약속한다 (회사 현금 ${s.fmt(Math.round(Math.max(0, su(s).cash) * 0.1))})`, show: (s) => su(s).cash > 0,
        effects: { mental: 2, log: '배당을 약속했다', run: (s, g) => { su(s).cash -= Math.round(su(s).cash * 0.1); mv(s, g, 0.04); } } },
      { label: '"이익은 성장에 재투자합니다"', effects: { log: '재투자 방침을 밝혔다', run: (s, g) => mv(s, g, K(s).price >= K(s).ipoPrice ? 0.02 : -0.04) } },
    ],
  },
  {
    id: 'sk_crash', title: '증시 폭락', type: 'auto', tag: 'hotfix', weight: (s) => (s.market === 'freeze' ? 0.8 : 0.15), cooldown: 24, cond: listed,
    text: '금리 쇼크로 증시 전체가 무너졌다. 좋은 회사, 나쁜 회사 가리지 않는다.',
    effects: { mental: -4, run: (s, g) => mv(s, g, -0.15 - Math.random() * 0.12) },
  },
  {
    id: 'sk_owner', title: '오너 리스크', type: 'choice', tag: 'hotfix', style: 'news', paper: '한빛일보', weight: 0.8, cooldown: 36,
    cond: (s) => listed(s) && (s.burnout >= 60 || s.stats.mental < 30),
    headline: (s) => `${su(s).name} 대표, 직원에게 막말 논란`,
    text: '지친 얼굴로 회의에서 한 말이 녹음돼 기사로 나왔다. 주가가 흔들린다.',
    choices: [
      { label: '공식 사과문을 낸다', effects: { mental: -5, log: '사과문을 냈다', run: (s, g) => mv(s, g, -0.03) } },
      { label: '"사실과 다르다"며 버틴다', effects: { log: '논란을 부인했다', run: (s, g) => mv(s, g, -0.12) } },
    ],
  },
  // ───── 마일스톤 ─────
  {
    id: 'sk_tenbagger', title: '텐배거', type: 'choice', tag: 'release', style: 'news', paper: '한국경제신문', weight: 0,
    headline: (s) => `공모가의 10배… ${su(s).name}, 올해의 텐배거`,
    text: (s) => `주가가 공모가의 10배를 넘었다. 상장 첫날 산 사람들이 우리 회사 이야기만 한다. 내 지분 가치는 ${s.fmt(Math.round(marketCap(su(s)) * su(s).equity))}.`,
    choices: [{ label: '아직 시작일 뿐이다', effects: { mental: 10, log: '주가가 공모가의 10배를 넘었다' } }],
  },
  {
    id: 'sk_delist', title: '관리종목 경고', type: 'auto', tag: 'revert', weight: 0,
    text: '시가총액이 공모 때의 15% 아래로 떨어졌다. 거래소가 관리종목 지정을 경고했다.',
    effects: { mental: -10, run: (s, g) => mv(s, g, -0.06) },
  },
];
