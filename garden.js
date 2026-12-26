/* ============================================================
   garden.js … 庭の背景と、餌台を描く係
   ============================================================ */

// 毎回同じ並びになる乱数（リサイズしても草花の位置が変わらない）
function seededRandom(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

// ---------- 背景 ----------
// 動かないので、別の canvas に1回だけ描いて使い回す
function drawGarden(c, w, h, u, horizon) {
  const rnd = seededRandom(39);

  // 空
  c.fillStyle = '#a9d8dc';
  c.fillRect(0, 0, w, h);

  // 雲
  for (const [x, y, s] of [[.86, .4, 1], [.5, .6, .75], [.12, .72, .8]]) {
    for (const [dx, dy, r] of [[-30, 4, 17], [-8, -7, 24], [18, 0, 20], [38, 6, 13]]) {
      oval(c, w * x + dx * s * u, horizon * y + dy * s * u, r * s * u, r * s * u * .8, 0, '#d9eff0');
    }
  }

  // 遠くの丘と植え込み
  oval(c, w * .2, horizon + 40 * u, w * .55, 105 * u, 0, '#93c4a4');
  oval(c, w * .85, horizon + 40 * u, w * .5, 80 * u, 0, '#84b993');
  for (let x = -20 * u; x < w + 40 * u; x += 34 * u) {
    oval(c, x, horizon + 6 * u, 30 * u, (20 + rnd() * 16) * u, 0, '#5f9a68');
  }

  // 芝生。手前ほど少し濃くして奥行きを出す
  const lawn = ['#9cc873', '#90bf69', '#84b560', '#78aa57'];
  lawn.forEach((color, i) => {
    const y = horizon + (h - horizon) * [0, .22, .5, .78][i];
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(0, y + 14 * u);
    c.bezierCurveTo(w * .3, y - 16 * u, w * .6, y + 26 * u, w, y);
    c.lineTo(w, h);
    c.fillStyle = color;
    c.fill();
  });

  // 草と小花をちらす（広い画面ほど多く）
  const area = w * (h - horizon) / (u * u);
  for (let i = 0; i < area / 2300; i++) {
    const x = rnd() * w;
    const y = horizon + 22 * u + rnd() * (h - horizon - 22 * u);
    const s = u * (.6 + (y - horizon) / (h - horizon) * .6);
    if (rnd() < .68) {
      c.beginPath();
      for (const d of [-4, 0, 4]) {
        c.moveTo(x + d * .5 * s, y);
        c.quadraticCurveTo(x + d * .6 * s, y - 5 * s, x + d * 1.4 * s, y - 9 * s);
      }
      c.lineWidth = 1.7 * s; c.lineCap = 'round'; c.strokeStyle = '#5f9348'; c.stroke();
    } else {
      const petal = ['#ffffff', '#ffd9df', '#ffe48a'][Math.floor(rnd() * 3)];
      for (let k = 0; k < 5; k++) {
        const a = k * Math.PI * .4;
        oval(c, x + Math.cos(a) * 3 * s, y + Math.sin(a) * 2.6 * s, 2.3 * s, 2 * s, 0, petal);
      }
      oval(c, x, y, 1.7 * s, 1.5 * s, 0, '#e9a13b');
    }
  }
}

// ---------- 左上の枝と葉 ----------
// 葉を1枚描く。(x, y) が葉の付け根で、angle の方向に伸びる
function drawLeaf(c, x, y, len, angle, [light, dark, vein]) {
  c.save();
  c.translate(x, y); c.rotate(angle);
  const w = len * .27;
  // 葉柄（葉と枝をつなぐ細い軸）
  c.beginPath(); c.moveTo(-len * .16, 0); c.lineTo(len * .05, 0);
  c.lineWidth = len * .045; c.strokeStyle = '#7d8a4a'; c.stroke();

  // 真ん中の葉脈を境に、上半分は明るく、下半分は暗く塗る
  for (const side of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, 0);
    c.bezierCurveTo(len * .2, side * w * 1.25, len * .62, side * w * 1.1, len, len * .03); // 先はとがらせる
    c.quadraticCurveTo(len * .5, -len * .035, 0, 0);
    const g = c.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, side < 0 ? light : dark);
    g.addColorStop(1, side < 0 ? dark : light);
    c.globalAlpha = 1; c.fillStyle = g; c.fill();
    if (side > 0) { c.fillStyle = 'rgba(20,60,40,.16)'; c.fill(); }
  }
  // 葉脈
  c.beginPath();
  c.moveTo(0, 0); c.quadraticCurveTo(len * .5, -len * .035, len * .96, len * .025);
  c.lineWidth = len * .03; c.strokeStyle = vein; c.globalAlpha = .75; c.stroke();
  c.beginPath();
  for (let k = .2; k < .85; k += .15) {
    const reach = w * .78 * Math.sin(Math.min(1, k * 1.15) * Math.PI) ** .6;
    for (const side of [-1, 1]) {
      c.moveTo(len * k, -len * .015);
      c.quadraticCurveTo(len * (k + .07), side * reach * .5, len * (k + .13), side * reach);
    }
  }
  c.lineWidth = len * .016; c.globalAlpha = .5; c.stroke();
  c.restore();
}

// 葉の色（明るい側・暗い側・葉脈）。奥の葉ほど暗く青っぽく
const LEAF_BACK = [['#3f7550', '#2f6146', '#6d9a72'], ['#477f55', '#356a49', '#78a578']];
const LEAF_FRONT = [
  ['#7fb765', '#4f9150', '#cfe5a8'], ['#93c56e', '#5c9d55', '#dcedb4'],
  ['#6aa75c', '#43834b', '#bcd99c'], ['#a9cf74', '#6fab58', '#e8f3bf'],
];

// つり下げ餌台のための枝。画面の左上から伸びる
function drawBranch(c, x, y, u) {
  const rnd = seededRandom(21);
  const end = x + 62 * u;
  c.lineCap = 'round';

  // 枝の中心線。0（左端）〜1（先）の位置を座標に直す
  const at = k => ({ x: -10 + (end + 10) * k, y: y + (-20 + 30 * k - 17 * k * k) * u });

  // 小枝を先に決めておき、葉はそこに互い違いに付ける
  const twigs = [];
  for (let k = .04; k <= 1; k += .096) {
    const p = at(Math.min(k, 1)), up = twigs.length % 3 !== 2;
    twigs.push({ ...p, angle: up ? -1.15 + rnd() * .75 : .25 + rnd() * .3, len: (up ? 30 : 17) * u * (1.15 - k * .45), up });
  }
  const leaves = [];
  for (const t of twigs) {
    const n = t.up ? 6 : 3;
    for (let i = 1; i <= n; i++) {
      const k = i / n, side = i % 2 ? 1 : -1;
      leaves.push({
        x: t.x + Math.cos(t.angle) * t.len * k, y: t.y + Math.sin(t.angle) * t.len * k,
        angle: t.angle + (i === n ? 0 : side * (.65 + rnd() * .4)) + .12, // 重みで少し下がる
        len: (17 + rnd() * 8) * u * (1.08 - (t.x / end) * .3),
      });
    }
  }

  // 1. 奥の暗い葉（少しずらして、葉の茂みに厚みを出す）
  for (const l of leaves) {
    drawLeaf(c, l.x - 5 * u + rnd() * 6 * u, l.y - rnd() * 9 * u, l.len * 1.05, l.angle + rnd() * 1.6 - .8, LEAF_BACK[rnd() < .5 ? 0 : 1]);
  }

  // 2. 小枝と、先へいくほど細くなる枝
  c.strokeStyle = '#75503a';
  for (const t of twigs) {
    c.beginPath(); c.moveTo(t.x, t.y);
    c.lineTo(t.x + Math.cos(t.angle) * t.len, t.y + Math.sin(t.angle) * t.len);
    c.lineWidth = 2 * u; c.stroke();
  }
  const thick = k => (11 - 9 * k) * u;
  c.beginPath();
  for (let k = 0; k <= 1.001; k += .05) c.lineTo(at(k).x, at(k).y - thick(k));
  for (let k = 1; k >= -.001; k -= .05) c.lineTo(at(k).x, at(k).y + thick(k));
  c.closePath();
  const bark = c.createLinearGradient(0, y - 28 * u, 0, y + 8 * u);
  bark.addColorStop(0, '#a87a57'); bark.addColorStop(.5, '#815a40'); bark.addColorStop(1, '#5b3d2d');
  c.fillStyle = bark; c.fill();
  // 樹皮のすじ
  for (let i = 0; i < 46; i++) {
    const k = rnd() * .9, p = at(k), q = at(k + .03 + rnd() * .06), d = (rnd() * 1.5 - .75) * thick(k);
    c.beginPath(); c.moveTo(p.x, p.y + d); c.lineTo(q.x, q.y + d * .9);
    c.lineWidth = (.6 + rnd() * .8) * u; c.strokeStyle = rnd() < .65 ? 'rgba(62,38,26,.5)' : 'rgba(222,180,140,.45)'; c.stroke();
  }

  // 3. 手前の明るい葉
  for (const l of leaves) drawLeaf(c, l.x, l.y, l.len, l.angle, LEAF_FRONT[Math.floor(rnd() * LEAF_FRONT.length)]);
}

// ---------- 餌台 ----------
// 座標は「お皿の真ん中 = 原点」。大きさは main.js 側で合わせる
const WOOD = '#c08a58', WOOD_DARK = '#94633e', WOOD_LIGHT = '#dcab78';

// 柱と、地面に落ちる影
function drawPost(c, height, width, color, dark) {
  oval(c, 8, height, 40, 8, 0, 'rgba(45,85,40,.28)');
  c.fillStyle = color;
  c.fillRect(-width / 2, 0, width, height);
  c.fillStyle = dark;
  c.fillRect(width * .12, 0, width * .38, height);
}

// 丸いお皿（側面 → 上の面 → くぼみ）
function drawPlate(c, rx, ry, thick, top, side, inside) {
  oval(c, 0, thick, rx, ry, 0, side);
  c.fillStyle = side;
  c.fillRect(-rx, 0, rx * 2, thick);
  oval(c, 0, 0, rx, ry, 0, top);
  oval(c, 0, 1, rx - 6, ry - 3.5, 0, inside);
}

const FEEDER_TYPES = {
  // 枝からつるした餌台。rope は枝までの長さ
  hanging: {
    draw(c, f) {
      c.beginPath();
      c.moveTo(-70, 0); c.lineTo(0, -f.rope); c.lineTo(70, 0);
      c.lineWidth = 2.6; c.strokeStyle = '#f3e3c3'; c.stroke();
      drawPlate(c, 76, 17, 9, WOOD_LIGHT, WOOD_DARK, '#c99762');
    },
  },
  // 屋根つきの餌台
  house: {
    draw(c) {
      drawPost(c, 92, 14, WOOD, WOOD_DARK);
      c.fillStyle = WOOD_DARK;
      c.fillRect(-60, -72, 7, 72);
      c.fillRect(53, -72, 7, 72);
      drawPlate(c, 78, 17, 10, WOOD_LIGHT, WOOD_DARK, '#c99762');
      // 三角屋根
      c.beginPath();
      c.moveTo(-62, -64); c.lineTo(0, -106); c.lineTo(62, -64); c.closePath();
      c.fillStyle = WOOD; c.fill();
      c.beginPath();
      c.moveTo(-88, -58); c.lineTo(0, -116); c.lineTo(88, -58);
      c.lineWidth = 13; c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#d8604f'; c.stroke();
    },
  },
  // 切り株に、陶器のお皿
  stump: {
    draw(c) {
      oval(c, 10, 60, 84, 15, 0, 'rgba(45,85,40,.28)');
      c.beginPath();
      c.moveTo(-60, 8);
      c.quadraticCurveTo(-58, 44, -80, 62);
      c.quadraticCurveTo(0, 76, 80, 62);
      c.quadraticCurveTo(58, 44, 60, 8);
      c.fillStyle = '#8d6344'; c.fill();
      c.beginPath();
      c.moveTo(-34, 26); c.lineTo(-38, 56); c.moveTo(4, 28); c.lineTo(3, 58); c.moveTo(36, 24); c.lineTo(42, 52);
      c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#6f4b32'; c.stroke();
      oval(c, 0, 11, 66, 15, 0, '#e0b98a');
      drawPlate(c, 76, 16, 6, '#fdfaf2', '#5b8fb0', '#dcebf0');
    },
  },
  // 石の餌台
  stone: {
    draw(c) {
      oval(c, 8, 64, 56, 11, 0, 'rgba(45,85,40,.28)');
      c.beginPath();
      c.moveTo(-26, 6); c.quadraticCurveTo(-12, 34, -36, 62);
      c.quadraticCurveTo(0, 72, 36, 62); c.quadraticCurveTo(12, 34, 26, 6);
      c.fillStyle = '#a3a69f'; c.fill();
      drawPlate(c, 78, 18, 11, '#d5d6cd', '#8b8f8a', '#bcbeb5');
    },
  },
};

// お皿の上のごはん。残りの量（0〜1）に合わせて粒が減る
const SEEDS = (() => {
  const rnd = seededRandom(7), list = [];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd());
    list.push([Math.cos(a) * r * 58, Math.sin(a) * r * 9 + 1, ['#f6dc8c', '#e8bd5c', '#fff2c4', '#c98d45'][i % 4]]);
  }
  return list;
})();

function drawSeeds(c, amount) {
  const n = Math.ceil(SEEDS.length * amount);
  for (let i = 0; i < n; i++) oval(c, SEEDS[i][0], SEEDS[i][1], 2.5, 1.7, i, SEEDS[i][2]);
}

// 今いる文鳥の数を出す札。pop は数字が変わった瞬間のはずみ（1→0）
function drawCounter(c, text, pop, hanging) {
  c.save();
  if (hanging) {
    // つり下げ餌台には柱がないので、ひもで下げる
    c.beginPath();
    c.moveTo(-20, 22); c.lineTo(-20, 36); c.moveTo(20, 22); c.lineTo(20, 36);
    c.lineWidth = 2.4; c.strokeStyle = '#f3e3c3'; c.stroke();
  }
  c.translate(0, 46);
  c.font = '700 21px ui-rounded, "Hiragino Maru Gothic ProN", "Arial Rounded MT Bold", Arial, sans-serif';
  const w = Math.max(56, c.measureText(text).width + 16); // 長い文字のときは札も伸びる
  c.beginPath();
  c.roundRect(-w / 2 - 3, -15, w + 6, 31, 8);
  c.fillStyle = '#7a4f31'; c.fill();
  c.beginPath();
  c.roundRect(-w / 2, -13, w, 25, 6);
  c.fillStyle = '#fff6df'; c.fill();
  c.scale(1 + pop * .35, 1 + pop * .35);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#4a3222';
  c.fillText(text, 0, 1);
  c.restore();
}
