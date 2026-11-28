// 창업 회사 경영: 내부 정책, 가격, 프로젝트. 수치는 만원/월 단위.

export const POLICY = {
  work: {
    label: '근무 제도',
    options: {
      normal: { name: '표준 근무', desc: '기본값', prod: 1, morale: 0, quit: 1 },
      flex: { name: '자율 출퇴근', desc: '사기 조금씩 상승', prod: 1.05, morale: 0.5, quit: 0.8 },
      fourday: { name: '주 4일제', desc: '사기↑ 퇴사↓, 개발 속도 -15%', prod: 0.85, morale: 1.5, quit: 0.5 },
      crunch: { name: '야근 문화', desc: '개발 속도 +30%, 사기↓ 퇴사↑, 대표 건강↓', prod: 1.3, morale: -2, quit: 2 },
    },
  },
  pay: {
    label: '연봉 정책',
    options: {
      low: { name: '업계 하위', desc: '1인당 월 400, 사기↓', perHead: 400, morale: -1, quit: 1.5 },
      market: { name: '시장 평균', desc: '1인당 월 500', perHead: 500, morale: 0, quit: 1 },
      high: { name: '업계 상위', desc: '1인당 월 650, 사기↑ 좋은 인재', perHead: 650, morale: 1, quit: 0.6 },
    },
  },
  welfare: {
    label: '복지',
    options: {
      none: { name: '최소', desc: '비용 없음, 사기↓', perHead: 0, morale: -0.5 },
      basic: { name: '보통', desc: '1인당 월 50', perHead: 50, morale: 0 },
      rich: { name: '풍족', desc: '1인당 월 150, 사기↑', perHead: 150, morale: 1 },
    },
  },
  office: {
    label: '근무 형태',
    options: {
      office: { name: '사무실 출근', desc: '사무실 비용', cost: 1, prod: 1, morale: 0 },
      remote: { name: '전면 원격', desc: '사무실 비용 대폭↓, 사기↑, 협업 -5%', cost: 0.2, prod: 0.95, morale: 0.5 },
    },
  },
};

export const PRICE = {
  free: { name: '완전 무료', desc: '매출 없음, 사용자 증가 +40%', arpu: 0, growth: 1.4 },
  low: { name: '저가', desc: '객단가 60%, 사용자 증가 +20%', arpu: 0.6, growth: 1.2 },
  standard: { name: '표준', desc: '기본 가격', arpu: 1, growth: 1 },
  premium: { name: '프리미엄', desc: '객단가 160%, 사용자 증가 -25%', arpu: 1.6, growth: 0.75 },
};

// skill: 성공 판정에 쓰이는 대표 능력치
export const PROJECTS = [
  { id: 'feature', name: '신기능 개발', months: 3, cost: 200, skill: 'coding', desc: '완성도 +12' },
  { id: 'refactor', name: '리팩터링·안정화', months: 2, cost: 100, skill: 'design', desc: '완성도 +5, 사기 +5, 장애 위험↓' },
  { id: 'campaign', name: '마케팅 캠페인', months: 2, cost: 600, skill: 'comm', minStage: 1, desc: '사용자 +30% +2,000명' },
  { id: 'enterprise', name: '기업 고객 영업', months: 4, cost: 300, skill: 'comm', minStage: 1, desc: '계약 매출 월 +800만 (영구)' },
  { id: 'paywall', name: '유료 플랜 개편', months: 2, cost: 150, skill: 'design', minStage: 2, desc: '객단가 +20% (영구)' },
  { id: 'aifeat', name: 'AI 기능 도입', months: 3, cost: 500, skill: 'coding', minStage: 1, desc: '완성도 +8, 기업가치 +20%' },
  // 시장 확장 5단계 (expand: 순서). 한 단계를 성공해야 다음 단계 프로젝트가 생긴다
  { id: 'segment', expand: 0, name: '시장 확장 1단계 · 신규 고객층 공략', months: 3, cost: 300, skill: 'comm', minStage: 1, cap: 1.3, desc: '시장 규모 1.3배' },
  { id: 'platform', expand: 1, name: '시장 확장 2단계 · 플랫폼·API 공개', months: 4, cost: 600, skill: 'coding', minStage: 2, cap: 1.5, desc: '시장 규모 1.5배, 완성도 +4' },
  { id: 'acquire', expand: 2, name: '시장 확장 3단계 · 경쟁사 인수', months: 3, cost: 1000, skill: 'comm', minStage: 3, cap: 1.5, desc: '시장 규모 1.5배, 사용자 +20%' },
  { id: 'adjacent', expand: 3, name: '시장 확장 4단계 · 인접 업종 진출', months: 5, cost: 1000, skill: 'design', minStage: 3, cap: 1.7, desc: '시장 규모 1.7배' },
  { id: 'global', expand: 4, name: '시장 확장 5단계 · 해외 진출', months: 6, cost: 1500, skill: 'comm', minStage: 4, cap: 2, desc: '시장 규모 2배, 사용자 +30%' },
  { id: 'workshop', name: '팀 워크숍', months: 1, cost: 300, skill: null, minTeam: 1, desc: '사기 +15' },
];

export const EXPAND_MAX = PROJECTS.filter((P) => P.cap).length;

export const HIRE_COST = 100; // 채용 비용(일회성)
export const SEVERANCE = 1500; // 해고 위로금
export const LOAN_UNIT = 5000; // 회사 대출 단위
export const LOAN_RATE = 0.005; // 월 이자율
