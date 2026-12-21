import Phaser from 'phaser';
import { enemyTexture } from '../sprites.js';
import { GATHER, SPAWNS, MONSTERS, ITEMS, GATHER_AP, TRAVEL_AP } from '../data.js';

const W = 1600;
const H = 1200;
const SPEED = 190;
const TALK_RANGE = 56;

// 탑뷰로 걸어 다니는 필드. state.zone 에 따라 '오두막 앞뜰'(yard) 또는 '이끼 골짜기'(moss)를 그린다.
export class WorldScene extends Phaser.Scene {
  constructor() { super('World'); }

  get state() { return this.registry.get('state'); }

  create() {
    const zone = this.state.zone;
    this.physics.world.setBounds(0, 0, W, H);
    this.drawGround(zone);

    this.solids = this.physics.add.staticGroup();
    this.interactables = [];
    this.monsters = [];

    if (zone === 'yard') this.buildYard();
    else this.buildMoss();
    this.buildGatherNodes(zone);
    this.buildMonsters(zone);

    const spawn = this.registry.get('spawnAt') || (zone === 'yard' ? { x: 800, y: 440 } : { x: 160, y: 600 });
    this.registry.set('spawnAt', null);
    this.player = this.physics.add.sprite(spawn.x, spawn.y, 'witch').setDepth(spawn.y);
    this.player.body.setSize(18, 12).setOffset(7, 34);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.solids);

    this.cameras.main.setBounds(0, 0, W, H).startFollow(this.player, true, 0.15, 0.15);

    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,E');
    this.keys.SPACE.on('down', () => this.interact());
    this.keys.E.on('down', () => this.interact());

    this.events.off('resume');
    this.events.on('resume', () => {
      this.keys.SPACE.reset();
      this.keys.E.reset();
      // 전투에서 도망친 직후 같은 몬스터와 바로 다시 붙지 않도록 잠깐 유예
      this.graceUntil = this.time.now + 1500;
      this.refreshNodes();
      this.game.events.emit('state-changed');
    });

    this.game.events.emit('state-changed');
    this.game.events.emit('toast', zone === 'yard'
      ? `${this.state.day}일째. 오두막 앞뜰`
      : '이끼 골짜기');
  }

  drawGround(zone) {
    const tile = zone === 'yard' ? 'grass' : 'mossground';
    this.add.tileSprite(0, 0, W, H, tile).setOrigin(0, 0).setDepth(-10);
    if (zone === 'yard') {
      // 오두막에서 동쪽 관문으로 가는 길
      this.add.tileSprite(800, 380, 64, 120, 'path').setDepth(-9);
      this.add.tileSprite(1160, 600, 720, 56, 'path').setDepth(-9);
      this.add.tileSprite(800, 500, 64, 200, 'path').setDepth(-9);
    }
  }

  addTree(x, y, key = 'tree') {
    const t = this.solids.create(x, y, key).setDepth(y + 20);
    t.body.setSize(14, 10).setOffset(25, 66);
    return t;
  }

  // 결정적 난수: 매번 같은 숲 배치가 나오도록
  scatterTrees(key, seed, count, avoid) {
    const rnd = new Phaser.Math.RandomDataGenerator([seed]);
    for (let i = 0; i < 40; i += 1) {
      this.addTree(i * 40 + 20, 20, key);
      this.addTree(i * 40 + 20, H - 20, key);
    }
    for (let i = 0; i < 30; i += 1) {
      this.addTree(20, i * 40 + 20, key);
      this.addTree(W - 20, i * 40 + 20, key);
    }
    let placed = 0;
    while (placed < count) {
      const x = rnd.between(80, W - 80);
      const y = rnd.between(80, H - 80);
      if (avoid.some((a) => Phaser.Math.Distance.Between(x, y, a.x, a.y) < (a.r || 90))) continue;
      this.addTree(x, y, key);
      placed += 1;
    }
  }

  buildYard() {
    const avoid = [
      { x: 800, y: 300, r: 160 }, { x: 800, y: 500, r: 120 },
      { x: 1160, y: 600, r: 120 }, { x: 1400, y: 600, r: 140 }, { x: 1280, y: 400, r: 110 },
      ...GATHER.yard, ...SPAWNS.yard,
    ];
    this.scatterTrees('tree', 'yard', 45, avoid);

    const hut = this.solids.create(800, 300, 'hut').setDepth(300);
    hut.body.setSize(110, 60).setOffset(9, 50);
    this.interactables.push({
      x: 800, y: 380, label: '오두막에 들어가기',
      act: () => this.openHut(),
    });

    // 수문장 돌거북과 이끼 골짜기 관문
    this.add.image(1520, 600, 'gate').setDepth(1);
    if (!this.state.guardianBeaten) {
      const turtle = this.physics.add.staticImage(1440, 600, 'turtle').setDepth(600);
      this.solids.add(turtle);
      this.interactables.push({
        x: 1440, y: 600, label: '수문장 돌거북에게 도전하기',
        act: () => this.startBattle('turtle', null),
      });
    }
    this.interactables.push({
      x: 1520, y: 600, label: `이끼 골짜기로 가기 (행동력 ${TRAVEL_AP})`,
      act: () => this.travel('moss', { x: 160, y: 600 }),
    });
  }

  buildMoss() {
    const avoid = [{ x: 80, y: 600, r: 150 }, ...GATHER.moss, ...SPAWNS.moss];
    this.scatterTrees('darktree', 'moss', 60, avoid);
    this.add.image(80, 600, 'gate').setDepth(1);
    this.interactables.push({
      x: 80, y: 600, label: `오두막 앞뜰로 돌아가기 (행동력 ${TRAVEL_AP})`,
      act: () => this.travel('yard', { x: 1380, y: 680 }),
    });
  }

  buildGatherNodes(zone) {
    this.nodes = GATHER[zone].map((n, i) => {
      const img = this.add.image(n.x, n.y, n.item).setDepth(n.y);
      const entry = {
        x: n.x, y: n.y, img, index: i,
        get label() { return `${ITEMS[n.item].name} 채집 (행동력 ${GATHER_AP})`; },
        act: () => this.gather(zone, i),
      };
      this.interactables.push(entry);
      return entry;
    });
    this.refreshNodes();
  }

  refreshNodes() {
    if (!this.nodes) return;
    this.nodes.forEach((n) => {
      const ok = this.state.canGather(this.state.zone, n.index);
      n.img.setAlpha(ok ? 1 : 0.25);
      n.disabled = !ok;
    });
    this.monsters.forEach((m) => {
      if (this.state.defeatedToday[m.key]) m.sprite.destroy();
    });
    this.monsters = this.monsters.filter((m) => m.sprite.active);
  }

  buildMonsters(zone) {
    SPAWNS[zone].forEach((s, i) => {
      const key = `${zone}:${i}`;
      if (this.state.defeatedToday[key]) return;
      const def = MONSTERS[s.type];
      const m = this.physics.add.image(s.x, s.y, enemyTexture(this, s.type)).setDepth(s.y);
      if (m.texture.key === 'blob') m.setTint(def.tint);
      m.body.setSize(24, 14).setOffset((m.width - 24) / 2, m.height - 16);
      // 제자리 근처를 천천히 배회
      this.tweens.add({
        targets: m, x: s.x + Phaser.Math.Between(-60, 60), y: s.y + Phaser.Math.Between(-40, 40),
        duration: 1800 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      });
      this.monsters.push({ key, type: s.type, sprite: m });
    });
  }

  update() {
    if (!this.player) return;
    const k = this.keys;
    let vx = 0;
    let vy = 0;
    if (k.LEFT.isDown || k.A.isDown) vx -= 1;
    if (k.RIGHT.isDown || k.D.isDown) vx += 1;
    if (k.UP.isDown || k.W.isDown) vy -= 1;
    if (k.DOWN.isDown || k.S.isDown) vy += 1;
    const v = new Phaser.Math.Vector2(vx, vy).normalize().scale(SPEED);
    this.player.setVelocity(v.x, v.y);
    if (vx !== 0) this.player.setFlipX(vx < 0);
    this.player.setDepth(this.player.y);

    for (const m of this.monsters) {
      if (this.time.now < (this.graceUntil || 0)) break;
      if (m.sprite.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, m.sprite.x, m.sprite.y) < 30) {
        this.startBattle(m.type, m.key);
        return;
      }
    }

    const near = this.nearest();
    this.game.events.emit('prompt', near ? `[Space] ${near.label}` : '');
  }

  nearest() {
    let best = null;
    let bestD = TALK_RANGE;
    for (const it of this.interactables) {
      if (it.disabled) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, it.x, it.y);
      if (d < bestD) { best = it; bestD = d; }
    }
    return best;
  }

  interact() {
    if (!this.scene.isActive()) return;
    const near = this.nearest();
    if (near) near.act();
  }

  needAp(n) {
    if (this.state.spendAp(n)) return true;
    this.game.events.emit('toast', '행동력이 부족해요. 오두막에서 잠을 자면 다음 날이 됩니다.');
    return false;
  }

  gather(zone, index) {
    if (!this.needAp(GATHER_AP)) return;
    const got = this.state.gather(zone, index);
    const item = ITEMS[GATHER[zone][index].item];
    this.game.events.emit('toast', `${item.name} ${got}개를 얻었다.`);
    this.refreshNodes();
    this.game.events.emit('state-changed');
  }

  travel(zone, spawnAt) {
    if (!this.needAp(TRAVEL_AP)) return;
    this.state.zone = zone;
    this.registry.set('spawnAt', spawnAt);
    this.scene.restart();
  }

  openHut() {
    this.player.setVelocity(0, 0);
    this.game.events.emit('prompt', '');
    this.scene.pause();
    this.scene.launch('HutMenu');
  }

  startBattle(type, key) {
    this.player.setVelocity(0, 0);
    this.game.events.emit('prompt', '');
    this.scene.pause();
    this.scene.launch('Battle', { type, key });
  }
}
