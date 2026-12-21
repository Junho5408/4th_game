// 게임 밸런스와 콘텐츠 정의. 숫자는 첫 버전용 출발값이며 테스트하며 조정한다.

// 설계서 목표는 100일. 첫 버전(MVP)은 루프 검증을 위해 30일로 줄였다.
export const DAY_LIMIT = 30;
export const BASE_AP = 10;

export const STATS = {
  vit: { name: '체력', desc: '최대 HP, 피로 회복' },
  mag: { name: '마력', desc: '최대 MP, 하루 행동력' },
  int: { name: '지능', desc: '마법 위력, 연금 품질' },
  agi: { name: '민첩', desc: '전투 순서, 회피, 도주' },
  sen: { name: '감각', desc: '채집량, 희귀 재료' },
  emp: { name: '교감', desc: '정령과의 교감 (다음 버전)' },
};

// minigame: 'chop' = 장작 패기 타이밍, 'firefly' = 반딧불 잡기. null = 자동 수련.
export const TRAININGS = [
  { id: 'chop', stat: 'vit', name: '장작 패기', minigame: 'chop' },
  { id: 'meditate', stat: 'mag', name: '등불 명상', minigame: null },
  { id: 'read', stat: 'int', name: '고서 읽기', minigame: null },
  { id: 'firefly', stat: 'agi', name: '반딧불 잡기', minigame: 'firefly' },
  { id: 'listen', stat: 'sen', name: '숲 소리 듣기', minigame: null },
  { id: 'offer', stat: 'emp', name: '정령에게 공물', minigame: null },
];
export const TRAIN_AP = 2;
export const TRAIN_HP_COST = 10;
export const TRAIN_BASE_GAIN = 2;

export const ITEMS = {
  herb: { name: '약초', kind: 'mat' },
  water: { name: '맑은 물', kind: 'mat' },
  twig: { name: '나뭇가지', kind: 'mat' },
  moss: { name: '이끼', kind: 'mat' },
  mushroom: { name: '버섯', kind: 'mat' },
  dust: { name: '반딧불 가루', kind: 'mat' },
  jelly: { name: '젤리 방울', kind: 'mat' },
  stone: { name: '돌가루', kind: 'mat' },
  potion: { name: '회복약', kind: 'use', desc: 'HP 40 회복' },
  ether: { name: '기력약', kind: 'use', desc: 'MP 20 회복' },
  bomb: { name: '안개폭탄', kind: 'use', desc: '적에게 30 피해' },
  vitalis: { name: '체력의 물약', kind: 'perm', desc: '체력 영구 +3' },
  wick: { name: '등불 심지', kind: 'perm', desc: '등불 공격력 영구 +3' },
};

export const RECIPES = [
  { out: 'potion', need: { herb: 1, water: 1 } },
  { out: 'ether', need: { herb: 1, mushroom: 1 } },
  { out: 'bomb', need: { twig: 1, jelly: 1 } },
  { out: 'vitalis', need: { moss: 2, water: 1, stone: 1 } },
  { out: 'wick', need: { moss: 1, dust: 2 } },
];
export const ALCHEMY_AP = 1;

// 채집 지점: 구역별 재료와 개수
export const GATHER = {
  yard: [
    { item: 'herb', x: 360, y: 520 },
    { item: 'herb', x: 980, y: 760 },
    { item: 'water', x: 1260, y: 380 },
    { item: 'water', x: 1300, y: 430 },
    { item: 'twig', x: 620, y: 900 },
    { item: 'twig', x: 1100, y: 980 },
  ],
  moss: [
    { item: 'moss', x: 300, y: 300 },
    { item: 'moss', x: 900, y: 420 },
    { item: 'moss', x: 1300, y: 900 },
    { item: 'mushroom', x: 520, y: 760 },
    { item: 'mushroom', x: 1180, y: 300 },
    { item: 'dust', x: 760, y: 1000 },
    { item: 'dust', x: 1420, y: 620 },
  ],
};
export const GATHER_AP = 2;
export const GATHER_REGROW_DAYS = 3;
export const TRAVEL_AP = 2;

export const MONSTERS = {
  slime: { name: '이슬 젤리', hp: 30, atk: 6, def: 1, spd: 8, drop: 'jelly', tint: 0x7fd6c2 },
  wisp: { name: '길 잃은 도깨비불', hp: 45, atk: 10, def: 2, spd: 14, drop: 'dust', tint: 0xf5d36b },
  shroom: { name: '심술 버섯', hp: 60, atk: 12, def: 5, spd: 6, drop: 'mushroom', tint: 0xc9785a },
  turtle: { name: '수문장 돌거북', hp: 140, atk: 14, def: 8, spd: 5, drop: 'stone', tint: 0x8c8f7a, boss: true },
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
};

export const SPELLS = [
  { id: 'flame', name: '불꽃', mp: 5, power: 1.6 },
  { id: 'mossbind', name: '이끼 묶기', mp: 8, power: 1.0, slow: true },
];

export const ENDINGS = {
  archwitch: {
    title: '숲의 대마녀',
    text: '등불은 숲 가장 깊은 곳까지 비췄다.\n심사관 정령들은 고개를 숙였고,\n리오는 이끼등불의 이름을 물려받았다.',
  },
  plain: {
    title: '평범한 봄',
    text: '등불은 작았지만 꺼지지 않았다.\n심사는 통과하지 못했지만,\n리오는 내년 가을을 기약하며 봄을 맞았다.',
  },
};
// 대마녀 엔딩 조건: 스탯 합계와 수문장 격파. 시작 합계 60, 하루 수련 2~3회 기준으로 잡은 값
export const ARCHWITCH_STAT_TOTAL = 200;
