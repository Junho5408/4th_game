import Phaser from 'phaser';
import { VIEW_W, VIEW_H, SIDE } from '../view.js';
import { GameState, loadMemory } from '../state.js';
import { DAY_LIMIT, ENDINGS } from '../data.js';
import { artScale } from '../sprites.js';
import { loadLive2D, createRio } from '../live2d.js';
import { mount, h, btn, keyNav, panelEl } from '../dom.js';
import { music, soundButton } from '../sound.js';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  // 타이틀에서도 고화질 리오가 숨 쉬며 서 있도록 리그 그림을 미리 받는다 (전투에서 다시 쓴다)
  preload() { loadLive2D(this, null); }

  create() {
    if (this.textures.exists('title_bg')) {
      this.add.image(-SIDE, 0, 'title_bg').setOrigin(0, 0).setScale(artScale('title_bg'));
    } else {
      for (let y = 0; y < VIEW_H; y += 32) {
        for (let x = 0; x < VIEW_W; x += 32) this.add.image(x + 16 - SIDE, y + 16, 'mossground');
      }
    }
    if (!createRio(this, 800, 618, 470)) {
      this.add.image(740, 400, 'witch').setScale(3 * artScale('witch'));
    }

    music('title');
    const start = (state) => {
      this.registry.set('state', state);
      this.scene.start('World');
      this.scene.launch('Hud');
    };
    const root = mount(this, 'title-root');
    // 저장이 있으면 지워도 되는지 먼저 묻는다. 처음 골라져 있는 것은 '취소'
    let ask = null;
    const askNew = () => {
      const s = GameState.load();
      const close = () => { ask.remove(); ask = null; menu.style.display = ''; nav.lastKey = '새로 시작'; nav.refresh(); };
      ask = h('div', { class: 'full ask' }, panelEl({ x: 338, y: 200, w: 460, title: '새로 시작할까요?', iconName: 'sun' },
        h('p', {}, `${s.day}일째까지 키운 저장이 있어요. 새로 시작하면 이 저장은 지워지고 되돌릴 수 없어요.`),
        h('div', { class: 'chips' },
          h('span', { class: 'chipc' }, `${s.day}일째, ${s.season.name}`),
          h('span', { class: 'chipc' }, `스탯 합계 ${s.statTotal}`),
          h('span', { class: 'chipc' }, `수문장 ${s.guardianCount}/4`)),
        h('div', { class: 'btn-row', style: { marginTop: '20px' } },
          btn('취소', close, { cls: 'gold', iconName: 'back', key: 'back' }),
          h('div', { class: 'spacer' }),
          btn('지우고 새로 시작', () => { GameState.clearSave(); start(GameState.newGame()); }, { key: 'wipe' }))));
      menu.style.display = 'none';
      root.append(ask);
      nav.refresh(false);
      this.closeAsk = close;
    };
    const seen = loadMemory().endings.length;
    const menu = h('div', { class: 'title-menu' },
      btn('새로 시작', () => (GameState.hasSave() ? askNew() : start(GameState.newGame())), { cls: 'gold', iconName: 'sun' }),
      btn('이어하기', () => start(GameState.load()), { disabled: !GameState.hasSave(), iconName: 'mark' }),
      seen ? h('div', { class: 'memory' },
        `본 엔딩 ${seen}/${Object.keys(ENDINGS).length}. 새로 시작하면 모든 스탯 +${Math.min(5, seen)}`) : null);
    root.append(
      h('div', { class: 'full title-shade' }),
      h('div', { class: 'logo' },
        h('div', { class: 'small' }, '견습 마녀 육성 이야기'),
        h('h1', {}, '이끼등불의 마녀'),
        h('p', {}, `견습 마녀 리오의 ${DAY_LIMIT}일`)),
      menu,
      h('div', { class: 'title-foot keys', style: { justifyContent: 'center' } },
        h('span', {}, h('kbd', {}, '방향키'), h('kbd', {}, 'WASD'), '이동'),
        h('span', {}, h('kbd', {}, 'Space'), '살펴보기, 고르기'),
        h('span', {}, h('kbd', {}, 'I'), '가방')));
    root.append(soundButton('title-sound'));
    const nav = keyNav(this, root, { back: () => ask && this.closeAsk() });
    // 이어하기가 있으면 그쪽을 먼저 고른다
    nav.lastKey = GameState.hasSave() ? '이어하기' : '새로 시작';
    nav.refresh();
  }
}
