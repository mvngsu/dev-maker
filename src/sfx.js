// 효과음: 파일 없이 Web Audio로 직접 합성한다.
// 브라우저 정책상 첫 클릭·키 입력 뒤에야 소리가 난다.
let ctx = null;
let master = null;
let on = true;
let vol = 0.5;

export const setSound = (v) => { on = v; };
export const soundOn = () => on;
export const setVolume = (v) => { vol = v; if (master) master.gain.value = v * 0.6; };
export const volume = () => vol;

function ac() {
  if (!on) return null;
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = vol * 0.6;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// 첫 사용자 입력에서 오디오를 깨운다
if (typeof window !== 'undefined') {
  const wake = () => { if (on) ac(); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);
}

// 음 하나: 주파수, 시작 지연, 길이, 파형, 크기, 주파수 미끄럼
function tone(f, at = 0, dur = 0.12, type = 'sine', gain = 0.3, slide = 0) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
// 잡음 (종이 넘기는 소리, 쿵 소리)
function noise(at = 0, dur = 0.2, gain = 0.2, freq = 1200, q = 0.8, type = 'bandpass') {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + at;
  const len = Math.floor(a.sampleRate * dur);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t);
}

let lastType = 0;
const SOUNDS = {
  click: () => tone(900, 0, 0.04, 'square', 0.06),
  hover: () => tone(1400, 0, 0.025, 'sine', 0.03),
  popup: () => { tone(520, 0, 0.08, 'triangle', 0.15); tone(780, 0.06, 0.12, 'triangle', 0.15); },
  good: () => { tone(660, 0, 0.1, 'triangle', 0.2); tone(990, 0.08, 0.16, 'triangle', 0.2); },
  bad: () => { tone(300, 0, 0.18, 'sawtooth', 0.12, -120); tone(200, 0.12, 0.25, 'sawtooth', 0.1, -80); },
  big_bad: () => { noise(0, 0.5, 0.5, 120, 0.7, 'lowpass'); tone(110, 0, 0.6, 'sine', 0.4, -60); tone(160, 0.05, 0.4, 'sawtooth', 0.08, -90); },
  success: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.18, 'triangle', 0.18)); },
  fail: () => { tone(392, 0, 0.16, 'square', 0.1); tone(330, 0.15, 0.16, 'square', 0.1); tone(262, 0.3, 0.35, 'square', 0.1, -60); },
  stamp: () => { noise(0, 0.12, 0.6, 300, 1, 'lowpass'); tone(90, 0, 0.15, 'sine', 0.5, -40); },
  fanfare: () => {
    const n = [[523, 0], [523, 0.12], [523, 0.24], [659, 0.36], [784, 0.6], [659, 0.78], [784, 0.9]];
    n.forEach(([f, t]) => { tone(f, t, 0.2, 'sawtooth', 0.09); tone(f / 2, t, 0.2, 'triangle', 0.12); });
    tone(1047, 1.05, 0.6, 'triangle', 0.18);
  },
  news: () => { noise(0, 0.35, 0.25, 2500, 0.6); noise(0.12, 0.25, 0.2, 3500, 0.6); tone(880, 0.35, 0.15, 'sine', 0.15); tone(1320, 0.45, 0.25, 'sine', 0.13); },
  coin: () => { tone(988, 0, 0.07, 'square', 0.08); tone(1319, 0.07, 0.22, 'square', 0.08); },
  levelup: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.06, 0.14, 'square', 0.07)); tone(1568, 0.32, 0.35, 'triangle', 0.15); },
  bday: () => { [[523, 0], [523, 0.15], [587, 0.3], [523, 0.5], [698, 0.7], [659, 0.9]].forEach(([f, t]) => tone(f, t, 0.18, 'triangle', 0.14)); },
  type: () => { const n = performance.now(); if (n - lastType < 35) return; lastType = n; noise(0, 0.03, 0.12, 2000 + Math.random() * 1500, 2); },
  whoosh: () => { noise(0, 0.5, 0.3, 800, 0.5); tone(200, 0, 0.5, 'sine', 0.12, 900); },
  hire: () => { tone(587, 0, 0.1, 'triangle', 0.16); tone(740, 0.09, 0.1, 'triangle', 0.16); tone(880, 0.18, 0.25, 'triangle', 0.18); },
  tick: () => tone(1800, 0, 0.02, 'sine', 0.025),
  heartbeat: () => { tone(60, 0, 0.12, 'sine', 0.5); tone(55, 0.18, 0.14, 'sine', 0.4); },
  achieve: () => { tone(784, 0, 0.09, 'square', 0.07); tone(1175, 0.08, 0.09, 'square', 0.07); tone(1568, 0.16, 0.3, 'triangle', 0.14); },
  achieve_big: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.07, 0.2, 'triangle', 0.13)); tone(2093, 0.4, 0.6, 'sine', 0.1); noise(0.38, 0.4, 0.08, 6000, 0.5); },
  farewell: () => { [[523, 0], [440, 0.5], [392, 1.0], [330, 1.6], [262, 2.3]].forEach(([f, t]) => { tone(f, t, 0.9, 'sine', 0.12); tone(f * 1.5, t, 0.7, 'triangle', 0.03); }); },
  wedding: () => {
    // 오르간 같은 화음 + 종소리
    [[392, 0], [523, 0.35], [523, 0.55], [523, 0.75], [392, 1.1], [587, 1.45], [494, 1.65], [523, 1.85]].forEach(([f, t]) => { tone(f, t, 0.32, 'triangle', 0.13); tone(f / 2, t, 0.32, 'sine', 0.1); });
    [0, 0.5, 1.0].forEach((t) => tone(1568, 2.2 + t * 0.4, 0.8, 'sine', 0.08));
  },
  gameover: () => { [392, 370, 349, 330].forEach((f, i) => tone(f, i * 0.35, 0.4, 'sawtooth', 0.1, -10)); tone(110, 1.4, 1.2, 'sine', 0.3, -40); },
};

export function play(name) {
  if (!on) return;
  try { SOUNDS[name] && SOUNDS[name](); } catch { /* 오디오가 없으면 조용히 넘어간다 */ }
}
