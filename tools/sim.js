// 자동 플레이 시뮬레이터: node tools/sim.js [판 수]
// 엔딩 분포, 평균 플레이 길이, 오류를 확인한다.
import * as E from '../src/engine.js';
import { pick, chance } from '../src/rules.js';
import { SECTORS } from '../src/data/config.js';
import { cofounderOptions } from '../src/startup.js';

const N = Number(process.argv[2] || 500);
const endings = {};
const titles = {};
let months = 0;
let errors = 0;
let founded = 0;
const origins = {};
const bkMode = {};
const statusSeen = {};
const traitSeen = {};
const life = { married: 0, kids: 0, male: 0, mil: 0, skw: 0, own: 0, moved: 0, debt: 0, depression: 0 };
let startAge = 0;
let maxSal = 0;

function smartFocus(s) {
  const opts = E.focusOptions(s).map((f) => f.id);
  if (s.mode === 'student') {
    const l = s.stats.mental < 40 ? ['s_rest', 'k_play', 's_game'] : [];
    while (l.length < 4) l.push(pick(opts));
    E.setFocus(s, [...new Set(l.filter((x) => opts.includes(x)))].slice(0, 2));
    return;
  }
  if (s.mode === 'ceo') {
    const S = s.startup;
    const a = s.stats.health < 40 ? 'exercise' : s.stats.mental < 35 ? 'rest' : 'product';
    const b = S.stage >= 2 && chance(0.5) ? 'invest' : S.stage >= 1 ? (chance(0.5) ? 'sales' : 'marketing') : 'sales';
    E.setFocus(s, [a, b === a ? 'sales' : b]);
    return;
  }
  const list = [];
  // 실제 플레이어처럼: 돈이 모이면 독립, 연애·결혼 중엔 가끔 가족 시간
  if (s.mode === 'employed' && s.home.id === 'parents' && s.age >= 27) {
    const o = E.LIFE.homeOptions(s).filter((h) => h.okLoan || h.okCash).sort((a, b) => b.cost - a.cost)[0];
    if (o) E.LIFE.moveHome(s, o.id, o.okLoan && !o.okCash);
  }
  if (s.stats.mental < 40) list.push('rest');
  if (opts.includes('family') && chance(0.35)) list.push('family');
  if (s.stats.health < 40) list.push('exercise');
  if (s.mode === 'jobless') list.push('portfolio', 'study');
  else list.push('work', pick(['study', 'side', 'jobprep', 'network', 'exercise']));
  E.setFocus(s, list.filter((x) => opts.includes(x)).slice(0, 2));
}

function resolvePending(s) {
  const p = s.pending;
  if (p.kind === 'event') {
    const ev = E.EV[p.id];
    const ch = E.visibleChoices(s, ev);
    E.choose(s, Math.floor(Math.random() * ch.length));
  } else if (p.kind === 'apply') {
    let guard = 0;
    while (s.app && guard++ < 10) {
      const a = s.app;
      if (a.stage === 'pick') {
        const ts = E.appTypes(s).filter((t) => t.chance >= 0.3);
        E.appChooseType(s, (ts.length ? pick(ts) : pick(E.appTypes(s))).id);
      } else if (a.stage === 'doc') E.appDoc(s);
      else if (a.stage === 'coding') E.appCoding(s);
      else if (a.stage === 'interview') E.appInterview(s, Math.floor(Math.random() * E.EV[a.q].choices.length));
      else if (a.stage === 'offer') {
        if (chance(0.3)) E.appNegotiate(s);
        if (s.app && s.app.stage === 'offer') E.appAccept(s);
      } else E.closeApp(s);
    }
  } else if (p.kind === 'dev') {
    E.devResolve(s, [0.8, 1, 1.5][Math.floor(Math.random() * 3)]);
  } else if (p.kind === 'found') {
    const r = E.foundCapitalRange(s);
    const cofs = cofounderOptions(s).filter((c) => c.ok);
    E.foundStart(s, { sector: pick(SECTORS).id, capital: Math.round((r.min + r.max) / 2), cofounder: pick(cofs).id, ceoPay: pick([200, 400]) });
  }
}

for (let i = 0; i < N; i++) {
  try {
    const s = E.createGame(null, E.rollBirth());
    let guard = 0;
    while (!s.ending && guard++ < 3000) {
      if (s.pending) { resolvePending(s); continue; }
      if (s.t % 3 === 0) smartFocus(s);
      // 생활비 대출 경고가 뜨면 대표 월급을 올린다 (실제 플레이어처럼)
      if (s.mode === 'ceo' && s.debt > 0) s.startup.ceoPay = 400;
      if (E.canApply(s) && s.mode === 'jobless' && chance(0.5)) E.requestApply(s);
      if (E.canFound(s) && chance(0.003)) E.requestFound(s);
      E.tick(s);
      if (s.t % 7 === 0) { const st = E.statusList(s); for (const x of st.status) statusSeen[x.name] = (statusSeen[x.name] || 0) + 1; for (const x of st.traits) traitSeen[x.name.replace(/ ×[0-9]+/, '')] = (traitSeen[x.name.replace(/ ×[0-9]+/, '')] || 0) + 1; }
      // 직렬화 왕복 검사
      if (s.t % 97 === 0) {
        const r = E.deserialize(E.serialize(s));
        if (r.t !== s.t) throw new Error('serialize mismatch');
      }
    }
    if (!s.ending) throw new Error('no ending after 2000 steps, t=' + s.t + ' pending=' + JSON.stringify(s.pending));
    endings[s.ending] = (endings[s.ending] || 0) + 1;
    if (s.ending === 'end_bankrupt') { const k = (s.lastStartup || s.startup ? 'founder' : 'nonfounder') + ':' + s.mode + ':' + (s.home.id); bkMode[k] = (bkMode[k] || 0) + 1; }
    if (process.env.DEBUG === s.ending && !globalThis.shown) { globalThis.shown = 1; console.log(s.log.slice(-40).map((l) => l.d + ' ' + l.tag + ': ' + l.msg + ' ' + l.delta).join('\n')); }
    titles[s.result.title] = (titles[s.result.title] || 0) + 1;
    months += s.t;
    if (s.startupCount) founded++;
    origins[s.originName] = (origins[s.originName] || 0) + 1;
    if (s.love.everMarried) life.married++;
    life.kids += s.kids.length;
    if (s.gender === 'M') { life.male++; if (s.flags.milDone) life.mil++; if (s.log.some((l) => l.msg.startsWith('산업기능요원 복무'))) life.skw++; }
    if (s.flags.ownHome) life.own++;
    if (s.home.id !== 'parents') life.moved++;
    if (s.log.some((l) => l.msg.includes('생활비가 바닥나'))) life.debt++;
    if (s.flags.depressionHad) life.depression++;
    startAge += s.careerAge || 0;
    maxSal += s.maxSalary;
  } catch (e) {
    errors++;
    if (errors <= 5) console.error(e);
  }
}
console.log(`games=${N} errors=${errors} avgMonths=${(months / N).toFixed(0)} founded=${founded} avgMaxSalary=${(maxSal / N).toFixed(0)}`);
console.log('origins', Object.entries(origins).sort((a, b) => b[1] - a[1]), 'avgCareerStartAge', (startAge / N).toFixed(1));
console.log('life', JSON.stringify(life));
if (process.env.STATUS) { console.log('status', JSON.stringify(statusSeen)); console.log('traits', JSON.stringify(traitSeen)); }
if (process.env.BK) console.log('bankrupt', JSON.stringify(bkMode));
console.log('endings', Object.entries(endings).sort((a, b) => b[1] - a[1]));
console.log('titles', Object.entries(titles).sort((a, b) => b[1] - a[1]));
