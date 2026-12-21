import Phaser from 'phaser';
import { enemyTexture, artScale, isHD } from '../sprites.js';
import { MONSTERS, SPELLS, ITEMS, STATS, DAY_LIMIT } from '../data.js';
import { button, panel, textStyle } from '../ui.js';
import { loadLive2D, createRio, createMonster } from '../live2d.js';

const rand = (a, b) => a + Math.random() * (b - a);

// 턴제 전투. 민첩(속도)만큼 게이지가 차고 100이 되면 행동한다.
// 위쪽 '행동 순서' 줄에서 다음 차례를 미리 보고, 이끼 묶기(감속)나 방어(게이지 당김)로 순서를 비튼다.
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
    this.enemy = { ...def, maxHp: def.hp, gauge: 0, slow: 0 };
    this.player = { gauge: 20, defending: false };
    this.over = false;
    this.menuObjs = [];

    // 배경: 지금 있는 곳의 바닥과 나무를 어둡게 깔아 숲속 공터처럼 보이게
    const zone = this.registry.get('state')?.zone;
    const forest = zone === 'moss';
    const ground = forest ? 'mossground' : 'grass';
    const treeKey = forest ? 'darktree' : 'tree';
    this.add.tileSprite(0, 0, 960, 640, ground).setOrigin(0, 0).setTileScale(2 * artScale(ground));
    for (let i = 0; i < 9; i += 1) {
      this.add.image(i * 120 + (i % 2) * 40 - 20, 130 + (i % 3) * 14, treeKey)
        .setScale((isHD(treeKey) ? 1.25 : 2) * artScale(treeKey)).setOrigin(0.5, 1);
    }
    this.add.rectangle(0, 0, 960, 640, 0x0b0907, 0.45).setOrigin(0, 0);
    // 리오와 적: 고화질 리그 (그림이 없으면 예전 픽셀 그림)
    const heights = { slime: 150, wisp: 200, shroom: 210, turtle: 250 };
    this.add.ellipse(230, 424, 170, 34, 0x0b0907, 0.55);
    this.add.ellipse(700, 404, def.boss ? 280 : 190, 40, 0x0b0907, 0.55);
    this.rio = createRio(this, 230, 426, 330);
    this.playerSprite = this.rio ? this.rio.view : this.add.image(250, 340, 'witch').setScale(2.4 * artScale('witch'));
    this.foe = createMonster(this, this.monsterType, 700, 406, heights[this.monsterType] || 200);
    if (this.foe) {
      this.enemySprite = this.foe.view; // 트윈용 (x, y, alpha)
    } else {
      this.enemySprite = def.boss
        ? this.add.image(700, 260, 'turtle').setScale(2.2 * artScale('turtle'))
        : this.add.image(700, 270, enemyTexture(this, this.monsterType)).setScale(2.6 * artScale(enemyTexture(this, this.monsterType)));
      if (this.enemySprite.texture.key === 'blob') this.enemySprite.setTint(def.tint);
    }

    this.add.text(700, 64, def.name, textStyle(24, '#f3c75f')).setOrigin(0.5);
    this.enemyHpText = this.add.text(700, 94, '', textStyle(17)).setOrigin(0.5);
    this.playerText = this.add.text(230, 440, '', textStyle(17)).setOrigin(0.5);
    this.orderText = this.add.text(24, 20, '', textStyle(17, '#d8ccb4'));

    panel(this, 16, 460, 520, 164);
    this.logText = this.add.text(32, 474, '', textStyle(16, '#f4ead5', { lineSpacing: 6, wordWrap: { width: 490 } }));
    this.lines = [];
    this.log(`${def.name}이(가) 나타났다!`);
    this.refresh();
    this.time.delayedCall(500, () => this.nextTurn());
  }

  log(t) {
    this.lines.push(t);
    this.lines = this.lines.slice(-5);
    this.logText.setText(this.lines.join('\n'));
  }

  enemySpd() { return this.enemy.slow > 0 ? this.enemy.spd / 2 : this.enemy.spd; }

  // 게이지를 앞으로 돌려 다음에 행동할 쪽을 정한다. preview=true면 실제 상태를 바꾸지 않는다.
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
    this.enemyHpText.setText(`HP ${Math.max(0, this.enemy.hp)}/${this.enemy.maxHp}${this.enemy.slow > 0 ? '  (묶임)' : ''}`);
    this.playerText.setText(`리오  HP ${s.hp}/${s.maxHp}  MP ${s.mp}/${s.maxMp}`);
    const names = this.previewOrder().map((w) => (w === 'p' ? '리오' : this.enemy.name));
    this.orderText.setText(`행동 순서: ${names.join(' → ')}`);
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
      this.menuObjs.push(button(this, x, y, label, fn, { width: 380, disabled, size: 17, height: 32 }));
      y += 35;
    };
    if (sub === 'spell') {
      SPELLS.forEach((sp) => btn(`${sp.name} (MP ${sp.mp})`, () => this.castSpell(sp), s.mp < sp.mp));
      btn('뒤로', () => this.showMenu());
    } else if (sub === 'item') {
      ['potion', 'ether', 'bomb'].forEach((id) => {
        btn(`${ITEMS[id].name} x${s.count(id)} - ${ITEMS[id].desc}`, () => this.useItem(id), s.count(id) === 0);
      });
      btn('뒤로', () => this.showMenu());
    } else {
      btn('등불로 치기', () => this.attack());
      btn('마법', () => this.showMenu('spell'));
      btn('아이템', () => this.showMenu('item'));
      btn('방어 (받는 피해 절반, 다음 차례가 빨라짐)', () => this.defend());
      btn('도망치기', () => this.flee(), !!this.enemy.boss);
    }
  }

  hitEnemy(dmg, delay = 0) {
    this.enemy.hp -= dmg;
    this.time.delayedCall(delay, () => {
      if (this.foe) this.foe.play('hurt');
      else this.tweens.add({ targets: this.enemySprite, alpha: 0.3, yoyo: true, duration: 90, repeat: 1 });
    });
  }

  rioPlays(name) { if (this.rio) this.rio.play(name); }

  endPlayerTurn() {
    this.clearMenu();
    this.refresh();
    if (this.enemy.hp <= 0) { this.win(); return; }
    this.time.delayedCall(450, () => this.nextTurn());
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
    const dmg = Math.max(1, Math.round(s.stats.int * sp.power * rand(0.9, 1.1)) - Math.floor(this.enemy.def / 2));
    this.rioPlays('cast');
    this.hitEnemy(dmg, 300);
    let msg = `${sp.name}! ${dmg} 피해.`;
    if (sp.slow) {
      this.enemy.slow = 2;
      msg += ' 적이 이끼에 묶여 느려졌다.';
    }
    this.log(msg);
    this.endPlayerTurn();
  }

  useItem(id) {
    const s = this.state;
    s.removeItem(id);
    if (id === 'potion') {
      const before = s.hp;
      s.hp = Math.min(s.maxHp, s.hp + 40);
      this.log(`회복약을 마셨다. HP +${s.hp - before}.`);
    } else if (id === 'ether') {
      const before = s.mp;
      s.mp = Math.min(s.maxMp, s.mp + 20);
      this.log(`기력약을 마셨다. MP +${s.mp - before}.`);
    } else if (id === 'bomb') {
      this.rioPlays('cast');
      this.hitEnemy(30, 300);
      this.log('안개폭탄! 30 피해.');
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
    if (this.foe) this.foe.play('attack');
    const dodge = Phaser.Math.Clamp((s.stats.agi - this.enemy.spd) * 0.02, 0, 0.3);
    if (Math.random() < dodge) {
      this.log(`${this.enemy.name}의 공격을 피했다!`);
    } else {
      let dmg = Math.max(1, Math.round(this.enemy.atk * rand(0.85, 1.15)) - Math.floor(s.stats.vit / 5));
      if (this.player.defending) dmg = Math.ceil(dmg / 2);
      s.hp = Math.max(0, s.hp - dmg);
      this.time.delayedCall(170, () => {
        this.rioPlays('hurt');
        this.cameras.main.shake(120, 0.006);
      });
      this.log(`${this.enemy.name}의 공격! ${dmg} 피해.`);
    }
    this.refresh();
    if (s.hp <= 0) { this.lose(); return; }
    this.time.delayedCall(400, () => this.nextTurn());
  }

  win() {
    this.over = true;
    // 쓰러진 적은 가라앉으며 사라짐
    this.tweens.add({ targets: this.enemySprite, alpha: 0, y: this.enemySprite.y + 20, delay: 350, duration: 600 });
    const s = this.state;
    const n = Phaser.Math.Between(1, 2);
    s.addItem(this.enemy.drop, n);
    const msgs = [`${this.enemy.name}을(를) 물리쳤다! ${ITEMS[this.enemy.drop].name} ${n}개.`];
    // 경험치는 적 종류별 첫 승리 때만: 무작위 스탯 +2
    if (!s.firstKills[this.monsterType]) {
      s.firstKills[this.monsterType] = true;
      const keys = ['vit', 'mag', 'int', 'agi', 'sen'];
      const k = Phaser.Utils.Array.GetRandom(keys);
      s.stats[k] += 2;
      msgs.push(`처음 이긴 상대라 깨달음을 얻었다. ${STATS[k].name} +2`);
    }
    if (this.enemy.boss) {
      s.guardianBeaten = true;
      msgs.push('수문장이 길을 비켜 주었다. 이끼 골짜기로 갈 수 있다.');
    }
    if (this.spawnKey) s.defeatedToday[this.spawnKey] = true;
    msgs.forEach((m) => this.log(m));
    this.refresh();
    this.menuObjs.push(button(this, 560, 560, '계속', () => this.leave(this.enemy.boss), { width: 200 }));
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
    const lost = s.faint();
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
