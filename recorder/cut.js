// 録音を1音ずつ切り分け、つなげて話させる。画面に依存しないので Node でもテストできる。
var Cut = (() => {
  const RATE = 24000;
  const rows = [
    ['基本', 'あ い う え お|か き く け こ|さ し す せ そ|た ち つ て と|な に ぬ ね の|は ひ ふ へ ほ|ま み む め も|や ゆ よ|ら り る れ ろ|わ ん'],
    ['にごる音', 'が ぎ ぐ げ ご|ざ じ ず ぜ ぞ|だ で ど|ば び ぶ べ ぼ|ぱ ぴ ぷ ぺ ぽ'],
    ['小さい字', 'きゃ きゅ きょ|しゃ しゅ しょ|ちゃ ちゅ ちょ|にゃ にゅ にょ|ひゃ ひゅ ひょ|みゃ みゅ みょ|りゃ りゅ りょ|ぎゃ ぎゅ ぎょ|じゃ じゅ じょ|びゃ びゅ びょ|ぴゃ ぴゅ ぴょ'],
    ['おまけ', 'ため息 ふん へえ|あー んー は？|鼻で笑う あくび せきばらい'],
  ];
  const LIST = [];
  const GROUPS = rows.map(([name, r], g) => ({ name, rows: r.split('|').map((x) => x.split(' ').map((k) => { const o = { k, g, i: LIST.length, id: 'k' + String(LIST.length).padStart(3, '0') }; LIST.push(o); return o; })) }));

  const rms = (x, a, b) => { let e = 0; for (let i = a; i < b; i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, b - a)); };
  // 小さい音と大きい音の両方を基準にして、声のある所を探す
  const threshold = (levels) => {
    const s = [...levels].sort((a, b) => a - b), floor = s[Math.floor(s.length * 0.15)] || 0, top = s[Math.floor(s.length * 0.97)] || 0;
    return Math.max(floor * 3, top * 0.05, 0.0012);
  };
  const segments = (x, gapMs = 260) => {
    const hop = RATE / 100, lv = []; for (let i = 0; i + hop <= x.length; i += hop) lv.push(rms(x, i, i + hop));
    if (!lv.length) return [];
    const th = threshold(lv), out = []; let a = -1, quiet = 0;
    const gap = gapMs / 10;
    lv.forEach((v, i) => {
      if (v > th) { if (a < 0) a = i; quiet = 0; }
      else if (a >= 0 && ++quiet >= gap) { out.push([a, i - quiet + 1]); a = -1; }
    });
    if (a >= 0) out.push([a, lv.length - quiet]);
    return out.filter(([p, q]) => q - p >= 6 && Math.max(...lv.slice(p, q)) > th * 1.8)
      .map(([p, q]) => ({ a: Math.max(0, (p - 7) * hop), b: Math.min(x.length, (q + 8) * hop) }));
  };
  const resample = (x, from) => {
    if (from === RATE) return x;
    const n = Math.floor(x.length * RATE / from), y = new Float32Array(n), r = from / RATE;
    for (let i = 0; i < n; i++) {
      if (r > 1) { const a = Math.floor(i * r), b = Math.min(x.length, Math.max(a + 1, Math.floor((i + 1) * r))); let s = 0; for (let j = a; j < b; j++) s += x[j]; y[i] = s / (b - a); }
      else { const p = i * r, a = Math.floor(p); y[i] = x[a] + ((x[a + 1] ?? x[a]) - x[a]) * (p - a); }
    }
    return y;
  };
  const problem = (x) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p > 0.985 ? '音割れ' : p < 0.02 ? '小さい' : ''; };

  const toText = (x) => {
    const b = new Uint8Array(x.length * 2), d = new DataView(b.buffer); x.forEach((v, i) => d.setInt16(i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
    return bytesToText(b);
  };
  const bytesToText = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
  const fromText = (t) => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const d = new DataView(b.buffer), x = new Float32Array(b.length >> 1); for (let i = 0; i < x.length; i++) x[i] = d.getInt16(i * 2, true) / 32767; return x; };

  // 波形 → WAV。iPhone の消音モードでも鳴るよう、<audio> で再生するために使う
  const wav = (x) => {
    const b = new ArrayBuffer(44 + x.length * 2), d = new DataView(b), t = (p, s) => [...s].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
    t(0, 'RIFF'); d.setUint32(4, 36 + x.length * 2, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
    return b;
  };

  // 試し用の簡単なつなぎ合わせ。get(かな) で録音を渡す
  const units = (kana) => kana.match(/[ぁ-ん][ゃゅょ]|[ぁ-んー]|[、。？]/g) || [];
  const join = (kana, get) => {
    const u = units(kana), parts = [], fade = RATE * 0.022 | 0; let len = 0;
    u.forEach((k, i) => {
      if (/[、。？]/.test(k)) { parts.push(null); return; }
      const raw = get(k); if (!raw) return;
      const seg = segments(raw)[0], x = seg ? raw.subarray(Math.min(raw.length, seg.a + RATE * 0.045), seg.b) : raw;
      const end = !u[i + 1] || /[、。？]/.test(u[i + 1]), dur = Math.min(x.length, RATE * (end ? 0.34 : 0.19) | 0);
      const sp = (i === 0 ? 0.96 : 1.03 - i * 0.012) * (end && u[i + 1] !== '？' ? 0.95 : 1), n = Math.floor(dur / sp) - 1, y = new Float32Array(Math.max(0, n));
      const g = 0.16 / Math.max(0.01, rms(x, 0, dur));
      for (let j = 0; j < n; j++) { const p = j * sp, a = p | 0; y[j] = (x[a] + ((x[a + 1] || 0) - x[a]) * (p - a)) * Math.min(4, g) * Math.min(1, j / fade, (n - j) / (end ? fade * 5 : fade)); }
      parts.push(y);
    });
    const out = new Float32Array(parts.reduce((s, p) => s + (p ? p.length : RATE * 0.25), RATE * 0.1) | 0); let at = 0;
    for (const p of parts) { if (!p) { at += RATE * 0.22 | 0; continue; } for (let j = 0; j < p.length; j++) out[at + j] += p[j]; len = at + p.length; at = Math.max(0, len - fade); }
    for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * 1.3);
    return out.subarray(0, len);
  };

  return { wav, RATE, LIST, GROUPS, segments, resample, problem, toText, fromText, bytesToText, units, join, rms };
})();
if (typeof module !== 'undefined') module.exports = Cut;
