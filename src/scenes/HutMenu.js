import Phaser from 'phaser';
import { STATS, ITEMS, DAY_LIMIT } from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

// 오두막 안: 수련, 연금, 가방, 잠자기
export class HutMenuScene extends Phaser.Scene {
  constructor() { super('HutMenu'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.items = [];
    this.render();
    this.events.off('resume');
    this.events.on('resume', () => this.render());
  }

  clear() {
    this.items.forEach((o) => o.destroy());
    this.items = [];
  }

  render() {
    this.clear();
    const s = this.state;
    const add = (o) => { this.items.push(o); return o; };
    add(dim(this));
    add(panel(this, 60, 60, 840, 520));
    add(this.add.text(90, 85, '오두막', textStyle(26, '#f3c75f')));

    // 스탯과 가방
    const statLines = Object.entries(STATS).map(([k, v]) => `${v.name} ${s.stats[k]}`);
    add(this.add.text(500, 90, `스탯 (합계 ${s.statTotal})`, textStyle(18, '#f3c75f')));
    add(this.add.text(500, 120, statLines.join('\n'), textStyle(17, '#f4ead5', { lineSpacing: 6 })));
    add(this.add.text(680, 120, `등불 공격력 ${s.lampAtk}\n수문장: ${s.guardianBeaten ? '격파' : '미격파'}`,
      textStyle(17, '#f4ead5', { lineSpacing: 6 })));
    const inv = Object.entries(s.inv).map(([id, n]) => `${ITEMS[id].name} ${n}`);
    add(this.add.text(500, 330, '가방', textStyle(18, '#f3c75f')));
    add(this.add.text(500, 360, inv.length ? inv.join(', ') : '비어 있음',
      textStyle(16, '#f4ead5', { wordWrap: { width: 370 }, lineSpacing: 4 })));

    let y = 140;
    const btn = (label, fn, opts) => { add(button(this, 90, y, label, fn, { width: 340, ...opts })); y += 50; };
    btn('수련하기', () => this.open('Training'), { disabled: s.ap < 2 });
    btn('연금하기', () => this.open('Alchemy'), { disabled: s.ap < 1 });
    const last = s.day >= DAY_LIMIT;
    btn(last ? '잠자기 (마지막 밤: 등불 심사)' : '잠자기 (하루 마치기, 자동 저장)', () => this.sleep());
    btn('밖으로 나가기', () => this.close());
  }

  open(key) {
    this.scene.pause();
    this.scene.launch(key);
  }

  sleep() {
    const s = this.state;
    if (s.day >= DAY_LIMIT) {
      this.scene.stop('World');
      this.scene.stop('Hud');
      this.scene.start('Ending');
      return;
    }
    s.sleep();
    s.save();
    this.scene.stop('World');
    this.scene.start('World');
  }

  close() {
    this.scene.stop();
    this.scene.resume('World');
  }
}
