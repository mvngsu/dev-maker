// 볼거리 이벤트: 상장(award)과 신문 기사(news).
// style: 'award' | 'news' — 화면에서 상장·신문 1면 모양으로 보여 준다.
// headline: 큰 제목, paper: 신문 이름(news), prize: 상 이름(award)
import { statCheck as sc, employed, ceo, yearsAt } from '../rules.js';

const su = (s) => s.startup;
const st = (s) => s.stats;
const grow = (s, g, pct) => g.apply({ users: Math.round(su(s).users * pct) + 50 });

export const SPOTLIGHT_EVENTS = [
  // ───── 회사원: 상 ─────
  {
    id: 'aw_month', title: '이달의 우수사원', type: 'choice', tag: 'release', style: 'award', cooldown: 18,
    prize: '이달의 우수사원',
    headline: (s) => `${s.name} 님`,
    weight: (s) => 0.6 + (s.focus.includes('work') ? 0.8 : 0) + st(s).skill / 120,
    cond: (s) => employed(s) && s.t - s.company.joinedT >= 4,
    text: '위 사람은 맡은 일을 성실히 해내며 동료들에게 귀감이 되었기에 이 상을 드립니다. 상품: 백화점 상품권 30만원.',
    choices: [
      { label: '팀원들에게 커피를 쏜다', effects: { assets: 20, network: 3, mental: 5, promo: 4, log: '이달의 우수사원에 뽑혔다. 상품권으로 팀에 커피를 돌렸다' } },
      { label: '상품권은 조용히 챙긴다', effects: { assets: 30, mental: 6, promo: 4, log: '이달의 우수사원에 뽑혔다' } },
    ],
  },
  {
    id: 'aw_hack', title: '사내 해커톤 우승', type: 'choice', tag: 'release', style: 'award', cooldown: 24,
    prize: '사내 해커톤 대상',
    headline: (s) => `${s.name} 님 팀`,
    weight: (s) => 0.4 + (st(s).coding > 50 ? 0.5 : 0),
    cond: (s) => employed(s) && ['big', 'unicorn', 'foreign', 'gameco', 'finance'].includes(s.company.type),
    text: '48시간 동안 만든 사내 업무 자동화 봇이 대상을 받았다. 상금 200만원. 임원이 정식 서비스로 키워 보자고 한다.',
    choices: [
      { label: '정식 프로젝트로 맡는다', effects: { assets: 100, coding: 2, design: 2, promo: 8, mental: -2, log: '해커톤 대상작을 정식 프로젝트로 맡았다' } },
      { label: '상금만 받고 본업으로', effects: { assets: 200, mental: 6, log: '해커톤에서 대상을 받았다' } },
    ],
  },
  {
    id: 'aw_year', title: '올해의 개발자', type: 'choice', tag: 'release', style: 'award', cooldown: 36,
    prize: '올해의 개발자상',
    headline: (s) => `${s.name} 님`,
    weight: (s) => (s.monthOf().m === 12 ? 2.5 : 0) * (st(s).skill >= 55 ? 1 : 0.3),
    cond: (s) => employed(s) && s.t - s.company.joinedT >= 10,
    text: '연말 시상식. 대표가 직접 이름을 불렀다. 상금으로 연봉의 10%가 나온다.',
    choices: [
      { label: '단상에 올라 소감을 말한다', hint: '발표', check: (s) => sc(st(s).comm, 45),
        success: { mental: 10, network: 5, promo: 10, log: '올해의 개발자상 — 소감 한마디에 박수가 쏟아졌다', run: (s, g) => g.apply({ assets: Math.round(s.salary * 0.1) }) },
        fail: { tag: 'feat', mental: 4, promo: 8, log: '올해의 개발자상 — 소감은 버벅였지만 상은 상이다', run: (s, g) => g.apply({ assets: Math.round(s.salary * 0.1) }) } },
      { label: '짧게 인사만 한다', effects: { mental: 7, promo: 8, log: '올해의 개발자상을 받았다', run: (s, g) => g.apply({ assets: Math.round(s.salary * 0.1) }) } },
    ],
  },
  {
    id: 'aw_incident', title: '장애 대응 공로상', type: 'choice', tag: 'fix', style: 'award', cooldown: 24,
    prize: '장애 대응 공로상',
    headline: (s) => `${s.name} 님`,
    weight: (s) => (s.incidents > 0 ? 1 : 0.2),
    cond: (s) => employed(s),
    text: '새벽 3시 결제 장애를 40분 만에 복구한 공로를 인정합니다. 부상: 휴가 2일.',
    choices: [
      { label: '휴가를 바로 쓴다', effects: { mental: 8, health: 3, promo: 3, log: '장애 대응 공로상을 받고 이틀 쉬었다' } },
      { label: '회고 문서를 써서 공유한다', effects: { design: 2, network: 3, promo: 6, log: '장애 대응 공로상 — 회고 문서가 사내 필독서가 됐다' } },
    ],
  },
  {
    id: 'aw_mentor', title: '베스트 멘토상', type: 'choice', tag: 'feat', style: 'award', cooldown: 30,
    prize: '베스트 멘토상',
    headline: (s) => `${s.name} 님`,
    weight: 0.6,
    cond: (s) => employed(s) && s.rank >= 1,
    text: '신입 사원 설문에서 "가장 도움이 된 선배" 1위로 뽑혔습니다.',
    choices: [{ label: '고맙다고 답장을 보낸다', effects: { comm: 2, network: 4, mental: 6, promo: 4, log: '베스트 멘토상을 받았다' } }],
  },
  {
    id: 'aw_long', title: '장기근속 표창', type: 'choice', tag: 'chore', style: 'award', cooldown: 60,
    prize: '장기근속 표창',
    headline: (s) => `${s.name} 님 · ${Math.floor(yearsAt(s))}년 근속`,
    weight: 1.2,
    cond: (s) => employed(s) && yearsAt(s) >= 5,
    text: (s) => `[회사이름]과 함께한 ${Math.floor(yearsAt(s))}년에 감사드립니다. 부상: 금 열 돈과 리프레시 휴가.`,
    choices: [
      { label: '금은 팔아서 저축한다', effects: { assets: 400, mental: 4, log: '장기근속 표창을 받았다' } },
      { label: '금은 기념으로 간직한다', effects: { mental: 9, log: '장기근속 표창 — 금 열 돈은 서랍에 넣어 뒀다' } },
    ],
  },
  {
    id: 'aw_patent', title: '특허 등록', type: 'choice', tag: 'release', style: 'award', once: true,
    prize: '특허증',
    headline: (s) => `발명자 ${s.name}`,
    weight: (s) => (st(s).design >= 55 ? 0.6 : 0.15),
    cond: (s) => employed(s),
    text: '작년에 낸 "분산 캐시 무효화 방법" 특허가 등록됐다. 회사에서 직무발명 보상금이 나온다.',
    choices: [{ label: '특허증을 액자에 넣는다', effects: { assets: 300, design: 2, mental: 8, network: 2, log: '내 이름이 들어간 특허가 등록됐다' } }],
  },

  // ───── 회사원: 신문·매체 ─────
  {
    id: 'nw_interview', title: 'IT 매체 인터뷰', type: 'choice', tag: 'feat', style: 'news', cooldown: 36,
    paper: '테크데일리',
    headline: (s) => `"코드는 결국 사람이 읽는 글" — ${s.company ? s.company.name : ''} ${s.name} 개발자`,
    weight: (s) => (st(s).skill >= 60 ? 0.8 : 0.1),
    cond: (s) => employed(s),
    text: '최근 오픈소스로 공개한 라이브러리가 화제가 되며 IT 전문지 인터뷰 요청이 왔다.',
    choices: [
      { label: '인터뷰에 응한다', hint: '소통', check: (s) => sc(st(s).comm, 40),
        success: { network: 8, mental: 6, log: '인터뷰 기사가 나갔다. 링크드인 메시지가 폭주했다', run: (s, g) => g.addMod('jobOffer', 1.5, 6, { tag: 'famous' }) },
        fail: { tag: 'chore', network: 3, mental: -2, log: '인터뷰가 나갔다. 제목이 내가 한 말과 조금 다르다' } },
      { label: '정중히 거절한다', effects: { log: '인터뷰는 거절했다' } },
    ],
  },
  {
    id: 'nw_conf', title: '발표 영상 화제', type: 'choice', tag: 'feat', style: 'news', cooldown: 36,
    paper: '개발자 커뮤니티 핫게',
    headline: (s) => `조회수 10만 돌파한 "${s.name}의 장애 회고" 발표`,
    weight: (s) => (s.focus.includes('speak') || s.focus.includes('network') ? 1 : 0.25),
    cond: (s) => employed(s) && st(s).comm >= 35,
    text: '컨퍼런스에서 한 20분짜리 발표가 개발자 커뮤니티 인기글에 올랐다.',
    choices: [{ label: '댓글을 하나하나 읽어 본다', effects: { network: 7, comm: 2, mental: 5, log: '발표 영상이 개발자 커뮤니티에서 화제가 됐다' } }],
  },

  // ───── 창업: 신문·방송 ─────
  {
    id: 'nw_growth', title: '경제신문 1면', type: 'choice', tag: 'release', style: 'news', cooldown: 24,
    paper: '한국경제일보',
    headline: (s) => `${su(s).name}, 창업 ${Math.max(1, Math.round((s.t - su(s).foundedT) / 12))}년 만에 매출 급성장`,
    weight: (s) => (s.revenue() > 0 ? 1.2 : 0),
    cond: (s) => ceo(s) && su(s).stage >= 2,
    text: (s) => `"${su(s).name}"의 월 매출이 ${s.fmt(s.revenue())}을 넘어섰다는 기사가 경제면에 실렸다. 기사를 본 사람들이 서비스를 찾기 시작했다.`,
    choices: [
      { label: '기사를 SNS에 공유한다', effects: { mental: 8, network: 4, log: '경제신문에 우리 회사 기사가 실렸다. 가입자가 몰려들었다', run: (s, g) => grow(s, g, 0.2) } },
      { label: '투자사들에게 기사를 돌린다', effects: { mental: 6, network: 3, log: '기사를 투자사에 돌렸다. 미팅 요청이 들어온다', run: (s, g) => { su(s).pitchBonus = Math.max(su(s).pitchBonus || 0, 0.15); grow(s, g, 0.1); } } },
    ],
  },
  {
    id: 'nw_top10', title: '주목할 스타트업 10', type: 'choice', tag: 'release', style: 'news', cooldown: 36,
    paper: '스타트업 투데이',
    headline: (s) => `${s.monthOf().y} 주목할 스타트업 10 — ${su(s).name} 선정`,
    weight: 0.8,
    cond: (s) => ceo(s) && su(s).stage >= 1,
    text: (s) => `"${su(s).name}"이(가) 올해 주목할 스타트업 10곳에 뽑혔다. 채용 공고에 지원자가 늘었다.`,
    choices: [{ label: '팀원들과 기사를 돌려 본다', effects: { mental: 6, network: 5, log: '주목할 스타트업 10에 선정됐다', run: (s) => { su(s).morale = Math.min(100, su(s).morale + 8); su(s).candT = -1; } } }],
  },
  {
    id: 'nw_tv', title: '방송 출연 제의', type: 'choice', tag: 'feat', style: 'news', cooldown: 48,
    paper: '저녁 뉴스 · 청년 창업 특집',
    headline: (s) => `"월급 대신 꿈을 택했다" — ${su(s).name} ${s.name} 대표`,
    weight: 0.6,
    cond: (s) => ceo(s) && su(s).stage >= 2,
    text: '방송국에서 청년 창업 특집에 출연해 달라는 연락이 왔다. 촬영에 이틀이 든다.',
    choices: [
      { label: '출연한다', hint: '발표', check: (s) => sc(st(s).comm * 0.7 + st(s).network * 0.3, 40),
        success: { mental: 8, network: 6, log: '방송이 나간 날 서버가 터질 뻔했다', run: (s, g) => grow(s, g, 0.35) },
        fail: { tag: 'chore', mental: -3, log: '방송에 나갔다. 긴장해서 말을 더듬었지만 가입자는 조금 늘었다', run: (s, g) => grow(s, g, 0.08) } },
      { label: '제품에 집중하겠다며 거절한다', effects: { product: 3, log: '방송 출연을 거절하고 제품에 집중했다' } },
    ],
  },
  {
    id: 'nw_featured', title: '앱스토어 추천', type: 'choice', tag: 'release', style: 'news', cooldown: 30,
    paper: '앱스토어 · 오늘의 추천',
    headline: (s) => `에디터가 고른 이번 주 앱 — ${su(s).name}`,
    weight: (s) => (su(s).product >= 60 ? 1 : 0.2),
    cond: (s) => ceo(s) && su(s).stage >= 1 && su(s).sector !== 'b2b',
    text: '앱스토어 메인에 우리 서비스가 걸렸다. 다운로드 그래프가 수직으로 솟는다.',
    choices: [{ label: '서버 증설을 서두른다 (300만)', effects: { cash: -300, mental: 6, log: '앱스토어 메인 추천에 올랐다', run: (s, g) => grow(s, g, 0.3) } }],
  },
  {
    id: 'nw_viral', title: '인플루언서 리뷰', type: 'choice', tag: 'release', style: 'news', cooldown: 30,
    paper: 'SNS 실시간 트렌드',
    headline: (s) => `#${su(s).name.replace(/\s/g, '')} 실시간 트렌드 1위`,
    weight: 0.6,
    cond: (s) => ceo(s) && su(s).stage >= 1 && ['game', 'edu', 'commerce', 'fintech', 'ai'].includes(su(s).sector),
    text: '구독자 200만 유튜버가 우리 서비스를 "인생템"이라고 소개했다.',
    choices: [
      { label: '감사 인사와 협업을 제안한다', effects: { network: 4, mental: 6, log: '인플루언서 리뷰로 사용자가 폭증했다', run: (s, g) => grow(s, g, 0.4) } },
      { label: '이 기회에 유료 전환 이벤트를 연다', effects: { mental: 4, log: '바이럴을 타고 유료 전환 이벤트를 열었다', run: (s, g) => { grow(s, g, 0.2); su(s).arpuMult *= 1.05; } } },
    ],
  },
  {
    id: 'nw_case', title: '고객 성공 사례 기사', type: 'choice', tag: 'release', style: 'news', cooldown: 30,
    paper: '전자신문',
    headline: (s) => `대기업도 쓰는 ${su(s).name}, 업무 시간 40% 단축`,
    weight: 0.8,
    cond: (s) => ceo(s) && su(s).stage >= 2 && su(s).sector === 'b2b',
    text: '고객사가 우리 도입 사례를 언론에 소개했다. 비슷한 회사들에서 도입 문의가 들어온다.',
    choices: [{ label: '영업팀에 문의를 넘긴다', effects: { mental: 6, network: 3, log: '고객 사례 기사 덕에 기업 계약이 하나 더 생겼다 (월 +300만)', run: (s) => { su(s).contractRev += 300; } } }],
  },
  {
    id: 'nw_grant', title: '정부 지원사업 선정', type: 'choice', tag: 'feat', style: 'award', cooldown: 36,
    prize: '창업 지원사업 선정서',
    headline: (s) => `${su(s).name} 대표 ${s.name}`,
    weight: 0.7,
    cond: (s) => ceo(s) && su(s).stage <= 3,
    text: '초기창업패키지에 선정되었습니다. 사업화 자금 5,000만원을 지원합니다. (서류 작업이 꽤 많다)',
    choices: [{ label: '서류를 밤새 쓴다', effects: { cash: 5000, mental: -3, log: '정부 지원사업에 선정됐다' } }],
  },
  {
    id: 'aw_startup', title: '올해의 스타트업', type: 'choice', tag: 'release', style: 'award', cooldown: 48,
    prize: '올해의 스타트업 대상',
    headline: (s) => `${su(s).name}`,
    weight: (s) => (s.monthOf().m === 12 ? 2 : 0.2),
    cond: (s) => ceo(s) && su(s).stage >= 3,
    text: '스타트업 어워즈에서 대상을 받았습니다. 시상식 사진이 업계 뉴스레터 첫머리에 걸렸다.',
    choices: [{ label: '팀 전체를 무대에 올린다', effects: { mental: 10, network: 6, log: '올해의 스타트업 대상을 받았다', run: (s) => { su(s).morale = Math.min(100, su(s).morale + 12); su(s).pitchBonus = Math.max(su(s).pitchBonus || 0, 0.1); } } }],
  },
  {
    id: 'nw_scandal', title: '부정적 기사', type: 'choice', tag: 'hotfix', style: 'news', cooldown: 48,
    paper: '머니투데이 · 단독',
    headline: (s) => `[단독] ${su(s).name}, 개인정보 관리 허술 의혹`,
    weight: 0.4,
    cond: (s) => ceo(s) && su(s).stage >= 2,
    text: '퇴사자 제보를 바탕으로 한 단독 기사가 떴다. 사실과 다른 내용이 섞여 있다.',
    choices: [
      { label: '공식 해명문을 낸다', hint: '소통', check: (s) => sc(st(s).comm * 0.6 + st(s).design * 0.4, 45),
        success: { mental: -2, log: '해명문이 설득력 있었다. 오히려 신뢰가 올라갔다', run: (s, g) => grow(s, g, 0.05) },
        fail: { mental: -8, log: '해명문이 역풍을 맞았다. 탈퇴가 이어졌다', run: (s, g) => g.apply({ users: -Math.round(su(s).users * 0.15) }) } },
      { label: '외부 보안 감사를 받는다 (1,000만)', effects: { cash: -1000, mental: -3, product: 3, log: '외부 보안 감사를 받아 결과를 공개했다. 논란이 가라앉았다' } },
    ],
  },
];
