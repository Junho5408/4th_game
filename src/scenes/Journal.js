import Phaser from 'phaser';
import { JOURNAL, STATS, ITEMS, SEASON_TRIALS } from '../data.js';
import {
  mount, h, icon, panelEl, actRow, keyNav, btn,
} from '../dom.js';
import { sfx } from '../sound.js';

const LINE_ICON = ['book', 'heart-line', 'spark'];

// 잠들기 전 '등불 일지': 한 줄을 고르면 작은 보너스. 그다음 밤사이 일(심부름, 계절 시험, 계절 변화)을 보여 준다.
export class JournalScene extends Phaser.Scene {
  constructor() { super('Journal'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.root = mount(this, 'journal-root');
    this.nav = keyNav(this, this.root);
    this.renderChoice();
  }

  show(p) {
    this.root.replaceChildren(h('div', { class: 'veil dark' }), p);
    this.nav.refresh(false);
  }

  renderChoice() {
    const s = this.state;
    const rows = JOURNAL.map((j, i) => {
      const bits = [];
      Object.entries(j.gain || {}).forEach(([k, n]) => bits.push(s.stats[k] >= s.trainCap ? `${STATS[k].name} 한계` : `${STATS[k].name} 수련 ${Math.round(n * 100)}%`));
      if (j.light) bits.push(`빛 +${j.light}`);
      if (j.shadow) bits.push(`그늘 +${j.shadow}`);
      return actRow({
        iconName: LINE_ICON[i] || 'pen', title: j.text, key: `j${i}`, hot: `${i + 1}`,
        cost: h('span', { class: 'chips', style: { marginTop: 0 } }, bits.map((b) => h('span', { class: 'chipc ok' }, b))),
        onClick: () => this.write(j),
      });
    });
    this.show(panelEl({ x: 140, y: 120, w: 680, hgt: 400, title: `등불 일지 · ${s.day}일째 밤`, iconName: 'pen' },
      h('div', { class: 'muted', style: { margin: '2px 0 16px', fontSize: '15px' } }, '오늘 하루를 한 줄로 적어 두자.'),
      h('div', { class: 'list' }, rows),
      h('div', { class: 'btn-row', style: { position: 'absolute', left: '24px', right: '24px', bottom: '20px' } },
        h('div', { class: 'keys' }, h('span', {}, h('kbd', {}, '1~3'), '바로 고르기')),
        h('div', { class: 'spacer' }),
        btn('그냥 잔다', () => this.write(null), { cls: 'ghost', iconName: 'moon', key: 'skip' }))));
  }

  write(j) {
    const s = this.state;
    const up = j ? s.writeJournal(j) : [];
    const trialDay = SEASON_TRIALS[s.day] ? s.day : null;
    const report = s.sleep();
    const lines = up.map(([k, n]) => ({ i: 'pen', t: `일지를 쓰며 하루를 되새겼다. ${STATS[k].name} +${n}`, good: true }));
    sfx('sleep');
    s.checkAlignSpells().forEach((sp) => lines.push({ i: 'spark', t: `새 마법을 깨달았다: ${sp.name}` }));
    if (report.errand) {
      const got = Object.entries(report.errand).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(', ');
      lines.push({ i: 'leaf', t: `동료 정령이 심부름에서 돌아왔다: ${got}` });
    }
    if (report.trial) {
      const t = report.trial;
      if (t.pass) {
        const r = Object.entries(t.reward).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(', ');
        lines.push({ i: 'seal', t: `계절 시험 통과! (스탯 합계 ${t.need} 이상)\n보상: ${r}, 등불 공격력 +${t.lamp}`, good: true });
      } else {
        lines.push({ i: 'seal', t: `계절 시험 불합격... 스탯 합계 ${t.need}에 못 미쳤다.\n다음 시험까지 더 수련하자.`, bad: true });
      }
    } else if (trialDay) {
      lines.push({ i: 'seal', t: '계절 시험은 이미 치렀다.' });
    }
    if (report.season) lines.push({ i: 'sun', t: `계절이 바뀌었다: ${report.season}. 앞뜰에 새 제철 재료가 납니다.` });
    s.save();
    this.renderMorning(lines);
  }

  renderMorning(lines) {
    const s = this.state;
    const body = lines.length ? lines : [{ i: 'lantern', t: '푹 잤다. 등불이 따뜻하게 타고 있다.' }];
    this.show(panelEl({ x: 140, y: 120, w: 680, hgt: 400, title: `${s.day}일째 아침 · ${s.season.name}`, iconName: 'sun' },
      h('div', { class: 'morning' }, body.map((l) => h('div', { class: `mline ${l.good ? 'good' : ''} ${l.bad ? 'bad' : ''}` }, icon(l.i), h('span', {}, l.t)))),
      h('div', { class: 'btn-row', style: { position: 'absolute', left: '24px', right: '24px', bottom: '20px' } },
        h('span', { class: 'dimtext', style: { fontSize: '13px' } }, '자동 저장됨'),
        h('div', { class: 'spacer' }),
        btn('하루 시작', () => this.wake(), { cls: 'gold', iconName: 'sun', key: 'wake' }))));
  }

  wake() {
    sfx('dawn');
    this.scene.stop('HutMenu');
    this.scene.stop('World');
    this.scene.start('World');
  }
}
