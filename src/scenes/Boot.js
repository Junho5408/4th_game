import Phaser from 'phaser';
import { makeArt } from '../art.js';
import { loadArt } from '../sprites.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // 직접 그린 픽셀아트. 못 불러온 키는 art.js 의 임시 도형으로 대신한다.
    loadArt(this);
  }

  create() {
    makeArt(this);
    this.scene.start('Title');
  }
}
