import Phaser from 'phaser';
import { DAY_LIMIT } from '../data.js';
import { textStyle } from '../ui.js';

// 화면 위쪽 상태 표시줄, 아래쪽 안내 문구, 잠깐 뜨는 알림
export class HudScene extends Phaser.Scene {
  constructor() { super('Hud'); }

  create() {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, 40, 0x1f1a17, 0.85).setOrigin(0, 0);
    this.status = this.add.text(14, 20, '', textStyle(17)).setOrigin(0, 0.5);
    this.prompt = this.add.text(width / 2, height - 28, '', textStyle(17, '#f3c75f', {
      backgroundColor: '#1f1a17cc', padding: { x: 10, y: 5 },
    })).setOrigin(0.5);
    this.toastText = this.add.text(width / 2, 70, '', textStyle(17, '#ffffff', {
      backgroundColor: '#3b302acc', padding: { x: 12, y: 6 },
    })).setOrigin(0.5).setAlpha(0);

    const ev = this.game.events;
    const onState = () => this.refresh();
    const onPrompt = (t) => { this.prompt.setText(t).setVisible(!!t); };
    const onToast = (t) => this.toast(t);
    ev.on('state-changed', onState);
    ev.on('prompt', onPrompt);
    ev.on('toast', onToast);
    this.events.once('shutdown', () => {
      ev.off('state-changed', onState);
      ev.off('prompt', onPrompt);
      ev.off('toast', onToast);
    });
    this.refresh();
  }

  refresh() {
    const s = this.registry.get('state');
    if (!s) return;
    this.status.setText(
      `${s.day}일째 / ${DAY_LIMIT}    행동력 ${s.ap}/${s.maxAp}    HP ${s.hp}/${s.maxHp}    MP ${s.mp}/${s.maxMp}`,
    );
  }

  toast(text) {
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setText(text).setAlpha(1);
    this.tweens.add({ targets: this.toastText, alpha: 0, delay: 1800, duration: 500 });
  }
}
