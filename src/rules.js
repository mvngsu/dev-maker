// 이벤트 데이터와 엔진이 함께 쓰는 작은 규칙 함수들.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const clampP = (p) => clamp(p, 0.05, 0.95);

// 판정 표기 "실력 60 기준": 60일 때 50%, 1 높을 때마다 +2%p. 최저 5%, 최고 95%.
export const statCheck = (value, base, bonus = 0) => clampP(0.5 + (value - base) * 0.02 + bonus);

export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;

export function weighted(items, w = (x) => x.p) {
  const total = items.reduce((t, x) => t + Math.max(0, w(x)), 0);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const x of items) {
    r -= Math.max(0, w(x));
    if (r < 0) return x;
  }
  return items[items.length - 1];
}

export const has = (s, f) => s.focus.includes(f);
export const employed = (s) => s.mode === 'employed';
export const jobless = (s) => s.mode === 'jobless';
export const ceo = (s) => s.mode === 'ceo';
export const working = (s) => s.mode === 'employed' || s.mode === 'ceo';
export const ctype = (s) => (s.company ? s.company.type : null);
export const isType = (s, ...ids) => employed(s) && ids.includes(ctype(s));
export const yearsAt = (s) => (s.company ? (s.t - s.company.joinedT) / 12 : 0);

// 만원 단위를 읽기 좋게
export function won(v) {
  const neg = v < 0;
  let n = Math.round(Math.abs(v));
  let out;
  if (n >= 1000000000000) {
    // 1경 = 1조 만원. 경 단위에서는 억 아래를 생략한다
    const gyeong = Math.floor(n / 1000000000000);
    const jo = Math.floor((n % 1000000000000) / 100000000);
    out = jo ? `${gyeong.toLocaleString()}경 ${jo.toLocaleString()}조` : `${gyeong.toLocaleString()}경`;
  } else if (n >= 100000000) {
    // 1조 = 1억 만원. 조 단위에서는 만 단위를 생략한다
    const jo = Math.floor(n / 100000000);
    const eok = Math.floor((n % 100000000) / 10000);
    out = eok ? `${jo.toLocaleString()}조 ${eok.toLocaleString()}억` : `${jo.toLocaleString()}조`;
  } else if (n >= 10000) {
    const eok = Math.floor(n / 10000);
    const man = n % 10000;
    out = man ? `${eok.toLocaleString()}억 ${man.toLocaleString()}만` : `${eok.toLocaleString()}억`;
  } else {
    out = `${n.toLocaleString()}만`;
  }
  return (neg ? '-' : '') + out + '원';
}

export const hex7 = () => Math.floor(Math.random() * 0xfffffff).toString(16).padStart(7, '0');
