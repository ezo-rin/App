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

  const face = (c, r, o) => {
    const skin = o.sick ? ['#d9d3a4', '#8f9468'] : ['#f6c795', '#c0764f'], line = '#6b3325';
    oval(c, 0, 0, r, r * 1.1, grad(c, -r, r, ...skin));
    oval(c, 0, -r * 0.62, r * 0.55, r * 0.26, '#ffe2b355');
    for (const d of [-1, 1]) {
      const x = d * r * 0.42, y = -r * 0.12;
      oval(c, x, y + r * 0.05, r * 0.29, r * 0.25, '#a65b40');
      c.save(); c.beginPath(); c.ellipse(x, y, r * 0.25, r * 0.2, 0, 0, TAU); c.clip();
      c.fillStyle = '#fff8e2'; c.fillRect(x - r, y - r, r * 2, r * 2);
      oval(c, x + o.lx * r * 0.1, y + o.ly * r * 0.07 + r * 0.02, r * 0.12, r * 0.13, '#5b3a16');
      oval(c, x + o.lx * r * 0.1, y + o.ly * r * 0.07 + r * 0.02, r * 0.065, r * 0.075, '#170a05');
      oval(c, x + o.lx * r * 0.1 - r * 0.04, y - r * 0.03, r * 0.03, r * 0.03, '#fff');
      const lid = o.blink ? 1 : o.lid;    // 重たいまぶた
      c.fillStyle = skin[0]; c.fillRect(x - r * 0.3, y - r * 0.22, r * 0.6, r * 0.44 * lid);
      c.restore();
      const ly = y - r * 0.2 + r * 0.4 * lid;
      curve(c, [x - r * 0.25, ly + r * 0.02, x, ly - r * 0.03, x + r * 0.25, ly + r * 0.02], r * 0.045, line);
      curve(c, [x - r * 0.2, y + r * 0.27, x, y + r * 0.36, x + r * 0.2, y + r * 0.27], r * 0.03, '#a65b40');
      curve(c, [x - r * 0.28, y - r * (0.34 + (d > 0 ? o.brow : 0)), x, y - r * 0.47, x + r * 0.27, y - r * (0.34 + (d < 0 ? o.brow : 0))], r * (o.sage ? 0.13 : 0.08), o.sage ? '#fff4dc' : '#5a2c1c');
      curve(c, [d * r * 0.2, r * 0.27, d * r * 0.44, r * 0.36, d * r * 0.43, r * 0.62], r * 0.035, '#a65b40');
    }
    curve(c, [r * 0.02, -r * 0.1, r * 0.17, r * 0.18, r * 0.1, r * 0.24], r * 0.04, '#a65b40');
    oval(c, 0, r * 0.24, r * 0.19, r * 0.11, '#dc9166'); oval(c, -r * 0.08, r * 0.28, r * 0.035, r * 0.025, line); oval(c, r * 0.08, r * 0.28, r * 0.035, r * 0.025, line);
    const m = o.mouth;                    // 口
    if (m > 0.05) { oval(c, 0, r * 0.57, r * 0.25, r * (0.06 + 0.17 * m), '#c2503f'); oval(c, 0, r * 0.57, r * 0.18, r * 0.15 * m, '#3b0f0c'); c.fillStyle = '#fff8e2'; c.fillRect(-r * 0.09, r * (0.57 - 0.13 * m), r * 0.18, r * 0.05 * m + 1); }
    else { curve(c, [-r * 0.27, r * 0.6, 0, r * 0.5, r * 0.25, r * 0.57], r * 0.13, '#c2503f'); curve(c, [-r * 0.29, r * 0.61, 0, r * 0.52, r * 0.28, r * 0.57], r * 0.035, line); }
  };

  const beast = (c, s, p, t, o) => {
    c.save(); c.translate(p.x, p.y); c.lineCap = c.lineJoin = 'round';
    if (s.stage === 0) {
      const r = p.size * 0.3, wob = Math.sin(t * 5) * (Core.tempOk(s) ? 0.09 : 0.01); c.rotate(wob);
      oval(c, 0, r * 1.05, r * 0.95, r * 0.16, '#0004');
      oval(c, 0, 0, r * 0.9, r * 1.08, grad(c, -r, r, '#fff0c4dd', '#e88a4add'));
      oval(c, 0, r * 0.12, r * 0.6, r * 0.7, '#c9502f55');
      c.save(); c.translate(0, r * 0.15); c.globalAlpha = 0.5; face(c, r * 0.45, { ...o, blink: true, mouth: 0 }); c.restore();
      oval(c, -r * 0.35, -r * 0.55, r * 0.13, r * 0.25, '#ffffffcc', 0.6);
      c.restore(); return;
    }
    const L = p.size, fat = s.stage === 3 && s.form === 'round' ? 1.45 : s.stage === 1 ? 0.7 : 1, sage = s.stage === 3 && s.form === 'sage';
    c.scale(p.turn, 1); c.rotate(p.tilt);
    if (!s.alive) c.scale(1, -1);
    const sway = (u) => Math.sin(t * 5 - u * 3.2) * L * 0.075 * u * u * o.move;   // u: 0=頭 1=尾
    const X = (u) => L * (0.4 - u * 1.05), H = (u) => L * 0.27 * fat * Math.pow(Math.sin(Math.PI * Math.min(1, 0.3 + u * 0.66)), 0.8) + L * 0.035;
    const fin = grad(c, -L * 0.5, L * 0.5, '#f2a24b', '#a53b22');
    // 尾びれ
    const tx = X(1), ty = sway(1), f = sway(1.25) - ty;
    c.beginPath(); c.moveTo(tx + L * 0.05, ty); c.quadraticCurveTo(tx - L * 0.12, ty - L * 0.08, tx - L * 0.36, ty - L * 0.3 + f); c.quadraticCurveTo(tx - L * 0.22, ty + f, tx - L * 0.36, ty + L * 0.28 + f); c.quadraticCurveTo(tx - L * 0.12, ty + L * 0.08, tx + L * 0.05, ty); c.fillStyle = fin; c.fill();
    for (const k of [-0.2, -0.1, 0.1, 0.2]) curve(c, [tx, ty, tx - L * 0.12, ty + k * L * 0.4, tx - L * 0.25, ty + k * L + f], L * 0.01, '#7c2a18');
    // 背びれ
    c.beginPath(); c.moveTo(X(0.22), -H(0.22) * 0.8); c.quadraticCurveTo(X(0.3), -H(0.3) - L * 0.27, X(0.62), -H(0.6) - L * 0.12 + sway(0.7)); c.lineTo(X(0.75), sway(0.75) - H(0.75) * 0.6); c.fillStyle = fin; c.fill();
    // 小さい足（成体）
    if (s.stage === 3) for (const u of [0.35, 0.6]) { const k = Math.sin(t * 4 + u * 9) * L * 0.04 * o.move, y = H(u) * 0.8; curve(c, [X(u), y, X(u) + L * 0.03, y + L * 0.12, X(u) + k, y + L * 0.2], L * 0.06, '#d88b5c'); oval(c, X(u) + k + L * 0.03, y + L * 0.21, L * 0.065, L * 0.03, '#eba673'); }
    // 胴
    c.beginPath(); const N = 16;
    for (let i = 0; i <= N; i++) { const u = i / N; c[i ? 'lineTo' : 'moveTo'](X(u), sway(u) - H(u)); }
    for (let i = N; i >= 0; i--) { const u = i / N; c.lineTo(X(u), sway(u) + H(u)); }
    c.closePath(); c.globalAlpha = s.stage === 1 ? 0.75 : 1;
    c.fillStyle = grad(c, -L * 0.3 * fat, L * 0.32 * fat, o.sick ? '#777d52' : '#8a4a22', o.sick ? '#a3a676' : '#db8838', '#ffe3a6'); c.fill();
    c.save(); c.clip(); c.globalAlpha = 1;
    if (s.stage > 1) for (let i = 1; i < 13; i++) for (let j = -5; j <= 5; j++) {       // うろこ
      const u = 0.22 + i * 0.06 + (j & 1) * 0.03, x = X(u), y = sway(u) + j * L * 0.066 * fat;
      c.beginPath(); c.arc(x, y, L * 0.045, Math.PI * 0.6, Math.PI * 1.4); c.lineWidth = L * 0.009; c.strokeStyle = '#7a351d70'; c.stroke();
    }
    c.restore();
    // 胸びれ
    c.save(); c.translate(X(0.4), H(0.4) * 0.3 + sway(0.4)); c.rotate(0.5 + Math.sin(t * 3) * 0.35 * o.move); oval(c, -L * 0.12, 0, L * 0.16, L * 0.075, '#f2a24b'); curve(c, [0, 0, -L * 0.1, L * 0.01, -L * 0.23, 0], L * 0.01, '#7c2a18'); c.restore();
    // 顔
    c.translate(L * 0.32, 0); c.rotate(-p.tilt * 0.6);
    const r = L * (s.stage === 1 ? 0.25 : fat > 1.2 ? 0.37 : 0.32);
    if (sage) for (const [k, l] of [[-0.45, 0.8], [-0.2, 1.05], [0.05, 1.2], [0.3, 1], [0.5, 0.75]]) curve(c, [k * r, r * 0.75, k * r * 1.3, r * (0.8 + l * 0.5), k * r * 0.7 + Math.sin(t * 1.6 + k * 3) * r * 0.16, r * (0.8 + l)], r * 0.25, k === 0.05 ? '#fff8e6' : '#e9dcc0');
    face(c, r, { ...o, sage, lx: o.lx * Math.sign(p.turn || 1) });
    if (sage) for (const d of [-1, 1]) curve(c, [d * r * 0.06, r * 0.42, d * r * 0.5, r * 0.35, d * r * 0.85, r * 0.75 + Math.sin(t * 2 + d) * r * 0.06], r * 0.09, '#fff8e6');
    else if (s.stage > 1) curve(c, [-r * 0.05, -r * 1.05, r * 0.15, -r * 1.55, r * 0.4, -r * 1.25 + Math.sin(t * 3) * r * 0.06], r * 0.05, '#5a2c1c');
    c.restore();
  };

  return { water, weeds, sand, beast, oval };
})();
