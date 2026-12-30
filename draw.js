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

  // 顔。魚の頭に、黒い巻き毛と切れ長の目の美形が浮かぶ。中では頭の半径を 1 として描く
  const face = (c, r, o) => {
    const SH = o.sick ? '84,92,58' : '128,78,66', DARK = o.sick ? '34,40,22' : '58,28,28', LIT = o.sick ? '238,240,214' : '255,246,236', G = (o.span || r) / r;
    const hair = o.sage ? ['#8f8d92', '#c9c7ca', '#f6f4f2'] : ['#0f0b0d', '#2a1d1c', '#7a5a4c'];
    c.save(); c.scale(r, r);
    for (const d of [-1, 1]) {              // 耳のかわりのヒレ
      c.save(); c.translate(d * 0.84, 0.08); c.scale(d, 1); c.rotate(0.06 * Math.sin(o.t * 2.5));
      c.beginPath(); c.moveTo(-0.05, -0.2); c.quadraticCurveTo(0.2, -0.36, 0.42, -0.3); c.quadraticCurveTo(0.34, -0.12, 0.4, 0.02); c.quadraticCurveTo(0.27, 0.08, 0.28, 0.22); c.quadraticCurveTo(0.1, 0.22, -0.05, 0.24); c.fillStyle = grad(c, -0.35, 0.25, ...(o.sick ? ['#5c623c', '#b5b48c'] : ['#a83c18', '#eda262'])); c.fill();
      for (const [x, y] of [[0.36, -0.27], [0.34, -0.02], [0.24, 0.17]]) curve(c, [0, y * 0.3, x * 0.5, y * 0.75, x, y], 0.016, '#6d1f0e88');
      c.restore();
    }
    // 輪郭。あごに向かって細くなる
    const outline = () => { c.beginPath(); c.moveTo(0, -1); c.bezierCurveTo(0.62, -1.02, 0.98, -0.62, 0.97, -0.08); c.bezierCurveTo(0.96, 0.34, 0.88, 0.62, 0.6, 0.9); c.bezierCurveTo(0.4, 1.09, 0.22, 1.16, 0, 1.16); c.bezierCurveTo(-0.22, 1.16, -0.4, 1.09, -0.6, 0.9); c.bezierCurveTo(-0.88, 0.62, -0.96, 0.34, -0.97, -0.08); c.bezierCurveTo(-0.98, -0.62, -0.62, -1.02, 0, -1); };
    outline(); c.fillStyle = grad(c, -G, G * 1.1, ...scale(o.sick)); c.fill();
    c.save(); c.clip();
    // うろこは輪郭のきわだけに
    for (const [col, w, off, k0] of [[DARK, 0.015, 0, 0.45], [LIT, 0.01, 0.013, 0.45]]) for (let q = 0; q < 2; q++) {
      c.beginPath(); c.lineWidth = w; c.strokeStyle = `rgba(${col},${k0 * [1, 0.6][q]})`;
      for (let j = 0; j < 23; j++) for (let i = -8; i <= 8; i++) { const x = (i + (j & 1) * 0.5) * 0.13, y = -0.98 + j * 0.095, e = Math.hypot(x / 0.95, (y - 0.12) / 1.12); if ((e > 0.82 ? 0 : e > 0.68 ? 1 : 2) !== q) continue; c.moveTo(x + 0.065, y + off); c.arc(x, y + off, 0.065, 0, Math.PI); }
      c.stroke();
    }
    // なめらかな肌
    soft(c, 0, 0.12, 0.98, 1.16, o.sick ? '214,216,180' : '248,214,186', 0.95, 0, 0.5); soft(c, 0, 0.1, 0.66, 0.9, o.sick ? '222,224,190' : '253,230,212', 0.95, 0, 0.4);
    soft(c, 0, -0.62, 0.95, 0.42, SH, 0.6);                                     // 前髪の影
    for (const d of [-1, 1]) { soft(c, d * 0.74, 0.5, 0.24, 0.5, SH, 0.34, d * 0.4); soft(c, d * 0.4, 0.34, 0.24, 0.14, LIT, 0.75); soft(c, d * 0.5, 0.36, 0.22, 0.1, o.sick ? '150,160,100' : '236,140,120', 0.28); }
    soft(c, 0, 1.18, 0.4, 0.2, SH, 0.5); soft(c, 0, 0.94, 0.13, 0.08, LIT, 0.7);
    c.restore();
    const drop = o.brow * 0.2 - 0.035;
    for (const d of [-1, 1]) {
      c.save(); c.translate(d * 0.42, 0.02); c.scale(d, 1);                      // 右目として描く。+x が目じり
      const W = 0.25, open = o.blink ? 0 : 1 - o.lid * 0.55, up = -0.122 * open + 0.06 * (1 - open);
      soft(c, -0.1, -0.1, 0.32, 0.14, SH, 0.6); soft(c, 0.05, 0.12, 0.26, 0.07, SH, 0.26);
      const top = (k = 0) => c.bezierCurveTo(-0.14, up * 1.5 - 0.02 + k, 0.08, up * 1.5 - 0.01 + k, W, -0.035 + k * 0.4);
      if (open) {
        c.save(); c.beginPath(); c.moveTo(-W, 0.055); top(); c.bezierCurveTo(0.17, 0.1, -0.05, 0.13, -W, 0.055); c.clip();
        c.fillStyle = o.sick ? '#e6e3c4' : '#fbf5f0'; c.fillRect(-1, -1, 2, 2);
        const px = d * o.lx * 0.05 - 0.005, py = -0.015 + o.ly * 0.02, R = 0.135, g = c.createLinearGradient(0, py - R, 0, py + R);
        g.addColorStop(0, '#2c1608'); g.addColorStop(0.45, '#6e4218'); g.addColorStop(0.8, '#b57c2e'); g.addColorStop(1, '#dfb05e');
        oval(c, px, py, R * 0.95, R * 1.06, '#23110a'); oval(c, px, py, R * 0.85, R * 0.96, g); oval(c, px, py - 0.005, 0.058, 0.066, '#0b0505');
        soft(c, 0, up * 1.2, 0.3, 0.085, '20,8,8', 0.75);
        oval(c, px - d * 0.045, py - 0.042, 0.032, 0.027, '#fffffffa'); oval(c, px + d * 0.045, py + 0.05, 0.016, 0.014, '#ffffffcc');
        c.restore();
      }
      // 上まつげ。目じりへ太くなって、はね上がる
      if (open) { c.beginPath(); c.moveTo(-W - 0.02, 0.07); top(-0.008); c.quadraticCurveTo(W + 0.04, -0.035, W + 0.06, -0.05); c.quadraticCurveTo(W + 0.04, 0.0, W - 0.01, 0.0); c.bezierCurveTo(0.09, up * 1.5 + 0.038, -0.13, up * 1.5 + 0.024, -W - 0.02, 0.07); c.fillStyle = '#160b0c'; c.fill(); }
      else { curve(c, [-W, 0.05, 0, 0.15, W + 0.05, 0.02], 0.034, '#160b0c'); }
      c.beginPath(); c.lineWidth = 0.013; c.strokeStyle = '#160b0c';
      for (let i = 0; i < 5; i++) { const x = 0.05 + i * 0.05, y = open ? up * (1.12 - i * 0.18) - 0.01 : 0.1 - i * 0.015, q = open ? -1 : 0.7; c.moveTo(x, y); c.quadraticCurveTo(x + 0.015, y + 0.008 * q, x + 0.028, y + 0.02 * q); }
      c.stroke();
      if (open) curve(c, [-W + 0.04, up * 1.05 - 0.035, 0, up * 1.5 - 0.075, W + 0.02, -0.105], 0.013, `rgba(${DARK},.6)`);         // 二重
      curve(c, [-0.06, 0.112, 0.1, 0.115, W - 0.01, 0.015], 0.012, `rgba(${DARK},.7)`);
      // まっすぐで凛々しい眉
      c.beginPath(); c.moveTo(-0.27, -0.2 + drop); c.quadraticCurveTo(0.03, -0.325 + drop * 0.4, 0.37, -0.235); c.quadraticCurveTo(0.05, -0.245 + drop * 0.4, -0.25, -0.118 + drop); c.closePath(); c.fillStyle = o.sage ? '#a9a6a8' : '#1c1112ee'; c.fill();
      c.restore();
    }
    // 細く通った鼻筋。片側にだけ影を落とす
    soft(c, 0.1, 0.24, 0.085, 0.34, SH, 0.36, 0.06); soft(c, -0.12, -0.02, 0.06, 0.2, SH, 0.45, 0.15); soft(c, 0.1, -0.06, 0.07, 0.17, SH, 0.4, -0.15);
    soft(c, -0.012, 0.2, 0.045, 0.36, LIT, 0.95); soft(c, 0, 0.52, 0.17, 0.05, SH, 0.75); soft(c, -0.01, 0.42, 0.05, 0.045, '255,255,255', 0.85);
    for (const d of [-1, 1]) { oval(c, d * 0.052, 0.492, 0.026, 0.011, `rgba(${DARK},.85)`, d * -0.3); curve(c, [d * 0.108, 0.415, d * 0.137, 0.47, d * 0.092, 0.495], 0.013, `rgba(${DARK},.5)`); }
    // 薄い唇
    const m = o.mouth, my = 0.725, h = 0.012 + 0.095 * m, W = 0.215 - 0.045 * m, lipU = o.sick ? '#8f8a6a' : '#b06a66', lipD = o.sick ? '#b9b592' : '#dc9a92';
    soft(c, 0, my + 0.125 + h, 0.13, 0.035, SH, 0.6);
    c.beginPath(); c.moveTo(-W, my); c.quadraticCurveTo(-W * 0.45, my - 0.04 - h * 0.5, -0.03, my - 0.047 - h * 0.5); c.quadraticCurveTo(0, my - 0.034 - h * 0.5, 0.03, my - 0.047 - h * 0.5); c.quadraticCurveTo(W * 0.45, my - 0.04 - h * 0.5, W, my - 0.012); c.quadraticCurveTo(W * 0.4, my + 0.09 + h * 1.7, 0, my + 0.088 + h * 1.7); c.quadraticCurveTo(-W * 0.45, my + 0.09 + h * 1.7, -W, my);
    c.fillStyle = grad(c, my - 0.05 - h * 0.5, my + 0.08 + h * 1.6, lipU, lipD); c.fill();
    if (m > 0.05) {
      c.save(); c.beginPath(); c.moveTo(-W * 0.86, my + 0.002); c.quadraticCurveTo(0, my - h * 0.85, W * 0.86, my - 0.004); c.quadraticCurveTo(0, my + 0.03 + h * 2.4, -W * 0.86, my + 0.002); c.fillStyle = '#3a1014'; c.fill(); c.clip();
      oval(c, 0, my - h * 0.42, W * 0.6, h * 0.4, '#fbf4ee'); soft(c, 0, my + h * 1.3, W * 0.6, h * 0.6, '206,96,96', 0.9); c.restore();
    } else { c.beginPath(); c.moveTo(-W - 0.035, my + 0.012); c.quadraticCurveTo(-W, my - 0.004, -W * 0.5, my + 0.004); c.quadraticCurveTo(-0.03, my - 0.004, 0, my + 0.01); c.quadraticCurveTo(0.04, my - 0.006, W * 0.6, my + 0.004); c.quadraticCurveTo(W, my - 0.008, W + 0.04, my - 0.034); c.lineWidth = 0.018; c.strokeStyle = '#3f171a'; c.stroke(); }
    soft(c, -0.02, my + 0.052 + h * 1.6, 0.09, 0.016, '255,255,255', 0.75);
    // 髪。太い房を重ね、つやの線を足す
    const lock = (x, y, x1, y1, x2, y2, w, k) => {
      const sway = Math.sin(o.t * 1.7 + x * 4) * 0.018; x2 += sway;
      c.beginPath(); c.moveTo(x - w, y); c.bezierCurveTo(x1 - w * 1.5, y1 - 0.04, x1 - w * 0.9, y1 + 0.14, x2, y2); c.bezierCurveTo(x1 + w * 1.2, y1 + 0.13, x1 + w * 1.5, y1 - 0.06, x + w, y); c.closePath(); c.fillStyle = grad(c, y, y + (y2 - y) * 0.6, hair[1], hair[0]); c.fill();
      c.beginPath(); c.moveTo(x, y + 0.02); c.bezierCurveTo(x1, y1 - 0.02, x1 + w * 0.2, y1 + 0.1, x2, y2 - 0.03); c.lineWidth = 0.012; c.strokeStyle = hair[2] + (o.sage ? 'cc' : '99'); c.stroke();
    };
    c.beginPath(); c.moveTo(-1.0, -0.1); c.bezierCurveTo(-1.2, -0.72, -0.72, -1.24, -0.12, -1.2); c.bezierCurveTo(0.12, -1.3, 0.5, -1.2, 0.68, -1.02); c.bezierCurveTo(1.04, -0.84, 1.12, -0.42, 1.0, -0.1); c.bezierCurveTo(0.95, -0.36, 0.8, -0.5, 0.6, -0.54); c.bezierCurveTo(0.42, -0.5, 0.3, -0.44, 0.2, -0.6); c.bezierCurveTo(0.1, -0.5, -0.2, -0.44, -0.3, -0.56); c.bezierCurveTo(-0.4, -0.46, -0.5, -0.5, -0.62, -0.54); c.bezierCurveTo(-0.82, -0.5, -0.94, -0.36, -1.0, -0.1); c.fillStyle = grad(c, -1.25, -0.2, hair[1], hair[1]); c.fill();
    for (const [x, y, x1, y1, x2, y2, w, k] of [[-0.86, -0.62, -1.06, -0.3, -0.88, 0.22, 0.11, 0], [0.86, -0.62, 1.07, -0.28, 0.9, 0.24, 0.11, 0], [-0.72, -0.78, -0.92, -0.42, -0.7, -0.1, 0.13, 1], [0.74, -0.78, 0.9, -0.42, 0.74, -0.08, 0.13, 1], [-0.48, -0.84, -0.7, -0.5, -0.42, -0.2, 0.13, 0], [0.52, -0.84, 0.66, -0.52, 0.45, -0.22, 0.12, 0], [-0.22, -0.88, -0.42, -0.52, -0.14, -0.26, 0.12, 1], [0.26, -0.88, 0.4, -0.55, 0.2, -0.3, 0.11, 1], [0.02, -0.9, -0.12, -0.56, 0.07, -0.16, 0.1, 0]]) lock(x, y, x1, y1, x2, y2, w, k);
    for (const [x, y, q] of [[-0.88, -0.84, 1], [-0.54, -1.1, 1], [0.64, -1.03, -1], [0.95, -0.78, -1]]) {     // 外にはねる巻き毛
      c.beginPath(); c.moveTo(x + q * 0.26, y - 0.06); c.bezierCurveTo(x + q * 0.05, y - 0.1, x - q * 0.07, y - 0.03, x - q * 0.1, y + 0.1); c.bezierCurveTo(x - q * 0.02, y + 0.05, x + q * 0.06, y + 0.07, x + q * 0.22, y + 0.16); c.closePath(); c.fillStyle = hair[1]; c.fill(); curve(c, [x + q * 0.2, y + 0.03, x, y - 0.02, x - q * 0.07, y + 0.06], 0.01, hair[2] + '88');
    }
    for (const [x, q] of [[-0.6, -0.2], [-0.3, -0.12], [0, 0.02], [0.3, 0.12], [0.58, 0.2]]) curve(c, [x * 0.55, -1.15 + Math.abs(x) * 0.12, x * 0.9 + q * 0.3, -0.98, x + q * 0.6, -0.72], 0.014, hair[2] + (o.sage ? 'cc' : '88'));
    soft(c, -0.3, -0.98, 0.32, 0.07, o.sage ? '255,255,255' : '214,170,150', 0.42, -0.25);
    c.restore();
  };

  const beast = (c, s, p, t, o) => {
    c.save(); c.translate(p.x, p.y); c.lineCap = c.lineJoin = 'round';
    if (s.stage === 0) {
      const r = p.size * 0.3, wob = Math.sin(t * 5) * (Core.tempOk(s) ? 0.09 : 0.01); c.rotate(wob);
      oval(c, 0, r * 1.05, r * 0.95, r * 0.16, '#0004');
      oval(c, 0, 0, r * 0.9, r * 1.08, grad(c, -r, r, '#fff0c4dd', '#e88a4add'));
      oval(c, 0, r * 0.12, r * 0.6, r * 0.7, '#c9502f55');
      c.save(); c.translate(0, r * 0.15); c.globalAlpha = 0.5; face(c, r * 0.45, { ...o, blink: true, mouth: 0, t }); c.restore();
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
    const r = L * (s.stage === 1 ? 0.27 : fat > 1.2 ? 0.45 : 0.38);
    curve(c, [-r * 0.98, -r * 0.7, -r * 1.5, 0, -r * 0.86, r * 0.76], r * 0.045, '#4a140877'); curve(c, [-r * 0.94, -r * 0.68, -r * 1.44, 0, -r * 0.82, r * 0.74], r * 0.03, '#ffd9a877');       // えら
if (sage) for (let i = 0; i < 44; i++) { const k = (i / 43 - 0.5) * 1.15, l = 1.15 - Math.abs(k) * 1.1 + noise(i) * 0.2; curve(c, [k * r * 0.8, r * 0.85, k * r, r * (0.95 + l * 0.4), k * r * 0.5 + Math.sin(t * 1.6 + k * 3) * r * 0.14, r * (0.95 + l * 0.8)], r * 0.05, ['#fff8ea', '#ddd3c0', '#b9ae9c'][i * 7 % 3]); }
    face(c, r, { ...o, sage, t, span: L * 0.3 * fat, lx: o.lx * Math.sign(p.turn || 1) });
if (sage) for (const d of [-1, 1]) for (let i = 0; i < 7; i++) curve(c, [d * r * 0.03, r * (0.6 + i * 0.007), d * r * 0.2, r * (0.58 + i * 0.012), d * r * (0.36 + noise(i) * 0.08), r * (0.8 + i * 0.012)], r * 0.018, i % 3 ? '#f1efee' : '#b9b5b8');
    c.restore();
  };

  return { water, weeds, sand, beast, oval };
})();
