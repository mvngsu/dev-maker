// 인생의 큰 순간을 신문 1면처럼 크게 보여 준다: 입학허가서, 사원증, 웨딩홀, 출생 기념.
// 그림은 모두 인라인 SVG로 그린다 (이미지 파일 없음).
import { uniName, majorName, weddingOf } from './data/ceremony.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const CEREMONY_STYLES = ['admit', 'hired', 'wedding', 'birth'];
const KICKER = { admit: '축 입학', hired: '첫 출근', wedding: '축 결혼', birth: '축 탄생' };

// 숫자 고정 난수 (같은 사람은 같은 사번·학번)
const seeded = (str) => { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return Math.abs(h); };

export function ceremonyHTML(S, ev, p, y, mo) {
  const paper = typeof ev.paper === 'function' ? ev.paper(S) : ev.paper || '신문';
  const art = ev.style === 'admit' ? admitArt(S, y, mo) : ev.style === 'hired' ? hiredArt(S, y, mo) : ev.style === 'wedding' ? weddingArt(S) : birthArt(S, y, mo);
  return `<div class="mb"><div class="cer cer-${ev.style}">
    <div class="cer-mast"><b>${esc(paper)}</b><span>${y}년 ${mo}월 · 특별판</span></div>
    <div class="cer-kick">${KICKER[ev.style]}</div>
    <h2 class="cer-head">${esc(p.headline)}</h2>
    <div class="cer-art">${art}</div>
    <p class="cer-text">${esc(p.text)}</p>
  </div></div>`;
}

// ───── 대학 입학: 캠퍼스 그림 + 입학허가서 ─────
function admitArt(S, y, mo) {
  const no = `${y}${String(seeded(S.name + 'u') % 100000).padStart(5, '0')}`;
  const petals = Array.from({ length: 14 }, (_, i) => `<ellipse class="petal" cx="${(i * 37) % 480}" cy="-10" rx="4" ry="2.6" fill="#ffc4d6" style="animation-delay:${(i * 0.35).toFixed(2)}s;--dx:${(i % 2 ? 1 : -1) * (20 + (i * 7) % 30)}px"/>`).join('');
  return `<svg class="cer-svg" viewBox="0 0 480 190" aria-hidden="true">
    <defs><linearGradient id="sky-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd3ff"/><stop offset="1" stop-color="#e6f6ff"/></linearGradient></defs>
    <rect width="480" height="190" fill="url(#sky-a)"/>
    <circle cx="410" cy="40" r="22" fill="#fff3b0"/>
    <rect x="0" y="150" width="480" height="40" fill="#8fd18a"/>
    <path d="M200 150 L280 150 L330 190 L150 190 Z" fill="#d9c7a6"/>
    <!-- 본관 -->
    <rect x="150" y="70" width="180" height="80" fill="#c96f4a"/>
    <rect x="218" y="30" width="44" height="120" fill="#b85c3a"/>
    <polygon points="212,32 240,6 268,32" fill="#7a3522"/>
    <circle cx="240" cy="52" r="11" fill="#fff" stroke="#7a3522" stroke-width="2"/>
    <line x1="240" y1="52" x2="240" y2="45" stroke="#333" stroke-width="2"/><line x1="240" y1="52" x2="245" y2="54" stroke="#333" stroke-width="2"/>
    ${[165, 190, 275, 300].map((x) => `<rect x="${x}" y="85" width="14" height="20" fill="#fde8b0"/><rect x="${x}" y="115" width="14" height="20" fill="#fde8b0"/>`).join('')}
    <rect x="228" y="118" width="24" height="32" fill="#5b2a1a"/>
    <!-- 벚꽃나무 -->
    ${[[70, 120], [410, 125]].map(([x, yy]) => `<rect x="${x - 4}" y="${yy}" width="8" height="32" fill="#7a4a2a"/><circle cx="${x}" cy="${yy - 8}" r="26" fill="#ffb7cf"/><circle cx="${x - 18}" cy="${yy}" r="16" fill="#ffc9da"/><circle cx="${x + 18}" cy="${yy}" r="16" fill="#ffc9da"/>`).join('')}
    <rect x="160" y="62" width="160" height="14" rx="3" fill="#1f3c88"/><text x="240" y="73" text-anchor="middle" font-size="10" fill="#fff" font-weight="700">${esc(uniName(S))}</text>
    ${petals}
  </svg>
  <div class="cert">
    <div class="cert-crest"><svg viewBox="0 0 40 46" width="40" height="46"><path d="M20 2 L38 8 V22 C38 34 30 41 20 44 C10 41 2 34 2 22 V8 Z" fill="#1f3c88"/><path d="M10 18 Q20 14 20 18 Q20 14 30 18 V30 Q20 26 20 30 Q20 26 10 30 Z" fill="#fff"/><circle cx="20" cy="11" r="2.5" fill="#ffd33d"/></svg></div>
    <div class="cert-title">입 학 허 가 서</div>
    <div class="cert-row"><span>학번</span><b>${no}</b></div>
    <div class="cert-row"><span>성명</span><b>${esc(S.name)}</b></div>
    <div class="cert-row"><span>학과</span><b>${esc(majorName(S))}</b></div>
    <p class="cert-body">위 사람은 본교 ${esc(majorName(S))} 신입생으로 입학을 허가합니다.</p>
    <div class="cert-foot">${y}년 ${mo}월 · ${esc(uniName(S))} 총장 <span class="cert-seal">총장<br>之印</span></div>
  </div>`;
}

// ───── 첫 입사: 오피스 빌딩 + 사원증 ─────
const CO_COLORS = { big: '#1f6feb', unicorn: '#8957e5', foreign: '#0e8a6b', gameco: '#d1242f', finance: '#0b3d91', si: '#57606a', early: '#bf8700' };
function hiredArt(S, y) {
  const C = S.company || { name: '회사', type: 'big' };
  const col = CO_COLORS[C.type] || '#1f6feb';
  const id = `${y}-${String(seeded(S.name + C.name) % 10000).padStart(4, '0')}`;
  const bars = Array.from({ length: 34 }, (_, i) => `<rect x="${i * 4}" y="0" width="${(seeded(id + i) % 3) + 1}" height="18" fill="#222"/>`).join('');
  const wins = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 4; c++) wins.push(`<rect x="${312 + c * 22}" y="${30 + r * 19}" width="14" height="11" fill="${(r + c) % 3 ? '#ffe9a8' : '#9fb3c8'}"/>`);
  return `<div class="badge-scene">
    <svg class="cer-svg" viewBox="0 0 480 190" aria-hidden="true">
      <defs><linearGradient id="sky-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb37a"/><stop offset="1" stop-color="#ffe4c4"/></linearGradient></defs>
      <rect width="480" height="190" fill="url(#sky-h)"/>
      <rect x="20" y="80" width="60" height="110" fill="#6b7b8c"/><rect x="90" y="50" width="50" height="140" fill="#556677"/><rect x="150" y="95" width="45" height="95" fill="#7d8c9b"/>
      <rect x="300" y="20" width="110" height="170" fill="#3d5068"/>${wins.join('')}
      <rect x="300" y="8" width="110" height="14" fill="${col}"/><text x="355" y="19" text-anchor="middle" font-size="10" fill="#fff" font-weight="800">${esc(C.name)}</text>
      <rect x="420" y="100" width="50" height="90" fill="#6b7b8c"/>
      <rect x="0" y="182" width="480" height="8" fill="#444"/>
    </svg>
    <div class="idcard" style="--co:${col}">
      <div class="id-strap"></div><div class="id-clip"></div>
      <div class="id-head">${esc(C.name)}</div>
      <div class="id-photo"><svg viewBox="0 0 60 70" width="60" height="70"><rect width="60" height="70" fill="#dfe7ef"/><circle cx="30" cy="27" r="13" fill="#f2c9a0"/><path d="M17 24 Q18 10 30 11 Q43 10 43 24 Q38 17 30 17 Q22 17 17 24Z" fill="#2b2b2b"/><circle cx="25" cy="27" r="1.6" fill="#222"/><circle cx="35" cy="27" r="1.6" fill="#222"/><path d="M25 33 Q30 37 35 33" stroke="#a0522d" stroke-width="1.6" fill="none"/><path d="M8 70 Q10 46 30 46 Q50 46 52 70Z" fill="${col}"/><path d="M26 46 L30 56 L34 46Z" fill="#fff"/></svg></div>
      <div class="id-name">${esc(S.name)}</div>
      <div class="id-role">개발자 · 신입</div>
      <div class="id-no">사번 ${id}</div>
      <svg class="id-bar" viewBox="0 0 136 18" width="136" height="18">${bars}</svg>
    </div>
  </div>`;
}

// ───── 결혼: 웨딩홀 ─────
function weddingArt(S) {
  const kind = S.love?.weddingKind || 'normal';
  const bg = kind === 'hotel' ? ['#1b1f3a', '#3b3363'] : kind === 'small' ? ['#a8e6ff', '#e9fbe8'] : ['#ffd6e0', '#fff1f4'];
  const floor = kind === 'small' ? '#7ccf72' : kind === 'hotel' ? '#2a2545' : '#f3dfe4';
  const chairs = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
    const yy = 168 + r * 9; const w = 18 + r * 2;
    chairs.push(`<rect x="${150 - (c + 1) * (w + 4) - r * 10}" y="${yy}" width="${w}" height="6" rx="2" fill="${kind === 'hotel' ? '#d4af37' : '#ffffff'}" opacity=".9"/>`);
    chairs.push(`<rect x="${330 + c * (w + 4) + r * 10}" y="${yy}" width="${w}" height="6" rx="2" fill="${kind === 'hotel' ? '#d4af37' : '#ffffff'}" opacity=".9"/>`);
  }
  const flowers = Array.from({ length: 15 }, (_, i) => {
    const a = Math.PI - (i / 14) * Math.PI; const x = 240 + Math.cos(a) * 78; const yy = 130 - Math.sin(a) * 92;
    return `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="${i % 2 ? 7 : 9}" fill="${['#ff8fab', '#fff', '#ffc2d1', '#ffb703'][i % 4]}"/>`;
  }).join('');
  const chand = kind === 'hotel' ? [120, 360].map((x) => `<line x1="${x}" y1="0" x2="${x}" y2="22" stroke="#d4af37"/><path d="M${x - 22} 22 Q${x} 44 ${x + 22} 22Z" fill="#ffe9a8" opacity=".9"/>${[-16, -6, 6, 16].map((d) => `<circle class="spark" cx="${x + d}" cy="${30 + Math.abs(d) / 3}" r="2.2" fill="#fff"/>`).join('')}<circle cx="${x}" cy="30" r="30" fill="#ffe9a8" opacity=".12"/>`).join('') : '';
  const sun = kind === 'small' ? '<circle cx="420" cy="36" r="20" fill="#fff3b0"/><path d="M0 120 Q80 95 160 120 T320 120 T480 115 V190 H0Z" fill="#a6dca0"/>' : '';
  const petals = Array.from({ length: 16 }, (_, i) => `<ellipse class="petal" cx="${(i * 31 + 20) % 480}" cy="-10" rx="4" ry="2.5" fill="${i % 3 ? '#ff9fb8' : '#fff'}" style="animation-delay:${(i * 0.3).toFixed(2)}s;--dx:${(i % 2 ? 1 : -1) * (15 + (i * 5) % 30)}px"/>`).join('');
  return `<svg class="cer-svg tall" viewBox="0 0 480 200" aria-hidden="true">
    <defs><linearGradient id="sky-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient></defs>
    <rect width="480" height="200" fill="url(#sky-w)"/>${sun}${chand}
    <rect x="0" y="150" width="480" height="50" fill="${floor}"/>
    <path d="M222 150 L258 150 L300 200 L180 200 Z" fill="${kind === 'hotel' ? '#8b1e3f' : '#ffffff'}" opacity=".95"/>
    <!-- 아치 -->
    <path d="M162 150 V130 A78 92 0 0 1 318 130 V150" fill="none" stroke="${kind === 'hotel' ? '#d4af37' : '#ffffff'}" stroke-width="6"/>
    ${flowers}
    ${chairs.join('')}
    <!-- 신랑 -->
    <g transform="translate(212 78)">
      <circle cx="0" cy="12" r="10" fill="#f2c9a0"/><path d="M-10 10 Q-9 0 0 0 Q10 0 10 10 Q6 5 0 5 Q-6 5 -10 10Z" fill="#222"/>
      <path d="M-14 72 L-12 26 Q0 20 12 26 L14 72Z" fill="#1d1d2b"/><path d="M-4 24 L0 36 L4 24Z" fill="#fff"/><path d="M-4 26 L0 29 L4 26 L4 30 L0 28 L-4 30Z" fill="#111"/>
    </g>
    <!-- 신부 -->
    <g transform="translate(266 78)">
      <path d="M-14 4 Q0 -6 14 4 L24 70 L-24 70 Z" fill="#ffffff" opacity=".55"/>
      <circle cx="0" cy="12" r="10" fill="#f6d3b5"/><path d="M-10 12 Q-10 0 0 0 Q10 0 10 12 Q8 4 0 5 Q-8 4 -10 12Z" fill="#5a3825"/>
      <circle cx="0" cy="1" r="3" fill="#fff"/>
      <path d="M-8 24 Q0 20 8 24 L22 72 L-22 72 Z" fill="#ffffff" stroke="#f0d5dc"/>
      <g transform="translate(-6 40)"><circle r="4" fill="#ff8fab"/><circle cx="6" cy="1" r="4" fill="#ffc2d1"/><circle cx="3" cy="-4" r="4" fill="#fff"/><path d="M2 3 L3 12" stroke="#4a7c3f" stroke-width="2"/></g>
    </g>
    <path class="heart" d="M240 62 C236 56 228 58 228 64 C228 70 240 76 240 76 C240 76 252 70 252 64 C252 58 244 56 240 62Z" fill="#ff4d6d"/>
    ${petals}
  </svg>
  <div class="cer-names"><b>${esc(S.name)}</b><span>♥</span><b>${esc(S.love?.partner || '')}</b></div>
  <div class="cer-place">${esc(weddingOf(S).place)}</div>`;
}

// ───── 아이 탄생: 요람 + 출생 기념 카드 ─────
function birthArt(S, y, mo) {
  const name = S.tmp?.kidName || '아기';
  const stars = Array.from({ length: 12 }, (_, i) => `<circle class="twinkle" cx="${(i * 41 + 15) % 480}" cy="${12 + (i * 23) % 60}" r="${i % 3 ? 1.6 : 2.4}" fill="#fff" style="animation-delay:${(i * 0.25).toFixed(2)}s"/>`).join('');
  return `<svg class="cer-svg" viewBox="0 0 480 190" aria-hidden="true">
    <defs><linearGradient id="sky-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b3a67"/><stop offset="1" stop-color="#7c8bd1"/></linearGradient></defs>
    <rect width="480" height="190" fill="url(#sky-b)"/>${stars}
    <path d="M400 30 A22 22 0 1 0 420 62 A17 17 0 1 1 400 30Z" fill="#fff3b0"/>
    <rect x="0" y="160" width="480" height="30" fill="#e9d8c4"/>
    <!-- 요람 -->
    <path d="M170 120 Q240 175 310 120 Z" fill="#f7c6d0"/><path d="M170 120 H310" stroke="#d99aa8" stroke-width="4"/>
    <path d="M180 150 L170 168 M300 150 L310 168" stroke="#b07a52" stroke-width="5" stroke-linecap="round"/>
    <path d="M160 170 Q240 180 320 170" stroke="#b07a52" stroke-width="5" fill="none"/>
    <!-- 아기 -->
    <ellipse cx="240" cy="116" rx="40" ry="17" fill="#fffdf6"/>
    <circle cx="208" cy="108" r="15" fill="#f8dcc4"/><path d="M196 102 Q208 90 220 102" fill="#fff" stroke="#f0c0cc"/>
    <path d="M202 109 Q204 111 206 109 M210 109 Q212 111 214 109" stroke="#6b4a3a" stroke-width="1.4" fill="none"/>
    <circle cx="203" cy="114" r="2.4" fill="#ffb3c1" opacity=".7"/><circle cx="214" cy="114" r="2.4" fill="#ffb3c1" opacity=".7"/>
    <text x="250" y="70" font-size="18" fill="#fff" class="zz">z</text><text x="262" y="56" font-size="13" fill="#fff" class="zz" style="animation-delay:.6s">z</text>
  </svg>
  <div class="cert birth">
    <div class="cert-title">출 생 기 념</div>
    <div class="cert-row"><span>이름</span><b>${esc(name)}</b></div>
    <div class="cert-row"><span>태어난 날</span><b>${y}년 ${mo}월</b></div>
    <div class="cert-row"><span>몸무게</span><b>3.2kg</b></div>
    <div class="feet">👣</div>
  </div>`;
}
