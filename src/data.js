// 게임 밸런스와 콘텐츠 정의. 숫자는 출발값이며 테스트하며 조정한다.

export const DAY_LIMIT = 100;
export const BASE_AP = 10;
export const SEASON_DAYS = 25;

// 25일마다 계절이 바뀐다. 100일째 밤(늦가을)에 등불 심사.
// item: 그 계절에만 앞뜰 '제철 채집 지점'에서 나는 재료. enemy: 몬스터 강해지는 배율.
export const SEASONS = [
  { name: '새싹의 달', item: 'petal', enemy: 1.0, tint: 0xfff4f0 },
  { name: '녹음의 달', item: 'berry', enemy: 1.1, tint: 0xf0fff0 },
  { name: '단풍의 달', item: 'acorn', enemy: 1.2, tint: 0xfff0dc },
  { name: '서리의 달', item: 'frost', enemy: 1.3, tint: 0xe8f0ff },
];
// 계절 시험: 25, 50, 75일째 밤. 스탯 합계 목표와 보상
export const SEASON_TRIALS = {
  25: { need: 120, reward: { potion: 2, ether: 1 }, lamp: 2 },
  50: { need: 190, reward: { hipotion: 2, guardcharm: 1 }, lamp: 3 },
  75: { need: 260, reward: { hipotion: 3, speedcharm: 1 }, lamp: 4 },
};

export const STATS = {
  vit: { name: '체력', desc: '최대 HP, 받는 피해 감소' },
  mag: { name: '마력', desc: '최대 MP, 하루 행동력' },
  int: { name: '지능', desc: '마법 위력, 연금 품질, 책 읽기' },
  agi: { name: '민첩', desc: '전투 순서, 회피, 도주' },
  sen: { name: '감각', desc: '채집량, 희귀 재료' },
  emp: { name: '교감', desc: '동료 정령의 힘, 호감도' },
};

// 수련. 미니게임은 버그가 있어 잠시 빼 두었다 (src/scenes/Minigame.js 는 남겨 둠).
// 그동안은 TRAIN_MULT 배로 바로 오른다 (미니게임 평균값).
export const TRAININGS = [
  { id: 'chop', stat: 'vit', name: '장작 패기', minigame: 'chop' },
  { id: 'meditate', stat: 'mag', name: '등불 명상', minigame: 'meditate' },
  { id: 'read', stat: 'int', name: '고서 읽기', minigame: 'read' },
  { id: 'firefly', stat: 'agi', name: '반딧불 잡기', minigame: 'firefly' },
  { id: 'listen', stat: 'sen', name: '숲 소리 듣기', minigame: 'listen' },
  { id: 'offer', stat: 'emp', name: '정령에게 공물', minigame: 'offer', light: 1 },
];
export const TRAIN_AP = 2;
export const TRAIN_MULT = 2;
// 스탯이 높을수록 오르는 폭이 줄어든다: 기본 상승 = TRAIN_K / (스탯 + 10)
export const TRAIN_K = 44;

// kind: mat 재료, use 전투/회복 소모품, perm 마시면 영구 강화, part 등불 부품, sell 판매용, food 요리, book 마법서
// price: 마을에서 파는 값 (사는 값은 2배)
export const ITEMS = {
  herb: { name: '약초', kind: 'mat', price: 2, color: 0x7ccf5b },
  water: { name: '맑은 물', kind: 'mat', price: 1, color: 0x6fb2e6 },
  twig: { name: '나뭇가지', kind: 'mat', price: 1, color: 0x9a6a3e },
  moss: { name: '이끼', kind: 'mat', price: 3, color: 0x6fae4f },
  mushroom: { name: '버섯', kind: 'mat', price: 3, color: 0xc0503a },
  dust: { name: '반딧불 가루', kind: 'mat', price: 4, color: 0xf5e27a },
  jelly: { name: '젤리 방울', kind: 'mat', price: 3, color: 0x7fd6c2 },
  stone: { name: '돌가루', kind: 'mat', price: 5, color: 0x9a9a88 },
  bane: { name: '독초', kind: 'mat', price: 5, color: 0x8a5cc0 },
  crystal: { name: '안개 결정', kind: 'mat', price: 7, color: 0xbfe4ff },
  wing: { name: '나방 날개', kind: 'mat', price: 6, color: 0xe0c48a },
  seed: { name: '등불 씨앗', kind: 'mat', price: 12, color: 0xffb347 },
  sap: { name: '고대 수액', kind: 'mat', price: 10, color: 0xd9902f },
  gloom: { name: '그림자 가루', kind: 'mat', price: 9, color: 0x4a3f63 },
  // 계절 재료
  petal: { name: '봄꽃잎', kind: 'mat', price: 3, color: 0xffb7d0 },
  berry: { name: '산딸기', kind: 'mat', price: 3, color: 0xd8304a },
  acorn: { name: '도토리', kind: 'mat', price: 3, color: 0xa8743a },
  frost: { name: '서리꽃', kind: 'mat', price: 4, color: 0xdff3ff },

  potion: { name: '회복약', kind: 'use', price: 8, desc: 'HP 60 회복' },
  hipotion: { name: '고급 회복약', kind: 'use', price: 20, desc: 'HP 150 회복' },
  ether: { name: '기력약', kind: 'use', price: 10, desc: 'MP 30 회복' },
  bomb: { name: '안개폭탄', kind: 'use', price: 10, desc: '안개 피해 40' },
  icebottle: { name: '얼음병', kind: 'use', price: 16, desc: '피해 30 + 적 3턴 느려짐' },
  venom: { name: '독병', kind: 'use', price: 16, desc: '적을 4턴 동안 중독' },
  guardcharm: { name: '방어 부적', kind: 'use', price: 18, desc: '3턴 동안 받는 피해 절반' },
  speedcharm: { name: '속도 부적', kind: 'use', price: 18, desc: '바로 한 번 더 행동' },
  vitalis: { name: '체력의 물약', kind: 'perm', price: 0, desc: '체력 영구 +3', stat: 'vit' },
  manalis: { name: '등불의 물약', kind: 'perm', price: 0, desc: '마력 영구 +3', stat: 'mag' },
  sagelis: { name: '지혜의 물약', kind: 'perm', price: 0, desc: '지능 영구 +3', stat: 'int' },
  windlis: { name: '바람의 물약', kind: 'perm', price: 0, desc: '민첩 영구 +3', stat: 'agi' },
  senselis: { name: '감각의 물약', kind: 'perm', price: 0, desc: '감각 영구 +3', stat: 'sen' },
  wick: { name: '등불 심지', kind: 'part', price: 0, desc: '등불 공격력 영구 +3', lamp: 3 },
  lampshade: { name: '등불갓', kind: 'part', price: 0, desc: '등불 공격력 +5, 마법 위력 +10%', lamp: 5, spell: 0.1 },
  lampcore: { name: '등불 심장', kind: 'part', price: 0, desc: '등불 공격력 +8, 마법 위력 +20%', lamp: 8, spell: 0.2 },
  sachet: { name: '향주머니', kind: 'sell', price: 22, desc: '마을에서 잘 팔림' },
  dye: { name: '숲 염료', kind: 'sell', price: 30, desc: '마을에서 잘 팔림' },
  cookie: { name: '정령 과자', kind: 'gift', price: 12, desc: '동료 정령 호감도 +8' },
  tea: { name: '꽃잎 차', kind: 'food', price: 0, desc: '오늘 행동력 +2' },
  pie: { name: '산딸기 파이', kind: 'food', price: 0, desc: '오늘 수련 효과 +50%' },
  stew: { name: '도토리 죽', kind: 'food', price: 0, desc: 'HP 모두 회복, 체력 +1' },
  soup: { name: '서리꽃 수프', kind: 'food', price: 0, desc: 'MP 모두 회복, 마력 +1' },
  book_moss: { name: '마법서: 이끼 묶기', kind: 'book', price: 0, desc: '읽으면 이끼 묶기를 배움', spell: 'mossbind', need: 30 },
  book_mist: { name: '마법서: 안개 장막', kind: 'book', price: 0, desc: '읽으면 안개 장막을 배움', spell: 'mist', need: 60 },
  book_star: { name: '마법서: 별등불', kind: 'book', price: 0, desc: '읽으면 별등불을 배움', spell: 'star', need: 110 },
  rbook_1: { name: '연금 노트: 부적', kind: 'rbook', price: 0, desc: '부적 레시피 2개', recipes: ['guardcharm', 'speedcharm'] },
  rbook_2: { name: '연금 노트: 물약', kind: 'rbook', price: 0, desc: '영약 레시피 2개', recipes: ['sagelis', 'windlis'] },
};

// 연금 레시피. heat: 0 약불, 1 중불, 2 센불 (맞추면 품질 보너스). known: 처음부터 아는 것.
// 나머지는 실험(직접 재료 넣기), 마을 연금 노트, 의뢰 보상으로 배운다. hint: 모를 때 보이는 귀띔.
export const HEATS = ['약불', '중불', '센불'];
export const RECIPES = [
  { out: 'potion', need: { herb: 1, water: 1 }, heat: 0, known: true },
  { out: 'ether', need: { herb: 1, mushroom: 1 }, heat: 1, known: true },
  { out: 'bomb', need: { twig: 1, jelly: 1 }, heat: 2, known: true },
  { out: 'vitalis', need: { moss: 2, water: 1, stone: 1 }, heat: 1, known: true },
  { out: 'wick', need: { moss: 1, dust: 2 }, heat: 2, known: true },
  { out: 'tea', need: { petal: 1, water: 1 }, heat: 0, hint: '봄꽃잎과 물을 약불에' },
  { out: 'pie', need: { berry: 2, herb: 1 }, heat: 2, hint: '산딸기를 듬뿍' },
  { out: 'stew', need: { acorn: 2, water: 1, mushroom: 1 }, heat: 1, hint: '도토리로 끓이는 죽' },
  { out: 'soup', need: { frost: 1, water: 1, herb: 1 }, heat: 0, hint: '서리꽃은 약불에' },
  { out: 'cookie', need: { herb: 1, jelly: 1, dust: 1 }, heat: 0, hint: '정령이 좋아하는 반짝이는 단것' },
  { out: 'sachet', need: { herb: 2, moss: 1 }, heat: 0, hint: '향긋한 풀 두 가지' },
  { out: 'dye', need: { mushroom: 1, bane: 1 }, heat: 1, hint: '버섯과 늪의 풀' },
  { out: 'hipotion', need: { herb: 2, sap: 1 }, heat: 0, hint: '약초에 고목의 수액' },
  { out: 'icebottle', need: { water: 2, crystal: 1 }, heat: 0, hint: '차가운 결정과 물' },
  { out: 'venom', need: { bane: 2, jelly: 1 }, heat: 1, hint: '독초를 젤리에 녹여서' },
  { out: 'guardcharm', need: { twig: 1, stone: 1, moss: 1 }, heat: 1, hint: '단단한 것을 이끼로 엮어서' },
  { out: 'speedcharm', need: { dust: 1, wing: 1 }, heat: 1, hint: '가벼운 날개와 빛가루' },
  { out: 'sagelis', need: { crystal: 1, sap: 1, herb: 1 }, heat: 0, hint: '맑은 결정, 수액, 약초' },
  { out: 'windlis', need: { wing: 2, dust: 1 }, heat: 1, hint: '날개 두 장' },
  { out: 'senselis', need: { bane: 1, mushroom: 1, water: 1 }, heat: 1, hint: '독초를 아주 조금' },
  { out: 'manalis', need: { seed: 1, sap: 1 }, heat: 2, hint: '등불 씨앗을 센불에' },
  { out: 'lampshade', need: { crystal: 1, stone: 1, twig: 1 }, heat: 2, hint: '결정을 돌가루로 굳혀서' },
  { out: 'lampcore', need: { seed: 2, crystal: 1, gloom: 1 }, heat: 2, hint: '빛과 그림자를 함께' },
];
export const ALCHEMY_AP = 1;

// 구역. 오두막(yard)에서 바깥으로 이어진다. 동쪽 관문은 수문장(guard)이 지킨다.
export const ZONES = {
  yard: { name: '오두막 앞뜰', ground: 'grass', tree: 'tree', next: 'moss', prev: null, guard: 'turtle' },
  moss: { name: '이끼 골짜기', ground: 'mossground', tree: 'darktree', next: 'swamp', prev: 'yard', guard: 'fox' },
  swamp: { name: '안개 늪', ground: 'swampground', tree: 'swamptree', next: 'heart', prev: 'moss', guard: 'oldtree' },
  heart: { name: '고목의 심장', ground: 'heartground', tree: 'hearttree', next: null, prev: 'swamp', guard: null },
};
export const ZONE_ORDER = ['yard', 'moss', 'swamp', 'heart'];

// 채집 지점: 구역별 재료. season: true 면 그 계절 재료가 나온다. rare: 감각이 높으면 가끔 나오는 희귀 재료
export const GATHER = {
  yard: [
    { item: 'herb', x: 360, y: 520 },
    { item: 'herb', x: 980, y: 760 },
    { item: 'water', x: 1260, y: 380 },
    { item: 'water', x: 1300, y: 430 },
    { item: 'twig', x: 620, y: 900 },
    { item: 'twig', x: 1100, y: 980 },
    { item: 'season', x: 480, y: 300 },
    { item: 'season', x: 1180, y: 840 },
  ],
  moss: [
    { item: 'moss', x: 300, y: 300 },
    { item: 'moss', x: 900, y: 420 },
    { item: 'moss', x: 1300, y: 900 },
    { item: 'mushroom', x: 520, y: 760 },
    { item: 'mushroom', x: 1180, y: 300 },
    { item: 'dust', x: 760, y: 1000, rare: 'wing' },
    { item: 'dust', x: 1420, y: 820 },
    { item: 'book_moss', x: 1240, y: 1060, once: true },
  ],
  swamp: [
    { item: 'bane', x: 320, y: 340 },
    { item: 'bane', x: 880, y: 960 },
    { item: 'crystal', x: 640, y: 560, rare: 'seed' },
    { item: 'crystal', x: 1200, y: 320 },
    { item: 'water', x: 1000, y: 620 },
    { item: 'jelly', x: 420, y: 980 },
    { item: 'book_mist', x: 1380, y: 1040, once: true },
  ],
  heart: [
    { item: 'seed', x: 420, y: 360 },
    { item: 'seed', x: 1100, y: 940 },
    { item: 'sap', x: 760, y: 300, rare: 'gloom' },
    { item: 'sap', x: 1240, y: 520 },
    { item: 'crystal', x: 520, y: 900 },
    { item: 'book_star', x: 1420, y: 260, once: true },
  ],
};
export const GATHER_AP = 2;
export const GATHER_REGROW_DAYS = 3;
// 안쪽 구역으로 들어갈 때만 행동력이 든다 (돌아오는 길은 익숙해서 무료)
export const TRAVEL_AP = 2;

// element: 'flame' | 'moss' | 'mist'. 상성: 불꽃 > 이끼 > 안개 > 불꽃
export const ELEMENTS = { flame: '불꽃', moss: '이끼', mist: '안개' };
export const BEATS = { flame: 'moss', moss: 'mist', mist: 'flame' };

// rig: 전투 리그 그림 (live2d.js). 그림이 없으면 픽셀 그림 / 색 입힌 임시 그림.
export const MONSTERS = {
  slime: { name: '이슬 젤리', hp: 34, atk: 7, def: 1, spd: 8, drop: 'jelly', tint: 0x7fd6c2, element: 'mist', exp: 2 },
  wisp: { name: '길 잃은 도깨비불', hp: 55, atk: 12, def: 2, spd: 14, drop: 'dust', tint: 0xf5d36b, element: 'flame', exp: 2 },
  shroom: { name: '심술 버섯', hp: 75, atk: 14, def: 5, spd: 7, drop: 'mushroom', tint: 0xc9785a, element: 'moss', exp: 2 },
  turtle: {
    name: '수문장 돌거북', hp: 180, atk: 16, def: 8, spd: 6, drop: 'stone', tint: 0x8c8f7a, boss: true, element: 'moss', exp: 4,
  },
  toad: { name: '안개 두꺼비', hp: 120, atk: 20, def: 8, spd: 10, drop: 'bane', tint: 0x7f9fb0, element: 'mist', exp: 3 },
  moth: { name: '등불 나방', hp: 95, atk: 24, def: 5, spd: 22, drop: 'wing', tint: 0xe8c070, element: 'flame', exp: 3 },
  fox: {
    name: '수문장 늪안개 여우', hp: 380, atk: 28, def: 12, spd: 20, drop: 'crystal', tint: 0xc4d4ff, boss: true, element: 'mist', exp: 5,
  },
  rootling: { name: '뿌리 꼬마', hp: 200, atk: 32, def: 16, spd: 12, drop: 'sap', tint: 0xb08a5a, element: 'moss', exp: 4 },
  shade: { name: '등불 먹는 그림자', hp: 170, atk: 38, def: 10, spd: 24, drop: 'gloom', tint: 0x5a4a80, element: 'mist', exp: 4 },
  oldtree: {
    name: '수문장 잠든 고목', hp: 720, atk: 40, def: 20, spd: 11, drop: 'sap', tint: 0x9a7a4a, boss: true, element: 'moss', exp: 6,
  },
  heartkeeper: {
    name: '숲의 심장지기', hp: 1100, atk: 52, def: 24, spd: 18, drop: 'seed', tint: 0xffc46b, boss: true, element: 'flame', exp: 8, final: true,
  },
};

export const SPAWNS = {
  yard: [
    { type: 'slime', x: 700, y: 640 },
    { type: 'slime', x: 1350, y: 820 },
  ],
  moss: [
    { type: 'wisp', x: 600, y: 420 },
    { type: 'shroom', x: 1000, y: 700 },
    { type: 'wisp', x: 1250, y: 1050 },
    { type: 'shroom', x: 400, y: 1000 },
  ],
  swamp: [
    { type: 'toad', x: 560, y: 380 },
    { type: 'moth', x: 1000, y: 820 },
    { type: 'toad', x: 1260, y: 460 },
    { type: 'moth', x: 520, y: 760 },
  ],
  heart: [
    { type: 'rootling', x: 620, y: 520 },
    { type: 'shade', x: 980, y: 400 },
    { type: 'rootling', x: 1180, y: 780 },
    { type: 'shade', x: 760, y: 900 },
  ],
};
// 고목의 심장 가장 안쪽: 마지막 시험 상대 (대마녀 엔딩 조건)
export const HEART_KEEPER_AT = { x: 1440, y: 620 };

// 마법. element 상성이 맞으면 1.5배, 밀리면 0.7배.
// learn: 'start' 처음부터, 'book' 마법서, 'light'/'shadow' 성향이 30 이상이면 저절로 깨닫는다, 'contract' 늪 여우와 계약
export const SPELLS = [
  { id: 'flame', name: '불꽃', mp: 5, power: 1.6, element: 'flame', learn: 'start', desc: '불꽃 피해' },
  { id: 'mossbind', name: '이끼 묶기', mp: 8, power: 1.1, element: 'moss', slow: 2, learn: 'book', desc: '이끼 피해 + 2턴 느려짐' },
  { id: 'mist', name: '안개 장막', mp: 9, power: 1.3, element: 'mist', blind: 2, learn: 'book', desc: '안개 피해 + 적 2턴 명중률 감소' },
  { id: 'warmth', name: '등불의 온기', mp: 12, heal: 0.35, learn: 'light', desc: 'HP 35% 회복 (빛 성향)' },
  { id: 'drain', name: '그늘 흡수', mp: 12, power: 1.5, element: 'mist', drain: 0.5, learn: 'shadow', desc: '피해의 절반을 흡수 (그늘 성향)' },
  { id: 'foxfire', name: '여우불', mp: 16, power: 2.4, element: 'flame', learn: 'contract', desc: '강한 불꽃 피해 (계약)' },
  { id: 'star', name: '별등불', mp: 22, power: 3.0, learn: 'book', desc: '상성 없는 큰 피해' },
];
export const ALIGN_SPELL_AT = 30;

// 동료 정령. 숲에서 원하는 선물을 주면 동료가 된다. 전투에서 매 턴 따라 공격하고, 게이지가 차면 필살기.
export const SPIRITS = {
  bandi: {
    name: '반디', desc: '앞뜰 반딧불 정령', zone: 'yard', x: 260, y: 760, want: { herb: 3 },
    special: { name: '반짝 불꽃', kind: 'hit', power: 3.0, element: 'flame' }, color: 0xfff1a0,
  },
  moko: {
    name: '모코', desc: '이끼 골짜기의 이끼 정령', zone: 'moss', x: 1420, y: 260, want: { mushroom: 3, moss: 2 },
    special: { name: '이끼 이불', kind: 'heal', power: 0.3 }, color: 0x9dffd8,
  },
  rumi: {
    name: '루미', desc: '안개 늪의 물방울 정령', zone: 'swamp', x: 260, y: 980, want: { crystal: 2, cookie: 1 },
    special: { name: '물방울 감옥', kind: 'bind', power: 2.0, element: 'mist' }, color: 0xbfe4ff,
  },
};
export const BOND_MAX = 100;

// 마을 의뢰: 물건을 가져다주면 돈, 빛 성향, 마을 신뢰를 얻는다. 매일 아침 게시판에 3개.
export const QUESTS = [
  { id: 'q_potion', text: '약방 할머니: 회복약이 떨어졌어요', need: { potion: 2 }, coin: 30 },
  { id: 'q_herb', text: '꼬마 하나: 약초로 화관을 만들래요', need: { herb: 4 }, coin: 16 },
  { id: 'q_twig', text: '대장간: 불쏘시개용 나뭇가지', need: { twig: 5 }, coin: 14 },
  { id: 'q_ether', text: '야간 경비: 졸음을 쫓을 기력약', need: { ether: 2 }, coin: 36 },
  { id: 'q_sachet', text: '찻집 주인: 손님용 향주머니', need: { sachet: 1 }, coin: 40 },
  { id: 'q_mush', text: '식당: 수프에 넣을 버섯', need: { mushroom: 3 }, coin: 24 },
  { id: 'q_bomb', text: '사냥꾼: 늑대 쫓을 안개폭탄', need: { bomb: 2 }, coin: 40 },
  { id: 'q_dye', text: '재단사: 숲 염료로 옷감을', need: { dye: 1 }, coin: 50 },
  { id: 'q_hipotion', text: '마을 의원: 중환자용 고급 회복약', need: { hipotion: 1 }, coin: 55 },
  { id: 'q_crystal', text: '유리공방: 안개 결정 견본', need: { crystal: 2 }, coin: 40 },
  { id: 'q_guard', text: '순례자: 길 떠나기 전 방어 부적', need: { guardcharm: 1 }, coin: 45 },
  { id: 'q_cookie', text: '아이들: 정령에게 줄 과자 만들기', need: { cookie: 2 }, coin: 35 },
  { id: 'q_season', text: '촌장: 제철 재료로 잔치 준비', need: { season: 3 }, coin: 30 },
];
export const VILLAGE_AP = 2;
// 마을 상점에서 파는 것: [아이템, 값]
export const SHOP = [
  ['water', 3], ['herb', 4], ['potion', 18], ['ether', 22],
  ['rbook_1', 60], ['rbook_2', 90],
];

// 등불 일지: 잠들기 전 하루를 한 줄로 기록. 고른 것에 따라 작은 보너스와 성향.
export const JOURNAL = [
  { text: '오늘 배운 것을 적는다', gain: { int: 1 } },
  { text: '숲과 사람들에게 고마운 일을 적는다', light: 2 },
  { text: '더 강해지고 싶은 마음을 적는다', shadow: 2, gain: { vit: 1 } },
];

export const ENDINGS = {
  archwitch: {
    title: '숲의 대마녀',
    text: '등불은 숲 가장 깊은 곳까지 비췄다.\n심사관 정령들은 고개를 숙였고,\n리오는 이끼등불의 이름을 물려받았다.',
  },
  apothecary: {
    title: '마을의 약사',
    text: '심사장에 마을 사람들이 등불을 들고 찾아왔다.\n"우리 약사님을 떨어뜨리면 안 돼요."\n리오는 숲과 마을 사이에 작은 약방을 열었다.',
  },
  mistlord: {
    title: '안개의 주인',
    text: '심사의 밤, 숲에 짙은 안개가 내려앉았다.\n늪안개 여우가 리오의 그림자 속에서 웃었다.\n안개는 이제 리오의 말을 듣는다.',
  },
  spiritfriend: {
    title: '정령의 친구',
    text: '심사관들 앞에 작은 정령이 먼저 나섰다.\n"이 아이는 우리 친구예요."\n리오는 정령들과 함께 숲을 지키는 마녀가 되었다.',
  },
  plain: {
    title: '평범한 봄',
    text: '등불은 작았지만 꺼지지 않았다.\n심사는 통과하지 못했지만,\n리오는 내년 가을을 기약하며 봄을 맞았다.',
  },
};
// 엔딩 조건 (위에서부터 먼저 맞는 것)
export const ARCHWITCH_STAT_TOTAL = 360;
export const APOTHECARY_QUESTS = 12;
export const MISTLORD_SHADOW = 40;
