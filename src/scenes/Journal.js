import Phaser from 'phaser';
import { JOURNAL, STATS, ITEMS, SEASON_TRIALS } from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

// 잠들기 전 '등불 일지': 한 줄을 고르면 작은 보너스. 그다음 밤사이 일(심부름, 계절 시험, 계절 변화)을 보여 준다.
export class JournalScene extends Phaser.Scene {
  constructor() { super('Journal'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.objs = [];
    this.renderChoice();
  }

  reset() {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    this.objs.push(dim(this, 0.75));
    this.objs.push(panel(this, 140, 80, 680, 480));
  }

  renderChoice() {
    this.reset();
    const s = this.state;
    this.objs.push(this.add.text(170, 104, `등불 일지 · ${s.day}일째 밤`, textStyle(24, '#f3c75f')));
    this.objs.push(this.add.text(170, 144, '오늘 하루를 한 줄로 적어 두자.', textStyle(17, '#d8ccb4')));
    let y = 200;
    JOURNAL.forEach((j) => {
      const bits = [];
      Object.entries(j.gain || {}).forEach(([k, n]) => bits.push(`${STATS[k].name} +${n}`));
      if (j.light) bits.push(`빛 +${j.light}`);
      if (j.shadow) bits.push(`그늘 +${j.shadow}`);
      this.objs.push(button(this, 170, y, `${j.text}  (${bits.join(', ')})`, () => this.write(j), { width: 620, size: 17 }));
      y += 56;
    });
    this.objs.push(button(this, 170, y + 10, '그냥 잔다', () => this.write(null), { width: 200, size: 17 }));
  }

  write(j) {
    const s = this.state;
    if (j) {
      Object.entries(j.gain || {}).forEach(([k, n]) => { s.stats[k] += n; });
      s.addAlign(j.light || 0, j.shadow || 0);
      s.journal += 1;
    }
    const trialDay = SEASON_TRIALS[s.day] ? s.day : null;
    const report = s.sleep();
    const lines = [];
    s.checkAlignSpells().forEach((sp) => lines.push(`새 마법을 깨달았다: ${sp.name}`));
    if (report.errand) {
      const got = Object.entries(report.errand).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(', ');
      lines.push(`동료 정령이 심부름에서 돌아왔다: ${got}`);
    }
    if (report.trial) {
      const t = report.trial;
      if (t.pass) {
        const r = Object.entries(t.reward).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(', ');
        lines.push(`계절 시험 통과! (스탯 합계 ${t.need} 이상)\n보상: ${r}, 등불 공격력 +${t.lamp}`);
      } else {
        lines.push(`계절 시험 불합격... 스탯 합계 ${t.need}에 못 미쳤다.\n다음 시험까지 더 수련하자.`);
      }
    } else if (trialDay) {
      lines.push('계절 시험은 이미 치렀다.');
    }
    if (report.season) lines.push(`계절이 바뀌었다: ${report.season}. 앞뜰에 새 제철 재료가 납니다.`);
    s.save();
    this.renderMorning(lines);
  }

  renderMorning(lines) {
    this.reset();
    const s = this.state;
    this.objs.push(this.add.text(170, 104, `${s.day}일째 아침 · ${s.season.name}`, textStyle(24, '#f3c75f')));
    const body = lines.length ? lines.join('\n\n') : '푹 잤다. 등불이 따뜻하게 타고 있다.';
    this.objs.push(this.add.text(170, 160, body, textStyle(17, '#f4ead5', { lineSpacing: 6, wordWrap: { width: 620 } })));
    this.objs.push(this.add.text(170, 470, '(자동 저장됨)', textStyle(14, '#a89a82')));
    this.objs.push(button(this, 560, 490, '하루 시작', () => this.wake(), { width: 220 }));
  }

  wake() {
    this.scene.stop('HutMenu');
    this.scene.stop('World');
    this.scene.start('World');
  }
}
