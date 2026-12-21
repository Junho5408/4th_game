import Phaser from 'phaser';
import { RECIPES, ITEMS, ALCHEMY_AP } from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

// 가마솥 연금. 재료가 있으면 만들 수 있고, 지능이 높을수록 좋은 등급이 잘 나온다.
export class AlchemyScene extends Phaser.Scene {
  constructor() { super('Alchemy'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.objs = [];
    this.render();
  }

  render(message = '') {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const s = this.state;
    const add = (o) => { this.objs.push(o); return o; };
    add(dim(this));
    add(panel(this, 100, 70, 760, 500));
    add(this.add.text(130, 92, `연금 가마솥 (행동력 ${ALCHEMY_AP})    지능 ${s.stats.int}`, textStyle(22, '#f3c75f')));
    let y = 140;
    RECIPES.forEach((r) => {
      const out = ITEMS[r.out];
      const need = Object.entries(r.need)
        .map(([id, n]) => `${ITEMS[id].name} ${s.count(id)}/${n}`).join(', ');
      const ok = s.canCraft(r) && s.ap >= ALCHEMY_AP;
      add(button(this, 130, y, `${out.name}`, () => this.craft(r), { width: 180, disabled: !ok }));
      add(this.add.text(325, y + 4, `${out.desc}\n재료: ${need}`, textStyle(14, ok ? '#f4ead5' : '#9a8f80')));
      y += 62;
    });
    if (message) add(this.add.text(130, y + 4, message, textStyle(17, '#9fe3a0')));
    add(button(this, 130, 510, '돌아가기', () => this.back(), { width: 200 }));
  }

  craft(r) {
    if (!this.state.spendAp(ALCHEMY_AP)) return;
    const res = this.state.craft(r);
    this.game.events.emit('state-changed');
    const extra = res.bonus ? ' (좋은 품질 보너스!)' : '';
    this.render(`${res.item.name} 완성! 품질 ${res.grade}${extra}`);
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
