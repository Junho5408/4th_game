import Phaser from 'phaser';
import { TRAININGS, STATS, TRAIN_AP, SPIRITS } from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

// 수련 고르기. 미니게임 결과 배율(1~3배)을 받아 스탯에 반영한다. '자동'은 1배.
export class TrainingScene extends Phaser.Scene {
  constructor() { super('Training'); }

  get state() { return this.registry.get('state'); }

  create() {
    const s = this.state;
    dim(this);
    panel(this, 120, 70, 720, 500);
    this.add.text(150, 92, `수련 (행동력 ${TRAIN_AP}, HP ${s.trainCost()} 소모)`, textStyle(22, '#f3c75f'));
    const notes = [];
    if (s.hp < s.maxHp * 0.3) notes.push('지쳐 있어서 수련 효율이 절반이에요.');
    if (s.buffs.train) notes.push('산딸기 파이 덕분에 오늘 수련 효과 +50%!');
    if (notes.length) this.add.text(150, 128, notes.join('  '), textStyle(15, '#e89a7a'));
    let y = 160;
    TRAININGS.forEach((t) => {
      const off = s.ap < TRAIN_AP;
      button(this, 150, y, `${t.name} - ${STATS[t.stat].name} ${s.stats[t.stat]}`,
        () => this.pick(t, true), { width: 470, disabled: off });
      button(this, 630, y, '자동 (1배)', () => this.pick(t, false), { width: 180, disabled: off });
      y += 52;
    });
    button(this, 150, y + 14, '돌아가기', () => this.back(), { width: 200 });
  }

  pick(t, play) {
    if (!this.state.spendAp(TRAIN_AP)) return;
    if (play) {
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
    const s = this.state;
    const { gain, tired } = s.train(t.stat, mult);
    let extra = mult > 1 ? ` (미니게임 x${mult.toFixed(1)})` : '';
    if (t.light) {
      s.addAlign(t.light, 0);
      // 정령에게 공물을 바치면 동료 정령도 기뻐한다
      if (s.partner) {
        const b = Math.round(3 * mult);
        s.addBond(s.partner, b);
        extra += `, ${SPIRITS[s.partner].name} 호감도 +${b}`;
      }
    }
    this.game.events.emit('toast', `${STATS[t.stat].name} +${gain}${extra}${tired ? ', 지쳐서 효율 절반' : ''}`);
    s.checkAlignSpells().forEach((sp) => this.game.events.emit('toast', `새 마법을 깨달았다: ${sp.name}`));
    this.game.events.emit('state-changed');
    this.back();
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
