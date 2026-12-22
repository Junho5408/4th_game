// 전투용 고화질 캐릭터 (Live2D 처럼 부위별 그림을 따로 움직이는 리그).
// live2d-test/index.html, monsters.html 의 리그를 게임으로 옮기고, 그림을 메시로 휘게 만든 것이다.
// - 파츠 그림: public/assets/live2d/{rio,monsters}/*.webp (tools/art/export_live2d.py 가 만듦)
// - 동작표: motions.js, 그리기: rigGL.js, 마법 효과: battleFx.js
//
// 리그는 게임 캔버스 위에 겹친 WebGL 층에 실제 화면 해상도로 그린다 (아래 Overlay 참고).

import { VIEW_W, RES } from './view.js';
import { rigGL, Grid } from './rigGL.js';
import { Effects } from './battleFx.js';
import { RIO_ACTIONS, RIO_KEYS, RIO_STANCES, FOE_KEYS, foeActions } from './motions.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RAD = Math.PI / 180;
const TRAIL = 0.2; // 휘두른 빛 자국이 남는 시간(초)

// ------------------------------------------------------------------ 리오
// 각 파츠: parent 의 이미지 좌표 (x, y) 에 자신의 pivot 을 붙인다. (index.html 의 CONFIG 와 같음)
// grid: 메시 칸 수 (휘지 않는 파츠는 1칸)
const RIO = {
  body:       { parent: null,   x: 0,   y: 0,   pivotX: 333, pivotY: 1040, scale: 1, grid: [26, 40] },
  cape_front: { parent: 'body', x: 0,   y: 0,   pivotX: 0,   pivotY: 0,    scale: 1, grid: [26, 40] },
  head:       { parent: 'body', x: 336, y: 40,  pivotX: 415, pivotY: 880,  scale: 0.34 },
  back_hair:  { parent: 'head', x: 412, y: 30,  pivotX: 463, pivotY: 20,   scale: 1.02, grid: [14, 14] },
  pupil:      { parent: 'head', x: 0,   y: 0,   pivotX: 0,   pivotY: 0,    scale: 1 },
  eyelid:     { parent: 'head', x: 417, y: 455, pivotX: 417, pivotY: 455,  scale: 1 },
  front_hair: { parent: 'head', x: 0,   y: 0,   pivotX: 0,   pivotY: 0,    scale: 1, grid: [8, 10] },
  hat_back:   { parent: 'head', x: 412, y: 215, pivotX: 506, pivotY: 560,  scale: 1.05, grid: [10, 8] },
  hat_front:  { parent: 'head', x: 412, y: 215, pivotX: 506, pivotY: 560,  scale: 1.05, grid: [10, 8] },
  arm:        { parent: 'body', x: 420, y: 120, pivotX: 420, pivotY: 120,  scale: 1, grid: [20, 32] },
  lantern:    { parent: 'arm',  x: 628, y: 392, pivotX: 195, pivotY: 12,   scale: 0.34 },
};
const RIO_Z = ['back_hair', 'hat_back', 'body', 'head', 'pupil', 'eyelid', 'front_hair', 'hat_front', 'arm', 'cape_front', 'lantern'];
const RIO_HEIGHT = 1420; // 발끝부터 모자 꼭대기까지 (리그 좌표)
const EYES = [{ x: 297, y: 516, rx: 58, ry: 47 }, { x: 537, y: 516, rx: 58, ry: 47 }];
const GLOW_AT = { x: 195, y: 560, r: 520 };
const MID = 333;  // 몸 그림의 가운데
const HIP = 500;  // 엉덩이 높이
const FOOT = 1040;
const SHOULDER_L = [238, 138]; // 화면 왼쪽 팔 (몸 그림에 붙어 있다)
const ELBOW = [508, 238];

// ------------------------------------------------------------------ 몬스터 (monsters.html 과 같음)
// 파츠는 같은 크기 캔버스라 0,0 에 겹친다. 첫 파츠가 몸이고 나머지는 몸에 붙어 움직인다.
// pivot 은 회전/늘림 기준, spring 은 늦게 따라 출렁임.
// 한 장짜리 그림 몬스터용 움직임. flex: 그림의 일부만 휘게 한다 (nx, ny 는 0~1, o 는 옮길 거리, 단위는 그림 키)
const MOTIONS = {
  squat(t, m, p) { const s = Math.sin(t * 2.4); p.sx = 1 + 0.035 * s * m; p.sy = 1 - 0.04 * s * m; },
  flutter(t, m, p) { p.dy = (-24 - 14 * Math.sin(t * 2.2) - 4 * Math.sin(t * 13 + 2)) * m; p.rot = 3 * Math.sin(t * 1.7) * m; },
  stand(t, m, p) { p.sy = 1 + 0.015 * Math.sin(t * 1.6) * m; p.rot = 1.2 * Math.sin(t * 0.9) * m; },
  stomp(t, m, p) { p.rot = 3 * Math.sin(t * 2.4) * m; p.dy = -Math.abs(Math.sin(t * 2.4)) * 10 * m; },
  float(t, m, p) { p.dy = (-30 - 18 * Math.sin(t * 1.5)) * m; p.rot = 2.5 * Math.sin(t * 1.1) * m; p.sy = 1 + 0.03 * Math.sin(t * 3.1) * m; },
  sway(t, m, p) { p.rot = 0.4 * Math.sin(t * 0.8) * m; p.sy = 1 + 0.01 * Math.sin(t * 1.3) * m; },
};

const FLEX = {
  // 여우: 꼬리들이 넘실댄다
  fox(nx, ny, t, o) {
    const w = smooth(0.5, 0.95, nx) * smooth(0.85, 0.35, ny);
    o[0] += w * 0.028 * Math.sin(t * 1.9 - nx * 4);
    o[1] += w * 0.04 * Math.sin(t * 1.9 - nx * 5 - 0.8);
  },
  // 나방: 날개만 퍼덕인다 (몸은 그대로)
  moth(nx, ny, t, o) {
    const f = 0.5 + 0.5 * Math.sin(t * 13);
    const r = smooth(0.5, 0.9, nx - (ny - 0.5) * 0.25) * smooth(1, 0.7, ny);
    const l = smooth(0.36, 0.1, nx) * smooth(0.42, 0.15, ny);
    o[0] += -r * 0.17 * f + l * 0.05 * f;
    o[1] += r * 0.1 * f + l * 0.05 * f;
  },
  // 두꺼비: 턱 밑이 부풀고 김이 피어오른다
  toad(nx, ny, t, o) {
    const w = Math.exp(-(((nx - 0.32) / 0.2) ** 2) - (((ny - 0.62) / 0.13) ** 2));
    o[0] -= w * 0.022 * (0.5 + 0.5 * Math.sin(t * 2.4));
    o[1] += w * 0.018 * (0.5 + 0.5 * Math.sin(t * 2.4));
    o[0] += smooth(0.26, 0, ny) * 0.03 * Math.sin(t * 2.1 + ny * 14);
  },
  // 뿌리꼬마: 머리 위 새싹과 방망이
  rootling(nx, ny, t, o) {
    o[0] += smooth(0.24, 0, ny) * 0.03 * Math.sin(t * 2.4 - 0.9);
    o[1] += smooth(0.3, 0, nx) * smooth(0.7, 0.4, ny) * 0.025 * Math.sin(t * 2.4 + 0.6);
  },
  // 그림자: 아래로 갈수록 연기처럼 흐른다
  shade(nx, ny, t, o) {
    o[0] += smooth(0.45, 1, ny) * 0.055 * Math.sin(t * 2.3 - ny * 7);
    o[1] += smooth(0.3, 0.05, nx) * 0.02 * Math.sin(t * 2.9);
  },
  // 고목: 뿌리는 그대로, 나무갓과 팔이 천천히
  oldtree(nx, ny, t, o) {
    o[0] += smooth(0.75, 0, ny) * 0.018 * Math.sin(t * 0.9);
    o[1] += smooth(0.28, 0.5, Math.abs(nx - 0.5)) * 0.014 * Math.sin(t * 1.5 + nx * 4);
  },
  // 심장지기: 꼬리와 뿔의 등불
  heartkeeper(nx, ny, t, o) {
    o[0] += smooth(0.75, 1, nx) * smooth(0.4, 0.8, ny) * 0.03 * Math.sin(t * 1.7 - ny * 5);
    o[0] += smooth(0.3, 0, ny) * 0.01 * Math.sin(t * 1.3);
    o[1] += Math.exp(-(((nx - 0.35) / 0.2) ** 2) - (((ny - 0.5) / 0.15) ** 2)) * -0.008 * Math.sin(t * 1.6);
  },
  // 고슴도치: 등의 잎사귀가 살랑인다
  hedgehog(nx, ny, t, o) {
    const w = smooth(0.5, 1, nx) * smooth(1, 0.5, ny) + smooth(0.3, 0, ny) * 0.6;
    o[0] += w * 0.014 * Math.sin(t * 2.3 + ny * 7);
    o[1] += w * 0.01 * Math.sin(t * 2.7 + nx * 6);
  },
  // 집게: 큰 집게발을 까딱이고 더듬이가 흔들린다
  crab(nx, ny, t, o) {
    const claw = smooth(0.36, 0.05, nx) * smooth(0.75, 0.3, ny);
    o[1] += claw * 0.05 * Math.sin(t * 2.6);
    o[0] += claw * 0.02 * Math.sin(t * 2.6 + 1);
  },
  // 마법책: 아래턱이 달각거린다
  tome(nx, ny, t, o) {
    const jaw = smooth(0.62, 0.95, ny) * smooth(0, 0.2, nx) * smooth(1, 0.8, nx);
    o[1] += jaw * -0.035 * (0.5 + 0.5 * Math.sin(t * 5.2));
  },
  // 박쥐: 양쪽 날개만 퍼덕인다
  bat(nx, ny, t, o) {
    const f = Math.sin(t * 9);
    const w = smooth(0.3, 0, nx) + smooth(0.62, 1, nx);
    o[1] += w * 0.13 * f;
    o[0] += (nx < 0.5 ? 1 : -1) * w * 0.05 * (0.5 + 0.5 * f);
  },
  // 석상: 돌이라 거의 휘지 않고 주먹만 천천히
  sentinel(nx, ny, t, o) {
    o[1] += smooth(0.4, 0.05, nx) * smooth(0.9, 0.5, ny) * 0.014 * Math.sin(t * 1.3);
  },
  // 딱정벌레: 뿔 끝 불꽃이 일렁인다
  beetle(nx, ny, t, o) {
    o[0] += smooth(0.2, 0, ny) * 0.03 * Math.sin(t * 6.1 + ny * 20);
  },
  wisp(nx, ny, t, o) {
    o[0] += smooth(0.6, 0, ny) * (0.05 * Math.sin(t * 4.3 + ny * 6) + 0.02 * Math.sin(t * 9.1 + ny * 11));
  },
  slime(nx, ny, t, o) {
    o[0] += smooth(1, 0.2, ny) * 0.018 * Math.sin(t * 3.2 - 1);
  },
};

function oneImage(type, w, h, motion, glow) {
  const key = `${type}_full`;
  return {
    w, h, glow,
    parts: [{ key, pivot: [w / 2, h - 6] }],
    move(t, m, p) { MOTIONS[motion](t, m, p[key]); },
  };
}

const MONSTER_RIGS = {
  slime: { w: 672, h: 715,
    parts: [
      { key: 'slime_body', pivot: [336, 700] },
      { key: 'slime_drop', parent: 'slime_body', pivot: [337, 186], spring: 1.4 },
    ],
    move(t, m, p) { // 말랑하게 늘었다 줄었다 + 통통 튀기
      const s = Math.sin(t * 3.2);
      p.slime_body.sx = 1 + 0.06 * s * m;
      p.slime_body.sy = 1 - 0.07 * s * m;
      p.slime_body.dy = -Math.max(0, Math.sin(t * 1.6)) * 18 * m;
    } },
  wisp: { w: 599, h: 937, glow: [300, 700, 420],
    parts: [
      { key: 'wisp_body', pivot: [300, 930] },
      { key: 'wisp_sparks', parent: 'wisp_body', pivot: [300, 500] },
    ],
    move(t, m, p) { // 둥실 떠다니며 불꽃이 일렁임
      p.wisp_body.dy = (-20 - 16 * Math.sin(t * 1.7)) * m;
      p.wisp_body.sx = 1 + 0.03 * Math.sin(t * 9.1) * m;
      p.wisp_body.sy = 1 + 0.04 * Math.sin(t * 7.3 + 1) * m;
      p.wisp_body.rot = 2.5 * Math.sin(t * 2.3) * m;
      p.wisp_sparks.dy = -30 * ((t * 0.6) % 1) * m;
      p.wisp_sparks.alpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.1));
    } },
  shroom: { w: 804, h: 927,
    parts: [
      { key: 'shroom_stem', pivot: [400, 910] },
      { key: 'shroom_cap', parent: 'shroom_stem', pivot: [400, 420], spring: 1 },
    ],
    move(t, m, p) { // 씩씩대며 좌우로 뒤뚱
      p.shroom_stem.rot = 3.5 * Math.sin(t * 2.6) * m;
      p.shroom_stem.sy = 1 + 0.025 * Math.sin(t * 5.2) * m;
      p.shroom_stem.sx = 1 - 0.02 * Math.sin(t * 5.2) * m;
      p.shroom_stem.dy = -Math.abs(Math.sin(t * 2.6)) * 8 * m;
    } },
  turtle: { w: 1024, h: 958,
    parts: [
      { key: 'turtle_body', pivot: [520, 950] },
      { key: 'turtle_head', parent: 'turtle_body', pivot: [330, 560] },
    ],
    move(t, m, p) { // 느릿하게 숨쉬고 고개를 까딱
      p.turtle_body.sy = 1 + 0.012 * Math.sin(t * 1.4) * m;
      p.turtle_head.rot = 2.5 * Math.sin(t * 0.9) * m;
      p.turtle_head.dx = -4 * (Math.sin(t * 0.9) * 0.5 + 0.5) * m;
      p.turtle_head.dy = 2 * Math.sin(t * 1.4) * m;
    } },
  // 2차 몬스터: 한 장짜리 그림 (tools/art/export_battle_monsters.py). 몸 전체를 움직이는 가벼운 리그.
  hedgehog: oneImage('hedgehog', 676, 720, 'stomp'),
  crab: oneImage('crab', 842, 720, 'squat'),
  tome: oneImage('tome', 815, 720, 'float'),
  bat: oneImage('bat', 940, 720, 'flutter'),
  sentinel: oneImage('sentinel', 725, 720, 'stand'),
  beetle: oneImage('beetle', 684, 720, 'stand', [150, 60, 170]),
  toad: oneImage('toad', 660, 720, 'squat'),
  moth: oneImage('moth', 765, 720, 'flutter'),
  fox: oneImage('fox', 696, 720, 'stand'),
  rootling: oneImage('rootling', 548, 720, 'stomp'),
  shade: oneImage('shade', 585, 720, 'float', [290, 420, 260]),
  oldtree: oneImage('oldtree', 551, 720, 'sway'),
  heartkeeper: oneImage('heartkeeper', 599, 720, 'stand', [300, 380, 420]),
};

const texKey = (group, name) => `l2d_${group}_${name}`;

// 전투 장면 preload 에서 부른다. 한 번 불러온 그림은 다음 전투에서 다시 받지 않는다.
export function loadLive2D(scene, monsterType) {
  const want = Object.keys(RIO).map((n) => ['rio', n]);
  const rig = MONSTER_RIGS[monsterType];
  if (rig) rig.parts.forEach((p) => want.push(['monsters', p.key]));
  want.forEach(([group, name]) => {
    const key = texKey(group, name);
    if (!scene.textures.exists(key)) scene.load.image(key, `assets/live2d/${group}/${name}.webp`);
  });
}

function imageOf(scene, group, name) {
  const key = texKey(group, name);
  return scene.textures.exists(key) ? scene.textures.get(key).getSourceImage() : null;
}


const newState = () => ({ dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1 });
const zeroPose = (keys) => Object.fromEntries(keys.map((k) => [k, 0]));

// 용수철에 매달린 값 (머리카락, 모자, 망토). 목표를 늦게 따라가며 출렁인다.
class Spring {
  constructor(stiff, damp, limit) { Object.assign(this, { stiff, damp, limit, x: 0, v: 0 }); }

  step(target, dt) {
    const n = Math.max(1, Math.ceil(dt / 0.01));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      this.v += (this.stiff * (target - this.x) - this.damp * this.v) * h;
      this.x = clamp(this.x + this.v * h, -this.limit, this.limit);
    }
    return this.x;
  }
}

// ------------------------------------------------------------------ 고해상도 그리기 층
// Phaser 화면을 창 크기에 맞게 늘리면 고화질 그림도 같이 뭉개진다.
// 그래서 리그는 게임 캔버스 위에 겹친 별도 캔버스(rigGL.js)에 '실제 화면 픽셀' 해상도로 그린다.
// (장면 하나에 Overlay 하나. 캔버스는 모든 장면이 같이 쓰고, 장면이 끝나면 숨긴다.)
let active = null;
class Overlay {
  constructor(scene, gl) {
    this.scene = scene;
    this.gl = gl;
    this.actors = [];
    this.fx = new Effects();
    active = this;
    this.onUpdate = (_time, delta) => this.tick(Math.min(0.1, delta / 1000) * (scene.speed || 1)); // speed: 전투 배속
    scene.events.on('update', this.onUpdate);
    scene.events.once('shutdown', () => this.destroy());
  }

  tick(dt) {
    const { gl } = this;
    if (active !== this || gl.lost) return;
    const r = this.scene.game.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    Object.assign(gl.cv.style, { display: 'block', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    // 카메라 흔들림도 같이 따라간다
    const shake = this.scene.cameras.main.shakeEffect;
    const on = shake && shake.isRunning;
    gl.begin(Math.round(r.width * dpr), Math.round((r.width * dpr * gl.cv.clientHeight) / Math.max(1, gl.cv.clientWidth)),
      on ? -(shake._offsetX || 0) / RES : 0, on ? -(shake._offsetY || 0) / RES : 0);
    for (const a of this.actors) {
      a.t += dt;
      a.update(a.t, dt);
    }
    this.fx.update(dt);
    this.fx.draw(gl, 'back');
    // 덤벼드는 쪽을 앞에 그린다
    const ready = this.actors.filter((a) => a.view.alpha > 0.001 && a.at);
    const front = (a) => (a.action && a.action.name === 'attack' ? 1 : 0);
    ready.sort((a, b) => front(a) - front(b)).forEach((a) => a.draw(gl, a.view.alpha));
    this.fx.draw(gl, 'front');
    gl.flushFx();
  }

  destroy() {
    if (!this.scene) return;
    this.scene.events.off('update', this.onUpdate);
    if (active === this) {
      this.gl.cv.style.display = 'none';
      active = null;
    }
    this.scene = null;
  }
}

function overlayOf(scene) {
  const gl = rigGL();
  if (!gl) return null;
  if (!scene.__l2dOverlay || !scene.__l2dOverlay.scene) scene.__l2dOverlay = new Overlay(scene, gl);
  return scene.__l2dOverlay;
}

// ------------------------------------------------------------------ 공통 화면 객체
// view: 발밑 위치 (게임 좌표)와 투명도. Phaser 트윈 대상으로 써도 된다.
// height: 화면에서의 키 (게임 px)
class LiveActor {
  constructor(scene, x, y, height, actions, keys) {
    this.scene = scene;
    this.height = height;
    this.view = { x, y, alpha: 1 };
    this.t = Math.random() * 3;
    this.actions = actions;
    this.keys = keys;
    this.pose = zeroPose(keys);   // 지금 화면에 보이는 자세
    this.from = zeroPose(keys);   // 동작을 시작할 때의 자세 (여기서부터 부드럽게 이어진다)
    this.action = null;
    this.flashT = -10;
    this.flashLen = 0.2;
  }

  start() {
    this.overlay = overlayOf(this.scene);
    if (!this.overlay) { this.ok = false; return; }
    this.overlay.actors.push(this);
  }

  // 동작을 시작하고 { hit, end } (ms) 를 돌려준다. opts.dist: 앞으로 다가가는 거리
  play(name, opts = {}) {
    const a = this.actions[name];
    this.action = { name, def: a, start: this.t, opts: { dist: 0, ...opts } };
    this.from = { ...this.pose };
    if (a.flash) { this.flashT = this.t; this.flashLen = a.flash; }
    return { hit: a.hit, end: a.end };
  }

  flash() { return Math.max(0, 1 - (this.t - this.flashT) / this.flashLen); }

  // rest: 동작이 없을 때의 자세. 동작 값은 그 위에 더하지 않고 갈아탄다.
  stepPose(rest, dt) {
    const a = this.action;
    let u = 0;
    if (a) {
      u = this.t - a.start;
      const len = a.def.len || a.def.end / 1000;
      if (u >= len && !a.def.hold) {
        this.action = null;
        this.from = null;
      }
    }
    if (this.action) {
      const p = a.def.pose(u, a.opts);
      const len = a.def.len || a.def.end / 1000;
      const inn = smooth(0, 0.1, u);
      const out = a.def.hold ? 0 : smooth(len - 0.28, len, u); // 끝날 때 쉬는 자세로
      for (const k of this.keys) {
        const goal = (p[k] || 0) + (rest[k] || 0) * out;
        this.pose[k] = this.from[k] * (1 - inn) + goal * inn;
      }
    } else {
      const f = 1 - Math.exp(-dt * 9);
      for (const k of this.keys) this.pose[k] += ((rest[k] || 0) - this.pose[k]) * f;
    }
    return this.pose;
  }

  destroy() {
    const list = this.overlay ? this.overlay.actors : [];
    const i = list.indexOf(this);
    if (i >= 0) list.splice(i, 1);
  }
}

// ------------------------------------------------------------------ 리오 리그
class RioActor extends LiveActor {
  constructor(scene, x, y, height) {
    super(scene, x, y, height, RIO_ACTIONS, RIO_KEYS);
    this.images = {};
    this.grids = {};
    this.state = {};
    this.world = {};
    Object.entries(RIO).forEach(([n, c]) => {
      const img = imageOf(scene, 'rio', n);
      this.images[n] = img;
      this.state[n] = newState();
      if (img) this.grids[n] = new Grid(img.width, img.height, ...(c.grid || [1, 1]));
    });
    this.ok = !!(this.images.body && this.images.head);
    this.stance = 'idle';
    this.gaze = { x: 0.5, y: 0 };
    this.blink = { next: this.t + 1.5 + Math.random() * 2, start: -1 };
    this.k = height / RIO_HEIGHT; // 리그 좌표 -> 게임 px
    this.hair = new Spring(55, 6, 30);
    this.hat = new Spring(110, 9, 14);
    this.cape = new Spring(48, 5.5, 130);
    this.lamp = { a: 0, v: 0, x: null, y: 0, vx: 0, vy: 0 }; // 등불 진자 (라디안, 0 = 아래로 늘어짐)
    this.prev = null;
    this.trail = [];
    this.eyes = new Float32Array(8);
    this.lampAt = { x, y: y - height * 0.5 };
  }

  // 몸 그림 위의 점이 자세에 따라 어디로 가는지 (리그 좌표)
  bodyPoint(x, y, out) {
    const p = this.pose;
    const dx = x - MID;
    const adx = Math.abs(dx);
    // 다리: 무릎을 굽히고, 앞발을 내밀고, 공중에서 접는다. 양옆으로 늘어진 망토는 다리를 따라가지 않는다
    const legW = smooth(235, 165, adx);
    const f = clamp((y - HIP) / (FOOT - HIP), 0, 1) * legW;
    let X = x;
    let Y = y;
    Y += (p.crouch + this.breath.squat) * (1 - f);
    X += Math.sign(dx) * smooth(0, 60, adx) * p.crouch * 0.34 * Math.sin(Math.PI * f);
    X += p.stepF * (0.42 * (1 - f) + (dx > 0 ? 1 : -0.35) * f * smooth(0, 40, adx));
    const fold = smooth(0.2, 1, f);
    Y -= p.tuck * fold * (dx > 0 ? 1 : 0.7);
    X -= p.tuck * fold * (dx > 0 ? 0.1 : 0.75);
    // 상체: 엉덩이를 축으로 위로 갈수록 휘어진다
    const w = smooth(590, 150, y);
    const a = (p.lean + this.breath.sway) * RAD * w;
    const hx = MID + p.stepF * 0.42;
    const hy = HIP + p.crouch + this.breath.squat;
    if (a) {
      const rx = X - hx;
      const ry = Y - hy;
      X = hx + rx * Math.cos(a) - ry * Math.sin(a);
      Y = hy + rx * Math.sin(a) + ry * Math.cos(a);
    }
    Y -= this.breath.chest * smooth(420, 120, y);
    // 반대쪽 팔 (몸 그림에 붙어 있어서 어깨를 축으로 그 언저리만 돌린다)
    const lw = smooth(250, 185, x) * smooth(105, 190, y) * smooth(455, 375, y);
    if (lw > 0 && p.armL) {
      const b = p.armL * RAD * lw;
      const qx = x - SHOULDER_L[0];
      const qy = y - SHOULDER_L[1];
      X += qx * Math.cos(b) - qy * Math.sin(b) - qx;
      Y += qx * Math.sin(b) + qy * Math.cos(b) - qy;
    }
    // 망토와 치마: 움직임보다 늦게 따라오고, 바람이 불면 부풀며 물결친다
    const cloth = smooth(230, 630, y) * smooth(60, 230, adx) * (1 - f * 0.9);
    const hem = smooth(250, 520, y) * smooth(575, 530, y);
    const t = this.t;
    const wave = Math.sin(t * 2.1 - y * 0.011 + dx * 0.004) * 5 + p.wind * Math.sin(t * 11 - y * 0.018) * 13;
    X += cloth * (this.cape.x + wave + Math.sign(dx) * p.wind * 62) + hem * this.cape.x * 0.22 * (1 - cloth);
    Y -= cloth * (p.wind * 74 + Math.abs(this.cape.x) * 0.28);
    Y -= hem * smooth(40, 200, adx) * p.wind * 16;
    out[0] = X;
    out[1] = Y;
  }

  // 팔 그림: 팔꿈치 아래를 따로 굽힌다
  armPoint(x, y, out) {
    const w = smooth(-36, 36, (x - ELBOW[0]) * 0.55 + (y - ELBOW[1]) * 0.83);
    const a = this.pose.elbow * RAD * w;
    const rx = x - ELBOW[0];
    const ry = y - ELBOW[1];
    out[0] = ELBOW[0] + rx * Math.cos(a) - ry * Math.sin(a);
    out[1] = ELBOW[1] + rx * Math.sin(a) + ry * Math.cos(a);
  }

  // 머리카락과 모자: 끝으로 갈수록 많이 휜다 (그림 좌표)
  hairPoint(name, x, y, out) {
    const { h, w } = this.grids[name];
    const c = RIO[name];
    const t = this.t;
    const { wind } = this.pose;
    out[0] = x;
    out[1] = y;
    if (name === 'back_hair') {
      const q = smooth(0.1, 1, y / h);
      const side = (x - c.pivotX) / w;
      const a = -(this.hair.x + Math.sin(t * 1.7 - (y / h) * 3) * 1.4) * RAD * q;
      const ry = y - c.pivotY;
      out[0] = x + -ry * Math.sin(a) + q * (Math.sign(side) * smooth(0, 0.25, Math.abs(side)) * wind * 120 + wind * Math.sin(t * 10 - (y / h) * 5 + side * 3) * 26);
      out[1] = y - q * q * (wind * 150 + Math.abs(this.hair.x) * 2.2);
    } else if (name === 'front_hair') {
      const q = smooth(0.45, 1, y / h);
      out[0] = x - q * (this.hair.x * 1.6 + Math.sin(t * 1.9 - 0.6) * 3) + q * wind * Math.sin(t * 9 + x * 0.01) * 10;
      out[1] = y - q * wind * 14;
    } else { // 모자: 챙은 머리에 붙어 있고 꼭대기만 늦게 따라온다
      const q = smooth(0.62, 0, y / h);
      const tip = smooth(0.55, 1, x / w) * smooth(0.75, 0.15, y / h);
      out[0] = x - q * this.hat.x * 5 - tip * this.hat.x * 3;
      out[1] = y + tip * (Math.sin(t * 1.8) * 5 + this.hat.v * 0.12);
    }
  }

  worldOf(name) {
    const c = RIO[name];
    const s = this.state[name];
    const at = [c.x, c.y];
    let turn = 0;
    if (c.parent === 'body') {
      this.bodyPoint(c.x, c.y, at);
      turn = (this.pose.lean + this.breath.sway) * smooth(590, 150, c.y);
    } else if (c.parent === 'arm') {
      this.armPoint(c.x, c.y, at);
      turn = this.pose.elbow;
    }
    const pm = c.parent === 'body' ? this.base : this.world[c.parent];
    const m = pm.translate(at[0] + s.dx, at[1] + s.dy).rotate(turn + s.rot)
      .scale(c.scale * s.sx, c.scale * s.sy).translate(-c.pivotX, -c.pivotY);
    this.world[name] = m;
    return m;
  }

  update(t, dt) {
    const S = this.state;
    const stance = RIO_STANCES[this.stance] || RIO_STANCES.idle;
    const p = this.stepPose(stance, dt);
    const tired = this.stance === 'tired' ? 1.7 : 1;
    const br = Math.sin((t / 3.6) * Math.PI * 2 * tired);
    this.breath = { chest: (4 + 4 * br) * (tired > 1 ? 1.6 : 1), squat: 3 - 3 * br, sway: 0.7 * Math.sin((t * 2 * Math.PI) / 5.3) };
    // 시선은 적 쪽(오른쪽)을 보며 천천히 두리번. 동작 중에는 적을 똑바로 본다
    const busy = this.action ? 1 : 0;
    const tx = busy ? 0.8 : 0.45 + 0.25 * Math.sin(t * 0.7);
    const ty = busy ? 0 : -0.05 + 0.2 * Math.sin(t * 0.53);
    const f = 1 - Math.exp(-dt * (busy ? 12 : 5));
    this.gaze.x += (tx - this.gaze.x) * f;
    this.gaze.y += (ty - this.gaze.y) * f;
    const mx = this.gaze.x;
    const my = this.gaze.y;
    S.head.rot = mx * 4 + p.head - p.lean * 0.55; // 몸이 기울어도 얼굴은 되도록 세운다
    S.head.dx = mx * 6;
    S.head.dy = my * 3;
    S.pupil.dx = mx * 13;
    S.pupil.dy = my * 8;
    S.front_hair.dx = mx * 12;
    S.front_hair.dy = my * 4.8;
    S.back_hair.dx = -mx * 6;
    S.back_hair.dy = -my * 2.4;
    S.arm.rot = 1.8 * Math.sin((t / 3.6) * Math.PI * 2 + 0.5) + p.arm;
    // 눈 깜빡임 (3~5초마다 0.15초). 맞았을 때와 쓰러졌을 때는 감는다
    const b = this.blink;
    if (b.start < 0 && t > b.next) b.start = t;
    let closed = 0;
    if (b.start >= 0) {
      const u = (t - b.start) / 0.15;
      if (u >= 1) { b.start = -1; b.next = t + 3 + Math.random() * 2; } else closed = Math.sin(u * Math.PI);
    }
    const name = this.action && this.action.name;
    if (name === 'hurt') closed = Math.max(closed, smooth(0.42, 0.26, t - this.action.start));
    if (this.stance === 'down' && !this.action) closed = 1;
    S.eyelid.alpha = Math.min(1, closed * 1.8);
    S.eyelid.sy = 0.35 + 0.65 * closed;

    // 몸이 움직인 만큼 머리카락, 모자, 망토가 뒤로 쏠린다
    this.base = new DOMMatrix().translate(this.view.x + p.dx, this.view.y + p.dy).scale(this.k).translate(-MID, -FOOT);
    const neck = [0, 0];
    this.bodyPoint(336, 40, neck);
    const nx = p.dx + neck[0] * this.k;
    const ny = p.dy + neck[1] * this.k;
    if (this.prev && dt > 0) {
      const vx = clamp((nx - this.prev.x) / dt, -1600, 1600);
      const vy = clamp((ny - this.prev.y) / dt, -900, 900);
      this.hair.step(clamp(vx * 0.03, -26, 26), dt);
      this.hat.step(clamp(vx * 0.011 + vy * 0.004, -11, 11), dt);
      this.cape.step(clamp(-vx * 0.13, -120, 120), dt);
    }
    this.prev = { x: nx, y: ny };
    this.at = { x: this.view.x + p.dx, y: this.view.y + p.dy };

    ['head', 'back_hair', 'pupil', 'eyelid', 'front_hair', 'hat_back', 'hat_front', 'arm'].forEach((n) => this.worldOf(n));
    this.swingLamp(p, dt);
    this.recordTrail();
  }

  // 등불: 손에 매달린 진자. 손이 움직이는 가속도로 흔들리고, 휘두를 때(aim)는 팔을 따라 뻗는다
  swingLamp(p, dt) {
    const L = this.lamp;
    const c = RIO.lantern;
    const at = [0, 0];
    this.armPoint(c.x, c.y, at);
    const m = this.world.arm;
    const px = m.a * at[0] + m.c * at[1] + m.e;
    const py = m.b * at[0] + m.d * at[1] + m.f;
    const armAng = Math.atan2(m.b, m.a) + p.elbow * RAD;
    if (L.x !== null && dt > 0) {
      const vx = (px - L.x) / dt;
      const vy = (py - L.y) / dt;
      const ax = clamp((vx - L.vx) / dt, -5200, 5200);
      const ay = clamp((vy - L.vy) / dt, -5200, 5200);
      L.vx = vx;
      L.vy = vy;
      const len = 44;
      const reach = armAng + 52 * RAD - Math.PI / 2 - 0.25; // 팔이 가리키는 쪽
      const n = Math.max(1, Math.ceil(dt / 0.004));
      const h = dt / n;
      for (let i = 0; i < n; i += 1) {
        let acc = -((1500 - ay * 0.35) / len) * Math.sin(L.a) + ((ax * 0.35) / len) * Math.cos(L.a) - 4.2 * L.v;
        acc += p.aim * (900 * (reach - L.a) - 45 * L.v);
        L.v = clamp(L.v + acc * h, -26, 26);
        L.a += L.v * h;
      }
      if (p.aim < 0.05) L.a = clamp(L.a, -1.5, 1.5);
    }
    L.x = px;
    L.y = py;
    this.state.lantern.rot = 0;
    this.world.lantern = new DOMMatrix().translate(px, py).rotate(L.a / RAD).scale(this.k * c.scale).translate(-c.pivotX, -c.pivotY);
    const g = this.world.lantern;
    this.lampAt.x = g.a * GLOW_AT.x + g.c * GLOW_AT.y + g.e;
    this.lampAt.y = g.b * GLOW_AT.x + g.d * GLOW_AT.y + g.f;
  }

  // 내려칠 때 등불이 지나간 자리에 빛 자국을 남긴다.
  // 한 프레임에 크게 돌기 때문에 어깨를 가운데로 한 각도로 사이를 메워 둥글게 만든다.
  recordTrail() {
    const a = this.action;
    const u = a ? this.t - a.start : -1;
    if (a && a.def.trail && u >= a.def.trail[0] && u <= a.def.trail[1]) {
      const at = [0, 0];
      this.bodyPoint(RIO.arm.x, RIO.arm.y, at);
      const cx = this.base.a * at[0] + this.base.e;
      const cy = this.base.d * at[1] + this.base.f;
      const tip = { x: this.lampAt.x * 1.5 - this.lamp.x * 0.5, y: this.lampAt.y * 1.5 - this.lamp.y * 0.5 };
      const last = this.trail[this.trail.length - 1];
      const now = { t: this.t, cx, cy, ang: Math.atan2(tip.y - cy, tip.x - cx), r: Math.hypot(tip.x - cx, tip.y - cy) };
      if (last) now.r = last.r + (now.r - last.r) * 0.35;
      const n = last ? 6 : 1;
      for (let i = 1; i <= n; i += 1) {
        const q = i / n;
        const mix = (k) => (last ? last[k] + (now[k] - last[k]) * q : now[k]);
        this.trail.push({ t: mix('t'), cx: mix('cx'), cy: mix('cy'), ang: mix('ang'), r: mix('r') });
      }
    }
    while (this.trail.length && this.t - this.trail[0].t > TRAIL) this.trail.shift();
  }

  drawTrail(gl, alpha) {
    const n = this.trail.length;
    for (let i = 1; i < n; i += 1) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      const fa = Math.max(0, 1 - (this.t - a.t) / TRAIL);
      const fb = Math.max(0, 1 - (this.t - b.t) / TRAIL);
      const p = (e, k, v, fade) => [e.cx + Math.cos(e.ang) * e.r * k, e.cy + Math.sin(e.ang) * e.r * k, 1, v, fade];
      gl.fxQuad([p(a, 1 - 0.42 * fa, -1, fa), p(b, 1 - 0.42 * fb, -1, fb), p(a, 1.04, 1, fa), p(b, 1.04, 1, fb)],
        [1, 0.8, 0.36, 0.85 * alpha], 5, 0.8);
    }
  }

  draw(gl, alpha) {
    const fl = this.flash();
    const q = [0, 0];
    for (const name of RIO_Z) {
      const img = this.images[name];
      const s = this.state[name];
      if (!img || s.alpha <= 0.001) continue;
      const m = this.world[name];
      const grid = this.grids[name];
      const bend = name === 'back_hair' || name === 'front_hair' || name === 'hat_front' || name === 'hat_back';
      const lift = clamp(-this.pose.arm / 140, 0, 1) * 20 * RAD; // 팔을 들면 어깨 망토도 따라 들린다
      if (name === 'body' || name === 'cape_front') {
        const b = this.base;
        grid.warp((x, y, out) => {
          this.bodyPoint(x, y, q);
          if (name === 'cape_front' && lift) {
            const a = -lift * smooth(70, 235, y);
            const rx = x - 430;
            const ry = y - 70;
            q[0] += rx * Math.cos(a) - ry * Math.sin(a) - rx;
            q[1] += rx * Math.sin(a) + ry * Math.cos(a) - ry;
          }
          out[0] = b.a * q[0] + b.e;
          out[1] = b.d * q[1] + b.f;
        });
      } else {
        grid.warp((x, y, out) => {
          if (bend) this.hairPoint(name, x, y, q);
          else if (name === 'arm') this.armPoint(x, y, q);
          else { q[0] = x; q[1] = y; }
          out[0] = m.a * q[0] + m.c * q[1] + m.e;
          out[1] = m.b * q[0] + m.d * q[1] + m.f;
        });
      }
      let eyes = null;
      if (name === 'pupil') { // 눈동자는 눈 모양 밖으로 나가지 않게
        EYES.forEach((e, i) => this.eyes.set([(e.x - s.dx) / grid.w, (e.y - s.dy) / grid.h, e.rx / grid.w, e.ry / grid.h], i * 4));
        eyes = this.eyes;
      }
      if (name === 'lantern') this.drawTrail(gl, alpha);
      gl.drawMesh(img, grid, s.alpha * alpha, fl, eyes);
    }
    // 등불 빛 번짐
    const { t } = this;
    const flick = 0.08 * Math.sin(t * 13.7) * Math.sin(t * 5.3) + 0.1 * Math.sin(t * 2.1);
    const boost = Math.max(-0.6, this.pose.glow);
    const r = GLOW_AT.r * RIO.lantern.scale * this.k * (1.25 + Math.max(0, boost) * 0.55);
    const a = clamp(0.62 * (0.8 + flick) + boost * 0.3, 0, 1) * alpha;
    gl.fxSprite(this.lampAt.x, this.lampAt.y, r, r, 0, [1, 0.78, 0.36, a], 0, 1);
    gl.fxSprite(this.lampAt.x, this.lampAt.y, r * 0.42, r * 0.42, 0, [1, 0.93, 0.7, a], 0, 1);
  }
}

// ------------------------------------------------------------------ 몬스터 리그
class MonsterActor extends LiveActor {
  constructor(scene, type, x, y, height) {
    const rig = MONSTER_RIGS[type];
    super(scene, x, y, height, foeActions(type), FOE_KEYS);
    this.type = type;
    this.rig = rig;
    this.images = {};
    this.grids = {};
    this.state = {};
    this.springs = {};
    rig.parts.forEach((p) => {
      const img = imageOf(scene, 'monsters', p.key);
      this.images[p.key] = img;
      this.state[p.key] = newState();
      if (img) this.grids[p.key] = new Grid(img.width, img.height, 14, 16);
      if (p.spring) this.springs[p.key] = { rot: new Spring(60, 6, 20), y: new Spring(60, 6, 40) };
    });
    this.ok = !!this.images[rig.parts[0].key];
    this.k = height / rig.h; // 그림 좌표 -> 게임 px
    this.width = rig.w * this.k;
    this.flex = FLEX[type];
    this.lag = new Spring(70, 7, 0.2); // 몸 위쪽이 늦게 따라오는 정도
    this.prev = null;
    this.charged = 0; // 힘을 모은 상태 (붉게 달아오르며 떤다)
    this.isCharged = false;
  }

  update(t, dt) {
    const { rig, state: S } = this;
    const p = this.stepPose({}, dt);
    const calm = this.action ? 0.35 : 1; // 동작 중에는 숨쉬기를 줄인다
    this.calm = (this.calm === undefined ? 1 : this.calm) + (calm - (this.calm === undefined ? 1 : this.calm)) * (1 - Math.exp(-dt * 10));
    for (const key in S) Object.assign(S[key], newState());
    rig.move(t, this.calm, S);
    this.charged += ((this.isCharged ? 1 : 0) - this.charged) * (1 - Math.exp(-dt * 5));
    const shiver = p.shiver + this.charged * 0.5;
    const root = S[rig.parts[0].key];
    this.at = {
      x: this.view.x + p.dx + Math.sin(t * 71) * shiver * 1.6,
      y: this.view.y + p.dy + root.dy * this.k,
      rot: (p.rot + root.rot) * RAD,
      sx: root.sx * (1 + p.sq * 0.6),
      sy: root.sy * (1 - p.sq),
    };
    const { x, y } = this.at;
    if (this.prev && dt > 0) {
      const vx = clamp((x - this.prev.x) / dt, -1500, 1500);
      const vy = clamp((y - this.prev.y) / dt, -1500, 1500);
      this.lag.step(clamp(-vx * 0.00011, -0.13, 0.13), dt);
      Object.values(this.springs).forEach((s) => {
        s.rot.step(clamp(-vx * 0.03, -16, 16), dt);
        s.y.step(clamp(-vy * 0.05, -30, 30), dt);
      });
    }
    this.prev = { x, y };
    this.bend = p.bend + this.lag.x;
  }

  draw(gl, alpha) {
    const { rig, at, k } = this;
    const [px, py] = rig.parts[0].pivot;
    const cs = Math.cos(at.rot);
    const sn = Math.sin(at.rot);
    const fl = this.flash();
    const o = [0, 0];
    rig.parts.forEach((part, i) => {
      const img = this.images[part.key];
      if (!img) return;
      const s = this.state[part.key];
      const spring = this.springs[part.key];
      const r = i === 0 ? 0 : (s.rot + (spring ? spring.rot.x : 0)) * RAD;
      const pc = Math.cos(r);
      const ps = Math.sin(r);
      this.grids[part.key].warp((x, y, out) => {
        let X = x;
        let Y = y;
        if (i > 0) { // 붙어 있는 부위: 자기 축에서 먼저 움직인다
          const qx = (x - part.pivot[0]) * s.sx;
          const qy = (y - part.pivot[1]) * s.sy;
          X = part.pivot[0] + s.dx + qx * pc - qy * ps;
          Y = part.pivot[1] + s.dy + (spring ? spring.y.x : 0) + qx * ps + qy * pc;
        }
        if (this.flex) {
          o[0] = 0;
          o[1] = 0;
          this.flex(X / rig.w, Y / rig.h, this.t, o);
          X += o[0] * rig.h;
          Y += o[1] * rig.h;
        }
        // 몸 전체: 발밑을 축으로 납작해지고, 위로 갈수록 휘고, 기운다
        const up = clamp((py - Y) / rig.h, 0, 1.2);
        const lx = ((X - px) * at.sx + this.bend * rig.h * up * up) * k;
        const ly = (Y - py) * at.sy * k + Math.abs(this.bend) * up * up * rig.h * 0.25 * k;
        out[0] = at.x + lx * cs - ly * sn;
        out[1] = at.y + lx * sn + ly * cs;
      });
      gl.drawMesh(img, this.grids[part.key], s.alpha * alpha, Math.max(fl, this.charged * (0.12 + 0.1 * Math.sin(this.t * 9))));
    });
    if (rig.glow) { // 도깨비불 빛 번짐
      const r = rig.glow[2] * k * (1 + 0.06 * Math.sin(this.t * 6.1)) * 1.6;
      gl.fxSprite(at.x + (rig.glow[0] - px) * k, at.y + (rig.glow[1] - py) * k * at.sy, r, r, 0, [1, 0.72, 0.3, 0.4 * alpha], 0, 1);
    }
    if (this.charged > 0.02) {
      const r = this.height * (0.75 + 0.06 * Math.sin(this.t * 9));
      gl.fxSprite(at.x, at.y - this.height * 0.45, r, r, 0, [1, 0.25, 0.12, 0.38 * this.charged * alpha], 0, 1);
    }
  }
}

// 그림이 다 없거나 WebGL2 를 못 쓰면 null 을 돌려준다 (그때는 한 장짜리 그림을 쓴다).
export function createRio(scene, x, y, height) {
  const a = new RioActor(scene, x, y, height);
  if (a.ok) a.start();
  return a.ok ? a : null;
}

export function createMonster(scene, type, x, y, height) {
  if (!MONSTER_RIGS[type]) return null;
  const a = new MonsterActor(scene, type, x, y, height);
  if (a.ok) a.start();
  return a.ok ? a : null;
}
