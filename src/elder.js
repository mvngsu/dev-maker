// 여생: 엔딩을 본 뒤 계속 살아가는 은퇴 생활.
// 나이가 들수록 건강이 줄고 병이 생기며, 60세부터는 매달 조금씩 생을 마칠 확률이 생긴다.
import { ELDER_FOCUS, DISEASES } from './data/elder.js';
import { gain, log, queue, applyEffects, focusGain } from './core.js';
import { chance, pick, won } from './rules.js';

export { ELDER_FOCUS, DISEASES };

// 국민연금 (만원/월, 65세부터): 일한 햇수에 비례
export function pensionOf(s) {
  const years = (s.careerMonths || 0) / 12;
  return Math.round(Math.min(230, 25 + years * 5.5));
}

// 엔딩 뒤 은퇴 생활로 넘어간다. 커리어를 정리하고 돈을 챙긴다
export function retire(s, heldStake) {
  const age = s.age;
  if (s.mode === 'employed' && s.company) {
    const years = (s.t - s.company.joinedT) / 12;
    const sev = Math.round((s.salary / 12) * years);
    if (sev > 0) { s.assets += sev; log(s, 'chore', `${s.company.name}에서 퇴직금 ${won(sev)}을 받았다`); }
    s.lastCompany = s.company.name;
  }
  if (s.mode === 'ceo' && s.startup) {
    const cash = Math.round((heldStake || 0) * 0.7);
    if (cash > 0) { s.assets += cash; log(s, 'release', `${s.startup.name} 지분을 정리했다. ${won(cash)} 입금 (경영은 전문 경영인에게)`); }
    s.lastStartup = s.startup;
    s.startup = null;
  }
  s.mode = 'retired';
  s.company = null;
  s.salary = 0;
  s.debt = s.debt || 0;
  s.burnout = 0;
  s.stats.health = Math.max(s.stats.health, 30);
  s.stats.mental = Math.max(s.stats.mental, 40);
  s.elder = { dz: [], newDz: null, since: s.t, retAge: age, pension: pensionOf(s) };
  s.focus = ['walk', s.love && (s.love.status === 'married' || s.kids.length) ? 'family' : 'hobby'];
  log(s, 'refactor', `${age}세, 인생 2막. 노트북 대신 운동화를 신었다 (65세부터 국민연금 월 ${s.elder.pension}만원)`);
}

export const elderFocusOptions = () => Object.entries(ELDER_FOCUS).map(([id, F]) => ({ id, ...F }));

// 지금 앓고 있는 병의 월 의료비
export function medCost(s) {
  return (s.elder?.dz || []).reduce((t, d) => t + (d.mode === 'manage' ? DISEASES[d.id].cost : 0), 0);
}

// 한 달 사망 확률 (60세 미만은 0)
export function deathChance(s) {
  if (s.age < 60) return 0;
  let annual = 0.004 * Math.exp(0.1 * (s.age - 60));
  let mult = 1;
  for (const d of s.elder.dz) mult += DISEASES[d.id].sev * (d.mode === 'manage' ? 0.45 : 1);
  const h = s.stats.health;
  mult *= h < 15 ? 3.5 : h < 30 ? 2 : h < 50 ? 1.2 : h >= 75 ? 0.7 : 1;
  if (s.focus.includes('walk')) mult *= 0.85;
  if (s.stats.mental < 20) mult *= 1.3;
  return Math.min(0.5, (annual * mult) / 12);
}

export function elderMonth(s, end) {
  const E = s.elder;
  // 집중
  for (const f of s.focus) {
    const F = ELDER_FOCUS[f];
    if (!F) continue;
    for (const k of ['health', 'mental', 'network', 'skill']) if (F[k]) focusGain(s, f, k, F[k] * (k === 'health' && s.age >= 80 ? 0.6 : 1));
    if (f === 'checkup') s.assets -= 10;
    if (f === 'travel') s.assets -= 80;
    if (f === 'hobby') s.commits += 20;
  }
  // 노화: 나이가 들수록 빨리 약해진다
  gain(s, 'health', -(0.12 + Math.max(0, s.age - 60) * 0.012));
  if (s.age >= 75) gain(s, 'skill', -0.1);
  // 병: 방치하면 그대로, 관리하면 절반
  for (const d of E.dz) {
    const D = DISEASES[d.id];
    const k = d.mode === 'manage' ? 0.45 : 1;
    if (D.hp) gain(s, 'health', D.hp * k);
    if (D.mp) gain(s, 'mental', D.mp * k * (d.id === 'dementia' && s.focus.includes('hobby') ? 0.5 : 1));
  }
  // 돈: 생활비, 의료비, 연금, 이자
  let out = 100 + (s.love && s.love.status === 'married' ? 60 : 0) + medCost(s);
  let inc = s.age >= 65 ? E.pension : 0;
  if (s.assets > 0) inc += Math.round(s.assets * 0.0015); // 예금·투자 수익 연 1.8%
  s.assets += inc - out;
  if (s.assets < -3000) gain(s, 'mental', -0.6);

  // 새 병
  if (!E.newDz && !s.pending) {
    const p = 0.0018 * Math.exp(0.07 * (s.age - 55)) * (s.stats.health < 40 ? 1.8 : 1) * (s.focus.includes('walk') ? 0.75 : 1);
    if (chance(p)) {
      const cand = Object.keys(DISEASES).filter((id) => DISEASES[id].minAge <= s.age && !E.dz.some((d) => d.id === id) && !(E.cured || []).includes(id));
      if (cand.length) {
        // 검진을 받으면 가벼운 병이 먼저 잡힌다 (큰 병은 덜 생긴다)
        let id = pick(cand);
        if (s.focus.includes('checkup') && ['cancer', 'heart', 'stroke'].includes(id) && chance(0.4)) id = pick(cand.filter((x) => !['cancer', 'heart', 'stroke'].includes(x))) || id;
        E.newDz = id;
        E.dz.push({ id, since: s.t, mode: 'ignore' });
        queue(s, 'el_dx');
      }
    }
  }
  // 건강 0: 60세 전에는 입원, 60세부터는 위독
  if (s.stats.health <= 0) {
    if (s.age >= 60 && chance(0.35)) return die(s, end, '긴 투병 끝에');
    s.stats.health = 12;
    s.assets -= 500;
    log(s, 'hotfix', '쓰러져 입원했다. 한 달 만에 퇴원했다', applyEffects(s, { mental: -8 }));
  }
  // 생의 마지막
  if (chance(deathChance(s))) die(s, end);
}

function die(s, end, why = '') {
  const L = s.love;
  const by = L && L.status === 'married' ? `${L.partner}의 손을 잡고` : s.kids.length ? '가족들 곁에서' : '창밖을 보며';
  s.elder.diedOf = s.elder.dz.slice().sort((a, b) => DISEASES[b.id].sev - DISEASES[a.id].sev)[0]?.id || null;
  log(s, 'release', `${why ? why + ', ' : ''}${s.age}세. ${by} 조용히 눈을 감았다`);
  end('end_death');
}

// 진단 이벤트의 선택 결과
export function treat(s, how) {
  const E = s.elder;
  const id = E.newDz;
  if (!id) return;
  const D = DISEASES[id];
  const d = E.dz.find((x) => x.id === id);
  E.newDz = null;
  if (how === 'cure') {
    s.assets -= D.cureCost;
    E.dz = E.dz.filter((x) => x.id !== id);
    (E.cured ??= []).push(id);
    log(s, 'fix', `${D.name} 치료에 성공했다 (치료비 ${won(D.cureCost)})`);
  } else if (how === 'cureFail') {
    s.assets -= D.cureCost;
    if (d) d.mode = 'manage';
    log(s, 'revert', `${D.name} 치료가 기대만큼 되지 않았다. 약으로 관리하기로 했다 (치료비 ${won(D.cureCost)})`);
  } else if (how === 'manage') {
    if (d) d.mode = 'manage';
    log(s, 'chore', `${D.name} — 약을 먹으며 관리하기로 했다 (월 ${D.cost}만)`);
  } else {
    log(s, 'hotfix', `${D.name} — 그냥 지켜보기로 했다`);
  }
}

// 상태창 항목
export function elderStatus(s) {
  if (!s.elder) return [];
  const out = s.elder.dz.map((d) => {
    const D = DISEASES[d.id];
    const k = d.mode === 'manage' ? 0.45 : 1;
    const eff = [D.hp && `건강 ${(D.hp * k).toFixed(2)}/월`, D.mp && `멘탈 ${(D.mp * k).toFixed(2)}/월`].filter(Boolean).join(', ');
    return { name: D.name, kind: 'bad', desc: `${d.mode === 'manage' ? `약으로 관리 중 (월 ${D.cost}만)` : '방치 중'} · ${eff}` };
  });
  if (s.age >= 60) out.push({ name: '노화', kind: 'neutral', desc: `건강 -${(0.12 + Math.max(0, s.age - 60) * 0.012).toFixed(2)}/월` });
  return out;
}
