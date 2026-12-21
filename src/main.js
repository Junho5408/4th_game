import Phaser from 'phaser';
import { BootScene } from './scenes/Boot.js';
import { TitleScene } from './scenes/Title.js';
import { WorldScene } from './scenes/World.js';
import { HudScene } from './scenes/Hud.js';
import { HutMenuScene } from './scenes/HutMenu.js';
import { TrainingScene } from './scenes/Training.js';
import { MinigameScene } from './scenes/Minigame.js';
import { AlchemyScene } from './scenes/Alchemy.js';
import { BattleScene } from './scenes/Battle.js';
import { EndingScene } from './scenes/Ending.js';
import { HeroinePreviewScene } from './scenes/HeroinePreview.js';

export const WIDTH = 960;
export const HEIGHT = 640;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#14110f',
  pixelArt: true,
  physics: { default: 'arcade', arcade: { debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [
    BootScene, TitleScene, WorldScene, HudScene, HutMenuScene,
    TrainingScene, MinigameScene, AlchemyScene, BattleScene, EndingScene, HeroinePreviewScene,
  ],
});

// 개발 중 브라우저 콘솔에서 상태를 확인할 수 있게 노출
window.__game = game;
