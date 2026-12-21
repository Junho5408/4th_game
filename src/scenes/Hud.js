import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../view.js';
import { DAY_LIMIT } from '../data.js';
import { panel, textStyle, resizePanel } from '../ui.js';
import { isHD, artScale } from '../sprites.js';

// 화면 위쪽 상태 표시줄, 아래쪽 안내 문구, 잠깐 뜨는 알림
export class HudScene extends Phaser.Scene {
  constructor() { super('Hud'); }

  create() {
    const width = VIEW_W;
    const height = VIEW_H;
    panel(this, 8, 6, width - 16, 44);

    // 아이콘 + 숫자 묶음 (날짜, 행동력, HP, MP)
    this.fields = {};
    const slots = [['day', 'icon_day', 28], ['ap', 'icon_ap', 250], ['hp', 'icon_hp', 410], ['mp', 'icon_mp', 660]];
    slots.forEach(([key, icon, x]) => {
      this.add.image(x, 28, icon).setScale(isHD(icon) ? artScale(icon) : 2);
      this.fields[key] = this.add.text(x + 22, 28, '', textStyle(17)).setOrigin(0, 0.5);
    });
    // HP / MP 막대
    this.bars = {
      hp: this.makeBar(560, 28, 0xde6a4e, 80),
      mp: this.makeBar(800, 28, 0x4c8bd0, 120),
    };

    this.promptBox = panel(this, 0, 0, 64, 40).setVisible(false);
    this.prompt = this.add.text(width / 2, height - 30, '', textStyle(17, '#ffe9a8')).setOrigin(0.5);
    this.toastBox = panel(this, 0, 0, 64, 40).setAlpha(0);
    this.toastText = this.add.text(width / 2, 82, '', textStyle(17, '#ffffff')).setOrigin(0.5).setAlpha(0);

    const ev = this.game.events;
    const onState = () => this.refresh();
    const onPrompt = (t) => this.setPrompt(t);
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

  makeBar(x, y, color, w = 100) {
    this.add.rectangle(x, y, w + 6, 14, 0x120e0c).setOrigin(0, 0.5);
    this.add.rectangle(x + 3, y, w, 8, 0x3a2f28).setOrigin(0, 0.5);
    const fill = this.add.rectangle(x + 3, y, w, 8, color).setOrigin(0, 0.5);
    const shine = this.add.rectangle(x + 3, y - 2, w, 2, 0xffffff, 0.25).setOrigin(0, 0.5);
    return { fill, shine, w };
  }

  // 글자 크기에 맞춰 뒤 패널 크기를 다시 잡는다
  fitBox(box, text) {
    const w = Math.ceil((text.width + 32) / 2) * 2;
    const h = 40;
    resizePanel(box, w, h).setPosition(text.x - w / 2, text.y - h / 2);
  }

  setPrompt(t) {
    this.prompt.setText(t || '').setVisible(!!t);
    this.promptBox.setVisible(!!t);
    if (t) this.fitBox(this.promptBox, this.prompt);
  }

  refresh() {
    const s = this.registry.get('state');
    if (!s) return;
    this.fields.day.setText(`${s.day}/${DAY_LIMIT}일 ${s.season.name}`);
    this.fields.ap.setText(`행동 ${s.ap}/${s.maxAp}`);
    this.fields.hp.setText(`${s.hp}/${s.maxHp}`);
    this.fields.mp.setText(`${s.mp}/${s.maxMp}`);
    const set = (bar, v, max) => {
      const w = Math.max(0, Math.round((bar.w * v) / Math.max(1, max)));
      bar.fill.width = w;
      bar.shine.width = w;
    };
    set(this.bars.hp, s.hp, s.maxHp);
    set(this.bars.mp, s.mp, s.maxMp);
  }

  // 알림이 겹치면 앞의 것이 조금 보인 뒤에 차례로 띄운다
  toast(text) {
    this.queue = this.queue || [];
    if (text !== undefined) this.queue.push(text);
    if (this.queueTimer || !this.queue.length) return;
    this.showToast(this.queue.shift());
    this.queueTimer = this.time.delayedCall(1100, () => {
      this.queueTimer = null;
      this.toast();
    });
  }

  showToast(text) {
    this.tweens.killTweensOf([this.toastText, this.toastBox]);
    this.toastText.setText(text).setAlpha(1);
    this.fitBox(this.toastBox, this.toastText);
    this.toastBox.setAlpha(0.96);
    this.tweens.add({ targets: [this.toastText, this.toastBox], alpha: 0, delay: 1800, duration: 500 });
  }
}
