// 화면 연출: 흔들림, 섬광, 꽃가루, 떠오르는 숫자, 도장, 배너, 동전, 위험 비네트, 탄생 화면의 지구본
import { play } from './sfx.js';
let enabled = true;
const reduced = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const setFx = (on) => { enabled = on; };
export const fxOn = () => enabled && !reduced;

// ───── 흔들림 ─────
export function shake(power = 'small') {
  if (!fxOn()) return;
  const el = document.body;
  el.classList.remove('shake-small', 'shake-big');
  void el.offsetWidth; // 애니메이션 재시작
  el.classList.add(power === 'big' ? 'shake-big' : 'shake-small');
  setTimeout(() => el.classList.remove('shake-small', 'shake-big'), power === 'big' ? 650 : 400);
}

// ───── 화면 가장자리 섬광 ─────
export function flash(kind = 'bad') {
  if (!fxOn()) return;
  const d = document.createElement('div');
  d.className = `fx-flash ${kind}`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 900);
}

// ───── 꽃가루 ─────
let confettiCanvas = null;
let parts = [];
let raf = 0;
export function confetti(amount = 80, colors = ['#3fb950', '#58a6ff', '#d29922', '#bc8cff', '#f0883e', '#e6edf3']) {
  if (!fxOn()) return;
  if (!confettiCanvas) {
    confettiCanvas = document.createElement('canvas');
    confettiCanvas.className = 'fx-confetti';
    document.body.appendChild(confettiCanvas);
  }
  const c = confettiCanvas;
  c.width = innerWidth * devicePixelRatio;
  c.height = innerHeight * devicePixelRatio;
  for (let i = 0; i < amount; i++) {
    parts.push({
      x: innerWidth / 2 + (Math.random() - 0.5) * innerWidth * 0.4,
      y: innerHeight * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: -Math.random() * 12 - 4,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      w: 5 + Math.random() * 6,
      h: 3 + Math.random() * 4,
      c: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
    });
  }
  if (!raf) loop();
}
function loop() {
  const c = confettiCanvas;
  const g = c.getContext('2d');
  g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  g.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => p.life < 160 && p.y < innerHeight + 40);
  for (const p of parts) {
    p.life += 1; p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    g.save(); g.translate(p.x, p.y); g.rotate(p.r);
    g.globalAlpha = Math.max(0, 1 - p.life / 160);
    g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    g.restore();
  }
  if (parts.length) raf = requestAnimationFrame(loop);
  else { raf = 0; g.clearRect(0, 0, innerWidth, innerHeight); }
}

// ───── 스탯 옆에 떠오르는 숫자 ─────
export function floatText(target, text, kind) {
  if (!fxOn() || !target) return;
  const r = target.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = `fx-float ${kind}`;
  d.textContent = text;
  d.style.left = `${r.right - 30}px`;
  d.style.top = `${r.top - 4}px`;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1200);
}

// 새 로그 줄을 보고 어울리는 연출을 고른다
const BIG_BAD = /해고|폐업|정리해고|권고사직|탈락|이별|이혼|파산|들통|망했다|멘탈 붕괴|번아웃|응급실|체불/;
const BIG_GOOD = /승진|결혼|합격|입사|투자 유치 성공|대박|상장|매각|태어났다|프러포즈 성공|흥행|수상|우승|당선|반장이 됐다|전역/;
export function reactToLines(lines) {
  if (!lines.length) return;
  let bad = 0;
  let good = 0;
  let party = null;
  let money = 0;
  for (const l of lines) {
    const big = l.delta && /-\d{2,}/.test(l.delta);
    if (l.tag === 'release' || BIG_GOOD.test(l.msg)) { good += 2; if (BIG_GOOD.test(l.msg) && !party) party = l.msg; else if (party === null) party = ''; }
    else if (l.tag === 'feat') good += 1;
    if (BIG_BAD.test(l.msg)) bad += 3;
    else if ((l.tag === 'revert' || l.tag === 'hotfix') && big) bad += 2;
    else if (l.tag === 'revert' || l.tag === 'hotfix') bad += 1;
    const m = l.delta && l.delta.match(/자산 \+([\d,]+)만/);
    if (m) money += +m[1].replace(/,/g, '');
  }
  // 효과음 (화면 효과 설정과 따로 켜고 끈다)
  if (bad >= 3) play('big_bad');
  else if (bad >= 2) play('bad');
  else if (party !== null) play(party ? 'levelup' : 'success');
  else if (good >= 1 && bad === 0) play('good');
  if (money >= 100) setTimeout(() => play('coin'), 120);
  if (!fxOn()) return;
  if (bad >= 3) { shake('big'); flash('bad'); }
  else if (bad >= 2) { shake('small'); flash('bad'); }
  else if (bad === 1) flash('bad-soft');
  if (party !== null) { confetti(90); if (party) banner(cut(party), 'MILESTONE', 'good'); }
  else if (good >= 1 && bad === 0) flash('good');
  if (bad >= 3) { const l = lines.find((x) => BIG_BAD.test(x.msg)); if (l) banner(cut(l.msg), 'CRITICAL', 'bad'); }
  if (money >= 100) coinBurst(document.querySelector('[data-stat="assets"]') || document.querySelector('.age-badge'), Math.min(14, 4 + Math.floor(money / 300)));
}
const cut = (m) => (m.length > 34 ? m.slice(0, 33) + '…' : m);

// ───── 가운데에 찍히는 도장 (성공/실패) ─────
export function stamp(text, kind = 'good') {
  if (!fxOn()) return;
  const d = document.createElement('div');
  d.className = `fx-stamp ${kind}`;
  d.textContent = text;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1100);
}

// ───── 화면을 가로지르는 배너 (승진·결혼·해고 같은 큰 일) ─────
export function banner(title, kicker = '', kind = 'good') {
  if (!fxOn()) return;
  document.querySelectorAll('.fx-banner').forEach((x) => x.remove());
  const d = document.createElement('div');
  d.className = `fx-banner ${kind}`;
  d.innerHTML = '<small></small><b></b>';
  d.querySelector('small').textContent = kicker;
  d.querySelector('b').textContent = title;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 2300);
}

// ───── 동전이 튀어 오른다 ─────
export function coinBurst(target, n = 6) {
  if (!fxOn() || !target) return;
  const r = target.getBoundingClientRect();
  for (let i = 0; i < n; i++) {
    const c = document.createElement('div');
    c.className = 'fx-coin';
    c.textContent = '🪙';
    c.style.left = `${r.left + r.width * 0.6 + (Math.random() - 0.5) * 30}px`;
    c.style.top = `${r.top}px`;
    c.style.setProperty('--dx', `${(Math.random() - 0.5) * 120}px`);
    c.style.setProperty('--dy', `${-60 - Math.random() * 80}px`);
    c.style.animationDelay = `${i * 40}ms`;
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 1300 + i * 40);
  }
}

// ───── 멘탈·건강이 위험하면 화면 가장자리가 붉게 맥박친다 ─────
let lastBeat = 0;
export function danger(level) {
  // level: 0 없음, 1 주의, 2 위험
  document.body.classList.toggle('danger-1', fxOn() && level === 1);
  document.body.classList.toggle('danger-2', fxOn() && level === 2);
  if (level === 2 && performance.now() - lastBeat > 8000) { lastBeat = performance.now(); play('heartbeat'); }
}

// ───── 지구본 (탄생 화면 배경) ─────
// 점으로 그린 구. 대륙은 3D 값 노이즈로 만들고, 서울 근처에는 땅을 보장한다.
function hash(x, y, z) {
  let h = x * 374761393 + y * 668265263 + z * 2147483647;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const sm = (t) => t * t * (3 - 2 * t);
  const u = sm(xf), v = sm(yf), w = sm(zf);
  let out = 0;
  for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) for (let dz = 0; dz < 2; dz++) {
    const wt = (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
    out += wt * hash(xi + dx, yi + dy, zi + dz);
  }
  return out;
}
const SEOUL = { lat: (37.5 * Math.PI) / 180, lon: (127 * Math.PI) / 180 };

export function startGlobe(canvas) {
  const g = canvas.getContext('2d');
  const pts = [];
  const step = 3.2;
  for (let lat = -84; lat <= 84; lat += step) {
    const ring = Math.max(1, Math.round((360 / step) * Math.cos((lat * Math.PI) / 180)));
    for (let k = 0; k < ring; k++) {
      const lon = (k / ring) * Math.PI * 2;
      const la = (lat * Math.PI) / 180;
      const x = Math.cos(la) * Math.cos(lon), y = Math.sin(la), z = Math.cos(la) * Math.sin(lon);
      let n = noise3(x * 2.2 + 5, y * 2.2 + 5, z * 2.2 + 5) * 0.65 + noise3(x * 5 + 9, y * 5 + 9, z * 5 + 9) * 0.35;
      const dKorea = Math.acos(Math.min(1, Math.sin(la) * Math.sin(SEOUL.lat) + Math.cos(la) * Math.cos(SEOUL.lat) * Math.cos(lon - SEOUL.lon)));
      if (dKorea < 0.35) n += 0.3 * (1 - dKorea / 0.35);
      pts.push({ la, lon, land: n > 0.295 }); // 노이즈 값은 대략 0.05~0.43. 상위 25~30%를 땅으로
    }
  }
  // 기울기. 착지할 때는 서울(북위 37.5°)이 화면 가운데 조금 위로 오도록 앞으로 숙인다
  let tilt = (-23 * Math.PI) / 180;
  const LAND_TILT = (28 * Math.PI) / 180;
  let rot = 0;
  let speed = 0.003;
  let targetSpeed = 0.003;
  let pin = null; // {t0}
  let alive = true;
  let last = performance.now();
  // 지구본을 그릴 빈 영역 [왼쪽, 오른쪽] (css px). null이면 화면 가운데에 그린다
  let area = null;
  let cur = null; // 지금 그리는 중심·반지름 (부드럽게 따라간다)

  function resize() {
    canvas.width = canvas.clientWidth * devicePixelRatio;
    canvas.height = canvas.clientHeight * devicePixelRatio;
  }
  resize();
  addEventListener('resize', resize);

  function project(la, lon) {
    const L = lon + rot;
    let x = Math.cos(la) * Math.sin(L);
    let y = Math.sin(la);
    let z = Math.cos(la) * Math.cos(L);
    const y2 = y * Math.cos(tilt) - z * Math.sin(tilt);
    const z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
    return { x, y: y2, z: z2 };
  }

  function frame(now) {
    if (!alive) return;
    const dt = Math.min(50, now - last) / 16.7;
    last = now;
    speed += (targetSpeed - speed) * 0.04 * dt;
    if (pin && pin.settling) {
      // 서울이 앞으로 오도록 회전을 맞춘다
      const want = -SEOUL.lon;
      let diff = ((want - rot) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      rot += diff * 0.05 * dt;
      tilt += (LAND_TILT - tilt) * 0.05 * dt;
      if (Math.abs(diff) < 0.01 && !pin.t0) pin.t0 = now;
    } else rot += speed * dt;

    const W = canvas.width, H = canvas.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, W, H);
    let tR = Math.min(W, H) * 0.47, tx = W / 2;
    if (area) {
      const l = area[0] * devicePixelRatio, r = area[1] * devicePixelRatio;
      tx = (l + r) / 2;
      tR = Math.min((r - l) / 2 * 0.86, H * 0.42);
    }
    if (!cur) cur = { x: tx, R: tR };
    cur.x += (tx - cur.x) * 0.06 * dt;
    cur.R += (tR - cur.R) * 0.06 * dt;
    const R = cur.R;
    const cx = cur.x, cy = H / 2;
    // 대기 빛
    const glow = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.35);
    glow.addColorStop(0, 'rgba(63,185,80,0.10)');
    glow.addColorStop(1, 'rgba(63,185,80,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.35, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(63,185,80,0.18)'; g.lineWidth = 1 * devicePixelRatio;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    // 궤도 링
    g.save(); g.translate(cx, cy); g.rotate(-0.35);
    g.strokeStyle = 'rgba(88,166,255,0.12)'; g.beginPath(); g.ellipse(0, 0, R * 1.25, R * 0.28, 0, 0, Math.PI * 2); g.stroke();
    const sat = now / 1400;
    g.fillStyle = 'rgba(88,166,255,0.7)'; g.beginPath(); g.arc(Math.cos(sat) * R * 1.25, Math.sin(sat) * R * 0.28, 2.2 * devicePixelRatio, 0, Math.PI * 2); g.fill();
    g.restore();
    // 점
    for (const p of pts) {
      const q = project(p.la, p.lon);
      if (q.z <= 0) continue;
      const sx = cx + q.x * R, sy = cy - q.y * R;
      const a = 0.15 + q.z * 0.85;
      if (p.land) { g.fillStyle = `rgba(86,211,100,${Math.min(1, a * 1.2)})`; g.fillRect(sx - 1.7 * devicePixelRatio, sy - 1.7 * devicePixelRatio, 3.4 * devicePixelRatio, 3.4 * devicePixelRatio); }
      else { g.fillStyle = `rgba(88,166,255,${a * 0.45})`; g.fillRect(sx - 0.6 * devicePixelRatio, sy - 0.6 * devicePixelRatio, 1.2 * devicePixelRatio, 1.2 * devicePixelRatio); }
    }
    // 서울 핀
    if (pin && pin.t0) {
      const q = project(SEOUL.lat, SEOUL.lon);
      if (q.z > 0) {
        const sx = cx + q.x * R, sy = cy - q.y * R;
        const t = Math.min(1, (now - pin.t0) / 500);
        const drop = (1 - t) * 60 * devicePixelRatio;
        const pulse = ((now - pin.t0) % 1400) / 1400;
        g.strokeStyle = `rgba(210,153,34,${1 - pulse})`; g.lineWidth = 2 * devicePixelRatio;
        g.beginPath(); g.arc(sx, sy, (4 + pulse * 22) * devicePixelRatio, 0, Math.PI * 2); g.stroke();
        g.fillStyle = '#d29922'; g.beginPath(); g.arc(sx, sy - drop - 10 * devicePixelRatio, 6 * devicePixelRatio, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#d29922'; g.beginPath(); g.moveTo(sx, sy - drop - 4 * devicePixelRatio); g.lineTo(sx, sy - drop); g.stroke();
        if (t >= 1) {
          g.font = `${13 * devicePixelRatio}px 'Noto Sans KR', 'Malgun Gothic', sans-serif`;
          g.fillStyle = 'rgba(230,237,243,0.9)';
          g.fillText(pin.label, sx + 12 * devicePixelRatio, sy - 14 * devicePixelRatio);
        }
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    spin: (v = 0.09) => { targetSpeed = v; speed = Math.max(speed, v * 0.5); pin = null; tilt = (-23 * Math.PI) / 180; },
    slow: () => { targetSpeed = 0.003; },
    land: (label) => { pin = { settling: true, label }; },
    side: (a) => { area = a || null; },
    stop: () => { alive = false; removeEventListener('resize', resize); },
  };
}
