// 인생의 큰 순간: 대학 입학, 첫 입사, 결혼.
// style 로 화면에서 입학허가서·사원증·웨딩홀 그림과 신문 기사처럼 크게 보여 준다.
// 트리거: school.enterUniv → cer_admit, engine.appAccept(첫 직장) → cer_hired, life.marry → cer_wedding
const UNI_NAMES = { seoul: '한빛대학교', local: '새솔대학교', abroad: 'Pacific Institute of Technology' };
const MAJOR_NAMES = { cs: '컴퓨터공학과', other: '경영학과' };
export const uniName = (s) => UNI_NAMES[s.school?.uni] || '한빛대학교';
export const majorName = (s) => (s.school?.uni === 'abroad' && s.school?.major === 'cs' ? 'Computer Science' : MAJOR_NAMES[s.school?.major] || '컴퓨터공학과');
const WEDDING = {
  small: { place: '작은 정원', paper: '동네소식' },
  normal: { place: '라온 웨딩홀', paper: '한빛일보' },
  hotel: { place: '그랜드 호텔 크리스탈 볼룸', paper: '한빛일보' },
};
export const weddingOf = (s) => WEDDING[s.love?.weddingKind] || WEDDING.normal;

export const CEREMONY_EVENTS = [
  {
    id: 'cer_admit', title: '대학 입학', type: 'choice', tag: 'release', style: 'admit', weight: 0,
    paper: '캠퍼스 신문',
    headline: (s) => `${s.name}, ${uniName(s)} ${majorName(s)} 입학`,
    text: (s) => (s.school.uni === 'abroad'
      ? '공항에서 가족들과 오래 껴안았다. 낯선 나라의 기숙사 열쇠를 받았다.'
      : s.school.major === 'cs'
        ? '입학식 날, 과잠을 받았다. 등에 적힌 "COMPUTER SCIENCE"가 아직 어색하다.'
        : '전공은 다르지만, 개발자의 꿈은 접지 않았다.'),
    choices: [
      { label: '새내기 배움터에 간다', effects: { network: 2, mental: 3, log: '새내기 배움터에서 동기들을 사귀었다' } },
      { label: '첫 학기 시간표부터 짠다', effects: { academic: 1, mental: 2, log: '완벽한 첫 학기 시간표를 짰다' } },
    ],
  },
  {
    id: 'cer_hired', title: '첫 출근', type: 'choice', tag: 'release', style: 'hired', weight: 0,
    paper: 'IT 커리어 신문',
    headline: (s) => `${s.name}, ${s.company ? s.company.name : ''}에서 개발자로 첫발`,
    text: (s) => `사원증을 받았다. 목에 걸린 출입증이 생각보다 무겁다. 자리에는 새 노트북과 웰컴 키트가 놓여 있었다.`,
    choices: [
      { label: '팀원들에게 먼저 인사를 돌린다', effects: { network: 2, comm: 1, log: '첫날 팀원들에게 인사를 돌렸다' } },
      { label: '개발 환경부터 세팅한다', effects: { coding: 1, log: '첫날 개발 환경을 완벽하게 세팅했다' } },
      { label: '사원증 셀카를 가족에게 보낸다', effects: { mental: 4, log: '사원증 사진을 보냈더니 엄마가 프로필 사진으로 해 놨다' } },
    ],
  },
  {
    id: 'cer_wedding', title: '결혼식', type: 'choice', tag: 'release', style: 'wedding', weight: 0,
    paper: (s) => weddingOf(s).paper,
    headline: (s) => `${s.name} ♥ ${s.love.partner}, 백년가약을 맺다`,
    text: (s) => `${weddingOf(s).place}. 하객들의 박수 속에 ${s.love.partner}의 손을 잡고 걸었다. ${s.love.weddingKind === 'hotel' ? '샹들리에 불빛이 눈부셨다.' : s.love.weddingKind === 'small' ? '꽃잎이 바람에 날렸다.' : '부모님이 눈시울을 붉혔다.'}`,
    choices: [
      { label: '혼인 서약을 직접 쓴다', effects: { comm: 1, log: '', run: (s, g) => g.affection(6) } },
      { label: '축가를 직접 부른다', effects: { mental: 3, network: 1, log: '', run: (s, g) => g.affection(4) } },
      { label: '"사랑합니다!" 크게 외친다', effects: { mental: 4, log: '', run: (s, g) => g.affection(3) } },
    ],
  },
];
