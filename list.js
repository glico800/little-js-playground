/* ============================================================
   list.js … 種類一覧のポップアップ
   「まだ見ていない子がいるかも」と、ずっと待たなくていいように、
   めったに来ない子も含めて全部のせる
   ============================================================ */

const listDialog = document.getElementById('list');

// 絵を描くときの、じっとしているポーズ
const STILL = { face: 1, pitch: 0, head: 0, preen: 0, puff: 0, squash: 0, flying: false, flap: 1.3, blink: false };

const LIST = [
  ...BIRD_TYPES.map(type => ({ name: type.name, draw: c => drawBird(c, type, STILL) })),
  { name: '" " つきの文鳥', rare: true, draw: c => { drawBird(c, BIRD_TYPES[0], STILL); drawQuotes(c, STILL); } },
  { name: 'JS', rare: true, draw: c => drawFlyingJS(c, STILL) },
];

function buildList() {
  const width = 92, height = 74, size = 18; // 1マスの絵の大きさ
  const dpr = Math.min(devicePixelRatio || 1, 3);

  // 庭より大きく描くので、一覧用にこまかいスタンプを作る。終わったら庭用に戻す
  const garden = { stampScale, stamps };
  resetStamps(size * dpr);

  for (const item of LIST) {
    const li = document.createElement('li');
    const cv = document.createElement('canvas');
    cv.width = width * dpr; cv.height = height * dpr;
    const c = cv.getContext('2d');
    c.scale(size * dpr, size * dpr);
    c.translate(width / size / 2 + .1, height / size - .45);
    item.draw(c);

    const name = document.createElement('span');
    name.textContent = item.name;
    li.append(cv, name);
    if (item.rare) {
      const note = document.createElement('small');
      note.textContent = 'たまに来る';
      li.append(note);
    }
    listDialog.querySelector('ul').append(li);
  }
  ({ stampScale, stamps } = garden);
}

document.getElementById('open-list').addEventListener('click', () => {
  if (!listDialog.querySelector('li')) buildList(); // 絵は最初に開いたときだけ描く
  listDialog.showModal();
});

// ×ボタンか、ポップアップの外側をタップすると閉じる
listDialog.addEventListener('click', e => {
  if (e.target === listDialog || e.target.closest('.close')) listDialog.close();
});
