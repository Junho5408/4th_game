import Phaser from 'phaser';
import { TRAININGS, STATS, TRAIN_AP, TRAIN_MULT, SPIRITS } from '../data.js';
import {
  mount, h, icon, panelEl, keyNav, btn, apCost,
} from '../dom.js';

const ICONS = { chop: 'heart-line', meditate: 'lantern', read: 'book', firefly: 'spark', listen: 'leaf', offer: 'heart-line' };

// 수련 고르기. 미니게임은 잠시 빼 두어서 누르면 바로 TRAIN_MULT 배로 오른다.
export class TrainingScene extends Phaser.Scene {
  constructor() { super('Training'); }

  get state() { return this.registry.get('state'); }

  create() {
    const s = this.state;
    this.root = mount(this, 'train-root');
    this.nav = keyNav(this, this.root, { back: () => this.back(), columns: 1 });
    const notes = [];
    if (s.hp < s.maxHp * 0.3) notes.push('지쳐 있어서 수련 효율이 절반이에요.');
    if (s.buffs.train) notes.push('산딸기 파이 덕분에 오늘 수련 효과 +50%!');
    const off = s.ap < TRAIN_AP;
    const rows = TRAININGS.map((t, i) => h('div', { class: 'train-row' },
      h('div', { class: `act nav ${off ? 'disabled' : ''}`, 'data-key': t.id, 'data-hot': `${i + 1}`, onclick: off ? null : () => this.pick(t) },
        h('div', { class: 'icon' }, icon(ICONS[t.id] || 'wand')),
        h('div', { class: 'txt' }, h('b', {}, t.name), h('span', {}, `${STATS[t.stat].name} ${s.stats[t.stat]} · ${STATS[t.stat].desc}`)),
        h('div', { class: 'cost' }, '수련하기'))));
    const p = panelEl({ x: 120, y: 60, w: 720, hgt: 530, title: '수련', iconName: 'wand' },
      h('div', { class: 'btn-row', style: { marginTop: '-6px', marginBottom: '12px' } },
        h('span', { class: 'chipc' }, apCost(TRAIN_AP), ' 행동력'),
        h('span', { class: 'chipc' }, icon('i-heart', 'tiny'), `HP ${s.trainCost()} 소모`),
        notes.length ? h('span', { class: 'note' }, notes.join('  ')) : null),
      h('div', { class: 'list' }, rows),
      h('div', { class: 'btn-row', style: { position: 'absolute', left: '24px', right: '24px', bottom: '18px' } },
        h('div', { class: 'keys' }, h('span', {}, h('kbd', {}, '1~6'), '바로 고르기'), h('span', {}, h('kbd', {}, 'Esc'), '돌아가기')),
        h('div', { class: 'spacer' }),
        btn('돌아가기', () => this.back(), { iconName: 'back', key: 'back' })));
    this.root.replaceChildren(h('div', { class: 'veil' }), p);
    this.nav.refresh();
  }

  pick(t) {
    if (!this.state.spendAp(TRAIN_AP)) return;
    this.finish(t, TRAIN_MULT);
  }

  finish(t, mult) {
    const s = this.state;
    const { gain, tired } = s.train(t.stat, mult);
    let extra = '';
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
