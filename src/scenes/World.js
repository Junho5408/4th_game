import Phaser from 'phaser';
import { enemyTexture, artScale } from '../sprites.js';
import { GATHER, SPAWNS, MONSTERS, ITEMS, GATHER_AP, TRAVEL_AP } from '../data.js';

const W = 1600;
const H = 1200;
const SPEED = 190;
const TALK_RANGE = 56;
// 앞뜰 흙길 (왼쪽, 위, 오른쪽, 아래). 고화질 길 그림 yard_paths 는 tools/art/make_hd.py 가 같은 모양으로 만든다.
const YARD_PATHS = [[766, 320, 834, 630], [766, 566, 1560, 634]];
const YARD_PATHS_AT = { x: 742, y: 296 };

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
    this.player = this.physics.add.sprite(spawn.x, spawn.y, 'witch').setScale(artScale('witch')).setDepth(spawn.y);
    // 충돌 상자는 발밑만 (그림 크기 비율로 잡아 고화질/도트 그림 모두 맞게)
    const pw = this.player.width;
    const ph = this.player.height;
    this.player.body.setSize(pw * 0.5, ph * 0.18).setOffset(pw * 0.25, ph * 0.8);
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
    this.add.tileSprite(0, 0, W, H, tile).setOrigin(0, 0).setDepth(-10).setTileScale(artScale(tile));
    if (zone === 'yard') {
      // 오두막에서 동쪽 관문으로 가는 길
      if (this.textures.exists('yard_paths')) {
        this.add.image(YARD_PATHS_AT.x, YARD_PATHS_AT.y, 'yard_paths').setOrigin(0, 0)
          .setScale(artScale('yard_paths')).setDepth(-9);
      } else {
        const s = artScale('path');
        YARD_PATHS.forEach(([l, t, r, b]) => {
          this.add.tileSprite(l, t, r - l, b - t, 'path').setOrigin(0, 0).setDepth(-9).setTileScale(s);
        });
      }
    }
  }

  // 보이지 않는 충돌 상자 (그림과 따로 두어 그림 크기가 바뀌어도 충돌은 발밑만)
  addBlock(x, y, w, h) {
    const z = this.add.zone(x, y, w, h);
    this.physics.add.existing(z, true);
    this.solids.add(z);
    return z;
  }

  // 발밑 (x, y) 에 그림을 세운다. 깊이는 발밑 y 로 정해 앞뒤가 자연스럽게 겹친다.
  addProp(x, y, key, extra = 1) {
    return this.add.image(x, y, key).setOrigin(0.5, 1).setScale(artScale(key) * extra).setDepth(y);
  }

  addTree(x, y, key = 'tree') {
    // (x, y) 는 예전처럼 나무 그림의 가운데 근처. 발밑은 그 아래.
    const foot = y + 36;
    const t = this.addProp(x, foot, key);
    this.addBlock(x, foot - 6, Math.max(14, t.displayWidth * 0.18), 12);
    return t;
  }

  // 결정적 난수: 매번 같은 숲 배치가 나오도록
  scatterTrees(key, seed, count, avoid) {
    const rnd = new Phaser.Math.RandomDataGenerator([seed]);
    // 가장자리 숲 벽. 관문 앞(gap)은 비워서 관문이 가려지지 않게 한다.
    const gaps = avoid.filter((a) => a.gap);
    const edge = (x, y) => {
      if (gaps.some((g) => Math.abs(g.y - y) < 110 && Math.abs(g.x - x) < 200)) return;
      this.addTree(x, y, key);
    };
    for (let i = 0; i < 40; i += 1) {
      edge(i * 40 + 20, 20);
      edge(i * 40 + 20, H - 20);
    }
    for (let i = 0; i < 30; i += 1) {
      edge(20, i * 40 + 20);
      edge(W - 20, i * 40 + 20);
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
      { x: 1160, y: 600, r: 120 }, { x: 1400, y: 600, r: 140 }, { x: 1280, y: 400, r: 110 }, { x: 1520, y: 600, r: 120, gap: true },
      ...GATHER.yard, ...SPAWNS.yard,
    ];
    // 길 위에는 나무가 서지 않게 (나무 기준점은 발밑보다 위라서 위쪽으로 넉넉히)
    YARD_PATHS.forEach(([l, t, r, b]) => {
      for (let x = l; x <= r; x += 40) {
        for (let y = t; y <= b; y += 40) avoid.push({ x, y: y - 30, r: 70 });
      }
    });
    this.scatterTrees('tree', 'yard', 45, avoid);

    const hut = this.addProp(800, 366, 'hut');
    this.addBlock(800, 330, hut.displayWidth * 0.8, 60);
    this.interactables.push({
      x: 800, y: 380, label: '오두막에 들어가기',
      act: () => this.openHut(),
    });

    // 수문장 돌거북과 이끼 골짜기 관문
    this.addProp(1520, 632, 'gate');
    if (!this.state.guardianBeaten) {
      const turtle = this.addProp(1440, 628, 'turtle');
      this.addBlock(1440, 610, turtle.displayWidth * 0.8, 36);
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
    const avoid = [{ x: 80, y: 600, r: 150, gap: true }, ...GATHER.moss, ...SPAWNS.moss];
    this.scatterTrees('darktree', 'moss', 60, avoid);
    this.addProp(80, 632, 'gate');
    this.interactables.push({
      x: 80, y: 600, label: `오두막 앞뜰로 돌아가기 (행동력 ${TRAVEL_AP})`,
      act: () => this.travel('yard', { x: 1380, y: 680 }),
    });
  }

  buildGatherNodes(zone) {
    this.nodes = GATHER[zone].map((n, i) => {
      const img = this.add.image(n.x, n.y, n.item).setScale(artScale(n.item)).setDepth(n.y);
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
      const tex = enemyTexture(this, s.type);
      const m = this.physics.add.image(s.x, s.y, tex).setScale(artScale(tex)).setDepth(s.y);
      if (m.texture.key === 'blob') m.setTint(def.tint);
      m.body.setSize(m.width * 0.6, m.height * 0.3).setOffset(m.width * 0.2, m.height * 0.68);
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
    // 걸을 때 살짝 좌우로 흔들리며 통통 걷는 느낌
    this.player.setAngle(vx || vy ? Math.sin(this.time.now / 70) * 5 : 0);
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
