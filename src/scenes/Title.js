import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../view.js';
import { GameState, loadMemory } from '../state.js';
import { DAY_LIMIT, ENDINGS } from '../data.js';
import { artScale } from '../sprites.js';
import { loadLive2D, createRio } from '../live2d.js';
import { mount, h, btn, keyNav } from '../dom.js';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  // 타이틀에서도 고화질 리오가 숨 쉬며 서 있도록 리그 그림을 미리 받는다 (전투에서 다시 쓴다)
  preload() { loadLive2D(this, null); }

  create() {
    if (this.textures.exists('title_bg')) {
      this.add.image(0, 0, 'title_bg').setOrigin(0, 0).setScale(artScale('title_bg'));
    } else {
      for (let y = 0; y < VIEW_H; y += 32) {
        for (let x = 0; x < VIEW_W; x += 32) this.add.image(x + 16, y + 16, 'mossground');
      }
    }
    if (!createRio(this, 740, 615, 460)) {
      this.add.image(740, 400, 'witch').setScale(3 * artScale('witch'));
    }

    const start = (state) => {
      this.registry.set('state', state);
      this.scene.start('World');
      this.scene.launch('Hud');
    };
    const root = mount(this, 'title-root');
    const seen = loadMemory().endings.length;
    const menu = h('div', { class: 'title-menu' },
      btn('새로 시작', () => { GameState.clearSave(); start(GameState.newGame()); }, { cls: 'gold', iconName: 'sun' }),
      btn('이어하기', () => start(GameState.load()), { disabled: !GameState.hasSave(), iconName: 'mark' }),
      seen ? h('div', { class: 'memory' },
        `본 엔딩 ${seen}/${Object.keys(ENDINGS).length} · 새로 시작하면 모든 스탯 +${Math.min(5, seen)}`) : null);
    root.append(
      h('div', { class: 'title-shade' }),
      h('div', { class: 'logo' },
        h('div', { class: 'small' }, '견습 마녀 육성 이야기'),
        h('h1', {}, '이끼등불의 마녀'),
        h('p', {}, `견습 마녀 리오의 ${DAY_LIMIT}일`)),
      menu,
      h('div', { class: 'title-foot keys', style: { justifyContent: 'center' } },
        h('span', {}, h('kbd', {}, '방향키'), '이동'),
        h('span', {}, h('kbd', {}, 'Space'), '살펴보기 · 고르기'),
        h('span', {}, h('kbd', {}, 'I'), '가방')));
    const nav = keyNav(this, root);
    // 이어하기가 있으면 그쪽을 먼저 고른다
    nav.lastKey = GameState.hasSave() ? '이어하기' : '새로 시작';
    nav.refresh();
  }
}
