// 전투용 고화질 캐릭터 (Live2D 처럼 부위별 그림을 따로 움직이는 리그).
// live2d-test/index.html, monsters.html 의 리그를 게임으로 옮긴 것이다.
// 파츠 그림: public/assets/live2d/{rio,monsters}/*.webp (tools/art/export_live2d.py 가 만듦)
//
// 리그는 게임 캔버스 위에 겹친 Canvas2D 층에 실제 화면 해상도로 그린다 (아래 Overlay 참고).


import { VIEW_W, RES } from './view.js';

// ------------------------------------------------------------------ 리오
// 각 파츠: parent 의 이미지 좌표 (x, y) 에 자신의 pivot 을 붙인다. (index.html 의 CONFIG 와 같음)
const RIO = {
  body:       { parent: null,   x: 0,   y: 0,   pivotX: 333, pivotY: 1040, scale: 1 },
  head:       { parent: 'body', x: 336, y: 40,  pivotX: 415, pivotY: 880,  scale: 0.34 },
  back_hair:  { parent: 'head', x: 412, y: 30,  pivotX: 463, pivotY: 20,   scale: 1.02, sway: 1.0 },
  pupil:      { parent: 'head', x: 0,   y: 0,   pivotX: 0,   pivotY: 0,    scale: 1 },
  eyelid:     { parent: 'head', x: 417, y: 455, pivotX: 417, pivotY: 455,  scale: 1 },
  front_hair: { parent: 'head', x: 0,   y: 0,   pivotX: 0,   pivotY: 0,    scale: 1 },
  hat_back:   { parent: 'head', x: 412, y: 215, pivotX: 506, pivotY: 560,  scale: 1.05 },
  hat_front:  { parent: 'head', x: 412, y: 215, pivotX: 506, pivotY: 560,  scale: 1.05, sway: 1.0 },
  arm:        { parent: 'body', x: 420, y: 120, pivotX: 420, pivotY: 120,  scale: 1 },
  lantern:    { parent: 'arm',  x: 628, y: 392, pivotX: 195, pivotY: 12,   scale: 0.34, sway: 6.0 },
};
const RIO_Z = ['back_hair', 'hat_back', 'body', 'head', 'pupil', 'eyelid', 'front_hair', 'hat_front', 'arm', 'lantern'];
const RIO_HEIGHT = 1420; // 발끝부터 모자 꼭대기까지 (리그 좌표)
const EYES = [{ x: 297, y: 516, rx: 58, ry: 47 }, { x: 537, y: 516, rx: 58, ry: 47 }];
const GLOW_AT = { x: 195, y: 560, r: 520 };

// ------------------------------------------------------------------ 몬스터 (monsters.html 과 같음)
// 파츠는 같은 크기 캔버스라 0,0 에 겹친다. pivot 은 회전/늘림 기준, spring 은 늦게 따라 출렁임.
// 한 장짜리 그림 몬스터용 움직임
const MOTIONS = {
  squat(t, m, p) { const s = Math.sin(t * 2.4); p.sx = 1 + 0.035 * s * m; p.sy = 1 - 0.04 * s * m; },
  flutter(t, m, p) { p.dy = (-24 - 14 * Math.sin(t * 2.2)) * m; p.sx = 1 + 0.06 * Math.sin(t * 11) * m; p.rot = 3 * Math.sin(t * 1.7) * m; },
  stand(t, m, p) { p.sy = 1 + 0.015 * Math.sin(t * 1.6) * m; p.rot = 1.2 * Math.sin(t * 0.9) * m; },
  stomp(t, m, p) { p.rot = 3 * Math.sin(t * 2.4) * m; p.dy = -Math.abs(Math.sin(t * 2.4)) * 10 * m; },
  float(t, m, p) { p.dy = (-30 - 18 * Math.sin(t * 1.5)) * m; p.rot = 2.5 * Math.sin(t * 1.1) * m; p.sy = 1 + 0.03 * Math.sin(t * 3.1) * m; },
  sway(t, m, p) { p.rot = 1.6 * Math.sin(t * 0.8) * m; p.sy = 1 + 0.01 * Math.sin(t * 1.3) * m; },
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

const newState = () => ({ dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1,
  phi: 0, vphi: 0, by: 0, vby: 0, prev: null, vel: { x: 0, y: 0 }, angPrev: 0, angVel: 0 });
const angleOf = (m) => Math.atan2(m.b, m.a) * 180 / Math.PI;

// 행동 연출: 0→1 로 진행하며 모양을 정하는 짧은 애니메이션
const ACTIONS = {
  // 앞으로 튀어 나갔다 돌아오기 (dir: 1 = 오른쪽)
  attack: { time: 0.45, fn: (u, dir) => ({ dx: dir * 70 * Math.sin(u * Math.PI) * (u < 0.35 ? u / 0.35 : 1), rot: dir * 6 * Math.sin(u * Math.PI), sq: 0.06 * Math.sin(u * Math.PI * 2) }) },
  // 맞으면 뒤로 밀리고 하얗게 번쩍
  hurt: { time: 0.45, flash: 0.25, fn: (u, dir) => ({ dx: -dir * 45 * Math.sin(u * Math.PI) * Math.exp(-u * 1.5), rot: -dir * 5 * Math.sin(u * Math.PI * 2), sq: 0 }) },
  // 마법: 살짝 웅크렸다 펴기
  cast: { time: 0.6, fn: (u) => ({ dx: 0, rot: 0, sq: -0.05 * Math.sin(u * Math.PI), dy: -16 * Math.sin(u * Math.PI) }) },
};

// ------------------------------------------------------------------ 고해상도 그리기 층
// Phaser 화면은 960x640 으로 그린 뒤 창 크기에 맞게 늘려서, 고화질 그림도 같이 뭉개진다.
// 그래서 리그는 게임 캔버스 위에 겹친 별도 캔버스에 '실제 화면 픽셀' 해상도로 그린다.
// (전투 장면 하나에 하나. 장면이 끝나면 지운다.)
class Overlay {
  constructor(scene) {
    this.scene = scene;
    this.actors = [];
    this.cv = document.createElement('canvas');
    Object.assign(this.cv.style, { position: 'fixed', left: '0px', top: '0px', pointerEvents: 'none', zIndex: 5 });
    document.body.appendChild(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.onUpdate = (_time, delta) => this.tick(Math.min(0.05, delta / 1000));
    scene.events.on('update', this.onUpdate);
    scene.events.once('shutdown', () => this.destroy());
  }

  tick(dt) {
    const game = this.scene.game.canvas;
    const r = game.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(r.width * dpr);
    const h = Math.round(r.height * dpr);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    Object.assign(this.cv.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // 게임 좌표 -> 화면 픽셀. 카메라 흔들림도 같이 따라간다.
    const f = w / VIEW_W;
    const shake = this.scene.cameras.main.shakeEffect;
    const ox = shake && shake.isRunning ? -(shake._offsetX || 0) / RES : 0;
    const oy = shake && shake.isRunning ? -(shake._offsetY || 0) / RES : 0;
    const F = new DOMMatrix().scale(f, f).translate(ox, oy);
    for (const a of this.actors) {
      a.t += dt;
      a.update(a.t, dt);
      if (a.view.alpha <= 0.001) continue;
      ctx.globalAlpha = 1;
      a.draw(ctx, a.t, F.translate(a.view.x, a.view.y), a.view.alpha);
    }
    ctx.globalAlpha = 1;
  }

  destroy() {
    if (!this.scene) return;
    this.scene.events.off('update', this.onUpdate);
    this.cv.remove();
    this.scene = null;
  }
}

function overlayOf(scene) {
  if (!scene.__l2dOverlay || !scene.__l2dOverlay.scene) {
    scene.__l2dOverlay = new Overlay(scene);
  }
  return scene.__l2dOverlay;
}

// ------------------------------------------------------------------ 공통 화면 객체
// view: 발밑 위치 (게임 좌표)와 투명도. Phaser 트윈 대상으로 써도 된다.
// height: 화면에서의 키 (게임 px). face: 1 = 오른쪽을 봄
class LiveActor {
  constructor(scene, x, y, height, face) {
    this.overlay = overlayOf(scene);
    this.face = face;
    this.height = height;
    this.view = { x, y, alpha: 1 };
    this.t = 0;
    this.action = null;
    this.flashT = -10;
  }

  start() { this.overlay.actors.push(this); }

  play(name) {
    this.action = { name, start: this.t };
    if (ACTIONS[name].flash) this.flashT = this.t;
  }

  flash() { return Math.max(0, 1 - (this.t - this.flashT) / 0.25); }

  actionPose() {
    if (!this.action) return { dx: 0, dy: 0, rot: 0, sq: 0 };
    const a = ACTIONS[this.action.name];
    const u = (this.t - this.action.start) / a.time;
    if (u >= 1) { this.action = null; return { dx: 0, dy: 0, rot: 0, sq: 0 }; }
    return { dy: 0, ...a.fn(u, this.face) };
  }

  // 그림 한 장 그리기. 맞았을 때는 같은 그림을 '더하기'로 한 번 더 그려 하얗게 번쩍인다.
  drawImg(ctx, img, alpha, fl) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, 0, 0);
    if (fl > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * fl * 0.6;
      ctx.drawImage(img, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  destroy() {
    const list = this.overlay.actors;
    const i = list.indexOf(this);
    if (i >= 0) list.splice(i, 1);
  }
}

// ------------------------------------------------------------------ 리오 리그
class RioActor extends LiveActor {
  constructor(scene, x, y, height) {
    super(scene, x, y, height, 1);
    this.images = {};
    Object.keys(RIO).forEach((n) => { this.images[n] = imageOf(scene, 'rio', n); });
    this.ok = !!(this.images.body && this.images.head);
    this.state = {};
    Object.keys(RIO).forEach((n) => { this.state[n] = newState(); });
    this.gaze = { x: 0.5, y: 0 };
    this.blink = { next: 1.5 + Math.random() * 2, start: -1 };
    this.glowBoost = 0;
    this.world = {};
    this.k = height / RIO_HEIGHT; // 리그 좌표 -> 게임 px
  }

  play(name) {
    super.play(name);
    if (name === 'cast') this.glowBoost = 1;
  }

  computeWorld(base) {
    const done = {};
    const calc = (name) => {
      if (done[name]) return this.world[name];
      const c = RIO[name];
      const s = this.state[name];
      const m = (c.parent ? calc(c.parent) : base).translate(c.x + s.dx, c.y + s.dy)
        .rotate(s.rot + s.phi).scale(c.scale * s.sx, c.scale * s.sy).translate(-c.pivotX, -c.pivotY);
      this.world[name] = m;
      done[name] = true;
      return m;
    };
    Object.keys(RIO).forEach(calc);
  }

  update(t, dt) {
    const S = this.state;
    const pose = this.actionPose();
    // 시선은 적 쪽(오른쪽)을 보며 천천히 두리번
    const tx = 0.45 + 0.25 * Math.sin(t * 0.7);
    const ty = -0.05 + 0.2 * Math.sin(t * 0.53);
    const f = 1 - Math.exp(-dt * 5);
    this.gaze.x += (tx - this.gaze.x) * f;
    this.gaze.y += (ty - this.gaze.y) * f;
    const mx = this.gaze.x;
    const my = this.gaze.y;
    const br = Math.sin((t / 3.6) * Math.PI * 2);
    S.body.dx = pose.dx / this.k;
    S.body.dy = -6 * (br * 0.5 + 0.5) + (pose.dy || 0) / this.k;
    S.body.sy = 1 + 0.008 * br - pose.sq;
    S.body.sx = 1 + pose.sq * 0.6;
    S.body.rot = 0.5 * Math.sin(t * 2 * Math.PI / 5.3) + pose.rot;
    S.head.rot = mx * 4;
    S.head.dx = mx * 6;
    S.head.dy = my * 3;
    S.pupil.dx = mx * 13;
    S.pupil.dy = my * 8;
    S.front_hair.dx = mx * 12;
    S.front_hair.dy = my * 4.8;
    S.back_hair.dx = -mx * 6;
    S.back_hair.dy = -my * 2.4;
    // 공격할 때 등불 든 팔을 앞으로 휘두름
    const swing = this.action && this.action.name === 'attack'
      ? -35 * Math.sin(((t - this.action.start) / ACTIONS.attack.time) * Math.PI) : 0;
    S.arm.rot = 1.8 * Math.sin((t / 3.6) * Math.PI * 2 + 0.5) + swing;
    // 눈 깜빡임 (3~5초마다 0.15초)
    const b = this.blink;
    if (b.start < 0 && t > b.next) b.start = t;
    let closed = 0;
    if (b.start >= 0) {
      const u = (t - b.start) / 0.15;
      if (u >= 1) { b.start = -1; b.next = t + 3 + Math.random() * 2; } else closed = Math.sin(u * Math.PI);
    }
    if (this.t - this.flashT < 0.3) closed = Math.max(closed, 1 - (this.t - this.flashT) / 0.3);
    S.eyelid.alpha = Math.min(1, closed * 1.8);
    S.eyelid.sy = 0.35 + 0.65 * closed;

    const base = new DOMMatrix().scale(this.k, this.k); // 발밑 기준
    this.computeWorld(base);
    // 진자 물리: 부모가 움직이면 늦게 따라오며 흔들림
    for (const name of ['back_hair', 'hat_front', 'lantern']) {
      const c = RIO[name];
      const s = S[name];
      const pm = this.world[c.parent];
      const q = pm.transformPoint(new DOMPoint(c.x + s.dx, c.y + s.dy));
      const pAng = angleOf(pm);
      if (s.prev && dt > 0) {
        const vx = (q.x - s.prev.x) / dt;
        const ax = (vx - s.vel.x) / dt;
        s.vel.x += (vx - s.vel.x) * 0.5;
        const angVel = (pAng - s.angPrev) / dt;
        const angAcc = (angVel - s.angVel) / dt;
        s.angVel += (angVel - s.angVel) * 0.5;
        const L = name === 'lantern' ? 1 : 1.6;
        const force = (-ax / this.k) * 0.08 / L - angAcc * 0.5;
        const acc = -40 * s.phi - 5 * s.vphi + force * c.sway;
        s.vphi += Math.max(-4000, Math.min(4000, acc)) * dt;
        s.phi = Math.max(-25, Math.min(25, s.phi + s.vphi * dt));
      }
      s.prev = { x: q.x, y: q.y };
      s.angPrev = pAng;
    }
    S.hat_back.phi = S.hat_front.phi;
    // 등불은 아래로 늘어지도록 부모 기울기를 상쇄 (휘두를 때는 같이 돌아감)
    S.lantern.rot = -(S.arm.rot - swing + S.body.rot);
    this.computeWorld(base);
    this.glowBoost = Math.max(0, this.glowBoost - dt * 1.5);
  }

  draw(ctx, t, M, alpha) {
    const fl = this.flash();
    for (const name of RIO_Z) {
      const img = this.images[name];
      const s = this.state[name];
      if (!img || s.alpha <= 0.001) continue;
      ctx.save();
      ctx.setTransform(M.multiply(this.world[name]));
      if (name === 'pupil') {
        ctx.beginPath();
        for (const e of EYES) ctx.ellipse(e.x - s.dx, e.y - s.dy, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.clip();
      }
      this.drawImg(ctx, img, s.alpha * alpha, fl);
      ctx.restore();
      if (name === 'lantern') this.drawGlow(ctx, t, M, alpha);
    }
  }

  drawGlow(ctx, t, M, alpha) {
    const p = this.world.lantern.transformPoint(new DOMPoint(GLOW_AT.x, GLOW_AT.y));
    const r = GLOW_AT.r * RIO.lantern.scale * this.k * (1 + this.glowBoost * 0.8);
    const flicker = 0.08 * Math.sin(t * 13.7) * Math.sin(t * 5.3) + 0.1 * Math.sin(t * 2.1);
    const a = Math.max(0, 0.8 * (0.7 + flicker) + this.glowBoost * 0.6) * alpha;
    ctx.save();
    ctx.setTransform(M);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, `rgba(255,236,160,${0.55 * a})`);
    g.addColorStop(0.3, `rgba(255,200,90,${0.28 * a})`);
    g.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ------------------------------------------------------------------ 몬스터 리그
class MonsterActor extends LiveActor {
  constructor(scene, type, x, y, height) {
    const rig = MONSTER_RIGS[type];
    super(scene, x, y, height, -1);
    this.rig = rig;
    this.images = {};
    rig.parts.forEach((p) => { this.images[p.key] = imageOf(scene, 'monsters', p.key); });
    this.ok = !!this.images[rig.parts[0].key];
    this.state = {};
    rig.parts.forEach((p) => { this.state[p.key] = newState(); });
    this.k = height / rig.h; // 그림 좌표 -> 게임 px
    this.world = {};
  }

  update(t, dt) {
    const { rig, state: S } = this;
    for (const key in S) Object.assign(S[key], { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1, alpha: 1 });
    rig.move(t, 1, S);
    const pose = this.actionPose();
    const root = S[rig.parts[0].key];
    const toImg = 1 / this.k;
    root.dx += pose.dx * toImg;
    root.dy += (pose.dy || 0) * toImg;
    root.rot += pose.rot;
    root.sy *= 1 - pose.sq;
    root.sx *= 1 + pose.sq * 0.6;
    const p0 = rig.parts[0].pivot;
    const base = new DOMMatrix().scale(this.k, this.k).translate(-p0[0], -p0[1]); // 발밑 기준
    for (const p of rig.parts) {
      const parent = p.parent ? this.world[p.parent] : base;
      const s = S[p.key];
      if (p.spring && dt > 0) {
        const q = parent.transformPoint(new DOMPoint(p.pivot[0], p.pivot[1]));
        if (s.prev) {
          const vx = (q.x - s.prev.x) / dt;
          const vy = (q.y - s.prev.y) / dt;
          const ax = (vx - s.vel.x) / dt;
          const ay = (vy - s.vel.y) / dt;
          s.vel.x += (vx - s.vel.x) * 0.5;
          s.vel.y += (vy - s.vel.y) * 0.5;
          const g = p.spring / this.k;
          const accR = -60 * s.phi - 6 * s.vphi - ax * 0.02 * g;
          const accY = -60 * s.by - 6 * s.vby - ay * 0.03 * g;
          s.vphi += Math.max(-3000, Math.min(3000, accR)) * dt;
          s.phi = Math.max(-20, Math.min(20, s.phi + s.vphi * dt));
          s.vby += Math.max(-3000, Math.min(3000, accY)) * dt;
          s.by = Math.max(-40, Math.min(40, s.by + s.vby * dt));
        }
        s.prev = { x: q.x, y: q.y };
      }
      this.world[p.key] = parent.translate(p.pivot[0] + s.dx, p.pivot[1] + s.dy + s.by)
        .rotate(s.rot + s.phi).scale(s.sx, s.sy).translate(-p.pivot[0], -p.pivot[1]);
    }
  }

  draw(ctx, t, M, alpha) {
    const { rig } = this;
    const fl = this.flash();
    for (const p of rig.parts) {
      const img = this.images[p.key];
      if (!img) continue;
      ctx.setTransform(M.multiply(this.world[p.key]));
      this.drawImg(ctx, img, this.state[p.key].alpha * alpha, fl);
    }
    ctx.globalAlpha = 1;
    const root = rig.parts[0].key;
    if (rig.glow && this.images[root]) { // 도깨비불 빛 번짐
      const g0 = this.world[root].transformPoint(new DOMPoint(rig.glow[0], rig.glow[1]));
      const r = rig.glow[2] * this.k * (1 + 0.06 * Math.sin(t * 6.1)) * 1.6;
      ctx.setTransform(M);
      ctx.globalAlpha = alpha;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(g0.x, g0.y, 0, g0.x, g0.y, r);
      g.addColorStop(0, 'rgba(255,220,120,0.35)');
      g.addColorStop(0.4, 'rgba(255,170,60,0.15)');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(g0.x, g0.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }
}

// 그림이 다 없으면 null 을 돌려준다 (그때는 예전 픽셀 그림을 쓴다).
export function createRio(scene, x, y, height) {
  const a = new RioActor(scene, x, y, height);
  if (!a.ok) return null;
  a.start();
  return a;
}

export function createMonster(scene, type, x, y, height) {
  if (!MONSTER_RIGS[type]) return null;
  const a = new MonsterActor(scene, type, x, y, height);
  if (!a.ok) return null;
  a.start();
  return a;
}
