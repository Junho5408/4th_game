import Phaser from 'phaser';
import { makeArt } from '../art.js';
import { loadSheets, makeSpriteArt } from '../sprites.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // Kenney CC0 타일시트. 못 불러오면 art.js 의 임시 도형으로 대신한다.
    loadSheets(this);
  }

  create() {
    makeSpriteArt(this);
    makeArt(this);
    this.scene.start('Title');
  }
}
