import {
  BASE_AP, DAY_LIMIT, STATS, ITEMS, RECIPES, GATHER, GATHER_REGROW_DAYS,
  ARCHWITCH_STAT_TOTAL,
} from './data.js';

const SAVE_KEY = 'moss-lantern-witch-save-v1';

// 게임 진행 상태 하나. 씬들은 이 객체를 공유한다.
export class GameState {
  constructor() {
    this.day = 1;
    this.stats = { vit: 12, mag: 10, int: 10, agi: 10, sen: 10, emp: 8 };
    this.lampAtk = 6;
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.ap = this.maxAp;
    this.inv = { potion: 1 };
    this.zone = 'yard';
    this.guardianBeaten = false;
    this.firstKills = {};
    // 채집 지점별 다음에 채집 가능한 날짜. 키: `${zone}:${index}`
    this.regrow = {};
    this.todayGathered = {};
    // 오늘 쓰러뜨린 몬스터. 다음 날 다시 나타난다. 키: `${zone}:${index}`
    this.defeatedToday = {};
  }

  get maxHp() { return 40 + this.stats.vit * 5; }
  get maxMp() { return 10 + this.stats.mag * 2; }
  get maxAp() { return BASE_AP + Math.floor((this.stats.mag - 10) / 10); }
  get statTotal() { return Object.keys(STATS).reduce((s, k) => s + this.stats[k], 0); }
  get isLastDay() { return this.day >= DAY_LIMIT; }

  spendAp(n) {
    if (this.ap < n) return false;
    this.ap -= n;
    return true;
  }

  addItem(id, n = 1) {
    this.inv[id] = (this.inv[id] || 0) + n;
  }

  removeItem(id, n = 1) {
    if ((this.inv[id] || 0) < n) return false;
    this.inv[id] -= n;
    if (this.inv[id] === 0) delete this.inv[id];
    return true;
  }

  count(id) { return this.inv[id] || 0; }

  canGather(zone, index) {
    return (this.regrow[`${zone}:${index}`] || 0) <= this.day;
  }

  // 채집량: 기본 1개, 감각이 높을수록 2개 확률 증가
  gather(zone, index) {
    const node = GATHER[zone][index];
    const bonusChance = Math.min(0.8, (this.stats.sen - 8) * 0.04);
    const n = 1 + (Math.random() < bonusChance ? 1 : 0);
    this.addItem(node.item, n);
    this.todayGathered[node.item] = (this.todayGathered[node.item] || 0) + n;
    this.regrow[`${zone}:${index}`] = this.day + GATHER_REGROW_DAYS;
    return n;
  }

  // 수련: 체력이 30% 미만이면 효율 절반
  train(stat, mult, hpCost, baseGain) {
    const tired = this.hp < this.maxHp * 0.3;
    const gain = Math.max(1, Math.round(baseGain * mult * (tired ? 0.5 : 1)));
    this.stats[stat] += gain;
    this.hp = Math.max(1, this.hp - hpCost);
    return { gain, tired };
  }

  canCraft(recipe) {
    return Object.entries(recipe.need).every(([id, n]) => this.count(id) >= n);
  }

  // 품질 C~S: 지능 + 운. 품질은 사용 효과 배율에 쓴다.
  craft(recipe) {
    if (!this.canCraft(recipe)) return null;
    Object.entries(recipe.need).forEach(([id, n]) => this.removeItem(id, n));
    const roll = this.stats.int + Math.random() * 10;
    const grade = roll >= 30 ? 'S' : roll >= 22 ? 'A' : roll >= 15 ? 'B' : 'C';
    const item = ITEMS[recipe.out];
    // 품질이 A 이상이면 소모품은 1개 더, 영구 강화는 +1 더
    const bonus = grade === 'A' || grade === 'S' ? 1 : 0;
    if (item.kind === 'perm') {
      if (recipe.out === 'vitalis') this.stats.vit += 3 + bonus;
      if (recipe.out === 'wick') this.lampAtk += 3 + bonus;
    } else {
      this.addItem(recipe.out, 1 + bonus);
    }
    return { grade, item, bonus };
  }

  sleep() {
    this.day += 1;
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.ap = this.maxAp;
    this.todayGathered = {};
    this.defeatedToday = {};
    this.zone = 'yard';
  }

  // 전투에서 졌을 때: 오두막에서 깨어나며 하루를 잃고 그날 채집량 절반을 잃는다.
  faint() {
    const lost = {};
    Object.entries(this.todayGathered).forEach(([id, n]) => {
      const loss = Math.ceil(n / 2);
      this.removeItem(id, Math.min(loss, this.count(id)));
      lost[id] = loss;
    });
    this.sleep();
    return lost;
  }

  ending() {
    if (this.guardianBeaten && this.statTotal >= ARCHWITCH_STAT_TOTAL) return 'archwitch';
    return 'plain';
  }

  save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(this));
  }

  static hasSave() {
    return !!localStorage.getItem(SAVE_KEY);
  }

  static load() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = Object.assign(new GameState(), JSON.parse(raw));
    return s;
  }

  static clearSave() {
    localStorage.removeItem(SAVE_KEY);
  }
}

export { RECIPES, DAY_LIMIT };
