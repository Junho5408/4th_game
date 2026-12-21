import Phaser from 'phaser';
import { enemyTexture, artScale, isHD } from '../sprites.js';
import {
  MONSTERS, SPELLS, ITEMS, STATS, DAY_LIMIT, ELEMENTS, BEATS, SPIRITS, ZONES,
} from '../data.js';
import { button, panel, textStyle } from '../ui.js';
import { loadLive2D, createRio, createMonster } from '../live2d.js';

const rand = (a, b) => a + Math.random() * (b - a);
// 새 구역 그림이 없을 때 전투 배경에 대신 쓸 그림과 색 (World 의 LOOK_FALLBACK 과 같은 뜻)
const BG_FALLBACK = {
  swampground: ['mossground', 0x9fb4c4], swamptree: ['darktree', 0x8fa0b8],
  heartground: ['mossground', 0xe0c090], hearttree: ['darktree', 0xf0c080],
};
const HEIGHTS = {
  slime: 150, wisp: 200, shroom: 210, turtle: 250, toad: 190, moth: 210, fox: 270, rootling: 220, shade: 240, oldtree: 300, heartkeeper: 300,
};

// 상성 배율: 이기면 1.5, 지면 0.7
export function elementMult(atk, def) {
  if (!atk || !def) return 1;
  if (BEATS[atk] === def) return 1.5;
  if (BEATS[def] === atk) return 0.7;
  return 1;
}

// 턴제 전투. 민첩(속도)만큼 게이지가 차고 100이 되면 행동한다.
// 위쪽 '행동 순서' 줄에서 다음 차례를 미리 보고, 이끼 묶기(감속)나 방어(게이지 당김)로 순서를 비튼다.
// 동료 정령은 리오가 행동할 때마다 따라 공격하고, 게이지가 차면 필살기를 쓴다.
export class BattleScene extends Phaser.Scene {
  constructor() { super('Battle'); }

  get state() { return this.registry.get('state'); }

  init(data) {
    this.monsterType = data.type;
    this.spawnKey = data.key;
  }

  // 전투에서는 고화질 리그 그림을 쓴다 (처음 한 번만 내려받음)
  preload() { loadLive2D(this, this.monsterType); }

  create() {
    const s = this.state;
    const def = MONSTERS[this.monsterType];
    // 계절이 지날수록 일반 몬스터가 조금씩 강해진다 (수문장은 그대로)
    const k = def.boss ? 1 : s.season.enemy;
    this.enemy = {
      ...def, hp: Math.round(def.hp * k), maxHp: Math.round(def.hp * k), atk: Math.round(def.atk * k),
      gauge: 0, slow: 0, blind: 0, poison: 0, acts: 0, charged: false,
    };
    this.player = { gauge: 20, defending: false, guard: 0 };
    this.spiritId = s.partnerOut;
    this.spiritCharge = 0;
    this.over = false;
    this.menuObjs = [];

    this.drawBackground(s.zone);
    this.add.ellipse(230, 424, 170, 34, 0x0b0907, 0.55);
    this.add.ellipse(700, 404, def.boss ? 280 : 190, 40, 0x0b0907, 0.55);
    this.rio = createRio(this, 230, 426, 330);
    this.playerSprite = this.rio ? this.rio.view : this.add.image(250, 340, 'witch').setScale(2.4 * artScale('witch'));
    this.foe = createMonster(this, this.monsterType, 700, 406, HEIGHTS[this.monsterType] || 200);
    if (this.foe) {
      this.enemySprite = this.foe.view; // 트윈용 (x, y, alpha)
    } else {
      const tex = this.monsterType === 'turtle' ? 'turtle' : enemyTexture(this, this.monsterType);
      const big = tex === 'blob' ? (def.boss ? 5 : 3.6) : (def.boss ? 2.2 : 2.6);
      this.enemySprite = this.add.image(700, 300, tex).setScale(big * artScale(tex)).setOrigin(0.5, 0.75);
      if (tex === 'blob') this.enemySprite.setTint(def.tint);
      this.tweens.add({ targets: this.enemySprite, scaleY: this.enemySprite.scaleY * 1.04, duration: 900, yoyo: true, repeat: -1 });
    }
    if (this.spiritId) this.buildSpirit();

    const el = def.element ? `  [${ELEMENTS[def.element]}]` : '';
    this.add.text(700, 64, `${def.name}${el}`, textStyle(24, '#f3c75f')).setOrigin(0.5);
    this.enemyHpText = this.add.text(700, 94, '', textStyle(17)).setOrigin(0.5);
    this.playerText = this.add.text(230, 440, '', textStyle(17)).setOrigin(0.5);
    this.orderText = this.add.text(24, 20, '', textStyle(17, '#d8ccb4'));
    this.spiritText = this.add.text(24, 46, '', textStyle(15, '#bfe4ff'));

    panel(this, 16, 460, 520, 164);
    this.logText = this.add.text(32, 474, '', textStyle(16, '#f4ead5', { lineSpacing: 6, wordWrap: { width: 490 } }));
    this.lines = [];
    this.log(`${def.name}이(가) 나타났다!`);
    if (this.spiritId) this.log(`${SPIRITS[this.spiritId].name}이(가) 리오 곁에서 빛난다.`);
    this.refresh();
    this.time.delayedCall(500, () => this.nextTurn());
  }

  drawBackground(zone) {
    const z = ZONES[zone] || ZONES.yard;
    const pick = (key) => (this.textures.exists(key) || !BG_FALLBACK[key] ? [key, null] : BG_FALLBACK[key]);
    const [ground, gt] = pick(z.ground);
    const [treeKey, tt] = pick(z.tree);
    const bg = this.add.tileSprite(0, 0, 960, 640, ground).setOrigin(0, 0).setTileScale(2 * artScale(ground));
    if (gt) bg.setTint(gt);
    for (let i = 0; i < 9; i += 1) {
      const t = this.add.image(i * 120 + (i % 2) * 40 - 20, 130 + (i % 3) * 14, treeKey)
        .setScale((isHD(treeKey) ? 1.25 : 2) * artScale(treeKey)).setOrigin(0.5, 1);
      if (tt) t.setTint(tt);
    }
    this.add.rectangle(0, 0, 960, 640, 0x0b0907, 0.45).setOrigin(0, 0);
  }

  buildSpirit() {
    const sp = SPIRITS[this.spiritId];
    const c = this.add.container(370, 250);
    if (this.textures.exists('fx_light')) {
      const s = artScale('fx_light');
      const halo = this.add.image(0, 0, 'fx_light').setTint(sp.color).setBlendMode(Phaser.BlendModes.ADD).setScale(s * 2.2).setAlpha(0.7);
      const core = this.add.image(0, 0, 'fx_light').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setScale(s * 0.6);
      c.add([halo, core]);
      this.tweens.add({ targets: halo, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 });
    } else {
      c.add(this.add.circle(0, 0, 14, sp.color));
    }
    this.tweens.add({ targets: c, y: 230, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.spiritView = c;
  }

  log(t) {
    this.lines.push(t);
    this.lines = this.lines.slice(-5);
    this.logText.setText(this.lines.join('\n'));
    // 줄바꿈으로 칸을 넘치면 오래된 줄부터 지운다
    while (this.logText.height > 146 && this.lines.length > 1) {
      this.lines.shift();
      this.logText.setText(this.lines.join('\n'));
    }
  }

  // 게이지를 앞으로 돌려 다음에 행동할 쪽을 정한다. g 는 복사본이라 미리보기에도 쓴다.
  advance(g) {
    const ps = this.state.stats.agi;
    const es = g.slow > 0 ? this.enemy.spd / 2 : this.enemy.spd;
    const tp = (100 - g.p) / ps;
    const te = (100 - g.e) / es;
    if (tp <= te) {
      g.e += te === Infinity ? 0 : tp * es;
      g.p = 0;
      return 'p';
    }
    g.p += te * ps;
    g.e = 0;
    if (g.slow > 0) g.slow -= 1;
    return 'e';
  }

  previewOrder(n = 5) {
    const g = { p: this.player.gauge, e: this.enemy.gauge, slow: this.enemy.slow };
    const out = [];
    for (let i = 0; i < n; i += 1) out.push(this.advance(g));
    return out;
  }

  refresh() {
    const s = this.state;
    const e = this.enemy;
    const st = [];
    if (e.slow > 0) st.push('묶임');
    if (e.blind > 0) st.push('안개');
    if (e.poison > 0) st.push('중독');
    if (e.charged) st.push('힘을 모음!');
    this.enemyHpText.setText(`HP ${Math.max(0, e.hp)}/${e.maxHp}${st.length ? `  (${st.join(', ')})` : ''}`);
    this.playerText.setText(`리오  HP ${s.hp}/${s.maxHp}  MP ${s.mp}/${s.maxMp}${this.player.guard > 0 ? '  (부적)' : ''}`);
    const names = this.previewOrder().map((w) => (w === 'p' ? '리오' : e.name.replace('수문장 ', '')));
    this.orderText.setText(`행동 순서: ${names.join(' → ')}`);
    if (this.spiritId) {
      this.spiritText.setText(`${SPIRITS[this.spiritId].name} 필살기 게이지 ${Math.min(100, Math.round(this.spiritCharge))}%`);
    }
    this.game.events.emit('state-changed');
  }

  nextTurn() {
    if (this.over) return;
    const g = { p: this.player.gauge, e: this.enemy.gauge, slow: this.enemy.slow };
    const who = this.advance(g);
    this.player.gauge = g.p;
    this.enemy.gauge = g.e;
    this.enemy.slow = g.slow;
    this.refresh();
    if (who === 'p') {
      this.player.defending = false;
      this.showMenu();
    } else {
      this.time.delayedCall(600, () => this.enemyAct());
    }
  }

  clearMenu() {
    this.menuObjs.forEach((o) => o.destroy());
    this.menuObjs = [];
  }

  showMenu(sub = null) {
    this.clearMenu();
    const s = this.state;
    const x = 560;
    let y = 458;
    const btn = (label, fn, disabled = false) => {
      this.menuObjs.push(button(this, x, y, label, fn, { width: 384, disabled, size: 17, height: 32 }));
      y += 35;
    };
    if (sub === 'spell' || sub === 'spell2') {
      const list = SPELLS.filter((sp) => s.spells.includes(sp.id));
      const page = sub === 'spell2' ? list.slice(3) : list.slice(0, 3);
      page.forEach((sp) => {
        const tag = sp.element ? `${ELEMENTS[sp.element]} ` : '';
        btn(`${sp.name} (MP ${sp.mp}) ${tag}${this.hintFor(sp)}`, () => this.castSpell(sp), s.mp < sp.mp);
      });
      if (list.length > 3) btn(sub === 'spell2' ? '앞 장' : '다음 장', () => this.showMenu(sub === 'spell2' ? 'spell' : 'spell2'));
      btn('뒤로', () => this.showMenu());
    } else if (sub === 'item' || sub === 'item2') {
      const list = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'use' && s.count(id) > 0);
      const page = sub === 'item2' ? list.slice(3) : list.slice(0, 3);
      if (!list.length) btn('쓸 수 있는 아이템이 없어요', () => {}, true);
      page.forEach((id) => btn(`${ITEMS[id].name} x${s.count(id)} - ${ITEMS[id].desc}`, () => this.useItem(id)));
      if (list.length > 3) btn(sub === 'item2' ? '앞 장' : '다음 장', () => this.showMenu(sub === 'item2' ? 'item' : 'item2'));
      btn('뒤로', () => this.showMenu());
    } else {
      btn('등불로 치기', () => this.attack());
      btn('마법', () => this.showMenu('spell'));
      btn('아이템', () => this.showMenu('item'));
      btn('방어 (받는 피해 절반, 다음 차례가 빨라짐)', () => this.defend());
      btn('도망치기', () => this.flee(), !!this.enemy.boss);
    }
  }

  // 상성 귀띔: 잘 듣는 마법에 표시
  hintFor(sp) {
    const m = elementMult(sp.element, this.enemy.element);
    return m > 1 ? '◎' : m < 1 ? '△' : '';
  }

  hitEnemy(dmg, delay = 0) {
    this.enemy.hp -= dmg;
    this.time.delayedCall(delay, () => {
      if (this.foe) this.foe.play('hurt');
      else this.tweens.add({ targets: this.enemySprite, alpha: 0.3, yoyo: true, duration: 90, repeat: 1 });
      this.popNumber(dmg, 700, 220, '#ffffff');
    });
  }

  popNumber(n, x, y, color) {
    const t = this.add.text(x + Phaser.Math.Between(-30, 30), y, `${n}`, textStyle(28, color, { fontStyle: 'bold' })).setOrigin(0.5);
    this.tweens.add({ targets: t, y: y - 50, alpha: 0, duration: 900, onComplete: () => t.destroy() });
  }

  rioPlays(name) { if (this.rio) this.rio.play(name); }

  endPlayerTurn() {
    this.clearMenu();
    this.refresh();
    if (this.enemy.hp <= 0) { this.win(); return; }
    if (this.spiritId) {
      this.time.delayedCall(420, () => {
        this.spiritAct();
        this.refresh();
        if (this.enemy.hp <= 0) { this.win(); return; }
        this.time.delayedCall(450, () => this.nextTurn());
      });
      return;
    }
    this.time.delayedCall(450, () => this.nextTurn());
  }

  // 동료 정령: 교감과 호감도가 높을수록 세다
  spiritAct() {
    const s = this.state;
    const sp = SPIRITS[this.spiritId];
    const bond = s.bonds[this.spiritId] || 0;
    const power = s.stats.emp * 0.7 + bond * 0.15;
    this.spiritCharge += 20 + s.stats.emp / 4 + bond / 10;
    if (this.spiritView) this.tweens.add({ targets: this.spiritView, x: 520, duration: 180, yoyo: true });
    if (this.spiritCharge >= 100) {
      this.spiritCharge = 0;
      const sk = sp.special;
      if (sk.kind === 'heal') {
        const before = s.hp;
        s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * sk.power));
        this.log(`${sp.name}의 ${sk.name}! HP +${s.hp - before}`);
        this.popNumber(`+${s.hp - before}`, 230, 220, '#9fe3a0');
        return;
      }
      const dmg = Math.max(1, Math.round(power * sk.power * elementMult(sk.element, this.enemy.element) * rand(0.9, 1.1)));
      this.hitEnemy(dmg, 150);
      let msg = `${sp.name}의 ${sk.name}! ${dmg} 피해.`;
      if (sk.kind === 'bind') { this.enemy.slow = 2; msg += ' 적이 갇혀 느려졌다.'; }
      this.log(msg);
      return;
    }
    const dmg = Math.max(1, Math.round(power * rand(0.8, 1.2)) - Math.floor(this.enemy.def / 3));
    this.hitEnemy(dmg, 150);
    this.log(`${sp.name}이(가) 몸을 부딪쳤다. ${dmg} 피해.`);
  }

  attack() {
    const s = this.state;
    const base = s.lampAtk + Math.floor(s.stats.vit / 4);
    const dmg = Math.max(1, Math.round(base * rand(0.85, 1.15)) - this.enemy.def);
    this.rioPlays('attack');
    this.hitEnemy(dmg, 170);
    this.log(`리오의 등불 공격! ${dmg} 피해.`);
    this.endPlayerTurn();
  }

  castSpell(sp) {
    const s = this.state;
    s.mp -= sp.mp;
    this.rioPlays('cast');
    if (sp.heal) {
      const before = s.hp;
      s.hp = Math.min(s.maxHp, s.hp + Math.round(s.maxHp * sp.heal));
      this.log(`${sp.name}! HP +${s.hp - before}.`);
      this.popNumber(`+${s.hp - before}`, 230, 220, '#9fe3a0');
      this.endPlayerTurn();
      return;
    }
    const mult = elementMult(sp.element, this.enemy.element);
    const raw = s.stats.int * sp.power * (1 + s.spellBonus) * mult * rand(0.9, 1.1);
    const dmg = Math.max(1, Math.round(raw) - Math.floor(this.enemy.def / 2));
    this.hitEnemy(dmg, 300);
    let msg = `${sp.name}! ${dmg} 피해.`;
    if (mult > 1) msg += ' 효과가 굉장하다!';
    if (mult < 1) msg += ' 별로 듣지 않는다...';
    if (sp.slow) { this.enemy.slow = sp.slow; msg += ' 적이 묶여 느려졌다.'; }
    if (sp.blind) { this.enemy.blind = sp.blind; msg += ' 안개가 적의 눈을 가렸다.'; }
    if (sp.drain) {
      const heal = Math.round(dmg * sp.drain);
      s.hp = Math.min(s.maxHp, s.hp + heal);
      msg += ` HP +${heal}.`;
    }
    this.log(msg);
    this.endPlayerTurn();
  }

  useItem(id) {
    const s = this.state;
    s.removeItem(id);
    const e = this.enemy;
    if (id === 'potion' || id === 'hipotion') {
      const before = s.hp;
      s.hp = Math.min(s.maxHp, s.hp + (id === 'potion' ? 60 : 150));
      this.log(`${ITEMS[id].name}을 마셨다. HP +${s.hp - before}.`);
    } else if (id === 'ether') {
      const before = s.mp;
      s.mp = Math.min(s.maxMp, s.mp + 30);
      this.log(`기력약을 마셨다. MP +${s.mp - before}.`);
    } else if (id === 'bomb') {
      this.rioPlays('cast');
      const dmg = Math.round(40 * elementMult('mist', e.element));
      this.hitEnemy(dmg, 300);
      this.log(`안개폭탄! ${dmg} 피해.`);
    } else if (id === 'icebottle') {
      this.rioPlays('cast');
      this.hitEnemy(30, 300);
      e.slow = 3;
      this.log('얼음병! 30 피해, 적이 얼어붙어 느려졌다.');
    } else if (id === 'venom') {
      this.rioPlays('cast');
      e.poison = 4;
      this.log('독병을 던졌다! 적이 중독되었다.');
    } else if (id === 'guardcharm') {
      this.player.guard = 3;
      this.log('방어 부적이 빛난다. 3턴 동안 받는 피해 절반.');
    } else if (id === 'speedcharm') {
      this.player.gauge = 100;
      this.log('속도 부적! 몸이 가벼워졌다. 바로 한 번 더!');
    }
    this.endPlayerTurn();
  }

  defend() {
    this.player.defending = true;
    this.player.gauge = 30;
    this.log('리오는 등불을 앞세워 몸을 지켰다.');
    this.endPlayerTurn();
  }

  flee() {
    const s = this.state;
    const chance = Phaser.Math.Clamp(0.4 + (s.stats.agi - this.enemy.spd) * 0.04, 0.1, 0.9);
    if (Math.random() < chance) {
      this.log('무사히 도망쳤다.');
      this.over = true;
      this.clearMenu();
      this.time.delayedCall(600, () => this.leave());
    } else {
      this.log('도망치지 못했다!');
      this.endPlayerTurn();
    }
  }

  enemyAct() {
    if (this.over) return;
    const s = this.state;
    const e = this.enemy;
    // 중독: 적 차례마다 최대 HP 의 6%
    if (e.poison > 0) {
      e.poison -= 1;
      const pd = Math.max(3, Math.round(e.maxHp * 0.06));
      this.hitEnemy(pd);
      this.log(`독이 퍼진다. ${e.name}에게 ${pd} 피해.`);
      if (e.hp <= 0) { this.refresh(); this.win(); return; }
    }
    e.acts += 1;
    // 수문장은 세 번째 행동마다 힘을 모았다가 다음에 두 배로 친다 (방어로 대비)
    if (e.boss && !e.charged && e.acts % 3 === 0) {
      e.charged = true;
      this.log(`${e.name}이(가) 힘을 모으고 있다! (다음 공격 2배, 방어하세요)`);
      if (this.foe) this.foe.play('cast');
      this.refresh();
      this.time.delayedCall(500, () => this.nextTurn());
      return;
    }
    if (this.foe) this.foe.play('attack');
    let dodge = Phaser.Math.Clamp((s.stats.agi - e.spd) * 0.02, 0, 0.3);
    if (e.blind > 0) { e.blind -= 1; dodge += 0.45; }
    const strong = e.charged;
    e.charged = false;
    if (Math.random() < dodge) {
      this.log(`${e.name}의 공격을 피했다!`);
    } else {
      let dmg = Math.max(1, Math.round(e.atk * rand(0.85, 1.15)) - Math.floor(s.stats.vit / 5));
      if (strong) dmg *= 2;
      if (this.player.defending) dmg = Math.ceil(dmg / 2);
      if (this.player.guard > 0) dmg = Math.ceil(dmg / 2);
      s.hp = Math.max(0, s.hp - dmg);
      this.time.delayedCall(170, () => {
        this.rioPlays('hurt');
        this.cameras.main.shake(strong ? 260 : 120, strong ? 0.012 : 0.006);
        this.popNumber(dmg, 230, 220, '#ff9a7a');
      });
      this.log(`${e.name}의 ${strong ? '강한 ' : ''}공격! ${dmg} 피해.`);
    }
    if (this.player.guard > 0) this.player.guard -= 1;
    this.refresh();
    if (s.hp <= 0) { this.lose(); return; }
    this.time.delayedCall(400, () => this.nextTurn());
  }

  win() {
    if (this.over) return;
    this.over = true;
    this.clearMenu();
    // 쓰러진 적은 가라앉으며 사라짐
    this.tweens.add({ targets: this.enemySprite, alpha: 0, y: this.enemySprite.y + 20, delay: 350, duration: 600 });
    const s = this.state;
    const e = this.enemy;
    const n = Phaser.Math.Between(1, 2) + (e.boss ? 2 : 0);
    s.addItem(e.drop, n);
    s.todayGathered[e.drop] = (s.todayGathered[e.drop] || 0) + n;
    const msgs = [`${e.name}을(를) 물리쳤다! ${ITEMS[e.drop].name} ${n}개.`];
    // 경험치는 적 종류별 첫 승리 때만: 무작위 스탯 두 개가 오른다
    if (!s.firstKills[this.monsterType]) {
      s.firstKills[this.monsterType] = true;
      const keys = Phaser.Utils.Array.Shuffle(['vit', 'mag', 'int', 'agi', 'sen', 'emp']).slice(0, 2);
      keys.forEach((k) => { s.stats[k] += e.exp; });
      msgs.push(`처음 이긴 상대라 깨달음을 얻었다. ${keys.map((k) => `${STATS[k].name} +${e.exp}`).join(', ')}`);
    }
    if (this.spiritId) s.addBond(this.spiritId, e.boss ? 5 : 1);
    if (e.boss) {
      s.guardians[this.monsterType] = true;
      if (e.final) msgs.push('숲의 심장지기가 등불을 인정했다. 숲 가장 깊은 곳의 빛이 리오의 등불에 옮겨붙었다.');
      else msgs.push('수문장이 길을 비켜 주었다. 더 깊은 숲으로 갈 수 있다.');
      if (e.final) s.lampAtk += 5;
    }
    if (this.spawnKey) s.defeatedToday[this.spawnKey] = true;
    msgs.forEach((m) => this.log(m));
    this.refresh();
    if (this.monsterType === 'fox' && !s.contract && !s.foxAsked) {
      s.foxAsked = true;
      this.time.delayedCall(900, () => this.foxChoice());
      return;
    }
    this.menuObjs.push(button(this, 560, 560, '계속', () => this.leave(e.boss), { width: 200 }));
  }

  // 늪안개 여우: 쓰러진 뒤 계약을 제안한다 (그늘 성향, 여우불, '안개의 주인' 엔딩 조건)
  foxChoice() {
    const s = this.state;
    this.log('여우: "나와 계약하겠니? 안개가 네 편이 되어 줄게. 대신 네 그림자를 조금 나눠 줘."');
    const box = panel(this, 556, 470, 390, 150);
    this.menuObjs.push({ destroy: () => box.destroy() });
    this.menuObjs.push(button(this, 570, 490, '계약한다 (그늘 +15, 여우불)', () => {
      s.contract = true;
      s.addAlign(0, 15);
      s.checkAlignSpells();
      this.clearMenu();
      this.log('계약의 안개가 리오의 그림자에 스며들었다. 새 마법: 여우불');
      this.menuObjs.push(button(this, 560, 560, '계속', () => this.leave(true), { width: 200 }));
    }, { width: 360, size: 17, height: 36 }));
    this.menuObjs.push(button(this, 570, 540, '거절하고 놓아준다 (빛 +5)', () => {
      s.addAlign(5, 0);
      s.checkAlignSpells();
      this.clearMenu();
      this.log('여우는 아쉬운 듯 꼬리를 흔들며 안개 속으로 사라졌다.');
      this.menuObjs.push(button(this, 560, 560, '계속', () => this.leave(true), { width: 200 }));
    }, { width: 360, size: 17, height: 36 }));
  }

  lose() {
    this.over = true;
    this.clearMenu();
    const s = this.state;
    if (s.day >= DAY_LIMIT) {
      this.log('리오는 쓰러졌다... 그대로 심사의 밤이 찾아왔다.');
      this.menuObjs.push(button(this, 560, 560, '계속', () => {
        this.scene.stop('World');
        this.scene.stop('Hud');
        this.scene.start('Ending');
      }, { width: 200 }));
      return;
    }
    const { lost } = s.faint();
    s.save();
    const lostText = Object.entries(lost).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(', ');
    this.log(`리오는 쓰러졌다... 오두막에서 다음 날 깨어났다.${lostText ? ` 잃은 재료: ${lostText}` : ''}`);
    this.menuObjs.push(button(this, 560, 560, '계속', () => {
      this.scene.stop('World');
      this.scene.start('World');
    }, { width: 200 }));
  }

  // rebuild=true면 필드를 다시 만든다 (수문장이 사라져야 할 때)
  leave(rebuild = false) {
    if (rebuild) {
      this.registry.set('spawnAt', { x: 1380, y: 600 });
      this.scene.stop('World');
      this.scene.start('World');
      return;
    }
    this.scene.stop();
    this.scene.resume('World');
  }
}
