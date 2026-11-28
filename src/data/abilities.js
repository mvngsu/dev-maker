// 세부 능력치. 카테고리 값(coding, algo, design, comm, grit, growth)은 세부 능력의 평균이다.
// 예전 이벤트가 'coding'처럼 카테고리에 주는 변화는 세부 능력에 나뉘어 들어간다.
// 실력(skill)은 코딩·알고리즘·설계의 가중 평균.

export const CATEGORIES = [
  { id: 'coding', name: '코딩', color: '#58a6ff', subs: [['impl', '구현력'], ['debug', '디버깅'], ['test', '테스트'], ['quality', '코드 품질'], ['speed', '개발 속도']] },
  { id: 'algo', name: 'CS·알고리즘', color: '#f0883e', subs: [['ds', '자료구조'], ['algorithm', '알고리즘'], ['math', '수학적 사고'], ['solve', '문제 해결']] },
  { id: 'design', name: '설계', color: '#bc8cff', subs: [['arch', '아키텍처'], ['db', '데이터베이스'], ['infra', '클라우드·인프라'], ['security', '보안'], ['perf', '성능 최적화']] },
  { id: 'comm', name: '협업', color: '#39c5cf', subs: [['talk', '커뮤니케이션'], ['docs', '문서화'], ['lead', '리더십'], ['present', '발표'], ['negotiate', '협상']] },
  { id: 'grit', name: '정신력', color: '#db61a2', subs: [['focus', '집중력'], ['resilience', '회복탄력성'], ['confidence', '자신감'], ['persist', '끈기']] },
  { id: 'growth', name: '성장', color: '#3fb950', subs: [['learn', '학습력'], ['adapt', '적응력'], ['curiosity', '호기심']] },
];

export const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
export const SUB_CAT = Object.fromEntries(CATEGORIES.flatMap((c) => c.subs.map(([id]) => [id, c.id])));
export const SUB_NAME = Object.fromEntries(CATEGORIES.flatMap((c) => c.subs.map(([id, n]) => [id, n])));
export const DEV_CATS = ['coding', 'algo', 'design'];

// 주력 분야에 따라 카테고리 안에서 더 잘 크는 세부 능력
export const FIELD_BIAS = {
  backend: { db: 1.4, arch: 1.2, perf: 1.1 },
  frontend: { quality: 1.3, speed: 1.2, test: 1.1 },
  mobile: { quality: 1.2, perf: 1.2, test: 1.1 },
  data: { math: 1.4, db: 1.2, algorithm: 1.1 },
  infra: { infra: 1.5, security: 1.3, debug: 1.1 },
  game: { perf: 1.4, math: 1.2, speed: 1.1 },
};
