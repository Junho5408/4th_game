import Phaser from 'phaser';
import { artScale } from '../sprites.js';
import { dim, panel, textStyle } from '../ui.js';

// 수련 미니게임 6종. 결과는 배율 1.0~3.0 으로 돌려준다.
//  chop: 움직이는 바늘을 초록 구간에서 멈추기 (3번)
//  firefly: 8초 동안 반딧불을 클릭해서 잡기
//  meditate: 꾹 눌러 등불을 키우고, 표시된 높이에서 손을 떼기 (3번)
//  read: 빛나는 글자 순서를 외워 그대로 누르기 (3, 4, 5개)
//  listen: 바스락거린 덤불을 재빨리 고르기 (6번)
//  offer: 바구니로 떨어지는 공물을 받고 돌멩이는 피하기 (10초)
export class MinigameScene extends Phaser.Scene {
  constructor() { super('Minigame'); }

  init(data) {
    this.kind = data.kind;
    this.onDone = data.onDone;
    this.finished = false;
  }

  // 입력 리스너는 장면을 다시 열어도 남으므로 기록해 두고 끝날 때 뗀다
  key(ev, fn) { this.input.keyboard.on(ev, fn); this.bound.push([this.input.keyboard, ev, fn]); }

  ptr(ev, fn) { this.input.on(ev, fn); this.bound.push([this.input, ev, fn]); }

  create() {
    this.bound = [];
    // 씬 이벤트 리스너는 재시작해도 남으므로 종료 때 정리한다
    this.events.once('shutdown', () => {
      this.events.off('update');
      this.bound.forEach(([em, ev, fn]) => em.off(ev, fn));
      this.bound = [];
    });
    dim(this);
    panel(this, 120, 80, 720, 480);
    this[this.kind]();
  }

  done(mult) {
    if (this.finished) return;
    this.finished = true;
    this.time.delayedCall(700, () => {
      this.scene.stop();
      this.onDone(mult);
    });
  }

  chop() {
    this.add.text(480, 120, '장작 패기', textStyle(26, '#f3c75f')).setOrigin(0.5);
    this.add.text(480, 160, '바늘이 초록 구간에 왔을 때 Space 또는 클릭! (3번)', textStyle(16)).setOrigin(0.5);
    const x0 = 200;
    const w = 560;
    const y = 320;
    this.add.rectangle(x0, y, w, 36, 0x3b302a).setOrigin(0, 0.5).setStrokeStyle(2, 0x8a7350);
    const zone = this.add.rectangle(0, y, 70, 36, 0x6fae4f).setOrigin(0, 0.5);
    const needle = this.add.rectangle(x0, y, 6, 60, 0xf3c75f);
    const result = this.add.text(480, 400, '', textStyle(20)).setOrigin(0.5);
    let tries = 0;
    let hits = 0;
    let speed = 420;
    const placeZone = () => zone.setX(x0 + Phaser.Math.Between(60, w - 130));
    placeZone();
    let dir = 1;
    this.events.on('update', (_t, dt) => {
      if (this.finished || tries >= 3) return;
      needle.x += dir * speed * (dt / 1000);
      if (needle.x > x0 + w) { needle.x = x0 + w; dir = -1; }
      if (needle.x < x0) { needle.x = x0; dir = 1; }
    });
    const hit = () => {
      if (tries >= 3) return;
      tries += 1;
      const ok = needle.x >= zone.x && needle.x <= zone.x + zone.width;
      if (ok) hits += 1;
      result.setText(`${ok ? '쩍! 성공' : '빗나감'}  (${hits}/${tries})`);
      speed += 120;
      placeZone();
      if (tries >= 3) {
        const mult = 1 + hits * (2 / 3);
        result.setText(`결과: ${hits}/3 성공, 효과 x${mult.toFixed(1)}`);
        this.done(mult);
      }
    };
    this.key('keydown-SPACE', hit);
    this.ptr('pointerdown', hit);
  }

  firefly() {
    this.add.text(480, 120, '반딧불 잡기', textStyle(26, '#f3c75f')).setOrigin(0.5);
    this.add.text(480, 160, '8초 안에 반딧불을 클릭해서 잡으세요', textStyle(16)).setOrigin(0.5);
    const info = this.add.text(480, 520, '', textStyle(18)).setOrigin(0.5);
    let caught = 0;
    let left = 8;
    const spawn = () => {
      if (this.finished || left <= 0) return;
      const f = this.add.image(Phaser.Math.Between(170, 790), Phaser.Math.Between(200, 480), 'dust')
        .setScale(1.6 * artScale('dust')).setInteractive({ useHandCursor: true });
      f.on('pointerdown', () => { caught += 1; f.destroy(); });
      this.tweens.add({
        targets: f, x: f.x + Phaser.Math.Between(-80, 80), y: f.y + Phaser.Math.Between(-60, 60),
        duration: 900, onComplete: () => f.destroy(),
      });
    };
    this.time.addEvent({ delay: 380, loop: true, callback: spawn });
    this.time.addEvent({
      delay: 1000, repeat: 7, callback: () => {
        left -= 1;
        if (left <= 0) {
          const mult = 1 + Math.min(2, caught / 5);
          info.setText(`${caught}마리 잡음, 효과 x${mult.toFixed(1)}`);
          this.done(mult);
        }
      },
    });
    this.events.on('update', () => {
      if (!this.finished) info.setText(`잡은 반딧불 ${caught}   남은 시간 ${left}초`);
    });
  }

  meditate() {
    this.add.text(480, 120, '등불 명상', textStyle(26, '#f3c75f')).setOrigin(0.5);
    this.add.text(480, 160, 'Space 나 마우스를 꾹 눌러 불꽃을 키우고, 금빛 선에서 손을 떼세요 (3번)', textStyle(16)).setOrigin(0.5);
    const x = 480;
    const bottom = 470;
    const hMax = 260;
    this.add.rectangle(x, bottom, 70, hMax, 0x2a211b).setOrigin(0.5, 1).setStrokeStyle(2, 0x8a7350);
    const flame = this.add.rectangle(x, bottom, 56, 0, 0xffa040).setOrigin(0.5, 1);
    const core = this.add.rectangle(x, bottom, 24, 0, 0xfff1a0).setOrigin(0.5, 1);
    const mark = this.add.rectangle(x, 0, 110, 4, 0xf3c75f);
    const band = this.add.rectangle(x, 0, 90, 0, 0xf3c75f, 0.2);
    const result = this.add.text(480, 520, '', textStyle(18)).setOrigin(0.5);
    let round = 0;
    let score = 0;
    let level = 0;
    let holding = false;
    let target = 0;
    const setTarget = () => {
      target = Phaser.Math.Between(35, 92) / 100;
      mark.setY(bottom - target * hMax);
      band.setY(bottom - target * hMax).setSize(90, hMax * 0.1).setOrigin(0.5);
      level = 0;
    };
    setTarget();
    const release = () => {
      if (!holding || round >= 3) return;
      holding = false;
      round += 1;
      const diff = Math.abs(level - target);
      const pts = level > 1 ? 0 : diff < 0.03 ? 1 : diff < 0.07 ? 0.6 : diff < 0.12 ? 0.3 : 0;
      score += pts;
      result.setText(`${pts >= 1 ? '완벽해요!' : pts > 0 ? '좋아요' : '흐트러졌어요'}  (${round}/3)`);
      if (round >= 3) {
        const mult = 1 + (score / 3) * 2;
        result.setText(`결과: 집중 ${Math.round((score / 3) * 100)}%, 효과 x${mult.toFixed(1)}`);
        this.done(mult);
      } else {
        this.time.delayedCall(500, setTarget);
      }
    };
    this.key('keydown-SPACE', () => { if (!this.finished) holding = true; });
    this.key('keyup-SPACE', release);
    this.ptr('pointerdown', () => { if (!this.finished) holding = true; });
    this.ptr('pointerup', release);
    this.events.on('update', (_t, dt) => {
      if (holding) level += (0.25 + level * 0.9) * (dt / 1000);
      if (level > 1.05) release();
      const h = Math.min(1, level) * hMax;
      flame.height = h;
      core.height = h * 0.7;
      flame.setFillStyle(level > 1 ? 0x8a3020 : 0xffa040);
    });
  }

  read() {
    this.add.text(480, 120, '고서 읽기', textStyle(26, '#f3c75f')).setOrigin(0.5);
    const info = this.add.text(480, 160, '빛나는 글자의 순서를 기억했다가 그대로 누르세요', textStyle(16)).setOrigin(0.5);
    const glyphs = ['ㄱ', 'ㄹ', 'ㅁ', 'ㅅ', 'ㅇ', 'ㅎ'];
    const colors = [0xd8704a, 0x6fae4f, 0x4c8bd0, 0xc9a040, 0x9a6ad0, 0x4ab0a0];
    const keys = glyphs.map((g, i) => {
      const x = 270 + (i % 3) * 210;
      const y = 270 + Math.floor(i / 3) * 140;
      const r = this.add.rectangle(x, y, 150, 110, colors[i], 0.35).setStrokeStyle(3, colors[i]);
      const t = this.add.text(x, y, g, textStyle(36, '#f4ead5')).setOrigin(0.5);
      r.setInteractive({ useHandCursor: true }).on('pointerdown', () => press(i));
      return { r, t };
    });
    const flash = (i, ms = 380) => {
      keys[i].r.setFillStyle(colors[i], 1);
      this.time.delayedCall(ms, () => keys[i].r.setFillStyle(colors[i], 0.35));
    };
    let lens = [3, 4, 5];
    let round = 0;
    let seq = [];
    let pos = 0;
    let input = false;
    let ok = 0;
    const play = () => {
      if (round >= lens.length) {
        const mult = 1 + (ok / lens.length) * 2;
        info.setText(`${ok}/${lens.length}권 해독, 효과 x${mult.toFixed(1)}`);
        this.done(mult);
        return;
      }
      seq = Array.from({ length: lens[round] }, () => Phaser.Math.Between(0, 5));
      pos = 0;
      input = false;
      info.setText(`잘 보세요... (${round + 1}/${lens.length})`);
      seq.forEach((k, j) => this.time.delayedCall(500 + j * 600, () => flash(k)));
      this.time.delayedCall(500 + seq.length * 600, () => { input = true; info.setText('이제 순서대로 누르세요'); });
    };
    const press = (i) => {
      if (!input || this.finished) return;
      flash(i, 150);
      if (seq[pos] !== i) {
        input = false;
        info.setText('틀렸어요!');
        round += 1;
        this.time.delayedCall(700, play);
        return;
      }
      pos += 1;
      if (pos >= seq.length) {
        input = false;
        ok += 1;
        info.setText('해독 성공!');
        round += 1;
        this.time.delayedCall(700, play);
      }
    };
    lens = lens.slice();
    play();
  }

  listen() {
    this.add.text(480, 120, '숲 소리 듣기', textStyle(26, '#f3c75f')).setOrigin(0.5);
    const info = this.add.text(480, 160, '바스락거린 덤불을 재빨리 클릭하세요 (방향키도 돼요)', textStyle(16)).setOrigin(0.5);
    const spots = [[480, 240], [300, 350], [660, 350], [480, 460]];
    const keyNames = ['UP', 'LEFT', 'RIGHT', 'DOWN'];
    const bushTex = this.textures.exists('deco_bush') ? 'deco_bush' : null;
    const bushes = spots.map(([x, y], i) => {
      const b = bushTex
        ? this.add.image(x, y, bushTex).setScale(artScale(bushTex) * 1.6)
        : this.add.circle(x, y, 40, 0x3a7034);
      b.setInteractive({ useHandCursor: true }).on('pointerdown', () => pick(i));
      return b;
    });
    let round = 0;
    let hits = 0;
    let cur = -1;
    let window = 1300;
    let timer = null;
    const next = () => {
      if (round >= 6) {
        const mult = 1 + (hits / 6) * 2;
        info.setText(`${hits}/6 알아챔, 효과 x${mult.toFixed(1)}`);
        this.done(mult);
        return;
      }
      cur = -1;
      this.time.delayedCall(Phaser.Math.Between(500, 1300), () => {
        if (this.finished) return;
        cur = Phaser.Math.Between(0, 3);
        const b = bushes[cur];
        this.tweens.add({ targets: b, angle: { from: -7, to: 7 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => b.setAngle(0) });
        timer = this.time.delayedCall(window, () => { if (cur >= 0) { cur = -1; round += 1; info.setText('놓쳤어요'); next(); } });
      });
    };
    const pick = (i) => {
      if (this.finished || cur < 0) return;
      if (timer) timer.remove();
      round += 1;
      if (i === cur) { hits += 1; info.setText(`들었다! (${hits}/${round})`); } else info.setText(`그쪽이 아니었어요 (${hits}/${round})`);
      cur = -1;
      window = Math.max(650, window - 120);
      next();
    };
    keyNames.forEach((k, i) => this.key(`keydown-${k}`, () => pick(i)));
    next();
  }

  offer() {
    this.add.text(480, 120, '정령에게 공물', textStyle(26, '#f3c75f')).setOrigin(0.5);
    const info = this.add.text(480, 160, '바구니를 움직여(←→ 또는 마우스) 공물을 받고 돌멩이는 피하세요', textStyle(16)).setOrigin(0.5);
    const basket = this.add.rectangle(480, 510, 110, 22, 0x9a6a3e).setStrokeStyle(3, 0x5b3d24);
    const goods = ['herb', 'dust', 'moss', 'mushroom'].filter((k) => this.textures.exists(k));
    let score = 0;
    let left = 10;
    const fallers = [];
    this.time.addEvent({
      delay: 430, loop: true, callback: () => {
        if (this.finished || left <= 0) return;
        const bad = Math.random() < 0.28;
        const key = bad ? (this.textures.exists('deco_rocks') ? 'deco_rocks' : null) : Phaser.Utils.Array.GetRandom(goods);
        const x = Phaser.Math.Between(170, 790);
        const o = key ? this.add.image(x, 200, key).setScale(artScale(key) * (bad ? 0.7 : 1.3)) : this.add.circle(x, 200, 12, 0x777777);
        fallers.push({ o, bad, v: Phaser.Math.Between(160, 260) });
      },
    });
    this.time.addEvent({
      delay: 1000, repeat: 9, callback: () => {
        left -= 1;
        if (left <= 0) {
          const mult = 1 + Phaser.Math.Clamp(score / 10, 0, 2);
          info.setText(`공물 점수 ${score}, 효과 x${mult.toFixed(1)}`);
          this.done(mult);
        }
      },
    });
    const keys = this.input.keyboard.addKeys('LEFT,RIGHT,A,D');
    this.ptr('pointermove', (p) => { basket.x = Phaser.Math.Clamp(p.worldX, 180, 780); });
    this.events.on('update', (_t, dt) => {
      const k = dt / 1000;
      if (keys.LEFT.isDown || keys.A.isDown) basket.x -= 420 * k;
      if (keys.RIGHT.isDown || keys.D.isDown) basket.x += 420 * k;
      basket.x = Phaser.Math.Clamp(basket.x, 180, 780);
      for (let i = fallers.length - 1; i >= 0; i -= 1) {
        const f = fallers[i];
        f.o.y += f.v * k;
        if (Math.abs(f.o.y - 500) < 16 && Math.abs(f.o.x - basket.x) < 62) {
          score += f.bad ? -2 : 1;
          score = Math.max(0, score);
          f.o.destroy();
          fallers.splice(i, 1);
        } else if (f.o.y > 540) {
          f.o.destroy();
          fallers.splice(i, 1);
        }
      }
      if (!this.finished) info.setText(`공물 ${score}   남은 시간 ${left}초`);
    });
  }
}
