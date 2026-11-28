// 게임 기본 데이터. 수치는 기획서 1차 밸런스 값.

export const START_YEAR = 2026;

export const ORIGINS = [
  { id: 'seoul_cs', name: '인서울 컴공', p: 15, age: [24, 26], skill: 35, network: 30, assets: 300, desc: '대기업 서류 통과율 +15%' },
  { id: 'local_cs', name: '지방대 컴공', p: 25, age: [24, 27], skill: 28, network: 15, assets: 200, desc: '기본값' },
  { id: 'bootcamp', name: '비전공 부트캠프', p: 20, age: [25, 29], skill: 22, network: 25, assets: 100, desc: '부트캠프 동기 인맥, 첫 6개월 학습 효율 +20%' },
  { id: 'academy', name: '국비지원 학원', p: 15, age: [24, 30], skill: 18, network: 10, assets: 50, desc: '첫 취업은 SI 확률 높음' },
  { id: 'self', name: '고졸 독학', p: 7, age: [20, 23], skill: 20, network: 5, assets: 30, desc: '서류 통과율 -20%, 실력 성장 +15%' },
  { id: 'abroad', name: '해외 CS 학위', p: 5, age: [25, 27], skill: 38, network: 20, assets: 500, desc: '외국계 서류 통과율 +25%' },
  { id: 'switch', name: '전직 개발자 전환', p: 13, age: [28, 33], skill: 15, network: 30, assets: 1500, desc: '이전 직업 하나 부여, 인맥 높음' },
];

export const PREV_JOBS = ['기획자', '디자이너', '회계사', '영업직', '교사', '마케터'];

export const FAMILIES = [
  { id: 'rich', name: '자산가 집안', p: 3, assets: 20000, startup: true, desc: '용돈 넉넉, 유학 가능' },
  { id: 'comfy', name: '넉넉함', p: 12, assets: 5000, startup: true, noLiving: true, desc: '용돈 넉넉, 유학 가능, 생활비 걱정 없음' },
  { id: 'normal', name: '보통', p: 55, assets: 0, desc: '기본값' },
  { id: 'tight', name: '빠듯함', p: 25, assets: 0, desc: '등록금 직접 부담, 취준 중 아르바이트, 멘탈 회복 -10%' },
  { id: 'loan', name: '형편이 어려움', p: 5, assets: 0, desc: '대학 진학 시 학자금 대출 -2000만, 등록금 직접 부담' },
];

export const TALENTS = [
  { id: 'algo', name: '알고리즘 감각', desc: '코딩테스트 통과율 +20%' },
  { id: 'talk', name: '말빨', desc: '면접·연봉협상 성공률 +15%' },
  { id: 'iron', name: '강철 체력', desc: '건강 감소 -30%' },
  { id: 'debug', name: '디버깅 직감', desc: '장애 이벤트 성공률 +20%' },
  { id: 'otaku', name: '덕업일치', desc: '사이드 프로젝트 효과 2배' },
  { id: 'nunchi', name: '눈치', desc: '사내 정치 이벤트 결과 개선' },
  { id: 'plain', name: '평범함', desc: '효과 없음. 대신 특별한 문구' },
];

export const PERSONALITIES = [
  { id: 'perfect', name: '완벽주의', desc: '실력 성장 +10%, 멘탈 감소 +15%' },
  { id: 'optimist', name: '낙천적', desc: '멘탈 감소 -20%' },
  { id: 'ambitious', name: '야심가', desc: '이직·승진 확률 +10%, 번아웃 확률 +10%' },
  { id: 'balance', name: '워라밸 중시', desc: '건강·멘탈 감소 -15%, 승진 확률 -10%' },
  { id: 'introvert', name: '내향적', desc: '인맥 성장 -20%, 집중 업무 효율 +10%' },
];

export const FIELDS = [
  { id: 'backend', name: '백엔드' },
  { id: 'frontend', name: '프론트엔드' },
  { id: 'mobile', name: '모바일' },
  { id: 'data', name: '데이터·AI' },
  { id: 'infra', name: '인프라·DevOps' },
  { id: 'game', name: '게임 클라이언트' },
];

export const COMPANY_PREFIX = ['코드', '브릭', '넥스트', '루프', '판교', '오픈', '블루', '스택', '픽셀', '노바', '하이브', '링크'];
export const COMPANY_SUFFIX = ['웨이브', '랩스', '플랫폼', '소프트', '웍스', '테크', '스튜디오', '페이', '마켓', '클라우드'];

// culture: [좋음, 보통, 나쁨] 가중치, overtime: [낮음, 보통, 높음] 가중치
export const COMPANY_TYPES = [
  { id: 'big', name: '대형 IT 플랫폼', salary: [5000, 6000], req: 55, raise: [3, 6], promoMod: -0.1, culture: [4, 5, 1], overtime: [3, 5, 2], desc: '안정적, 승진 느림, 이직 유리' },
  { id: 'foreign', name: '외국계 빅테크', salary: [6500, 8000], req: 70, raise: [4, 8], promoMod: 0, culture: [5, 4, 1], overtime: [5, 4, 1], desc: '영어 면접, 정리해고 잦음' },
  { id: 'unicorn', name: '유니콘 스타트업', salary: [4500, 5500], req: 50, raise: [4, 8], promoMod: 0.05, startup: true, options: true, culture: [3, 5, 2], overtime: [1, 5, 4], desc: '스톡옵션, 투자 상황에 따라 흥망' },
  { id: 'early', name: '초기 스타트업', salary: [3500, 4500], req: 30, raise: [3, 8], promoMod: 0.1, startup: true, options: true, culture: [3, 4, 3], overtime: [1, 4, 5], desc: '성장 빠름, 폐업 위험, 스톡옵션 대박 가능' },
  { id: 'finance', name: '금융권 IT', salary: [4800, 5500], req: 45, raise: [3, 5], promoMod: -0.05, culture: [3, 5, 2], overtime: [6, 3, 1], desc: '안정적, 레거시 많음, 워라밸 좋음' },
  { id: 'gameco', name: '게임사', salary: [4000, 5000], req: 45, raise: [3, 7], promoMod: 0, culture: [2, 5, 3], overtime: [1, 3, 6], desc: '크런치, 출시 성과급' },
  { id: 'si', name: 'SI·SM 업체', salary: [3000, 3800], req: 15, raise: [3, 4], promoMod: 0, culture: [1, 4, 5], overtime: [1, 3, 6], desc: '서류 쉬움, 파견·야근 많음' },
  { id: 'sme', name: '중소 솔루션 회사', salary: [3200, 4000], req: 25, raise: [3, 5], promoMod: 0, culture: [2, 6, 2], overtime: [3, 5, 2], desc: '평범함, 이직 발판' },
];

export const CULTURES = ['좋음', '보통', '나쁨'];
export const OVERTIMES = ['낮음', '보통', '높음'];
export const OVERTIME_MULT = [0.6, 1.0, 1.6];

export const RANKS = [
  { name: '주니어', mult: 1.0 },
  { name: '미들', mult: 1.3 },
  { name: '시니어', mult: 1.7 },
  { name: '테크 리드', mult: 2.0, managerName: '개발 팀장' },
  { name: 'CTO', mult: 2.5, managerName: 'VP of Engineering' },
];

// 회사원 집중
// 회사원 집중. sub: 세부 능력치 월 변화 (코딩 coding, 알고리즘 algo, 설계 design, 소통 comm)
export const FOCUS = {
  work: { name: '업무 몰입', sub: { coding: 1.1, design: 1.0, algo: 0.3, comm: 0.3, focus: 0.25 }, mental: -0.9, health: -1.0, network: 0.3, desc: '코딩·설계↑ 승진 점수 +2' },
  portfolio: { name: '포트폴리오 만들기', sub: { coding: 1.3, design: 0.8, algo: 0.3, docs: 0.3, persist: 0.1 }, mental: -1.0, health: -0.3, network: 0, desc: '코딩↑ 서류 통과율 상승' },
  study: { name: '알고리즘·CS 공부', sub: { algo: 2.6, design: 0.8, coding: 0.5, learn: 0.35 }, mental: -1.0, health: -0.5, network: 0, desc: '알고리즘↑ 코테 대비' },
  side: { name: '사이드 프로젝트', sub: { coding: 1.2, design: 0.6, curiosity: 0.35 }, mental: -0.5, health: -0.5, network: 0.3, desc: '코딩↑ 대박 이벤트 가능' },
  jobprep: { name: '이직 준비', sub: { algo: 0.8, coding: 0.2, comm: 0.4, confidence: 0.15, adapt: 0.15 }, mental: -1.0, health: 0, network: 0.2, desc: '이직 기회 +, 지원 가능' },
  network: { name: '네트워킹', sub: { talk: 1.2, negotiate: 0.6, confidence: 0.2 }, mental: -0.3, health: -0.3, network: 1.5, desc: '인맥·소통↑' },
  speak: { name: '발표·글쓰기', sub: { present: 2.0, docs: 1.5, talk: 0.5, confidence: 0.35 }, mental: -0.6, health: 0, network: 0.4, desc: '소통↑ 면접·협상 유리' },
  exercise: { name: '운동', sub: { persist: 0.25, resilience: 0.12 }, skill: 0, mental: 0.5, health: 2.0, network: 0, desc: '건강 회복' },
  rest: { name: '휴식', sub: { resilience: 0.18 }, skill: -0.3, mental: 2.5, health: 1.0, network: 0, desc: '번아웃 게이지 -10' },
  family: { name: '가족·연인과 시간', mental: 1.5, health: 0.3, network: 0, sub: { talk: 0.3, resilience: 0.12 }, desc: '애정도↑ 멘탈↑ (승진 점수 조금↓)' },
};
export const FOCUS_EMPLOYED = ['work', 'study', 'side', 'jobprep', 'network', 'speak', 'exercise', 'rest'];
export const FOCUS_JOBLESS = ['portfolio', 'study', 'side', 'network', 'speak', 'exercise', 'rest'];

// 대표 집중
export const CEO_FOCUS = {
  product: { name: '제품 개발', desc: '완성도 +5/월, 실력 +0.5, 멘탈 -1' },
  sales: { name: '고객 인터뷰·영업', desc: '사용자 증가 +40%, 인맥 +0.8' },
  invest: { name: '투자 유치', desc: '투자 미팅 확률 +30% (프리 IPO 이후에는 상장 주관사 미팅), 멘탈 -2' },
  hire: { name: '채용', desc: '매달 채용 기회. 좋은 사람이 오면 개발 가속' },
  team: { name: '팀 관리', desc: '핵심 인력 퇴사·갈등 감소' },
  marketing: { name: '마케팅', desc: '사용자 증가 +60%, 소진액 +300' },
  cost: { name: '비용 절감', desc: '월 지출 -15%, 팀 사기 조금씩↓' },
  quality: { name: '품질·안정화', desc: '이탈 -40%, 서버 장애↓, 완성도 +1/월' },
  partner: { name: '제휴·파트너십', desc: '가끔 제휴 계약금이 들어온다, 인맥↑ (시드 투자 단계부터)' },
  pr: { name: '브랜딩·PR', desc: '사용자 증가 +20%, 언론 노출↑, 소진액 +150' },
  // 개인 생활
  rest: { name: '휴식', desc: '멘탈 +2, 건강 +1' },
  exercise: { name: '운동', desc: '건강 +2, 멘탈 +0.5' },
  selfdev: { name: '자기계발', desc: '코딩·설계·알고리즘↑, 멘탈 -0.5' },
};

export const SECTORS = [
  { id: 'b2b', name: 'B2B SaaS', growth: 0.049, burn: 200, arpu: 0.5, valueMult: 12, cap: 200000, desc: '느린 성장, 안정적 매출. 영업이 중요' },
  { id: 'commerce', name: '커머스', growth: 0.084, burn: 400, arpu: 0.06, valueMult: 4, cap: 5000000, desc: '빠른 성장, 마케팅비 소진 큼' },
  { id: 'ai', name: 'AI 서비스', growth: 0.084, burn: 400, arpu: 0.15, valueMult: 20, cap: 3000000, desc: '투자 쉬움, 경쟁사 등장 2배' },
  { id: 'game', name: '게임', growth: 0.063, burn: 250, arpu: 0.1, valueMult: 8, cap: 5000000, desc: '운에 크게 좌우됨' },
  { id: 'fintech', name: '핀테크', growth: 0.042, burn: 350, arpu: 0.2, valueMult: 15, cap: 3000000, desc: '규제 이벤트. 금융권 경력 보정' },
  { id: 'edu', name: '에듀테크', growth: 0.056, burn: 100, arpu: 0.12, valueMult: 6, cap: 1000000, desc: '무난함. 부트캠프 출신 보정' },
];

export const STARTUP_STAGES = ['아이디어', 'MVP', 'PMF 탐색', '시드 투자', '시리즈 A', '시리즈 B 이후'];
export const ROUND_NAMES = ['시드', '시리즈 A', '시리즈 B', '시리즈 C', '시리즈 D', '프리 IPO'];
export const ROUND_MIN_VAL = [20000, 150000, 800000, 3000000, 8000000, 20000000];
export const ROUND_DILUTION = [0.12, 0.15, 0.12, 0.10, 0.08, 0.06];
// 라운드별 기업가치 상한 (만원): 시드 60억, A 400억, B 2,000억, C 6,000억, D 1.5조, 프리 IPO 4조
export const ROUND_MAX_VAL = [600000, 4000000, 20000000, 60000000, 150000000, 400000000];
// 다음 라운드까지 최소 간격 (개월)
export const ROUND_GAP = 10;
// 매출 기반 기업가치 배수 보정
export const REV_VALUE_K = 0.6;
export const ROUND_REV_TARGET = [600, 6000, 30000, 120000, 300000, 600000];
export const ROUND_USER_TARGET = [5000, 50000, 300000, 1500000, 4000000, 6000000];

export const MARKETS = {
  normal: { name: '보통', msg: '시장이 평소 분위기로 돌아왔습니다', doc: 0, salary: 1, w: 4 },
  boom: { name: '채용 호황', msg: '개발자 모시기 경쟁이 시작됐습니다', doc: 0.2, salary: 1.15, w: 2 },
  freeze: { name: '채용 한파', msg: '투자 시장이 얼어붙었습니다', doc: -0.25, salary: 1, w: 2 },
  ai: { name: 'AI 전환기', msg: '모든 회사가 AI를 외치기 시작했습니다', doc: 0, salary: 1, w: 2 },
};


export const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'];
export const GIVEN = ['개발', '민준', '서연', '도윤', '하은', '지호', '수아', '예준', '지우', '건우', '서윤', '현우', '지민', '유진', '태윤', '소율', '준서', '다은', '시우', '채원', '코딩', '버그', '로그'];

export const FOCUS_MAX = 2;
// 대표의 회사 경영 방침은 3개까지
export const CEO_FOCUS_MAX = 3;
export const TICK_MS = 1200;
