/* ============================================================
   bird.js … 文鳥を1羽描く係
   座標は「体の半径 = 1」の世界。原点は足もとで、右向きが基本。
   ============================================================ */

// 文鳥の種類。色を変えるだけで別の種類になる
//  head:頭 shine:頭のつや cheek:ほっぺ body:体 belly:おなか
//  wing:肩の羽 quill:長い羽 tail:しっぽ
//  eye:目 line:輪郭 spots:斑点の色（なければ無地） spotsAt:斑点の場所
const BIRD_TYPES = [
  { name: '桜文鳥',       head: '#2d2e38', cheek: '#ffffff', body: '#8f98a8', belly: '#e3bdb0', wing: '#747d8f', quill: '#5f687b', shine: '#4d4f5e', tail: '#2d2e38', eye: '#1c1a20', line: '#3d4150', spots: '#ffffff', spotsAt: 'chest' },
  { name: '並文鳥',       head: '#25262f', cheek: '#ffffff', body: '#7f8a9c', belly: '#cf9f97', wing: '#667084', quill: '#525b6e', shine: '#454754', tail: '#25262f', eye: '#1c1a20', line: '#363a49' },
  { name: '白文鳥',       head: '#ffffff', cheek: '#ffffff', body: '#ffffff', belly: '#fdf4ef', wing: '#eeeaea', quill: '#f7f4f4', shine: '#ffffff', tail: '#f3efee', eye: '#1c1a20', line: '#a9a0a4' },
  { name: 'シナモン文鳥', head: '#9a5f3e', cheek: '#fffaf3', body: '#cfa27e', belly: '#f0d3bd', wing: '#b98761', quill: '#a37350', shine: '#b97b56', tail: '#8d5536', eye: '#7d1f28', line: '#7b4b32' },
  { name: 'シルバー文鳥', head: '#7d8594', cheek: '#ffffff', body: '#c3c9d2', belly: '#eee6e4', wing: '#a9b0bd', quill: '#949cab', shine: '#9aa2b0', tail: '#7d8594', eye: '#1c1a20', line: '#6a7180' },
  { name: 'クリーム文鳥', head: '#dcb58a', cheek: '#fffdf8', body: '#f2dfc4', belly: '#fdf3e6', wing: '#e6cba6', quill: '#dbbd95', shine: '#eccca6', tail: '#d8ae82', eye: '#8c2630', line: '#a98560' },
  { name: 'ごま塩文鳥',   head: '#ffffff', cheek: '#ffffff', body: '#ffffff', belly: '#fdf4ef', wing: '#eeeaea', quill: '#f7f4f4', shine: '#ffffff', tail: '#f3efee', eye: '#1c1a20', line: '#a9a0a4', spots: '#2d2e38', spotsAt: 'head' },
];

// 斑点の置き場所（x, y, 大きさ）
const SPOTS = {
  // 桜文鳥：胸の白い差し毛
  chest: [[.62, -1.2, .1], [.86, -1.08, .08], [.42, -1.04, .08], [.72, -.9, .07], [.95, -1.3, .07], [.52, -.84, .05]],
  // ごま塩文鳥：頭にぱらぱらと小さなごま
  head: [
    [.4, -2.62, .075], [.66, -2.56, .055], [.14, -2.49, .065], [.48, -2.44, .05], [.28, -2.34, .07],
    [.86, -2.44, .045], [-.06, -2.26, .055], [.12, -2.18, .045], [.6, -2.36, .04], [-.12, -2.0, .05],
    [.4, -2.2, .045],
  ],
};

// だ円を1つ塗る（何度も使うので関数にしておく）
function oval(c, x, y, rx, ry, rot, color) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

// ふちがふわっと消えるだ円。羽毛の色の境目をぼかすのに使う
function softOval(c, x, y, rx, ry, rot, color) {
  c.save();
  c.translate(x, y); c.rotate(rot); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color); g.addColorStop(.55, color); g.addColorStop(1, color + '00');
  c.fillStyle = g;
  c.beginPath(); c.arc(0, 0, 1, 0, Math.PI * 2); c.fill();
  c.restore();
}

// 羽を1枚描く。(x, y) が根元で、angle の方向に伸びる
function feather(c, x, y, length, width, angle, color, edge) {
  c.save();
  c.translate(x, y); c.rotate(angle);
  c.beginPath();
  c.moveTo(0, -width * .3);
  c.bezierCurveTo(length * .4, -width * .6, length * .85, -width * .5, length, 0);
  c.bezierCurveTo(length * .85, width * .5, length * .4, width * .55, 0, width * .3);
  c.closePath();
  c.fillStyle = color; c.fill();
  c.lineWidth = .035; c.strokeStyle = edge; c.stroke();
  c.restore();
}

// ---------- スタンプ ----------
// 羽毛をこまかく描くと重いので、種類とパーツごとに1回だけ小さな canvas に描き、
// 2回目からはそれをスタンプのように押す
const STAMP = { left: -2.7, top: -3.2, width: 4.8, height: 4.1 }; // スタンプにする範囲
let stampScale = 40; // 1マスを何ピクセルで描くか（main.js が画面に合わせて決める）
let stamps = new Map();

function resetStamps(scale) {
  stampScale = scale;
  stamps = new Map();
}

function stamp(c, type, part, draw) {
  if (!stamps.has(type)) stamps.set(type, {});
  const made = stamps.get(type);
  if (!made[part]) {
    const cv = made[part] = document.createElement('canvas');
    cv.width = Math.ceil(STAMP.width * stampScale);
    cv.height = Math.ceil(STAMP.height * stampScale);
    const k = cv.getContext('2d');
    k.scale(cv.width / STAMP.width, cv.height / STAMP.height);
    k.translate(-STAMP.left, -STAMP.top);
    k.lineJoin = k.lineCap = 'round';
    draw(k, type);
  }
  c.drawImage(made[part], STAMP.left, STAMP.top, STAMP.width, STAMP.height);
}

// ---------- 体のかたち ----------
// 輪郭を1本のなめらかな線で描く（だ円の重ね合わせだと首がくびれるため）
function bodyPath(c) {
  c.beginPath();
  c.moveTo(-.28, -2.0);                              // 首の後ろ
  c.bezierCurveTo(-.62, -1.72, -1.0, -1.3, -1.28, -.78); // 背中
  c.bezierCurveTo(-1.1, -.5, -.72, -.32, -.3, -.26);     // しっぽの付け根
  c.bezierCurveTo(.42, -.14, 1.02, -.5, 1.1, -1.08);     // おなか〜胸
  c.bezierCurveTo(1.14, -1.42, 1.05, -1.62, .92, -1.8);  // のど
  c.closePath();
}
function headPath(c) {
  c.beginPath();
  c.moveTo(1.16, -2.12);                             // くちばしの付け根
  c.bezierCurveTo(1.1, -2.52, .82, -2.8, .44, -2.8);     // おでこ〜頭のてっぺん
  c.bezierCurveTo(-.02, -2.8, -.36, -2.42, -.38, -1.96); // 後頭部
  c.bezierCurveTo(-.36, -1.6, .02, -1.36, .4, -1.36);    // 首
  c.bezierCurveTo(.8, -1.36, 1.12, -1.66, 1.16, -2.12);  // のど
  c.closePath();
}

/*
  文鳥を描く。pose（ポーズ）の中身：
    face    … 向き。1で右、-1で左（途中の値だと、くるっと振り向く途中）
    pitch   … 前かがみの角度。ごはんを食べるときに大きくする
    head    … 首をかしげる角度
    preen   … 0〜1。1で背中の羽づくろい（頭が後ろを向く）
    puff    … 0〜1。ふくらみ具合
    squash  … 着地したときのつぶれ具合
    flying  … 飛んでいるか
    flap    … 羽ばたきの進み具合
    blink   … 目を閉じているか
*/
function drawBird(c, t, pose) {
  c.save();
  // 完全に真横を向くと厚みが0になって消えるので、最低限の厚みを残す
  const face = Math.abs(pose.face) < .35 ? .35 * (pose.face < 0 ? -1 : 1) : pose.face;
  const puff = 1 + pose.puff * .13;
  c.scale(face * puff * (1 + pose.squash * .22), puff * (1 - pose.squash * .22));
  c.lineJoin = c.lineCap = 'round';

  if (!pose.flying) drawLegs(c); // 飛んでいるときは足をしまう

  // --- ここから体。前かがみは腰を中心に回す ---
  c.translate(0, -.6);
  c.rotate(pose.pitch);
  c.translate(0, .6);

  if (pose.flying) drawWing(c, t, pose.flap, true); // 奥の羽
  stamp(c, t, 'tail', drawTail);

  // 首を中心に頭を回す準備。羽づくろい中は後ろを向く
  const inHead = draw => {
    c.save();
    c.translate(.3, -1.65);
    c.rotate(pose.head - pose.preen * .3);
    const turn = 1 - pose.preen * 1.9;
    c.scale(Math.abs(turn) < .35 ? .35 * (turn < 0 ? -1 : 1) : turn, 1);
    c.translate(-.3, 1.65);
    draw();
    c.restore();
  };

  // 輪郭は先にまとめて引く。あとから塗りを重ねるので、首に線が残らない
  c.lineWidth = .1; c.strokeStyle = t.line;
  bodyPath(c); c.stroke();
  inHead(() => { headPath(c); c.stroke(); });

  stamp(c, t, 'body', drawBody);
  inHead(() => {
    if (pose.blink) stamp(c, t, 'headBlink', (k, t) => drawHead(k, t, true));
    else stamp(c, t, 'head', (k, t) => drawHead(k, t, false));
  });

  if (pose.flying) drawWing(c, t, pose.flap, false); // 手前の羽
  else stamp(c, t, 'foldedWing', drawFoldedWing);
  c.restore();
}

function drawLegs(c) {
  for (const [x, color] of [[-.12, '#d98585'], [.3, '#ee9f9a']]) {
    c.strokeStyle = color;
    c.lineWidth = .12;
    c.beginPath();
    c.moveTo(x - .04, -.42); c.lineTo(x + .03, -.05); // すね
    c.stroke();
    c.lineWidth = .085;
    c.beginPath();                                    // 前に3本、後ろに1本の指
    c.moveTo(x + .03, -.05); c.lineTo(x + .36, .0);
    c.moveTo(x + .03, -.05); c.lineTo(x + .3, .09);
    c.moveTo(x + .03, -.05); c.lineTo(x + .1, .11);
    c.moveTo(x + .03, -.05); c.lineTo(x - .2, .02);
    c.stroke();
  }
}

function drawTail(c, t) {
  // 細長い羽を少しずつずらして重ねる
  for (let i = 0; i < 4; i++) {
    feather(c, -.8, -.78 + i * .06, 1.36 - i * .07, .34, Math.PI - .3 - i * .055, t.tail, t.line);
  }
  // しっぽの付け根の下側は、どの文鳥も白っぽくふわふわ
  feather(c, -.6, -.52, .82, .3, Math.PI - .12, '#fffaf6', '#d9cfd0');
}

function drawBody(c, t) {
  c.save();
  bodyPath(c);
  c.fillStyle = t.body; c.fill();
  c.clip(); // ここから先は体の内側だけに塗る

  // おなかの色は、胸の灰色からぼんやり移り変わる
  softOval(c, .22, -.52, 1.12, .62, -.22, t.belly);
  softOval(c, -.62, -.36, .5, .3, .3, '#fffaf6');
  // 光は左上から。背中に明るさ、おなかの下に影をつける
  c.globalAlpha = .3;
  softOval(c, .74, -1.28, .5, .42, 0, '#ffffff');
  c.globalAlpha = 1;
  const shade = c.createLinearGradient(.2, -1.1, .02, -.2);
  shade.addColorStop(0, 'rgba(52,38,62,0)');
  shade.addColorStop(1, 'rgba(52,38,62,.26)');
  c.fillStyle = shade;
  c.fillRect(-2, -3, 4, 3);

  // 羽毛の流れ。短い線をうすく重ねる
  c.beginPath();
  for (const [x, y] of DOWN) { c.moveTo(x, y); c.quadraticCurveTo(x - .03, y + .09, x - .12, y + .13); }
  c.lineWidth = .028; c.strokeStyle = t.line; c.globalAlpha = .28; c.stroke();
  c.globalAlpha = 1;

  drawSpots(c, t, 'chest');
  c.restore();
}

// 胸からおなかの羽毛の位置
const DOWN = [
  [.95, -1.32], [.72, -1.22], [.98, -1.02], [.8, -.96], [.58, -1.0], [.9, -.74], [.68, -.7], [.44, -.76],
  [.72, -.48], [.5, -.46], [.26, -.52], [.3, -.32], [.04, -.38], [-.2, -.42],
];

function drawHead(c, t, blink) {
  drawBeak(c);

  c.save();
  headPath(c);
  // 頭のてっぺんに少しだけ光を当てて、丸みを出す
  const g = c.createRadialGradient(.5, -2.5, .05, .42, -2.1, .95);
  g.addColorStop(0, t.shine); g.addColorStop(.6, t.head); g.addColorStop(1, t.head);
  c.fillStyle = g; c.fill();
  c.clip();

  // ほっぺ。目の下から後ろへ広がる、しずく形
  c.beginPath();
  c.moveTo(.88, -1.84);
  c.bezierCurveTo(.72, -1.98, .5, -2.02, .42, -2.16);
  c.bezierCurveTo(.2, -2.34, -.14, -2.2, -.16, -1.94);
  c.bezierCurveTo(-.14, -1.66, .12, -1.5, .4, -1.52);
  c.bezierCurveTo(.66, -1.54, .84, -1.66, .88, -1.84);
  c.fillStyle = t.cheek; c.fill();
  c.lineWidth = .05; c.strokeStyle = t.cheek; c.globalAlpha = .45; c.stroke(); // ふちを少しなじませる
  c.globalAlpha = 1;
  drawSpots(c, t, 'head');
  c.globalAlpha = .13;
  softOval(c, .34, -1.42, .55, .16, 0, '#5b5066'); // あごの下の影
  c.globalAlpha = 1;
  c.restore();

  drawEye(c, t, .7, -2.16, blink);
}

function drawBeak(c) {
  // 根元は濃い紅色、先とふちは白っぽく透ける
  const g = c.createLinearGradient(1.0, -2.1, 1.74, -1.86);
  g.addColorStop(0, '#d42f4c'); g.addColorStop(.55, '#ec6276'); g.addColorStop(1, '#f8c3bd');

  c.lineWidth = .045; c.strokeStyle = '#a92f4a';
  // 下のくちばし
  c.beginPath();
  c.moveTo(.98, -1.98); c.lineTo(1.66, -1.93);
  c.quadraticCurveTo(1.4, -1.66, .98, -1.62);
  c.closePath();
  c.fillStyle = g; c.fill();
  c.fillStyle = 'rgba(120,20,50,.2)'; c.fill(); // 影になるので少し暗く
  c.stroke();

  // 上のくちばし。文鳥のくちばしは、まっすぐで太い三角形
  c.beginPath();
  c.moveTo(.98, -2.5);
  c.bezierCurveTo(1.26, -2.44, 1.56, -2.22, 1.76, -1.93);
  c.quadraticCurveTo(1.4, -1.99, .98, -1.95);
  c.closePath();
  c.fillStyle = g; c.fill();
  c.stroke();

  // つや
  c.beginPath();
  c.moveTo(1.2, -2.32); c.quadraticCurveTo(1.38, -2.25, 1.52, -2.11);
  c.lineWidth = .07; c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke();
}

function drawEye(c, t, x, y, blink) {
  const RING = '#e2566a';
  if (blink) {
    c.beginPath();
    c.arc(x, y - .03, .15, .25, Math.PI - .25);
    c.lineWidth = .075; c.strokeStyle = RING; c.stroke();
    return;
  }
  // 赤いアイリング。小さな粒が輪になっている
  oval(c, x, y, .19, .185, 0, RING);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    oval(c, x + Math.cos(a) * .167, y + Math.sin(a) * .163, .03, .03, 0, i % 2 ? '#f08a94' : RING);
  }
  oval(c, x, y, .143, .143, 0, '#17131a');
  softOval(c, x, y + .04, .12, .1, 0, t.eye);
  oval(c, x + .045, y - .055, .046, .046, 0, '#ffffff');
  oval(c, x - .05, y + .06, .02, .02, 0, 'rgba(255,255,255,.6)');
}

// 斑点。頭の動きについていくよう、頭と胸で描くタイミングを分けている
function drawSpots(c, t, place) {
  if (t.spotsAt !== place) return;
  for (const [x, y, r] of SPOTS[place]) oval(c, x, y, r, r * .75, .4, t.spots);
}

// ---------- たたんだ羽 ----------
function drawFoldedWing(c, t) {
  // 体に落ちる影
  c.globalAlpha = .25;
  softOval(c, -.3, -.78, .95, .34, -.42, '#3a2f4a');
  c.globalAlpha = 1;

  // 長い風切羽を、しっぽへ向かって重ねる
  for (let i = 0; i < 5; i++) {
    feather(c, -.3 + i * .07, -1.02 + i * .075, 1.36 - i * .16, .3, Math.PI - .42 + i * .035, t.quill, t.line);
  }
  // 肩をおおう羽
  c.beginPath();
  c.moveTo(.36, -1.42);
  c.bezierCurveTo(.5, -1.0, .1, -.62, -.5, -.62);
  c.quadraticCurveTo(-.78, -.66, -.92, -.76);
  c.bezierCurveTo(-.72, -1.2, -.2, -1.72, .36, -1.42);
  const g = c.createLinearGradient(-.1, -1.55, -.1, -.6);
  g.addColorStop(0, t.wing); g.addColorStop(1, t.quill);
  c.fillStyle = g; c.fill();
  c.lineWidth = .045; c.strokeStyle = t.line; c.stroke();
  // うろこのように並ぶ小さな羽
  c.beginPath();
  for (const [x, y] of [[.12, -1.3], [.2, -1.06], [-.12, -1.22], [-.06, -.96], [-.38, -1.06], [-.3, -.82], [-.62, -.88], [.04, -.8]]) {
    c.moveTo(x + .02, y - .1); c.quadraticCurveTo(x - .19, y - .04, x - .05, y + .12); c.quadraticCurveTo(x + .04, y + .12, x + .09, y + .06);
  }
  c.lineWidth = .035; c.globalAlpha = .5; c.stroke();
  c.globalAlpha = 1;
}

// ---------- 広げた羽 ----------
// flap の sin で上げ下げする
function drawWing(c, t, flap, far) {
  c.save();
  c.translate(far ? .2 : -.02, -1.5);
  c.rotate(Math.sin(flap) * .95 - .7 + (far ? .2 : 0)); // 顔にかぶらない範囲で動かす
  stamp(c, t, far ? 'farWing' : 'nearWing', (k, t) => drawOpenWing(k, t, far));
  c.restore();
}

function drawOpenWing(c, t, far) {
  // 風切羽。後ろ側から順に重ねて、扇のように広げる
  for (let i = 8; i >= 0; i--) {
    const k = i / 8;
    feather(c, -.12 + k * .02, -.72 + k * .62, 1.46 - k * .5, .36, -2.1 - k * 1.25, far ? t.tail : t.quill, t.line);
  }
  // 根元をおおう短い羽
  c.beginPath();
  c.moveTo(.42, .02);
  c.bezierCurveTo(.4, -.55, .12, -1.0, -.42, -1.34);
  c.bezierCurveTo(-.62, -.95, -.72, -.4, -.48, .16);
  c.quadraticCurveTo(0, .3, .42, .02);
  c.fillStyle = far ? t.tail : t.wing; c.fill();
  c.lineWidth = .045; c.strokeStyle = t.line; c.stroke();
  if (!far) {
    c.beginPath();
    for (const [x, y] of [[-.3, -.95], [-.08, -.75], [-.4, -.62], [-.15, -.45], [-.42, -.28], [.1, -.42], [-.12, -.12]]) {
      c.moveTo(x + .07, y - .12); c.quadraticCurveTo(x - .14, y - .06, x - .08, y + .12);
    }
    c.lineWidth = .035; c.globalAlpha = .55; c.stroke();
  }
}

// ---------- まぎれこんでくる「JS」 ----------
// 文字に羽だけ生えたもの。足も目もない。pose は文鳥と同じものを使う
const JS_WING = { wing: '#fffdf2', quill: '#fbf5e0', tail: '#e9e2c4', line: '#6b6440' };

function drawFlyingJS(c, pose) {
  c.save();
  c.scale(1 + pose.squash * .22, 1 - pose.squash * .22);
  c.translate(0, -.6);
  c.rotate((pose.pitch * .6 + pose.head) * (pose.face < 0 ? -1 : 1));
  c.translate(0, .6);

  // 羽は左右に1枚ずつ。とまっているときも、たまにパタパタする
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * .85, -.1);
    c.scale(side * -.85, .85);
    drawWing(c, JS_WING, pose.flap, false);
    c.restore();
  }

  // 文字は大きなフォントで書いてから縮める（小さすぎるフォントは崩れるため）
  c.scale(.024, .024);
  c.font = '900 100px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.lineWidth = 13; c.strokeStyle = '#3a3626'; c.strokeText('JS', 0, -4);
  c.fillStyle = '#f7df1e'; c.fillText('JS', 0, -4);
  c.restore();
}

// ---------- ダブルクォーテーションで囲まれた文鳥 ----------
// 文鳥の左右に " をつける。文鳥が向きを変えても " は裏返らない
function drawQuotes(c, pose) {
  c.save();
  c.lineJoin = 'round';
  const lift = pose.puff * .2; // ふくらむと、少し押し広げられる
  c.beginPath();
  for (const side of [-1, 1]) {
    for (const dx of [-.23, .23]) {
      const x = side * (1.85 + lift) + dx, y = -3.0 - lift;
      c.moveTo(x - .15, y); c.lineTo(x + .15, y);
      c.lineTo(x + .08, y + .85); c.lineTo(x - .08, y + .85);
      c.closePath();
    }
  }
  // 白フチ → 中身 の順。どんな背景の上でも読めるようにする
  c.lineWidth = .3; c.strokeStyle = '#ffffff'; c.stroke();
  c.fillStyle = '#2b2a33'; c.fill();
  c.restore();
}

// ---------- 種類名 ----------
// 白フチつきの小さな文字。x, y は文字の真ん中
function drawName(c, name, x, y, size, alpha) {
  c.save();
  c.globalAlpha = alpha;
  c.font = `700 ${size}px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", "Yu Gothic UI", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = size * .32; c.strokeStyle = '#fffdf6'; c.strokeText(name, x, y);
  c.fillStyle = '#43352c'; c.fillText(name, x, y);
  c.restore();
}
