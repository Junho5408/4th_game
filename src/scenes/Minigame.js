import Phaser from 'phaser';
import { artScale } from '../sprites.js';
import { dim, panel, textStyle } from '../ui.js';

// 수련 미니게임 2종. 결과는 배율 1.0~3.0 으로 돌려준다.
//  chop: 움직이는 바늘을 초록 구간에서 멈추기 (3번)
//  firefly: 8초 동안 반딧불을 클릭해서 잡기
export class MinigameScene extends Phaser.Scene {
  constructor() { super('Minigame'); }

  init(data) {
    this.kind = data.kind;
    this.onDone = data.onDone;
    this.finished = false;
  }

  create() {
    // 씬 이벤트 리스너는 재시작해도 남으므로 종료 때 정리한다
    this.events.once('shutdown', () => {
      this.events.off('update');
      this.input.keyboard.off('keydown-SPACE');
      this.input.off('pointerdown');
    });
    dim(this);
    panel(this, 120, 80, 720, 480);
    if (this.kind === 'chop') this.chop();
    else this.firefly();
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
    this.input.keyboard.on('keydown-SPACE', hit);
    this.input.on('pointerdown', hit);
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
}
