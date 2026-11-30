// 질병: 38세부터 나이가 들수록 병이 생긴다. 진단을 받으면 치료·관리·방치 중에 고른다.
import { DISEASES } from './data/health.js';
import { gain, log, queue } from './core.js';
import { chance, pick, won } from './rules.js';

export { DISEASES };

// 예전 저장(은퇴 생활 시절의 s.elder)도 이어받는다
export function ensureMed(s) {
  if (!s.med) s.med = { dz: (s.elder && s.elder.dz) || [], newDz: null, cured: (s.elder && s.elder.cured) || [] };
  // 없어진 병(예전 저장의 노년 질병)은 걸러 낸다
  if (s.med.dz.some((d) => !DISEASES[d.id])) s.med.dz = s.med.dz.filter((d) => DISEASES[d.id]);
  if (s.med.newDz && !DISEASES[s.med.newDz]) s.med.newDz = null;
  return s.med;
}

// 지금 앓고 있는 병의 월 의료비
export function medCost(s) {
  return ensureMed(s).dz.reduce((t, d) => t + (d.mode === 'manage' ? DISEASES[d.id].cost : 0), 0);
}

// 매달: 병의 영향, 의료비, 새 병
export function healthMonth(s) {
  const M = ensureMed(s);
  for (const d of M.dz) {
    const D = DISEASES[d.id];
    const k = d.mode === 'manage' ? 0.45 : 1;
    if (D.hp) gain(s, 'health', D.hp * k);
    if (D.mp) gain(s, 'mental', D.mp * k);
  }
  s.assets -= medCost(s);
  if (s.age < 38 || M.newDz || s.pending) return;
  const p = 0.0018 * Math.exp(0.07 * (s.age - 55)) * (s.stats.health < 40 ? 1.8 : 1) * (s.focus.includes('exercise') ? 0.75 : 1);
  if (!chance(p)) return;
  const cand = Object.keys(DISEASES).filter((id) => DISEASES[id].minAge <= s.age && !M.dz.some((d) => d.id === id) && !M.cured.includes(id));
  if (!cand.length) return;
  const id = pick(cand);
  M.newDz = id;
  M.dz.push({ id, since: s.t, mode: 'ignore' });
  queue(s, 'el_dx');
}

// 진단 이벤트의 선택 결과
export function treat(s, how) {
  const M = ensureMed(s);
  const id = M.newDz;
  if (!id) return;
  const D = DISEASES[id];
  const d = M.dz.find((x) => x.id === id);
  M.newDz = null;
  if (how === 'cure') {
    s.assets -= D.cureCost;
    M.dz = M.dz.filter((x) => x.id !== id);
    M.cured.push(id);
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
export function healthStatus(s) {
  return ensureMed(s).dz.map((d) => {
    const D = DISEASES[d.id];
    const k = d.mode === 'manage' ? 0.45 : 1;
    const eff = [D.hp && `건강 ${(D.hp * k).toFixed(2)}/월`, D.mp && `멘탈 ${(D.mp * k).toFixed(2)}/월`].filter(Boolean).join(', ');
    return { name: D.name, kind: 'bad', desc: `${d.mode === 'manage' ? `약으로 관리 중 (월 ${D.cost}만)` : '방치 중'} · ${eff}` };
  });
}
