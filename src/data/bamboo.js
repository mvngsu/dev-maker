// 대나무숲: 가상의 익명 직장인 커뮤니티. 글 제목만 보인다.
// 각 항목: cond(s) 가 참일 때 후보. text(s) 로 제목 생성.

const cn = (s) => (s.company ? s.company.name : s.startup ? s.startup.name : '');

export const BAMBOO = [
  { w: 3, cond: (s) => s.company, text: (s) => `${cn(s)} 다니는 사람 있음? 분위기 어떰` },
  { w: 2, cond: (s) => s.company, text: (s) => `${cn(s)} 이번 성과급 얼마 나왔음?` },
  { w: 2, cond: (s) => s.company && s.company.culture === 2, text: (s) => `${cn(s)} 팀장 또 회의 잡음 ㅋㅋ` },
  { w: 2, cond: (s) => s.company && s.company.overtime === 2, text: (s) => `${cn(s)} 밤 11시에 불 켜진 거 실화?` },
  { w: 3, cond: (s) => s.flags.outage && s.flags.outage > s.t, text: (s) => `어제 ${cn(s)} 결제 안 되던데 무슨 일임` },
  { w: 3, cond: (s) => s.flags.blogViral && s.flags.blogViral > s.t, text: (s) => `${s.name} 블로그 글 읽어봤는데 괜찮더라` },
  { w: 3, cond: (s) => s.flags.mentee_neglect && s.t >= s.flags.mentee_neglect, text: () => '사수가 위키 링크 하나 주고 끝인데 정상임?' },
  { w: 2, cond: (s) => s.market === 'freeze', text: () => '요즘 신입 채용 아예 안 하는 듯' },
  { w: 2, cond: (s) => s.market === 'freeze', text: () => '권고사직 위로금 보통 몇 개월치 받음?' },
  { w: 2, cond: (s) => s.market === 'boom', text: () => '연차 3년에 오퍼 세 개 받았는데 뭐 고름' },
  { w: 2, cond: (s) => s.market === 'boom', text: () => '요즘 개발자 연봉 미쳤다던데 나만 그대로임?' },
  { w: 3, cond: (s) => s.market === 'ai', text: () => 'AI 때문에 주니어 끝났다는 말 진짜임?' },
  { w: 2, cond: (s) => s.market === 'ai', text: () => '우리 회사도 갑자기 AI 전략 TF 생김' },
  { w: 2, cond: () => true, text: () => '판교 점심 물가 실화냐' },
  { w: 2, cond: () => true, text: () => '사이드 프로젝트 하는 사람 다들 완성은 함?' },
  { w: 2, cond: () => true, text: () => '금요일 배포 금지는 국룰 아님?' },
  { w: 1, cond: () => true, text: () => '기계식 키보드 사무실에서 쓰면 민폐임?' },
  { w: 1, cond: () => true, text: () => '이직할 때 코테 다시 공부하는 거 너무 귀찮다' },
  { w: 1, cond: () => true, text: () => '다들 재택 몇 일 함?' },
  { w: 1, cond: () => true, text: () => 'PM이 "간단한 거니까"라고 하면 도망쳐라' },
  { w: 2, cond: (s) => s.mode === 'jobless', text: () => '취준 1년차인데 SI라도 가야 할까' },
  { w: 2, cond: (s) => s.mode === 'jobless', text: () => '포트폴리오에 투두앱 넣으면 감점임?' },
  { w: 2, cond: (s) => s.age >= 38, text: () => '40대 개발자 어디로 가나요' },
  { w: 2, cond: (s) => s.mode === 'ceo', text: (s) => `${cn(s)} 대표 요즘 투자 미팅 다닌다던데` },
  { w: 2, cond: (s) => s.mode === 'ceo', text: () => '스타트업 대표들 월급 얼마 가져감?' },
  { w: 2, cond: (s) => s.company && s.company.type === 'si', text: () => 'SI 탈출 성공한 사람 후기 좀' },
  { w: 2, cond: (s) => s.company && s.company.type === 'gameco', text: () => '크런치 끝나면 보상휴가 줌?' },
  { w: 2, cond: (s) => s.company && s.company.type === 'foreign', text: () => '외국계 레이오프 메일 받으면 뭐부터 해야 함' },
  { w: 2, cond: (s) => s.company && s.company.type === 'finance', text: () => '금융권 IT 워라밸 좋다는 거 진짜임?' },
  { w: 1, cond: (s) => s.flags.manager, text: () => '개발자에서 팀장 되면 코드 아예 못 짬?' },
];
