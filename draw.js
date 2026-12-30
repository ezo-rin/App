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

  // 顔。魚の頭に、彫りの深いおじさんの顔が浮かぶ。中では頭の半径を 1 として描く
  const face = (c, r, o) => {
    const DARK = o.sick ? '38,42,20' : '74,24,10', LIT = o.sick ? '236,236,206' : '255,232,200', G = (o.span || r) / r, old = !o.young;
    c.save(); c.scale(r, r);
    c.beginPath(); c.moveTo(0, -0.98); c.bezierCurveTo(0.7, -1, 1.16, -0.56, 1.14, -0.08); c.bezierCurveTo(1.12, 0.42, 0.62, 1.0, 0, 1.0); c.bezierCurveTo(-0.62, 1.0, -1.12, 0.46, -1.14, -0.08); c.bezierCurveTo(-1.16, -0.56, -0.7, -1, 0, -0.98);
    c.fillStyle = grad(c, -G, G * 1.07, ...scale(o.sick)); c.fill();
    c.save(); c.clip();
    // 肌の明るさと、頭の丸み
    soft(c, 0, 0.3, 0.95, 0.85, o.sick ? '205,204,166' : '244,196,146', 0.85, 0, 0.15);
    soft(c, 0, -0.5, 0.62, 0.3, LIT, 0.5); soft(c, 0, -1.02, 1.1, 0.5, o.sick ? '66,72,40' : '142,42,14', 0.85);
    soft(c, 0, 1.12, 1.0, 0.4, DARK, 0.42); soft(c, 1.2, 0.15, 0.4, 0.95, DARK, 0.5); soft(c, -1.2, 0.15, 0.4, 0.95, DARK, 0.4);
    for (const d of [-1, 1]) { soft(c, d * 0.62, 0.3, 0.3, 0.2, o.sick ? '220,220,180' : '255,206,160', 0.75); soft(c, d * 0.68, 0.4, 0.26, 0.17, o.sick ? '120,130,80' : '206,76,44', 0.32); soft(c, d * 0.66, 0.62, 0.22, 0.26, DARK, 0.26, d * 0.5); }
    // うろこ。額からこめかみ、ほおへ、顔の中心に近いほど薄く
    for (const [col, w, off, k0] of [[DARK, 0.016, 0, 0.5], [LIT, 0.011, 0.014, 0.5]]) for (let q = 0; q < 3; q++) {
      c.beginPath(); c.lineWidth = w; c.strokeStyle = `rgba(${col},${k0 * [1, 0.6, 0.28][q]})`;
      for (let j = 0; j < 17; j++) for (let i = -8; i <= 8; i++) { const x = (i + (j & 1) * 0.5) * 0.145, y = -0.98 + j * 0.1, e = Math.hypot(x / 0.98, (y - 0.24) / 0.98); if ((e > 0.92 ? 0 : e > 0.8 ? 1 : e > 0.68 ? 2 : 3) !== q) continue; c.moveTo(x + 0.072, y + off); c.arc(x, y + off, 0.072, 0, Math.PI); }
      c.stroke();
    }
    if (old) {                               // 額のしわ、ほうれい線、ひげの剃りあと
      for (const [y, w] of [[-0.52, 0.26]]) { curve(c, [-w, y + 0.03, 0, y - 0.05, w, y + 0.03], 0.02, `rgba(${DARK},.36)`); curve(c, [-w, y + 0.052, 0, y - 0.028, w, y + 0.052], 0.016, `rgba(${LIT},.42)`); }
      soft(c, 0, 0.78, 0.42, 0.22, '58,50,48', 0.2);
    }
    c.restore();
    for (const d of [-1, 1]) {
      c.save(); c.translate(d * 0.56, -0.02); c.scale(d * 1.12, 1.2);          // 以下、右目として描く。+x が目じり
      soft(c, -0.06, -0.09, 0.36, 0.24, DARK, 0.55); soft(c, 0, 0.06, 0.32, 0.2, DARK, 0.2);
      const W = 0.235, open = o.blink ? 0 : 1 - o.lid * 0.9, up = -0.205 * open + 0.05 * (1 - open), lo = 0.115, tilt = 0.015;
      const eye = () => { c.beginPath(); c.moveTo(-W, 0.03); c.quadraticCurveTo(-0.05, up * 1.75, W, tilt); c.quadraticCurveTo(0.03, lo * 2, -W, 0.03); };
      if (open) {
        c.save(); eye(); c.clip(); c.fillStyle = o.sick ? '#d9d3a8' : '#f1dfb4'; c.fillRect(-1, -1, 2, 2);
        const px = d * o.lx * 0.055 - 0.005, py = 0.005 + o.ly * 0.03, R = 0.172, g = c.createRadialGradient(px, py + 0.05, 0.01, px, py, R);
        g.addColorStop(0, '#e8b04a'); g.addColorStop(0.55, '#c07a22'); g.addColorStop(0.86, '#6a3410'); g.addColorStop(1, '#1c0c06');
        oval(c, px, py, R, R, g); oval(c, px, py, 0.098, 0.098, '#0c0504');
        soft(c, 0, up - 0.02, 0.3, 0.15, '20,8,4', 0.7);
        oval(c, px - d * 0.045, py - 0.042, 0.038, 0.038, '#fffffff8'); oval(c, px + d * 0.05, py + 0.055, 0.016, 0.013, '#ffffffaa');
        c.restore();
      }
      // 重いまぶた
      const uy = open ? up * 1.75 : 0.13;
      c.beginPath(); c.moveTo(-W - 0.01, 0.03); c.quadraticCurveTo(-0.05, uy, W + 0.02, tilt); c.quadraticCurveTo(W + 0.03, -0.1, 0.12, -0.17); c.quadraticCurveTo(-0.14, -0.2, -W - 0.01, 0.03);
      c.fillStyle = grad(c, -0.2, 0.08, ...(o.sick ? ['#777a50', '#b9b88c'] : ['#a4572c', '#dd9c68'])); c.fill();
      curve(c, [-W, 0.03, -0.05, uy, W + 0.04, tilt + 0.02], 0.032, '#2a100a');
      curve(c, [-W, -0.02, -0.04, -0.27, W + 0.03, -0.05], 0.018, `rgba(${DARK},.6)`);
      curve(c, [-W + 0.03, 0.055, 0.02, lo * 1.9, W, 0.03], 0.014, `rgba(${DARK},.65)`);
      if (old) {                             // 涙袋と目じりのしわ
        soft(c, 0.01, 0.17, 0.21, 0.06, LIT, 0.55); curve(c, [-0.2, 0.13, 0, 0.29, 0.21, 0.14], 0.016, `rgba(${DARK},.28)`);
        for (const [y, e] of [[0.0, -0.04], [0.06, 0.08]]) curve(c, [W + 0.06, y, W + 0.12, y + e * 0.3, W + 0.17, y + e], 0.012, `rgba(${DARK},.24)`);
      }
      // 太い眉。毛を1本ずつ
      const n = old ? 40 : 16, drop = o.brow * 0.6; if (old) soft(c, 0.02, -0.315 + drop * 0.5, 0.32, 0.07, o.sage ? '240,232,215' : '36,18,12', 0.75, 0.02);
      for (let k = 0; k < 3; k++) {
        c.beginPath(); c.lineWidth = 0.016; c.strokeStyle = o.sage ? ['#fffaf0', '#e4dccb', '#c9bfae'][k] : ['#24130d', '#3b2218', old ? '#8d8078' : '#4a2c1e'][k];
        for (let i = k; i < n; i += k === 2 ? 5 : 2) { const u = i / n, x = -0.24 + u * 0.53, y = -0.275 + drop * (1 - u) - Math.sin(u * 2.5) * 0.075 + u * 0.06, l = (o.sage ? 0.13 : 0.1) * (1 - u * 0.45) * (old ? 1 : 0.6), q = noise(i) * 0.03; c.moveTo(x, y + 0.035 + q); c.lineTo(x + 0.055 + u * 0.06, y + 0.035 + q - l * (0.8 - u * 0.75)); }
        c.stroke();
      }
      c.restore();
    }
    // 鼻。低くなだらかな鼻先に、鯉の鼻の穴
    soft(c, 0, 0.12, 0.13, 0.42, LIT, 0.6); soft(c, 0, 0.33, 0.3, 0.17, o.sick ? '204,204,160' : '240,172,122', 0.8, 0, 0.2); soft(c, 0, 0.27, 0.12, 0.05, '255,246,230', 0.65);
    for (const d of [-1, 1]) {
      soft(c, d * 0.24, 0.16, 0.09, 0.3, DARK, 0.26, d * -0.25); soft(c, d * 0.115, 0.335, 0.07, 0.045, DARK, 0.4); oval(c, d * 0.115, 0.335, 0.034, 0.02, '#35100af0', d * 0.35); curve(c, [d * 0.075, 0.315, d * 0.12, 0.29, d * 0.165, 0.325], 0.014, `rgba(${LIT},.7)`);
      if (old) { soft(c, d * 0.44, 0.54, 0.05, 0.17, DARK, 0.4, d * -0.45); curve(c, [d * 0.36, 0.42, d * 0.45, 0.48, d * 0.47, 0.62], 0.014, `rgba(${DARK},.3)`); }
    }
    // 口。片方の端だけ少し上がる
    const m = o.mouth, my = 0.6, lip = o.sick ? '160,150,112' : '214,122,84', W = 0.36 - 0.1 * m, h = 0.02 + 0.15 * m;
    const lips = (w, up, lo) => { c.beginPath(); c.moveTo(-w, my + 0.06); c.bezierCurveTo(-w * 0.75, my - up, -w * 0.25, my - up * 1.25, 0, my - up); c.bezierCurveTo(w * 0.25, my - up * 1.25, w * 0.75, my - up, w, my + 0.05); c.bezierCurveTo(w * 0.8, my + lo, w * 0.35, my + lo * 1.15, 0, my + lo * 1.1); c.bezierCurveTo(-w * 0.35, my + lo * 1.15, -w * 0.8, my + lo, -w, my + 0.06); c.closePath(); };
    soft(c, 0, my + 0.05 + h, W * 1.35, 0.2 + h, DARK, 0.42); soft(c, 0, my + 0.2 + h * 1.4, W * 0.8, 0.05, DARK, 0.4);
    lips(W, 0.07 + h * 0.6, 0.15 + h * 1.4); c.fillStyle = grad(c, my - 0.08 - h, my + 0.18 + h * 1.4, `rgb(${o.sick ? '118,112,74' : '156,66,38'})`, `rgb(${lip})`, `rgb(${o.sick ? '110,104,70' : '150,64,38'})`); c.fill();
    if (m > 0.05) { lips(W * 0.74, h * 0.55, 0.045 + h * 1.25); c.fillStyle = '#260805'; c.fill(); soft(c, 0, my + 0.03 + h, W * 0.5, h * 0.55, '190,84,70', 0.85); }
    else { c.beginPath(); c.moveTo(-W * 0.96, my + 0.07); c.bezierCurveTo(-W * 0.6, my + 0.015, -W * 0.2, my + 0.03, 0, my + 0.04); c.bezierCurveTo(W * 0.3, my + 0.03, W * 0.6, my + 0.01, W * 0.98, my + 0.04); c.lineWidth = 0.026; c.strokeStyle = '#46130b'; c.stroke(); }
    soft(c, -0.04, my + 0.1 + h * 1.35, W * 0.55, 0.026, '255,236,214', 0.75); soft(c, -0.05, my - 0.035 - h * 0.6, W * 0.5, 0.016, '255,226,200', 0.55);
    if (old && !o.sage) for (let k = 0; k < 2; k++) {       // 白髪まじりの口ひげと無精ひげ
      c.beginPath(); c.lineWidth = 0.017; c.strokeStyle = ['#2e1a13e6', '#93857bdd'][k];
      for (let i = k; i < 46; i += k ? 4 : 1) { const u = i / 22.5 - 1.02, y = 0.435 + Math.abs(u) * 0.1 + noise(i) * 0.02 - m * 0.06; c.moveTo(u * 0.27, y); c.lineTo(u * 0.35, y + 0.07); }
      c.stroke(); c.beginPath(); c.lineWidth = 0.009;
      for (let i = k; i < 90; i += k ? 5 : 1) { const an = 0.12 + noise(i) * (Math.PI - 0.24), q = 0.72 + noise(i + 300) * 0.4, x = Math.cos(an) * 0.62 * q, y = 0.42 + Math.sin(an) * 0.48 * q; if (Math.abs(x) < 0.42 && y < 0.82 + 0.16 * m) continue; c.moveTo(x, y); c.lineTo(x + x * 0.02, y + 0.013); }
      c.globalAlpha = 0.55; c.stroke(); c.globalAlpha = 1;
    }
    if (old && !o.sage) for (const d of [-1, 1]) {          // 鯉のひげ
      const w = Math.sin(o.t * 2 + d) * 0.06; c.beginPath(); c.moveTo(d * 0.34, 0.665); c.bezierCurveTo(d * 0.54, 0.57, d * 0.62, 0.82, d * 0.66 + w, 1.08); c.bezierCurveTo(d * 0.56 + w * 0.5, 0.84, d * 0.5, 0.67, d * 0.34, 0.69); c.closePath(); c.fillStyle = o.sick ? '#8b8c62' : '#9c4a24'; c.fill();
    }
    // 濡れたつや
    soft(c, -0.36, -0.74, 0.3, 0.09, '255,255,255', 0.5, -0.32); soft(c, 0.5, -0.66, 0.13, 0.05, '255,255,255', 0.35, 0.45);
    c.restore();
  };

  const beast = (c, s, p, t, o) => {
    c.save(); c.translate(p.x, p.y); c.lineCap = c.lineJoin = 'round';
    if (s.stage === 0) {
      const r = p.size * 0.3, wob = Math.sin(t * 5) * (Core.tempOk(s) ? 0.09 : 0.01); c.rotate(wob);
      oval(c, 0, r * 1.05, r * 0.95, r * 0.16, '#0004');
      oval(c, 0, 0, r * 0.9, r * 1.08, grad(c, -r, r, '#fff0c4dd', '#e88a4add'));
      oval(c, 0, r * 0.12, r * 0.6, r * 0.7, '#c9502f55');
      c.save(); c.translate(0, r * 0.15); c.globalAlpha = 0.5; face(c, r * 0.45, { ...o, blink: true, mouth: 0, young: true, t }); c.restore();
      oval(c, -r * 0.35, -r * 0.55, r * 0.13, r * 0.25, '#ffffffcc', 0.6);
      c.restore(); return;
    }
    const L = p.size, fat = s.stage === 3 && s.form === 'round' ? 1.45 : s.stage === 1 ? 0.7 : 1, sage = s.stage === 3 && s.form === 'sage';
    c.scale(p.turn, 1); c.rotate(p.tilt);
    if (!s.alive) c.scale(1, -1);
    const sway = (u) => Math.sin(t * 5 - u * 3.2) * L * 0.075 * u * u * o.move;   // u: 0=頭 1=尾
    const X = (u) => L * (0.4 - u * 1.05), H = (u) => L * 0.27 * fat * Math.pow(Math.sin(Math.PI * ((fat > 1.2 ? 0.2 : 0.42) + u * (fat > 1.2 ? 0.76 : 0.54))), 0.9) * 1.12 + L * 0.03;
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
    soft(c, X(0.45), -H(0.4) * 0.45, L * 0.5, L * 0.07 * fat, '255,246,226', 0.4); soft(c, X(0.5), H(0.4) * 1.05, L * 0.62, L * 0.13 * fat, '70,26,12', 0.5); soft(c, X(0.2), 0, L * 0.2, L * 0.36 * fat, '70,20,8', 0.42);       // つや、腹の影、頭の後ろの影
    c.restore();
    // 胸びれ
    c.save(); c.translate(X(0.4), H(0.4) * 0.3 + sway(0.4)); c.rotate(0.5 + Math.sin(t * 3) * 0.35 * o.move); c.beginPath(); c.moveTo(0, -L * 0.03); c.quadraticCurveTo(-L * 0.18, -L * 0.1, -L * 0.29, -L * 0.03); c.quadraticCurveTo(-L * 0.26, L * 0.09, 0, L * 0.035); c.fillStyle = o.sick ? '#a3a476' : '#d9783af2'; c.fill(); for (let k = -2; k < 4; k++) curve(c, [0, k * L * 0.006, -L * 0.12, k * L * 0.017 - L * 0.01, -L * 0.23, k * L * 0.021], L * 0.006, '#7a26107a'); c.restore();
    // 顔
    c.translate(L * 0.27, 0); c.rotate(-p.tilt * 0.6);
    const r = L * (s.stage === 1 ? 0.27 : fat > 1.2 ? 0.44 : 0.35);
    curve(c, [-r * 1.0, -r * 0.7, -r * 1.42, 0, -r * 0.95, r * 0.72], r * 0.045, '#4a140877'); curve(c, [-r * 0.96, -r * 0.68, -r * 1.36, 0, -r * 0.91, r * 0.7], r * 0.03, '#ffd9a877');       // えら
if (sage) for (let i = 0; i < 44; i++) { const k = (i / 43 - 0.5) * 1.15, l = 1.15 - Math.abs(k) * 1.1 + noise(i) * 0.2; curve(c, [k * r, r * 0.72, k * r * 1.25, r * (0.8 + l * 0.5), k * r * 0.6 + Math.sin(t * 1.6 + k * 3) * r * 0.14, r * (0.8 + l)], r * 0.05, ['#fff8ea', '#ddd3c0', '#b9ae9c'][i * 7 % 3]); }
    face(c, r, { ...o, sage, t, young: s.stage === 1, span: L * 0.3 * fat, lx: o.lx * Math.sign(p.turn || 1) });
if (sage) for (const d of [-1, 1]) for (let i = 0; i < 9; i++) curve(c, [d * r * 0.03, r * (0.46 + i * 0.009), d * r * 0.36, r * (0.4 + i * 0.018), d * r * (0.62 + noise(i) * 0.12), r * (0.74 + i * 0.012) + Math.sin(t * 2 + d) * r * 0.05], r * 0.026, i % 3 ? '#fff8ea' : '#cdc3b1');
    c.restore();
  };

  return { water, weeds, sand, beast, oval };
})();
