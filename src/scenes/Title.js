import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../view.js';
import { GameState, loadMemory } from '../state.js';
import { DAY_LIMIT } from '../data.js';
import { button, textStyle } from '../ui.js';
import { artScale } from '../sprites.js';
import { loadLive2D, createRio } from '../live2d.js';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  // 타이틀에서도 고화질 리오가 숨 쉬며 서 있도록 리그 그림을 미리 받는다 (전투에서 다시 쓴다)
  preload() { loadLive2D(this, null); }

  create() {
    const width = VIEW_W;
    const height = VIEW_H;
    if (this.textures.exists('title_bg')) {
      this.add.image(0, 0, 'title_bg').setOrigin(0, 0).setScale(artScale('title_bg'));
    } else {
      for (let y = 0; y < height; y += 32) {
        for (let x = 0; x < width; x += 32) this.add.image(x + 16, y + 16, 'mossground');
      }
    }
    // 글자가 그림 위에서도 잘 읽히도록 왼쪽을 살짝 어둡게
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x0b0907, 0x0b0907, 0x0b0907, 0x0b0907, 0.7, 0, 0.7, 0);
    shade.fillRect(0, 0, width * 0.75, height);
    const cx = 330;
    this.add.text(cx, 150, '이끼등불의 마녀', textStyle(52, '#f3c75f', { fontStyle: 'bold' })).setOrigin(0.5);
    this.add.text(cx, 215, `견습 마녀 리오의 ${DAY_LIMIT}일`, textStyle(20, '#f4ead5')).setOrigin(0.5);
    if (!createRio(this, 740, 615, 460)) {
      this.add.image(740, 400, 'witch').setScale(3 * artScale('witch'));
    }

    const start = (state) => {
      this.registry.set('state', state);
      this.scene.start('World');
      this.scene.launch('Hud');
    };

    button(this, cx - 130, 300, '새로 시작', () => {
      GameState.clearSave();
      start(GameState.newGame());
    });
    button(this, cx - 130, 352, '이어하기', () => start(GameState.load()), { disabled: !GameState.hasSave() });

    const seen = loadMemory().endings.length;
    if (seen) {
      this.add.text(cx, 420, `본 엔딩 ${seen}/5 · 새로 시작하면 모든 스탯 +${Math.min(5, seen)}`, textStyle(15, '#d8ccb4')).setOrigin(0.5);
    }
    this.add.text(cx, height - 50,
      '이동: 방향키/WASD   상호작용: Space 또는 E', textStyle(15, '#a89a82')).setOrigin(0.5);
  }
}
