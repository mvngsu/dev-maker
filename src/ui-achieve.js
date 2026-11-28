// 업적: 달성 확인, 저장(이 브라우저), 달성 알림, 업적 목록 창
import { ACHIEVEMENTS, ACH_CATS, TIER_NAME, checkAchievements } from './data/achievements.js';
import { play } from './sfx.js';

const KEY = 'devlife.ach.v1';
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function loadAch() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; }
}
function saveAch(v) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* 저장 공간 부족 */ }
}

// 매 화면 갱신마다 부른다. 새로 딴 업적이 있으면 저장하고 알림을 띄운다.
export function achCheck(S) {
  if (!S) return [];
  const have = loadAch();
  const got = checkAchievements(S, have);
  if (!got.length) return [];
  const now = new Date().toISOString().slice(0, 10);
  for (const a of got) have[a.id] = { at: now, name: S.name, age: S.age };
  saveAch(have);
  S.achGot = [...new Set([...(S.achGot || []), ...got.map((a) => a.id)])];
  // 한꺼번에 많이 따면 (처음 업적 기능을 켰을 때 등) 앞의 2개만 보여 주고 나머지는 묶는다
  const show = got.length > 3 ? got.slice(0, 2) : got;
  show.forEach((a, i) => setTimeout(() => popup(a), i * 900));
  if (got.length > 3) setTimeout(() => popup({ tier: 3, icon: '🏅', name: `외 ${got.length - 2}개 업적 달성`, desc: '위쪽 🏅 버튼에서 확인' }), 1800);
  return got;
}

function popup(a) {
  let box = document.getElementById('ach-pop');
  if (!box) { box = document.createElement('div'); box.id = 'ach-pop'; document.body.appendChild(box); }
  const d = document.createElement('div');
  d.className = `ach-toast t${a.tier}`;
  d.innerHTML = `<div class="ach-ic">${a.icon}</div><div><small>업적 달성 · ${TIER_NAME[a.tier]}</small><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div>`;
  box.appendChild(d);
  play(a.tier >= 3 ? 'achieve_big' : 'achieve');
  setTimeout(() => d.classList.add('out'), 3800);
  setTimeout(() => d.remove(), 4400);
}

export function achSummary() {
  const have = loadAch();
  const n = ACHIEVEMENTS.filter((a) => have[a.id]).length;
  return { n, total: ACHIEVEMENTS.length, pct: Math.round((n / ACHIEVEMENTS.length) * 100) };
}

// 업적 목록 HTML (모달 본문)
export function achListHTML(filter = 'all', current = []) {
  const have = loadAch();
  const { n, total, pct } = achSummary();
  const tiers = [1, 2, 3, 4].map((t) => {
    const all = ACHIEVEMENTS.filter((a) => a.tier === t);
    return `<span class="ach-tc t${t}">${TIER_NAME[t]} ${all.filter((a) => have[a.id]).length}/${all.length}</span>`;
  }).join('');
  const cats = ACH_CATS.filter(([id]) => filter === 'all' || filter === id);
  const tabs = [['all', '전체'], ...ACH_CATS].map(([id, nm]) => `<button data-acat="${id}" class="${filter === id ? 'on' : ''}">${nm}</button>`).join('');
  const body = cats.map(([cid, cname]) => {
    const list = ACHIEVEMENTS.filter((a) => a.cat === cid);
    const got = list.filter((a) => have[a.id]).length;
    return `<h4 class="ach-cat">${cname} <small>${got}/${list.length}</small></h4><div class="ach-grid">${list.map((a) => {
      const h = have[a.id];
      const secret = a.hidden && !h;
      const isNew = current.includes(a.id);
      return `<div class="ach-card t${a.tier} ${h ? 'got' : 'lock'} ${isNew ? 'new' : ''}">
        <div class="ach-ic">${secret ? '❔' : h ? a.icon : `<span class="ach-dim">${a.icon}</span>`}</div>
        <div class="ach-tx"><b>${secret ? '???' : esc(a.name)}</b><span>${secret ? '숨겨진 업적' : esc(a.desc)}</span>
        <small>${h ? `✔ ${esc(h.at)} · ${esc(h.name)} ${h.age}세` : `🔒 ${TIER_NAME[a.tier]}`}${isNew ? ' · <em>NEW</em>' : ''}</small></div></div>`;
    }).join('')}</div>`;
  }).join('');
  return `<div class="ach-head">
      <div class="ach-prog"><div class="ach-big">${n}<small> / ${total}</small></div><div class="ach-bar"><i style="width:${pct}%"></i></div><div class="faint">${pct}% 달성 · 모든 판 공통 (이 브라우저에 저장)</div></div>
      <div class="ach-tiers">${tiers}</div>
    </div>
    <div class="seg ach-tabs">${tabs}</div>
    <div class="ach-body">${body}</div>`;
}
