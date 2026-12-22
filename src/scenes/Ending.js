import Phaser from 'phaser';
import { ENDINGS, STATS } from '../data.js';
import { GameState, loadMemory } from '../state.js';
import { mount, h, btn, keyNav } from '../dom.js';
import { music, sfx } from '../sound.js';

export class EndingScene extends Phaser.Scene {
  constructor() { super('Ending'); }

  create() {
    const s = this.registry.get('state');
    const id = s.ending();
    const e = ENDINGS[id];
    GameState.clearSave();
    s.recordEnding(id);
    music('title');
    sfx(id === 'plain' ? 'dawn' : 'win');
    const seen = loadMemory().endings.length;
    const stats = Object.entries(STATS).map(([k, v]) => `${v.name} ${s.stats[k]}`).join('   ');
    const guards = ['turtle', 'fox', 'oldtree', 'heartkeeper'].filter((g) => s.guardians[g]).length;
    const root = mount(this, 'ending-root');
    root.append(h('div', { class: 'ending' },
      h('div', { class: 'eyebrow' }, '등불 심사의 밤'),
      h('h1', {}, e.title),
      h('div', { class: 'orn' }),
      h('div', { class: 'body' }, e.text),
      h('div', { class: 'rule', style: { width: '420px' } }),
      h('div', { class: 'stats-line' }, `${stats}\n스탯 합계 ${s.statTotal} · 수문장 ${guards}/4 · 의뢰 ${s.questsDone} · 빛 ${s.light} · 그늘 ${s.shadow}`),
      h('div', { class: 'chipc', style: { marginTop: '6px', color: 'var(--brass-hi)' } },
        `본 엔딩 ${seen}/${Object.keys(ENDINGS).length} · 다음 회차: 모든 스탯 +${Math.min(5, seen)}, 배운 레시피 유지`),
      h('div', { style: { marginTop: '14px' } }, btn('처음으로', () => this.scene.start('Title'), { cls: 'gold', iconName: 'sun' }))));
    keyNav(this, root).refresh(false);
  }
}
