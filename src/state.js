import {
  BASE_AP, DAY_LIMIT, STATS, ITEMS, RECIPES, GATHER_REGROW_DAYS, SEASONS, SEASON_DAYS,
  SEASON_TRIALS, SPELLS, SPIRITS, BOND_MAX, QUESTS, BOARD_DAYS, TRAIN_K, TRAIN_CAP, ALIGN_SPELL_AT,
  FIGHT_EXP, ARCHWITCH_STAT_TOTAL, ARCHWITCH_QUESTS, APOTHECARY_QUESTS, MISTLORD_SHADOW, ZONES,
} from './data.js';
import { GATHER } from './maps.js';

const SAVE_KEY = 'moss-lantern-witch-save-v2';
const OLD_SAVE_KEY = 'moss-lantern-witch-save-v1';
// 회차 정보 (엔딩을 봐도 지워지지 않음): 본 엔딩, 아는 레시피
const MEMORY_KEY = 'moss-lantern-witch-memory';

export function loadMemory() {
  try {
    return { endings: [], recipes: [], ...JSON.parse(localStorage.getItem(MEMORY_KEY) || '{}') };
  } catch (e) {
    return { endings: [], recipes: [] };
  }
}

function saveMemory(m) { localStorage.setItem(MEMORY_KEY, JSON.stringify(m)); }

const rand = (n) => Math.floor(Math.random() * n);

// 게임 진행 상태 하나. 씬들은 이 객체를 공유한다.
export class GameState {
  constructor() {
    this.day = 1;
    this.stats = { vit: 12, mag: 10, int: 10, agi: 10, sen: 10, emp: 8 };
    this.lampAtk = 6;
    this.spellBonus = 0;
    this.inv = { potion: 2 };
    this.coin = 20;
    this.zone = 'yard';
    this.visited = { yard: true }; // 가 본 구역 (지도)
    this.lamps = { yard: true }; // 불을 켠 등불 이정표 (빠른 이동)
    this.guardians = {};
    this.firstKills = {};
    this.regrow = {};
    this.taken = {}; // 한 번만 줍는 것 (마법서)
    this.todayGathered = {};
    this.defeatedToday = {};
    this.knownRecipes = RECIPES.filter((r) => r.known).map((r) => r.out);
    this.spells = ['flame'];
    this.reading = {}; // 마법서 id -> 읽은 정도
    this.light = 0;
    this.shadow = 0;
    this.contract = false;
    this.partner = null;
    this.recruited = {};
    this.bonds = {};
    this.errand = false;
    this.questsDone = 0;
    this.board = [];
    this.boardDay = 0;
    this.trials = {};
    this.journal = 0;
    this.practice = {}; // 스탯별로 아직 1이 안 된 수련 몫 (0~1)
    this.doses = {}; // 영약과 등불 부품을 쓴 횟수
    this.story = {}; // 본 이야기 장면 (story.js)
    this.marks = {}; // 해 본 일 (goals.js 의 첫 목표)
    this.buffs = {};
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.ap = this.maxAp;
  }

  // 새 게임: 지난 회차 보너스 (엔딩 하나당 모든 스탯 +1, 최대 +5 / 배운 레시피 유지)
  static newGame() {
    const s = new GameState();
    const mem = loadMemory();
    const bonus = Math.min(5, mem.endings.length);
    if (bonus) Object.keys(s.stats).forEach((k) => { s.stats[k] += bonus; });
    mem.recipes.forEach((r) => { if (!s.knownRecipes.includes(r)) s.knownRecipes.push(r); });
    s.ngBonus = bonus;
    s.hp = s.maxHp;
    s.mp = s.maxMp;
    s.ap = s.maxAp;
    return s;
  }

  get maxHp() { return 40 + this.stats.vit * 5; }
  get maxMp() { return 10 + this.stats.mag * 2; }
  get maxAp() { return BASE_AP + Math.floor((this.stats.mag - 10) / 10) + (this.buffs.ap || 0); }
  get statTotal() { return Object.keys(STATS).reduce((s, k) => s + this.stats[k], 0); }
  get isLastDay() { return this.day >= DAY_LIMIT; }
  get seasonIndex() { return Math.min(SEASONS.length - 1, Math.floor((this.day - 1) / SEASON_DAYS)); }
  get season() { return SEASONS[this.seasonIndex]; }
  get guardianBeaten() { return !!this.guardians.turtle; }
  get alignment() { return this.light - this.shadow; }

  // 대마녀 엔딩의 조건을 다 채웠는가 (남은 날을 건너뛰고 심사를 받을 수 있다)
  get readyForTrial() {
    return !!this.guardians.heartkeeper && this.statTotal >= ARCHWITCH_STAT_TOTAL && this.questsDone >= ARCHWITCH_QUESTS && !this.isLastDay;
  }

  // 그 구역으로 가는 길이 열렸는가 (지키는 수문장을 이겼는가)
  canEnter(zone) { return !ZONES[zone].open || !!this.guardians[ZONES[zone].open]; }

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

  // 'season' 은 지금 계절 재료로 바꿔 읽는다
  itemOf(id) { return id === 'season' ? this.season.item : id; }

  hasAll(need) {
    return Object.entries(need).every(([id, n]) => this.count(this.itemOf(id)) >= n);
  }

  takeAll(need) {
    Object.entries(need).forEach(([id, n]) => this.removeItem(this.itemOf(id), n));
  }

  nodeItem(zone, index) { return this.itemOf(GATHER[zone][index].item); }

  canGather(zone, index) {
    const node = GATHER[zone][index];
    if (node.once) return !this.taken[`${zone}:${index}`];
    return (this.regrow[`${zone}:${index}`] || 0) <= this.day;
  }

  // 채집량: 기본 1개, 감각이 높을수록 2~3개. 희귀 재료가 붙은 지점은 감각에 따라 덤.
  gather(zone, index) {
    const node = GATHER[zone][index];
    const id = this.nodeItem(zone, index);
    const out = [];
    if (node.once) {
      this.taken[`${zone}:${index}`] = true;
      this.addItem(id, 1);
      return [[id, 1]];
    }
    const sen = this.stats.sen;
    let n = 1;
    if (Math.random() < Math.min(0.85, (sen - 6) * 0.03)) n += 1;
    if (Math.random() < Math.min(0.5, (sen - 30) * 0.015)) n += 1;
    this.addItem(id, n);
    this.todayGathered[id] = (this.todayGathered[id] || 0) + n;
    out.push([id, n]);
    if (node.rare && Math.random() < Math.min(0.6, 0.1 + sen * 0.006)) {
      this.addItem(node.rare, 1);
      this.todayGathered[node.rare] = (this.todayGathered[node.rare] || 0) + 1;
      out.push([node.rare, 1]);
    }
    this.regrow[`${zone}:${index}`] = this.day + GATHER_REGROW_DAYS;
    this.marks.gather = true;
    return out;
  }

  get guardianCount() { return Object.keys(this.guardians).filter((k) => this.guardians[k]).length; }

  // 수련 한계: 수문장과 의뢰로 올라간다
  get trainCap() {
    return TRAIN_CAP.base + TRAIN_CAP.guardian * this.guardianCount + Math.min(TRAIN_CAP.questMax, Math.floor(TRAIN_CAP.quest * this.questsDone));
  }

  // 스탯 몫을 쌓는다. 1이 될 때마다 실제로 오르고, 한계에 닿으면 멈춘다. 오른 값을 돌려준다.
  addPractice(stat, amount) {
    const room = Math.max(0, this.trainCap - this.stats[stat]);
    if (!room) { this.practice[stat] = 0; return 0; }
    const sum = (this.practice[stat] || 0) + amount;
    const gain = Math.min(room, Math.floor(sum + 1e-9));
    this.stats[stat] += gain;
    this.practice[stat] = gain === room ? 0 : sum - gain;
    return gain;
  }

  // 수련: 스탯이 높을수록 상승 폭이 줄고, 체력이 30% 미만이면 절반. 파이 버프는 1.5배.
  trainCost() { return Math.round(this.maxHp * 0.12); }

  trainAmount(stat, mult) {
    const tired = this.hp < this.maxHp * 0.3;
    return (TRAIN_K / (this.stats[stat] + 10)) * mult * (this.buffs.train ? 1.5 : 1) * (tired ? 0.5 : 1);
  }

  train(stat, mult) {
    const tired = this.hp < this.maxHp * 0.3;
    const gain = this.addPractice(stat, this.trainAmount(stat, mult));
    this.hp = Math.max(1, this.hp - this.trainCost());
    this.marks.train = true;
    return { gain, tired, capped: this.stats[stat] >= this.trainCap, part: this.practice[stat] || 0 };
  }

  // 전투 경험: 이길 때마다 가장 낮은 전투 스탯에 조금씩 쌓인다
  fightExp(exp) {
    const stat = ['vit', 'int', 'agi'].sort((a, b) => this.stats[a] - this.stats[b])[0];
    return { stat, gain: this.addPractice(stat, exp * FIGHT_EXP) };
  }

  knows(out) { return this.knownRecipes.includes(out); }

  learnRecipe(out) {
    if (this.knows(out)) return false;
    this.knownRecipes.push(out);
    const mem = loadMemory();
    if (!mem.recipes.includes(out)) { mem.recipes.push(out); saveMemory(mem); }
    return true;
  }

  // 영약과 부품은 정해진 횟수까지만 듣는다. 수문장을 이기면 더 받아들일 수 있다.
  doseMax(out) { const it = ITEMS[out]; return it.max ? Math.floor(it.max + (it.grow || 0) * this.guardianCount) : Infinity; }

  dosesLeft(out) { return Math.max(0, this.doseMax(out) - (this.doses[out] || 0)); }

  canCraft(recipe) { return this.dosesLeft(recipe.out) > 0 && this.hasAll(recipe.need); }

  // 재료 묶음으로 레시피 찾기 (실험)
  static findRecipe(need) {
    const keys = Object.keys(need).filter((k) => need[k] > 0);
    return RECIPES.find((r) => {
      const rk = Object.keys(r.need);
      return rk.length === keys.length && rk.every((k) => need[k] === r.need[k]);
    }) || null;
  }

  // 품질 C~S: 지능 + 불 세기 + 운
  craft(recipe, heat) {
    if (!this.canCraft(recipe)) return null;
    this.takeAll(recipe.need);
    const heatBonus = heat === recipe.heat ? 8 : -6;
    const roll = this.stats.int * 0.5 + heatBonus + Math.random() * 12;
    const grade = roll >= 32 ? 'S' : roll >= 22 ? 'A' : roll >= 12 ? 'B' : 'C';
    const item = ITEMS[recipe.out];
    const bonus = grade === 'S' ? 2 : grade === 'A' ? 1 : 0;
    const learned = this.learnRecipe(recipe.out);
    if (item.max) this.doses[recipe.out] = (this.doses[recipe.out] || 0) + 1;
    this.marks.craft = true;
    let effect = '';
    if (item.kind === 'perm') {
      const up = 2 + (grade === 'S' ? 1 : 0);
      this.stats[item.stat] += up;
      effect = `${STATS[item.stat].name} +${up}`;
    } else if (item.kind === 'part') {
      const up = item.lamp + (grade === 'S' ? 1 : 0);
      this.lampAtk += up;
      this.spellBonus += item.spell || 0;
      effect = `등불 공격력 +${up}${item.spell ? `, 마법 위력 +${Math.round(item.spell * 100)}%` : ''}`;
    } else {
      this.addItem(recipe.out, 1 + bonus);
      effect = `${item.name} ${1 + bonus}개`;
    }
    return { grade, item, bonus, effect, learned, heatOk: heat === recipe.heat };
  }

  // 실패한 실험: 재료 하나만 날아간다
  failExperiment(need) {
    const ids = Object.keys(need).filter((k) => need[k] > 0);
    const id = ids[rand(ids.length)];
    this.removeItem(id, 1);
    return id;
  }

  // 요리/선물/영약 등 가방에서 바로 쓰기 (필드 밖)
  useOutside(id) {
    if (!ITEMS[id] || !this.removeItem(id)) return null;
    if (id === 'tea') { this.buffs.ap = (this.buffs.ap || 0) + 2; this.ap += 2; return '오늘 행동력 +2'; }
    if (id === 'pie') { this.buffs.train = true; return '오늘 수련 효과 +50%'; }
    if (id === 'stew') { this.stats.vit += 1; this.hp = this.maxHp; return 'HP 회복, 체력 +1'; }
    if (id === 'soup') { this.stats.mag += 1; this.mp = this.maxMp; return 'MP 회복, 마력 +1'; }
    if (id === 'potion') { this.hp = Math.min(this.maxHp, this.hp + 60); return 'HP 60 회복'; }
    if (id === 'hipotion') { this.hp = Math.min(this.maxHp, this.hp + 150); return 'HP 150 회복'; }
    if (id === 'ether') { this.mp = Math.min(this.maxMp, this.mp + 30); return 'MP 30 회복'; }
    if (id === 'cookie') {
      if (!this.partner) { this.addItem(id); return null; }
      this.addBond(this.partner, 8);
      return `${SPIRITS[this.partner].name}의 호감도 +8`;
    }
    this.addItem(id);
    return null;
  }

  // 마법서 읽기 (행동력 2): 지능만큼 진도가 나가고, 다 읽으면 마법을 배운다
  read(bookId) {
    const book = ITEMS[bookId];
    const prog = (this.reading[bookId] || 0) + this.stats.int;
    if (prog >= book.need) {
      this.removeItem(bookId);
      delete this.reading[bookId];
      if (!this.spells.includes(book.spell)) this.spells.push(book.spell);
      return { done: true, spell: SPELLS.find((s) => s.id === book.spell) };
    }
    this.reading[bookId] = prog;
    return { done: false, prog, need: book.need };
  }

  readRecipeBook(bookId) {
    const book = ITEMS[bookId];
    this.removeItem(bookId);
    return book.recipes.filter((r) => this.learnRecipe(r));
  }

  // 성향이 쌓이면 저절로 배우는 마법. 새로 배운 것을 돌려준다.
  checkAlignSpells() {
    const got = [];
    SPELLS.forEach((sp) => {
      if (this.spells.includes(sp.id)) return;
      if ((sp.learn === 'light' && this.light >= ALIGN_SPELL_AT)
        || (sp.learn === 'shadow' && this.shadow >= ALIGN_SPELL_AT)
        || (sp.learn === 'contract' && this.contract)) {
        this.spells.push(sp.id);
        got.push(sp);
      }
    });
    return got;
  }

  // 등불 일지 한 줄. 오른 스탯을 돌려준다.
  writeJournal(j) {
    const up = Object.entries(j.gain || {}).map(([k, n]) => [k, this.addPractice(k, n)]).filter(([, n]) => n);
    this.addAlign(j.light || 0, j.shadow || 0);
    this.journal += 1;
    return up;
  }

  addAlign(light = 0, shadow = 0) {
    this.light += light;
    this.shadow += shadow;
  }

  // 동료 정령
  recruit(id) {
    const sp = SPIRITS[id];
    if (!this.hasAll(sp.want)) return false;
    this.takeAll(sp.want);
    this.recruited[id] = true;
    this.bonds[id] = this.bonds[id] || 10;
    this.partner = id;
    return true;
  }

  addBond(id, n) {
    if (!id || !this.recruited[id]) return;
    this.bonds[id] = Math.min(BOND_MAX, (this.bonds[id] || 0) + n);
  }

  get partnerOut() { return this.partner && !this.errand ? this.partner : null; }

  // 마을 게시판: 사흘에 한 번 의뢰 3개를 새로 붙인다
  refreshBoard() {
    if (this.boardDay && this.day < this.boardDay + BOARD_DAYS) return;
    const pool = QUESTS.filter((q) => !q.open || this.guardians[q.open]).map((q) => q.id);
    this.board = [];
    while (this.board.length < 3 && pool.length) {
      this.board.push(pool.splice(rand(pool.length), 1)[0]);
    }
    this.boardDay = this.day;
  }

  completeQuest(qid) {
    const q = QUESTS.find((x) => x.id === qid);
    if (!q || !this.hasAll(q.need)) return null;
    const cap = this.trainCap;
    this.takeAll(q.need);
    this.coin += q.coin;
    this.questsDone += 1;
    this.addAlign(3, 0);
    this.board = this.board.filter((id) => id !== qid);
    // 의뢰 네 개마다 레시피 하나를 선물 받는다
    let recipe = null;
    if (this.questsDone % 4 === 0) {
      const unknown = RECIPES.filter((r) => !this.knows(r.out));
      if (unknown.length) {
        recipe = unknown[rand(unknown.length)].out;
        this.learnRecipe(recipe);
      }
    }
    return { q, recipe, cap: this.trainCap > cap };
  }

  // 잠들기: 다음 날로. 정령 심부름 결과, 계절 시험 결과를 돌려준다.
  sleep() {
    const report = {};
    if (this.errand && this.partner) {
      // 갈 수 있는 구역의 재료 2~3개 + 호감도
      const zones = Object.keys(ZONES).filter((z) => this.canEnter(z));
      const got = {};
      const n = 2 + (Math.random() < this.stats.emp / 80 ? 1 : 0);
      for (let i = 0; i < n; i += 1) {
        const z = zones[rand(zones.length)];
        const nodes = GATHER[z].filter((g) => !g.once);
        const id = this.itemOf(nodes[rand(nodes.length)].item);
        got[id] = (got[id] || 0) + 1;
        this.addItem(id, 1);
      }
      this.addBond(this.partner, 3);
      report.errand = got;
    }
    this.errand = false;
    if (this.partner) this.addBond(this.partner, 1);
    const trial = SEASON_TRIALS[this.day];
    if (trial && !this.trials[this.day]) {
      const pass = this.statTotal >= trial.need;
      this.trials[this.day] = pass ? 'pass' : 'fail';
      report.trial = { day: this.day, need: trial.need, pass };
      if (pass) {
        Object.entries(trial.reward).forEach(([id, k]) => this.addItem(id, k));
        this.lampAtk += trial.lamp;
        report.trial.reward = trial.reward;
        report.trial.lamp = trial.lamp;
      }
    }
    const oldSeason = this.seasonIndex;
    this.day += 1;
    if (this.seasonIndex !== oldSeason) report.season = this.season.name;
    this.buffs = {};
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.ap = this.maxAp;
    this.todayGathered = {};
    this.defeatedToday = {};
    this.zone = 'yard';
    return report;
  }

  // 전투에서 졌을 때: 오두막에서 깨어나며 하루를 잃고 그날 채집량 절반을 잃는다.
  faint() {
    const lost = {};
    Object.entries(this.todayGathered).forEach(([id, n]) => {
      const loss = Math.min(Math.ceil(n / 2), this.count(id));
      if (loss > 0) {
        this.removeItem(id, loss);
        lost[id] = loss;
      }
    });
    this.errand = false;
    const report = this.sleep();
    return { lost, report };
  }

  ending() {
    const bondMax = Object.values(this.bonds).some((b) => b >= BOND_MAX);
    if (this.guardians.heartkeeper && this.statTotal >= ARCHWITCH_STAT_TOTAL && this.questsDone >= ARCHWITCH_QUESTS) return 'archwitch';
    if (this.contract && this.shadow >= MISTLORD_SHADOW && this.shadow > this.light) return 'mistlord';
    if (this.questsDone >= APOTHECARY_QUESTS && this.light > this.shadow) return 'apothecary';
    if (bondMax) return 'spiritfriend';
    return 'plain';
  }

  recordEnding(id) {
    const mem = loadMemory();
    if (!mem.endings.includes(id)) mem.endings.push(id);
    saveMemory(mem);
  }

  save() {
    localStorage.setItem(SAVE_KEY, JSON.stringify(this));
  }

  static hasSave() {
    return !!(localStorage.getItem(SAVE_KEY) || localStorage.getItem(OLD_SAVE_KEY));
  }

  static load() {
    const raw = localStorage.getItem(SAVE_KEY) || localStorage.getItem(OLD_SAVE_KEY);
    if (!raw) return null;
    // 첫 버전 저장 파일은 guardianBeaten 하나만 있었다 (지금은 getter 라 그대로 넣으면 안 됨)
    const { guardianBeaten, ...data } = JSON.parse(raw);
    const s = Object.assign(new GameState(), data);
    // 이야기가 생기기 전의 저장: 이미 지나온 일은 본 것으로 친다
    if (!data.story) {
      s.story = { opening: true, village: s.questsDone > 0 };
      Object.keys(s.visited).forEach((z) => { s.story[z] = true; });
      Object.keys(s.guardians).forEach((g) => { s.story[g] = true; s.story[`${g}_win`] = true; });
    }
    if (guardianBeaten !== undefined && !data.guardians) s.guardians = { turtle: !!guardianBeaten };
    return s;
  }

  static clearSave() {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(OLD_SAVE_KEY);
  }
}

export { RECIPES, DAY_LIMIT };
