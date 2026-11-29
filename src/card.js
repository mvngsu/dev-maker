// 결과 카드: HTML, 텍스트, 이미지(canvas), 공유 링크
import { won } from './rules.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function rows(r) {
  const out = [
    ['출발', `${r.origin} · ${r.field}`],
    ['엔딩', r.endingName],
    ...(r.diedAt ? [['향년', `${r.diedAt}세`]] : []),
    ['마지막 직함', r.lastTitle || '-'],
    ['최고 연봉', r.maxSalary ? won(r.maxSalary) : '없음'],
    ['이직 · 장애 해결', `${r.jobChanges}회 · ${r.incidents}회`],
    ['커밋', `${r.commits.toLocaleString()}개`],
  ];
  if (r.startups && r.startups.length) {
    const best = r.startups.reduce((a, b) => (b.maxValuation > a.maxValuation ? b : a), r.startups[0]);
    out.push(['창업', `${r.startups.length}회 · ${best.name}`]);
    if (best.maxValuation) out.push(['최고 기업가치', won(best.maxValuation)]);
    const ex = r.startups.reduce((m, x) => Math.max(m, x.exit || 0), 0);
    if (ex) out.push(['엑싯 금액', won(ex)]);
    const kept = r.startups.find((x) => x.held);
    if (kept) {
      if (kept.endValuation && kept.endValuation !== best.maxValuation) out.push(['마지막 기업가치', won(kept.endValuation)]);
      out.push(['보유 지분 가치', won(kept.held)]);
    }
  }
  return out;
}

export function cardHTML(r) {
  const cells = (r.quarters || '').split('').map((c) => `<i class="cell ${c === '-' ? 'off' : c}"></i>`).join('');
  return `
  <div class="card" id="result-card">
    <div class="c-top"><span>~/developer-life</span><span>git log --stat</span></div>
    <div class="c-name">${esc(r.name)}<span>(${r.birthYear} ~ ${r.endYear})</span></div>
    <div class="c-end"><div class="en">${esc(r.endingName)}</div><div class="el">${esc(r.endingLog)}</div></div>
    ${rows(r).map(([k, v]) => `<div class="c-row"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('')}
    <div class="c-title"><small>칭호</small><b>${esc(r.title)}</b></div>
    <div class="map">${cells}</div>
    ${r.plain && r.ending === 'end_retire' ? '<div class="c-foot">평범한 개발자의 기록</div>' : ''}
    <div class="c-foot">개발자 키우기 · ${esc(r.talent)} · ${esc(r.personality)}</div>
  </div>`;
}

export function cardText(r) {
  const lines = [
    `${r.name} (${r.birthYear} ~ ${r.endYear})`,
    ...rows(r).map(([k, v]) => `${k}: ${v}`),
    `칭호: ${r.title}`,
    `커리어 지도: ${(r.quarters || '').replace(/A/g, '🟩').replace(/B/g, '🟢').replace(/C/g, '⬜').replace(/-/g, '·').slice(0, 240)}`,
  ];
  return `┌ 개발자 키우기 ─────────\n${lines.map((l) => `│ ${l}`).join('\n')}\n└──────────────────────`;
}

// ── 이미지 ──
export function drawCard(r) {
  const W = 900;
  const pad = 56;
  const rs = rows(r);
  const q = (r.quarters || '').split('');
  const cell = 16, gap = 5;
  const perRow = Math.floor((W - pad * 2 + gap) / (cell + gap));
  const mapRows = Math.max(1, Math.ceil(q.length / perRow));
  const H = 330 + rs.length * 46 + 120 + mapRows * (cell + gap) + 90;
  const c = document.createElement('canvas');
  const dpr = 2;
  c.width = W * dpr; c.height = H * dpr;
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  const mono = "'Nanum Gothic Coding', 'D2Coding', Consolas, 'Malgun Gothic', monospace";
  const sans = "'Noto Sans KR', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";

  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#161b22'); grad.addColorStop(1, '#0d1117');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#30363d'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);

  let y = pad;
  g.fillStyle = '#6e7681'; g.font = `20px ${mono}`;
  g.fillText('~/developer-life', pad, y); g.textAlign = 'right'; g.fillText('git log --stat', W - pad, y); g.textAlign = 'left';
  y += 60;
  g.fillStyle = '#e6edf3'; g.font = `800 44px ${sans}`; g.fillText(r.name, pad, y);
  const nw = g.measureText(r.name).width;
  g.fillStyle = '#8b949e'; g.font = `24px ${mono}`; g.fillText(`(${r.birthYear} ~ ${r.endYear})`, pad + nw + 16, y);
  y += 34;
  // 엔딩 박스
  g.fillStyle = '#d2992218'; roundRect(g, pad, y, W - pad * 2, 100, 14); g.fill();
  g.strokeStyle = '#d2992255'; g.lineWidth = 2; roundRect(g, pad, y, W - pad * 2, 100, 14); g.stroke();
  g.fillStyle = '#d29922'; g.font = `700 32px ${sans}`; g.fillText(r.endingName, pad + 22, y + 44);
  g.fillStyle = '#8b949e'; g.font = `20px ${sans}`; g.fillText(clip(g, r.endingLog, W - pad * 2 - 44), pad + 22, y + 78);
  y += 140;
  g.font = `22px ${mono}`;
  for (const [k, v] of rs) {
    g.fillStyle = '#6e7681'; g.textAlign = 'left'; g.fillText(k, pad, y);
    g.fillStyle = '#e6edf3'; g.textAlign = 'right'; g.fillText(clip(g, v, W - pad * 2 - 220), W - pad, y);
    g.strokeStyle = '#21262d'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(pad, y + 16); g.lineTo(W - pad, y + 16); g.stroke(); g.setLineDash([]);
    y += 46;
  }
  g.textAlign = 'center';
  y += 24;
  g.fillStyle = '#6e7681'; g.font = `18px ${sans}`; g.fillText('칭호', W / 2, y);
  y += 44;
  g.fillStyle = '#3fb950'; g.font = `800 38px ${sans}`; g.fillText(r.title, W / 2, y);
  y += 40;
  g.textAlign = 'left';
  const colors = { A: '#26a641', B: '#0e4429', C: '#484f58' };
  q.forEach((ch, i) => {
    const x = pad + (i % perRow) * (cell + gap);
    const yy = y + Math.floor(i / perRow) * (cell + gap);
    if (ch === '-') { g.strokeStyle = '#484f58'; g.setLineDash([3, 3]); g.strokeRect(x + 0.5, yy + 0.5, cell - 1, cell - 1); g.setLineDash([]); }
    else { g.fillStyle = colors[ch] || '#161b22'; roundRect(g, x, yy, cell, cell, 3); g.fill(); }
  });
  y += mapRows * (cell + gap) + 40;
  g.textAlign = 'center'; g.fillStyle = '#6e7681'; g.font = `18px ${sans}`;
  g.fillText(`개발자 키우기 · ${r.talent} · ${r.personality}`, W / 2, y);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function clip(g, t, max) {
  t = String(t);
  if (g.measureText(t).width <= max) return t;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

// ── 공유 링크 ──
const KEYS = ['name', 'birthYear', 'endYear', 'origin', 'field', 'talent', 'personality', 'ending', 'endingName', 'endingLog', 'lastTitle', 'maxSalary', 'jobChanges', 'incidents', 'commits', 'title', 'quarters', 'startups', 'plain'];
export function encodeResult(r) {
  const o = {};
  for (const k of KEYS) o[k] = r[k];
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeResult(str) {
  try {
    const b = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(b, (ch) => ch.charCodeAt(0));
    const o = JSON.parse(new TextDecoder().decode(bytes));
    if (!o || !o.name || !o.endingName) return null;
    return o;
  } catch {
    return null;
  }
}
