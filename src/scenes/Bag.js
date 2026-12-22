import Phaser from 'phaser';
import { ITEMS } from '../data.js';
import {
  mount, h, icon, itemArt, keyNav, btn, apCost, sceneArt,
} from '../dom.js';
import { itemTile, markPicked } from '../tiles.js';
import { sfx } from '../sound.js';

const KIND_ORDER = ['book', 'rbook', 'food', 'gift', 'use', 'perm', 'part', 'sell', 'mat'];
const KIND_NAME = {
  book: '마법서', rbook: '연금 노트', food: '요리', gift: '선물', use: '물약과 전투 도구', perm: '영약', part: '등불 부품', sell: '팔 물건', mat: '재료',
};
const KIND_NOTE = {
  use: '전투에서 아이템으로 써요.', sell: '마을 장터에서 팔아요.', mat: '가마솥에 넣거나 의뢰에 써요.',
};
const READ_AP = 2;

// 가방: 가진 것 보기, 요리 먹기, 회복약 마시기, 마법서 읽기 (행동력 2)
// 오두막에서도, 필드에서(I 키)도 연다. 닫으면 연 장면으로 돌아간다.
export class BagScene extends Phaser.Scene {
  constructor() { super('Bag'); }

  get state() { return this.registry.get('state'); }

  init(data) { this.from = (data && data.from) || 'HutMenu'; }

  create() {
    this.root = mount(this, 'bag-root');
    this.nav = keyNav(this, this.root, { back: () => this.back(), onArrow: (el) => { if (el.dataset.id) this.choose(el.dataset.id); } });
    this.pick = null;
    this.render('');
    // 필드에서 I 로 열었으면 I 로 닫을 수도 있다
    const onKey = (e) => { if (e.code === 'KeyI' && !e.repeat && this.from === 'World') this.back(); };
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
  }

  choose(id) {
    this.pick = id;
    markPicked(this.root, id);
    this.root.querySelector('.detail').replaceChildren(...this.detail());
  }

  render(msg, bad = false) {
    const s = this.state;
    const ids = Object.keys(s.inv).sort((a, b) => KIND_ORDER.indexOf(ITEMS[a].kind) - KIND_ORDER.indexOf(ITEMS[b].kind));
    if (!ids.includes(this.pick)) this.pick = ids[0] || null;
    this.nav.lastKey = this.pick;
    const tiles = ids.map((id) => itemTile({
      id, key: id, name: ITEMS[id].name, count: s.count(id), picked: id === this.pick,
      // 고른 것을 한 번 더 누르면 바로 쓴다
      onClick: () => { const a = this.actionOf(id); if (this.pick === id && a && !a.disabled) this.use(id); else this.choose(id); },
    }));
    this.root.replaceChildren(
      this.from === 'World' ? h('div', { class: 'full veil' }) : sceneArt('hut', { zoom: 2.3, at: '50% 50%' }), h('div', { class: 'full deep' }),
      h('header', { class: 'page-head' },
        h('h2', {}, '가방'),
        h('div', { class: 'spacer' }),
        h('span', { class: 'chipc' }, h('img', { src: 'assets/hd/coin.webp', alt: '' }), `${s.coin}냥`),
        h('span', { class: 'chipc' }, icon('i-heart', 'tiny'), `${s.hp}/${s.maxHp}`),
        h('span', { class: 'chipc' }, icon('i-mana', 'tiny'), `${s.mp}/${s.maxMp}`),
        h('span', { class: 'chipc' }, apCost(s.ap), ' 행동력 남음')),
      ids.length
        ? h('div', { class: 'split' }, h('div', { class: 'tiles c6' }, tiles), h('div', { class: 'detail' }, this.detail()))
        : h('div', { class: 'tiles-empty' }, '가방이 비어 있어요. 숲에서 재료를 모아 보세요.'),
      h('footer', { class: 'page-foot' },
        h('div', { class: 'keys' },
          h('span', {}, h('kbd', {}, '방향키'), '고르기'), h('span', {}, h('kbd', {}, 'Space'), '쓰기'),
          h('span', {}, h('kbd', {}, 'Esc'), this.from === 'World' ? h('kbd', {}, 'I') : null, '닫기')),
        h('div', { class: `msg ${bad ? 'bad' : ''}` }, msg || ''),
        btn('돌아가기', () => this.back(), { iconName: 'back', key: 'back' })));
    this.nav.refresh();
  }

  // 오른쪽: 고른 물건의 설명과 쓰기 단추
  detail() {
    const s = this.state;
    const id = this.pick;
    const it = ITEMS[id];
    const act = this.actionOf(id);
    const prog = s.reading[id] || 0;
    return [
      h('div', { class: 'show' }, itemArt(id)),
      h('h3', {}, it.name, h('small', {}, ` ×${s.count(id)}`)),
      h('p', { class: 'kind' }, KIND_NAME[it.kind]),
      h('p', { class: 'muted' }, it.desc || KIND_NOTE[it.kind] || ''),
      it.kind === 'book' ? h('div', { class: 'goal' },
        h('div', { class: 't' }, h('span', {}, '읽은 정도'), h('em', {}, `${prog}/${it.need}`)),
        h('div', { class: 'gtrack' }, h('i', { style: { width: `${(100 * prog) / it.need}%` } }))) : null,
      h('div', { class: 'spacer' }),
      act ? btn(act.label, () => this.use(id), { cls: 'gold', key: 'use', disabled: act.disabled, iconName: act.iconName })
        : it.desc && KIND_NOTE[it.kind] ? h('p', { class: 'muted' }, KIND_NOTE[it.kind]) : null,
      act && act.why ? h('p', { class: 'note' }, act.why) : null,
    ].filter(Boolean);
  }

  actionOf(id) {
    const s = this.state;
    const { kind } = ITEMS[id];
    if (kind === 'book') return { label: `읽기 (행동력 ${READ_AP})`, iconName: 'book', disabled: s.ap < READ_AP, why: s.ap < READ_AP ? '행동력이 모자라요.' : '' };
    if (kind === 'rbook') return { label: '읽기', iconName: 'book' };
    if (kind === 'food') return { label: '먹기', iconName: 'bowl' };
    if (kind === 'gift') return { label: '정령에게 주기', iconName: 'heart-line', disabled: !s.partner, why: s.partner ? '' : '아직 동료 정령이 없어요.' };
    if (id === 'potion' || id === 'hipotion') return { label: '마시기', iconName: 'flask', disabled: s.hp >= s.maxHp, why: s.hp >= s.maxHp ? 'HP가 이미 가득해요.' : '' };
    if (id === 'ether') return { label: '마시기', iconName: 'flask', disabled: s.mp >= s.maxMp, why: s.mp >= s.maxMp ? 'MP가 이미 가득해요.' : '' };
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
