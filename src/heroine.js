// 전투용 고화질 리오: Live2D 처럼 부위별 레이어를 따로 움직이는 리그.
// 그림은 tools/art/make_heroine.py 가 만든 SVG (모두 600×900 같은 캔버스).
// 움직임: 숨쉬기, 고개 까딱임, 뒷머리 흔들림, 눈 깜빡임, 등불 흔들림과 불빛 일렁임.

import Phaser from 'phaser';

const W = 600;
const H = 900;
const FEET = { x: 300, y: 870 }; // 리그의 기준점 (발밑)
const NECK = { x: 300, y: 340 };
const HAIR = { x: 300, y: 200 };
const SHOULDER = { x: 380, y: 390 };
const HAND = { x: 414, y: 596 };

const LAYERS = ['glow', 'hair_back', 'body', 'arm_right', 'lantern', 'head', 'mouth',
  'eyes_open', 'eyes_closed', 'hair_front', 'hat'];

export function loadHeroine(scene) {
  LAYERS.forEach((k) => {
    if (!scene.textures.exists(`rio_${k}`)) {
      scene.load.svg(`rio_${k}`, `assets/heroine/${k}.svg`, { width: W, height: H });
    }
  });
}

// (x, y) 는 발밑 위치, scale 은 크기 (1 = 900px 높이)
export function createHeroine(scene, x, y, scale = 0.5) {
  // 게임은 pixelArt 모드라 기본이 '계단 현상' 필터. 일러스트는 부드럽게 보이도록 바꾼다.
  LAYERS.forEach((k) => scene.textures.get(`rio_${k}`).setFilter(Phaser.Textures.FilterMode.LINEAR));
  const root = scene.add.container(x, y).setScale(scale);
  const part = (key, pivot) => {
    const img = scene.add.image(pivot.x - FEET.x, pivot.y - FEET.y, `rio_${key}`)
      .setOrigin(pivot.x / W, pivot.y / H);
    root.add(img);
    return img;
  };

  const glow = part('glow', HAND).setBlendMode(Phaser.BlendModes.ADD);
  const hairBack = part('hair_back', HAIR);
  const body = part('body', FEET);
  const arm = part('arm_right', SHOULDER);
  const lantern = part('lantern', HAND);
  const head = ['head', 'mouth', 'eyes_open', 'eyes_closed', 'hair_front'].map((k) => part(k, NECK));
  const hat = part('hat', NECK);
  const eyesOpen = head[2];
  const eyesClosed = head[3].setVisible(false);

  const base = (img) => ({ x: img.x, y: img.y });
  const b = {
    hairBack: base(hairBack), arm: base(arm), lantern: base(lantern), glow: base(glow),
    head: base(head[0]), hat: base(hat),
  };

  // 눈 깜빡임: 2.5~5초마다, 가끔 두 번
  let nextBlink = 1500;
  let blinkUntil = 0;
  let doubleBlink = false;

  const t0 = scene.time.now;
  const update = (time) => {
    const t = (time - t0) / 1000;
    const wave = (period, phase = 0) => Math.sin((t / period) * Math.PI * 2 + phase);

    const breath = wave(3.2);
    body.setScale(1, 1 + 0.01 * breath);
    const lift = -0.01 * breath * (FEET.y - NECK.y); // 숨 들이쉴 때 어깨와 머리가 올라감

    const headAngle = 1.2 * wave(4.1, 0.6);
    head.forEach((img) => { img.y = b.head.y + lift; img.angle = headAngle; });
    hat.y = b.hat.y + lift;
    hat.angle = headAngle * 1.3 + 0.4 * wave(2.9, 1.7);

    hairBack.y = b.hairBack.y + lift;
    hairBack.angle = headAngle * 0.6 + 1.4 * wave(2.7, 1.0);

    arm.y = b.arm.y + lift * 0.8;
    arm.angle = 0.8 * wave(3.2, 0.4);
    const swing = 5 * wave(2.3);
    lantern.y = b.lantern.y + lift * 0.8;
    lantern.angle = swing;
    glow.y = lantern.y;
    glow.angle = swing;
    const flicker = 0.08 * Math.sin(t * 13.7) * Math.sin(t * 5.3);
    glow.setAlpha(0.75 + 0.15 * wave(1.7) + flicker);
    glow.setScale(1 + 0.04 * wave(1.7) + flicker * 0.3);

    if (time - t0 > nextBlink) {
      blinkUntil = time - t0 + 110;
      if (doubleBlink) {
        nextBlink = time - t0 + 220;
        doubleBlink = false;
      } else {
        nextBlink = time - t0 + Phaser.Math.Between(2500, 5000);
        doubleBlink = Math.random() < 0.25;
      }
    }
    const closed = time - t0 < blinkUntil;
    eyesOpen.setVisible(!closed);
    eyesClosed.setVisible(closed);
  };

  scene.events.on('update', update);
  root.once('destroy', () => scene.events.off('update', update));
  return root;
}
