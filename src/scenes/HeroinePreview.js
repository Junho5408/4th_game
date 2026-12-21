import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../view.js';
import { loadHeroine, createHeroine } from '../heroine.js';
import { panel, textStyle } from '../ui.js';

// 전투용 리오 미리보기: 주소 뒤에 ?heroine 을 붙이면 이 화면이 열린다.
export class HeroinePreviewScene extends Phaser.Scene {
  constructor() { super('HeroinePreview'); }

  preload() { loadHeroine(this); }

  create() {
    const width = VIEW_W;
    const height = VIEW_H;
    this.add.tileSprite(0, 0, width, height, 'mossground').setOrigin(0, 0).setTileScale(2);
    for (let i = 0; i < 9; i += 1) {
      this.add.image(i * 120 + (i % 2) * 40 - 20, 150 + (i % 3) * 14, 'darktree').setScale(2).setOrigin(0.5, 1);
    }
    this.add.rectangle(0, 0, width, height, 0x0b0907, 0.45).setOrigin(0, 0);
    this.add.ellipse(width / 2, 610, 260, 46, 0x0b0907, 0.55);
    createHeroine(this, width / 2, 612, 0.62);
    panel(this, 16, 16, 300, 44);
    this.add.text(32, 38, '리오 (전투용 미리보기)', textStyle(17)).setOrigin(0, 0.5);
  }
}
