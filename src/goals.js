// 지금 할 일. 화면 왼쪽에 하나씩 보여 준다. 앞에서부터 아직 못 한 첫 번째가 지금 목표다.
// 처음 며칠은 게임을 익히는 순서로, 그 뒤는 이야기의 큰 목표로 이어진다.
import { ARCHWITCH_QUESTS, ARCHWITCH_STAT_TOTAL, DAY_LIMIT, SEASON_TRIALS } from './data.js';

// 며칠 지난 저장에서는 배우기 목표를 건너뛴다
const late = (s) => s.day > 12;
const beat = (g) => (s) => !!s.guardians[g];

export const GOALS = [
  { id: 'gather', title: '약초 캐기', hint: '오두막 왼쪽 아래 텃밭으로 가서 Space를 누르세요.', done: (s) => late(s) || !!s.marks.gather },
  { id: 'train', title: '오두막에서 수련하기', hint: '집 문 앞에서 Space, 그다음 수련하기를 고르세요.', done: (s) => late(s) || !!s.marks.train },
  { id: 'craft', title: '회복약 끓이기', hint: '약초와 맑은 물로 만들어요. 물은 오른쪽 아래 연못에 있어요.', done: (s) => late(s) || !!s.marks.craft },
  { id: 'win', title: '이슬 젤리 이기기', hint: '앞뜰을 돌아다니는 젤리에게 다가가세요. 불꽃은 잘 안 통하니 등불로 쳐 보세요.', done: (s) => late(s) || !!s.marks.win },
  { id: 'sleep', title: '잠자고 하루 넘기기', hint: '행동력을 다 쓰면 오두막에서 자요. HP와 MP가 모두 차요.', done: (s) => s.day > 1 },
  { id: 'village', title: '마을에 다녀오기', hint: '앞뜰 서쪽 끝 표지판에서 갈 수 있어요. 행동력은 안 들어요.', done: (s) => late(s) || !!s.story.village },
  { id: 'bandi', title: '정령 반디와 친구 되기', hint: '앞뜰에서 노랗게 빛나는 정령에게 약초 3개를 주세요.', done: (s) => late(s) || Object.keys(s.recruited).length > 0 },
  { id: 'quest', title: '마을 의뢰 하나 끝내기', hint: '의뢰 두 번마다 수련 한계가 1씩 올라요.', done: (s) => late(s) || s.questsDone > 0 },
  { id: 'wick', title: '등불 심지 만들기', hint: '이끼 1, 반딧불 가루 2. 꽃바람 언덕과 달빛 호숫가에서 모아요.', done: (s) => late(s) || !!s.doses.wick },
  { id: 'turtle', title: '수문장 돌거북 이기기', hint: '앞뜰 동쪽 문. 회복약과 안개폭탄을 챙기고, 힘을 모으면 방어하세요.', done: beat('turtle') },
  { id: 'fox', title: '늪안개 여우 찾아가기', hint: '이끼 골짜기 동쪽 끝. 그 전에 등불갓과 영약으로 힘을 키우세요.', done: beat('fox') },
  { id: 'oldtree', title: '잠든 고목 깨우기', hint: '안개 늪 동쪽 끝. 부적과 고급 회복약이 큰 도움이 돼요.', done: beat('oldtree') },
  { id: 'heartkeeper', title: '숲의 심장지기 만나기', hint: '고목의 심장 한가운데. 등불 심장을 만들고 도전하세요.', done: beat('heartkeeper') },
  {
    id: 'trust', title: '마을의 믿음 얻기', hint: '이끼등불의 이름을 물려받으려면 마을의 믿음이 필요해요.',
    count: (s) => [s.questsDone, ARCHWITCH_QUESTS, '의뢰'], done: (s) => s.questsDone >= ARCHWITCH_QUESTS,
  },
  {
    id: 'stats', title: '등불 심사 준비하기', hint: '남은 날 동안 리오를 더 키우세요.',
    count: (s) => [s.statTotal, ARCHWITCH_STAT_TOTAL, '스탯 합계'], done: (s) => s.statTotal >= ARCHWITCH_STAT_TOTAL,
  },
  { id: 'final', title: `${DAY_LIMIT}일째 밤 맞이하기`, hint: '준비는 끝났어요. 하고 싶은 일을 하며 심사의 밤을 기다리세요.', done: () => false },
];

export const currentGoal = (s) => GOALS.find((g) => !g.done(s));

// 며칠 안 남은 계절 시험에 스탯이 모자라면 알려 준다
export function trialWarning(s) {
  const day = Object.keys(SEASON_TRIALS).map(Number).find((d) => d >= s.day);
  if (!day || day - s.day > 7) return '';
  const lack = SEASON_TRIALS[day].need - s.statTotal;
  return lack > 0 ? `계절 시험까지 스탯 합계 ${lack} 더 필요해요.` : '';
}
