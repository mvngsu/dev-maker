// 화면. 엔진(engine.js)을 호출하고 결과를 그린다.
import * as E from './engine.js';
import { ORIGINS, FAMILIES, TALENTS, PERSONALITIES, FIELDS, MARKETS, SECTORS, RANKS, CULTURES, OVERTIMES, TICK_MS, FOCUS_MAX, CEO_FOCUS_MAX, START_YEAR } from './data/config.js';
import { ENDINGS } from './data/endings.js';
import { cofounderOptions, stageName, runway, burnOf, revenueOf, sectorOf } from './startup.js';
import { STAGE_NAMES } from './data/school.js';
import { won, pick, randInt } from './rules.js';
import { cardHTML, cardText, drawCard, encodeResult, decodeResult } from './card.js';
import { hqHTML, bindHQ, LOGOS } from './ui-company.js';
import { homeOf } from './data/life.js';
import * as FX from './fx.js';
import * as SFX from './sfx.js';
import { ceremonyHTML, CEREMONY_STYLES } from './ui-ceremony.js';
import { achCheck, achListHTML, achSummary } from './ui-achieve.js';
import { ACH_BY_ID } from './data/achievements.js';
import * as CLOUD from './cloud.js';
const LIFE = E.LIFE;

const SAVE = 'devlife.save.v1';
const HIST = 'devlife.history.v1';
const PREF = 'devlife.pref.v1';

const $app = document.getElementById('app');
const $modal = document.getElementById('modal-root');
// 대나무숲·설정·집처럼 선택지 위에 잠깐 띄우는 창. 아래의 선택지 창을 건드리지 않는다.
const $top = document.getElementById('modal-top');
let topOpen = false;
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let S = null;
let speed = 0.5;
let timer = null;
let modalOpen = false;
let lastLogLen = 0;
let tab = 'log';

const pref = loadJSON(PREF, { speed: 0.5 });
if (!pref.v2) { pref.speed = 0.5; pref.v2 = 1; }
speed = pref.speed || 0.5;
FX.setFx(pref.fx !== false);
SFX.setSound(pref.sound !== false);
SFX.setVolume(pref.vol ?? 0.5);
// 버튼을 누를 때 짧은 딸깍 소리
document.addEventListener('pointerdown', (e) => {
  if (e.target.closest && e.target.closest('.btn, .chip, .choice, .opt, .mini, .seg button, .speed button, .tbtn, [data-hqt], [data-logo], [data-lg]')) SFX.play('click');
});
// 글자 크기: 기본은 '크게'
function applyFont() { document.documentElement.dataset.font = pref.font || 'l'; }
applyFont();
let globe = null;
let prevStats = null;

function loadJSON(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }
function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 공간 부족 등 */ } }
function save() {
  if (!S || S.ending) return;
  const json = E.serialize(S);
  try { localStorage.setItem(SAVE, json); } catch { /* 저장 공간 부족 등 */ }
  CLOUD.queueSave(json, { name: S.name, age: S.age, date: E.dateStr(S) });
}
function loadSave() { try { const v = localStorage.getItem(SAVE); return v ? E.deserialize(v) : null; } catch { return null; } }

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove('show'), 2600);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* 무시 */ }
    ta.remove(); return ok;
  }
}

// 확률은 숫자 대신 등급으로 보여준다
function likely(p) {
  if (p >= 0.85) return { t: '매우 높음', c: 'lk5' };
  if (p >= 0.65) return { t: '높음', c: 'lk4' };
  if (p >= 0.45) return { t: '보통', c: 'lk3' };
  if (p >= 0.25) return { t: '낮음', c: 'lk2' };
  return { t: '매우 낮음', c: 'lk1' };
}
const likelyTag = (p, prefix = '가능성') => { const l = likely(p); return `<span class="lk ${l.c}">${prefix} ${l.t}</span>`; };
const hintTag = (h) => (h ? `<span class="hint">${esc(h)}</span>` : '');

const NUM = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
const nameOf = (list, id) => (list.find((x) => x.id === id) || {}).name || '';

// ───────────────────── 시작 화면 ─────────────────────
function showStart() {
  stopLoop();
  S = null;
  prevStats = null;
  if (globe) globe.stop();
  const saved = loadSave();
  const hist = loadJSON(HIST, []);
  $app.innerHTML = `
  <canvas class="globe" id="globe"></canvas>
  <div class="start"><div class="start-box">
    <div class="term">
      <div class="term-bar"><i></i><i></i><i></i><span>~/developer-life — zsh</span><div class="term-acct" id="acct"></div></div>
      <div class="term-body">
        <h1 class="logo">개발자 키우기<span class="cursor"></span></h1>
        <div class="mono faint">$ ./live --from=birth --to=last-commute</div>
        <p class="intro">오늘도 누군가는 Hello World를 출력합니다. 그중 한 명이 되어 개발자의 삶을 끝까지 살아봅니다.<br/>어떤 집에서, 어떤 성격으로 태어날지는 고를 수 없습니다. 그다음부터는 당신의 선택입니다.</p>
        <div class="name-row">
          <input class="text-input" id="nm" maxlength="10" placeholder="이름 (비우면 랜덤)" />
          <select class="text-input" id="gd" style="flex:0 0 120px" title="성별 (남성은 병역이 있다)"><option value="random">성별 랜덤</option><option value="M">남성</option><option value="F">여성</option></select>
          <button class="tbtn" id="dice" title="랜덤 이름">🎲</button>
        </div>
        <div id="rollbox"></div>
        <div class="start-actions" id="sa">
          <button class="btn primary" id="go">시작하기</button>
          ${saved && !saved.ending ? `<button class="btn" id="cont">이어하기 <small>${esc(saved.name)} · ${E.dateStr(saved)} · ${saved.age}세</small></button>` : ''}
          ${E.canContinue(saved) ? `<button class="btn" id="cont2">🌅 계속 살아가기 <small>${esc(saved.name)} · ${esc(ENDINGS[saved.ending].name)} 엔딩 뒤 · ${saved.age}세</small></button>` : ''}
        </div>
        <div class="start-ach"><button class="btn" id="achstart">🏅 업적 <small>${achSummary().n} / ${achSummary().total}</small></button></div>
        <div class="cloud-row" id="cloudrow"></div>
        <div class="faint" style="font-size:12px;margin-top:8px"><a href="/privacy.html" target="_blank" rel="noopener" style="color:inherit">개인정보처리방침</a></div>
        ${hist.length ? `<div class="history"><h4>// 지난 기록</h4>${hist.slice(0, 8).map((h, i) => `<div data-h="${i}"><b>${esc(h.name)}</b> ${esc(h.origin)} → ${esc(h.endingName)} <span class="faint">· ${esc(h.title)}</span></div>`).join('')}</div>` : ''}
      </div>
    </div>
  </div></div>`;
  globe = FX.fxOn() ? FX.startGlobe(document.getElementById('globe')) : null;
  const nm = document.getElementById('nm');
  document.getElementById('dice').onclick = () => { nm.value = E.randomName(); };
  document.getElementById('go').onclick = () => rollAndStart(nm.value.trim());
  nm.onkeydown = (e) => { if (e.key === 'Enter') rollAndStart(nm.value.trim()); };
  const c = document.getElementById('cont');
  if (c) c.onclick = () => { S = saved; showGame(); };
  const c2 = document.getElementById('cont2');
  if (c2) c2.onclick = () => { S = saved; if (!E.continueLife(S)) return; save(); showGame(); SFX.play('levelup'); FX.banner(S.mode === 'ceo' ? '계속 경영' : '다시 시작', 'TO BE CONTINUED', 'good'); };
  renderCloudRow();
  document.getElementById('achstart').onclick = () => openAchievements();
  document.querySelectorAll('[data-h]').forEach((el) => { el.onclick = () => showResult(hist[+el.dataset.h], { fromHistory: true }); });
}

async function rollAndStart(name) {
  const go = document.getElementById('go');
  go.disabled = true;
  document.getElementById('dice').disabled = true;
  document.getElementById('nm').disabled = true;
  const cont = document.getElementById('cont');
  if (cont) cont.remove();
  document.getElementById('cont2')?.remove();
  const finalName = name || E.randomName();
  const roll = E.rollBirth(document.getElementById('gd').value);
  document.getElementById('gd').disabled = true;
  const slots = [
    ['이름', [finalName], finalName, ''],
    ['생일', ['1월', '4월', '7월', '10월', '12월'], `${E.BIRTH_YEAR}년 ${roll.birthMonth}월`, ''],
    ['성별', ['남성', '여성'], roll.gender === 'M' ? '남성' : '여성', roll.gender === 'M' ? '병역 의무 있음' : ''],
    ['집안 형편', FAMILIES.map((o) => o.name), roll.family.name, roll.family.desc],
    ['타고난 재능', TALENTS.map((o) => o.name), roll.talent.name, roll.talent.desc],
    ['성격', PERSONALITIES.map((o) => o.name), roll.personality.name, roll.personality.desc],
  ];
  // 넓은 화면이면 창을 오른쪽으로 밀고 지구본을 왼쪽에 크게 보여 준다
  const st = document.querySelector('.start');
  if (st && innerWidth >= 1000) {
    st.classList.add('rolling');
    const sideGlobe = () => { const bx = document.querySelector('.start-box'); if (globe && bx && document.body.contains(st)) globe.side(innerWidth >= 1000 ? [0, innerWidth - 32 - bx.offsetWidth - 16] : null); };
    sideGlobe();
    addEventListener('resize', sideGlobe);
  }
  if (globe) globe.spin(0.12);
  const box = document.getElementById('rollbox');
  box.innerHTML = `<div class="roll">${slots.map((s, i) => `<div class="r"><span class="k">${s[0]}</span><span class="v" id="rv${i}">…</span></div>`).join('')}</div>`;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let i = 0; i < slots.length; i++) {
    const el = document.getElementById(`rv${i}`);
    const [, pool, fin, desc] = slots[i];
    el.classList.add('spin');
    const n = pool.length > 1 ? 9 : 1;
    for (let k = 0; k < n; k++) { el.textContent = pick(pool); await wait(45 + k * 8); }
    el.classList.remove('spin');
    el.innerHTML = `${esc(fin)}${desc ? `<small>${esc(desc)}</small>` : ''}`;
    el.classList.add('lock');
    if (globe && i === slots.length - 2) globe.slow();
    await wait(140);
  }
  if (globe) globe.land(`${E.BIRTH_YEAR}년 ${roll.birthMonth}월, 여기 어딘가`);
  FX.flash('good');
  const sa = document.getElementById('sa');
  sa.innerHTML = '<button class="btn primary" id="begin">태어나기 →</button>';
  document.getElementById('begin').onclick = () => {
    S = E.createGame(finalName, roll);
    save();
    showGame();
  };
  document.getElementById('begin').focus();
}

// ───────────────────── 게임 화면 ─────────────────────
function showGame() {
  lastLogLen = 0;
  prevStats = null;
  if (globe) { globe.stop(); globe = null; }
  $app.innerHTML = `
  <header class="topbar" id="top"></header>
  <div class="grid">
    <aside class="panel" id="left"></aside>
    <section class="center">
      <div class="tabs" id="tabs" hidden></div>
      <div class="logbar" id="logbar"><span class="prompt">$</span> git log --oneline <span id="logcount" class="faint"></span></div>
      <div class="log" id="log"></div>
      <div class="pane" id="pane" hidden></div>
    </section>
    <aside class="panel right" id="right"></aside>
  </div>`;
  render();
  if (S.ending) { finish(); return; }
  if (S.pending) openPending();
  else if (wantHQ) { const w = wantHQ; wantHQ = null; openHQ(w, true); }
  else schedule();
}

function render() {
  if (!S) return;
  renderTop();
  renderLeft();
  renderTabs();
  if (tab === 'log') renderLog(); else renderPane();
  renderRight();
  // 멘탈·건강이 바닥이면 화면 가장자리가 붉게 맥박친다
  const low = Math.min(S.stats.mental, S.stats.health);
  FX.danger(S.ending ? 0 : low < 15 ? 2 : low < 28 ? 1 : 0);
  achCheck(S);
}

// 대표일 때만 회사 경영·회사 자산 탭이 생긴다
function renderTabs() {
  const el = document.getElementById('tabs');
  if (!el) return;
  tab = 'log';
  const tabs = [['log', '📜 커리어 로그']];
  el.hidden = false;
  el.innerHTML = tabs.map(([id, l]) => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${l}</button>`).join('');
  el.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.tab; lastLogLen = 0; render(); }; });
  document.getElementById('logbar').hidden = tab !== 'log';
  document.getElementById('log').hidden = tab !== 'log';
  document.getElementById('pane').hidden = tab === 'log';
}
function renderPane() {
  const pane = document.getElementById('pane');
  if (!pane) return;
  const y = pane.scrollTop;
  if (!S.startup) {
    return;
  }
  pane.scrollTop = y;
}

function renderTop() {
  const mk = MARKETS[S.market];
  const top = document.getElementById('top');
  top.innerHTML = `
    <span class="title">개발자 키우기 <span>~/${esc(S.name)}</span></span>
    <span class="date">${E.dateStr(S)}</span>
    <span class="age-badge">${S.age}<small>세</small></span>${S.mode === 'student' ? `<span class="stage-badge">${STAGE_NAMES[S.school.stage]}</span>` : ''}
    ${ageBar()}
    <span class="market-badge ${S.market}">${mk.name}</span>
    <span class="spacer"></span>
    <div class="speed">${[[0, '❚❚'], [0.5, '0.5×'], [1, '1×'], [2, '2×'], [4, '4×']].map(([v, l]) => `<button data-sp="${v}" class="${speed === v ? 'on' : ''}" title="${v ? `${v}배속` : '일시정지'} (단축키 ${v ? v : 'Space'})">${l}</button>`).join('')}</div>
    ${CLOUD.cloudEnabled() ? `<span class="sync" id="sync">${syncLabel()}</span><button class="tbtn" id="hof">🏆 명예의 전당</button>` : ''}
    <button class="tbtn" id="achbtn" title="업적">🏅 <small>${achSummary().n}/${achSummary().total}</small></button>
    <button class="tbtn" id="bamboo">🎋 대나무숲</button>
    <button class="tbtn" id="settings">⚙</button>`;
  document.getElementById('achbtn').onclick = () => openAchievements();
  top.querySelectorAll('[data-sp]').forEach((b) => { b.onclick = () => setSpeed(+b.dataset.sp); });
  document.getElementById('bamboo').onclick = openBamboo;
  const hb = document.getElementById('hof');
  if (hb) hb.onclick = () => openHall();
  document.getElementById('settings').onclick = openSettings;
}

// 나이 진행: 이번 나이에서 다음 생일까지 + 인생 전체(0~55세)
function ageBar() {
  const m = ((S.t % 12) + 12) % 12;
  const year = (m / 12) * 100;
  const life = Math.min(100, (S.t / (55 * 12)) * 100);
  return `<span class="agebar" title="${S.age}세 → ${S.age + 1}세: ${m}/12개월 · 인생 ${Math.round(life)}% (55세 기준)">
    <span class="agebar-year"><i style="width:${year}%"></i></span>
    <span class="agebar-life"><i style="width:${life}%"></i></span>
  </span><span class="faint agebar-txt">${12 - m}개월 뒤 ${S.age + 1}세</span>`;
}

function statBar(key, label, v, cls = key) {
  const low = v < 25 && ['mental', 'health'].includes(key);
  return `<div class="stat" data-stat="${key}"><div class="row"><span>${label}</span><b class="${low ? 'neg' : ''}">${Math.round(v)}</b></div><div class="bar ${cls} ${low ? 'low' : ''}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div></div>`;
}

function statusSection() {
  const { status, traits } = E.statusList(S);
  const left = (x) => (x.left === null || x.left === undefined ? '' : `<b>${x.unit === '주' ? `${x.left * 4}주` : `${x.left}개월`}</b>`);
  return `<div class="section"><h3>상태</h3>
    ${status.length ? `<div class="conds">${status.map((x) => `<div class="cond ${x.kind}" title="${esc(x.desc)}"><span>${x.kind === 'bad' ? '●' : x.kind === 'good' ? '◆' : '○'} ${esc(x.name)}</span>${left(x)}<small>${esc(x.desc)}</small></div>`).join('')}</div>` : '<div class="faint" style="font-size:12px">특이사항 없음</div>'}
    ${traits.length ? `<div class="traits-h">이력 <span class="faint">— 과거 선택이 이후 가능성에 영향을 준다</span></div><div class="traits">${traits.map((x) => `<span class="trait ${x.kind}" title="${esc(x.desc)}">${esc(x.name)}</span>`).join('')}</div>` : ''}
  </div>`;
}

function whereText() {
  if (S.mode === 'student') {
    const sc = S.school;
    const extra = sc.stage === 'high' && sc.hs ? ` · ${{ general: '일반고', vocational: '소프트웨어 특성화고', science: '과학고' }[sc.hs]}`
      : sc.stage === 'univ' ? ` · ${{ seoul: '인서울 대학', local: '지방 대학', abroad: '해외 대학' }[sc.uni]} ${sc.major === 'cs' ? '컴퓨터공학과' : '비전공 학과'}`
      : sc.stage === 'otherjob' ? ` · ${esc(S.prevJob)}` : '';
    const left = sc.until ? ` (${Math.max(0, sc.until - S.t)}개월 남음)` : '';
    return `${STAGE_NAMES[sc.stage]}${extra}${left}`;
  }
  if (S.mode === 'ceo') return `${esc(S.startup.name)} 대표 · ${stageName(S.startup)}`;
  if (S.mode === 'leave') return `휴직 중 · ${S.leaveMonths}개월 남음${S.company ? ` (${esc(S.company.name)})` : ''}`;
  if (S.mode === 'employed') return `${esc(S.company.name)} · ${E.rankName(S)}`;
  return `취업 준비 중 · ${S.joblessMonths}개월째`;
}

function renderLeft() {
  const st = S.stats;
  const left = document.getElementById('left');
  const c = S.company;
  const T = c ? E.typeOf(c.type) : null;
  const known = c && S.t - c.joinedT >= 3;
  const pills = [
    [S.originName, true], [nameOf(FAMILIES, S.family)], [nameOf(TALENTS, S.talent)], [nameOf(PERSONALITIES, S.personality)], [E.fieldName(S)],
  ];
  if (S.prevJob) pills.push([`전직 ${S.prevJob}`]);
  if (S.flags.married) pills.push(['기혼']);
  else if (S.flags.dating) pills.push(['연애 중']);
  if (S.counters.kids) pills.push([`아이 ${S.counters.kids}`]);
  if (S.flags.startupExp) pills.push(['창업 경험']);

  let html = `
  <div class="section profile">
    <div class="name">${esc(S.name)} <span class="name-age">${S.age}세</span></div>
    <div>${pills.map(([t, hl]) => `<span class="pill ${hl ? 'hl' : ''}">${esc(t)}</span>`).join('')}</div>
    <div class="where">${whereText()}</div>
    ${S.mode === 'student' && S.school.stage === 'univ' && S.school.um ? `<div class="sub">학점 ${S.gpa().toFixed(2)} / 4.5 · ${Math.floor(S.school.um / 6) + 1}학기째</div>` : ''}
    ${c ? `<div class="sub">${esc(T.name)}${known ? ` · 문화 ${CULTURES[c.culture]} · 야근 ${OVERTIMES[c.overtime]}` : ' · 분위기 파악 중…'}</div>` : ''}
  </div>
  <div class="section"><h3>stats</h3>
    ${S.mode === 'student' ? statBar('academic', '학업', st.academic, 'academic') : ''}
    ${statBar('skill', S.mode === 'student' ? '프로그래밍 (종합)' : '실력 (종합)', st.skill, 'skill')}
    <div class="cats-mini">${E.CATEGORIES.map((c) => `<div class="cm-mini" data-stat="${c.id}"><span>${c.name}</span><b>${st[c.id].toFixed(1)}</b><div class="bar"><i style="width:${st[c.id]}%;background:${c.color}"></i></div></div>`).join('')}</div>
    ${statBar('mental', '멘탈', st.mental)}
    ${statBar('health', '건강', st.health)}
    ${statBar('network', '인맥', st.network)}
    ${S.burnout >= 50 ? `<div class="stat"><div class="row"><span class="neg">번아웃 조짐</span><b class="neg">${S.burnout >= 80 ? '위험' : '주의'}</b></div><div class="bar burn"><i style="width:${S.burnout}%"></i></div></div>` : ''}
  </div>
  ${statusSection()}
  <div class="section"><h3>money</h3>
    <div class="kv" data-stat="assets"><span>자산</span><b class="${S.assets < 0 ? 'neg' : ''}">${won(S.assets)}</b></div>
    ${S.mode === 'student' ? `${E.STAGE_PAY[S.school.stage] ? `<div class="kv"><span>${E.STAGE_PAY_NAME[S.school.stage]}</span><b>월 ${E.STAGE_PAY[S.school.stage]}만원</b></div>${S.school.stage === 'military' && S.flags.milSavings ? `<div class="kv"><span>적금 (전역 시 2배)</span><b>${S.counters.milSaved || 0}만원</b></div>` : ''}` : ''}${E.allowanceOf(S) || !E.STAGE_PAY[S.school.stage] ? `<div class="kv"><span>용돈</span><b>월 ${E.allowanceOf(S)}만원</b></div>` : ''}${S.counters.momBank ? `<div class="kv"><span>엄마 은행</span><b>${S.counters.momBank}만원</b></div>` : ''}` : `<div class="kv"><span>연봉</span><b>${S.mode === 'employed' ? won(S.salary) : S.mode === 'ceo' ? `${won(S.startup.ceoPay * 12)} <small class="faint">(월 ${won(S.startup.ceoPay)})</small>` : '-'}</b></div>`}
    ${S.mode === 'student' ? '' : `<div class="kv"><span>출발 경로</span><b>${esc(S.originName)}</b></div>`}
    <div class="kv"><span>경력</span><b>${Math.floor(S.careerMonths / 12)}년 ${S.careerMonths % 12}개월</b></div>
    <div class="kv"><span>커밋</span><b>${S.commits.toLocaleString()}</b></div>
    ${S.debt > 0 ? `<div class="kv"><span class="blink">생활비 대출</span><b class="neg">${won(S.debt)}</b></div><div class="kv"><span class="neg">상환 기한</span><b class="neg">${Math.max(0, (S.debtDue - S.t) * 4)}주 남음</b></div>` : ''}
    ${S.studentLoan > 0 ? `<div class="kv"><span>학자금 대출</span><b>${won(S.studentLoan)}</b></div>` : ''}
    ${S.mode !== 'student' ? `<div class="kv"><span>순자산 (집 포함)</span><b>${won(S.assets + LIFE.homeEquity(S) - S.debt - S.studentLoan)}</b></div>` : ''}
  </div>`;
  if (S.mode === 'ceo') {
    const U = S.startup;
    const rw = runway(S);
    const rev = revenueOf(S);
    html += `<div class="section"><h3>${esc(U.logo || '🚀')} ${esc(U.name)}</h3>
      <div class="kv"><span>분야 · 단계</span><b>${esc(sectorOf(U).name)} · ${stageName(U)}</b></div>
      <div class="kv"><span>현금</span><b class="${U.cash < 0 ? 'neg' : ''}">${won(U.cash)}</b></div>
      <div class="kv"><span>월 소진액</span><b>${won(burnOf(S))}</b></div>
      <div class="kv"><span>월 매출</span><b>${won(rev)}</b></div>
      <div class="kv"><span>런웨이</span><b class="${rw < 6 ? 'blink' : ''}">${rw === Infinity ? '흑자 ∞' : `${rw.toFixed(1)}개월`}</b></div>
      ${statBar('product', '제품 완성도', U.product, 'skill')}
      <div class="kv"><span>사용자</span><b>${U.users.toLocaleString()}명</b></div>
      <div class="kv"><span>팀원</span><b>${U.team}명</b></div>
      <div class="kv"><span>내 지분</span><b>${(U.equity * 100).toFixed(1)}%</b></div>
      <div class="kv"><span>기업가치 (추정)</span><b>${U.stage >= 1 ? won(E.CO.estValue(S)) : '-'}</b></div>
      <button class="btn primary hq-open" data-hq="dash" style="width:100%;margin-top:8px">🏢 회사 경영실 열기</button>
    </div>`;
  }
  left.innerHTML = html;
  // 지난 화면과 비교해서 스탯이 바뀌었으면 숫자를 띄운다
  const now = { ...S.stats, assets: S.assets };
  if (prevStats) {
    let shown = 0;
    for (const k of ['skill', 'academic', 'coding', 'algo', 'design', 'comm', 'grit', 'growth', 'mental', 'health', 'network']) {
      const d = Math.round(now[k] - prevStats[k]);
      if (Math.abs(d) >= 1 && shown < 4) {
        const el = left.querySelector(`[data-stat="${k}"] b`);
        FX.floatText(el, `${d > 0 ? '+' : ''}${d}`, d > 0 ? 'up' : 'down');
        if (el && FX.fxOn()) el.closest('.stat, .cm-mini')?.classList.add(d > 0 ? 'bump-up' : 'bump-down');
        shown++;
      }
    }
  }
  prevStats = now;
  left.querySelectorAll('[data-hq]').forEach((b) => { b.onclick = () => openHQ(b.dataset.hq); });
}

function logLine(l, fresh) {
  return `<div class="line ${l.ending ? 'ending' : ''} ${l.market ? 'market' : ''} ${fresh ? 'fresh' : ''}"><span class="h">${l.h}</span><span class="d">${l.d}</span><span class="m"><span class="tag ${l.tag}">${l.tag}:</span> ${esc(l.msg)}${l.delta ? ` <span class="delta">(${esc(l.delta)})</span>` : ''}</span></div>`;
}

function renderLog() {
  const el = document.getElementById('log');
  if (!el) return;
  if (S.log.length === lastLogLen) return;
  const freshFrom = lastLogLen;
  const view = S.log.slice(-400);
  const offset = S.log.length - view.length;
  el.innerHTML = view.map((l, i) => logLine(l, offset + i >= freshFrom && lastLogLen > 0)).reverse().join('');
  el.scrollTop = 0;
  lastLogLen = S.log.length;
  document.getElementById('logcount').textContent = `(${S.log.length} commits)`;
}

function renderRight() {
  const right = document.getElementById('right');
  const opts = E.focusOptions(S);
  const canApply = E.canApply(S);
  const canFound = E.canFound(S);
  let applyBtn = '';
  if (S.mode === 'jobless') {
    applyBtn = `<button class="btn primary ${canApply ? 'pulse' : ''}" id="apply" ${canApply ? '' : 'disabled'}>📨 회사에 지원하기<small>${canApply ? '한 달에 한 번 지원할 수 있다' : '이번 달은 이미 지원했다'}</small></button>`;
  } else if (S.mode === 'employed') {
    applyBtn = `<button class="btn" id="apply" ${canApply ? '' : 'disabled'}>📨 이직 지원하기<small>${E.focusOptions(S) && S.focus.includes('jobprep') ? (canApply ? '이직 준비 중' : '이번 달은 이미 지원했다') : "'이직 준비'에 집중하면 지원할 수 있다"}</small></button>`;
  }
  const foundBtn = S.mode === 'ceo' || S.mode === 'student' ? '' : `<button class="btn" id="found" ${canFound ? '' : 'disabled'}>🏢 회사 세우기<small>${canFound ? '퇴사하고 창업한다' : '자산 1억 이상 필요'}</small></button>`;
  const totalQ = Math.ceil(((55 - (S.careerAge ?? S.startAge)) * 12) / 3);
  const cells = S.quarters.map((c) => `<i class="cell ${c === '-' ? 'off' : c}"></i>`).join('') + Array.from({ length: Math.max(0, totalQ - S.quarters.length) }, () => '<i class="cell future"></i>').join('');
  const ceo = S.mode === 'ceo';
  const shown = ceo ? opts.filter((f) => E.PERSONAL_FOCUS.includes(f.id)) : opts;
  const coOn = ceo ? S.focus.filter((f) => !E.PERSONAL_FOCUS.includes(f)) : [];
  const hqBox = ceo ? `<div class="section hq-box"><h3>${esc(S.startup.logo || '🚀')} ${esc(S.startup.name)}</h3>
    <div class="dim" style="font-size:12.5px;margin-bottom:8px">경영 방침: ${coOn.length ? coOn.map((id) => `<b class="okc">${esc(opts.find((o) => o.id === id)?.name || id)}</b>`).join(' · ') : '<span class="neg">정하지 않음</span>'}</div>
    ${(() => { const L = E.CO.userLimit(S.startup); const pct = Math.round((S.startup.users / L.limit) * 100); return `<div class="dim" style="font-size:12px;margin-bottom:8px">사용자 ${S.startup.users.toLocaleString()} / 한도 ${L.limit.toLocaleString()}명 <b class="${pct >= 90 ? 'neg' : 'okc'}">${pct}%</b>${pct >= 90 ? ` — ${L.why === 'team' ? '개발자를 더 뽑아야 큰다' : '시장 포화'}` : ''}</div>`; })()}
    <div class="actions"><button class="btn primary pulse" data-hq="strategy">🏢 회사 경영실<small>방침 · 인력 채용 · 정책 · 매출/순이익 그래프</small></button></div></div>` : '';
  right.innerHTML = `${hqBox}
  <div class="section"><h3>${ceo ? `개인 생활 (${S.focus.filter((f) => E.PERSONAL_FOCUS.includes(f)).length}/1)` : `이번 분기 집중 (${S.focus.length}/${FOCUS_MAX})`}</h3>
    <div class="focus-list">${shown.map((f) => { const on = S.focus.includes(f.id); const fx = focusPreviewText(f.id); return `<button class="chip ${on ? 'on' : ''}" data-f="${f.id}">${esc(f.name)}<small>${esc(f.desc || focusDesc(f))}</small>${fx ? `<span class="chip-fx">매달 ${fx}</span>` : ''}</button>`; }).join('')}</div>
  </div>
  ${ceo ? '' : S.mode === 'student' ? `<div class="section"><h3>진로</h3><div class="dim" style="font-size:12.5px;line-height:1.7">${studentHint()}</div></div>` : `<div class="section"><h3>actions</h3><div class="actions">${applyBtn}${foundBtn}</div></div>`}
  ${lifeSections()}
  <div class="section"><h3>커리어 지도</h3>
    ${S.mode === 'student' ? '<div class="faint" style="font-size:12px">취업 준비를 시작하면 분기마다 한 칸씩 채워진다.</div>' : `<div class="map">${cells}</div>`}
    <div class="legend"><span><i class="cell A"></i>멘탈 60+</span><span><i class="cell B"></i>30~60</span><span><i class="cell C"></i>30 미만</span><span><i class="cell off"></i>쉬는 중</span></div>
  </div>`;
  right.querySelectorAll('[data-f]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.f;
      let f = S.focus.slice();
      if (f.includes(id)) f = f.filter((x) => x !== id);
      else { f.push(id); if (S.mode !== 'ceo' && f.length > FOCUS_MAX) f.shift(); }
      E.setFocus(S, f);
      save();
      renderRight();
    };
  });
  right.querySelectorAll('[data-hq]').forEach((b) => { b.onclick = () => openHQ(b.dataset.hq); });
  const mv = document.getElementById('move');
  if (mv) mv.onclick = openHome;
  const ap = document.getElementById('apply');
  if (ap) ap.onclick = () => { if (E.requestApply(S)) { stopLoop(); openPending(); } };
  const fd = document.getElementById('found');
  if (fd) fd.onclick = () => { if (E.requestFound(S)) { stopLoop(); openPending(); } };
}

function lifeSections() {
  const L = S.love;
  const H = homeOf(S.home.id);
  let home;
  if (S.mode === 'student') {
    home = `<div class="section"><h3>집</h3><div class="home-cur"><b>부모님 집</b></div><div class="faint" style="font-size:12px">학생 때는 부모님과 산다.</div></div>`;
  } else {
    const h = S.home;
    const extra = H.kind === 'own' ? `<div class="kv"><span>집값</span><b>${won(h.value)}</b></div><div class="kv"><span>주택담보대출</span><b>${won(Math.round(h.loan))}</b></div>`
      : H.kind === 'jeonse' || H.kind === 'rent' ? `<div class="kv"><span>보증금</span><b>${won(h.deposit)}</b></div>${h.loan ? `<div class="kv"><span>전세대출</span><b>${won(h.loan)}</b></div>` : ''}` : '';
    home = `<div class="section"><h3>집</h3>
      <div class="home-cur"><b>${esc(H.name)}</b><span class="faint">월 ${won(LIFE.homeMonthlyCost(S))}</span></div>
      <ul class="bd">${H.buffs.map((b) => `<li class="up">▲ ${esc(b)}</li>`).join('')}${H.debuffs.map((b) => `<li class="down">▼ ${esc(b)}</li>`).join('')}</ul>
      ${extra}
      <button class="btn" id="move" style="margin-top:8px;width:100%">🏠 이사하기 / 집 구하기</button></div>`;
  }
  const st = { single: '싱글', crush: `짝사랑 중: ${esc(L.partner)}`, dating: `연애 중: ${esc(L.partner)} (${S.t - L.since}개월)`, married: `결혼: ${esc(L.partner)} (${Math.floor((S.t - L.since) / 12)}년차)` }[L.status];
  const kids = S.kids.map((k) => {
    const a = Math.floor((S.t - k.birthT) / 12);
    const cost = LIFE.kidCost(S, k);
    return `<div class="kv"><span>${esc(k.name)} · ${a}세</span><b>${cost ? `월 ${won(cost)}` : '독립'}</b></div>`;
  }).join('');
  const fam = `<div class="section"><h3>가족</h3>
    <div class="home-cur"><b>${L.status === 'married' ? '💍' : L.status === 'dating' ? '♥' : ''} ${st}</b></div>
    ${L.status === 'dating' || L.status === 'married' ? `<div class="stat"><div class="row"><span>애정도</span><b class="${L.affection < 25 ? 'neg' : ''}">${Math.round(L.affection)}</b></div><div class="bar mental"><i style="width:${L.affection}%"></i></div></div><div class="faint" style="font-size:11.5px">'가족·연인과 시간'에 집중하면 오른다. 15 아래로 떨어지면 이별.</div>` : ''}
    ${kids}
    ${S.flags.depression ? '<div class="kv"><span class="neg">우울증</span><b class="neg">멘탈 -0.4/월</b></div><div class="faint" style="font-size:11.5px">결혼하거나 상담을 받으면 회복</div>' : ''}
    ${L.status !== 'married' && !L.everMarried && S.age >= 33 && S.age < 40 ? `<div class="faint" style="font-size:11.5px">40세까지 결혼하지 않으면 우울증 위험 (${40 - S.age}년 남음)</div>` : ''}
  </div>`;
  return home + fam;
}

function openHome() {
  if (S.mode === 'student') return;
  const draw = () => {
    const opts = LIFE.homeOptions(S);
    const close = closeTop;
    const m = openModal(`${header('🏠 집 구하기', `현금 ${won(S.assets)}`)}<div class="mb">
      <div class="dim" style="font-size:12.5px;margin-bottom:10px">지금 집: <b>${esc(homeOf(S.home.id).name)}</b>. 이사하면 지금 집의 보증금·매매대금을 돌려받는다. 대출은 소득(재직 또는 대표 월급)이 있어야 나온다.</div>
      <div class="homes">${opts.map((o) => `<div class="home-opt">
        <div class="pj-h"><b>${esc(o.name)}</b><span class="faint">${o.kind === 'own' ? '매매가' : o.kind === 'parents' ? '' : '보증금'} ${o.cost ? won(o.cost) : ''}</span></div>
        <ul class="bd">${o.buffs.map((b) => `<li class="up">▲ ${esc(b)}</li>`).join('')}${o.debuffs.map((b) => `<li class="down">▼ ${esc(b)}</li>`).join('')}</ul>
        <div class="home-btns">
          <button class="mini primary" data-mv="${o.id}:0" ${o.okCash ? '' : 'disabled'}>${o.kind === 'parents' ? '들어가기' : '현금으로'} <span>(이사 후 ${won(o.cash.cashAfter)})</span></button>
          ${o.loanQ ? `<button class="mini" data-mv="${o.id}:1" ${o.okLoan ? '' : 'disabled'}>대출 ${won(o.loanQ.loan)} 끼고 <span>(이사 후 ${won(o.loanQ.cashAfter)})</span></button>` : ''}
        </div></div>`).join('')}</div>
      </div><div class="mf row"><button class="btn" id="x">닫기</button></div>`, { wide: true, onClose: close, top: true, flow: 'home' });
    m.querySelector('#x').onclick = close;
    m.querySelectorAll('[data-mv]').forEach((b) => {
      b.onclick = () => { const [id, loan] = b.dataset.mv.split(':'); if (LIFE.moveHome(S, id, loan === '1')) { save(); toast('이사했습니다'); close(); } };
    });
  };
  draw();
}

// 집중 항목이 지난달 실제로 바꾼 값 요약 (고른 칩이 반짝일 때 떠오르는 숫자)
function focusFxText(fid, n, html = true) {
  return fxSummary((S.focusFx || {})[fid], n, html);
}
// 이 항목을 고르면 매달 바뀌는 값 (칩에 미리 보여 준다)
function focusPreviewText(fid) {
  return fxSummary(E.focusPreview(S, fid), 3, true);
}
function fxSummary(o, n, html = true) {
  if (!o) return '';
  // 오른 것 먼저, 그다음 가장 크게 깎인 것 하나
  const all = Object.entries(o).filter(([, v]) => Math.abs(v) >= 0.05);
  const pos = all.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const neg = all.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
  const items = n === 1 ? pos.slice(0, 1) : [...pos.slice(0, n - (neg.length ? 1 : 0)), ...neg.slice(0, 1)];
  const lab = (k) => (k === 'product' ? '완성도' : k === 'users' ? '사용자 증가' : k === 'assets' ? '자산' : E.STAT_LABEL[k] || k);
  const fmt = ([k, v]) => {
    const t = k === 'users' ? `${lab(k)} +${v}%` : k === 'assets' ? `${lab(k)} +${v}만` : `${lab(k)} ${v > 0 ? '+' : ''}${v.toFixed(1)}`;
    return html ? `<b class="${v > 0 ? 'up' : 'down'}">${esc(t)}</b>` : t;
  };
  return items.map(fmt).join(html ? ' ' : ', ');
}
function pulseFocus() {
  if (!FX.fxOn()) return;
  document.querySelectorAll('.chip.on').forEach((el, i) => {
    const o = (S.focusFx || {})[el.dataset.f];
    if (!o) return;
    el.classList.remove('pulse-fx'); void el.offsetWidth; el.classList.add('pulse-fx');
    const top = Object.entries(o).some(([, v]) => v >= 0.05);
    if (top) setTimeout(() => FX.floatText(el, focusFxText(el.dataset.f, 1, false), 'up'), i * 120);
  });
}

function studentHint() {
  const a = S.age;
  const st = S.school.stage;
  if (st === 'baby') return '7세에 초등학교, 10세에 첫 컴퓨터가 생긴다.';
  if (st === 'elem' || st === 'middle') return '16세에 고등학교 진학을 고른다. 프로그래밍이 높으면 소프트웨어 특성화고, 학업이 높으면 과학고에 도전할 수 있다.';
  if (st === 'high' || st === 'retake') return '19세에 수능. 점수에 따라 인서울·지방대 컴공, 다른 학과, 재수, 국비지원 학원, 바로 취업 중에서 고른다. (수능 점수 ≈ 학업)';
  if (st === 'univ') return `대학 생활 중에는 취업 활동이 멈춘다. 학점(전공 공부 비중), 동아리, 축제, 교환학생, 연애를 즐기자. 학점 3.8 이상이면 서류에 유리하다. ${S.gender === 'M' && !S.flags.milDone ? '2학년쯤 입영 통지서가 온다.' : ''}`;
  if (st === 'otherjob') return '몇 년 뒤 개발자 전향을 결심하게 된다. 퇴근 후 코딩으로 미리 실력을 쌓아 두자.';
  if (st === 'military') return '전역까지 버티면서 놀지, 자기계발을 할지 매달 집중으로 고른다. 행정병·전산병이면 자기계발이 잘 된다.';
  if (st === 'skw' || st === 'researcher') return '복무가 끝나면 경력을 인정받고 취업 준비를 시작한다.';
  if (st === 'waiting') return '병역 방식을 고르는 중이다.';
  return '수료하면 취업 준비가 시작된다.';
}

function focusDesc(f) {
  const parts = [];
  const lab = { skill: '실력', mental: '멘탈', health: '건강', network: '인맥' };
  for (const k of Object.keys(lab)) if (f[k]) parts.push(`${lab[k]}${f[k] > 0 ? '+' : ''}${f[k]}`);
  return parts.join(' ');
}

// ───────────────────── 루프 ─────────────────────
function stopLoop() { clearTimeout(timer); timer = null; }
function schedule() {
  stopLoop();
  if (!S || S.ending || modalOpen || topOpen) return;
  if (S.pending) { openPending(); return; }
  if (speed === 0) return;
  const st = S.mode === 'student' ? S.school.stage : null;
  const fast = !st ? 1 : st === 'baby' ? 3 : st === 'univ' ? 1 : 2;
  timer = setTimeout(step, TICK_MS / speed / fast);
}
function step() {
  if (!S || S.ending || modalOpen || topOpen) return;
  const before = S.log.length;
  const ageBefore = S.age;
  E.tick(S);
  FX.reactToLines(S.log.slice(before));
  setTimeout(pulseFocus, 20);
  if (S.age > ageBefore) setTimeout(() => { SFX.play('bday'); const ab = document.querySelector('.age-badge') || document.querySelector('.agebar'); if (ab) { ab.classList.remove('bday'); void ab.offsetWidth; ab.classList.add('bday'); FX.floatText(ab, `🎂 ${S.age}세`, 'up'); } if (S.age % 10 === 0) FX.banner(`${S.age}세가 되었다`, 'HAPPY BIRTHDAY', 'good'); }, 30);
  save();
  render();
  if (S.ending) return finish();
  if (S.pending) openPending();
  else schedule();
}
function setSpeed(v) {
  speed = v;
  pref.speed = v || pref.speed;
  saveJSON(PREF, pref);
  renderTop();
  schedule();
}
function afterResolve() {
  // 다음 선택지가 이어지면 창을 닫지 않고 내용만 바꾼다 (닫았다 열면 배경이 번쩍인다)
  if (!S.pending || S.ending) closeModal();
  save();
  render();
  if (S.ending) return finish();
  if (S.pending) openPending();
  else schedule();
}

document.addEventListener('keydown', (e) => {
  if (!S || e.target.tagName === 'INPUT') return;
  if (topOpen) { if (e.key === 'Escape') closeTop(); return; }
  if (modalOpen) {
    if (e.key === 'Escape') {
      const ov = $modal.querySelector('.overlay');
      const re = $modal.querySelector('.reopen');
      if (ov && re) { ov.hidden = !ov.hidden; re.hidden = !ov.hidden; }
    }
    return;
  }
  if (S.ending) return;
  if (e.code === 'Space') { e.preventDefault(); setSpeed(speed === 0 ? (pref.speed || 1) : 0); }
  if (e.key === '1') setSpeed(1);
  if (e.key === '5' || e.key === 'h') setSpeed(0.5);
  if (e.key === '2') setSpeed(2);
  if (e.key === '4') setSpeed(4);
});

// ───────────────────── 모달 ─────────────────────
// hideable: 선택지를 잠깐 내려 두고 화면(로그·스탯)을 볼 수 있다. 내려 둔 동안 게임은 멈춰 있다.
// flow: 여러 단계로 이어지는 창(입사 지원·창업·집 구하기 등)의 이름. 같은 flow로 다시 열면 창은 그대로 두고 내용만 바꾼다.
// 이미 창이 떠 있으면 어두운 배경은 그대로 두고 창만 바꾼다 — 배경을 새로 만들면 페이드인이 다시 돌아 화면이 깜빡인다.
function mountModal(root, html, klass, flow) {
  let overlay = root.querySelector(':scope > .overlay');
  if (!overlay) {
    root.innerHTML = `<div class="overlay"><div class="${klass}" data-flow="${flow}">${html}</div></div>`;
    overlay = root.querySelector('.overlay');
    return { overlay, m: overlay.firstElementChild };
  }
  root.querySelector(':scope > .reopen')?.remove();
  overlay.hidden = false;
  overlay.onclick = null;
  let m = overlay.querySelector(':scope > .modal');
  if (m && flow && m.dataset.flow === flow) {
    // 내용만 바꾸고 스크롤 위치는 그대로 둔다
    const y = m.scrollTop;
    const yb = m.querySelector('.mb')?.scrollTop || 0;
    m.className = klass;
    m.innerHTML = html;
    m.scrollTop = y;
    const mb = m.querySelector('.mb');
    if (mb) mb.scrollTop = yb;
  } else {
    const n = document.createElement('div');
    n.className = klass;
    n.dataset.flow = flow;
    n.innerHTML = html;
    if (m) m.replaceWith(n); else overlay.appendChild(n);
    m = n;
  }
  return { overlay, m };
}
function openModal(html, { wide = false, onClose = null, hideable = !onClose, top = false, cls = '', flow = '' } = {}) {
  stopLoop();
  const klass = `modal ${wide ? 'wide' : ''} ${cls}`;
  if (top) {
    topOpen = true;
    const { overlay, m } = mountModal($top, html, klass, flow);
    if (onClose) overlay.onclick = (e) => { if (e.target === overlay) onClose(); };
    return m;
  }
  modalOpen = true;
  const { overlay, m } = mountModal($modal, html, klass, flow);
  let hide = null;
  if (hideable) {
    const mh = m.querySelector('.mh');
    const title = mh ? mh.querySelector('.t').textContent : '선택';
    if (mh) mh.insertAdjacentHTML('beforeend', '<button class="hide-btn" title="선택지를 잠깐 닫고 화면 보기 (Esc)">잠깐 닫기 ▾</button>');
    $modal.insertAdjacentHTML('beforeend', `<button class="reopen" hidden>⏸ 선택 대기 중: ${esc(title)} <b>다시 열기 ▴</b></button>`);
    const reopen = $modal.querySelector('.reopen');
    hide = () => { overlay.hidden = true; reopen.hidden = false; };
    const show = () => { overlay.hidden = false; reopen.hidden = true; };
    m.querySelector('.hide-btn')?.addEventListener('click', hide);
    reopen.addEventListener('click', show);
  }
  if (onClose || hide) overlay.onclick = (e) => { if (e.target !== overlay) return; if (onClose) onClose(); if (hide) hide(); };
  return m;
}
function closeModal() {
  modalOpen = false;
  $modal.innerHTML = '';
}
// 위 레이어를 닫는다. 아래에 선택지가 남아 있으면 그대로 두고, 없으면 게임을 다시 진행한다.
function closeTop() {
  topOpen = false;
  $top.innerHTML = '';
  render();
  if (!modalOpen) schedule();
}
const header = (title, sub = E.dateStr(S)) => `<div class="mh"><span class="t">${esc(title)}</span><span class="d">${esc(sub)}</span></div>`;

function openPending() {
  if (S.pending && S.pending.kind === 'event' && ['life_break', 'life_03', 'sys_health'].includes(S.pending.id)) { FX.shake('big'); FX.flash('bad'); }
  if (!S.pending) return;
  stopLoop();
  const p = S.pending;
  const pev = p.kind === 'event' ? E.EV[p.id] : null;
  if (pev && pev.style === 'wedding') SFX.play('wedding');
  else if (pev && (pev.style === 'award' || ['admit', 'hired', 'birth'].includes(pev.style))) SFX.play('fanfare');
  else if (pev && pev.style === 'news') SFX.play('news');
  else if (p.kind === 'dev') SFX.play('whoosh');
  else SFX.play('popup');
  if (p.kind === 'event') eventModal();
  else if (p.kind === 'apply') applyModal();
  else if (p.kind === 'found') foundModal();
  else if (p.kind === 'dev') devModal();
}

function resultLines(lines) {
  if (!lines || !lines.length) return '';
  return `<div class="result-lines">${lines.map((l) => `<div><span class="tag ${l.tag}">${l.tag}:</span> ${esc(l.msg)}${l.delta ? ` <span class="dim">(${esc(l.delta)})</span>` : ''}</div>`).join('')}</div>`;
}

function eventModal() {
  const p = S.pending;
  const ev = E.EV[p.id];
  const choices = E.visibleChoices(S, ev);
  const { y, m: mo } = E.dateOf(S);
  // 상장·신문 이벤트는 모양을 따로 그린다
  const cer = CEREMONY_STYLES.includes(ev.style);
  const body = cer ? ceremonyHTML(S, ev, p, y, mo) : ev.style === 'award'
    ? `<div class="mb"><div class="award"><div class="aw-medal">🏆</div><div class="aw-kind">상 장</div><div class="aw-prize">${esc(ev.prize || ev.title)}</div><div class="aw-name">${esc(p.headline)}</div><p class="aw-text">${esc(p.text)}</p><div class="aw-foot">${y}년 ${mo}월 · ${esc(S.mode === 'ceo' ? '스타트업 어워즈 조직위원회' : (S.company ? S.company.name : ''))} <span class="aw-seal">印</span></div></div></div>`
    : ev.style === 'news'
      ? `<div class="mb"><div class="paper"><div class="pp-mast"><b>${esc(ev.paper || '신문')}</b><span>${y}년 ${mo}월 · 제${1000 + S.t}호</span></div><h2 class="pp-head">${esc(p.headline)}</h2><div class="pp-cols"><div class="pp-photo">${S.mode === 'ceo' && S.startup ? esc(S.startup.logo || '🚀') : '🧑‍💻'}</div><p>${esc(p.text)}</p></div></div></div>`
      : `<div class="mb">${esc(p.text)}</div>`;
  if (cer) { FX.confetti(ev.style === 'wedding' ? 140 : 90); FX.flash('good'); }
  else if (ev.style === 'award') { FX.confetti(60); FX.flash('good'); } else if (ev.style === 'news') FX.flash(ev.tag === 'hotfix' ? 'bad-soft' : 'good');
  const m = openModal(`${header(ev.title)}${body}
    <div class="mf">${choices.map((c, i) => {
      const tag = c.oddsVal !== null && c.oddsVal !== undefined ? likelyTag(c.oddsVal, '성공 가능성') : '';
      const why = c.whyText && c.whyText.length ? `<span class="why">↳ ${c.whyText.map(esc).join(' · ')}</span>` : '';
      return `<button class="choice" data-c="${i}"><span>${NUM[i]} ${esc(c.labelText)}${why}</span><span class="pct">${tag ? hintTag(c.hint) + tag : ''}</span></button>`;
    }).join('')}</div>`, { wide: cer });
  m.querySelectorAll('[data-c]').forEach((b) => {
    b.onclick = () => {
      const res = E.choose(S, +b.dataset.c);
      if (res.ok === false) { FX.shake('small'); FX.flash('bad'); FX.stamp('FAIL', 'bad'); SFX.play('stamp'); SFX.play('fail'); } else if (res.ok === true) { FX.flash('good'); FX.stamp('SUCCESS', 'good'); SFX.play('stamp'); SFX.play('success'); }
      FX.reactToLines(res.lines.filter(() => res.ok !== false));
      // 결과는 로그에 남는다. 짧게 토스트로만 알려 준다.
      const first = res.lines[0];
      const mark = res.ok === true ? '✔ ' : res.ok === false ? '✘ ' : '';
      if (first) toast(`${mark}${first.msg}${first.delta ? ` (${first.delta})` : ''}`);
      afterResolve();
    };
  });
}

// ── 개발 창: 코드 자동 작성 / 버그 찾기 / 배포 타이밍 ──
const KW = /\b(def|return|for|in|if|else|import|from|export|function|const|let|var|async|await|new|class|public|void|foreach|SELECT|FROM|WHERE|AND|OVER|PARTITION|BY|ORDER|SUM|RANK|AS|fn|let|println|describe|it|expect|while|true|false|null)\b/g;
// 아주 단순한 문법 강조: 문자열·주석을 먼저 잘라 내고 나머지에만 키워드 색을 입힌다
const TOKEN = /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`|\/\/.*$|\/\*.*?\*\/|#\s.*$|--\s.*$)/;
function hl(line) {
  const parts = line.split(TOKEN);
  const out = parts.map((p, i) => {
    if (i % 2 === 1) return `<span class="${/^(\/\/|\/\*|#|--)/.test(p) ? 'c-cm' : 'c-str'}">${esc(p)}</span>`;
    return esc(p).replace(KW, '<span class="c-kw">$1</span>').replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="c-num">$1</span>');
  }).join('');
  if (/^\+/.test(line)) return `<span class="c-add">${out}</span>`;
  if (/^-(?!-)/.test(line)) return `<span class="c-del">${out}</span>`;
  return out;
}

function devModal() {
  const p = S.pending;
  const sn = E.SNIPPETS[p.key];
  const game = p.game;
  const label = { watch: '⌨ 코드 작성', bug: '🐞 버그 찾기', deploy: '🚀 배포 타이밍' }[game];
  const hint = { watch: '코드가 작성되는 중…', bug: '버그가 있는 줄을 클릭하세요!', deploy: '게이지가 초록 구간에 왔을 때 배포 버튼(또는 Space)을 누르세요!' }[game];
  const m = openModal(`<div class="devwin">
    <div class="dw-bar"><i></i><i></i><i></i><span class="dw-file">${esc(sn.file)}</span><span class="dw-tag ${game}">${label}</span></div>
    <div class="dw-title">${esc(p.text)}</div>
    <div class="dw-hint" id="dwh">${hint}</div>
    ${game === 'bug' ? '<div class="dw-timer"><i id="dwtm"></i></div>' : ''}
    ${game === 'deploy' ? '<div class="dw-gauge" id="dwg"><span class="zone" id="dwz"></span><span class="mark" id="dwm"></span></div>' : ''}
    <div class="dw-code" id="dwc"></div>
    <div class="dw-term" id="dwt"></div>
    <div class="dw-foot"><span id="dws" class="dim"></span><span class="spacer"></span>
      ${game === 'deploy' ? '<button class="btn primary" id="dwgo">🚀 배포!</button>' : ''}
      <button class="btn" id="dwskip">건너뛰기</button><button class="btn primary" id="dwok" hidden>계속 ▸</button></div>
  </div>`, { wide: true, hideable: false });
  const code = m.querySelector('#dwc');
  const term = m.querySelector('#dwt');
  const status = m.querySelector('#dws');
  const fast = Math.max(1, speed || 1);
  let done = false;
  const timers = [];
  const later = (fn, ms) => { const h = setTimeout(fn, ms); timers.push(h); return h; };
  const stopAll = () => { timers.forEach(clearTimeout); timers.length = 0; cancelAnimationFrame(raf); document.removeEventListener('keydown', onKey); };
  let raf = 0;
  const renderLines = (n, partial = '') => {
    code.innerHTML = sn.lines.slice(0, n).map((l, i) => `<div class="dw-ln" data-ln="${i}"><span class="no">${i + 1}</span><span class="tx">${hl(l) || '&nbsp;'}</span></div>`).join('')
      + (partial !== null && n < sn.lines.length ? `<div class="dw-ln"><span class="no">${n + 1}</span><span class="tx">${esc(partial)}<span class="caret"></span></span></div>` : '');
    code.scrollTop = code.scrollHeight;
  };
  const printTerm = (lines, cb) => {
    let i = 0;
    const step = () => {
      if (i >= lines.length) return cb && cb();
      term.insertAdjacentHTML('beforeend', `<div>${esc(lines[i++])}</div>`);
      later(step, 260 / fast);
    };
    step();
  };
  const finish = (mult, note, kind) => {
    if (done) return;
    done = true;
    stopAll();
    const lines = E.devResolve(S, mult, note) || [];
    const l = lines[0];
    if (kind === 'good') { FX.flash('good'); SFX.play(mult > 1 ? 'success' : 'good'); if (mult > 1) { FX.confetti(50); FX.stamp('PERFECT', 'good'); } } else if (kind === 'bad') { FX.shake('small'); FX.flash('bad-soft'); SFX.play('fail'); }
    status.innerHTML = l && l.delta ? `<span class="okc">${esc(l.delta)}</span>` : '';
    m.querySelector('#dwskip').hidden = true;
    const go = m.querySelector('#dwgo');
    if (go) go.disabled = true;
    const ok = m.querySelector('#dwok');
    ok.hidden = false;
    ok.focus();
    let closed = false;
    const close = () => { if (closed) return; closed = true; afterResolve(); };
    // 사용자가 '계속'을 눌러야 닫힌다
    ok.onclick = close;
  };

  // 버그 찾기
  if (game === 'bug') {
    renderLines(sn.lines.length, null);
    const limit = 10000;
    const t0 = performance.now();
    const tm = m.querySelector('#dwtm');
    const tick = () => {
      const left = 1 - (performance.now() - t0) / limit;
      tm.style.width = `${Math.max(0, left) * 100}%`;
      if (left <= 0) {
        code.querySelector(`[data-ln="${sn.bug}"]`).classList.add('right');
        m.querySelector('#dwh').innerHTML = `<span class="neg">시간 초과!</span> 정답: ${sn.bug + 1}번 줄 — ${esc(sn.fix)}`;
        printTerm(sn.out, () => finish(0.8, '시간 안에 버그를 못 찾았다', 'bad'));
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    code.querySelectorAll('[data-ln]').forEach((el) => {
      el.classList.add('pickable');
      el.onclick = () => {
        if (done || code.classList.contains('answered')) return;
        code.classList.add('answered');
        cancelAnimationFrame(raf);
        const i = +el.dataset.ln;
        const right = i === sn.bug;
        SFX.play(right ? 'coin' : 'bad');
        code.querySelector(`[data-ln="${sn.bug}"]`).classList.add('right');
        if (!right) el.classList.add('wrong');
        m.querySelector('#dwh').innerHTML = right ? `<span class="okc">✔ 정답! ${esc(sn.fix)}</span> (성장 ×1.5)` : `<span class="neg">✘ 아쉽다.</span> 정답은 ${sn.bug + 1}번 줄 — ${esc(sn.fix)}`;
        printTerm(sn.out, () => finish(right ? 1.5 : 1, right ? '버그를 바로 찾아냈다' : '', right ? 'good' : 'bad'));
      };
    });
  }

  // 배포 타이밍
  if (game === 'deploy') {
    renderLines(sn.lines.length, null);
    const zone = m.querySelector('#dwz');
    const mark = m.querySelector('#dwm');
    const zw = 16;
    const zx = 20 + Math.random() * (80 - zw - 20);
    zone.style.left = `${zx}%`; zone.style.width = `${zw}%`;
    let pos = 0;
    let dir = 1;
    const v = 1.1;
    const tick = () => { pos += dir * v; if (pos >= 100) { pos = 100; dir = -1; } if (pos <= 0) { pos = 0; dir = 1; } mark.style.left = `${pos}%`; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    const fire = () => {
      if (done || mark.dataset.fired) return;
      mark.dataset.fired = '1';
      cancelAnimationFrame(raf);
      const hit = pos >= zx && pos <= zx + zw;
      SFX.play('whoosh');
      m.querySelector('#dwh').innerHTML = hit ? '<span class="okc">✔ 완벽한 타이밍! 무중단 배포 성공</span> (성장 ×1.5)' : '<span class="neg">✘ 트래픽 피크에 배포했다. 롤백 후 재배포</span>';
      printTerm(hit ? [...sn.out, '✓ health check passed', '✓ 0 errors in 5m'] : [...sn.out, '✗ error rate 12%', '↩ rollback...', '✓ redeployed'], () => finish(hit ? 1.5 : 0.8, hit ? '완벽한 타이밍에 배포했다' : '롤백 후 겨우 재배포했다', hit ? 'good' : 'bad'));
    };
    m.querySelector('#dwgo').onclick = fire;
    var onKey = (e) => { if (e.code === 'Space') { e.preventDefault(); fire(); } };
    document.addEventListener('keydown', onKey);
  }

  // 코드 자동 작성
  if (game === 'watch') {
    let li = 0;
    let ci = 0;
    const type = () => {
      if (li >= sn.lines.length) { renderLines(li, null); m.querySelector('#dwh').textContent = '빌드·테스트 실행 중…'; printTerm(sn.out, () => finish(1, '', 'good')); return; }
      const line = sn.lines[li];
      ci += Math.max(2, Math.round(2 * fast));
      if (ci >= line.length) { li++; ci = 0; renderLines(li, ''); later(type, 60 / fast); return; }
      renderLines(li, line.slice(0, ci));
      SFX.play('type');
      later(type, 16 / fast);
    };
    type();
  }
  if (typeof onKey === 'undefined') var onKey = () => {};

  m.querySelector('#dwskip').onclick = () => {
    if (done) return;
    stopAll();
    renderLines(sn.lines.length, null);
    term.innerHTML = sn.out.map((x) => `<div>${esc(x)}</div>`).join('');
    finish(1, '', null);
  };
}

// ── 지원 절차 ──
const STEPS = ['서류', '코딩테스트', '면접', '처우 협의'];
function stepBar(cur) {
  return `<div class="mono dim" style="font-size:12px;margin-bottom:10px">${STEPS.map((s, i) => (i === cur ? `<b class="okc">[${s}]</b>` : i < cur ? `<span class="faint">${s} ✓</span>` : `<span class="faint">${s}</span>`)).join(' → ')}</div>`;
}

function applyModal(flash = '') {
  const a = S.app;
  if (!a) return afterResolve();
  const T = a.type ? E.typeOf(a.type) : null;
  const title = a.company ? `${a.company.name} 지원` : S.mode === 'employed' ? '이직 지원' : '회사에 지원하기';
  if (a.stage === 'pick') {
    const types = E.appTypes(S);
    const m = openModal(`${header(title)}<div class="mb">
      <div class="dim" style="margin-bottom:10px">회사 종류마다 서류 통과 가능성이 표시된다. 회사 이름은 지원할 때 정해진다.</div>
      <div class="types">${types.map((t) => `<button class="type-card" data-t="${t.id}"><span class="p">${likelyTag(t.chance, '서류')}</span><b>${esc(t.name)}</b><small>첫 연봉 ${t.salary[0].toLocaleString()}~${t.salary[1].toLocaleString()}만 · 기준 실력 ${t.req}</small><small>${esc(t.desc)}</small></button>`).join('')}</div>
      </div><div class="mf row"><button class="btn" id="x">취소</button></div>`, { wide: true, flow: 'apply' });
    m.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { E.appChooseType(S, b.dataset.t); applyModal(); }; });
    m.querySelector('#x').onclick = () => { E.appAbort(S); afterResolve(); };
    return;
  }
  const co = `<div style="margin-bottom:10px"><b>${esc(a.company.name)}</b> <span class="dim">· ${esc(T.name)}</span><div class="faint" style="font-size:12px">${esc(T.desc)}</div></div>`;
  if (a.stage === 'doc') {
    const m = openModal(`${header(title)}<div class="mb">${stepBar(0)}${co}
      <div>서류 통과 가능성 <span class="big">${likelyTag(a.docChance, '')}</span></div></div>
      <div class="mf row"><button class="btn" id="x">지원 안 함</button><button class="btn primary" id="go">지원서 제출</button></div>`, { flow: 'apply' });
    m.querySelector('#go').onclick = () => { const ok = E.appDoc(S); if (ok) FX.flash('good'); else { FX.shake('small'); FX.flash('bad'); } applyModal(ok ? '<div class="okc mono">✔ 서류 합격 메일이 왔다</div>' : ''); };
    m.querySelector('#x').onclick = () => { E.closeApp(S); afterResolve(); };
    return;
  }
  if (a.stage === 'coding') {
    const m = openModal(`${header(title)}<div class="mb">${stepBar(1)}${co}${flash}
      <div class="dim">알고리즘 4문제, 제한 시간 120분. 테스트 케이스 10개.</div><div style="margin-top:6px">${hintTag('알고리즘')}${likelyTag(E.codingChance(S, a.type), '통과 가능성')}</div>
      <div class="cases">${Array.from({ length: 10 }, (_, i) => `<div class="case" id="tc${i}">#${i + 1}</div>`).join('')}</div>
      <div id="cres"></div></div>
      <div class="mf row" id="cf"><button class="btn primary" id="go">코딩테스트 시작</button></div>`, { flow: 'apply' });
    m.querySelector('#go').onclick = async () => {
      m.querySelector('#cf').innerHTML = '<span class="dim mono">채점 중…</span>';
      const res = E.appCoding(S);
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 140));
        const el = m.querySelector(`#tc${i}`);
        if (!el) return;
        el.classList.add(res.cases[i] ? 'ok' : 'bad');
        el.textContent = res.cases[i] ? `#${i + 1} ✔` : `#${i + 1} ✘`;
      }
      const passed = res.cases.filter(Boolean).length;
      if (res.pass) { FX.flash('good'); } else { FX.shake('small'); FX.flash('bad'); }
      m.querySelector('#cres').innerHTML = res.pass ? `<div class="okc mono">✔ ${passed}/10 통과 — 면접 일정이 잡혔다</div>` : `<div class="badc mono">✘ ${passed}/10 — 아쉽게 탈락</div>`;
      m.querySelector('#cf').innerHTML = '<button class="btn primary" id="nx">다음</button>';
      m.querySelector('#nx').onclick = () => applyModal();
    };
    return;
  }
  if (a.stage === 'interview') {
    const q = E.EV[a.q];
    const m = openModal(`${header(title)}<div class="mb">${stepBar(2)}${co}${flash}
      <div class="dim mono" style="font-size:12px">면접관이 묻는다</div><div style="font-size:15px;margin-top:4px">${esc(q.text)}</div></div>
      <div class="mf">${q.choices.map((c, i) => { const w = c.why ? c.why(S) : []; return `<button class="choice" data-c="${i}"><span>${NUM[i]} ${esc(c.label)}${w.length ? `<span class="why">↳ ${w.map(esc).join(' · ')}</span>` : ''}</span><span class="pct">${hintTag(c.hint)}</span></button>`; }).join('')}</div>`, { flow: 'apply' });
    m.querySelectorAll('[data-c]').forEach((b) => {
      b.onclick = () => {
        const r = E.appInterview(S, +b.dataset.c);
        if (r.pass) FX.confetti(120); else { FX.shake('small'); FX.flash('bad'); }
        applyModal(r.pass ? '<div class="okc mono">✔ 최종 합격!</div>' : '');
      };
    });
    return;
  }
  if (a.stage === 'offer') {
    const emp = S.mode === 'employed';
    const note = a.negotiated === 'up' ? '<div class="okc mono">✔ 협상 성공: +10%</div>' : a.negotiated === 'same' ? '<div class="dim mono">"그 금액은 어렵습니다." 처음 제시액 그대로다.</div>' : '';
    const m = openModal(`${header(title)}<div class="mb">${stepBar(3)}${co}${flash}${note}
      <div>제시 연봉 <span class="big okc">${won(a.offer.salary)}</span> <span class="dim">· ${RANKS[a.offer.rank].name}</span></div>
      ${emp ? `<div class="dim" style="font-size:12.5px;margin-top:6px">현재 연봉 ${won(S.salary)}. 거절하면 이 오퍼를 6개월간 연봉협상 카드로 쓸 수 있다.</div>` : ''}
      ${!a.negotiated ? `<div class="dim" style="font-size:12.5px;margin-top:6px">더 부르면 연봉이 오를 수도 있지만, 오퍼가 취소될 위험도 있다. ${likelyTag(E.negotiateChance(S), '협상 성공')} ${hintTag('소통')}</div>` : ''}
      </div>
      <div class="mf row">
        <button class="btn" id="no">${emp ? '보류 (협상 카드로)' : '거절'}</button>
        ${!a.negotiated ? '<button class="btn" id="ask">더 부른다</button>' : ''}
        <button class="btn primary" id="yes">수락</button>
      </div>`, { flow: 'apply' });
    m.querySelector('#yes').onclick = () => { E.appAccept(S); afterResolve(); };
    m.querySelector('#no').onclick = () => { E.appDecline(S); afterResolve(); };
    const ask = m.querySelector('#ask');
    if (ask) ask.onclick = () => { E.appNegotiate(S); applyModal(); };
    return;
  }
  // fail
  const m = openModal(`${header(title)}<div class="mb">${co}${flash}<div class="badc big" style="font-size:18px">✘ ${esc(a.failMsg || '불합격')}</div>
    <div class="dim" style="margin-top:6px">${pick(['다음 달에 다시 지원할 수 있다.', '"귀하의 역량은 훌륭하나…" 로 시작하는 메일이었다.', '포트폴리오를 조금 더 다듬어 보자.'])}</div></div>
    <div class="mf row"><button class="btn primary" id="ok">닫기</button></div>`, { flow: 'apply' });
  m.querySelector('#ok').onclick = () => { E.closeApp(S); afterResolve(); };
}

// ── 창업 설정 ──
function foundModal() {
  const range = E.foundCapitalRange(S);
  const cofs = cofounderOptions(S);
  const fromSide = S.pending.opts && S.pending.opts.fromSide;
  const cfg = { sector: SECTORS[0].id, capital: Math.round((range.min + Math.min(range.max, range.min * 3)) / 2 / 100) * 100, cofounder: 'solo', ceoPay: 200, name: E.companyName(S), logo: '🚀' };
  cfg.capital = Math.min(range.max, Math.max(range.min, cfg.capital));
  const draw = () => {
    const m = openModal(`${header(fromSide ? '사이드 프로젝트로 창업' : '회사 세우기')}<div class="mb">
      <div class="form-row"><label>회사 이름 <span class="faint">— 직접 지어 보자</span></label>
        <div class="name-row"><span class="logo-prev">${esc(cfg.logo)}</span><input class="text-input big" id="cn" maxlength="14" value="${esc(cfg.name)}" placeholder="회사 이름" /><button class="btn" id="dice" title="다른 이름 추천">🎲</button></div></div>
      <div class="form-row"><label>로고</label><div class="logo-pick">${LOGOS.map((l) => `<button data-logo="${l}" class="${cfg.logo === l ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div class="form-row"><label>사업 분야</label><div class="opt-grid">${SECTORS.map((x) => `<button class="opt ${cfg.sector === x.id ? 'on' : ''}" data-s="${x.id}">${esc(x.name)}<small>${esc(x.desc)}</small></button>`).join('')}</div></div>
      <div class="form-row"><label>초기 자본금: <b class="okc">${won(cfg.capital)}</b> <span class="faint">(보유 ${won(S.assets)})</span></label>
        <input type="range" id="cap" min="${range.min}" max="${range.max}" step="100" value="${cfg.capital}" ${range.max <= range.min ? 'disabled' : ''} /></div>
      <div class="form-row"><label>공동창업자</label><div class="opt-grid">${cofs.map((c) => `<button class="opt ${cfg.cofounder === c.id ? 'on' : ''}" data-co="${c.id}" ${c.ok ? '' : 'disabled'}>${esc(c.name)}<small>${esc(c.desc)}</small></button>`).join('')}</div></div>
      <div class="form-row"><label>대표 월급</label><div class="pay-row"><div class="speed" style="display:inline-flex">${[0, 200, 400, 1000].map((v) => `<button data-p="${v}" class="${cfg.ceoPay === v ? 'on' : ''}">${v}만</button>`).join('')}</div>
        <input type="number" class="text-input pay-input" id="pay-in" min="0" max="5000" step="1" value="${cfg.ceoPay}" /> <span class="faint">만원 / 월</span></div>
        <div class="faint" style="font-size:11.5px;margin-top:4px">0이면 개인 자산과 멘탈이 깎이지만 런웨이가 늘어난다.</div></div>
      ${S.mode === 'employed' ? `<div class="badc" style="font-size:12.5px">⚠ ${esc(S.company.name)}에서 퇴사한다.</div>` : ''}
      </div><div class="mf row"><button class="btn" id="x">취소</button><button class="btn primary" id="go">법인 설립</button></div>`, { wide: true, flow: 'found' });
    // 버튼을 눌러도 창을 다시 그리지 않고 선택 표시만 바꾼다 (다시 그리면 화면이 깜빡이고 스크롤이 튄다)
    const pick = (attr, val) => m.querySelectorAll(`[${attr}]`).forEach((b) => b.classList.toggle('on', b.getAttribute(attr) === String(val)));
    const nameIn = m.querySelector('#cn');
    const payIn = m.querySelector('#pay-in');
    nameIn.oninput = (e) => { cfg.name = e.target.value; };
    m.querySelector('#dice').onclick = () => { cfg.name = E.companyName(S); nameIn.value = cfg.name; };
    m.querySelectorAll('[data-logo]').forEach((b) => { b.onclick = () => { cfg.logo = b.dataset.logo; pick('data-logo', cfg.logo); m.querySelector('.logo-prev').textContent = cfg.logo; }; });
    m.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { cfg.sector = b.dataset.s; pick('data-s', cfg.sector); }; });
    m.querySelectorAll('[data-co]').forEach((b) => { b.onclick = () => { cfg.cofounder = b.dataset.co; pick('data-co', cfg.cofounder); }; });
    m.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { cfg.ceoPay = +b.dataset.p; pick('data-p', cfg.ceoPay); payIn.value = cfg.ceoPay; }; });
    payIn.oninput = () => { cfg.ceoPay = Math.round(Math.min(5000, Math.max(0, +payIn.value || 0))); m.querySelectorAll('[data-p]').forEach((b) => b.classList.toggle('on', +b.dataset.p === cfg.ceoPay)); };
    payIn.onchange = () => { payIn.value = cfg.ceoPay; };
    const cap = m.querySelector('#cap');
    cap.oninput = () => { cfg.capital = +cap.value; m.querySelector('label b').textContent = won(cfg.capital); };
    m.querySelector('#x').onclick = () => { E.foundCancel(S); afterResolve(); };
    m.querySelector('#go').onclick = () => {
      E.foundStart(S, { ...cfg, name: cfg.name.trim() || E.companyName(S) });
      afterResolve();
      if (S.mode === 'ceo') {
        FX.flash('good'); FX.confetti(120); FX.shake('small'); SFX.play('fanfare'); FX.banner(`${S.startup.logo} ${S.startup.name}`, 'FOUNDED', 'good');
        toast(`${S.startup.logo} ${S.startup.name} 법인 설립!`);
        if (modalOpen) wantHQ = 'strategy'; else openHQ('strategy', true);
      }
    };
  };
  draw();
}

// ── 회사 경영실 (대표 전용 창) ──
let hqTab = 'dash';
let wantHQ = null;
function openHQ(tab = hqTab, first = false) {
  if (!S || S.mode !== 'ceo' || !S.startup) return;
  if (modalOpen) return; // 선택지가 떠 있으면 먼저 처리한다
  hqTab = tab;
  // 창은 한 번만 열고, 이후에는 안쪽 내용만 바꾼다 (다시 열면 등장 애니메이션 때문에 깜빡인다)
  const m = openModal('', { top: true, cls: 'hq-modal', onClose: closeTop });
  const draw = (msg = '', kind = '') => {
    m.innerHTML = `<div class="hq">${first ? `<div class="hq-welcome">🎉 ${esc(S.startup.name)} 법인 설립! 먼저 <b>경영 방침</b>을 2개 고르고, <b>인력</b> 탭에서 첫 팀원을 뽑아 보자.</div>` : ''}${hqHTML(S, hqTab, focusPreviewText)}</div>`;
    const y = draw.y || 0;
    const body = m.querySelector('.hq-body');
    if (body) body.scrollTop = y;
    m.querySelector('#hqx').onclick = closeTop;
    m.querySelectorAll('[data-hqt]').forEach((b) => { b.onclick = () => { hqTab = b.dataset.hqt; draw.y = 0; first = false; draw(); }; });
    m.querySelectorAll('[data-cf]').forEach((b) => {
      b.onclick = () => {
        const id = b.dataset.cf;
        let f = S.focus.slice();
        if (f.includes(id)) f = f.filter((x) => x !== id);
        else {
          const co = f.filter((x) => !E.PERSONAL_FOCUS.includes(x));
          if (co.length >= CEO_FOCUS_MAX) f = f.filter((x) => x !== co[0]);
          f.push(id);
        }
        E.setFocus(S, f);
        save(); draw.y = body ? body.scrollTop : 0; draw();
      };
    });
    m.querySelector('#hqren').onclick = () => { const r = m.querySelector('#hqrn'); r.hidden = !r.hidden; if (!r.hidden) m.querySelector('#hqn').focus(); };
    let pickLogo = S.startup.logo;
    m.querySelectorAll('[data-lg]').forEach((b) => { b.onclick = () => { pickLogo = b.dataset.lg; m.querySelectorAll('[data-lg]').forEach((x) => x.classList.toggle('on', x === b)); }; });
    m.querySelector('#hqsave').onclick = () => {
      const n = m.querySelector('#hqn').value.trim().slice(0, 14);
      const old = S.startup.name;
      if (n && n !== old) { S.startup.name = n; E.logNote(S, `사명 변경: ${old} → ${n}`); }
      S.startup.logo = pickLogo;
      save(); draw(); toast(`${S.startup.logo} ${S.startup.name}`);
    };
    bindHQ(m, S, (note = '', fx = '') => {
      save();
      if (S.mode !== 'ceo' || !S.startup) { closeTop(); render(); if (note) toast(note); return; }
      draw.y = body ? body.scrollTop : 0;
      draw();
      if (note) toast(note);
      if (fx === 'good') { FX.flash('good'); FX.confetti(40); SFX.play('hire'); } else if (fx === 'money') { FX.flash('good'); SFX.play('coin'); FX.coinBurst(m.querySelector('.hq-kpi') || document.body, 12); } else if (fx === 'bad') { FX.shake('small'); SFX.play('bad'); }
    });
    if (msg) toast(msg);
  };
  draw();
}

// ── 대나무숲 ──
function openBamboo() {
  const posts = E.bambooPosts(S, 10);
  const close = closeTop;
  const m = openModal(`${header('🎋 대나무숲', '익명 직장인 커뮤니티')}<div class="mb"><div class="bamboo-list">${posts.map((t) => `<div><span class="n">${randInt(1, 59)}분 전</span><span>${esc(t)}</span><span class="c">[${randInt(0, 180)}]</span></div>`).join('')}</div></div>
    <div class="mf row"><button class="btn" id="ok">닫기</button></div>`, { onClose: close, top: true });
  m.querySelector('#ok').onclick = close;
}

// ── 설정 ──
// 업적 목록 (게임 중에는 위에 겹쳐 띄우고 게임을 멈춘다)
function openAchievements(filter = 'all') {
  const inGame = !!(S && document.getElementById('top'));
  const close = inGame ? closeTop : closeModal;
  const m = openModal(`${header('🏅 업적', 'achievements')}<div class="mb ach-wrap">${achListHTML(filter, (S && S.achGot) || [])}</div><div class="mf row"><button class="btn" id="x">닫기</button></div>`, { wide: true, onClose: close, top: inGame });
  m.querySelector('#x').onclick = close;
  m.querySelectorAll('[data-acat]').forEach((b) => { b.onclick = () => { m.querySelector('.ach-wrap').innerHTML = achListHTML(b.dataset.acat, (S && S.achGot) || []); rebind(); }; });
  function rebind() { m.querySelectorAll('[data-acat]').forEach((b) => { b.onclick = () => { m.querySelector('.ach-wrap').innerHTML = achListHTML(b.dataset.acat, (S && S.achGot) || []); rebind(); }; }); }
}

function openSettings() {
  const close = closeTop;
  const m = openModal(`${header('설정', 'settings.json')}<div class="mb">
    <div class="kv"><span>단축키</span><b>Space 일시정지 · 1/2/4 배속</b></div>
    <div class="kv"><span>저장</span><b>매달 자동 저장 (이 브라우저)</b></div>
    <div class="kv"><span>글자 크기</span><b><span class="seg" id="fsz">${[['m', '보통'], ['l', '크게'], ['xl', '아주 크게']].map(([k, l]) => `<button data-fs="${k}" class="${(pref.font || 'l') === k ? 'on' : ''}">${l}</button>`).join('')}</span></b></div>
    <div class="kv"><span>화면 효과 (흔들림·꽃가루)</span><b><button class="mini" id="fxt">${pref.fx !== false ? '켜짐' : '꺼짐'}</button></b></div>
    <div class="kv"><span>효과음</span><b><button class="mini" id="sfxt">${pref.sound !== false ? '켜짐' : '꺼짐'}</button> <input type="range" id="vol" min="0" max="1" step="0.05" value="${pref.vol ?? 0.5}" style="width:110px;vertical-align:middle" /></b></div>
    <div class="kv"><span>시작 연도</span><b>${START_YEAR}년</b></div>
    <div style="margin-top:14px" class="actions">
      ${S && S.ext && !S.ending ? '<button class="btn primary" id="wrapup">🏁 그만하고 결산하기<small>지금까지의 삶을 엔딩으로 정리하고 결과 카드를 본다</small></button>' : ''}
      <button class="btn" id="restart">새로 시작하기<small>지금 판은 사라진다</small></button>
      <button class="btn danger" id="wipe">지난 기록 모두 지우기</button>
    </div></div>
    <div class="mf row"><button class="btn primary" id="ok">닫기</button></div>`, { onClose: close, top: true });
  m.querySelector('#ok').onclick = close;
  m.querySelectorAll('[data-fs]').forEach((b) => { b.onclick = () => { pref.font = b.dataset.fs; saveJSON(PREF, pref); applyFont(); m.querySelectorAll('[data-fs]').forEach((x) => x.classList.toggle('on', x === b)); }; });
  m.querySelector('#sfxt').onclick = (e) => { pref.sound = pref.sound === false; saveJSON(PREF, pref); SFX.setSound(pref.sound); e.target.textContent = pref.sound ? '켜짐' : '꺼짐'; SFX.play('good'); };
  m.querySelector('#vol').onchange = (e) => { pref.vol = +e.target.value; saveJSON(PREF, pref); SFX.setVolume(pref.vol); SFX.play('coin'); };
  m.querySelector('#fxt').onclick = (e) => { pref.fx = pref.fx === false; saveJSON(PREF, pref); FX.setFx(pref.fx); e.target.textContent = pref.fx ? '켜짐' : '꺼짐'; if (pref.fx) FX.flash('good'); };
  const wb = m.querySelector('#wrapup');
  if (wb) wb.onclick = () => {
    if (!wb.dataset.sure) { wb.dataset.sure = '1'; wb.innerHTML = '정말 여기서 끝낼까요? 한 번 더 누르면 결산합니다'; return; }
    if (!E.wrapUp(S)) return;
    closeTop();
    finish();
  };
  m.querySelector('#restart').onclick = () => {
    const b = m.querySelector('#restart');
    if (b.dataset.sure) { localStorage.removeItem(SAVE); closeTop(); closeModal(); showStart(); return; }
    b.dataset.sure = '1'; b.innerHTML = '정말 새로 시작할까요? 한 번 더 누르면 시작 화면으로';
  };
  m.querySelector('#wipe').onclick = () => {
    const b = m.querySelector('#wipe');
    if (b.dataset.sure) { localStorage.removeItem(HIST); b.textContent = '지웠습니다'; b.disabled = true; return; }
    b.dataset.sure = '1'; b.textContent = '한 번 더 누르면 지웁니다';
  };
}

// ───────────────────── 엔딩 ─────────────────────
function finish() {
  FX.danger(0);
  if (S.ending === 'end_death') { SFX.play('farewell'); FX.banner(`향년 ${S.age}세`, 'REST IN PEACE', 'calm'); }
  else if (['end_burnout', 'end_bankrupt', 'end_health', 'end_other', 'end_startup_fail'].includes(S.ending)) { FX.shake('big'); FX.flash('bad'); SFX.play('gameover'); } else { FX.confetti(160); SFX.play('fanfare'); }
  stopLoop();
  closeModal();
  render();
  const r = S.result;
  const hist = loadJSON(HIST, []);
  if (!S.recorded) {
    hist.unshift(r);
    saveJSON(HIST, hist.slice(0, 30));
    S.recorded = true;
  }
  // 이어 살 수 있는 엔딩이면 세이브를 남겨 둔다 (시작 화면에서 계속 살아가기)
  if (S.ending !== 'end_death' && !S.ext) { try { localStorage.setItem(SAVE, E.serialize(S)); } catch { /* 저장 공간 부족 */ } } else localStorage.removeItem(SAVE);
  CLOUD.deleteSave();
  const E2 = ENDINGS[S.ending];
  const canGoOn = E.canContinue(S);
  const m = openModal(`${header(`엔딩: ${E2.name}`)}<div class="mb"><div class="mono"><span class="tag ${E2.tag}">${E2.tag}:</span> ${esc(E2.log)}</div>
    <div class="dim" style="margin-top:8px">만 ${S.age}세, ${E.dateStr(S)}. 커리어 로그를 마저 보거나 결과 카드를 확인하세요.</div>
    ${(S.achGot || []).length ? `<div class="end-ach"><h4>🏅 이번 생에 새로 달성한 업적 ${S.achGot.length}개</h4><div>${S.achGot.map((id) => ACH_BY_ID[id]).filter(Boolean).map((a) => `<span class="end-ach-i t${a.tier}" title="${esc(a.desc)}">${a.icon} ${esc(a.name)}</span>`).join('')}</div></div>` : ''}</div>
    ${canGoOn ? `<div class="go-on"><b>🌅 이야기는 계속될 수 있다</b><span>${S.age >= 55 && S.mode === 'ceo' && S.startup ? `은퇴하지 않고 ${esc(S.startup.name)}를 계속 경영한다. 원할 때 경영실에서 물러날 수 있고, 나이가 들수록 건강이 줄어든다.` : '처음부터 다시 일자리를 찾는다. 60세가 되면 은퇴하며 이야기가 끝난다.'} 지금 결과는 기록에 남는다.</span></div>` : ''}
    <div class="mf row"><button class="btn" id="stay">로그 보기</button><button class="btn" id="card">결과 카드 보기</button>${canGoOn ? '<button class="btn primary" id="goon">🌅 계속 살아가기</button>' : ''}</div>`);
  const goon = m.querySelector('#goon');
  if (goon) goon.onclick = () => {
    if (!E.continueLife(S)) return;
    closeModal();
    save();
    SFX.play('levelup');
    FX.banner(S.mode === 'ceo' ? '계속 경영' : '다시 시작', 'TO BE CONTINUED', 'good');
    render();
    schedule();
  };
  m.querySelector('#card').onclick = () => { closeModal(); showResult(r, { log: S.log }); };
  m.querySelector('#stay').onclick = () => {
    closeModal();
    const right = document.getElementById('right');
    right.insertAdjacentHTML('afterbegin', '<div class="section"><button class="btn primary" id="card2">🏁 결과 카드 보기</button></div>');
    document.getElementById('card2').onclick = () => showResult(r, { log: S.log });
  };
}

function showResult(r, { log = null, shared = false, fromHistory = false } = {}) {
  stopLoop();
  // 방금 끝난 판이면 결과 화면에서도 이어 살 수 있다
  const canGoOnHere = !shared && !fromHistory && S && S.result === r && E.canContinue(S);
  closeModal();
  $app.innerHTML = `<div class="result-wrap">
    ${shared ? '<div class="mono dim">누군가의 개발자 인생이 공유됐습니다</div>' : ''}
    ${cardHTML(r)}
    ${r.titles && r.titles.length > 1 ? `<div class="titles-all">획득한 칭호: ${r.titles.map(esc).join(' · ')}</div>` : ''}
    <div class="result-actions">
      ${!shared && CLOUD.cloudEnabled() ? `<button class="btn primary" id="hofsub" ${r.hallId ? 'disabled' : ''}>${r.hallId ? '🏆 명예의 전당 등록됨' : '🏆 명예의 전당에 올리기'}</button>` : ''}
      ${CLOUD.cloudEnabled() ? '<button class="btn" id="hofview">순위 보기</button>' : ''}
      ${shared ? '' : '<button class="btn" id="img">🖼 이미지로 저장</button><button class="btn" id="txt">📋 텍스트 복사</button><button class="btn" id="lnk">🔗 링크 복사</button>'}
      ${canGoOnHere ? '<button class="btn primary" id="goon2">🌅 계속 살아가기</button>' : ''}
      <button class="btn primary" id="again">${shared ? '나도 살아보기' : '다시 태어나기'}</button>
      ${fromHistory ? '<button class="btn" id="back">돌아가기</button>' : ''}
    </div>
    ${log ? `<details style="width:min(760px,100%)"><summary class="mono dim" style="cursor:pointer">$ git log --oneline (${log.length})</summary><div class="log" style="max-height:50vh;background:var(--panel);border:1px solid var(--line);border-radius:8px;margin-top:8px">${log.slice().reverse().map((l) => logLine(l, false)).join('')}</div></details>` : ''}
  </div>`;
  const g2 = document.getElementById('goon2');
  if (g2) g2.onclick = () => {
    if (!E.continueLife(S)) return;
    save();
    showGame();
    SFX.play('levelup');
    FX.banner(S.mode === 'ceo' ? '계속 경영' : '다시 시작', 'TO BE CONTINUED', 'good');
    schedule();
  };
  const again = document.getElementById('again');
  again.onclick = () => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); showStart(); };
  const back = document.getElementById('back');
  if (back) back.onclick = showStart;
  const hv = document.getElementById('hofview');
  if (hv) hv.onclick = () => openHall();
  const hs = document.getElementById('hofsub');
  if (hs) hs.onclick = async () => {
    hs.disabled = true;
    hs.textContent = '올리는 중…';
    const res = await CLOUD.submitHall(r);
    if (res.error) { hs.disabled = false; hs.textContent = '🏆 명예의 전당에 올리기'; toast('등록 실패: ' + res.error.message); return; }
    r.hallId = res.id;
    const hist = loadJSON(HIST, []);
    const h = hist.find((x) => x.name === r.name && x.endYear === r.endYear && x.commits === r.commits);
    if (h) { h.hallId = res.id; saveJSON(HIST, hist); }
    hs.textContent = `🏆 등록됨 · 최고 연봉 ${res.rank}위`;
    FX.confetti(100);
  };
  if (shared) return;
  document.getElementById('img').onclick = () => {
    const c = drawCard(r);
    c.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `개발자키우기_${r.name}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      toast('이미지를 저장했습니다');
    }, 'image/png');
  };
  document.getElementById('txt').onclick = async () => { toast((await copy(cardText(r))) ? '텍스트를 복사했습니다' : '복사에 실패했습니다'); };
  document.getElementById('lnk').onclick = async () => {
    const url = `${location.origin}${location.pathname}#r=${encodeResult(r)}`;
    toast((await copy(url)) ? '링크를 복사했습니다' : '복사에 실패했습니다');
  };
}

// ───────────────────── 클라우드·명예의 전당 ─────────────────────
function syncLabel() {
  if (!CLOUD.currentUser()) return '<span class="faint" title="로그인하면 클라우드에 저장된다">☁ 로컬 저장</span>';
  const st = CLOUD.syncStatus();
  return st === 'saving' ? '<span class="dim">☁ 저장 중…</span>' : st === 'error' ? '<span class="neg">☁ 저장 실패</span>' : '<span class="okc">☁ 클라우드 저장됨</span>';
}

async function renderCloudRow() {
  const row = document.getElementById('cloudrow');
  if (!row) return;
  if (!CLOUD.cloudEnabled()) { row.innerHTML = ''; return; }
  const u = CLOUD.currentUser();
  let cloudBtn = '';
  if (u) {
    const cs = await CLOUD.pullSave();
    if (!document.getElementById('cloudrow')) return;
    if (cs) cloudBtn = `<button class="btn" id="ccont">☁ 클라우드에서 이어하기 <small>${esc(cs.name)} · ${esc(cs.game_date)} · ${cs.age}세</small></button>`;
  }
  row.innerHTML = `
    <div class="cloud-acts">
      <button class="btn" id="hof2">🏆 명예의 전당</button>
    </div>
    ${cloudBtn}`;
  // 로그인·로그아웃은 터미널 창 오른쪽 위에
  const acct = document.getElementById('acct');
  if (acct) acct.innerHTML = u ? `<span class="cloud-user" title="클라우드 세이브 켜짐">☁ ${esc(u.email || '로그인됨')}</span><button class="mini" id="logout">로그아웃</button>` : '<button class="mini" id="login" title="로그인하면 클라우드에 세이브된다">☁ 로그인</button>';
  document.getElementById('hof2').onclick = () => openHall();
  const li = document.getElementById('login');
  if (li) li.onclick = openLogin;
  const lo = document.getElementById('logout');
  if (lo) lo.onclick = async () => { await CLOUD.signOut(); renderCloudRow(); toast('로그아웃했습니다'); };
  const cc = document.getElementById('ccont');
  if (cc) cc.onclick = async () => {
    const cs = await CLOUD.pullSave();
    if (!cs) return toast('클라우드 세이브가 없습니다');
    try { S = E.deserialize(cs.data); } catch { return toast('세이브를 읽을 수 없습니다'); }
    showGame();
  };
}

function openLogin() {
  const close = closeTop;
  const m = openModal(`${header('☁ 로그인', '클라우드 세이브')}<div class="mb">
    <div class="dim" style="font-size:13px;margin-bottom:12px">로그인하면 진행 중인 판이 클라우드에 저장되어 다른 기기에서도 이어할 수 있어요.</div>
    <div class="form-row"><label>이메일로 로그인 링크 받기</label>
      <div class="name-row"><input class="text-input" id="em" type="email" placeholder="you@example.com" /><button class="btn primary" id="send">링크 보내기</button></div></div>
    <div id="lmsg" class="dim" style="font-size:12.5px"></div>
    <div style="margin-top:10px"><button class="btn" id="gg" style="width:100%">Google로 로그인</button></div>
    </div><div class="mf row"><button class="btn" id="x">닫기</button></div>`, { onClose: close, top: true });
  m.querySelector('#x').onclick = close;
  m.querySelector('#send').onclick = async () => {
    const em = m.querySelector('#em').value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) { m.querySelector('#lmsg').textContent = '이메일 주소를 확인해 주세요.'; return; }
    m.querySelector('#send').disabled = true;
    const { error } = await CLOUD.signInEmail(em);
    m.querySelector('#lmsg').innerHTML = error ? `<span class="neg">${esc(error.message)}</span>` : '<span class="okc">메일함에서 로그인 링크를 눌러 주세요. 이 창으로 돌아오면 로그인돼 있어요.</span>';
    m.querySelector('#send').disabled = false;
  };
  m.querySelector('#gg').onclick = async () => {
    const { error } = await CLOUD.signInGoogle();
    if (error) m.querySelector('#lmsg').innerHTML = `<span class="neg">${esc(error.message)}</span>`;
  };
}

const HALL_VAL = {
  max_salary: (r) => won(r.max_salary),
  net_worth: (r) => won(r.net_worth),
  max_valuation: (r) => (r.max_valuation ? won(r.max_valuation) : '-'),
  commits: (r) => `${r.commits.toLocaleString()}개`,
  created_at: (r) => new Date(r.created_at).toLocaleDateString('ko-KR'),
};

async function openHall(sort = 'max_salary') {
  const close = closeTop;
  const m = openModal(`${header('🏆 명예의 전당', '모든 플레이어의 엔딩')}<div class="mb">
    <div class="seg" id="hsort">${Object.entries(CLOUD.HALL_SORTS).map(([k, l]) => `<button data-s="${k}" class="${k === sort ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="hlist" class="hall"><div class="faint" style="padding:20px 0">불러오는 중…</div></div>
    </div><div class="mf row"><button class="btn" id="x">닫기</button></div>`, { wide: true, onClose: close, top: true });
  m.querySelector('#x').onclick = close;
  m.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => openHall(b.dataset.s); });
  const { data, error } = await CLOUD.fetchHall(sort);
  const list = m.querySelector('#hlist');
  if (!list) return;
  if (error) { list.innerHTML = `<div class="neg" style="padding:16px 0">불러오지 못했습니다: ${esc(error.message)}</div>`; return; }
  if (!data.length) { list.innerHTML = '<div class="faint" style="padding:16px 0">아직 아무도 없어요. 첫 번째 주인공이 되어 보세요.</div>'; return; }
  const me = CLOUD.currentUser();
  list.innerHTML = data.map((r, i) => `<button class="hall-row ${i < 3 ? 'top' + (i + 1) : ''}" data-i="${i}">
    <span class="rk">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</span>
    <span class="nm"><b>${esc(r.name)}</b><small>${esc(r.origin || '')} · ${esc(r.field || '')} · ${r.end_age ?? ''}세</small></span>
    <span class="en"><span>${esc(r.ending_name || '')}</span><small>${esc(r.title || '')}</small></span>
    <span class="val">${HALL_VAL[sort](r)}</span>
  </button>`).join('');
  list.querySelectorAll('[data-i]').forEach((b) => {
    b.onclick = () => {
      const r = data[+b.dataset.i].result;
      const mm = openModal(`${header('🏆 ' + (r.name || ''), r.endingName || '')}<div class="mb" style="display:flex;justify-content:center">${cardHTML(r)}</div>
        <div class="mf row"><button class="btn" id="hb">← 순위로</button><button class="btn" id="hx">닫기</button></div>`, { onClose: close, top: true });
      mm.querySelector('#hb').onclick = () => openHall(sort);
      mm.querySelector('#hx').onclick = close;
    };
  });
  void me;
}

// ───────────────────── 부팅 ─────────────────────
function boot() {
  CLOUD.initCloud().then(() => { if (!S) renderCloudRow(); });
  CLOUD.onAuth(() => { if (!S) renderCloudRow(); else renderTop(); });
  CLOUD.onSync(() => { const el = document.getElementById('sync'); if (el) el.innerHTML = syncLabel(); });
  addEventListener('beforeunload', () => { CLOUD.flushSave(); });
  const m = location.hash.match(/^#r=(.+)$/);
  if (m) {
    const r = decodeResult(m[1]);
    if (r) { showResult(r, { shared: true }); return; }
  }
  showStart();
}
boot();
