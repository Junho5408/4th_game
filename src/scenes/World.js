import Phaser from 'phaser';
import { enemyTexture, artScale } from '../sprites.js';
import { MAP_ZOOM } from '../view.js';
import { WALK_RIG } from '../walkRig.js';
import {
  GATHER, SPAWNS, MONSTERS, ITEMS, GATHER_AP, TRAVEL_AP, ZONES, SPIRITS, HEART_KEEPER_AT, VILLAGE_AP,
} from '../data.js';

const W = 1600;
const H = 1200;
const SPEED = 150;
const TALK_RANGE = 56;
// 앞뜰 흙길 (왼쪽, 위, 오른쪽, 아래). 고화질 길 그림 yard_paths 는 tools/art/make_hd.py 가 같은 모양으로 만든다.
const YARD_PATHS = [[766, 320, 834, 630], [766, 566, 1560, 634]];
const YARD_PATHS_AT = { x: 742, y: 296 };
// 새 구역 그림이 아직 없을 때: 이끼 골짜기 그림에 색을 입혀 쓴다
const LOOK_FALLBACK = {
  swampground: ['mossground', 0x9fb4c4], swamptree: ['darktree', 0x8fa0b8],
  heartground: ['mossground', 0xe0c090], hearttree: ['darktree', 0xf0c080],
};
const SPIRITS_AT = Object.fromEntries(Object.values(SPIRITS).map((sp) => [sp.zone, { x: sp.x, y: sp.y }]));
const WEST_GATE = { x: 80, y: 632 };
const EAST_GATE = { x: 1520, y: 632 };

// 탑뷰로 걸어 다니는 필드. state.zone 에 따라 '오두막 앞뜰'(yard) 또는 '이끼 골짜기'(moss)를 그린다.
export class WorldScene extends Phaser.Scene {
  constructor() { super('World'); }

  get state() { return this.registry.get('state'); }

  create() {
    const zone = this.state.zone;
    this.viewZoom = MAP_ZOOM; // 카메라를 더 가까이 (view.js 플러그인이 적용)
    this.shadows = [];
    this.physics.world.setBounds(0, 0, W, H);
    this.drawGround(zone);

    this.solids = this.physics.add.staticGroup();
    this.interactables = [];
    this.monsters = [];

    if (zone === 'yard') this.buildYard();
    else this.buildForest(zone);
    this.buildGates(zone);
    this.buildSpirit(zone);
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
    this.playerShadow = this.addShadow(spawn.x, spawn.y + 30, 34);
    this.buildWalker();
    this.buildPartner();
    this.nextDust = 0;
    this.ambience(zone);

    this.cameras.main.setBounds(0, 0, W, H).startFollow(this.player, true, 0.15, 0.15);

    this.keys = this.input.keyboard.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SPACE,E');
    this.keys.SPACE.on('down', () => this.interact());
    this.keys.E.on('down', () => this.interact());

    // (다른 곳에서 붙인 resume 리스너까지 지우지 않도록 내 것만 붙였다 뗀다)
    const onResume = () => {
      this.keys.SPACE.reset();
      this.keys.E.reset();
      // 전투에서 도망친 직후 같은 몬스터와 바로 다시 붙지 않도록 잠깐 유예
      this.graceUntil = this.time.now + 1500;
      this.refreshNodes();
      this.game.events.emit('state-changed');
    };
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));

    this.game.events.emit('state-changed');
    // 상단 표시(Hud)가 같은 순간에 만들어지므로 한 박자 뒤에 알린다
    this.time.delayedCall(80, () => this.game.events.emit('zone', {
      name: ZONES[zone].name,
      sub: `${this.state.day}일째 · ${this.state.season.name}`,
    }));
  }

  // 구역 그림 키: 전용 그림이 없으면 대신 쓸 그림과 색
  look(key) {
    if (this.textures.exists(key) || !LOOK_FALLBACK[key]) return { key, tint: null };
    const [k, tint] = LOOK_FALLBACK[key];
    return { key: k, tint };
  }

  drawGround(zone) {
    const { key: tile, tint } = this.look(ZONES[zone].ground);
    const g = this.add.tileSprite(0, 0, W, H, tile).setOrigin(0, 0).setDepth(-10).setTileScale(artScale(tile));
    if (tint) g.setTint(tint);
    // 큰 명암 얼룩을 겹쳐 같은 타일이 반복되는 느낌을 줄인다
    if (this.textures.exists('fx_groundvar')) {
      this.add.tileSprite(0, 0, W, H, 'fx_groundvar').setOrigin(0, 0).setDepth(-9.5).setTileScale(2.3)
        .setTint(0x0b1a08).setAlpha(zone === 'yard' ? 0.8 : 1);
    }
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

  // 발밑 그림자 (w: 논리 너비)
  // (그림자 그림은 코드로 한 번 만든다: 겹친 반투명 타원이라 가장자리가 부드럽다.
  //  검정 반투명 PNG/WebP 는 WebGL 에서 거의 보이지 않아서 이렇게 한다)
  addShadow(x, y, w, alpha = 1) {
    if (!this.textures.exists('soft_shadow')) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      const n = 14;
      for (let i = 0; i < n; i += 1) {
        const k = 1 - i / n;
        g.fillStyle(0x1a120a, 0.09);
        g.fillEllipse(96, 32, 192 * k, 64 * k);
      }
      g.generateTexture('soft_shadow', 192, 64);
      g.destroy();
    }
    return this.add.image(x, y, 'soft_shadow').setScale(w / 192).setDepth(-5).setAlpha(alpha);
  }

  // 바람에 살랑: 발밑을 축으로 아주 조금 기울었다 돌아온다
  sway(obj, deg, rnd) {
    this.tweens.add({
      targets: obj, angle: { from: -deg, to: deg }, duration: rnd.between(2200, 3800),
      yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: rnd.between(0, 2000),
    });
  }

  addTree(x, y, treeKey = 'tree') {
    // (x, y) 는 예전처럼 나무 그림의 가운데 근처. 발밑은 그 아래.
    const foot = y + 36;
    (this.treeSpots || (this.treeSpots = [])).push({ x, y: foot });
    const { key, tint } = this.look(treeKey);
    const t = this.addProp(x, foot, key);
    if (tint) t.setTint(tint);
    this.addShadow(x, foot - 4, t.displayWidth * 0.75, 0.9);
    this.addBlock(x, foot - 6, Math.max(14, t.displayWidth * 0.18), 12);
    this.sway(t, 0.8, this.treeRnd || (this.treeRnd = new Phaser.Math.RandomDataGenerator(['sway'])));
    return t;
  }

  // 장식물 흩뿌리기. solid 면 발밑에 충돌 상자. 피할 곳(avoid)과 이미 놓은 장식물은 피한다.
  decorate(seed, avoid, list) {
    const rnd = new Phaser.Math.RandomDataGenerator([seed]);
    const placed = [];
    list.forEach(({ key, n, solid, gap = 40, sway, glow, flip = true }) => {
      if (!this.textures.exists(key)) return;
      let tries = 0;
      for (let i = 0; i < n && tries < n * 30; tries += 1) {
        const x = rnd.between(70, W - 70);
        const y = rnd.between(90, H - 50);
        if (avoid.some((a) => Phaser.Math.Distance.Between(x, y, a.x, a.y) < (a.r || 90) * 0.75)) continue;
        if (placed.some((p) => Phaser.Math.Distance.Between(x, y, p.x, p.y) < gap)) continue;
        if ((this.treeSpots || []).some((t) => Math.abs(t.x - x) < 34 && Math.abs(t.y - y) < 26)) continue;
        placed.push({ x, y });
        i += 1;
        const img = this.addProp(x, y, key, rnd.realInRange(0.85, 1.15));
        if (flip && rnd.frac() < 0.5) img.setFlipX(true);
        this.addShadow(x, y - 2, img.displayWidth * 0.8, solid ? 0.8 : 0.45);
        if (solid) this.addBlock(x, y - 6, img.displayWidth * 0.7, 12);
        if (sway) this.sway(img, sway, rnd);
        if (glow) this.addGlow(x, y - img.displayHeight * 0.5, glow, 70);
      }
    });
  }

  // 은은한 빛 (더하기 합성, 천천히 숨 쉬듯)
  addGlow(x, y, color, size, depth = 2000) {
    if (!this.textures.exists('fx_light')) return null;
    const g = this.add.image(x, y, 'fx_light').setTint(color).setBlendMode(Phaser.BlendModes.ADD)
      .setScale((artScale('fx_light') * size) / 64).setAlpha(0.35).setDepth(depth);
    this.tweens.add({
      targets: g, alpha: 0.6, duration: Phaser.Math.Between(1400, 2400), yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
    });
    return g;
  }

  // 분위기: 화면 가장자리 어둡게, 색감, 날리는 꽃잎 / 반딧불
  ambience(zone) {
    const cam = this.cameras.main;
    if (cam.postFX) {
      cam.postFX.clear();
      if (zone === 'yard') {
        cam.postFX.addVignette(0.5, 0.5, 0.95, 0.25);
        const cm = cam.postFX.addColorMatrix();
        cm.saturate(0.05);
      } else if (zone === 'swamp') {
        cam.postFX.addVignette(0.5, 0.5, 0.8, 0.5);
        const cm = cam.postFX.addColorMatrix();
        cm.saturate(-0.25);
        cm.brightness(0.9, true);
      } else if (zone === 'heart') {
        cam.postFX.addVignette(0.5, 0.5, 0.8, 0.55);
        const cm = cam.postFX.addColorMatrix();
        cm.brightness(0.85);
      } else {
        cam.postFX.addVignette(0.5, 0.5, 0.85, 0.45);
        const cm = cam.postFX.addColorMatrix();
        cm.brightness(0.92);
      }
    }
    // 날리는 꽃잎 (앞뜰) / 반딧불 (골짜기): 맵 전체에 흩어 두고 각자 천천히 떠다니게
    const rnd = new Phaser.Math.RandomDataGenerator(['ambience']);
    if (zone === 'yard' && this.textures.exists('fx_petal')) {
      const s = artScale('fx_petal');
      for (let i = 0; i < 130; i += 1) {
        const p = this.add.image(0, 0, 'fx_petal').setDepth(5000).setScale(s * rnd.realInRange(0.7, 1.2));
        const fly = () => {
          const x = rnd.between(0, W);
          const y = rnd.between(0, H);
          p.setPosition(x, y).setAlpha(0).setAngle(rnd.between(0, 360));
          this.tweens.add({
            targets: p, x: x + rnd.between(120, 260), y: y + rnd.between(40, 140), angle: p.angle + rnd.between(180, 540),
            duration: rnd.between(7000, 11000), ease: 'Sine.easeInOut', onComplete: fly,
          });
          this.tweens.add({ targets: p, alpha: 0.9, duration: 1500, yoyo: true, hold: rnd.between(3000, 6000) });
        };
        this.time.delayedCall(rnd.between(0, 8000), fly);
      }
    }
    if (zone === 'swamp' && this.textures.exists('fx_light')) {
      // 낮게 깔린 안개: 크고 흐린 빛 덩어리가 천천히 흘러간다
      const s = artScale('fx_light');
      for (let i = 0; i < 26; i += 1) {
        const x = rnd.between(0, W);
        const y = rnd.between(0, H);
        const f = this.add.image(x, y, 'fx_light').setDepth(4900).setTint(0xdfe8f0)
          .setScale(s * rnd.realInRange(5, 9)).setAlpha(0.12);
        this.tweens.add({
          targets: f, x: x + rnd.between(160, 320), alpha: { from: 0.06, to: 0.2 },
          duration: rnd.between(9000, 15000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
      }
    }
    if ((zone === 'moss' || zone === 'heart') && this.textures.exists('fx_light')) {
      const s = artScale('fx_light');
      const colors = zone === 'moss' ? [0xd8ff7a, 0xfff1a0, 0x9dffd8] : [0xffd27a, 0xffb347, 0xfff1a0];
      for (let i = 0; i < 90; i += 1) {
        const x = rnd.between(0, W);
        const y = rnd.between(0, H);
        const f = this.add.image(x, y, 'fx_light').setDepth(5000).setBlendMode(Phaser.BlendModes.ADD)
          .setTint(colors[i % 3]).setScale(s * rnd.realInRange(0.18, 0.3)).setAlpha(0);
        this.tweens.add({
          targets: f, x: x + rnd.between(-40, 40), y: y + rnd.between(-40, 20),
          duration: rnd.between(3000, 6000), yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: f, alpha: { from: 0, to: 0.95 }, duration: rnd.between(900, 1800),
          yoyo: true, repeat: -1, delay: rnd.between(0, 3000), repeatDelay: rnd.between(500, 2500),
        });
      }
    }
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
      { x: 100, y: 620, r: 140, gap: true }, { ...SPIRITS_AT.yard, r: 110 },
      ...GATHER.yard, ...SPAWNS.yard,
    ];
    // 길 위에는 나무가 서지 않게 (나무 기준점은 발밑보다 위라서 위쪽으로 넉넉히)
    YARD_PATHS.forEach(([l, t, r, b]) => {
      for (let x = l; x <= r; x += 40) {
        for (let y = t; y <= b; y += 40) avoid.push({ x, y: y - 30, r: 70 });
      }
    });
    this.scatterTrees('tree', 'yard', 45, avoid);
    this.decorate('yard-deco', avoid, [
      { key: 'deco_bush', n: 12, solid: true, gap: 70 },
      { key: 'deco_rocks', n: 7, solid: true, gap: 70 },
      { key: 'deco_stump', n: 4, solid: true, gap: 70 },
      { key: 'deco_flowers', n: 45, gap: 34, sway: 2 },
      { key: 'deco_grass', n: 60, gap: 26, sway: 4 },
    ]);

    const hut = this.addProp(800, 366, 'hut');
    this.addShadow(800, 360, hut.displayWidth * 0.95, 0.9);
    this.addGlow(842, 300, 0xffc46b, 60, 400); // 문 옆 등불
    // 집 바닥 면적만 막는다 (지붕 쪽은 뒤로 지나가면 집에 가려진다)
    this.addBlock(800, 338, hut.displayWidth * 0.78, 52);
    this.interactables.push({
      x: 800, y: 380, label: '오두막에 들어가기',
      act: () => this.openHut(),
    });

    // 마을로 가는 길 (서쪽 표지판)
    const sign = this.textures.exists('signpost') ? this.addProp(120, 640, 'signpost') : this.addProp(120, 640, 'deco_stump');
    this.addShadow(120, 636, sign.displayWidth * 0.8, 0.6);
    this.interactables.push({
      x: 130, y: 610, label: `마을 다녀오기 (행동력 ${VILLAGE_AP})`,
      act: () => this.openOverlay('Village'),
    });
  }

  // 숲 구역 공통: 나무와 장식물
  buildForest(zone) {
    const avoid = [
      { x: 80, y: 600, r: 150, gap: true }, { x: 1520, y: 600, r: 150, gap: true }, { x: 1440, y: 620, r: 120 },
      ...GATHER[zone], ...SPAWNS[zone],
    ];
    if (SPIRITS_AT[zone]) avoid.push({ ...SPIRITS_AT[zone], r: 110 });
    if (zone === 'heart') avoid.push({ ...HEART_KEEPER_AT, r: 200 });
    this.scatterTrees(ZONES[zone].tree, zone, zone === 'moss' ? 60 : 55, avoid);
    const decos = {
      moss: [
        { key: 'deco_log', n: 6, solid: true, gap: 110 },
        { key: 'deco_rocks', n: 6, solid: true, gap: 70 },
        { key: 'deco_glowshroom', n: 16, gap: 60, glow: 0x6ff0ff },
        { key: 'deco_fern', n: 45, gap: 40, sway: 2.5 },
        { key: 'deco_grass', n: 30, gap: 30, sway: 4 },
      ],
      swamp: [
        { key: 'deco_log', n: 8, solid: true, gap: 110 },
        { key: 'deco_rocks', n: 4, solid: true, gap: 70 },
        { key: 'deco_glowshroom', n: 10, gap: 60, glow: 0xbfa6ff },
        { key: 'deco_grass', n: 70, gap: 26, sway: 5 },
        { key: 'deco_fern', n: 20, gap: 40, sway: 2.5 },
      ],
      heart: [
        { key: 'deco_stump', n: 6, solid: true, gap: 110 },
        { key: 'deco_rocks', n: 6, solid: true, gap: 70 },
        { key: 'deco_glowshroom', n: 24, gap: 50, glow: 0xffc46b },
        { key: 'deco_fern', n: 30, gap: 40, sway: 2 },
      ],
    }[zone];
    this.decorate(`${zone}-deco`, avoid, decos);
    if (zone === 'heart') this.buildHeartKeeper();
  }

  // 관문: 서쪽은 바깥 구역으로 (무료), 동쪽은 안쪽 구역으로 (수문장을 이겨야 열림)
  buildGates(zone) {
    const z = ZONES[zone];
    if (z.prev) {
      const gate = this.addProp(WEST_GATE.x, WEST_GATE.y, 'gate');
      this.addShadow(WEST_GATE.x, WEST_GATE.y - 4, gate.displayWidth * 0.9, 0.7);
      this.interactables.push({
        x: 80, y: 600, label: `${ZONES[z.prev].name}(으)로 돌아가기`,
        act: () => this.travel(z.prev, { x: 1380, y: 680 }, 0),
      });
    }
    if (!z.next) return;
    const gate = this.addProp(EAST_GATE.x, EAST_GATE.y, 'gate');
    this.addShadow(EAST_GATE.x, EAST_GATE.y - 4, gate.displayWidth * 0.9, 0.7);
    const guard = z.guard;
    if (!this.state.guardians[guard]) {
      const g = this.mapMonster(guard, 1440, 628, true);
      this.addShadow(1440, 624, g.displayWidth * 0.9, 0.9);
      this.addBlock(1440, 610, Math.max(60, g.displayWidth * 0.8), 36);
      this.interactables.push({
        x: 1440, y: 600, label: `${MONSTERS[guard].name}에게 도전하기`,
        act: () => this.startBattle(guard, null),
      });
    }
    this.interactables.push({
      x: 1520, y: 600,
      get label() { return `${ZONES[z.next].name}(으)로 가기 (행동력 ${TRAVEL_AP})`; },
      act: () => {
        if (!this.state.guardians[guard]) {
          this.game.events.emit('toast', `${MONSTERS[guard].name}이(가) 길을 막고 있어요.`);
          return;
        }
        this.travel(z.next, { x: 160, y: 600 }, TRAVEL_AP);
      },
    });
  }

  buildHeartKeeper() {
    if (this.state.guardians.heartkeeper) return;
    const { x, y } = HEART_KEEPER_AT;
    const k = this.mapMonster('heartkeeper', x, y, true, 1.6);
    this.addShadow(x, y - 4, k.displayWidth, 0.9);
    this.addGlow(x, y - k.displayHeight * 0.5, 0xffc46b, 160, y + 1);
    this.addBlock(x, y - 10, k.displayWidth * 0.7, 40);
    this.interactables.push({
      x, y: y - 30, label: '숲의 심장지기에게 도전하기 (마지막 시험)',
      act: () => this.startBattle('heartkeeper', null),
    });
  }

  // 맵 위 몬스터 그림: 전용 그림이 없으면 색을 입힌 임시 그림
  mapMonster(type, x, y, prop = false, extra = 1) {
    const def = MONSTERS[type];
    let tex = type === 'turtle' ? 'turtle' : enemyTexture(this, type);
    if (this.textures.exists(`map_${type}`)) tex = `map_${type}`;
    const scale = artScale(tex) * extra * (tex === 'blob' ? (def.boss ? 2.4 : 1.3) : 1);
    const img = prop
      ? this.add.image(x, y, tex).setOrigin(0.5, 1).setScale(scale).setDepth(y)
      : this.physics.add.image(x, y, tex).setScale(scale).setDepth(y);
    if (tex === 'blob') img.setTint(def.tint);
    return img;
  }

  // 동료로 삼을 수 있는 정령 (아직 동료가 아니면 제자리에서 빛난다)
  buildSpirit(zone) {
    Object.entries(SPIRITS).forEach(([id, sp]) => {
      if (sp.zone !== zone || this.state.recruited[id]) return;
      const orb = this.addSpiritOrb(sp.x, sp.y, sp.color);
      const want = () => Object.entries(sp.want).map(([k, n]) => `${ITEMS[k].name} ${n}`).join(', ');
      this.interactables.push({
        x: sp.x, y: sp.y + 20,
        get label() { return `${sp.name}에게 선물하고 동료로 삼기 (${want()})`; },
        act: () => {
          if (!this.state.recruit(id)) {
            this.game.events.emit('toast', `${sp.name}: ${want()}을(를) 가져다주면 따라갈게!`);
            return;
          }
          orb.destroy();
          this.interactables = this.interactables.filter((it) => it.spirit !== id);
          this.game.events.emit('toast', `${sp.name}이(가) 동료가 되었다! 전투에서 함께 싸웁니다.`);
          this.buildPartner();
          this.game.events.emit('state-changed');
        },
        spirit: id,
      });
    });
  }

  addSpiritOrb(x, y, color) {
    const c = this.add.container(x, y).setDepth(y + 20);
    if (this.textures.exists('fx_light')) {
      const s = artScale('fx_light');
      const halo = this.add.image(0, 0, 'fx_light').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setScale(s * 1.4).setAlpha(0.7);
      const core = this.add.image(0, 0, 'fx_light').setTint(0xffffff).setBlendMode(Phaser.BlendModes.ADD).setScale(s * 0.35);
      c.add([halo, core]);
      this.tweens.add({ targets: halo, alpha: 0.35, scale: s * 1.1, duration: 900, yoyo: true, repeat: -1 });
    } else {
      c.add(this.add.circle(0, 0, 8, color));
    }
    this.tweens.add({ targets: c, y: y - 10, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    return c;
  }

  // 동료 정령이 리오 뒤를 졸졸 따라다닌다
  buildPartner() {
    if (this.partnerOrb) { this.partnerOrb.destroy(); this.partnerOrb = null; }
    const id = this.state.partnerOut;
    if (!id || !this.player) return;
    this.partnerOrb = this.addSpiritOrb(this.player.x - 30, this.player.y - 30, SPIRITS[id].color);
    this.tweens.killTweensOf(this.partnerOrb);
    this.partnerOrb.setScale(0.7);
  }

  buildGatherNodes(zone) {
    const st = this.state;
    this.nodes = GATHER[zone].map((n, i) => {
      const id = st.nodeItem(zone, i);
      if (n.once && !st.canGather(zone, i)) return null;
      const img = this.add.image(n.x, n.y, id).setScale(artScale(id) * (ITEMS[id].kind === 'book' ? 1.2 : 1));
      if (n.once) this.addGlow(n.x, n.y, 0xfff1a0, 50, n.y + 40);
      img.setDepth(n.y + img.displayHeight * 0.5);
      this.addShadow(n.x, n.y + img.displayHeight * 0.5, img.displayWidth * 0.8, 0.5);
      // 채집할 수 있는 것은 살짝 떠올랐다 내려앉기를 반복
      this.tweens.add({ targets: img, y: n.y - 3, duration: 1100 + i * 90, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const entry = {
        x: n.x, y: n.y, img, index: i,
        label: n.once ? `${ITEMS[id].name} 줍기` : `${ITEMS[id].name} 채집 (행동력 ${GATHER_AP})`,
        act: () => this.gather(zone, i),
      };
      this.interactables.push(entry);
      return entry;
    }).filter(Boolean);
    this.refreshNodes();
  }

  refreshNodes() {
    if (!this.nodes) return;
    this.nodes.forEach((n) => {
      if (n.gone) return;
      const ok = this.state.canGather(this.state.zone, n.index);
      n.img.setAlpha(ok ? 1 : 0.25);
      n.disabled = !ok;
    });
    this.monsters.forEach((m) => {
      if (this.state.defeatedToday[m.key]) {
        m.sprite.destroy();
        if (m.shadow) m.shadow.destroy();
      }
    });
    this.monsters = this.monsters.filter((m) => m.sprite.active);
  }

  buildMonsters(zone) {
    SPAWNS[zone].forEach((s, i) => {
      const key = `${zone}:${i}`;
      if (this.state.defeatedToday[key]) return;
      const m = this.mapMonster(s.type, s.x, s.y);
      m.body.setSize(m.width * 0.6, m.height * 0.3).setOffset(m.width * 0.2, m.height * 0.68);
      // 제자리 근처를 천천히 배회
      this.tweens.add({
        targets: m, x: s.x + Phaser.Math.Between(-60, 60), y: s.y + Phaser.Math.Between(-40, 40),
        duration: 1800 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      });
      const shadow = this.addShadow(s.x, s.y, m.displayWidth * 0.9, 0.8);
      this.monsters.push({ key, type: s.type, sprite: m, shadow });
    });
  }

  // 맵에서 걷는 리오: 몸 + 다리 두 개 (방향별 그림은 tools/art/make_walk.py 가 만든다)
  // 물리 몸체(this.player)는 보이지 않게 두고, 그림은 발밑 위치를 따라다니는 컨테이너로 그린다.
  buildWalker() {
    if (!this.textures.exists('witch_down_body')) return;
    this.player.setVisible(false);
    const s = artScale('witch');
    this.walker = { phase: 0, dir: 'down', flip: false, views: {} };
    const root = this.add.container(this.player.x, this.player.y);
    Object.entries(WALK_RIG).forEach(([dir, r]) => {
      const c = this.add.container(0, 0);
      const legPivot = (i) => {
        if (r.split == null) return (r.legX[0] + r.legX[1]) / 2;
        return i === 0 ? (r.legX[0] + r.split) / 2 : (r.split + r.legX[1]) / 2;
      };
      const leg = (key, i) => {
        const px = legPivot(i);
        return this.add.image((px - r.w / 2) * s, (r.hip - r.h) * s, key)
          .setOrigin(px / r.w, r.hip / r.h).setScale(s);
      };
      const legA = leg(`witch_${dir}_leg_a`, 0);
      const legB = leg(`witch_${dir}_leg_b`, 1);
      const body = this.add.image(0, 0, `witch_${dir}_body`).setOrigin(0.5, 1).setScale(s);
      // 옆모습은 뒤쪽 다리를 몸 뒤에, 앞/뒤 모습은 두 다리 모두 몸 아래에
      c.add(dir === 'side' ? [legB, body, legA] : [legA, legB, body]);
      c.setVisible(dir === 'down');
      root.add(c);
      this.walker.views[dir] = { c, body, legA, legB, legY: (r.hip - r.h) * s };
    });
    this.walker.root = root;
  }

  animateWalker(vx, vy, foot) {
    const w = this.walker;
    if (!w) return;
    const dt = this.game.loop.delta / 1000;
    const moving = vx || vy;
    if (moving) {
      if (Math.abs(vy) > Math.abs(vx)) w.dir = vy < 0 ? 'up' : 'down';
      else { w.dir = 'side'; w.flip = vx < 0; }
      w.phase += dt * Math.PI * 2 * 2.1; // 초당 약 2걸음 사이클
    } else {
      // 멈추면 다리를 부드럽게 모은다
      w.phase = Phaser.Math.Linear(w.phase, Math.round(w.phase / Math.PI) * Math.PI, Math.min(1, dt * 10));
    }
    Object.entries(w.views).forEach(([dir, v]) => v.c.setVisible(dir === w.dir));
    const v = w.views[w.dir];
    const p = w.phase;
    const sin = Math.sin(p);
    // 걷기 세기를 서서히 올리고 내려서 출발/정지가 뚝 끊기지 않게
    w.amp = Phaser.Math.Linear(w.amp || 0, moving ? 1 : 0, Math.min(1, dt * 12));
    const step = w.amp;
    if (w.dir === 'side') {
      v.legA.setAngle(sin * 26 * step).setY(v.legY);
      v.legB.setAngle(-sin * 26 * step).setY(v.legY);
      v.body.setAngle(3 * step);
    } else {
      // 앞/뒤: 무릎을 들어 올리듯 다리를 번갈아 들고 살짝 짧게
      const la = Math.max(0, sin) * step;
      const lb = Math.max(0, -sin) * step;
      v.legA.setY(v.legY - la * 3).setScale(v.legA.scaleX, artScale('witch') * (1 - la * 0.12)).setAngle(0);
      v.legB.setY(v.legY - lb * 3).setScale(v.legB.scaleX, artScale('witch') * (1 - lb * 0.12)).setAngle(0);
      v.body.setAngle(sin * 2 * step);
    }
    // 몸 들썩임: 한 걸음마다 한 번 (멈춰 있으면 숨쉬기)
    const bob = -Math.abs(Math.cos(p)) * 1.6 * step;
    const breath = moving ? 1 : 1 + 0.012 * Math.sin(this.time.now / 600);
    v.body.setY(bob).setScale(artScale('witch'), artScale('witch') * breath);
    w.root.setPosition(this.player.x, foot).setScale(w.flip && w.dir === 'side' ? -1 : 1, 1).setDepth(foot);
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
    // 걷기 동작 (방향별 그림 + 다리 번갈아 + 몸 들썩임) + 발밑 흙먼지
    const moving = vx || vy;
    const foot = this.player.y + this.player.displayHeight * 0.45;
    this.animateWalker(vx, vy, foot);
    if (this.playerShadow) this.playerShadow.setPosition(this.player.x, foot);
    if (this.partnerOrb) {
      const side = this.walker && this.walker.flip ? 30 : -30;
      const tx = this.player.x + side;
      const ty = foot - 70 + Math.sin(this.time.now / 400) * 6;
      this.partnerOrb.x += (tx - this.partnerOrb.x) * 0.08;
      this.partnerOrb.y += (ty - this.partnerOrb.y) * 0.08;
      this.partnerOrb.setDepth(foot + 1);
    }
    if (moving && this.time.now > this.nextDust && this.textures.exists('fx_dust')) {
      this.nextDust = this.time.now + 180;
      const d = this.add.image(this.player.x + Phaser.Math.Between(-5, 5), foot, 'fx_dust')
        .setScale(artScale('fx_dust') * 0.6).setDepth(foot - 1).setAlpha(0.7);
      this.tweens.add({ targets: d, alpha: 0, scale: artScale('fx_dust') * 1.3, y: foot - 6, duration: 450, onComplete: () => d.destroy() });
    }
    // 앞뒤 순서는 '발밑 높이'로 정한다 (가운데 높이로 하면 집이나 나무 앞에 서 있어도 뒤로 숨는다)
    this.monsters.forEach((m) => {
      if (!m.sprite.active) return;
      const mf = m.sprite.y + m.sprite.displayHeight * 0.45;
      m.sprite.setDepth(mf);
      if (m.shadow) m.shadow.setPosition(m.sprite.x, mf);
    });
    this.player.setDepth(foot);

    for (const m of this.monsters) {
      if (this.time.now < (this.graceUntil || 0)) break;
      if (m.sprite.active && Phaser.Math.Distance.Between(this.player.x, this.player.y, m.sprite.x, m.sprite.y) < 30) {
        this.startBattle(m.type, m.key);
        return;
      }
    }

    const near = this.nearest();
    this.game.events.emit('prompt', near ? near.label : '');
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
    const once = GATHER[zone][index].once;
    if (!once && !this.needAp(GATHER_AP)) return;
    const got = this.state.gather(zone, index);
    const text = got.map(([id, n]) => `${ITEMS[id].name} ${n}개`).join(', ');
    this.game.events.emit('toast', { text: `${text}를 얻었다.${got.length > 1 ? ' (희귀 재료!)' : ''}`, item: got[0] && got[0][0] });
    if (once) {
      const node = this.nodes.find((n) => n.index === index);
      if (node) { node.img.destroy(); node.disabled = true; node.gone = true; }
    }
    this.refreshNodes();
    this.game.events.emit('state-changed');
  }

  travel(zone, spawnAt, ap = TRAVEL_AP) {
    if (ap && !this.needAp(ap)) return;
    this.state.zone = zone;
    this.registry.set('spawnAt', spawnAt);
    this.scene.restart();
  }

  openHut() { this.openOverlay('HutMenu'); }

  openOverlay(key, data) {
    this.player.setVelocity(0, 0);
    this.game.events.emit('prompt', '');
    this.scene.pause();
    this.scene.launch(key, data);
  }

  startBattle(type, key) {
    this.player.setVelocity(0, 0);
    this.game.events.emit('prompt', '');
    this.scene.pause();
    this.scene.launch('Battle', { type, key });
  }
}
