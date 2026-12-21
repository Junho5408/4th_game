import Phaser from 'phaser';
import { makeArt } from '../art.js';
import { loadArt, setupArtFilters } from '../sprites.js';
import { PIXEL_FONT } from '../ui.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // 직접 그린 픽셀아트. 못 불러온 키는 art.js 의 임시 도형으로 대신한다.
    loadArt(this);
    // 한글 픽셀 글꼴 (Galmuri11 Bold, SIL OFL 1.1)
    this.load.font(PIXEL_FONT, 'assets/fonts/Galmuri11-Bold.woff2', 'woff2');
  }

  create() {
    makeArt(this);
    setupArtFilters(this);
    const preview = new URLSearchParams(window.location.search).has('heroine');
    this.scene.start(preview ? 'HeroinePreview' : 'Title');
  }
}
