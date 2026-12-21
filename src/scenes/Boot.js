import Phaser from 'phaser';
import { makeArt } from '../art.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // 무료 에셋을 쓸 때는 여기서 같은 키로 load 한다. 예:
    // this.load.image('tree', 'assets/tree.png');
  }

  create() {
    makeArt(this);
    this.scene.start('Title');
  }
}
