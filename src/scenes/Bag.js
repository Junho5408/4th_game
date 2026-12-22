import Phaser from 'phaser';
import { ITEMS } from '../data.js';
import {
  mount, h, icon, panelEl, actRow, itemArt, keyNav, btn, apCost,
} from '../dom.js';
import { sfx } from '../sound.js';

const KIND_ORDER = ['book', 'rbook', 'food', 'gift', 'use', 'perm', 'part', 'sell', 'mat'];
const KIND_NAME = {
  book: '마법서', rbook: '연금 노트', food: '요리', gift: '선물', use: '물약·전투용', perm: '영약', part: '등불 부품', sell: '판매용', mat: '재료',
};
const PAGE = 12;
const READ_AP = 2;

// 가방: 가진 것 보기, 요리 먹기, 회복약 마시기, 마법서 읽기 (행동력 2)
// 오두막에서도, 필드에서(I 키)도 연다. 닫으면 연 장면으로 돌아간다.
export class BagScene extends Phaser.Scene {
  constructor() { super('Bag'); }

  get state() { return this.registry.get('state'); }

  init(data) { this.from = (data && data.from) || 'HutMenu'; }

  create() {
    this.page = 0;
    this.root = mount(this, 'bag-root');
    this.nav = keyNav(this, this.root, { back: () => this.back(), columns: 2 });
    this.render('');
    // 필드에서 I 로 열었으면 I 로 닫을 수도 있다
    const onKey = (e) => { if (e.code === 'KeyI' && !e.repeat && this.from === 'World') this.back(); };
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
  }

  render(msg, bad = false) {
    const s = this.state;
    const ids = Object.keys(s.inv).sort((a, b) => KIND_ORDER.indexOf(ITEMS[a].kind) - KIND_ORDER.indexOf(ITEMS[b].kind));
    const pages = Math.max(1, Math.ceil(ids.length / PAGE));
    this.page = Math.min(this.page, pages - 1);
    const rows = ids.slice(this.page * PAGE, this.page * PAGE + PAGE).map((id) => {
      const it = ITEMS[id];
      const act = this.actionOf(id);
      const sub = it.desc || KIND_NAME[it.kind];
      const prog = s.reading[id] ? ` · 읽은 정도 ${s.reading[id]}/${it.need}` : '';
      return actRow({
        art: itemArt(id),
        title: `${it.name} ×${s.count(id)}`,
        desc: `${sub}${prog}`,
        key: id,
        cls: `compact ${act ? '' : 'static'}`,
        cost: act ? h('span', { class: 'chipc ok' }, act.ap ? apCost(act.ap) : null, act.label) : h('span', { class: 'dimtext', style: { fontSize: '12px' } }, KIND_NAME[it.kind]),
        disabled: act ? act.disabled : false,
        onClick: act ? () => this.use(id) : null,
      });
    });

    const pager = pages > 1 ? h('div', { class: 'pager' },
      btn('', () => { this.page = (this.page + pages - 1) % pages; this.render(''); }, { cls: 'small icon-only ghost', iconName: 'prev', key: 'prev' }),
      `${this.page + 1} / ${pages}`,
      btn('', () => { this.page = (this.page + 1) % pages; this.render(''); }, { cls: 'small icon-only ghost', iconName: 'next', key: 'next' })) : null;

    const p = panelEl({ x: 60, y: 44, w: 840, hgt: 560, title: '가방', iconName: 'bag' },
      h('div', { class: 'btn-row', style: { justifyContent: 'flex-end', marginTop: '-8px', marginBottom: '10px' } },
        h('span', { class: 'chipc' }, icon('coin', 'tiny'), `${s.coin}냥`),
        h('span', { class: 'chipc' }, icon('i-flame', 'tiny'), `행동력 ${s.ap}`)),
      ids.length
        ? h('div', { class: 'grid', style: { gridTemplateColumns: '1fr 1fr', gap: '7px 18px' } }, rows)
        : h('div', { class: 'muted', style: { padding: '40px 0', textAlign: 'center' } }, '가방이 비어 있어요. 숲에서 재료를 모아 보세요.'),
      h('div', { class: 'btn-row', style: { position: 'absolute', left: '24px', right: '24px', bottom: '18px' } },
        pager,
        h('div', { class: `msg ${bad ? 'bad' : ''}`, style: { flex: 1 } }, msg || ''),
        msg ? null : h('div', { class: 'keys' },
          ids.length ? [h('span', {}, h('kbd', {}, '방향키'), '고르기'), h('span', {}, h('kbd', {}, 'Space'), '쓰기')] : null,
          h('span', {}, h('kbd', {}, 'Esc'), this.from === 'World' ? h('kbd', {}, 'I') : null, '닫기')),
        h('div', { class: 'spacer' }),
        btn('돌아가기', () => this.back(), { iconName: 'back', key: 'back' })));
    this.root.replaceChildren(h('div', { class: 'veil' }), p);
    this.nav.refresh();
  }

  actionOf(id) {
    const s = this.state;
    const kind = ITEMS[id].kind;
    if (kind === 'book') return { label: '읽기', ap: READ_AP, disabled: s.ap < READ_AP };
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
    let bad = false;
    if (it.kind === 'book') {
      if (!s.spendAp(READ_AP)) return;
      const r = s.read(id);
      sfx(r.done ? 'learn' : 'page');
      msg = r.done ? `다 읽었다! 새 마법: ${r.spell.name}` : `조금 읽었다 (${r.prog}/${r.need}). 지능이 높을수록 빨리 읽어요.`;
    } else if (it.kind === 'rbook') {
      const got = s.readRecipeBook(id);
      sfx('learn');
      msg = got.length ? `새 레시피: ${got.map((r) => ITEMS[r].name).join(', ')}` : '이미 아는 레시피였다.';
    } else {
      msg = s.useOutside(id);
      if (!msg) { msg = '지금은 쓸 수 없어요.'; bad = true; } else sfx('heal');
    }
    this.game.events.emit('state-changed');
    this.render(msg, bad);
  }

  back() {
    this.scene.stop();
    this.scene.resume(this.from);
  }
}
