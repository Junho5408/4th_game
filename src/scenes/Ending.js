import Phaser from 'phaser';
import { VIEW_W } from '../view.js';
import { ENDINGS, STATS } from '../data.js';
import { GameState, loadMemory } from '../state.js';
import { button, textStyle } from '../ui.js';

export class EndingScene extends Phaser.Scene {
  constructor() { super('Ending'); }

  create() {
    const s = this.registry.get('state');
    const id = s.ending();
    const e = ENDINGS[id];
    GameState.clearSave();
    s.recordEnding(id);
    const seen = loadMemory().endings.length;
    const width = VIEW_W;
    this.add.text(width / 2, 70, '등불 심사의 밤', textStyle(20, '#a89a82')).setOrigin(0.5);
    this.add.text(width / 2, 130, e.title, textStyle(44, '#f3c75f')).setOrigin(0.5);
    this.add.text(width / 2, 250, e.text, textStyle(20, '#f4ead5', { align: 'center', lineSpacing: 10 })).setOrigin(0.5);
    const stats = Object.entries(STATS).map(([k, v]) => `${v.name} ${s.stats[k]}`).join('   ');
    const guards = ['turtle', 'fox', 'oldtree', 'heartkeeper'].filter((g) => s.guardians[g]).length;
    this.add.text(width / 2, 370, `${stats}\n스탯 합계 ${s.statTotal}   수문장 ${guards}/4   의뢰 ${s.questsDone}   빛 ${s.light} · 그늘 ${s.shadow}`,
      textStyle(16, '#d8ccb4', { align: 'center', lineSpacing: 8 })).setOrigin(0.5);
    this.add.text(width / 2, 440, `본 엔딩 ${seen}/${Object.keys(ENDINGS).length}   다음 회차: 모든 스탯 +${Math.min(5, seen)}, 배운 레시피 유지`,
      textStyle(16, '#f3c75f')).setOrigin(0.5);
    button(this, width / 2 - 130, 490, '처음으로', () => this.scene.start('Title'));
  }
}
