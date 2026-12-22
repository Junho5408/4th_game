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
import { BagScene } from './scenes/Bag.js';
import { JournalScene } from './scenes/Journal.js';
import { VillageScene } from './scenes/Village.js';
import { WorldMapScene } from './scenes/WorldMap.js';
import { StoryScene } from './scenes/Story.js';
import { HeroinePreviewScene } from './scenes/HeroinePreview.js';
import { VIEW_W, VIEW_H, RES, ViewPlugin } from './view.js';


const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: VIEW_W * RES,
  height: VIEW_H * RES,
  backgroundColor: '#14110f',
  // Canva 일러스트는 부드럽게, 남은 도트 그림은 sprites.js 에서 따로 또렷하게(NEAREST) 맞춘다
  antialias: true,
  plugins: { scene: [{ key: 'ViewPlugin', plugin: ViewPlugin, mapping: 'view' }] },
  physics: { default: 'arcade', arcade: { debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [
    BootScene, TitleScene, WorldScene, HudScene, HutMenuScene,
    TrainingScene, MinigameScene, AlchemyScene, BattleScene, EndingScene, HeroinePreviewScene,
    BagScene, JournalScene, VillageScene, WorldMapScene, StoryScene,
  ],
});

// 개발 중 브라우저 콘솔에서 상태를 확인할 수 있게 노출
window.__game = game;
