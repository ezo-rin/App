// 水槽と生き物の描画。外部画像は使わず、すべて Canvas の図形で描く。
var Draw = (() => {
  const TAU = Math.PI * 2;
  const oval = (c, x, y, rx, ry, fill, rot = 0) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fillStyle = fill; c.fill(); };
  const curve = (c, pts, w, col) => { c.beginPath(); c.moveTo(pts[0], pts[1]); c.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
  const grad = (c, y0, y1, ...cols) => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((v, i) => g.addColorStop(i / (cols.length - 1), v)); return g; };

  const water = (c, w, h, t, s) => {
    const k = s.dirt / 100, mix = (a, b) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`;
    c.fillStyle = grad(c, 0, h, mix([74, 176, 158], [128, 128, 56]), mix([19, 106, 104], [82, 86, 36]), mix([6, 48, 56], [40, 42, 20]));
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {          // 水面からの光
      const x = w * (i * 0.24 - 0.05) + Math.sin(t * 0.3 + i * 2) * 18;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w * 0.09, 0); c.lineTo(x + w * 0.2, h); c.lineTo(x - w * 0.02, h); c.closePath();
      c.fillStyle = grad(c, 0, h * 0.9, `rgba(220,255,214,${0.17 * (1 - k * 0.7)})`, 'rgba(220,255,214,0)'); c.fill();
    }
    // 奥の岩
    c.fillStyle = mix([12, 72, 76], [58, 62, 28]);
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.62); c.quadraticCurveTo(w * 0.1, h * 0.5, w * 0.2, h * 0.66); c.quadraticCurveTo(w * 0.3, h * 0.76, w * 0.42, h * 0.84);
    c.quadraticCurveTo(w * 0.7, h * 0.86, w * 0.78, h * 0.7); c.quadraticCurveTo(w * 0.9, h * 0.56, w, h * 0.68); c.lineTo(w, h); c.fill();
  };
  const weeds = (c, w, h, t, front) => {
    const list = front ? [[0.03, 0.5], [0.08, 0.32], [0.95, 0.42]] : [[0.13, 0.42], [0.19, 0.3], [0.82, 0.5], [0.88, 0.36]];
    for (const [fx, fh] of list) {
      const n = 9, H = h * fh; let px = w * fx, py = h * 0.95;
      const col = front ? '#0b5a3c' : '#1d7d58', lit = front ? '#2f8f55' : '#49a573';
      for (let i = 1; i <= n; i++) {
        const x = w * fx + Math.sin(t * 0.9 + i * 0.5 + fx * 30) * i * i * 0.35, y = h * 0.95 - H * i / n, r = 17 * (1 - i / (n + 5));
        c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.lineWidth = 4; c.strokeStyle = col; c.lineCap = 'round'; c.stroke();
        for (const d of [-1, 1]) { oval(c, x + d * r, y, r, 5, col, d * -0.5); oval(c, x + d * r, y - 2, r * 0.8, 2, lit, d * -0.5); }
        px = x; py = y;
      }
    }
  };
  const sand = (c, w, h) => {
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.9); c.quadraticCurveTo(w * 0.3, h * 0.84, w * 0.55, h * 0.91); c.quadraticCurveTo(w * 0.8, h * 0.95, w, h * 0.88); c.lineTo(w, h);
    c.fillStyle = grad(c, h * 0.86, h, '#d7a964', '#7c5232'); c.fill();
    for (let i = 0; i < 26; i++) { const x = ((i * 0.377) % 1) * w, y = h * (0.94 + ((i * 0.619) % 1) * 0.05); oval(c, x, y, 4 + i % 5, 3 + i % 3, i % 3 ? '#a87543' : '#f0cd8c'); }
  };

  // ふちがぼけた色のかたまり。陰影はすべてこれで重ねる（rgb は '255,255,255' の形）
  const soft = (c, x, y, rx, ry, rgb, a, rot = 0, hold = 0) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, hold, 0, 0, 1); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(0.5, `rgba(${rgb},${a * 0.55})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.fillRect(-1, -1, 2, 2); c.restore();
  };
  const noise = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const scale = (sick) => sick ? ['#3f452b', '#7d8159', '#b0b088', '#d3d0ae'] : ['#7d2c14', '#cf6428', '#e9a566', '#f0dcbb'];      // 体の色（上から下）

  // 髪。根元から毛先へ細くなる房を重ねる。[根元x,y, 通る点1, 通る点2, 毛先x,y, 太さ, 色番号]
  let hairStyle = 'none', hairColor = 'navy';
  // 髪色。top: 上の房3色とつや, under: 下の層, shade: 額に落ちる影, shine: てっぺんのつや, line: 房のきわ
  const HAIR = {
    redbrown: { top: ['#43150f', '#5e2015', '#7c311d', '#cf835899'], under: ['#3a120d', '#511b12', '#6b2918', '#b0684866'], shade: '140,70,50', shine: '214,130,92', line: '#3a0c0655' },
    lavender: { top: ['#8d7eae', '#a898c8', '#c3b5de', '#f3ecffaa'], under: ['#776896', '#8f80ae', '#a697c4', '#ddd2f066'], shade: '150,112,140', shine: '255,250,255', line: '#4a3a6a55' },
    ash: { top: ['#4a4038', '#62564b', '#7c6e60', '#c9b9a499'], under: ['#3d342d', '#52473d', '#695c4f', '#a8988466'], shade: '130,92,74', shine: '226,212,192', line: '#231b1555' },
    silver: { top: ['#8e939b', '#aab0b8', '#c8cdd3', '#fbfdffaa'], under: ['#777c85', '#9096a0', '#a9afb8', '#dfe4ea66'], shade: '140,112,112', shine: '255,255,255', line: '#3c424c55' },
    blond: { top: ['#a87a3a', '#c79a52', '#dfb970', '#fff0c4aa'], under: ['#8f642c', '#a97d3e', '#c39853', '#eed29a66'], shade: '160,100,56', shine: '255,244,210', line: '#5e3c1255' },
    navy: { top: ['#161d33', '#222c4a', '#324066', '#7f93c899'], under: ['#11172a', '#1b233d', '#293555', '#6a7cab66'], shade: '110,76,84', shine: '150,170,220', line: '#060a1666' },
    pink: { top: ['#a8636f', '#c47f88', '#dc9fa3', '#ffe6e4aa'], under: ['#8f505c', '#aa6872', '#c4868c', '#f2c6c666'], shade: '160,86,80', shine: '255,236,232', line: '#5a243055' },
    teal: { top: ['#1d4b4c', '#2b6664', '#42837d', '#a5d8cb99'], under: ['#173d3f', '#235351', '#366d69', '#84b9ae66'], shade: '110,96,82', shine: '190,232,220', line: '#0a262866' },
    black: { top: ['#17130f', '#241e1a', '#342c27', '#8a7d7488'], under: ['#110e0b', '#1b1613', '#28211d', '#6a5f5866'], shade: '110,72,58', shine: '170,156,146', line: '#00000066' },
  };
  const tuft = (c, [x0, y0, x1, y1, x2, y2, x3, y3, w, k], cols, t) => {
    const m = Math.sin(t * 1.6 + x3 * 5) * 0.014, dx = x2 - x0, dy = y2 - y0, q = w / (Math.hypot(dx, dy) || 1), nx = -dy * q, ny = dx * q; x3 += m;
    c.beginPath(); c.moveTo(x0 + nx * 0.5, y0 + ny * 0.5); c.bezierCurveTo(x1 + nx, y1 + ny, x2 + nx, y2 + ny, x3, y3); c.bezierCurveTo(x2 - nx, y2 - ny, x1 - nx, y1 - ny, x0 - nx * 0.5, y0 - ny * 0.5); c.closePath();
    c.fillStyle = cols[k % 3]; c.fill();
    c.beginPath(); c.moveTo(x0, y0); c.bezierCurveTo(x1 + nx * 0.3, y1 + ny * 0.3, x2 + nx * 0.3, y2 + ny * 0.3, x3, y3); c.lineWidth = 0.008; c.strokeStyle = cols[3]; c.stroke();
  };
  // くるくるした房。通り道に沿って左右にうねらせ、毛先ほど大きく巻く
  const curl = (c, [x0, y0, x1, y1, x2, y2, x3, y3, w, k, calm = 0, flip = 0], cols, t) => {      // calm: 根元からここまではうねらせず、頭の丸みに沿わせる
    const N = 30, P = [], big = w > 0.05, loose = calm && w < 0.075, side = (x3 > 0 ? 1 : -1) * flip, ph = Math.floor(k / 2) * (flip ? 1.7 : 0.45) + (x3 > 0 ? 0 : 2.4), turns = flip ? 13 : loose ? 10.5 : calm ? 14.5 : 12,      // flip が 0 の房は、大きくゆるいウェーブ。横の髪（loose）はさらにゆるく
      B = (a, b, d, e, u) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * d + u * u * u * e; };
    for (let i = 0; i <= N; i++) {
      const u = i / N, x = B(x0, x1, x2, x3, u), y = B(y0, y1, y2, y3, u), e = 0.01, tx = B(x0, x1, x2, x3, u + e) - x, ty = B(y0, y1, y2, y3, u + e) - y, n = Math.hypot(tx, ty) || 1;
      const a = Math.sin(u * turns + ph + Math.sin(t * 1.4) * 0.25 * u) * (flip ? 0.078 : loose ? 0.05 * (1 - u * 0.3) : calm ? (0.096 - calm * 0.12) * (1 - u * 0.55) : 0.092) * Math.min(1, Math.max(0, u - calm) ** 2 * (calm ? 12 : 6)) * Math.min(1, w / 0.05), h = w * 0.8 * Math.min(1, 0.4 + u * 1.8) * Math.pow(1 - u, flip ? 0.62 : 0.8), v = flip ? Math.max(0, (u - 0.68) / 0.32) : 0, g = v * 4.2, R = big ? 0.045 : 0.035;
      P.push([x - ty / n * a * (1 - v) + side * R * (1 - Math.cos(g)), y + tx / n * a * (1 - v) + R * (Math.sin(g) - v * 1.2), -ty / n * h, tx / n * h]);
    }
    P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N, i + 1)], h = Math.hypot(p[2], p[3]), dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1; p[4] = -dy / n * h; p[5] = dx / n * h; });
    const run = (f, first) => P.forEach((p, i) => c[first && !i ? 'moveTo' : 'lineTo'](p[0] + p[4] * f, p[1] + p[5] * f));
    c.beginPath(); run(1, true); P.reverse(); run(-1); P.reverse(); c.closePath(); c.fillStyle = cols[k % 3]; c.fill();
    c.beginPath(); run(0.35, true); c.lineWidth = 0.013; c.globalAlpha *= 0.55; c.strokeStyle = cols[3]; c.stroke(); c.globalAlpha /= 0.55;
    c.beginPath(); run(-0.75, true); c.lineWidth = 0.01; c.strokeStyle = cols[4] || '#3a0c0655'; c.stroke();
  };
  const hair = (c, o) => {
    const t = o.t || 0, mix = (a, b, u) => a + (b - a) * u, grey = ['#8b898e', '#a5a3a8', '#c3c1c5', '#f4f2f4aa'], brown = ['#2b1a16', '#38231c', '#472d23', '#a9786066'], koi = ['#8f2410', '#b83a17', '#d95f28', '#ffd9a8aa'], pal = HAIR[hairColor], L = [];
    const cols = o.sage ? grey : hairStyle === 'curly' ? [...pal.top, pal.line] : hairStyle === 'koi' ? koi : brown;
    if (hairStyle === 'koi') {              // 鯉の色の、背びれへ流れるたてがみ（-x が体の側）
      for (let i = 0; i < 26; i++) { const u = i / 25, x = mix(-0.66, 0.6, u), y = -0.3 - Math.sin(Math.PI * mix(0.12, 0.88, u)) * 0.42, n = noise(i); L.push([x, y, x + 0.02, y - 0.34 - n * 0.06, x - 0.45, y - 0.42 - n * 0.1, x - 0.78 - n * 0.2, y - 0.08 + n * 0.2, 0.085, i * 2]); }
      for (const l of L) tuft(c, l, cols, t); return;
    }
    const wave = hairStyle === 'wave', low = hairStyle === 'curly' ? -0.16 : 0.12;
    if (hairStyle === 'curly') {            // 前髪を額に下ろす。生え際は影でなじませ、横は顔に沿わせる
      soft(c, 0, -0.5, 0.64, 0.34, o.sage ? '150,112,100' : pal.shade, 0.55, 0, 0.3);
      c.beginPath(); c.moveTo(-0.74, -0.2); c.bezierCurveTo(-0.86, -0.6, -0.5, -0.985, 0, -0.985); c.bezierCurveTo(0.5, -0.985, 0.86, -0.6, 0.74, -0.2); c.bezierCurveTo(0.7, -0.44, 0.5, -0.78, 0, -0.82); c.bezierCurveTo(-0.5, -0.78, -0.7, -0.44, -0.74, -0.2); c.fillStyle = cols[0]; c.fill();
      // 下の層。長さのばらばらな細い毛を重ね、生え際を塗りの縁ではなく毛でつくる
      const under = o.sage ? ['#77757b', '#8d8b91', '#a3a1a7', '#d8d6da88'] : pal.under;
      for (let i = 0; i < 90; i++) {
        const j = i * 37 % 90, x = (j / 89 - 0.5) * 1.3, a = Math.abs(x), n = noise(j + 7), n2 = noise(j + 131), y = -0.5 + a * 0.22 + n * 0.2, s = (n2 - 0.5) * 0.14;
        tuft(c, [x * 0.45, -0.91 + a * 0.1, x * 0.8, -0.86 + a * 0.12, x * 1.08 + s, -0.68 + a * 0.12, x + s * 1.3, y, 0.02 + n2 * 0.012, j], under, t);
      }
      for (const d of [-1, 1]) {
        for (let i = 0; i < 9; i++) { const u = 1 - i / 8, n = noise(i + (d > 0 ? 20 : 0)); L.push([d * 0.01, -0.89 - u * 0.065, d * mix(0.27, 0.45, u), mix(-0.91, -0.96, u), d * mix(0.64, 0.85, u), mix(-0.6, -0.58, u), d * (mix(0.6, 0.62, u) + n * 0.02), mix(-0.16, -0.2, u) + n * 0.04, 0.07, i, mix(0.18, 0.4, u), 0]); }
        for (let i = 0; i < 10; i++) {      // 頬の横へまっすぐ下りる横髪。毛先は細く、輪郭の内側に収める
          const u = 1 - (i * 3 % 10) / 9, n = noise(i + (d > 0 ? 80 : 97));
          L.push([d * mix(0.32, 0.5, u), mix(-0.72, -0.8, u), d * mix(0.62, 0.86, u), mix(-0.4, -0.5, u), d * mix(0.64, 0.82, u), mix(-0.12, 0, u), d * (mix(0.48, 0.5, u) + n * 0.02), mix(0.08, 0.15, u) + n * 0.09, 0.06, i, mix(0.14, 0.4, u), 0]);
        }
        for (let i = 0; i < 7; i++) { const u = 1 - i / 6, n = noise(i + (d > 0 ? 40 : 60)), x = mix(0.07, 0.56, u); L.push([d * 0.015, -0.91 + (1 - u) * 0.03, d * mix(0.1, 0.32, u), mix(-0.87, -0.89, u), d * (x + 0.1), mix(-0.58, -0.62, u), d * (x + n * 0.05), mix(-0.25, -0.11, u) + n * 0.07, 0.078, i + (d > 0 ? 1 : 0), u < 0.4 ? 0 : u * 0.24]); }
      }
      for (let i = 0; i < 34; i++) {
        const x = (i / 33 - 0.5) * 1.16, a = Math.abs(x), n = noise(i + 211), y = -0.62 + a * a * 0.5 + n * 0.08, b = (x < 0 ? -1 : 1) * (0.03 + n * 0.05);
        tuft(c, [x, y, x + b * 0.2, y + 0.07, x + b, y + 0.12, x + b * 0.7, y + 0.2 + n * 0.12, 0.007, i], under, t);
      }
      L.push([0.0, -0.9, -0.03, -0.82, 0.07, -0.54, -0.03, -0.29, 0.06, 2], [0.02, -0.9, 0.06, -0.78, 0.02, -0.52, 0.1, -0.26, 0.03, 1]);
      for (const l of L) curl(c, l, cols, t);
      soft(c, -0.32, -0.86, 0.3, 0.06, o.sage ? '255,255,255' : pal.shine, 0.3, -0.4); soft(c, 0.36, -0.84, 0.26, 0.05, o.sage ? '255,255,255' : pal.shine, 0.22, 0.45);
      return;
    }
    // 後ろ髪の土台
    c.beginPath(); c.moveTo(-0.78, low); c.bezierCurveTo(-0.96, -0.5, -0.66, -1.04, 0, -1.06); c.bezierCurveTo(0.66, -1.04, 0.96, -0.5, 0.78, low); c.bezierCurveTo(0.74, Math.min(-0.2, low - 0.08), 0.62, -0.42, wave ? 0.5 : 0.46, wave ? -0.5 : -0.58); c.quadraticCurveTo(0.2, wave ? -0.5 : -0.78, 0, wave ? -0.5 : -0.8); c.quadraticCurveTo(-0.2, wave ? -0.5 : -0.78, wave ? -0.5 : -0.46, wave ? -0.5 : -0.58); c.bezierCurveTo(-0.62, -0.42, -0.74, Math.min(-0.2, low - 0.08), -0.78, low); c.fillStyle = cols[0]; c.fill();
    if (wave) {                             // くせ毛の前髪
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { const u = i / 5; L.push([d * mix(0.24, 0.44, u), mix(-1.0, -0.9, u), d * mix(0.66, 0.7, u), mix(-1.0, -0.84, u), d * mix(0.94, 0.78, u), -0.42, d * mix(0.86, 0.66, u), mix(0.22, -0.02, u) + noise(i) * 0.06, 0.07, i]); }
      for (let i = 0; i < 17; i++) { const j = i * 7 % 17, u = j / 16, x = mix(-0.6, 0.6, u), n = noise(j + 5); L.push([x * 0.5 - 0.05, -1.05 + x * x * 0.2, x * 0.95 - 0.12, -0.9, x + 0.1, -0.5, x - 0.05 + n * 0.08, -0.26 + n * 0.17 - (Math.abs(x) < 0.15 ? 0.05 : 0), 0.062, j]); }
    } else for (const d of [-1, 1]) for (let i = 0; i < 13; i++) {       // 真ん中分け。額の両側へ流す
      const u = 1 - i / 12, n = noise(i + (d > 0 ? 20 : 0)); L.push([d * 0.015 + 0.02, -0.9 - u * 0.1, d * mix(0.2, 0.62, u), mix(-0.98, -1.16, u), d * mix(0.5, 1.02, u), mix(-0.62, -0.62, u), d * (mix(0.6, 0.82, u) + n * 0.04), mix(-0.14, 0.3, u) + n * 0.07, 0.07, i]);
    }
    if (!wave) L.push([0.02, -0.92, -0.12, -0.86, -0.36, -0.7, -0.45, -0.24, 0.06, 1], [0.03, -0.92, 0.16, -0.86, 0.38, -0.7, 0.47, -0.26, 0.06, 1], [-0.02, -0.9, -0.1, -0.78, -0.26, -0.6, -0.3, -0.3, 0.022, 2], [0.05, -0.9, 0.13, -0.8, 0.25, -0.62, 0.33, -0.36, 0.02, 2], [0.04, -0.9, 0.09, -0.75, 0.12, -0.55, 0.2, -0.38, 0.014, 0]);
    for (const l of L) (hairStyle === 'curly' ? curl : tuft)(c, l, cols, t);
    soft(c, -0.3, -0.84, 0.3, 0.06, o.sage ? '255,255,255' : '222,170,140', 0.38, -0.4); soft(c, 0.36, -0.82, 0.26, 0.05, o.sage ? '255,255,255' : '222,170,140', 0.26, 0.45);
  };

  // 顔。魚の頭に、切れ長の目の美形が浮かぶ。中では頭の半径を 1 として描く
  const face = (c, r, o) => {
    const SH = o.sick ? '84,92,58' : '128,78,66', DARK = o.sick ? '34,40,22' : '58,28,28', LIT = o.sick ? '238,240,214' : '255,246,236', G = (o.span || r) / r;
    c.save(); c.scale(r, r);
    for (const d of [-1, 1]) {              // 耳のかわりのヒレ
      c.save(); c.translate(d * 0.66, 0.14); c.scale(d * 0.9, 1.02); c.rotate(0.06 * Math.sin(o.t * 2.5));
      c.beginPath(); c.moveTo(-0.05, -0.2); c.quadraticCurveTo(0.2, -0.36, 0.42, -0.3); c.quadraticCurveTo(0.34, -0.12, 0.4, 0.02); c.quadraticCurveTo(0.27, 0.08, 0.28, 0.22); c.quadraticCurveTo(0.1, 0.22, -0.05, 0.24); c.fillStyle = grad(c, -0.35, 0.25, ...(o.sick ? ['#5c623c', '#b5b48c'] : ['#a83c18', '#eda262'])); c.fill();
      for (const [x, y] of [[0.37, -0.28], [0.34, -0.15], [0.35, -0.02], [0.27, 0.09], [0.24, 0.18]]) curve(c, [0, y * 0.3, x * 0.5, y * 0.75, x, y], 0.016, '#6d1f0e88');
      c.restore();
    }
    // 輪郭。縦長の丸で、あごはゆるく丸い
    const outline = () => { c.beginPath(); c.ellipse(0, 0.06, 0.72, 0.7, 0, Math.PI, TAU); c.bezierCurveTo(0.72, 0.46, 0.58, 0.74, 0.33, 0.965); c.bezierCurveTo(0.225, 1.06, 0.115, 1.095, 0, 1.095); c.bezierCurveTo(-0.115, 1.095, -0.225, 1.06, -0.33, 0.965); c.bezierCurveTo(-0.58, 0.74, -0.72, 0.46, -0.72, 0.06); c.closePath(); };
    outline(); c.fillStyle = grad(c, -G + 0.2, G * 1.07 + 0.2, ...scale(o.sick)); c.fill();
    c.save(); c.clip();
    // うろこは輪郭のきわだけに
    for (const [col, w, off, k0] of [[DARK, 0.015, 0, 0.45], [LIT, 0.01, 0.013, 0.45]]) for (let q = 0; q < 2; q++) {
      c.beginPath(); c.lineWidth = w; c.strokeStyle = `rgba(${col},${k0 * [1, 0.6][q]})`;
      for (let j = 0; j < 26; j++) for (let i = -8; i <= 8; i++) { const x = (i + (j & 1) * 0.5) * 0.13, y = -1.16 + j * 0.095, e = Math.hypot(x / (0.72 - 0.3 * Math.max(0, y - 0.2)), (y - 0.17) / (y < 0.17 ? 0.92 : 1.17)); if ((e > 0.82 ? 0 : e > 0.68 ? 1 : 2) !== q) continue; c.moveTo(x + 0.065, y + off); c.arc(x, y + off, 0.065, 0, Math.PI); }
      c.stroke();
    }
    // なめらかな肌
    soft(c, 0.02, 0.2, 0.6, 1.0, o.sick ? '214,216,180' : '248,214,186', 0.95, 0, 0.5); soft(c, 0, 0.16, 0.46, 0.84, o.sick ? '222,224,190' : '253,230,212', 0.95, 0, 0.4);
    soft(c, 0, -0.66, 0.78, 0.5, o.sick ? '66,72,40' : '184,58,20', 0.9, 0, 0.3); soft(c, 0, -0.12, 0.26, 0.12, LIT, 0.45); soft(c, -0.2, -0.47, 0.19, 0.045, '255,255,255', 0.6, -0.4);      // 鯉の赤い頭と、おでこのつや
    for (const d of [-1, 1]) { soft(c, d * 0.54, 0.56, 0.16, 0.5, SH, 0.2, d * 0.5); soft(c, d * 0.31, 0.58, 0.2, 0.14, LIT, 0.75); soft(c, d * 0.35, 0.6, 0.22, 0.1, o.sick ? '150,160,100' : '236,140,120', 0.28); }
    soft(c, 0, 1.15, 0.4, 0.17, SH, 0.5); soft(c, 0, 0.97, 0.11, 0.055, LIT, 0.6);
    for (const d of [-1, 1]) { soft(c, d * 0.66, 0.5, 0.2, 0.62, o.sick ? '120,128,80' : '226,106,40', 0.6, d * 0.36); soft(c, d * 0.3, 1.06, 0.2, 0.12, o.sick ? '130,136,90' : '236,140,70', 0.35, d * -0.7); }   // ふちに残る鯉の朱色
    // 肌の上にも、中央へ向かって消えていくうろこ。目と口のまわりはあける
    for (const [lo, hi, a] of [[0.72, 9, 0.5], [0.56, 0.72, 0.3], [0.4, 0.56, 0.15]]) for (const [col, off, w] of [[o.sick ? '70,80,40' : '150,62,26', 0, 0.011], [LIT, 0.012, 0.009]]) {
      c.beginPath(); c.lineWidth = w; c.strokeStyle = `rgba(${col},${a})`;
      for (let j = 0; j < 26; j++) for (let i = -8; i <= 8; i++) {
        const x = (i + (j & 1) * 0.5) * 0.13, y = -1.16 + j * 0.095, e = Math.hypot(x / (0.72 - 0.3 * Math.max(0, y - 0.2)), (y - 0.17) / (y < 0.17 ? 0.92 : 1.17));
        if (e <= lo || e > hi || Math.hypot((Math.abs(x) - 0.27) / 0.22, (y - 0.24) / 0.17) < 1 || Math.hypot(x / 0.27, (y - 0.79) / 0.11) < 1) continue;
        c.moveTo(x + 0.065, y + off); c.arc(x, y + off, 0.065, 0, Math.PI);
      }
      c.stroke();
    }
    for (const d of [-1, 1]) {              // ほおのエラと、ぬれたつや
      for (const [k, a] of [[0, 0.62], [1, 0.42]]) { const x = 0.5 - k * 0.075, y = k * 0.03; soft(c, d * (x - 0.03), 0.76 + y, 0.035, 0.15, SH, 0.3, d * 0.42); curve(c, [d * (x + 0.03), 0.6 + y, d * (x + 0.005), 0.78 + y, d * (x - 0.13), 0.93 - y], 0.017, `rgba(${DARK},${a})`); curve(c, [d * (x + 0.045), 0.61 + y, d * (x + 0.02), 0.79 + y, d * (x - 0.115), 0.94 - y], 0.01, `rgba(${LIT},.55)`); }
      soft(c, d * 0.36, 0.5, 0.11, 0.025, '255,255,255', 0.6, d * -0.35);
    }
    c.restore();
    c.translate(0, 0.255);                  // 眉から鼻までの高さ
    const drop = o.brow * 0.15 - 0.075;
    for (const d of [-1, 1]) {
      c.save(); c.translate(d * 0.272, 0.03); c.scale(d * 0.55, 0.73); c.rotate(0.12);                      // 右目として描く。+x が目じり
      const W = 0.262, open = o.blink ? 0 : 1 - o.lid * 0.55, up = -0.066 * open + 0.06 * (1 - open);
      soft(c, -0.1, -0.1, 0.32, 0.14, SH, 0.6); soft(c, 0.05, 0.12, 0.26, 0.07, SH, 0.26);
      const T = up * 1.28, top = () => { c.bezierCurveTo(-0.185, T + 0.018, -0.09, T + 0.001, 0.02, T - 0.012); c.bezierCurveTo(0.09, T - 0.02, 0.17, T - 0.031, 0.215, T - 0.02); c.quadraticCurveTo(0.264, T, 0.274, -0.024); };
      if (open) {
        c.save(); c.beginPath(); c.moveTo(-0.205, 0.085); top(); c.bezierCurveTo(0.27, 0.06, 0.2, 0.074, 0.1, 0.08); c.bezierCurveTo(0.02, 0.092, -0.1, 0.098, -0.205, 0.085); c.clip();
        c.fillStyle = o.sick ? '#e6e3c4' : '#fbf5f0'; c.fillRect(-1, -1, 2, 2);
        const px = d * o.lx * 0.05 - 0.005, py = 0.0 + o.ly * 0.014, R = 0.112, g = c.createLinearGradient(0, py - R, 0, py + R);
        g.addColorStop(0, '#2c1608'); g.addColorStop(0.45, '#6e4218'); g.addColorStop(0.8, '#b57c2e'); g.addColorStop(1, '#dfb05e');
        oval(c, px, py, R * 1.13, R * 1.06, '#23110a'); oval(c, px, py, R * 1.01, R * 0.96, g); oval(c, px, py - 0.005, 0.06, 0.056, '#0b0505');
        soft(c, 0, up * 1.3, 0.3, 0.07, '20,8,8', 0.7);
        oval(c, px - d * 0.045, py - 0.022, 0.026, 0.019, '#fffffffa'); oval(c, px + d * 0.045, py + 0.05, 0.016, 0.014, '#ffffffcc');
        c.restore();
      }
      // 上まつげ。目頭は丸く下へ折り返し、目じりははねずに丸く落ちる
      if (open) { c.beginPath(); c.moveTo(-0.222, 0.108); top(); c.quadraticCurveTo(0.272, -0.006, 0.262, -0.008); c.bezierCurveTo(0.235, T + 0.016, 0.13, T + 0.012, 0.02, T + 0.024); c.bezierCurveTo(-0.08, T + 0.036, -0.16, T + 0.055, -0.203, 0.1); c.quadraticCurveTo(-0.21, 0.118, -0.222, 0.108); c.fillStyle = '#160b0c'; c.fill(); }
      else { curve(c, [-0.22, 0.06, 0, 0.15, 0.272, 0.03], 0.034, '#160b0c'); }
      if (open) soft(c, 0.02, up * 1.28 - 0.055, 0.26, 0.05, LIT, 0.55);       // 一重。二重の線は引かず、まぶたの厚みだけ
      if (open) { c.beginPath(); c.moveTo(0.268, -0.02); c.bezierCurveTo(0.27, 0.06, 0.2, 0.074, 0.1, 0.08); c.quadraticCurveTo(0, 0.092, -0.07, 0.088); c.lineWidth = 0.014; c.strokeStyle = `rgba(${DARK},.75)`; c.stroke(); }   // 目じりから続く下まぶた
      // まっすぐで凛々しい眉
      c.rotate(-0.06); c.scale(1.4, 1.175);                 // 眉は目より大きめのまま
      c.beginPath(); c.moveTo(-0.235, -0.165 + drop); c.quadraticCurveTo(0.05, -0.275 + drop * 0.5, 0.33, -0.18); c.quadraticCurveTo(0.06, -0.212 + drop * 0.5, -0.235, -0.115 + drop); c.closePath(); c.fillStyle = o.sage ? '#b9b6b8' : '#7a5545c8'; c.fill();
      c.restore();
    }
    // 細く通った鼻筋。片側にだけ影を落とす
    c.save(); c.scale(1, 0.72);             // 鼻の長さ
    soft(c, 0.1, 0.24, 0.085, 0.34, SH, 0.36, 0.06); soft(c, -0.12, -0.02, 0.06, 0.2, SH, 0.28, 0.15); soft(c, 0.1, -0.06, 0.07, 0.17, SH, 0.26, -0.15);
    soft(c, -0.012, 0.2, 0.045, 0.36, LIT, 0.95); soft(c, 0, 0.52, 0.17, 0.05, SH, 0.75); soft(c, -0.01, 0.42, 0.05, 0.045, '255,255,255', 0.85);
    for (const d of [-1, 1]) { oval(c, d * 0.052, 0.492, 0.026, 0.011, `rgba(${DARK},.85)`, d * -0.3); curve(c, [d * 0.108, 0.415, d * 0.137, 0.47, d * 0.092, 0.495], 0.013, `rgba(${DARK},.5)`); }
    c.restore();
    c.translate(0, -0.205);                 // 口の高さは別に決める
    if (!o.sage) for (const d of [-1, 1]) for (const [x0, y0, x1, y1, x2, y2, w] of [[0.195, 0.775, 0.3, 0.79, 0.315, 0.97, 0.013]]) {   // 鯉の口ヒゲ
      const m = Math.sin((o.t || 0) * 1.8 + d) * 0.025, tip = [d * x2 + m, y2];
      c.beginPath(); c.moveTo(d * x0, y0 - w); c.quadraticCurveTo(d * (x1 + w), y1 - w, ...tip); c.quadraticCurveTo(d * (x1 - w), y1 + w * 1.4, d * x0, y0 + w); c.closePath(); c.fillStyle = o.sick ? '#8a8a5c' : '#d08a5a'; c.fill();
      curve(c, [d * x0, y0 - w * 0.4, d * x1, y1 - w * 0.2, d * (x2 - 0.01) + m, y2 - 0.05], 0.006, 'rgba(255,226,196,.75)');
    }
    // 口。唇は輪郭を描かず淡くぼかし、波打つ合わせ目と、濃くにじむ口角で見せる
    const m = o.mouth, my = 0.76, h = 0.012 + 0.095 * m, W = 0.18 - 0.03 * m, lip = o.sick ? '168,160,118' : '226,142,122', ink = o.sick ? '58,52,30' : '92,40,34';
    soft(c, 0, my + 0.092 + h * 1.8, 0.13, 0.028, SH, 0.4);
    soft(c, 0, my - 0.02 - h * 0.6, W * 1.05, 0.036 + h * 0.4, lip, 0.6); soft(c, 0, my + 0.03 + h * 1.3, W * 1.05, 0.05 + h * 0.5, lip, 0.8);
    soft(c, -0.01, my + 0.04 + h * 1.6, 0.09, 0.016, LIT, 0.7);
    if (m > 0.05) {
      c.save(); c.beginPath(); c.moveTo(-W * 0.92, my + 0.002); c.bezierCurveTo(-W * 0.5, my - h * 0.75, -W * 0.2, my - h * 0.7, 0, my - h * 0.5); c.bezierCurveTo(W * 0.2, my - h * 0.7, W * 0.5, my - h * 0.75, W * 0.92, my - 0.004); c.quadraticCurveTo(0, my + 0.02 + h * 2.3, -W * 0.92, my + 0.002); c.fillStyle = `rgb(${o.sick ? '44,38,22' : '66,22,22'})`; c.fill(); c.clip();
      oval(c, 0, my - h * 0.4, W * 0.55, h * 0.34, '#f6ece4'); soft(c, 0, my + h * 1.25, W * 0.6, h * 0.55, '206,104,98', 0.85); c.restore();
    } else {
      // 真ん中が少し太く、両端に向かってゆるく波打つ線
      for (const [t, k] of [[0.017, 0.22], [0.009, 0.45], [0.003, 0.95]]) {
        c.beginPath(); c.moveTo(-W, my - 0.006 - t); c.bezierCurveTo(-W * 0.8, my + 0.012 - t, -W * 0.62, my - 0.012 - t, -W * 0.42, my - 0.01 - t); c.bezierCurveTo(-W * 0.22, my - 0.008 - t, -W * 0.14, my + 0.006 - t, 0, my + 0.005 - t); c.bezierCurveTo(W * 0.16, my + 0.004 - t, W * 0.26, my - 0.012 - t, W * 0.44, my - 0.008 - t); c.bezierCurveTo(W * 0.64, my - 0.004 - t, W * 0.8, my + 0.008 - t, W, my - 0.012 - t);
        c.lineTo(W, my - 0.004 + t); c.bezierCurveTo(W * 0.8, my + 0.014 + t, W * 0.6, my + 0.006 + t, W * 0.42, my + 0.003 + t); c.bezierCurveTo(W * 0.24, my + 0.002 + t, W * 0.14, my + 0.019 + t, -W * 0.04, my + 0.019 + t); c.bezierCurveTo(-W * 0.2, my + 0.018 + t, -W * 0.28, my + 0.002 + t, -W * 0.44, my + 0.0 + t); c.bezierCurveTo(-W * 0.64, my + 0.0 + t, -W * 0.8, my + 0.018 + t, -W, my + 0.002 + t); c.closePath();
        c.fillStyle = `rgba(${ink},${k})`; c.fill();
      }
    }
    for (const d of [-1, 1]) soft(c, d * W * (m > 0.05 ? 0.93 : 1), my - (d > 0 ? 0.008 : 0.002), 0.034, 0.026, ink, m > 0.05 ? 0.6 : 0.95, 0, 0.15);        // 口角
    if (!o.egg && hairStyle !== 'none') { c.save(); c.translate(0, -0.99); c.scale(1, 1.2); c.translate(0, 1.06); hair(c, o); c.restore(); }   // 頭のてっぺんを支点に、生え際と毛先を下げる
    c.restore();
  };

  const beast = (c, s, p, t, o) => {
    c.save(); c.translate(p.x, p.y); c.lineCap = c.lineJoin = 'round';
    if (s.stage === 0) {
      const r = p.size * 0.3, wob = Math.sin(t * 5) * (Core.tempOk(s) ? 0.09 : 0.01); c.rotate(wob);
      oval(c, 0, r * 1.05, r * 0.95, r * 0.16, '#0004');
      oval(c, 0, 0, r * 0.9, r * 1.08, grad(c, -r, r, '#fff0c4dd', '#e88a4add'));
      oval(c, 0, r * 0.12, r * 0.6, r * 0.7, '#c9502f55');
      c.save(); c.translate(0, r * 0.15); c.globalAlpha = 0.5; face(c, r * 0.45, { ...o, blink: true, mouth: 0, t, egg: true }); c.restore();
      oval(c, -r * 0.35, -r * 0.55, r * 0.13, r * 0.25, '#ffffffcc', 0.6);
      c.restore(); return;
    }
    const L = p.size, fat = s.stage === 3 && s.form === 'round' ? 1.45 : s.stage === 1 ? 0.7 : 1, sage = s.stage === 3 && s.form === 'sage';
    c.scale(p.turn, 1); c.rotate(p.tilt);
    if (!s.alive) c.scale(1, -1);
    const sway = (u) => Math.sin(t * 5 - u * 3.2) * L * 0.075 * u * u * o.move;   // u: 0=頭 1=尾
    const X = (u) => L * (0.34 - u * 0.99), H = (u) => L * 0.27 * fat * Math.pow(Math.sin(Math.PI * ((fat > 1.2 ? 0.2 : 0.24) + u * (fat > 1.2 ? 0.76 : 0.72))), 0.9) * 1.12 + L * 0.03;
    const fin = grad(c, -L * 0.45, L * 0.45, ...(o.sick ? ['#6d7048', '#b5b48c'] : ['#a83c18ee', '#e58a48e0', '#c65a28e0']));
    // 尾びれ
    const tx = X(1), ty = sway(1), f = sway(1.25) - ty;
    c.beginPath(); c.moveTo(tx + L * 0.05, ty); c.quadraticCurveTo(tx - L * 0.12, ty - L * 0.08, tx - L * 0.36, ty - L * 0.3 + f); c.quadraticCurveTo(tx - L * 0.22, ty + f, tx - L * 0.36, ty + L * 0.28 + f); c.quadraticCurveTo(tx - L * 0.12, ty + L * 0.08, tx + L * 0.05, ty); c.fillStyle = fin; c.fill();
    for (let k = -0.24; k < 0.25; k += 0.04) curve(c, [tx, ty + k * L * 0.12, tx - L * 0.12, ty + k * L * 0.4, tx - L * (0.21 + Math.abs(k) * 0.42), ty + k * L * 1.02 + f], L * 0.006, k * 25 & 1 ? '#6d1f0e88' : '#ffdcae66');
    // 背びれ
    c.beginPath(); c.moveTo(X(0.22), -H(0.22) * 0.8); c.quadraticCurveTo(X(0.3), -H(0.3) - L * 0.27, X(0.62), -H(0.6) - L * 0.12 + sway(0.7)); c.lineTo(X(0.75), sway(0.75) - H(0.75) * 0.6); c.fillStyle = fin; c.fill(); c.save(); c.clip();
    for (let u = 0.27; u < 0.66; u += 0.045) curve(c, [X(u), sway(u) - H(u), X(u + 0.02), sway(u) - H(u) - L * 0.08, X(u + 0.06), sway(u) - H(u) - L * 0.24], L * 0.006, '#6d1f0e88');
    c.restore();
    // 小さい足（成体）
    if (s.stage === 3) for (const u of [0.35, 0.6]) { const k = Math.sin(t * 4 + u * 9) * L * 0.04 * o.move, y = H(u) * 0.8; curve(c, [X(u), y, X(u) + L * 0.03, y + L * 0.12, X(u) + k, y + L * 0.2], L * 0.06, '#a9592f'); curve(c, [X(u) + L * 0.01, y, X(u) + L * 0.04, y + L * 0.12, X(u) + k + L * 0.01, y + L * 0.19], L * 0.018, '#eab07c99'); oval(c, X(u) + k + L * 0.03, y + L * 0.21, L * 0.065, L * 0.03, '#c98050'); soft(c, X(u) + k + L * 0.035, y + L * 0.2, L * 0.05, L * 0.018, '255,226,190', 0.6); }
    // 胴
    c.beginPath(); const N = 16;
    for (let i = 0; i <= N; i++) { const u = i / N; c[i ? 'lineTo' : 'moveTo'](X(u), sway(u) - H(u)); }
    for (let i = N; i >= 0; i--) { const u = i / N; c.lineTo(X(u), sway(u) + H(u)); }
    c.closePath(); c.globalAlpha = s.stage === 1 ? 0.75 : 1;
    c.fillStyle = grad(c, -L * 0.3 * fat, L * 0.32 * fat, ...scale(o.sick)); c.fill();
    c.save(); c.clip(); c.globalAlpha = 1;
    if (s.stage > 1 && !o.sick) for (const [u, v, a, b] of [[0.46, -0.75, 0.2, 0.2], [0.84, -0.2, 0.13, 0.17]]) soft(c, X(u), sway(u) + v * H(u), L * a, L * b * fat, '150,34,10', 0.8, 0, 0.45);       // 鯉の模様
    if (s.stage > 1) for (const [w, col, off] of [[0.011, '#54180a66', 0], [0.008, '#ffe2b877', 0.011]]) {       // うろこ。影のふちと光るふちを重ねる
      c.beginPath();
      for (let i = 0; i < 18; i++) for (let j = -8; j <= 8; j++) {
        const u = 0.18 + i * 0.048 + (j & 1) * 0.024, k = Math.max(0.45, H(u) / (L * 0.33 * fat)), x = X(u) + L * off, y = sway(u) + j * L * 0.047 * fat * k, q = L * 0.034 * (0.5 + k * 0.5) * (fat > 1.2 ? 1.3 : 1);
        c.moveTo(x + q * Math.cos(1.85), y + q * Math.sin(1.85)); c.arc(x, y, q, 1.85, 4.43);
      }
      c.lineWidth = L * w; c.strokeStyle = col; c.stroke();
    }
    soft(c, X(0.45), -H(0.4) * 0.45, L * 0.5, L * 0.07 * fat, '255,246,226', 0.4); soft(c, X(0.5), H(0.4) * 1.05, L * 0.62, L * 0.13 * fat, '70,26,12', 0.5); soft(c, X(0.2), 0, L * 0.2, L * 0.36 * fat, '70,20,8', 0.12);       // つや、腹の影、頭の後ろの影
    c.restore();
    // 胸びれ
    c.save(); c.translate(X(0.44), H(0.44) * 0.36 + sway(0.44)); c.rotate(0.5 + Math.sin(t * 3) * 0.35 * o.move); c.beginPath(); c.moveTo(0, -L * 0.03); c.quadraticCurveTo(-L * 0.18, -L * 0.1, -L * 0.29, -L * 0.03); c.quadraticCurveTo(-L * 0.26, L * 0.09, 0, L * 0.035); c.fillStyle = o.sick ? '#a3a476' : '#d9783af2'; c.fill(); for (let k = -2; k < 4; k++) curve(c, [0, k * L * 0.006, -L * 0.12, k * L * 0.017 - L * 0.01, -L * 0.23, k * L * 0.021], L * 0.006, '#7a26107a'); c.restore();
    // 顔
    c.translate(L * 0.27, 0); c.rotate(-p.tilt * 0.6);
    const r = L * (s.stage === 1 ? 0.27 : fat > 1.2 ? 0.43 : 0.335);
    curve(c, [-r * 0.86, -r * 0.68, -r * 1.36, 0, -r * 0.76, r * 0.76], r * 0.045, '#4a140877'); curve(c, [-r * 0.82, -r * 0.66, -r * 1.3, 0, -r * 0.72, r * 0.74], r * 0.03, '#ffd9a877');       // えら
    c.translate(0, -r * 0.2);             // 頭のてっぺんからあごまでを、胴の太さに合わせる
if (sage) for (let i = 0; i < 44; i++) { const k = (i / 43 - 0.5) * 1.15, l = 1.15 - Math.abs(k) * 1.1 + noise(i) * 0.2; curve(c, [k * r * 0.5, r * 1.0, k * r * 0.8, r * (1.05 + l * 0.35), k * r * 0.5 + Math.sin(t * 1.6 + k * 3) * r * 0.14, r * (1.05 + l * 0.7)], r * 0.05, ['#fff8ea', '#ddd3c0', '#b9ae9c'][i * 7 % 3]); }
    face(c, r, { ...o, sage, t, span: L * 0.3 * fat, lx: o.lx * Math.sign(p.turn || 1) });
if (sage) for (const d of [-1, 1]) for (let i = 0; i < 7; i++) curve(c, [d * r * 0.03, r * (0.76 + i * 0.007), d * r * 0.2, r * (0.74 + i * 0.012), d * r * (0.34 + noise(i) * 0.06), r * (0.95 + i * 0.012)], r * 0.018, i % 3 ? '#f1efee' : '#b9b5b8');
    c.restore();
  };

  return { HAIR, setHair: (k) => { hairStyle = k; }, setColor: (k) => { if (HAIR[k]) hairColor = k; }, water, weeds, sand, beast, oval };
})();
