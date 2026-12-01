// 대표 모드 전용 화면: 회사 경영 탭, 회사 자산(재무) 탭
import * as E from './engine.js';
import { won } from './rules.js';
import { CEO_FOCUS_MAX } from './data/config.js';
import { stageName, runway, burnOf, revenueOf, sectorOf } from './startup.js';
import { costsOf } from './core.js';
import * as SK from './stock.js';

const CO = E.CO;
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// 검증한 차트 색 (어두운 배경 #161b22 기준, validate_palette.js 통과)
const C_BLUE = '#338ced';
const C_ORANGE = '#e76624';
const C_RED = '#eb6263';

function likely(p) {
  if (p >= 0.85) return ['매우 높음', 'lk5'];
  if (p >= 0.65) return ['높음', 'lk4'];
  if (p >= 0.45) return ['보통', 'lk3'];
  if (p >= 0.25) return ['낮음', 'lk2'];
  return ['매우 낮음', 'lk1'];
}
const SKILL_KO = { coding: '코딩', design: '설계', comm: '소통' };

// ───────────── 회사 경영실 (대표 전용 창) ─────────────
export const HQ_TABS = [['dash', '📊 대시보드'], ['strategy', '🧭 경영 방침'], ['people', '👥 인력'], ['ops', '📋 정책·프로젝트'], ['funds', '🏦 자금']];
export const LOGOS = ['🚀', '🦄', '🐙', '🔥', '⚡', '🌱', '🧩', '🛰', '🐳', '🍀', '💎', '🦊'];

export function hqHTML(S, tab, fxText) {
  const U = S.startup;
  const rev = revenueOf(S);
  const burn = burnOf(S);
  const head = `<div class="hq-head">
    <span class="hq-logo">${esc(U.logo || '🚀')}</span>
    <div class="hq-name"><b>${esc(U.name)}</b><button class="mini" id="hqren">이름·로고 변경</button>
      <small>${esc(sectorOf(U).name)} · ${stageName(U)} · 제품 v${U.version || 1} · 팀 ${U.team}명 · 사용자 ${U.users.toLocaleString()}명</small></div>
    <span class="spacer"></span>
    <div class="hq-kpi"><span>월 매출</span><b>${won(rev)}</b></div>
    <div class="hq-kpi"><span>월 순이익</span><b class="${rev - burn >= 0 ? 'pos' : 'neg'}">${rev - burn >= 0 ? '+' : ''}${won(rev - burn)}</b></div>
    <div class="hq-kpi"><span>현금</span><b class="${U.cash < 0 ? 'neg' : ''}">${won(U.cash)}</b></div>
    <button class="btn" id="hqx">닫고 계속 ▸</button>
  </div>
  <div class="hq-rename" id="hqrn" hidden><input class="text-input big" id="hqn" maxlength="14" value="${esc(U.name)}" /><div class="logo-pick">${LOGOS.map((l) => `<button data-lg="${l}" class="${U.logo === l ? 'on' : ''}">${l}</button>`).join('')}</div><button class="btn primary" id="hqsave">저장</button></div>
  <div class="hq-tabs">${(SK.isListed(U) ? [...HQ_TABS, ['stock', '📈 주식']] : HQ_TABS).map(([id, l]) => `<button data-hqt="${id}" class="${tab === id ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'dash') body = financeTabHTML(S);
  else if (tab === 'strategy') body = strategyHTML(S, fxText);
  else if (tab === 'people') body = peopleHTML(S);
  else if (tab === 'ops') body = `<div class="cm">${policyCard(S)}${projectCard(S)}</div>`;
  else if (tab === 'stock' && SK.isListed(U)) body = stockHTML(S);
  else body = `<div class="cm">${fundsCard(S)}</div>`;
  return `${head}<div class="hq-body">${body}</div>`;
}

// ───────────── 주식 (상장사) ─────────────
const pct = (d) => `${d >= 0 ? '+' : ''}${(d * 100).toFixed(1)}%`;
function stockHTML(S) {
  const C = U(S);
  const K = C.stock;
  const cap = SK.marketCap(C);
  const prev = K.hist.length > 1 ? K.hist[K.hist.length - 2].p : K.price;
  const dM = K.price / prev - 1;
  const dI = K.price / K.ipoPrice - 1;
  const mine = Math.round(cap * C.equity);
  const H = K.hist.slice(-60).map((h) => ({ t: h.t, p: h.p, ipo: K.ipoPrice }));
  const chart = H.length >= 2 ? lineChart('c-stock', '주가 (원)', H, [{ name: '주가', key: 'p', color: C_BLUE, unit: '원' }, { name: '공모가', key: 'ipo', color: '#8b949e', unit: '원' }]) : '<div class="faint" style="padding:8px 0">한 달이 지나면 주가 그래프가 그려진다.</div>';
  const sellBtns = SK.SELL_STEPS.map((pp) => {
    const st = SK.sellStatus(S, pp);
    return `<button class="btn" data-stk="sell:${pp}" ${st.can ? '' : 'disabled'}>💸 지분 ${(pp * 100).toFixed(0)}%p 매각 <small>${st.can ? `세후 약 ${won(SK.sellProceeds(C, pp))} · 주가 약 -${(pp * 150 + 1).toFixed(1)}%` : esc(st.why)}</small></button>`;
  }).join('');
  const buyBtns = SK.BUYBACK_STEPS.map((f) => {
    const amt = SK.buybackAmount(C, f);
    return `<button class="btn" data-stk="buy:${f}" ${amt >= 100 ? '' : 'disabled'}>🔁 자사주 매입 ${f * 100}% <small>${amt >= 100 ? `회사 현금 ${won(amt)} · 주가↑ 내 지분↑` : '회사 현금이 부족하다'}</small></button>`;
  }).join('');
  return `<div class="cm">
    <section class="cm-card wide">
      <h4>${esc(C.name)} 주가 <span class="faint">공모가 ${K.ipoPrice.toLocaleString()}원 · 상장 ${s2(S, K.ipoT)}</span></h4>
      <div class="stk-head">
        <div class="stk-price"><b>${K.price.toLocaleString()}<small>원</small></b><span class="${dM >= 0 ? 'pos' : 'neg'}">지난달 대비 ${pct(dM)}</span><span class="${dI >= 0 ? 'pos' : 'neg'}">공모가 대비 ${pct(dI)}</span></div>
        <div class="kv"><span>시가총액</span><b>${won(cap)}</b></div>
        <div class="kv"><span>발행주식</span><b>${K.shares.toLocaleString()}주</b></div>
        <div class="kv"><span>내 지분</span><b>${(C.equity * 100).toFixed(1)}% · ${won(mine)}</b></div>
        <div class="kv"><span>최고가</span><b>${K.peak.toLocaleString()}원</b></div>
      </div>
      ${chart}
      <div class="cm-desc">주가는 매달 실적(매출로 본 적정 가치) 쪽으로 서서히 끌려가고, 시장 분위기와 운에 따라 출렁인다. 한 달에 ±30%가 상·하한가. 분기마다 실적 발표가 있다. 경영 방침에서 '투자 유치'를 고르면 IR 활동으로 주가를 받친다.</div>
    </section>
    <section class="cm-card">
      <h4>내 지분 매각 (블록딜)</h4>
      <div class="cm-actions">${sellBtns}</div>
      <div class="cm-desc">시가보다 3% 싸게 넘기고 세금 ${Math.round(SK.SELL_TAX * 100)}%를 뗀 돈이 개인 자산으로 들어온다. 대표가 파는 물량에 시장이 놀라 주가가 떨어진다. 상장 뒤 ${SK.LOCKUP_MONTHS}개월은 보호예수, 판 뒤 ${SK.SELL_GAP}개월은 다시 팔 수 없다.</div>
    </section>
    <section class="cm-card">
      <h4>자사주 매입</h4>
      <div class="kv"><span>회사 현금</span><b class="${C.cash < 0 ? 'neg' : ''}">${won(C.cash)}</b></div>
      <div class="cm-actions">${buyBtns}</div>
      <div class="cm-desc">회사 현금으로 주식을 사서 소각한다. 발행주식이 줄어 내 지분율이 오르고, 주가도 오른다. 대신 회사 현금(런웨이)이 준다.</div>
    </section>
  </div>`;
}
const s2 = (S, t) => E.dateStr(S, t);

function strategyHTML(S, fxText) {
  const opts = E.focusOptions(S).filter((f) => !E.PERSONAL_FOCUS.includes(f.id));
  const on = S.focus.filter((f) => !E.PERSONAL_FOCUS.includes(f));
  return `<div class="cm"><section class="cm-card wide">
    <h4>이번 분기 경영 방침 <span class="faint">${on.length}/${CEO_FOCUS_MAX} · 대표가 직접 힘을 쏟을 곳</span></h4>
    <div class="focus-list hq-focus">${opts.map((f) => { const sel = on.includes(f.id); const fx = fxText(f.id); return `<button class="chip ${sel ? 'on' : ''}" data-cf="${f.id}">${esc(f.name)}<small>${esc(f.desc)}</small>${fx ? `<span class="chip-fx">매달 ${fx}</span>` : ''}</button>`; }).join('')}</div>
    <div class="cm-desc" style="margin-top:8px">개인 생활(휴식·운동·가족·자기계발)은 오른쪽 패널에서 따로 1개 고른다.</div>
  </section>
  <section class="cm-card">
    <h4>회사 상태</h4>
    ${meter('팀 사기', U(S).morale, U(S).morale < 40 ? 'low' : '')}
    ${meter(`제품 완성도 · v${U(S).version || 1}`, U(S).product)}
    <div class="cm-desc" style="margin:-4px 0 8px">100이 되면 메이저 업데이트(v${(U(S).version || 1) + 1}.0) 출시 — 객단가 +15%, 사용자 증가 +10% 영구${(U(S).version || 1) > 1 ? ` · 지금 사용자 기대치로 매달 완성도 -${Math.min(1.5, 0.3 * ((U(S).version || 1) - 1)).toFixed(1)}` : ''}</div>
    <div class="kv"><span>내 지분</span><b>${(U(S).equity * 100).toFixed(1)}%</b></div>
    <div class="kv"><span>기업가치 (추정)</span><b>${won(CO.estValue(S))}</b></div>
    <div class="kv"><span>최고 기업가치 (기록)</span><b>${won(S.record.maxValuation || 0)}</b></div>
    <div class="kv"><span>런웨이</span><b>${runway(S) === Infinity ? '흑자 ∞' : `${runway(S).toFixed(1)}개월`}</b></div>
  </section></div>`;
}
const U = (S) => S.startup;

const STAT_COLOR = { dev: '#338ced', design: '#a371f7', comm: '#e3b341', loyal: '#3fb950' };
function personCard(p, S, kind) {
  const R = CO.ROLES[p.role];
  const bars = [['dev', '개발'], ['design', '설계'], ['comm', '소통'], ['loyal', '충성']].map(([k, l]) => `<div class="pp-st"><span>${l}</span><div class="pp-bar"><i style="width:${p[k]}%;background:${STAT_COLOR[k]}"></i></div><b>${p[k]}</b></div>`).join('');
  const grade = p.ovr >= 75 ? 'S' : p.ovr >= 65 ? 'A' : p.ovr >= 52 ? 'B' : 'C';
  const pay = Math.round(CO.POLICY.pay.options[U(S).policy.pay].perHead * (p.payMult || 1));
  const foot = kind === 'cand'
    ? `<div class="pp-foot"><span class="faint">계약금 ${won(p.sign)} · 월급 ${won(pay)}</span><button class="mini primary" data-hire="${p.id}" ${U(S).cash >= p.sign ? '' : 'disabled'}>채용</button></div>`
    : `<div class="pp-foot"><span class="faint">근속 ${Math.max(0, S.t - (p.joinedT ?? S.t))}개월 · 월급 ${won(pay)}</span><button class="mini" data-fire="${p.id}">내보내기</button></div>`;
  return `<div class="pp ${kind}"><div class="pp-h"><span class="pp-av">${esc(p.name[0])}</span><div><b>${esc(p.name)}</b><small>${R.name}</small></div><span class="pp-grade g${grade}">${grade}<small>${p.ovr}</small></span></div>${bars}${foot}</div>`;
}
// 팀이 감당할 수 있는 사용자 수 막대
export function capBar(C) {
  const L = CO.userLimit(C);
  const pct = Math.min(100, Math.round((C.users / L.limit) * 100));
  const why = L.why === 'team'
    ? `팀이 감당할 수 있는 한도 (시장 한도는 ${L.market.toLocaleString()}명)`
    : `이 분야 시장 한도 (팀은 ${L.team.toLocaleString()}명까지 감당)${CO.nextExpansion(C) ? ` — 시장 확장 ${C.expandLv + 1}/${CO.EXPAND_MAX}단계 프로젝트로 늘릴 수 있다` : ' — 시장 확장 완료'}`;
  const warn = pct < 80 ? '' : L.why === 'team'
    ? '⚠ 한도에 가까워 성장이 느려진다. 넘으면 사용자가 떠난다. 개발자 1명이 약 5~7만 명을 감당한다 → 인력 탭에서 채용'
    : (CO.nextExpansion(C) ? `⚠ 시장이 포화됐다. ${CO.nextExpansion(C).name.split(' · ')[1]} 프로젝트로 한도를 ${CO.nextExpansion(C).cap}배 늘리거나, 가격·매출로 승부해야 한다` : '⚠ 시장 확장을 모두 마쳤다. 이제 가격·매출로 승부해야 한다');
  return `<div class="cap-bar ${pct >= 90 ? 'full' : ''}"><div class="cap-lab"><span>사용자 한도 · ${why}</span><b>${C.users.toLocaleString()} / ${L.limit.toLocaleString()}명 (${pct}%)</b></div><div class="cap-track"><i style="width:${pct}%"></i></div>${warn ? `<div class="cap-warn">${warn}</div>` : ''}</div>`;
}

function peopleHTML(S) {
  const C = U(S);
  const cands = CO.candidates(S);
  const q = CO.candQuality(S);
  return `<div class="cm"><section class="cm-card wide">
    <h4>우리 팀 <span class="faint">${C.team}명 · 팀 사기 ${Math.round(C.morale)} · 개발자·디자이너는 완성도, 마케터·영업은 사용자 증가에 기여</span></h4>
    ${capBar(C)}
    ${C.staff.length ? teamList(C, S) : '<div class="faint" style="padding:8px 0">아직 혼자다. 아래 후보 중에서 첫 팀원을 뽑아 보자.</div>'}
    <div class="cm-desc">내보내면 위로금 ${won(1500)}이 들고 팀 사기가 크게 떨어진다. 사기가 낮으면 충성도 낮은 사람부터 나간다.</div>
  </section>
  <section class="cm-card wide">
    <h4>채용 후보 <span class="faint">매달 새 후보 · 후보 수준 ${q >= 0.7 ? '높음' : q >= 0.45 ? '보통' : '낮음'} (연봉 정책·회사 단계·인맥)</span></h4>
    ${cands.length ? `<div class="pp-grid">${cands.map((p) => personCard(p, S, 'cand')).join('')}</div>` : '<div class="faint">이번 달 후보를 모두 만났다. 다음 달에 새 후보가 온다.</div>'}
    <div class="cm-actions"><button class="btn" data-act="headhunt" ${C.cash >= CO.HEADHUNT_COST ? '' : 'disabled'}>🔎 헤드헌터 쓰기 <small>${won(CO.HEADHUNT_COST)} · 더 좋은 후보 3명</small></button></div>
  </section>
  ${massHireCard(C, S)}</div>`;
}

// 팀원이 많으면 역할별 요약만 보이고, '팀원 전체 보기'를 눌러야 카드가 펼쳐진다
const STAFF_FOLD = 12;
let staffOpen = false;
function teamList(C, S) {
  const groups = Object.entries(CO.ROLES).map(([id, R]) => {
    const ps = C.staff.filter((p) => p.role === id);
    return ps.length ? `<span class="team-sum-i"><b>${R.name} ${ps.length}명</b><small>평균 능력 ${Math.round(ps.reduce((t, p) => t + p.ovr, 0) / ps.length)}</small></span>` : '';
  }).join('');
  const many = C.staff.length > STAFF_FOLD;
  const cards = `<div class="pp-grid">${C.staff.map((p) => personCard(p, S, 'staff')).join('')}</div>`;
  if (!many) return cards;
  return `<div class="team-sum">${groups}</div>
    <button class="btn team-toggle" data-act="staffview">${staffOpen ? '▴ 팀원 목록 접기' : `▾ 팀원 전체 보기 (${C.staff.length}명)`}</button>
    ${staffOpen ? cards : ''}`;
}

// 공개 채용: 인원을 골라 한 번에, 또는 사용자 한도에 맞춰 필요한 만큼
function massHireCard(C, S) {
  const plan = CO.hirePlan(S);
  const sizes = CO.MASS_HIRE_SIZES.map((n) => {
    const cost = CO.massHireCost(n);
    return `<button class="btn" data-mass="${n}" ${C.cash >= cost ? '' : 'disabled'}>📢 ${n}명 <small>${won(cost)} · 개발자 ${Math.round(n * 0.6)}명 포함</small></button>`;
  }).join('');
  const auto = plan.n
    ? `<button class="btn primary" data-mass="${plan.n}" ${C.cash >= plan.cost ? '' : 'disabled'}>🎯 필요한 만큼 채용: ${plan.n}명 <small>${won(plan.cost)}${C.cash >= plan.cost ? '' : ' · 현금 부족'} · 감당 사용자 ${plan.target.toLocaleString()}명까지</small></button>`
    : `<button class="btn" disabled>🎯 필요한 만큼 채용 <small>${esc(plan.why)}</small></button>`;
  return `<section class="cm-card wide">
    <h4>공개 채용 <span class="faint">후보를 고를 수 없고 수준은 보통 · 1인당 채용비 ${won(CO.massHireCost(1))}</span></h4>
    <div class="cm-actions">${auto}${sizes}</div>
    <div class="cm-desc">'필요한 만큼 채용'은 팀이 감당하는 사용자 수가 지금 사용자의 1.3배(시장 한도까지)가 되도록 인원을 어림해서 한 번에 뽑는다. 사람이 늘면 매달 월급도 그만큼 늘어난다.</div>
  </section>`;
}

function policyCard(S) {
  const C = U(S);
  const seg = (key, opts, cur, attr) => `<div class="seg">${Object.entries(opts).map(([id, o]) => `<button data-${attr}="${key}:${id}" class="${cur === id ? 'on' : ''}" title="${esc(o.desc)}">${esc(o.name)}</button>`).join('')}</div>`;
  const pol = Object.entries(CO.POLICY).map(([k, P]) => `
    <div class="cm-row"><span class="cm-lab">${esc(P.label)}</span>${seg(k, P.options, C.policy[k], 'pol')}</div>
    <div class="cm-desc">${esc(P.options[C.policy[k]].desc)}</div>`).join('');
  return `<section class="cm-card">
      <h4>내부 정책</h4>
      ${pol}
      <div class="cm-row" style="margin-top:12px"><span class="cm-lab">가격 정책</span>${seg('price', CO.PRICE, C.price, 'price')}</div>
      <div class="cm-desc">${esc(CO.PRICE[C.price].desc)}</div>
    </section>`;
}
function projectCard(S) {
  const C = U(S);
  const slots = CO.projectSlots(C);
  const projects = CO.projectList(S);
  return `<section class="cm-card wide">
      <h4>프로젝트 <span class="faint">진행 ${C.projects.length}/${slots} · 팀원 3명당 슬롯 +1 · 직원 능력이 성공률에 반영</span></h4>
      ${C.projects.length ? `<div class="pj-run">${C.projects.map((p) => `<div class="pj-item"><b>${esc(p.name)}</b><div class="bar skill"><i style="width:${((p.total - p.left) / p.total) * 100}%"></i></div><span class="faint">${p.left}개월 남음 · 월 ${won(p.cost)}</span><button class="mini" data-cancel="${p.id}">중단</button></div>`).join('')}</div>` : '<div class="faint" style="font-size:12.5px;margin-bottom:8px">진행 중인 프로젝트가 없다.</div>'}
      <div class="pj-grid">${projects.map((p) => {
        const [lt, lc] = likely(p.chance);
        return `<div class="pj ${p.can ? '' : 'off'}"><div class="pj-h"><b>${esc(p.name)}</b>${p.skill ? `<span class="hint">${SKILL_KO[p.skill]}</span>` : ''}</div>
          <div class="pj-d">${esc(p.desc)}</div>
          <div class="pj-f"><span class="faint">${p.months}개월 · 월 ${won(p.cost)}</span><span class="lk ${lc}">성공 ${lt}</span></div>
          <button class="mini primary" data-proj="${p.id}" ${p.can ? '' : 'disabled'}>${p.can ? '시작' : esc(p.why)}</button></div>`;
      }).join('')}</div>
    </section>`;
}
function fundsCard(S) {
  const C = U(S);
  const limit = CO.loanLimit(S);
  const cap = CO.payCap(S);
  const val = CO.estValue(S);
  const avail = CO.divAvailable(S);
  return `<section class="cm-card">
      <h4>자금</h4>
      <div class="kv"><span>회사 현금</span><b class="${C.cash < 0 ? 'neg' : ''}">${won(C.cash)}</b></div>
      <div class="kv"><span>회사 부채</span><b>${won(C.debt)}</b></div>
      <div class="kv"><span>대출 한도</span><b>${won(limit)}</b></div>
      <div class="kv"><span>월 이자</span><b>${won(Math.round(C.debt * 0.005))}</b></div>
      <div class="cm-actions">
        <button class="btn" data-act="borrow" ${C.debt + 5000 <= limit ? '' : 'disabled'}>🏦 5,000만 대출 <small>월 이자 0.5%</small></button>
        <button class="btn" data-act="repay" ${C.debt > 0 && C.cash > 0 ? '' : 'disabled'}>↩ 5,000만 상환</button>
      </div>
    </section>
    ${saleCard(S)}
    <section class="cm-card">
      <h4>대표 연봉</h4>
      <div class="kv"><span>현재 연봉</span><b>${won(C.ceoPay * 12)} <small class="faint">(월 ${won(C.ceoPay)})</small></b></div>
      <div class="cm-row"><span class="cm-lab">고정 월급</span><div class="seg">${[0, 200, 400, 1000].map((v) => `<button data-pay="${v}" class="${!C.payPct && C.ceoPay === v ? 'on' : ''}">${v}만</button>`).join('')}</div></div>
      <div class="cm-row"><span class="cm-lab">직접 입력</span><input type="number" class="text-input pay-input" id="pay-in" min="0" max="${cap}" step="1" value="${C.ceoPay}" /> <span class="faint">만원 / 월</span></div>
      <div class="cm-row"><span class="cm-lab">기업가치 비율</span><div class="seg">${CO.PAY_PCTS.map((p) => `<button data-pct="${p}" class="${C.payPct === p ? 'on' : ''}" title="연봉 ${won(Math.min(cap, Math.round(val * p / 12)) * 12)}">연 ${(p * 100).toFixed(2).replace(/0$/, '')}%</button>`).join('')}</div></div>
      <div class="cm-desc">기업가치 비율을 고르면 매달 기업가치(지금 ${won(val)})에 맞춰 월급이 다시 정해진다. 월급 상한 ${won(cap)}/월. 월급은 회사 지출이고, 15% 세금을 떼고 개인 자산으로 들어온다.</div>
      <div class="kv" style="margin-top:8px"><span>내 개인 자산</span><b>${won(S.assets)}</b></div>
    </section>
    <section class="cm-card">
      <h4>배당</h4>
      <div class="kv"><span>배당 가능 금액</span><b>${won(avail)}</b></div>
      <div class="kv"><span>내 지분</span><b>${(C.equity * 100).toFixed(1)}%</b></div>
      <div class="cm-actions">${[0.1, 0.3, 1].map((f) => `<button class="btn" data-div="${f}" ${avail * f >= 100 ? '' : 'disabled'}>💰 ${f === 1 ? '전액' : f * 100 + '%'} 배당 <small>내 몫 세후 ${won(Math.round(avail * f * C.equity * (1 - CO.DIV_TAX)))}</small></button>`).join('')}</div>
      <div class="cm-desc">순이익은 회사 현금으로 쌓인다. 대표 개인 돈이 되려면 월급이나 배당으로 꺼내야 한다. 배당은 지분만큼만 받고(나머지는 투자자 몫) 세금 25%를 뗀다. 회사에는 6개월 치 지출과 부채만큼은 남겨 둔다.</div>
      ${C.divPaid ? `<div class="kv" style="margin-top:8px"><span>누적 배당</span><b>${won(C.divPaid)}</b></div>` : ''}
    </section>`;
}

function saleCard(S) {
  const C = U(S);
  const val = CO.estValue(S);
  const st = CO.saleStatus(S);
  const [lo, hi] = CO.SALE_RANGE.map((k) => CO.saleShare(S, Math.round(val * k)));
  return `<section class="cm-card">
      <h4>회사 매각</h4>
      <div class="kv"><span>지금 기업가치</span><b>${won(val)}</b></div>
      <div class="kv"><span>예상 제시 가격</span><b>${won(Math.round(val * CO.SALE_RANGE[0]))} ~ ${won(Math.round(val * CO.SALE_RANGE[1]))}</b></div>
      <div class="kv"><span>내 몫 (부채 상환 후 · 지분 ${(C.equity * 100).toFixed(1)}%)</span><b>${won(lo)} ~ ${won(hi)}</b></div>
      <div class="cm-actions"><button class="btn" data-act="sale" ${st.can ? '' : 'disabled'}>🤝 매각 추진 <small>${st.can ? `자문 수수료 ${won(CO.SALE_FEE)}` : st.why}</small></button></div>
      <div class="cm-desc">자문사가 2~4개월 안에 인수 희망자를 찾아온다. 가격을 보고 팔지 말지 정할 수 있다. 팔면 엑싯으로 게임이 끝나고, 거절하면 팀 사기가 조금 떨어지고 1년 동안 다시 추진할 수 없다.</div>
    </section>`;
}

export function bindHQ(root, S, after) {
  const C = U(S);
  bindCharts(root, S);
  root.querySelectorAll('[data-pol]').forEach((b) => { b.onclick = () => { const [k, v] = b.dataset.pol.split(':'); if (CO.setPolicy(S, k, v)) after(); }; });
  root.querySelectorAll('[data-price]').forEach((b) => { b.onclick = () => { const [, v] = b.dataset.price.split(':'); if (CO.setPrice(S, v)) after(); }; });
  root.querySelectorAll('[data-proj]').forEach((b) => { b.onclick = () => { if (CO.startProject(S, b.dataset.proj)) after('🚧 프로젝트 시작'); }; });
  root.querySelectorAll('[data-cancel]').forEach((b) => { b.onclick = () => { if (CO.cancelProject(S, b.dataset.cancel)) after(); }; });
  root.querySelectorAll('[data-pay]').forEach((b) => { b.onclick = () => { CO.setPay(S, +b.dataset.pay); after(); }; });
  root.querySelectorAll('[data-pct]').forEach((b) => { b.onclick = () => { CO.setPayPct(S, +b.dataset.pct); after(); }; });
  root.querySelectorAll('[data-div]').forEach((b) => { b.onclick = () => { if (CO.dividend(S, +b.dataset.div)) after('💰 배당 입금', 'money'); }; });
  const payIn = root.querySelector('#pay-in');
  if (payIn) {
    const apply = () => { const v = Math.round(Math.min(CO.payCap(S), Math.max(0, +payIn.value || 0))); if (v !== C.ceoPay || C.payPct) { CO.setPay(S, v); after(); } else payIn.value = v; };
    payIn.onchange = apply;
    payIn.onkeydown = (e) => { if (e.key === 'Enter') apply(); };
  }
  root.querySelectorAll('[data-hire]').forEach((b) => { b.onclick = () => { if (CO.hireCand(S, b.dataset.hire)) after('🎉 새 팀원 합류!', 'good'); }; });
  root.querySelectorAll('[data-fire]').forEach((b) => { b.onclick = () => { if (confirm('정말 내보낼까? (위로금 1,500만, 팀 사기 크게↓)') && CO.fire(S, b.dataset.fire)) after('', 'bad'); }; });
  root.querySelectorAll('[data-stk]').forEach((b) => {
    b.onclick = () => {
      const [kind, v] = b.dataset.stk.split(':');
      if (kind === 'sell') { if (confirm(`보유 지분 ${(+v * 100).toFixed(0)}%p를 팔까? 주가가 떨어진다.`) && SK.sellShares(S, +v)) after('💸 지분 매각 대금 입금', 'money'); }
      else if (kind === 'buy') { if (SK.buyback(S, SK.buybackAmount(U(S), +v))) after('🔁 자사주 매입', 'good'); }
    };
  });
  root.querySelectorAll('[data-mass]').forEach((b) => { b.onclick = () => { const n = +b.dataset.mass; if (CO.massHire(S, n)) after(`📢 ${n}명 합류!`, 'good'); }; });
  root.querySelectorAll('[data-act]').forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.act;
      if (a === 'sale') { if (confirm('매각 자문사에 회사 매각을 의뢰할까? 2~4개월 뒤 인수 제안이 온다. (제안을 보고 거절할 수 있다)') && CO.startSale(S)) after('🤝 매각 자문사에 의뢰했다'); return; }
      if (a === 'staffview') { staffOpen = !staffOpen; after(); return; }
      const ok = a === 'headhunt' ? CO.headhunt(S) : a === 'borrow' ? CO.borrow(S) : CO.repay(S);
      if (ok) after();
    };
  });
}

function meter(label, v, cls = '') {
  return `<div class="stat"><div class="row"><span>${label}</span><b class="${cls === 'low' ? 'neg' : ''}">${Math.round(v)}</b></div><div class="bar skill ${cls}"><i style="width:${Math.max(0, Math.min(100, v))}%"></i></div></div>`;
}

// ───────────── 회사 자산 (재무) ─────────────
const short = (v) => {
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (a >= 1e12) return `${sign}${(a / 1e12).toFixed(a >= 1e13 ? 0 : 1)}경`;
  if (a >= 1e8) return `${sign}${(a / 1e8).toFixed(a >= 1e9 ? 0 : 1)}조`;
  if (a >= 10000) return `${sign}${(a / 10000).toFixed(a >= 100000 ? 0 : 1)}억`;
  return `${sign}${Math.round(a).toLocaleString()}만`;
};

export function financeTabHTML(S) {
  const U = S.startup;
  const rev = revenueOf(S);
  const cost = burnOf(S);
  const profit = rev - cost;
  const rw = runway(S);
  const H = U.hist.slice(-60);
  const costs = costsOf(S);
  const tile = (label, value, sub = '', cls = '') => `<div class="tile"><span>${label}</span><b class="${cls}">${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const last = H.length >= 2 ? H[H.length - 2] : null;
  const delta = (cur, prev) => (prev === null || prev === undefined ? '' : `전월 대비 ${cur - prev >= 0 ? '▲' : '▼'} ${short(Math.abs(cur - prev))}`);
  return `<div class="fin">
    <div class="tiles">
      ${tile('월 매출', won(rev), last ? delta(rev, last.rev) : '')}
      ${tile('월 비용', won(cost), last ? delta(cost, last.cost) : '')}
      ${tile('월 순이익', `${profit >= 0 ? '+' : ''}${won(profit)}`, profit >= 0 ? '흑자' : '적자', profit >= 0 ? 'pos' : 'neg')}
      ${tile('현금', won(U.cash), rw === Infinity ? '런웨이 ∞ (흑자)' : `런웨이 ${rw.toFixed(1)}개월`, U.cash < 0 ? 'neg' : '')}
      ${tile('부채', won(U.debt), `월 이자 ${won(Math.round(U.debt * 0.005))}`)}
      ${tile('기업가치 (추정)', won(CO.estValue(S)), `내 지분 ${(U.equity * 100).toFixed(1)}%`)}
      ${(() => { const L = CO.userLimit(U); const pct = Math.round((U.users / L.limit) * 100); return tile('사용자 한도', `${pct}%`, `${U.users.toLocaleString()} / ${L.limit.toLocaleString()}명 · ${L.why === 'team' ? '팀 규모' : '시장'} 한계`, pct >= 90 ? 'neg' : ''); })()}
    </div>
    ${H.length < 2 ? '<div class="faint" style="padding:20px 0">한 달이 지나면 그래프가 그려진다.</div>' : `
    <div class="charts">
      ${lineChart('c-revcost', '매출과 비용 (월)', H, [{ name: '매출', key: 'rev', color: C_BLUE }, { name: '비용', key: 'cost', color: C_ORANGE }])}
      ${barChart('c-profit', '순이익 (월)', H)}
      ${lineChart('c-cash', '현금과 부채', H, [{ name: '현금', key: 'cash', color: C_BLUE }, { name: '부채', key: 'debt', color: C_ORANGE }])}
      ${lineChart('c-users', '사용자 수', H, [{ name: '사용자', key: 'users', color: C_BLUE, unit: '명' }])}
    </div>`}
    <div class="fin-bottom">
      <div class="cm-card">
        <h4>이번 달 비용 내역</h4>
        ${Object.entries(costs).filter(([, v]) => v).map(([k, v]) => `<div class="kv"><span>${k}</span><b>${won(v)}</b></div>`).join('') || '<div class="faint">비용 없음</div>'}
        <div class="kv"><span><b>합계</b></span><b>${won(cost)}</b></div>
      </div>
      <details class="cm-card"><summary class="dim" style="cursor:pointer">최근 12개월 표로 보기</summary>
        <table class="ftable"><thead><tr><th>월</th><th>매출</th><th>비용</th><th>순이익</th><th>현금</th><th>부채</th><th>사용자</th></tr></thead>
        <tbody>${H.slice(-12).reverse().map((h) => `<tr><td>${E.dateStr(S, h.t)}</td><td>${short(h.rev)}</td><td>${short(h.cost)}</td><td class="${h.profit < 0 ? 'neg' : ''}">${short(h.profit)}</td><td>${short(h.cash)}</td><td>${short(h.debt)}</td><td>${h.users.toLocaleString()}</td></tr>`).join('')}</tbody></table>
      </details>
    </div>
  </div>`;
}

const W = 420, HT = 170, PL = 46, PR = 44, PT = 10, PB = 22;

function niceTicks(min, max, n = 4) {
  const span = max - min || 1;
  const step0 = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((x) => x >= step0) || step0;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(v);
  return { lo, hi, ticks: out };
}

function frame(id, title, H, lo, hi, ticks, legend, body, data) {
  const n = H.length;
  const y = (v) => PT + ((hi - v) / (hi - lo || 1)) * (HT - PT - PB);
  // 축 단위: 사용자 차트는 명, 나머지는 돈
  const people = data.json && data.json.series && data.json.series[0] && data.json.series[0].unit === '명';
  const unitW = data.json && data.json.series && data.json.series[0] && data.json.series[0].unit === '원';
  const fmt = people || unitW ? (v) => (Math.abs(v) >= 10000 ? `${(v / 10000).toFixed(Math.abs(v) >= 100000 ? 0 : 1)}만` : Math.round(v).toLocaleString()) : short;
  const grid = ticks.map((v) => `<line x1="${PL}" x2="${W - PR}" y1="${y(v)}" y2="${y(v)}" class="g ${v === 0 ? 'zero' : ''}"/><text x="${PL - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`).join('');
  const xl = `<text x="${PL}" y="${HT - 6}" class="ax">${data.first}</text><text x="${W - PR}" y="${HT - 6}" class="ax" text-anchor="end">${data.last}</text>`;
  return `<figure class="chart" data-chart="${id}" data-n="${n}">
    <figcaption><b>${title}</b>${legend}</figcaption>
    <div class="chart-wrap">
      <svg viewBox="0 0 ${W} ${HT}" role="img" aria-label="${title}">${grid}${xl}${body}
        <line class="cross" x1="0" x2="0" y1="${PT}" y2="${HT - PB}" visibility="hidden"/>
        <rect class="hit" x="${PL}" y="${PT}" width="${W - PL - PR}" height="${HT - PT - PB}"/>
      </svg>
      <div class="tip" hidden></div>
    </div>
    <script type="application/json">${JSON.stringify(data.json)}</script>
  </figure>`;
}

function lineChart(id, title, H, series) {
  const vals = series.flatMap((s) => H.map((h) => h[s.key]));
  const { lo, hi, ticks } = niceTicks(Math.min(0, ...vals), Math.max(1, ...vals));
  const n = H.length;
  const x = (i) => PL + (i / Math.max(1, n - 1)) * (W - PL - PR);
  const y = (v) => PT + ((hi - v) / (hi - lo || 1)) * (HT - PT - PB);
  const lines = series.map((s) => `<path d="${H.map((h, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(h[s.key]).toFixed(1)}`).join('')}" stroke="${s.color}" class="ln"/>`).join('');
  // 끝점 직접 라벨 (겹치면 아래쪽 라벨을 내린다)
  let ends = series.map((s) => ({ s, yy: y(H[n - 1][s.key]) })).sort((a, b) => a.yy - b.yy);
  for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 13) ends[i].yy = ends[i - 1].yy + 13;
  const labels = series.length > 1 ? ends.map(({ s, yy }) => `<circle cx="${x(n - 1)}" cy="${y(H[n - 1][s.key])}" r="4" fill="${s.color}" class="dot"/><text x="${x(n - 1) + 8}" y="${yy + 4}" class="dl">${s.name}</text>`).join('') : `<circle cx="${x(n - 1)}" cy="${y(H[n - 1][series[0].key])}" r="4" fill="${series[0].color}" class="dot"/>`;
  const legend = series.length > 1 ? `<span class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</span>` : '';
  const json = { kind: 'line', series: series.map((s) => ({ name: s.name, color: s.color, unit: s.unit || '' })), rows: H.map((h) => ({ d: h.t, v: series.map((s) => h[s.key]) })), lo, hi, n };
  return frame(id, title, H, lo, hi, ticks, legend, lines + labels, { first: '', last: '', json });
}

function barChart(id, title, H) {
  const vals = H.map((h) => h.profit);
  const { lo, hi, ticks } = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals, 1));
  const n = H.length;
  const bw = (W - PL - PR) / n;
  const y = (v) => PT + ((hi - v) / (hi - lo || 1)) * (HT - PT - PB);
  const bars = H.map((h, i) => {
    const x0 = PL + i * bw + 1;
    const w = Math.max(1, bw - 2);
    const top = Math.min(y(0), y(h.profit));
    const ht = Math.max(1, Math.abs(y(h.profit) - y(0)));
    return `<rect x="${x0.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${ht.toFixed(1)}" rx="${Math.min(2, w / 2)}" fill="${h.profit >= 0 ? C_BLUE : C_RED}"/>`;
  }).join('');
  const legend = `<span class="legend"><span><i style="background:${C_BLUE}"></i>흑자</span><span><i style="background:${C_RED}"></i>적자</span></span>`;
  const json = { kind: 'bar', series: [{ name: '순이익', color: C_BLUE, unit: '' }], rows: H.map((h) => ({ d: h.t, v: [h.profit] })), lo, hi, n };
  return frame(id, title, H, lo, hi, ticks, legend, bars, { first: '', last: '', json });
}

// 크로스헤어 + 툴팁
export function bindCharts(root, S) {
  root.querySelectorAll('figure.chart').forEach((fig) => {
    const data = JSON.parse(fig.querySelector('script').textContent);
    const svg = fig.querySelector('svg');
    const hit = fig.querySelector('.hit');
    const cross = fig.querySelector('.cross');
    const tip = fig.querySelector('.tip');
    // 첫·마지막 날짜 표시
    const axes = svg.querySelectorAll('text.ax');
    const dates = [...axes].slice(-2);
    if (dates.length === 2 && data.rows.length) { dates[0].textContent = E.dateStr(S, data.rows[0].d); dates[1].textContent = E.dateStr(S, data.rows[data.rows.length - 1].d); }
    const move = (ev) => {
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX; pt.y = ev.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const n = data.n;
      let i;
      if (data.kind === 'bar') i = Math.floor(((p.x - PL) / (W - PL - PR)) * n);
      else i = Math.round(((p.x - PL) / (W - PL - PR)) * (n - 1));
      i = Math.max(0, Math.min(n - 1, i));
      const cx = data.kind === 'bar' ? PL + (i + 0.5) * ((W - PL - PR) / n) : PL + (i / Math.max(1, n - 1)) * (W - PL - PR);
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.setAttribute('visibility', 'visible');
      const row = data.rows[i];
      tip.innerHTML = `<div class="tip-d">${E.dateStr(S, row.d)}</div>${data.series.map((s, k) => `<div><i style="background:${data.kind === 'bar' ? (row.v[k] >= 0 ? C_BLUE : C_RED) : s.color}"></i>${s.name}<b>${s.unit === '명' ? `${row.v[k].toLocaleString()}명` : s.unit === '원' ? `${Math.round(row.v[k]).toLocaleString()}원` : won(row.v[k])}</b></div>`).join('')}`;
      tip.hidden = false;
      const rect = svg.getBoundingClientRect();
      const left = (cx / W) * rect.width;
      tip.style.left = `${Math.min(rect.width - 150, Math.max(0, left + 10))}px`;
    };
    hit.addEventListener('mousemove', move);
    hit.addEventListener('mouseleave', () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); });
  });
}
