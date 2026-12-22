// 지금 할 일. 화면 왼쪽에 하나씩 보여 준다. 앞에서부터 아직 못 한 첫 번째가 지금 목표다.
// 처음 며칠은 게임을 익히는 순서로, 그 뒤는 이야기의 큰 목표로 이어진다.
import {
  ARCHWITCH_QUESTS, ARCHWITCH_STAT_TOTAL, DAY_LIMIT, SEASON_TRIALS, SPIRITS, RECIPES,
} from './data.js';
import { MAPS, GATHER, SPAWNS } from './maps.js';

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
  { id: 'final', title: `${DAY_LIMIT}일째 밤 맞이하기`, hint: '준비는 끝났어요. 오두막에서 심사를 앞당기거나, 남은 날을 천천히 보내세요.', done: () => false },
];

export const currentGoal = (s) => GOALS.find((g) => !g.done(s));

// 며칠 안 남은 계절 시험에 스탯이 모자라면 알려 준다
export function trialWarning(s) {
  const day = Object.keys(SEASON_TRIALS).map(Number).find((d) => d >= s.day);
  if (!day || day - s.day > 7) return '';
  const lack = SEASON_TRIALS[day].need - s.statTotal;
  return lack > 0 ? `계절 시험까지 스탯 합계 ${lack} 더 필요해요.` : '';
}

// ---------- 목표가 있는 곳 (맵과 지도에 표시) ----------
const hut = () => ({ zone: 'yard', x: MAPS.yard.hut[0], y: MAPS.yard.hut[1] + 14 });
const village = () => ({ zone: 'yard', x: MAPS.yard.village[0], y: MAPS.yard.village[1] });
const guard = (g) => {
  const zone = Object.keys(MAPS).find((z) => MAPS[z].exits.some((e) => e.need === g && e.guard));
  const [x, y] = MAPS[zone].exits.find((e) => e.need === g && e.guard).guard;
  return { zone, x: x - 20, y: y - 10 };
};
// 지금 캘 수 있는 그 재료: 지금 구역에서 먼저 찾고, 같은 구역이면 가까운 것
function node(s, item, from) {
  const all = Object.keys(GATHER).filter((z) => s.canEnter(z)).flatMap((zone) => GATHER[zone]
    .map((n, i) => ({ zone, x: n.x, y: n.y, i })).filter((n) => s.nodeItem(zone, n.i) === item && s.canGather(zone, n.i)));
  const far = (n) => (n.zone === s.zone ? 0 : 1e6) + (from ? Math.hypot(n.x - from.x, n.y - from.y) : 0);
  return all.sort((a, b) => far(a) - far(b))[0] || null;
}
// 만들 재료가 다 있으면 오두막, 아니면 모자란 재료가 나는 곳
function craft(s, out, from) {
  const r = RECIPES.find((q) => q.out === out);
  const lack = Object.keys(r.need).find((id) => s.count(id) < r.need[id]);
  return lack ? node(s, lack, from) : hut();
}
const SPOTS = {
  gather: (s, at) => node(s, 'herb', at),
  train: hut,
  craft: (s, at) => craft(s, 'potion', at),
  win: (s, at) => SPAWNS.yard.map((m, i) => ({ zone: 'yard', x: m.x, y: m.y, type: m.type, i }))
    .filter((m) => m.type === 'slime' && !s.defeatedToday[`yard:${m.i}`])
    .sort((a, b) => (at ? Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y) : 0))[0] || hut(),
  sleep: hut,
  village,
  bandi: (s, at) => (s.hasAll(SPIRITS.bandi.want) ? { zone: 'yard', x: SPIRITS.bandi.x, y: SPIRITS.bandi.y } : node(s, 'herb', at)),
  quest: village,
  wick: (s, at) => craft(s, 'wick', at),
  turtle: () => guard('turtle'),
  fox: () => guard('fox'),
  oldtree: () => guard('oldtree'),
  heartkeeper: () => ({ zone: 'heart', x: MAPS.heart.keeper[0], y: MAPS.heart.keeper[1] + 6 }),
  trust: village,
  stats: hut,
  final: hut,
};

// 지금 목표가 있는 곳 { zone, x, y }. at: 리오가 선 자리 (가까운 것을 고를 때)
export function goalSpot(s, at) { return SPOTS[currentGoal(s).id](s, at); }

// 지금 구역에서 목표 쪽으로 가려면 어디로 가야 하는지 { x, y, exit }. 다른 구역이면 그쪽으로 이어진 출구
export function goalStep(s, at) {
  const goal = goalSpot(s, at);
  if (!goal) return null;
  if (goal.zone === s.zone) return { x: goal.x, y: goal.y, exit: false };
  const first = { [s.zone]: null };
  const queue = [s.zone];
  while (queue.length) {
    const z = queue.shift();
    for (const e of MAPS[z].exits) {
      if (e.to in first || (e.need && !s.guardians[e.need])) continue;
      first[e.to] = first[z] || e;
      if (e.to === goal.zone) return { x: first[e.to].at[0], y: first[e.to].at[1], exit: true };
      queue.push(e.to);
    }
  }
  return null;
}
