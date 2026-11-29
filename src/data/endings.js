// 엔딩과 칭호. 위쪽일수록 우선.

export const ENDINGS = {
  end_ipo: { name: '상장', tag: 'release', log: 'v1.0.0 — 회사가 상장했다. 종 치는 손이 떨렸다' },
  end_exit: { name: '엑싯', tag: 'release', log: '회사를 매각했다. 지분만큼 통장에 숫자가 찍혔다' },
  end_serial: { name: '연쇄 창업가', tag: 'feat', log: '망하고 또 차렸다. 그게 내 커리어였다' },
  end_fire: { name: '조기 은퇴', tag: 'chore', log: '노트북을 덮었다. 다시는 알림을 켜지 않았다' },
  end_cto: { name: 'CTO', tag: 'feat', log: '개발 조직 200명을 이끄는 자리까지 왔다' },
  end_global: { name: '해외 정착', tag: 'refactor', log: '이제 꿈도 영어로 꾼다' },
  end_master: { name: '장인', tag: 'feat', log: '마지막 날까지 코드를 짰다' },
  end_retire: { name: '정년 퇴직', tag: 'chore', log: '30년 가까운 커리어를 마쳤다' },
  end_startup_fail: { name: '창업 실패', tag: 'revert', log: '법인을 정리했다. 그래도 후회는 없다' },
  end_bankrupt: { name: '파산', tag: 'revert', log: '빚을 감당할 수 없었다' },
  end_burnout: { name: '업계 이탈', tag: 'revert', log: '스스로 업계를 떠났다. 다시는 IDE를 열지 않았다' },
  end_health: { name: '건강 악화', tag: 'hotfix', log: '몸이 먼저 멈췄다' },
  end_wrapup: { name: '스스로 마침표', tag: 'chore', log: '더 쓸 이야기가 남았지만, 여기서 저장하고 닫았다' },
  end_ceo_retire: { name: '명예 은퇴', tag: 'release', log: '회사를 다음 사람에게 맡기고 대표 자리에서 내려왔다' },
  end_death: { name: '영면', tag: 'release', log: '마지막 커밋을 남겼다. git push --force는 하지 않았다' },
  end_other: { name: '다른 길', tag: 'chore', log: '개발자가 아닌 다른 길을 찾았다' },
};

// rarity: 높을수록 드묾. 결과 카드에는 가장 드문 칭호 하나.
export const TITLES = [
  { name: '유니콘', rarity: 99, cond: (s) => s.record.maxValuation >= 100000000 },
  { name: '금수저 창업가', rarity: 90, cond: (s) => s.flags.silverSpoon },
  { name: '코테 전설', rarity: 88, cond: (s) => s.record.bestCodingStreak >= 10 },
  { name: '판교의 왕', rarity: 55, cond: (s) => s.record.bigLead },
  { name: '피봇 장인', rarity: 84, cond: (s) => s.record.maxPivots >= 3 },
  { name: '살아남은 자', rarity: 82, cond: (s) => (s.counters.layoffs || 0) >= 2 && s.age >= 55 },
  { name: '한 우물', rarity: 80, cond: (s) => s.record.longestTenure >= 180 },
  { name: '새벽 3시의 수호자', rarity: 78, cond: (s) => s.incidents >= 15 },
  { name: '대표님 월급은요', rarity: 76, cond: (s) => (s.counters.zeroPayMonths || 0) >= 24 },
  { name: '철새 개발자', rarity: 74, cond: (s) => s.jobChanges >= 6 },
  { name: '금요일의 용사', rarity: 70, cond: (s) => (s.counters.friday || 0) >= 5 },
  { name: '프롬프트 엔지니어', rarity: 66, cond: (s) => (s.counters.aiDepend || 0) >= 3 },
  { name: '키보드 장인', rarity: 60, cond: (s) => s.items.keyboard >= 2 },
  { name: '평범한 개발자의 기록', rarity: 58, cond: (s) => s.talent === 'plain' && s.ending === 'end_retire' },
  { name: '저장소 수집가', rarity: 50, cond: (s) => s.flags.repoCollector },
  { name: '다둥이 개발자', rarity: 72, cond: (s) => (s.kids || []).length >= 3 },
  { name: '내 집 마련', rarity: 45, cond: (s) => s.flags.ownHome },
  { name: '캥거루족', rarity: 64, cond: (s) => s.home && s.home.id === 'parents' && s.age >= 40 },
  { name: '병역특례 개발자', rarity: 62, cond: (s) => s.school && s.flags.milDone && s.careerMonths > 0 && s.log.some((l) => l.msg.startsWith('산업기능요원 복무')) },
  // 아무것도 없을 때를 위한 기본 칭호
  { name: '오늘도 커밋한 사람', rarity: 1, cond: () => true },
];
