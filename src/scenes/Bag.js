import Phaser from 'phaser';
import { ITEMS } from '../data.js';
import { button, dim, panel, textStyle } from '../ui.js';

const KIND_ORDER = ['book', 'rbook', 'food', 'gift', 'use', 'sell', 'mat'];
const KIND_NAME = {
  book: '마법서', rbook: '연금 노트', food: '요리', gift: '선물', use: '물약·전투용', sell: '판매용', mat: '재료',
};
const PAGE = 14;
const READ_AP = 2;

// 가방: 가진 것 보기, 요리 먹기, 회복약 마시기, 마법서 읽기 (행동력 2)
export class BagScene extends Phaser.Scene {
  constructor() { super('Bag'); }

  get state() { return this.registry.get('state'); }

  create() {
    this.objs = [];
    this.page = 0;
    this.render('');
  }

  render(msg) {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    const s = this.state;
    const add = (o) => { this.objs.push(o); return o; };
    add(dim(this));
    add(panel(this, 60, 40, 840, 560));
    add(this.add.text(90, 60, `가방   돈 ${s.coin}냥   행동력 ${s.ap}`, textStyle(24, '#f3c75f')));
    const ids = Object.keys(s.inv).sort((a, b) => KIND_ORDER.indexOf(ITEMS[a].kind) - KIND_ORDER.indexOf(ITEMS[b].kind));
    const pages = Math.max(1, Math.ceil(ids.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    if (!ids.length) add(this.add.text(90, 110, '비어 있어요.', textStyle(17)));
    ids.slice(this.page * PAGE, this.page * PAGE + PAGE).forEach((id, i) => {
      const it = ITEMS[id];
      const x = 90 + (i % 2) * 400;
      const y = 106 + Math.floor(i / 2) * 54;
      const label = `${it.name} x${s.count(id)}`;
      const act = this.actionOf(id);
      if (act) {
        add(button(this, x, y, `${label}  [${act.label}]`, () => this.use(id), { width: 380, size: 17, height: 34, disabled: act.disabled }));
      } else {
        add(this.add.text(x + 4, y + 6, label, textStyle(17, '#f4ead5')));
      }
      const sub = it.desc || KIND_NAME[it.kind];
      const prog = s.reading[id] ? ` (읽은 정도 ${s.reading[id]}/${it.need})` : '';
      add(this.add.text(x + 8, y + 34, `${sub}${prog}`, textStyle(12, '#a89a82')));
    });
    if (pages > 1) {
      add(button(this, 90, 548, '◀', () => { this.page = (this.page + pages - 1) % pages; this.render(''); }, { width: 50, size: 17, height: 34 }));
      add(this.add.text(150, 556, `${this.page + 1}/${pages}`, textStyle(17)));
      add(button(this, 200, 548, '▶', () => { this.page = (this.page + 1) % pages; this.render(''); }, { width: 50, size: 17, height: 34 }));
    }
    if (msg) add(this.add.text(280, 556, msg, textStyle(16, '#9fe3a0', { wordWrap: { width: 400 } })));
    add(button(this, 700, 548, '돌아가기', () => this.back(), { width: 170, size: 17, height: 34 }));
  }

  actionOf(id) {
    const s = this.state;
    const kind = ITEMS[id].kind;
    if (kind === 'book') return { label: `읽기 행동력 ${READ_AP}`, disabled: s.ap < READ_AP };
    if (kind === 'rbook') return { label: '읽기' };
    if (kind === 'food') return { label: '먹기' };
    if (kind === 'gift') return { label: '정령에게 주기', disabled: !s.partner };
    if (['potion', 'hipotion', 'ether'].includes(id)) return { label: '마시기' };
    return null;
  }

  use(id) {
    const s = this.state;
    const it = ITEMS[id];
    let msg = '';
    if (it.kind === 'book') {
      if (!s.spendAp(READ_AP)) return;
      const r = s.read(id);
      msg = r.done ? `다 읽었다! 새 마법: ${r.spell.name}` : `조금 읽었다 (${r.prog}/${r.need}). 지능이 높을수록 빨리 읽어요.`;
    } else if (it.kind === 'rbook') {
      const got = s.readRecipeBook(id);
      msg = got.length ? `새 레시피: ${got.map((r) => ITEMS[r].name).join(', ')}` : '이미 아는 레시피였다.';
    } else {
      msg = s.useOutside(id) || '지금은 쓸 수 없어요.';
    }
    this.game.events.emit('state-changed');
    this.render(msg);
  }

  back() {
    this.scene.stop();
    this.scene.resume('HutMenu');
  }
}
