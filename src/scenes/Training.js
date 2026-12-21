import Phaser from 'phaser';
import {
  TRAININGS, STATS, TRAIN_AP, TRAIN_HP_COST, TRAIN_BASE_GAIN,
} from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

// 수련 고르기. 미니게임이 있는 수련은 결과 배율(1~3배)을 받아 스탯에 반영한다.
export class TrainingScene extends Phaser.Scene {
  constructor() { super('Training'); }

  get state() { return this.registry.get('state'); }

  create() {
    const s = this.state;
    dim(this);
    panel(this, 160, 90, 640, 460);
    this.add.text(190, 112, `수련 (행동력 ${TRAIN_AP}, HP ${TRAIN_HP_COST} 소모)`, textStyle(22, '#f3c75f'));
    if (s.hp < s.maxHp * 0.3) {
      this.add.text(190, 146, '지쳐 있어서 수련 효율이 절반이에요.', textStyle(15, '#e89a7a'));
    }
    let y = 180;
    TRAININGS.forEach((t) => {
      const tag = t.minigame ? '  (미니게임)' : '';
      button(this, 190, y, `${t.name} - ${STATS[t.stat].name} ${s.stats[t.stat]}${tag}`,
        () => this.pick(t), { width: 580, disabled: s.ap < TRAIN_AP });
      y += 50;
    });
    button(this, 190, y + 10, '돌아가기', () => this.back(), { width: 200 });
  }

  pick(t) {
    if (!this.state.spendAp(TRAIN_AP)) return;
    if (t.minigame) {
      this.scene.pause();
      this.scene.launch('Minigame', {
        kind: t.minigame,
        onDone: (mult) => { this.scene.resume(); this.finish(t, mult); },
      });
    } else {
      this.finish(t, 1);
    }
  }

  finish(t, mult) {
    const { gain, tired } = this.state.train(t.stat, mult, TRAIN_HP_COST, TRAIN_BASE_GAIN);
    const extra = mult > 1 ? ` (미니게임 x${mult.toFixed(1)})` : '';
    this.game.events.emit('toast', `${STATS[t.stat].name} +${gain}${extra}${tired ? ', 지쳐서 효율 절반' : ''}`);
    this.game.events.emit('state-changed');
    this.back();
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
