import Phaser from 'phaser';
import { enemyTexture, artScale, seasonKey } from '../sprites.js';
import { MAP_ZOOM, SIDE } from '../view.js';
import { Walker } from '../walker.js';
import {
  MONSTERS, ITEMS, GATHER_AP, ZONES, SPIRITS,
} from '../data.js';
import { MAPS, GATHER, SPAWNS, arrival } from '../maps.js';
import { terrainOf } from '../terrain.js';
import { drawTerrain } from '../ground.js';
import { music, sfx } from '../sound.js';
import { goalStep } from '../goals.js';
import { tellStory, pendingStory } from './Story.js';

// 구역별 배경음악
const MUSIC = { yard: 'yard', hill: 'yard', lake: 'yard', moss: 'forest', ruins: 'forest', swamp: 'forest', cave: 'cave', shrine: 'cave', heart: 'cave', hollow: 'cave' };
const SPEED = 175;
const TALK_RANGE = 56;
// 카메라를 조금 위로 두어(논리 px) 위쪽 표시줄이 오두막과 앞길을 덜 가리게 한다
const LOOK_UP = 46;
// 몬스터와 닿는 범위: 발밑끼리 잰 타원. 어느 쪽에서 다가가도 똑같이 닿는다
const TOUCH = { x: 16, w: 0.35, y: 26 };
const POUNCE = 2.5; // 닿는 범위의 몇 배 안이면 Space 로 먼저 덤빌 수 있는지
// 구역 그림이 아직 없을 때: 이끼 골짜기 그림에 색을 입혀 쓴다
const LOOK_FALLBACK = {
  swampground: ['mossground', 0x9fb4c4], swamptree: ['darktree', 0x8fa0b8],
  heartground: ['mossground', 0xe0c090], hearttree: ['darktree', 0xf0c080],
};
// 길을 막는 소품 (나머지는 지나갈 수 있다): 발밑 너비 비율
const SOLID = {
  scarecrow: 0.2, well: 0.8, fence: 0.9, pillar: 0.6, ruinwall: 0.8, owl: 0.7, shrine: 0.75, crystals: 0.7,
  stalagmite: 0.7, bigshroom: 0.25, deco_log: 0.7, elder: 0.34,
};
// 전용 그림이 없는 재료를 맵에서 대신 보여 줄 그림: [그림, 배율]
const NODE_ART = { stone: ['deco_rocks', 0.9], jelly: ['enemy_slime', 0.6] };
// 구역 분위기. fly: 떠다니는 것, vignette: 가장자리 어둡기, sat/bright: 색감
const MOODS = {
  yard: { fly: 'petal', vignette: [0.95, 0.25], sat: 0.05 },
  hill: { fly: 'petal', vignette: [0.95, 0.2], sat: 0.12 },
  lake: { fly: 'light', colors: [0xcfe8ff, 0xffffff, 0x9fd8ff], vignette: [0.9, 0.35], bright: 0.94 },
  moss: { fly: 'light', colors: [0xd8ff7a, 0xfff1a0, 0x9dffd8], vignette: [0.85, 0.45], bright: 0.92 },
  ruins: { fly: 'light', colors: [0xfff1a0, 0xffe0b0, 0xd8ff7a], vignette: [0.9, 0.35], bright: 0.98 },
  cave: { fly: 'light', colors: [0x9fdcff, 0xbfe4ff, 0xc8b8ff], vignette: [0.85, 0.4] },
  swamp: { fly: 'fog', vignette: [0.8, 0.5], sat: -0.2, bright: 0.92 },
  shrine: { fly: 'fog', vignette: [0.85, 0.4], sat: -0.05, bright: 0.98 },
  heart: { fly: 'light', colors: [0xffd27a, 0xffb347, 0xfff1a0], vignette: [0.8, 0.5], bright: 0.9 },
  hollow: { fly: 'light', colors: [0xffd27a, 0xffb347, 0xe0a0ff], vignette: [0.85, 0.4] },
};
// 하늘이 트인 앞뜰, 언덕, 호숫가는 계절마다 나무와 풀빛이 바뀌고 날리는 것도 다르다
const OPEN_SKY = new Set(['yard', 'hill', 'lake']);
const SEASON_AIR = [
  {},
  { fly: 'light', colors: [0xf4ffb0, 0xfff1a0, 0xffffff] },
  { fly: 'petal', tints: [0xff9a3c, 0xe8602c, 0xffc94a], sat: 0 },
  { fly: 'snow', sat: -0.1 },
];
// 하루의 빛: 행동력을 쓸수록 아침에서 저녁으로. [쓴 비율, 곱하는 색]
const DAYLIGHT = [[0, 0xffffff], [0.45, 0xfff6e2], [0.75, 0xffd9ae], [1, 0xb6a8cc]];
// 바닥 장식. n: 땅 넓이 100만 px² 당 개수, wild: 막힌 숲 쪽에 심는 덤불
const DECOR = {
  meadow: {
    wild: ['deco_bush', 'deco_bush', 'deco_fern', 'deco_rocks'],
    list: [
      { key: 'deco_rocks', n: 4, solid: true, gap: 70 }, { key: 'deco_stump', n: 4, solid: true, gap: 70 },
      { key: 'deco_flowers', n: 34, gap: 34, sway: 2 }, { key: 'deco_grass', n: 44, gap: 26, sway: 4 },
    ],
  },
  flowers: {
    wild: ['deco_bush', 'deco_flowers', 'deco_bush', 'deco_rocks'],
    list: [
      { key: 'deco_rocks', n: 4, solid: true, gap: 70 }, { key: 'deco_flowers', n: 110, gap: 30, sway: 2 }, { key: 'deco_grass', n: 40, gap: 26, sway: 4 },
    ],
  },
  forest: {
    wild: ['deco_fern', 'deco_bush', 'deco_fern', 'deco_rocks', 'deco_glowshroom'],
    list: [
      { key: 'deco_stump', n: 4, solid: true, gap: 110 }, { key: 'deco_glowshroom', n: 14, gap: 60, glow: 0x6ff0ff },
      { key: 'deco_fern', n: 40, gap: 40, sway: 2.5 }, { key: 'deco_grass', n: 30, gap: 30, sway: 4 },
    ],
  },
  ruins: {
    wild: ['ruinwall', 'deco_bush', 'deco_rocks', 'deco_fern', 'pillar'],
    list: [
      { key: 'deco_rocks', n: 9, solid: true, gap: 90 }, { key: 'deco_fern', n: 14, gap: 60, sway: 2 }, { key: 'deco_grass', n: 26, gap: 36, sway: 4 },
    ],
  },
  cave: {
    wild: [],
    list: [
      { key: 'deco_rocks', n: 12, solid: true, gap: 90 }, { key: 'deco_glowshroom', n: 20, gap: 60, glow: 0x6ff0ff }, { key: 'crystals', n: 5, solid: true, gap: 160, glow: 0x8fd0ff },
    ],
  },
  swamp: {
    wild: [],
    list: [
      { key: 'deco_log', n: 5, solid: true, gap: 110 }, { key: 'deco_glowshroom', n: 16, gap: 60, glow: 0xbfa6ff },
      { key: 'deco_grass', n: 90, gap: 26, sway: 5 }, { key: 'deco_fern', n: 24, gap: 40, sway: 2.5 },
    ],
  },
  heart: {
    wild: ['deco_fern', 'deco_glowshroom', 'deco_rocks', 'deco_stump'],
    list: [
      { key: 'deco_stump', n: 4, solid: true, gap: 110 }, { key: 'deco_glowshroom', n: 18, gap: 50, glow: 0xffc46b }, { key: 'deco_fern', n: 30, gap: 40, sway: 2 },
    ],
  },
  hollow: {
    wild: [],
    list: [
      { key: 'deco_stump', n: 6, solid: true, gap: 110 }, { key: 'deco_glowshroom', n: 34, gap: 50, glow: 0xffc46b }, { key: 'deco_fern', n: 26, gap: 40, sway: 2 },
    ],
  },
};

// 탑뷰로 걸어 다니는 필드. state.zone 의 지도(maps.js)를 그린다.
export class WorldScene extends Phaser.Scene {
  constructor() { super('World'); }

  get state() { return this.registry.get('state'); }

  create() {
    const zone = this.state.zone;
    const map = MAPS[zone];
    this.map = map;
    this.terrain = terrainOf(zone);
    this.state.visited[zone] = true;
    this.viewZoom = MAP_ZOOM; // 카메라를 더 가까이 (view.js 플러그인이 적용)
    this.culled = [];
    this.layers = []; // 오려 붙인 땅 그림 (ground.js)
    this.nextCull = 0;
    this.tall = [];
    this.treeSpots = [];
    this.partnerOrb = null;
    this.walker = null;
    this.darkness = null;
    this.playerGlow = null;
    this.warping = false;
    this.telling = null;
    this.guide = null;
    this.physics.world.setBounds(0, 0, map.w, map.h);
    drawTerrain(this, this.terrain, this.look(ZONES[zone].ground));

    this.solids = this.physics.add.staticGroup();
    this.interactables = [];
    this.monsters = [];

    this.buildProps(map);
    if (zone === 'yard') this.buildYard();
    this.buildExits(zone);
    this.buildLamp(zone);
    this.buildWarps(map);
    if (map.keeper) this.buildHeartKeeper(map.keeper);
    this.buildSpirit(zone);
    this.buildGatherNodes(zone);
    this.buildMonsters(zone);
    this.fillWalls(zone);
    this.decorate(zone);

    // spawnAt: { x, y } 는 발밑 자리. 막힌 곳이면 가까운 땅으로 옮긴다
    const want = this.registry.get('spawnAt') || (map.start ? { x: map.start[0], y: map.start[1] } : arrival(zone));
    const spawn = this.terrain.nearest(want.x, want.y);
    spawn.y -= 30;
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
    this.graceUntil = this.time.now + 1500; // 막 도착했을 때 바로 전투가 붙지 않게
    this.ambience(zone);
    if (map.dark) this.buildDarkness(map.dark);
    else this.buildDaylight();
    this.buildGuide();

    this.cameras.main.setBounds(0, 0, map.w, map.h).startFollow(this.player, true, 0.15, 0.15, 0, LOOK_UP);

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
      music(MUSIC[zone]);
      this.nextStory();
      this.game.events.emit('state-changed');
    };
    this.events.on('resume', onResume);
    this.events.once('shutdown', () => this.events.off('resume', onResume));

    this.cameras.main.fadeIn(260, 10, 14, 12);
    music(MUSIC[zone]);
    this.nextStory();
    this.game.events.emit('state-changed');
    // 상단 표시(Hud)가 같은 순간에 만들어지므로 한 박자 뒤에 알린다
    this.time.delayedCall(80, () => this.game.events.emit('zone', {
      name: ZONES[zone].name,
      sub: ZONES[zone].desc,
    }));
  }

  // 이야기할 것이 있으면 잠깐 뒤에 보여 준다 (하나가 끝나면 resume 에서 다음 것을 찾는다)
  nextStory() {
    if (this.telling || !pendingStory(this.state)) return;
    this.telling = this.time.delayedCall(350, () => {
      this.telling = null;
      const id = pendingStory(this.state);
      if (!id || this.warping || !this.scene.isActive()) return;
      this.player.setVelocity(0, 0);
      this.game.events.emit('prompt', '');
      tellStory(this, id);
    });
  }

  // 구역 그림 키: 전용 그림이 없으면 대신 쓸 그림과 색
  look(base) {
    const key = OPEN_SKY.has(this.state.zone) ? seasonKey(base, this.state.seasonIndex) : base;
    if (this.textures.exists(key) || !LOOK_FALLBACK[key]) return { key, tint: null };
    const [k, tint] = LOOK_FALLBACK[key];
    return { key: k, tint };
  }

  // 화면 밖 그림은 그리지 않는다 (맵이 넓어 나무와 장식이 많다)
  cullable(obj) {
    this.culled.push(obj);
    return obj;
  }

  updateCulling() {
    if (this.time.now < this.nextCull) return;
    this.nextCull = this.time.now + 100;
    const v = this.cameras.main.worldView;
    if (!v.width) return;
    // 오려 붙인 땅 그림은 그리는 값이 비싸서 화면에 걸릴 때만 켠다
    this.layers.forEach(({ g, field, sign }) => {
      let on = false;
      for (let y = v.y - 30; y <= v.bottom + 30 && !on; y += 24) {
        for (let x = v.x - 30; x <= v.right + 30; x += 24) if (this.terrain.at(field, x, y) * sign < 6) { on = true; break; }
      }
      g.setVisible(on);
    });
    const pad = 90;
    this.culled.forEach((o) => {
      if (!o.scene) return;
      const hw = o.displayWidth * 0.5 + pad;
      o.setVisible(o.x + hw > v.x && o.x - hw < v.right
        && o.y + o.displayHeight * (1 - o.originY) + pad > v.y && o.y - o.displayHeight * o.originY - pad < v.bottom);
    });
  }

  // 보이지 않는 충돌 상자 (그림과 따로 두어 그림 크기가 바뀌어도 충돌은 발밑만)
  addBlock(x, y, w, h) {
    const z = this.add.zone(x, y, w, h);
    this.physics.add.existing(z, true);
    this.solids.add(z);
    return z;
  }

  // 발밑 (x, y) 에 그림을 세운다. 깊이는 발밑 y 로 정해 앞뒤가 자연스럽게 겹친다.
  addProp(x, y, base, extra = 1) {
    const { key } = this.look(base);
    return this.cullable(this.add.image(x, y, key).setOrigin(0.5, 1).setScale(artScale(key) * extra).setDepth(y));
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

  // 키 큰 그림 뒤로 리오가 들어가면 반투명하게 (update 에서)
  addTall(img) {
    this.tall.push(img);
    return img;
  }

  addTree(x, foot, key, tint, rnd, sway) {
    const t = this.addTall(this.addProp(x, foot, key, rnd.realInRange(0.92, 1.12)));
    if (tint) t.setTint(tint);
    if (rnd.frac() < 0.5) t.setFlipX(true);
    this.treeSpots.push({ x, y: foot });
    this.cullable(this.addShadow(x, foot - 4, t.displayWidth * 0.75, 0.9));
    if (sway) this.sway(t, 0.8, rnd);
    return t;
  }

  // 지도에 적힌 소품: [그림, x, y, (배율 또는 'water')]
  buildProps(map) {
    const rnd = new Phaser.Math.RandomDataGenerator(['props']);
    map.props.forEach(([key, x, y, opt]) => {
      if (!this.textures.exists(key)) return;
      const img = this.addProp(x, y, key, typeof opt === 'number' ? opt : 1);
      if (opt === 'water') {
        // 물 위에 떠 있는 것: 살짝 출렁인다
        img.setDepth(key === 'boat' ? y : -6);
        this.tweens.add({ targets: img, y: y + 3, duration: rnd.between(1600, 2600), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        return;
      }
      if (key === 'reeds') this.sway(img, 3, rnd);
      else this.cullable(this.addShadow(x, y - 3, img.displayWidth * (key === 'elder' ? 0.7 : 0.9), 0.8));
      if (img.displayHeight > 80) this.addTall(img);
      if (SOLID[key]) this.addBlock(x, y - 8, img.displayWidth * SOLID[key], key === 'elder' ? 60 : 16);
      if (key === 'crystals') this.addGlow(x, y - 30, 0x8fd0ff, 130, 4960);
      if (key === 'bigshroom') this.addGlow(x, y - 80, 0xb090ff, 110, 4960);
      if (key === 'shrine') this.addGlow(x + 38, y - 74, 0x9fdcff, 60, 4960);
      if (key === 'elder') { this.addGlow(x, y - 170, 0xffc46b, 200, y + 1); this.addGlow(x, y - 60, 0xffb347, 420, y + 1); }
    });
  }

  // 걸을 수 없는 곳을 숲(나무)과 덤불로 채운다. 나무가 길을 가리지 않도록 길 바로 아래쪽은 낮은 덤불만 둔다.
  fillWalls(zone) {
    const t = this.terrain;
    const { wild } = DECOR[this.map.decor];
    const rnd = new Phaser.Math.RandomDataGenerator([`walls-${zone}`]);
    const { key, tint } = this.look(ZONES[zone].tree);
    const inWater = { swamp: 0.42, shrine: 0.16 }[zone] || 0; // 물속에 선 나무
    const clearOf = (x, y, d) => !this.interactables.some((it) => Math.abs(it.x - x) < d && y > it.y - 30 && y < it.y + 190);
    const { w, h } = this.map;
    if (this.map.wall !== 'rock') {
      for (let gy = 10; gy < h + 90; gy += 52) {
        for (let gx = 0; gx < w + 40; gx += 66) {
          const x = gx + rnd.between(-18, 18) + ((gy / 52) % 2 | 0) * 33;
          const y = gy + rnd.between(-12, 12);
          const wet = t.at(t.water, x, y) < 12;
          if (wet ? (rnd.frac() > inWater || t.at(t.water, x, y) > -20) : t.at(t.land, x, y) < 10) continue;
          if (t.anyWalkable(x - 42, y - 104, x + 42, y + 10) || !clearOf(x, y, 90)) continue;
          this.addTree(x, y, key, tint, rnd, t.anyWalkable(x - 150, y - 200, x + 150, y + 120, 50));
        }
      }
    }
    if (!wild.length) return;
    for (let gy = 16; gy < h; gy += 32) {
      for (let gx = 16; gx < w; gx += 38) {
        const x = gx + rnd.between(-10, 10);
        const y = gy + rnd.between(-8, 8);
        const l = t.at(t.land, x, y);
        if (l < 8 || l > 110 || t.at(t.water, x, y) < 14 || rnd.frac() > (l < 44 ? 0.95 : 0.6)) continue;
        const pick = rnd.pick(wild);
        const high = pick === 'pillar' ? 90 : pick === 'ruinwall' ? 58 : 26;
        if (t.anyWalkable(x - 18, y - high, x + 18, y + 6) || !clearOf(x, y, 60)) continue;
        if (this.treeSpots.some((q) => Math.abs(q.x - x) < 26 && Math.abs(q.y - y) < 16)) continue;
        const img = this.addProp(x, y, pick, rnd.realInRange(0.85, 1.2));
        if (rnd.frac() < 0.5) img.setFlipX(true);
        this.cullable(this.addShadow(x, y - 2, img.displayWidth * 0.8, 0.5));
        if (pick === 'deco_glowshroom') this.addGlow(x, y - 16, zone === 'heart' ? 0xffc46b : 0x6ff0ff, 60);
      }
    }
  }

  // 걸을 수 있는 땅에 장식물 흩뿌리기. solid 는 길과 좁은 곳을 피해 넓은 땅에만 놓는다.
  decorate(zone) {
    const t = this.terrain;
    const rnd = new Phaser.Math.RandomDataGenerator([`${zone}-deco`]);
    const keep = [...this.interactables, ...SPAWNS[zone], ...this.map.props.map(([, x, y]) => ({ x, y })),
      ...this.map.exits.map((e) => ({ x: e.spawn[0], y: e.spawn[1] }))];
    const land = t.land.reduce((n, v, i) => n + (v < 0 && t.water[i] > 0 ? 64 : 0), 0) / 1e6;
    const placed = [];
    DECOR[this.map.decor].list.forEach(({ key, n, solid, gap = 40, sway, glow }) => {
      if (!this.textures.exists(key)) return;
      const total = Math.round(n * land);
      for (let i = 0, tries = 0; i < total && tries < total * 40; tries += 1) {
        const x = rnd.between(40, t.w - 40);
        const y = rnd.between(60, t.h - 30);
        if (t.at(t.land, x, y) > (solid ? -58 : -14) || t.at(t.water, x, y) < (solid ? 40 : 12) || t.onBridge(x, y)) continue;
        if (!this.map.floorAll && t.at(t.trail, x, y) < (solid ? 40 : 4)) continue;
        if (keep.some((a) => Math.abs(x - a.x) < 60 && Math.abs(y - a.y) < 60)) continue;
        if (placed.some((p) => Phaser.Math.Distance.Between(x, y, p.x, p.y) < gap)) continue;
        placed.push({ x, y });
        i += 1;
        const img = this.addProp(x, y, key, rnd.realInRange(0.85, 1.15));
        if (rnd.frac() < 0.5) img.setFlipX(true);
        this.cullable(this.addShadow(x, y - 2, img.displayWidth * 0.8, solid ? 0.8 : 0.45));
        if (solid) this.addBlock(x, y - 6, img.displayWidth * 0.7, 12);
        if (sway) this.sway(img, sway, rnd);
        if (glow) this.addGlow(x, y - img.displayHeight * 0.5, glow, 70, this.map.dark ? 4960 : 2000);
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
    const { w: W, h: H } = this.map;
    const mood = { ...MOODS[zone], ...(OPEN_SKY.has(zone) ? SEASON_AIR[this.state.seasonIndex] : {}) };
    const many = Math.min(1.8, (W * H) / (1600 * 1200));
    if (cam.postFX) {
      cam.postFX.clear();
      cam.postFX.addVignette(0.5, 0.5, ...mood.vignette);
      const cm = cam.postFX.addColorMatrix();
      if (mood.sat) cm.saturate(mood.sat);
      if (mood.bright) cm.brightness(mood.bright, true);
    }
    // 날리는 꽃잎 / 안개 / 반딧불: 맵 전체에 흩어 두고 각자 천천히 떠다니게
    const rnd = new Phaser.Math.RandomDataGenerator(['ambience']);
    if (mood.fly === 'petal' && this.textures.exists('fx_petal')) {
      const s = artScale('fx_petal');
      for (let i = 0; i < 130 * many; i += 1) {
        const p = this.add.image(0, 0, 'fx_petal').setDepth(5000).setScale(s * rnd.realInRange(0.7, 1.2));
        if (mood.tints) p.setTint(mood.tints[i % 3]);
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
    if (mood.fly === 'snow' && this.textures.exists('fx_light')) {
      const s = artScale('fx_light');
      for (let i = 0; i < 170 * many; i += 1) {
        const p = this.add.image(0, 0, 'fx_light').setDepth(5000).setScale(s * rnd.realInRange(0.1, 0.22)).setAlpha(0);
        const fall = () => {
          const x = rnd.between(0, W);
          const y = rnd.between(-40, H);
          p.setPosition(x, y).setAlpha(0);
          this.tweens.add({ targets: p, x: x + rnd.between(-70, 40), y: y + rnd.between(220, 340), duration: rnd.between(5000, 8000), onComplete: fall });
          this.tweens.add({ targets: p, alpha: 0.95, duration: 900, yoyo: true, hold: rnd.between(2600, 4600) });
        };
        this.time.delayedCall(rnd.between(0, 5000), fall);
      }
    }
    if (mood.fly === 'fog' && this.textures.exists('fx_light')) {
      // 낮게 깔린 안개: 크고 흐린 빛 덩어리가 천천히 흘러간다
      const s = artScale('fx_light');
      for (let i = 0; i < 26 * many; i += 1) {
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
    if (mood.fly === 'light' && this.textures.exists('fx_light')) {
      const s = artScale('fx_light');
      const { colors } = mood;
      for (let i = 0; i < 90 * many; i += 1) {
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

  // 굴속 어둠: 리오의 등불 둘레만 밝다 (수정과 등불 빛은 어둠 위에 그려서 멀리서도 보인다)
  buildDarkness(alpha) {
    const n = 512;
    if (!this.textures.exists('fx_dark')) {
      const tex = this.textures.createCanvas('fx_dark', n, n);
      const g = tex.context.createRadialGradient(n / 2, n / 2, n * 0.05, n / 2, n / 2, n * 0.24);
      g.addColorStop(0, 'rgba(6,8,18,0)');
      g.addColorStop(0.45, 'rgba(6,8,18,0.25)');
      g.addColorStop(1, 'rgba(6,8,18,1)');
      tex.context.fillStyle = g;
      tex.context.fillRect(0, 0, n, n);
      tex.refresh();
    }
    this.darkness = this.add.image(this.player.x, this.player.y, 'fx_dark').setScale(1500 / n).setAlpha(alpha).setDepth(4950);
    this.playerGlow = this.addGlow(this.player.x, this.player.y, 0xffc46b, 150, 4955);
  }

  // 하루의 빛을 화면 전체에 곱한다. 등불 빛은 그 위에 그려서 저녁에 더 따뜻해 보인다
  buildDaylight() {
    this.daylight = this.add.rectangle(0, 0, this.map.w, this.map.h, 0xffffff).setOrigin(0, 0).setDepth(4940).setBlendMode(Phaser.BlendModes.MULTIPLY);
    const paint = () => {
      const s = this.state;
      const t = Phaser.Math.Clamp(1 - s.ap / Math.max(1, s.maxAp), 0, 1);
      const i = Math.max(1, DAYLIGHT.findIndex(([at]) => t <= at));
      const [[a, ca], [b, cb]] = [DAYLIGHT[i - 1], DAYLIGHT[i]];
      const mix = (sh) => Math.round(Phaser.Math.Linear((ca >> sh) & 255, (cb >> sh) & 255, (t - a) / (b - a)));
      this.daylight.setFillStyle((mix(16) << 16) | (mix(8) << 8) | mix(0));
    };
    this.onGameState(paint);
  }

  // 상태가 바뀔 때마다 부른다 (장면이 끝나면 뗀다)
  onGameState(fn) {
    const ev = this.game.events;
    ev.on('state-changed', fn);
    this.events.once('shutdown', () => ev.off('state-changed', fn));
    fn();
  }

  // 지금 목표 표시: 목표 위에 떠 있는 금빛 표식. 화면 밖이면 가장자리에서 그쪽을 가리킨다.
  // 어느 구역에서나 또렷하도록 그림은 Hud 가 UI 층에 그리고, 여기서는 자리만 알린다.
  buildGuide() {
    this.onGameState(() => {
      this.guide = goalStep(this.state, { x: this.player.x, y: this.player.y });
      this.game.events.emit('goal-at', this.guide);
    });
  }

  updateGuide() {
    const to = this.guide;
    const v = this.cameras.main.worldView;
    if (!v.width) return;
    if (!to || Math.hypot(this.player.x - to.x, this.player.y + 30 - to.y) < 70) { this.game.events.emit('guide', null); return; }
    const x = Phaser.Math.Clamp(to.x, v.x + 26, v.right - 26);
    const left = x - v.x;
    const y = Phaser.Math.Clamp(to.y - 74, v.y + (left < 210 ? 164 : left < 350 ? 100 : 70), v.bottom - (left < 130 ? 116 : 30)); // 상태 표시, 목표 판, 작은 지도를 피해서
    const inside = x === to.x && y === to.y - 74;
    this.game.events.emit('guide', {
      x: (x - v.x) * MAP_ZOOM - SIDE, y: (y - v.y) * MAP_ZOOM, turn: inside ? 0 : Math.atan2(to.y - y, to.x - x) - Math.PI / 2, inside,
    });
  }

  buildYard() {
    const [hx, hy] = this.map.hut;
    const hut = this.addProp(hx, hy, 'hut');
    this.cullable(this.addShadow(hx, hy - 6, hut.displayWidth * 0.95, 0.9));
    this.addGlow(hx + 42, hy - 66, 0xffc46b, 60, hy + 34); // 문 옆 등불
    // 집 바닥 면적만 막는다 (지붕 쪽은 뒤로 지나가면 집에 가려진다)
    this.addBlock(hx, hy - 28, hut.displayWidth * 0.78, 52);
    this.interactables.push({ x: hx, y: hy + 14, label: '오두막에 들어가기', act: () => this.openHut() });

    // 마을로 가는 길 (서쪽 표지판)
    const [vx, vy] = this.map.village;
    const sign = this.addProp(vx, vy - 34, this.textures.exists('signpost') ? 'signpost' : 'deco_stump');
    this.cullable(this.addShadow(vx, vy - 38, sign.displayWidth * 0.8, 0.6));
    this.interactables.push({ x: vx, y: vy, label: '마을 다녀오기', act: () => this.openOverlay('Village') });
  }

  // 다른 구역으로 가는 출구. 이동에는 행동력이 들지 않는다.
  // 수문장이 지키는 길은 이겨야 열리고, 그 너머로 이어진 샛길은 그때까지 가시덩굴로 막혀 있다.
  buildExits(zone) {
    this.map.exits.forEach((e) => {
      const [x, y] = e.at;
      const foot = y + (y < 200 ? -22 : y > this.map.h - 200 ? 30 : 32);
      const art = this.textures.exists(e.art) ? e.art : 'gate';
      const gate = this.addTall(this.addProp(x, foot, art));
      this.cullable(this.addShadow(x, foot - 4, gate.displayWidth * 0.9, 0.7));
      const open = () => !e.need || !!this.state.guardians[e.need];
      const boss = e.need && MONSTERS[e.need];
      if (!open() && e.guard) {
        const [gx, gy] = e.guard;
        const g = this.mapMonster(e.need, gx, gy, true);
        this.addShadow(gx, gy - 4, g.displayWidth * 0.9, 0.9);
        this.addBlock(gx, gy - 18, Math.max(60, g.displayWidth * 0.8), 36);
        this.interactables.push({ x: gx - 20, y: gy - 10, label: `${boss.name}에게 도전하기`, act: () => this.startBattle(e.need, null) });
      } else if (!open() && this.textures.exists('thorns')) {
        this.addProp(x, foot + 6, 'thorns');
      }
      this.interactables.push({
        x, y,
        get label() { return open() ? `${ZONES[e.to].name}(으)로 가기` : `${ZONES[e.to].name}(으)로 가는 길 (막혀 있음)`; },
        act: () => {
          if (!open()) {
            this.game.events.emit('toast', e.guard
              ? `${boss.name}이(가) 길을 막고 있어요.`
              : `가시덩굴이 길을 막고 있어요. ${boss.name}을(를) 이기면 걷혀요.`);
            return;
          }
          this.travel(e.to, arrival(e.to, zone));
        },
      });
    });
  }

  // 등불 이정표: 한 번 불을 켜 두면 다른 이정표에서 지도로 바로 올 수 있다
  buildLamp(zone) {
    const [x, y] = this.map.lamp;
    const lit = () => !!this.state.lamps[zone];
    const img = this.addProp(x, y, this.textures.exists('lamp') ? 'lamp' : 'signpost');
    this.cullable(this.addShadow(x, y - 4, 50, 0.7));
    this.addBlock(x - 6, y - 8, 18, 12);
    const light = () => { this.addGlow(x + 16, y - 58, 0xffc46b, 150, 4960); this.addGlow(x + 16, y - 58, 0xfff1c0, 46, 4961); };
    if (lit()) light(); else img.setTint(0x8a8f9a);
    this.interactables.push({
      x, y: y + 10,
      get label() { return lit() ? '등불 이정표로 이동하기' : '등불 이정표에 불 켜기'; },
      act: () => {
        if (!lit()) {
          this.state.lamps[zone] = true;
          sfx('lamp');
          img.clearTint();
          light();
          this.game.events.emit('toast', '등불 이정표가 켜졌다! 이제 다른 이정표에서 여기로 바로 올 수 있어요.');
          return;
        }
        this.openOverlay('WorldMap', { travel: true });
      },
    });
  }

  // 구역 안 지름길 (나룻배, 통나무 굴): 양쪽 끝을 오간다
  buildWarps(map) {
    (map.warps || []).forEach((w) => {
      [[w.a, w.b], [w.b, w.a]].forEach(([[x, y], [ox, oy]]) => {
        const img = this.addProp(x, y, this.textures.exists(w.art) ? w.art : 'deco_log');
        if (w.art !== 'boat') this.cullable(this.addShadow(x, y - 3, img.displayWidth * 0.9, 0.7));
        this.interactables.push({
          x, y: y + 8, label: w.label,
          act: () => {
            if (this.warping) return;
            this.warping = true;
            sfx('gate');
            this.player.setVelocity(0, 0);
            const cam = this.cameras.main;
            cam.fadeOut(220, 10, 14, 12);
            cam.once('camerafadeoutcomplete', () => {
              const p = this.terrain.nearest(ox, oy + 34);
              this.player.body.reset(p.x, p.y - this.footOffset());
              cam.centerOn(p.x, p.y);
              cam.fadeIn(260, 10, 14, 12);
              this.warping = false;
            });
          },
        });
      });
    });
  }

  buildHeartKeeper([x, y]) {
    if (this.state.guardians.heartkeeper) return;
    const k = this.mapMonster('heartkeeper', x, y, true, 1.3);
    this.addShadow(x, y - 4, k.displayWidth, 0.9);
    this.addGlow(x, y - k.displayHeight * 0.5, 0xffc46b, 160, y + 1);
    this.addBlock(x, y - 10, k.displayWidth * 0.6, 30);
    this.interactables.push({
      x, y: y + 6, label: '숲의 심장지기에게 도전하기 (마지막 시험)',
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
          sfx('learn');
          this.player.setVelocity(0, 0);
          tellStory(this, id);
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
      const art = NODE_ART[id] && this.textures.exists(NODE_ART[id][0]) ? NODE_ART[id] : [id, ITEMS[id].kind === 'book' ? 1.2 : 1];
      const img = this.add.image(n.x, n.y, art[0]).setScale(artScale(art[0]) * art[1]);
      if (n.once) this.addGlow(n.x, n.y, 0xfff1a0, 60, this.map.dark ? 4960 : n.y + 40);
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
      let to = { x: s.x, y: s.y };
      for (let k = 0; k < 12; k += 1) {
        const p = { x: s.x + Phaser.Math.Between(-80, 80), y: s.y + Phaser.Math.Between(-50, 50) };
        if (this.terrain.walkable(p.x, p.y + 16) && this.terrain.walkable((p.x + s.x) / 2, (p.y + s.y) / 2 + 16)) { to = p; break; }
      }
      this.tweens.add({
        targets: m, x: to.x, y: to.y,
        duration: 1800 + i * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut',
      });
      const shadow = this.addShadow(s.x, s.y, m.displayWidth * 0.9, 0.8);
      this.monsters.push({ key, type: s.type, sprite: m, shadow });
    });
  }

  // 맵에서 걷는 리오 (walker.js). 물리 몸체(this.player)는 보이지 않게 두고, 그림이 발밑 위치를 따라다닌다.
  buildWalker() {
    if (!Walker.ready(this)) return;
    this.player.setVisible(false);
    this.walker = new Walker(this, this.player.x, this.player.y);
  }

  footOffset() { return this.player.displayHeight * 0.45; }

  // 지형에 막히면 벽을 따라 미끄러지도록 속도를 고친다
  steer(v) {
    if (!v.x && !v.y) return v;
    const t = this.terrain;
    const x = this.player.x;
    const y = this.player.y + this.footOffset();
    const sec = Math.max(0.016, this.game.loop.delta / 1000);
    if (sec > 0.1) v.scale(0.1 / sec); // 화면이 많이 끊길 때 벽을 건너뛰지 않게 한 번에 가는 거리를 줄인다
    const dt = Math.min(0.1, sec) * 1.2 * Math.max(1, sec / 0.1);
    const ok = (px, py) => t.standable(px, py);
    if (!ok(x, y)) {
      // 소품에 밀려 벽 안으로 들어갔을 때: 가까운 땅으로 되돌린다
      const p = t.nearest(x, y);
      this.player.body.reset(p.x, p.y - this.footOffset());
      return v.set(0, 0);
    }
    for (const deg of [0, 25, -25, 50, -50, 75, -75]) {
      const u = v.clone().rotate(Phaser.Math.DegToRad(deg));
      const k = Math.cos(Phaser.Math.DegToRad(deg)) ** 0.5;
      if (ok(x + u.x * k * dt, y + u.y * k * dt)) return u.scale(k);
    }
    return v.set(0, 0);
  }

  // 키 큰 나무나 기둥 뒤에 서면 비쳐 보이게
  fadeTall(foot) {
    const { x } = this.player;
    this.tall.forEach((o) => {
      if (!o.visible) return;
      const hide = foot < o.y - 2 && foot - 50 > o.y - o.displayHeight - 40 && Math.abs(o.x - x) < o.displayWidth * 0.42;
      const a = hide ? 0.42 : 1;
      if (o.alpha !== a) o.setAlpha(Phaser.Math.Linear(o.alpha, a, 0.2)); // 서서히
      if (Math.abs(o.alpha - a) < 0.02) o.setAlpha(a);
    });
  }

  update() {
    if (!this.player) return;
    this.updateCulling();
    this.updateGuide();
    if (this.warping) { this.player.setVelocity(0, 0); return; }
    const k = this.keys;
    let vx = 0;
    let vy = 0;
    if (k.LEFT.isDown || k.A.isDown) vx -= 1;
    if (k.RIGHT.isDown || k.D.isDown) vx += 1;
    if (k.UP.isDown || k.W.isDown) vy -= 1;
    if (k.DOWN.isDown || k.S.isDown) vy += 1;
    const v = this.steer(new Phaser.Math.Vector2(vx, vy).normalize().scale(SPEED));
    this.player.setVelocity(v.x, v.y);
    // 걷기 동작 (방향별 그림 + 다리 번갈아 + 몸 들썩임) + 발밑 흙먼지
    const moving = vx || vy;
    const foot = this.player.y + this.footOffset();
    this.fadeTall(foot);
    if (this.darkness) {
      this.darkness.setPosition(this.player.x, this.player.y);
      if (this.playerGlow) this.playerGlow.setPosition(this.player.x, this.player.y);
    }
    this.game.events.emit('player-at', this.player.x, foot);
    if (this.walker) {
      // 나무나 집에 막힌 쪽으로는 걷는 동작을 하지 않는다
      const t = this.player.body.touching;
      const wx = (v.x > 0 && t.right) || (v.x < 0 && t.left) ? 0 : v.x;
      const wy = (v.y > 0 && t.down) || (v.y < 0 && t.up) ? 0 : v.y;
      this.walker.update(wx, wy, Math.min(0.1, this.game.loop.delta / 1000));
      this.walker.place(this.player.x, foot);
    }
    if (this.playerShadow) this.playerShadow.setPosition(this.player.x, foot);
    if (this.partnerOrb) {
      const side = this.walker && this.walker.flip ? 30 : -30;
      const tx = this.player.x + side;
      const ty = foot - 70 + Math.sin(this.time.now / 400) * 6;
      this.partnerOrb.x += (tx - this.partnerOrb.x) * 0.08;
      this.partnerOrb.y += (ty - this.partnerOrb.y) * 0.08;
      this.partnerOrb.setDepth(foot + 1);
    }
    // 발을 디딜 때마다 흙먼지
    const step = this.walker ? this.walker.stepped : moving && this.time.now > this.nextDust;
    if (step) sfx('step', { vol: 0.16, rate: 0.9 + Math.random() * 0.2 });
    if (step && this.textures.exists('fx_dust')) {
      this.nextDust = this.time.now + 180;
      const d = this.add.image(this.player.x + Phaser.Math.Between(-5, 5), foot, 'fx_dust')
        .setScale(artScale('fx_dust') * 0.6).setDepth(foot - 1).setAlpha(0.7);
      this.tweens.add({ targets: d, alpha: 0, scale: artScale('fx_dust') * 1.3, y: foot - 6, duration: 450, onComplete: () => d.destroy() });
    }
    // 앞뒤 순서는 '발밑 높이'로 정한다 (가운데 높이로 하면 집이나 나무 앞에 서 있어도 뒤로 숨는다)
    this.monsters.forEach((m) => {
      if (!m.sprite.active) return;
      const mf = this.monsterFoot(m);
      m.sprite.setDepth(mf);
      if (m.shadow) m.shadow.setPosition(m.sprite.x, mf);
    });
    this.player.setDepth(foot);

    for (const m of this.monsters) {
      if (this.time.now < (this.graceUntil || 0)) break;
      if (m.sprite.active && this.monsterGap(m) < 1) {
        this.startBattle(m.type, m.key);
        return;
      }
    }

    const near = this.nearest();
    this.game.events.emit('prompt', near ? near.label : '');
  }

  monsterFoot(m) { return m.sprite.y + m.sprite.displayHeight * 0.45; }

  // 몬스터까지의 거리. 1 보다 작으면 닿은 것
  monsterGap(m) {
    const dx = (this.player.x - m.sprite.x) / (TOUCH.x + m.sprite.displayWidth * TOUCH.w);
    const dy = (this.player.y + this.footOffset() - this.monsterFoot(m)) / TOUCH.y;
    return Math.hypot(dx, dy);
  }

  // 말을 걸거나 덤빌 수 있는 가장 가까운 것
  nearest() {
    let best = null;
    let bestD = TALK_RANGE;
    const { x, y } = this.player;
    const foot = y + this.footOffset();
    for (const it of this.interactables) {
      if (it.disabled) continue;
      // 몸과 발밑 중 가까운 쪽으로 잰다 (수문장처럼 길을 막은 것에 위쪽에서 다가가도 닿게)
      const d = Math.min(Math.hypot(x - it.x, y - it.y), Math.hypot(x - it.x, foot - it.y));
      if (d < bestD) { best = it; bestD = d; }
    }
    if (best || this.time.now < (this.graceUntil || 0)) return best;
    let gap = POUNCE;
    for (const m of this.monsters) {
      const g = m.sprite.active ? this.monsterGap(m) : Infinity;
      if (g < gap) {
        gap = g;
        best = { label: `${MONSTERS[m.type].name}에게 먼저 덤비기`, act: () => this.startBattle(m.type, m.key, true) };
      }
    }
    return best;
  }

  interact() {
    if (!this.scene.isActive() || this.warping) return;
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
    this.game.events.emit('toast', { text: `${text}을(를) 얻었다.${got.length > 1 ? ' (희귀 재료!)' : ''}`, item: got[0] && got[0][0] });
    sfx(once || got.length > 1 ? 'learn' : 'pick');
    if (once) {
      const node = this.nodes.find((n) => n.index === index);
      if (node) { node.img.destroy(); node.disabled = true; node.gone = true; }
    }
    this.refreshNodes();
    this.game.events.emit('state-changed');
  }

  // 구역 이동: 행동력이 들지 않는다. 화면을 잠깐 어둡게 했다가 새 구역을 그린다.
  travel(zone, spawnAt) {
    if (this.warping) return;
    this.warping = true;
    sfx('gate');
    this.player.setVelocity(0, 0);
    this.game.events.emit('prompt', '');
    this.cameras.main.fadeOut(200, 10, 14, 12);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.state.zone = zone;
      this.registry.set('spawnAt', spawnAt);
      this.scene.restart();
    });
  }

  openHut() { this.openOverlay('HutMenu'); }

  openOverlay(key, data) {
    this.player.setVelocity(0, 0);
    this.game.events.emit('prompt', '');
    this.scene.pause();
    this.scene.launch(key, data);
  }

  // first: 먼저 덤벼서 첫 차례를 얻는다
  startBattle(type, key, first = false) {
    this.player.setVelocity(0, 0);
    this.registry.set('returnAt', { x: this.player.x, y: this.player.y + this.footOffset() });
    this.game.events.emit('prompt', '');
    // 수문장과는 처음 만날 때 이야기를 나눈다
    tellStory(this, type, () => {
      this.scene.pause();
      this.scene.launch('Battle', { type, key, first });
    });
  }
}
