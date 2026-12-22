import Phaser from 'phaser';
import { makeArt } from '../art.js';
import { loadArt, setupArtFilters } from '../sprites.js';
import { makeUiTextures, UI_FONT } from '../ui.js';
import { uiLayer } from '../dom.js';
import { initSound } from '../sound.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // 직접 그린 픽셀아트. 못 불러온 키는 art.js 의 임시 도형으로 대신한다.
    loadArt(this);
  }

  create() {
    makeArt(this);
    setupArtFilters(this);
    makeUiTextures(this);
    uiLayer(this.game);
    initSound();
    const preview = new URLSearchParams(window.location.search).has('heroine');
    // UI 글꼴(Pretendard, SIL OFL 1.1)을 다 받은 뒤 시작해야 캔버스 글자도 제 글꼴로 그려진다
    const fonts = [`600 16px "${UI_FONT}"`, `800 16px "${UI_FONT}"`].map((f) => document.fonts.load(f, '가A'));
    const go = () => this.scene.start(preview ? 'HeroinePreview' : 'Title');
    Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 4000))]).then(go, go);
  }
}
