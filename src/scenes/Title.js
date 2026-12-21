import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../view.js';
import { GameState } from '../state.js';
import { DAY_LIMIT } from '../data.js';
import { button, textStyle } from '../ui.js';
import { artScale } from '../sprites.js';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const width = VIEW_W;
    const height = VIEW_H;
    for (let y = 0; y < height; y += 32) {
      for (let x = 0; x < width; x += 32) this.add.image(x + 16, y + 16, 'mossground');
    }
    this.add.text(width / 2, 150, '이끼등불의 마녀', textStyle(52, '#f3c75f', { fontStyle: 'bold' })).setOrigin(0.5);
    this.add.text(width / 2, 215, `견습 마녀 리오의 ${DAY_LIMIT}일`, textStyle(20, '#d8ccb4')).setOrigin(0.5);
    this.add.image(width / 2, 300, 'witch').setScale(2.5 * artScale('witch'));

    const start = (state) => {
      this.registry.set('state', state);
      this.scene.start('World');
      this.scene.launch('Hud');
    };

    button(this, width / 2 - 130, 380, '새로 시작', () => {
      GameState.clearSave();
      start(new GameState());
    });
    button(this, width / 2 - 130, 430, '이어하기', () => start(GameState.load()), { disabled: !GameState.hasSave() });

    this.add.text(width / 2, height - 50,
      '이동: 방향키/WASD   상호작용: Space 또는 E', textStyle(15, '#a89a82')).setOrigin(0.5);
  }
}
