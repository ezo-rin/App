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

  const scale = (sick) => sick ? ['#868b58', '#b3b685', '#e6e4bd'] : ['#f0793a', '#ffb062', '#fff0d2'];      // 体の色（上から下）
  // 顔。魚の頭（体と同じ色）の上に、人の顔だちが浮かんで見えるように描く
  const face = (c, r, o) => {
    const line = '#7a3420', tone = scale(o.sick), G = o.span || r;
    // 頭は体と同じ色の流れで塗り、境目を作らない
    oval(c, r * 0.02, 0, r * 1.12, r * 0.98, grad(c, -G, G * 1.07, ...tone));
    c.save(); c.beginPath(); c.ellipse(r * 0.02, 0, r * 1.12, r * 0.98, 0, 0, TAU); c.clip();
    oval(c, -r * 0.05, -r * 0.98, r * 0.62, r * 0.5, o.sick ? '#8a8f5c' : '#ef6a35');         // 鯉のような頭の模様
    const f = c.createRadialGradient(0, r * 0.22, r * 0.35, 0, r * 0.22, r * 1.0); f.addColorStop(0, o.sick ? '#e6e4bd' : '#ffecd2'); f.addColorStop(0.62, o.sick ? '#e6e4bdee' : '#ffe8c9ee'); f.addColorStop(1, o.sick ? '#e6e4bd00' : '#ffe3bd00');
    c.fillStyle = f; c.fillRect(-r * 1.2, -r, r * 2.4, r * 2.1);
    c.restore();
    for (const d of [-1, 1]) {
      const x = d * r * 0.47, y = r * 0.06, R = r * 0.275;
      oval(c, d * r * 0.7, r * 0.44, r * 0.18, r * 0.11, o.sick ? '#b9b98a88' : '#ff8f7a99');          // ほっぺ
      c.save(); c.beginPath(); c.ellipse(x, y, R, R * 1.06, 0, 0, TAU); c.clip();
      c.fillStyle = '#fffdf4'; c.fillRect(x - r, y - r, r * 2, r * 2);
      const px = x + o.lx * r * 0.07 - d * r * 0.02, py = y + o.ly * r * 0.05 + r * 0.03;
      oval(c, px, py, R * 0.84, R * 0.92, '#6b3a1a'); oval(c, px, py + R * 0.22, R * 0.55, R * 0.45, '#b06a2c'); oval(c, px, py, R * 0.45, R * 0.52, '#1d0d08');
      oval(c, px - R * 0.26, py - R * 0.16, R * 0.23, R * 0.23, '#fff'); oval(c, px + R * 0.26, py + R * 0.32, R * 0.11, R * 0.11, '#ffffffdd');
      const top = y - R * 1.06, lid = o.blink ? 1 : o.lid * 0.7, ly = top + R * 2.12 * lid;
      c.beginPath(); c.moveTo(x - r, top - r); c.lineTo(x + r, top - r); c.lineTo(x + r, ly); c.quadraticCurveTo(x, ly - R * (o.blink ? -0.2 : 0.14), x - r, ly); c.fillStyle = o.sick ? '#d3d1a2' : '#ffd6ab'; c.fill();
      c.restore();
      const w = R * (o.blink ? 0.95 : Math.min(1, 0.5 + lid * 1.7));
      curve(c, [x - w, ly + R * 0.03, x, ly - R * (o.blink ? -0.3 : 0.15), x + w, ly + R * 0.03], r * 0.055, line);
      if (!o.blink) curve(c, [x + d * w, ly + R * 0.02, x + d * (w + R * 0.12), ly, x + d * (w + R * 0.2), ly - R * 0.12], r * 0.045, line);     // 目じり
      const by = y - r * 0.4, tilt = r * (o.brow * 0.5 - 0.03);                    // 短い眉
      curve(c, [x - r * 0.15, by + (d > 0 ? tilt : 0), x, by - r * 0.07, x + r * 0.15, by + (d < 0 ? tilt : 0)], r * (o.sage ? 0.13 : 0.065), o.sage ? '#fff8e6' : '#9a4a22');
    }
    oval(c, -r * 0.045, r * 0.33, r * 0.018, r * 0.014, '#c9774f'); oval(c, r * 0.045, r * 0.33, r * 0.018, r * 0.014, '#c9774f');      // 鼻の穴
    const m = o.mouth, my = r * 0.57;       // 魚らしい、ぷっくりした口
    if (m > 0.05) { oval(c, 0, my, r * (0.17 + 0.03 * m), r * (0.09 + 0.12 * m), '#f0806a'); oval(c, 0, my, r * (0.1 + 0.03 * m), r * (0.02 + 0.115 * m), '#6a1d18'); oval(c, 0, my + r * 0.075 * m, r * 0.07, r * 0.04 * m, '#ff9a8a'); }
    else { oval(c, 0, my - r * 0.03, r * 0.15, r * 0.055, '#f0806a'); oval(c, 0, my + r * 0.04, r * 0.12, r * 0.05, '#f59a82'); curve(c, [-r * 0.17, my + r * 0.035, 0, my - r * 0.025, r * 0.17, my + r * 0.035], r * 0.035, '#a8402f'); }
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
    const X = (u) => L * (0.4 - u * 1.05), H = (u) => L * 0.27 * fat * Math.pow(Math.sin(Math.PI * ((fat > 1.2 ? 0.2 : 0.42) + u * (fat > 1.2 ? 0.76 : 0.54))), 0.9) * 1.12 + L * 0.03;
    const fin = grad(c, -L * 0.5, L * 0.5, '#ffb566', '#e8592f');
    // 尾びれ
    const tx = X(1), ty = sway(1), f = sway(1.25) - ty;
    c.beginPath(); c.moveTo(tx + L * 0.05, ty); c.quadraticCurveTo(tx - L * 0.12, ty - L * 0.08, tx - L * 0.36, ty - L * 0.3 + f); c.quadraticCurveTo(tx - L * 0.22, ty + f, tx - L * 0.36, ty + L * 0.28 + f); c.quadraticCurveTo(tx - L * 0.12, ty + L * 0.08, tx + L * 0.05, ty); c.fillStyle = fin; c.fill();
    for (const k of [-0.2, -0.1, 0.1, 0.2]) curve(c, [tx, ty, tx - L * 0.12, ty + k * L * 0.4, tx - L * 0.25, ty + k * L + f], L * 0.01, '#c4452a');
    // 背びれ
    c.beginPath(); c.moveTo(X(0.22), -H(0.22) * 0.8); c.quadraticCurveTo(X(0.3), -H(0.3) - L * 0.27, X(0.62), -H(0.6) - L * 0.12 + sway(0.7)); c.lineTo(X(0.75), sway(0.75) - H(0.75) * 0.6); c.fillStyle = fin; c.fill();
    // 小さい足（成体）
    if (s.stage === 3) for (const u of [0.35, 0.6]) { const k = Math.sin(t * 4 + u * 9) * L * 0.04 * o.move, y = H(u) * 0.8; curve(c, [X(u), y, X(u) + L * 0.03, y + L * 0.12, X(u) + k, y + L * 0.2], L * 0.06, '#d88b5c'); oval(c, X(u) + k + L * 0.03, y + L * 0.21, L * 0.065, L * 0.03, '#eba673'); }
    // 胴
    c.beginPath(); const N = 16;
    for (let i = 0; i <= N; i++) { const u = i / N; c[i ? 'lineTo' : 'moveTo'](X(u), sway(u) - H(u)); }
    for (let i = N; i >= 0; i--) { const u = i / N; c.lineTo(X(u), sway(u) + H(u)); }
    c.closePath(); c.globalAlpha = s.stage === 1 ? 0.75 : 1;
    c.fillStyle = grad(c, -L * 0.3 * fat, L * 0.32 * fat, ...scale(o.sick)); c.fill();
    c.save(); c.clip(); c.globalAlpha = 1;
    if (s.stage > 1) for (let i = 1; i < 13; i++) for (let j = -5; j <= 5; j++) {       // うろこ
      const u = 0.22 + i * 0.06 + (j & 1) * 0.03, x = X(u), y = sway(u) + j * L * 0.066 * fat;
      c.beginPath(); c.arc(x, y, L * 0.045, Math.PI * 0.6, Math.PI * 1.4); c.lineWidth = L * 0.009; c.strokeStyle = '#c4562c66'; c.stroke();
    }
    if (s.stage > 1 && !o.sick) for (const [u, v, a, b] of [[0.5, -0.9, 0.17, 0.2], [0.86, -0.3, 0.1, 0.16]]) oval(c, X(u), sway(u) + v * H(u), L * a, L * b * fat, '#ef5f3066');       // 鯉の模様
    c.restore();
    // 胸びれ
    c.save(); c.translate(X(0.4), H(0.4) * 0.3 + sway(0.4)); c.rotate(0.5 + Math.sin(t * 3) * 0.35 * o.move); oval(c, -L * 0.12, 0, L * 0.16, L * 0.075, '#f2a24b'); curve(c, [0, 0, -L * 0.1, L * 0.01, -L * 0.23, 0], L * 0.01, '#c4452a'); c.restore();
    // 顔
    c.translate(L * 0.27, 0); c.rotate(-p.tilt * 0.6);
    const r = L * (s.stage === 1 ? 0.27 : fat > 1.2 ? 0.44 : 0.35);
    curve(c, [-r * 1.12, -r * 0.62, -r * 1.42, 0, -r * 1.1, r * 0.62], r * 0.045, '#c4562c99');       // えら
    if (sage) for (const [k, l] of [[-0.45, 0.8], [-0.2, 1.05], [0.05, 1.2], [0.3, 1], [0.5, 0.75]]) curve(c, [k * r, r * 0.75, k * r * 1.3, r * (0.8 + l * 0.5), k * r * 0.7 + Math.sin(t * 1.6 + k * 3) * r * 0.16, r * (0.8 + l)], r * 0.25, k === 0.05 ? '#fff8e6' : '#e9dcc0');
    face(c, r, { ...o, sage, span: L * 0.3 * fat, lx: o.lx * Math.sign(p.turn || 1) });
    if (sage) for (const d of [-1, 1]) curve(c, [d * r * 0.05, r * 0.45, d * r * 0.4, r * 0.38, d * r * 0.72, r * 0.72 + Math.sin(t * 2 + d) * r * 0.06], r * 0.09, '#fff8e6');
    c.restore();
  };

  return { water, weeds, sand, beast, oval };
})();
