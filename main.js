/* ============================================================
   Little JS Playground
   JS は JavaScript ではなく Java Sparrow（文鳥）。
   餌台をタップすると文鳥が飛んでくる。それだけ。
   ============================================================ */

// ---------- 調整用の数字 ----------
const CONFIG = {
  birdSize: 13.5,       // 文鳥の大きさ（体の半径）
  comeMin: 2,           // 1回のタップで来る数（最小）
  comeMax: 3,           // 　　〃　　　　　（最大）
  jsChance: .1,         // 1回のタップで、文鳥にまぎれてJSが飛んでくる確率
  quoteChance: .15,     // 　　〃　　、" " で囲まれた文鳥がまぎれる確率
  seedPerPeck: .011,    // 1回つつくと減るごはんの量（全体を1として）
  flyInTime: [1.5, 2.3],// 飛んでくるのにかかる秒数
  flyOutTime: [1.3, 1.9],
};

// 餌台の置き場所（画面に対する割合）。縦長の画面と横長の画面で変える
const LAYOUT = {
  tall: { hanging: [.29, .285], house: [.71, .475], stump: [.28, .63], stone: [.7, .81] },
  wide: { hanging: [.15, .46], house: [.4, .56], stump: [.63, .71], stone: [.86, .6] },
};

// お皿の上で文鳥がとまれる場所。前後にずらすと、ぎゅうぎゅうでも見やすい
const SLOTS = [[-54, -3], [-27, 6], [0, -4], [27, 6], [54, -3]];

const canvas = document.getElementById('garden');
const ctx = canvas.getContext('2d');
const background = document.createElement('canvas'); // 動かない背景の置き場
const hint = document.getElementById('hint');

let W = 0, H = 0, unit = 1;
let birds = [];
let crumbs = []; // 飛びちるごはんの粒

// ---------- 小さな道具 ----------
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- 餌台を用意する ----------
const feeders = Object.keys(FEEDER_TYPES).map((type, i) => {
  const button = document.createElement('button');
  button.setAttribute('aria-label', `餌台${i + 1}にごはんを入れる`);
  // 指が触れた瞬間に反応させる。click はキーボード操作のときだけ使う
  button.addEventListener('pointerdown', () => feed(f));
  button.addEventListener('click', e => { if (e.detail === 0) feed(f); });
  document.getElementById('feeders').append(button);
  const f = {
    type, button,
    x: 0, y: 0, scale: 1, rope: 0,
    seeds: 0,             // 残りのごはん（0〜1）
    shown: '0', pop: 0,   // 札に出ている文字と、そのはずみ
    shake: 0, speed: 0,   // ゆれ（ばねの位置と速さ）
  };
  return f;
});

// ---------- 画面サイズに合わせる ----------
function resize() {
  W = innerWidth; H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2.5);
  const tall = W < H * .95;
  unit = clamp(tall ? Math.min(W / 390, H / 700) : Math.min(W / 860, H / 480), .55, 1.9);

  for (const cv of [canvas, background]) { cv.width = W * dpr; cv.height = H * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  resetStamps(CONFIG.birdSize * 1.25 * unit * dpr); // 少し大きめに作ると、回しても荒れない

  const branchY = 58 * unit;
  for (const f of feeders) {
    const [x, y] = LAYOUT[tall ? 'tall' : 'wide'][f.type];
    f.x = W * x; f.y = H * y;
    f.scale = unit;
    f.rope = (f.y - branchY) / unit;
    // 透明ボタンを餌台に重ねる（文鳥がいる高さまで含める）
    const s = f.button.style, w = 184 * unit, up = 84 * unit, down = 66 * unit;
    s.left = f.x - w / 2 + 'px'; s.top = f.y - up + 'px';
    s.width = w + 'px'; s.height = up + down + 'px';
  }

  const b = background.getContext('2d');
  b.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawGarden(b, W, H, unit, H * (tall ? .37 : .5));
  drawBranch(b, feeders[0].x, branchY, unit);
}

// ---------- 餌台をタップしたとき ----------
function feed(f) {
  hint.classList.add('hide');
  f.seeds = 1;
  f.speed += f.type === 'hanging' ? pick([-1, 1]) * 1.1 : 60;

  // ごはんがパラパラ落ちる
  for (let i = 0; i < 16; i++) {
    crumbs.push({
      x: f.x + rand(-46, 46) * f.scale, y: f.y - rand(50, 100) * f.scale,
      vx: rand(-14, 14), vy: rand(0, 60), floor: f.y + rand(-7, 9) * f.scale, life: 1.2,
    });
  }

  // もういる文鳥は、よろこんで跳ねる
  for (const b of birds) if (b.feeder === f && b.state === 'stay') act(b, 'hop', b.slot);

  // 空いている場所に 2〜3羽 呼ぶ
  const used = birds.filter(b => b.feeder === f && b.state !== 'leave').map(b => b.slot);
  const free = SLOTS.map((_, i) => i).filter(i => !used.includes(i)).sort(() => Math.random() - .5);
  const count = Math.floor(rand(CONFIG.comeMin, CONFIG.comeMax + 1));
  // 当たりが出たら、1羽目が変わった子になる
  const luck = Math.random();
  const special = luck < CONFIG.jsChance ? 'js'
    : luck < CONFIG.jsChance + CONFIG.quoteChance ? 'quoted' : '';
  free.slice(0, count).forEach((slot, i) => callBird(f, slot, i * .28 + rand(.1, .3), i === 0 ? special : ''));
}

// 種類がかたよらないよう、全種類を混ぜた山から1枚ずつ引く
let typeDeck = [];
function nextType() {
  if (!typeDeck.length) typeDeck = [...BIRD_TYPES].sort(() => Math.random() - .5);
  return typeDeck.pop();
}

// 札の数字は、この値を足し算したもの
const COUNT = {
  '': 1,             // ふつうの文鳥は 数値の 1
  quoted: "1",       // " " で囲まれた文鳥は 文字列の "1"
  js: Number('JS'),  // JSは数に直せないので NaN
};

function callBird(f, slot, delay, special) {
  const isJS = special === 'js';
  // 餌台に近いほうの画面の端から来ることが多い
  const side = Math.random() < clamp(f.x / W, .2, .8) ? 1 : -1;
  const b = {
    isJS, quoted: special === 'quoted',
    count: COUNT[special],
    type: isJS ? null : nextType(), size: CONFIG.birdSize * rand(.93, 1.08),
    feeder: f, slot, state: 'come',
    lx: SLOTS[slot][0], ly: SLOTS[slot][1], // 餌台の上での位置
    dir: -side,                              // 向きたい方向
    blinkIn: rand(1, 4),
    pose: { face: -side, pitch: 0, head: 0, preen: 0, puff: 0, squash: 0, flying: true, flap: rand(0, 6), blink: false },
  };
  const from = { x: side > 0 ? W + 50 : -50, y: f.y - rand(60, 260) * unit };
  startFlight(b, from, perchPoint(b), delay, rand(...CONFIG.flyInTime));
  birds.push(b);
}

// 餌台の上の位置を、画面の座標に直す
function perchPoint(b) {
  return { x: b.feeder.x + b.lx * b.feeder.scale, y: b.feeder.y + b.ly * b.feeder.scale };
}

function startFlight(b, from, to, delay, time) {
  b.flight = { from, to, t: -delay / time, time, bend: rand(40, 110) * unit, wave: rand(4, 9) * unit };
  b.x = from.x; b.y = from.y;
}

// ---------- 飛んでいるとき ----------
let landCount = 0;
function updateFlight(b, dt) {
  const fl = b.flight, coming = b.state === 'come';
  fl.t += dt / fl.time;
  if (fl.t < 0) return; // まだ出番待ち

  const t = Math.min(fl.t, 1);
  // 来るときは減速しながら、帰るときは加速しながら
  const e = coming ? 1 - (1 - t) ** 2 : t ** 1.6;
  const px = b.x, py = b.y;
  const to = coming ? perchPoint(b) : fl.to; // 画面サイズが変わっても着地点を見失わない

  // 山なりのカーブ＋小鳥らしい上下の波
  const arch = Math.sin(e * Math.PI) * fl.bend;
  b.x = fl.from.x + (to.x - fl.from.x) * e;
  b.y = fl.from.y + (to.y - fl.from.y) * e - arch + Math.sin(t * 22) * fl.wave * Math.sin(t * Math.PI);

  // 進む向きに体をかたむける。着地の直前は体を起こしてブレーキ
  const p = b.pose;
  const slope = Math.atan2(b.y - py, Math.abs(b.x - px) + .001);
  const brake = coming ? clamp((t - .72) / .28, 0, 1) : 0;
  p.pitch = (clamp(slope, -.6, .6) * .6 + .28) * (1 - brake) - .3 * brake;
  p.flap += dt * (coming ? 30 + brake * 14 : 40);
  p.face = b.dir;

  if (t < 1) return;
  if (!coming) { b.gone = true; return; }

  // 着地！ 餌台もゆれる
  b.state = 'stay';
  b.nameAlpha = SLOTS[b.slot][1] > 0 ? 0 : 1;
  b.landed = ++landCount; // 何番目にとまったか（足し算の順番になる）
  p.flying = false; p.pitch = 0; p.squash = 1;
  b.feeder.speed += b.feeder.type === 'hanging' ? b.lx / 54 * -.45 : 22;
  act(b, 'look');
}

// ---------- 餌台の上ですごすとき ----------
// しぐさを1つ始める
function act(b, name, slot) {
  b.act = { name, t: 0, pecked: 0 };
  const a = b.act;
  if (name === 'peck')  { a.count = Math.floor(rand(2, 6)); a.time = a.count * .27; }
  if (name === 'look')  { a.time = rand(.5, 1.5); a.tilt = rand(-.38, .3); if (Math.random() < .5) b.dir *= -1; }
  if (name === 'puff')  { a.time = rand(1.1, 1.7); }
  if (name === 'preen') { a.time = rand(1.2, 2.2); }
  if (name === 'hop')   {
    a.time = .32; a.from = [b.lx, b.ly]; a.to = SLOTS[slot];
    if (slot !== b.slot) b.nameAlpha = 0; // 名前の場所が変わるので、いったん消して出し直す
    if (slot !== b.slot) b.dir = slot > b.slot ? 1 : -1;
    b.slot = slot;
  }
}

// 次のしぐさを選ぶ。食いしん坊なので、つつく確率を高めに
function nextAct(b) {
  const r = Math.random();
  if (r < .5) return act(b, 'peck');
  if (r < .72) return act(b, 'look');
  if (r < .8) return act(b, 'puff');
  if (r < .88) return act(b, 'preen');
  // となりが空いていれば、ぴょんと移る
  const used = birds.filter(o => o.feeder === b.feeder && o.state !== 'leave').map(o => o.slot);
  const next = [b.slot - 1, b.slot + 1].filter(i => SLOTS[i] && !used.includes(i));
  act(b, 'hop', next.length ? pick(next) : b.slot);
}

function updateStay(b, dt) {
  const p = b.pose, a = b.act, f = b.feeder;
  a.t += dt / a.time;
  const t = Math.min(a.t, 1);

  // それぞれのしぐさが目指すポーズ
  let pitch = 0, head = 0, preen = 0, puff = 0;
  b.jump = 0;
  if (a.name === 'peck') {
    const beat = t * a.count;
    pitch = Math.sin((beat % 1) * Math.PI) ** .7 * 1.12;
    // 1回つつき終わるごとに、ごはんが少し減って殻が飛ぶ
    if (Math.floor(beat + .5) > a.pecked) {
      a.pecked++;
      f.seeds = Math.max(0, f.seeds - CONFIG.seedPerPeck);
      const at = perchPoint(b);
      if (f.seeds > 0) crumbs.push({
        x: at.x + b.dir * 24 * f.scale, y: at.y - 3, vx: rand(-40, 40), vy: rand(-90, -40),
        floor: at.y + 4, life: .5,
      });
    }
  }
  if (a.name === 'look') head = a.tilt * Math.min(1, Math.sin(t * Math.PI) * 2.5);
  if (a.name === 'puff') {
    puff = Math.min(1, Math.sin(t * Math.PI) * 1.8);
    if (t > .55 && t < .85) head = Math.sin(t * 90) * .16; // ぶるぶるっ
  }
  if (a.name === 'preen') {
    preen = Math.min(1, Math.sin(t * Math.PI) * 3);
    head = Math.sin(t * 34) * .09 * preen;
  }
  if (a.name === 'hop') {
    b.lx = a.from[0] + (a.to[0] - a.from[0]) * t;
    b.ly = a.from[1] + (a.to[1] - a.from[1]) * t;
    b.jump = Math.sin(t * Math.PI) * 13;
  }

  // 目指すポーズへなめらかに近づける（つつきだけは素早く）
  const k = 1 - Math.exp(-dt * 16);
  p.pitch += (pitch - p.pitch) * (1 - Math.exp(-dt * 38));
  p.head += (head - p.head) * (a.name === 'puff' ? 1 : k);
  p.preen += (preen - p.preen) * k;
  p.puff += (puff - p.puff) * k;
  p.face += (b.dir - p.face) * k;
  p.squash *= Math.exp(-dt * 11);
  // JSは羽をたためないので、とまっていてもゆっくり動かす
  if (b.isJS) p.flap += dt * (a.name === 'puff' ? 30 : 5);

  // 名前をふわっと出す
  if (a.name !== 'hop') b.nameAlpha = Math.min(1, b.nameAlpha + dt * 5);

  // まばたき
  b.blinkIn -= dt;
  p.blink = b.blinkIn < .12;
  if (b.blinkIn < 0) b.blinkIn = rand(1.5, 5);

  if (a.t < 1) return;
  if (a.name === 'hop') p.squash = .6;

  // ごはんがなくなったら、順番に帰る
  if (f.seeds <= 0 && Math.random() < .55) return leave(b);
  nextAct(b);
}

function leave(b) {
  const at = perchPoint(b);
  const side = Math.random() < clamp(at.x / W, .25, .75) ? 1 : -1;
  b.state = 'leave';
  b.dir = side;
  Object.assign(b.pose, { flying: true, preen: 0, puff: 0, head: 0, squash: 0, blink: false });
  b.feeder.speed += b.feeder.type === 'hanging' ? side * -.4 : 16;
  startFlight(b, at, { x: side > 0 ? W + 60 : -60, y: at.y - rand(120, 300) * unit }, 0, rand(...CONFIG.flyOutTime));
}

// ---------- 札の数字 ----------
function updateCounter(f, dt) {
  // とまった順に足していく。JavaScriptの足し算をそのまま表示しているだけ
  //   1 + 1   → 2
  //   1 + "1" → "11"  （文字列がまざると、足し算ではなく連結になる）
  //   1 + NaN → NaN
  const counts = birds
    .filter(b => b.feeder === f && b.state === 'stay')
    .sort((a, b) => a.landed - b.landed)
    .map(b => b.count);
  const total = counts.length ? counts.reduce((sum, n) => sum + n) : 0;
  // 文字列になってしまったときは、" をつけて見せる
  const text = typeof total === 'string' ? `"${total}"` : String(total);
  if (text !== f.shown) { f.shown = text; f.pop = 1; }
  f.pop *= Math.exp(-dt * 9);
}

// ---------- 種類名 ----------
const NAME_SIZE = 8.3;
// 奥の列の子は頭の上、手前の列の子は足の下に出す。こうすると満員でも重ならない
function drawPerchedName(b, f) {
  if (b.isJS) return; // JSは文鳥ではないので名前なし
  const front = SLOTS[b.slot][1] > 0;
  const size = Math.max(NAME_SIZE, 7.5 / f.scale); // 小さい画面でも読める大きさに
  const y = front ? 21 : b.ly - (b.jump || 0) - 47;
  drawName(ctx, b.type.name, b.lx, y, size, b.nameAlpha);
}

// 文鳥でもJSでも、1羽描く
function drawVisitor(b) {
  b.isJS ? drawFlyingJS(ctx, b.pose) : drawBird(ctx, b.type, b.pose);
  if (b.quoted) drawQuotes(ctx, b.pose);
}

// ---------- 毎フレームの処理 ----------
function update(dt) {
  for (const f of feeders) {
    // ばね：真ん中に戻ろうとしながら、だんだん止まる
    const hanging = f.type === 'hanging';
    f.speed += (-f.shake * (hanging ? 22 : 420) - f.speed * (hanging ? 1.3 : 13)) * dt;
    f.shake += f.speed * dt;
    if (hanging) f.shake = clamp(f.shake, -.2, .2);
  }
  for (const b of birds) b.state === 'stay' ? updateStay(b, dt) : updateFlight(b, dt);
  birds = birds.filter(b => !b.gone);
  for (const f of feeders) updateCounter(f, dt);

  for (const c of crumbs) {
    c.vy += 620 * dt;
    c.x += c.vx * dt; c.y += c.vy * dt;
    if (c.y > c.floor) { c.y = c.floor; c.vy *= -.3; c.vx *= .5; }
    c.life -= dt;
  }
  crumbs = crumbs.filter(c => c.life > 0);
}

function draw() {
  ctx.drawImage(background, 0, 0, W, H);

  for (const f of feeders) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.scale, f.scale);
    if (f.type === 'hanging') {
      // 枝に結んだところを中心にゆれる
      ctx.translate(0, -f.rope); ctx.rotate(f.shake); ctx.translate(0, f.rope);
    } else {
      ctx.translate(0, f.shake);
    }
    FEEDER_TYPES[f.type].draw(ctx, f);
    drawCounter(ctx, f.shown, f.pop, f.type === 'hanging');
    drawSeeds(ctx, f.seeds);

    // とまっている文鳥は餌台と一緒にゆれる。奥にいる子から順に描く
    const here = birds.filter(b => b.feeder === f && b.state === 'stay').sort((a, b) => a.ly - b.ly);
    for (const b of here) {
      ctx.save();
      oval(ctx, b.lx, b.ly, b.size * .95, 3, 0, 'rgba(70,45,25,.25)'); // 足もとの影
      ctx.translate(b.lx, b.ly - (b.jump || 0));
      ctx.scale(b.size, b.size);
      drawVisitor(b);
      ctx.restore();
    }
    for (const b of here) drawPerchedName(b, f);
    ctx.restore();
  }

  for (const c of crumbs) oval(ctx, c.x, c.y, 2.5 * unit, 1.8 * unit, c.x, '#f4d684');

  // 飛んでいる文鳥はいちばん手前
  for (const b of birds) {
    if (b.state === 'stay' || b.flight.t < 0) continue;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(b.size * unit, b.size * unit);
    drawVisitor(b);
    ctx.restore();
    if (!b.isJS) drawName(ctx, b.type.name, b.x, b.y - 47 * unit, Math.max(NAME_SIZE * unit, 7.5), 1);
  }
}

let last = performance.now();
function loop(now) {
  // 別のタブから戻ったときに時間が飛ばないよう、1コマは最大0.05秒まで
  const dt = Math.min((now - last) / 1000, .05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

addEventListener('resize', resize);
resize();
requestAnimationFrame(loop);
