// 밸런스 확인: 게임의 실제 규칙(state.js, combat.js)으로 100일을 여러 번 돌려 본다. 걷는 시간은 빼고 행동력만 센다.
// 실행: npm run sim [-- 횟수]
//   수련만: 행동력을 모두 수련에 쓰고, 이길 만하면 수문장에게 도전한다
//   느긋하게: 골고루 하되 행동력의 3분의 1을 그냥 흘려보내고 사냥도 이틀에 한 번쯤만 한다
//   골고루: 채집, 연금, 의뢰, 정령, 사냥, 수련을 섞는다
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
const { GameState } = await import('../src/state.js');
const D = await import('../src/data.js');
const { GATHER, SPAWNS } = await import('../src/maps.js');
const C = await import('../src/combat.js');

const R = (a, b) => a + Math.random() * (b - a);
const BOSSES = ['turtle', 'fox', 'oldtree', 'heartkeeper'];

// 전투 한 판. 상식적으로 싸우는 사람 흉내: 힘 모으면 방어, 아프면 약, 가장 센 마법
function fight(s, type, usePotions = true) {
  const e = C.makeEnemy(D.MONSTERS[type], s.season);
  const g = { p: 20, e: 0, slow: 0 };
  let defending = false; let guarded = 0; let charge = 0; let turns = 0;
  const pet = s.partnerOut;
  while (turns < 200) {
    g.slow = e.slow;
    const who = C.advanceGauge(g, s.stats.agi, e.spd);
    e.slow = g.slow;
    if (who === 'p') {
      turns += 1;
      defending = false;
      const spells = D.SPELLS.filter((q) => s.spells.includes(q.id) && !q.heal && s.mp >= q.mp);
      const best = spells.map((q) => [C.spellDamage(s, e, q, 1), q]).sort((a, b) => b[0] - a[0])[0];
      const hurt = s.hp < s.maxHp * 0.4;
      const heal = usePotions && hurt && ['hipotion', 'potion'].find((id) => s.count(id));
      const warm = hurt && s.spells.includes('warmth') && s.mp >= 12;
      if (e.charged) { defending = true; g.p = 30; }
      else if (heal) { s.removeItem(heal); s.hp = Math.min(s.maxHp, s.hp + (heal === 'potion' ? 60 : 150)); }
      else if (warm) { s.mp -= 12; s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * 0.35)); }
      else if (e.boss && usePotions && !guarded && s.count('guardcharm')) { s.removeItem('guardcharm'); guarded = 3; }
      else if (e.boss && usePotions && !e.poison && s.count('venom')) { s.removeItem('venom'); e.poison = 4; }
      else if (usePotions && (!best || s.mp < 5) && s.count('ether')) { s.removeItem('ether'); s.mp = Math.min(s.maxMp, s.mp + 30); }
      else {
        const lamp = C.lampDamage(s, e, R(0.85, 1.15));
        const bomb = usePotions && e.boss && s.count('bomb') ? C.bombDamage(s, e, 'bomb') : 0;
        if (best && best[0] >= lamp && best[0] >= bomb) {
          s.mp -= best[1].mp;
          const d = C.spellDamage(s, e, best[1], R(0.9, 1.1));
          e.hp -= d;
          if (best[1].slow) e.slow = best[1].slow;
          if (best[1].blind) e.blind = best[1].blind;
          if (best[1].drain) s.hp = Math.min(s.maxHp, s.hp + Math.round(d * best[1].drain));
        } else if (bomb > lamp) { s.removeItem('bomb'); e.hp -= bomb; }
        else e.hp -= lamp;
      }
      if (pet && e.hp > 0) {
        charge += C.spiritCharge(s, pet);
        if (charge >= 100) {
          charge = 0;
          const sk = D.SPIRITS[pet].special;
          if (sk.kind === 'heal') s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * sk.power));
          else { e.hp -= C.spiritSpecial(s, e, pet, R(0.9, 1.1)); if (sk.kind === 'bind') e.slow = 2; }
        } else e.hp -= C.spiritHit(s, e, pet, R(0.8, 1.2));
      }
    } else {
      if (e.poison > 0) { e.poison -= 1; e.hp -= C.poisonDamage(e); if (e.hp <= 0) return { win: true, turns }; }
      C.enemyRage(e);
      const plan = C.enemyPlan(e);
      if (plan === 'attack') {
        const strong = e.charged; e.charged = false;
        const dodge = C.dodgeChance(s, e);
        if (e.blind > 0) e.blind -= 1;
        if (Math.random() >= dodge) {
          const d = C.enemyDamage(s, e, { defending, guarded: guarded > 0, strong }, R(0.85, 1.15));
          s.hp -= d;
          if (e.trait === 'leech') e.hp = Math.min(e.maxHp, e.hp + Math.round(d * 0.6));
          if (e.trait === 'manaburn') s.mp = Math.max(0, s.mp - 7);
        }
        if (guarded > 0) guarded -= 1;
      }
    }
    if (e.hp <= 0) return { win: true, turns };
    if (s.hp <= 0) return { win: false, turns };
  }
  return { win: false, turns };
}

const clone = (s) => Object.assign(new GameState(), structuredClone({ ...s }));
function odds(s, type, n = 24) {
  let w = 0;
  for (let i = 0; i < n; i += 1) w += fight(clone(s), type).win ? 1 : 0;
  return w / n;
}
function won(s, type, log) {
  const def = D.MONSTERS[type];
  s.addItem(def.drop, 1 + (Math.random() < 0.5 ? 1 : 0) + (def.boss ? 2 : 0));
  if (!s.firstKills[type]) {
    s.firstKills[type] = true;
    ['vit', 'mag', 'int', 'agi', 'sen', 'emp'].sort(() => Math.random() - 0.5).slice(0, 2).forEach((k) => { s.stats[k] += def.exp; });
  }
  s.fightExp(def.exp);
  if (s.partner) s.addBond(s.partner, def.boss ? 5 : 1);
  if (def.boss) { s.guardians[type] = true; log[type] = s.day; if (def.final) s.lampAtk += 5; if (type === 'fox') { s.addAlign(5, 0); s.checkAlignSpells(); } }
}
function boss(s, log) {
  const next = BOSSES.find((b) => !s.guardians[b]);
  if (!next || odds(s, next) < 0.7) return;
  s.zone = 'x';
  const r = fight(s, next);
  if (r.win) { won(s, next, log); log.turns[next] = r.turns; log.stat[next] = s.statTotal; } else { s.faint(); log.lost += 1; }
}
function trainRest(s, order) {
  while (s.ap >= D.TRAIN_AP) {
    const st = order.filter((k) => s.stats[k] < s.trainCap).sort((a, b) => s.stats[a] - s.stats[b])[0];
    if (!st) return;
    s.spendAp(D.TRAIN_AP);
    s.train(st, D.TRAIN_MULT);
    if (st === 'emp' && s.partner) s.addBond(s.partner, 6);
  }
}
const night = (s, line = 0) => { s.writeJournal(D.JOURNAL[line]); return s.sleep(); };

function trainOnly() {
  const s = new GameState(); const log = { turns: {}, stat: {}, lost: 0, tot: {}, trials: '' };
  while (true) {
    const d = s.day;
    boss(s, log);
    if (s.day === d) { trainRest(s, Object.keys(D.STATS)); if ([25, 50, 75, 100].includes(d)) log.tot[d] = s.statTotal; if (d >= 100) break; night(s); }
  }
  return done(s, log);
}

function balanced({ waste = 0, hunts: maxHunts = 2 } = {}) {
  const s = new GameState(); const log = { turns: {}, stat: {}, lost: 0, tot: {}, trials: '' };
  while (true) {
    const d = s.day;
    s.ap -= Math.round(s.ap * waste);
    // 1. 의뢰
    s.refreshBoard();
    [...s.board].forEach((q) => s.completeQuest(q));
    // 2. 정령
    Object.keys(D.SPIRITS).forEach((id) => { if (!s.recruited[id] && s.canEnter(D.SPIRITS[id].zone)) s.recruit(id); });
    if (s.recruited.rumi) s.partner = 'rumi'; else if (s.recruited.bandi) s.partner = 'bandi';
    // 3. 돈이 모이면 연금 노트
    ['rbook_1', 'rbook_2'].forEach((b) => { const c = D.SHOP.find((x) => x[0] === b)[1]; if (s.coin >= c && !D.ITEMS[b].recipes.every((r) => s.knows(r))) { s.coin -= c; s.addItem(b); s.readRecipeBook(b); } });
    // 4. 채집: 행동력의 절반쯤
    const zones = Object.keys(D.ZONES).filter((z) => s.canEnter(z));
    const nodes = zones.flatMap((z) => GATHER[z].map((n, i) => ({ z, i, n }))).filter((q) => s.canGather(q.z, q.i));
    nodes.filter((q) => q.n.once).forEach((q) => s.gather(q.z, q.i));
    const value = (q) => 1 / (1 + s.count(s.nodeItem(q.z, q.i)));
    let g = Math.floor(s.ap / 4);
    while (g > 0 && s.ap >= D.GATHER_AP) { nodes.sort((a, b) => value(b) - value(a)); const q = nodes.find((x) => s.canGather(x.z, x.i)); if (!q) break; s.spendAp(D.GATHER_AP); s.gather(q.z, q.i); g -= 1; }
    // 5. 마법서
    Object.keys(s.inv).filter((id) => D.ITEMS[id].kind === 'book').forEach((id) => { if (s.ap >= 2) { s.spendAp(2); s.read(id); } });
    // 6. 실험 (사흘에 한 번 새 레시피 하나를 맞힌다고 본다) + 연금
    if (d % 3 === 0) { const r = D.RECIPES.find((x) => !s.knows(x.out) && s.hasAll(x.need)); if (r) s.learnRecipe(r.out); }
    let c = 3;
    const made = { potion: 4, hipotion: 4, ether: 3, bomb: 3, venom: 2, guardcharm: 2 };
    D.RECIPES.filter((r) => s.knows(r.out)).sort((a, b) => (D.ITEMS[b.out].max ? 1 : 0) - (D.ITEMS[a.out].max ? 1 : 0)).forEach((r) => {
      while (c > 0 && s.ap >= 1 && s.canCraft(r) && (D.ITEMS[r.out].max || s.count(r.out) < (made[r.out] || 0))) { s.spendAp(1); s.craft(r, Math.random() < 0.7 ? r.heat : 0); c -= 1; }
    });
    // 7. 수문장, 그리고 쉬운 사냥 두 판
    boss(s, log);
    if (s.day !== d) continue;
    let hunts = maxHunts;
    zones.flatMap((z) => SPAWNS[z]).sort(() => Math.random() - 0.5).forEach((m) => {
      if (hunts <= 0 || s.hp < s.maxHp * 0.6) return;
      if (odds(s, m.type, 8) < 1) return;
      hunts -= 1;
      if (fight(s, m.type).win) won(s, m.type, log); else s.hp = 1;
    });
    s.hp = Math.max(1, s.hp);
    trainRest(s, ['int', 'vit', 'mag', 'agi', 'emp', 'sen']);
    if ([25, 50, 75, 100].includes(d)) log.tot[d] = s.statTotal;
    if (d >= 100) break;
    night(s, d % 2 ? 0 : 1);
    s.checkAlignSpells();
  }
  return done(s, log);
}
function done(s, log) { return { ...log, end: s.ending(), lamp: s.lampAtk, quests: s.questsDone, trials: Object.values(s.trials).map((t) => (t === 'pass' ? 'O' : 'X')).join(''), stats: s.stats }; }

const N = Number(process.argv[2] || 30);
const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
for (const [name, run] of [['수련만', trainOnly], ['느긋하게', () => balanced({ waste: 0.35, hunts: Math.random() < 0.5 ? 1 : 0 })], ['골고루', balanced]]) {
  const rs = Array.from({ length: N }, run);
  console.log(`\n[${name}] ${N}번`);
  BOSSES.forEach((b) => {
    const w = rs.filter((r) => r[b]);
    console.log(`  ${D.MONSTERS[b].name}: 이긴 비율 ${Math.round((100 * w.length) / N)}%${w.length ? `, 가운데 날짜 ${med(w.map((r) => r[b]))}일 (${Math.min(...w.map((r) => r[b]))}~${Math.max(...w.map((r) => r[b]))}), ${med(w.map((r) => r.turns[b]))}턴, 스탯 합 ${med(w.map((r) => r.stat[b]))}` : ''}`);
  });
  console.log(`  스탯 합: ${[25, 50, 75, 100].map((d) => `${d}일 ${med(rs.map((r) => r.tot[d] || 0))}`).join(', ')} | 등불 ${med(rs.map((r) => r.lamp))} | 의뢰 ${med(rs.map((r) => r.quests))}`);
  const c = (k) => Object.entries(rs.reduce((a, r) => { a[r[k]] = (a[r[k]] || 0) + 1; return a; }, {})).map(([a, b]) => `${a} ${b}`).join(', ');
  console.log(`  엔딩: ${c('end')} | 계절 시험: ${c('trials')}`);
}

// 첫날 스탯으로 앞쪽 몬스터와 싸우면
console.log('\n[첫날 전투] 이길 확률과 남는 HP');
['slime', 'hedgehog', 'crab', 'wisp'].forEach((m) => {
  const hp = []; let w = 0;
  for (let i = 0; i < 200; i += 1) { const s = new GameState(); if (fight(s, m, false).win) { w += 1; hp.push(s.hp / s.maxHp); } }
  console.log(`  ${D.MONSTERS[m].name}: ${w / 2}%, HP ${Math.round((100 * hp.reduce((a, b) => a + b, 0)) / Math.max(1, hp.length))}% 남음`);
});
