// 물건 칸: 가방, 가게, 연금이 같이 쓰는 그림 칸과 상세 판
import { h, itemArt } from './dom.js';

// 물건 하나. count: 오른쪽 위 숫자, note: 아래 작은 글자, picked: 지금 상세 판에 보이는 것
export function itemTile({ id, key, name, count, note, picked, faded, cls = '', onClick }) {
  return h('button', {
    class: `tile nav ${picked ? 'picked' : ''} ${faded ? 'faded' : ''} ${cls}`, type: 'button', 'data-key': key, 'data-id': id, onclick: onClick,
  },
  itemArt(id), h('span', { class: 'nm' }, name),
  count != null ? h('span', { class: 'count' }, `${count}`) : null,
  note ? h('span', { class: 'note' }, note) : null);
}

// 목록에서 고른 칸 표시만 바꾼다 (화면을 다시 그리지 않고)
export function markPicked(root, key) {
  root.querySelectorAll('.tile').forEach((el) => el.classList.toggle('picked', el.dataset.key === key));
}
