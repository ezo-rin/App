// ジンメの声を波形から作る（フォルマント合成）。録音素材も外部サービスも使わない。
// 入力は「発音どおりのかな」。空白＝文節の切れ目、' ＝その直後で声が下がる印。
var Synth = (() => {
  const RATE = 24000, HOP = 120;                      // 5ミリ秒ごとに声道の形を決める
  const V = { a: [760, 1180, 2500], i: [300, 2150, 2900], u: [340, 1200, 2300], e: [490, 1800, 2500], o: [480, 840, 2450] };
  const rows = {
    '': 'あいうえお', k: 'かきくけこ', s: 'さ すせそ', t: 'た  てと', n: 'なにぬねの', h: 'は  へほ', m: 'まみむめも', r: 'らりるれろ',
    g: 'がぎぐげご', z: 'ざ ずぜぞ', d: 'だ  でど', b: 'ばびぶべぼ', p: 'ぱぴぷぺぽ', y: 'や ゆ よ', w: 'わ    ',
  };
  const KANA = { し: ['sh', 'i'], ち: ['ch', 'i'], つ: ['ts', 'u'], ひ: ['hy', 'i'], ふ: ['f', 'u'], じ: ['j', 'i'], ぢ: ['j', 'i'], づ: ['z', 'u'], を: ['', 'o'], ゔ: ['b', 'u'], ぁ: ['', 'a'], ぃ: ['', 'i'], ぅ: ['', 'u'], ぇ: ['', 'e'], ぉ: ['', 'o'] };
  for (const [c, r] of Object.entries(rows)) [...r].forEach((k, i) => { if (k !== ' ') KANA[k] = [c, 'aiueo'[i]]; });
  // [閉鎖ms, 閉鎖中の声, 摩擦ms, 摩擦の強さ, 摩擦の高さHz, 摩擦中の声, 渡りms, F2の出発点(0=母音のまま)]
  const C = {
    k: [48, 0, 24, 0.5, 0, 0, 30, 0], t: [45, 0, 14, 0.6, 4200, 0, 32, 1700], p: [52, 0, 10, 0.4, 900, 0, 32, 850], s: [0, 0, 88, 0.42, 6000, 0, 32, 1650],
    sh: [0, 0, 90, 0.6, 3100, 0, 32, 2000], ch: [38, 0, 52, 0.6, 3300, 0, 30, 2000], ts: [36, 0, 52, 0.45, 6000, 0, 30, 1650], h: [0, 0, 55, 0.35, -1, 0, 22, 0],
    hy: [0, 0, 70, 0.4, 3300, 0, 26, 2200], f: [0, 0, 62, 0.22, 1500, 0, 30, 900], g: [36, 0.3, 12, 0.25, 0, 0.4, 30, 0], d: [34, 0.3, 8, 0.3, 4000, 0.4, 32, 1700],
    b: [40, 0.3, 6, 0.15, 900, 0.4, 32, 850], z: [14, 0.3, 54, 0.26, 5600, 0.45, 32, 1650], j: [18, 0.3, 46, 0.34, 3100, 0.45, 30, 2000],
  };
  const SOFT = { n: [55, 1650, 270], m: [58, 950, 270], r: [24, 1450, 330], y: [48, 2150, 300], w: [48, 750, 330] };
  const DULL = new Set(['k', 's', 't', 'p', 'h', 'sh', 'ch', 'ts', 'hy', 'f']);

  // かな → 拍の列。hi は声の高さの山（0〜1）
  const parse = (text) => {
    const t = text.normalize('NFKC').replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[’`´]/g, "'");
    const out = []; let phrase = [], drop = -1;
    const close = (q) => {
      phrase.forEach((m, i) => { m.hi = drop >= 0 ? (i <= drop && (i > 0 || drop === 0) ? 1 : i > drop ? 0.12 : 0.4) : i === 0 ? 0.4 : 0.85 - i * 0.03; });
      if (q && phrase.length) phrase.at(-1).ask = true;
      phrase = []; drop = -1;
    };
    for (const ch of t) {
      const last = phrase.at(-1);
      if (ch === "'") { if (phrase.length && drop < 0) drop = phrase.length - 1; continue; }
      if ('ゃゅょ'.includes(ch) && last) { if (last.v === 'i') { last.v = { ゃ: 'a', ゅ: 'u', ょ: 'o' }[ch]; last.glide = !['sh', 'ch', 'j'].includes(last.c); } continue; }
      if ('ぁぃぅぇぉ'.includes(ch) && last && /[フふてでうヴゔつ]/.test(last.k)) { last.v = KANA[ch][1]; if (last.k === 'う') last.c = 'w'; continue; }
      let m = null;
      if (ch === 'ー' || ch === '〜' || ch === '~') { if (last?.v) m = { c: '', v: last.v, k: ch }; }
      else if (ch === 'っ') m = { stop: true, k: ch };
      else if (ch === 'ん') m = { nasal: true, k: ch };
      else if (KANA[ch]) m = { c: KANA[ch][0], v: KANA[ch][1], k: ch };
      if (m) { phrase.push(m); out.push(m); continue; }
      if (/[。、,.!?…・\n]/.test(ch)) {
        close(ch === '?'); const ms = /[、,・]/.test(ch) ? 190 : ch === '…' ? 260 : 400, p = out.at(-1);
        if (p?.pause) p.pause = Math.min(900, Math.max(p.pause, ms) + (ch === '…' ? 160 : 0)); else if (p) out.push({ pause: ms });
      } else if (/\s/.test(ch)) close(false);
    }
    close(false);
    while (out.at(-1)?.pause) out.pop();
    out.forEach((m, i) => {
      const n = out[i + 1], next = !n || n.pause ? 'end' : n.stop ? 'dull' : DULL.has(n.c) ? 'dull' : '';
      m.mute = DULL.has(m.c) && (m.v === 'i' || m.v === 'u') && !m.glide && (next === 'dull' || (next === 'end' && m.k === 'す'));   // 無声化
      if (!n || n.pause) m.last = true;
    });
    return out;
  };

  // 拍の列 → 5ミリ秒ごとの設定
  const frames = (ms, o) => {
    const F = [], slow = o.slow, q = o.tract; let since = 0, at = null;
    const add = (dur, p) => { const n = Math.max(1, Math.round(dur * slow / 5)); for (let i = 0; i < n; i++) F.push(p((i + 0.5) / n)); };
    const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
    for (const m of ms) {
      if (!m.pause && !at) at = m.v ? V[m.v] : V.u;               // 休みのあとは、前の母音を引きずらない
      const down = Math.max(0.72, 1 - since * 0.011), top = down * (0.86 + 0.34 * (m.hi ?? 0.5)); since++;
      const f0 = (k) => o.f0 * (top + (m.ask ? 0.5 * k * k : m.last ? -0.13 * k : 0));
      const base = { av: 0, ah: 0, af: 0, ff: 3000, f: at || V.u, nas: 0 };
      if (m.pause) { add(m.pause * 0.9, () => ({ ...base, f0: o.f0 * 0.8 })); since = 0; at = null; continue; }
      if (m.stop) { add(105, () => ({ ...base, f0: f0(0) })); continue; }
      if (m.nasal) { const from = at, to = [270, 1250, 2300]; add(115, (k) => ({ ...base, f: mix(from, to, Math.min(1, k * 3)), f0: f0(k), av: m.last ? 0.62 * (1 - k * 0.7) : 0.62, nas: 1 })); at = to; continue; }
      const v = V[m.v], c = C[m.c], s = SOFT[m.c]; let start = v, glide = 0;
      if (c) {
        const [cl, cv, fr, fa, ff, fv, gl, f2] = c, from = at;
        start = m.glide ? [300, 2150, 2700] : [c[0] ? 280 : (v[0] + 300) / 2, f2 || v[1], v[2]]; glide = m.glide ? 60 : gl;
        if (cl) add(cl, (k) => ({ ...base, f: mix(from, start, k), f0: f0(0) * 0.96, av: cv }));
        const hz = ff > 0 ? ff : ff < 0 ? 0 : Math.max(1100, v[1] * 1.05);
        add(fr, (k) => ({ ...base, f: hz ? start : v, f0: f0(0) * 0.97, av: fv, af: hz ? fa * Math.min(1, k * 4, (1 - k) * 5 + 0.3) : 0, ff: hz, ah: hz ? 0 : fa }));
        if (DULL.has(m.c) && m.c !== 'h' && c[0]) add(9, () => ({ ...base, f: start, f0: f0(0), ah: 0.25 }));
      } else if (s) {
        start = [s[2], s[1], 2350]; glide = m.glide ? 60 : 34; const from = at, nas = m.c === 'n' || m.c === 'm' ? 1 : 0;
        add(s[0], (k) => ({ ...base, f: mix(from, start, Math.min(1, k * 2)), f0: f0(0), av: nas ? 0.55 : m.c === 'r' ? 0.45 : 0.8, nas }));
        if (m.glide) start = [300, 2150, 2700];
      } else { start = at; glide = 38; }
      if (m.mute) { add(38, (k) => ({ ...base, f: v, f0: f0(0), ah: 0.12 * (1 - k) })); at = v; continue; }
      const dur = (c || s ? 88 : 125) * (m.last ? 1.75 : 1), g = Math.min(0.75, glide / dur);
      add(dur, (k) => {
        const e = g ? Math.min(1, k / g) : 1, ease = e * e * (3 - 2 * e);
        return { ...base, f: mix(start, v, ease), f0: f0(k), av: m.last ? Math.min(1, (1 - k) * 2.6) : 1, ah: m.last ? 0.1 + k * 0.12 : 0.05 };
      });
      at = v;
    }
    for (const f of F) f.f = f.f.map((x) => x * q);
    return F;
  };

  const render = (kana, o) => {
    const F = frames(parse(kana), o), n = F.length * HOP + RATE * 0.25 | 0, out = new Float32Array(n);
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff - 1;
    const reso = () => ({ y1: 0, y2: 0, a: 0, b: 0, c: 0 });
    const tune = (r, f, bw) => { const e = Math.exp(-Math.PI * bw / RATE); r.c = -e * e; r.b = 2 * e * Math.cos(2 * Math.PI * Math.min(f, RATE * 0.46) / RATE); r.a = 1 - r.b - r.c; };
    const run = (r, x) => { const y = r.a * x + r.b * r.y1 + r.c * r.y2; r.y2 = r.y1; r.y1 = y; return y; };
    const R = [reso(), reso(), reso(), reso(), reso()], N = reso();
    let ph = 0, amp = 1, jit = 1, pulse = 0, cur = { av: 0, ah: 0, af: 0 }, f0 = o.f0, prev = 0;
    for (let i = 0; i < F.length * HOP; i++) {
      const p = F[i / HOP | 0];
      if (i % HOP === 0) {
        const t = i / RATE, w = 1 + o.wobble * Math.sin(t * 27) ;      // 水中のゆらぎ
        const b = p.nas ? 1.7 : 1;
        tune(R[0], p.f[0] * w, 75 * b); tune(R[1], p.f[1] * w, 100 * b); tune(R[2], p.f[2], 150 * b); tune(R[3], 3400 * o.tract, 240); tune(R[4], 4300 * o.tract, 320);
        const hz = Math.max(500, p.ff); tune(N, hz, hz * 0.32);
      }
      const k = 0.012; cur.av += (p.av - cur.av) * k; cur.ah += (p.ah - cur.ah) * k; cur.af += (p.af - cur.af) * k * 2.5; f0 += (p.f0 - f0) * 0.0012;
      ph += f0 * jit / RATE;
      if (ph >= 1) { ph -= 1; jit = 1 + rnd() * o.rough; amp = 1 + rnd() * o.rough * 4; pulse ^= 1; if (pulse && o.creak) amp *= 1 - o.creak; }
      // 声帯のひと開き。ゆっくり開いて急に閉じる
      const open = 0.62, g = ph < open * 0.7 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / (open * 0.7)) : ph < open ? Math.cos(Math.PI / 2 * (ph - open * 0.7) / (open * 0.3)) : 0;
      const d = (g - prev) * 9; prev = g;
      const noise = rnd();
      let x = d * amp * cur.av + noise * (cur.ah + o.breath * cur.av * (0.4 + g)) * 0.55;
      for (const r of R) x = run(r, x);
      out[i] = x + run(N, noise * cur.af) * 1.1;
    }
    return finish(out, o);
  };
  // こもり・水槽の響き・音量そろえ
  const finish = (out, o) => {
    const n = out.length;
    let lp = 0, dc = 0, peak = 0; const d1 = RATE * 0.023 | 0, d2 = RATE * 0.041 | 0, c = Math.min(0.95, 1 - Math.exp(-2 * Math.PI * o.dark / RATE));
    for (let i = 0; i < n; i++) { lp += c * (out[i] - lp); dc += 0.004 * (lp - dc); out[i] = lp - dc; }
    for (let i = d2; i < n; i++) out[i] += o.tank * (0.55 * out[i - d1] + 0.4 * out[i - d2]);
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
    if (peak > 0) for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] / peak * 1.7) * 0.85;
    return out;
  };

  // 波形 → WAV。iPhone の消音モードでも鳴るよう、<audio> で再生するために使う
  const wav = (x) => {
    const b = new ArrayBuffer(44 + x.length * 2), d = new DataView(b), t = (p, s) => [...s].forEach((c, i) => d.setUint8(p + i, c.charCodeAt(0)));
    t(0, 'RIFF'); d.setUint32(4, 36 + x.length * 2, true); t(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
    d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); t(36, 'data'); d.setUint32(40, x.length * 2, true);
    for (let i = 0; i < x.length; i++) d.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x[i])) * 32767, true);
    return b;
  };

  // 声の高さを変えずに、x の a〜b を want サンプルに伸ばす。波の形が合う場所を選んで重ねていく
  const stretch = (x, a, b, want) => {
    const have = b - a, W = 960, H = 480;
    if (want <= have || have < W * 2) return x.subarray(0, Math.min(b, a + want));
    const y = new Float32Array(a + want + W); y.set(x.subarray(0, a + H));
    let from = a;                                       // 直前に使った場所
    for (let at = a; at < a + want; at += H) {
      const aim = a + Math.min(1, (at - a) / want) * (have - W); let best = -Infinity, pick = a;
      if (at > a) for (let q = Math.max(a, aim - 170) | 0; q < Math.min(b - W, aim + 170); q += 3) { let c = 0, e = 1e-6; for (let j = 0; j < H; j += 4) { const v = x[q + j]; c += v * x[from + H + j]; e += v * v; } c /= Math.sqrt(e); if (c > best) { best = c; pick = q; } }
      for (let j = 0; j < W; j++) { const w = j < H ? (at === a ? 1 : j / H) : 1; y[at + j] = (j < H ? y[at + j] * (1 - w) : 0) + (x[pick + j] || 0) * w; }
      from = pick;
    }
    return y.subarray(0, a + want);
  };
  // 本人の録音（bank）をつないで話す。bank.units[かな] = { x: 波形, on: 母音の始まり, f0: 声の高さ }
  const speakWith = (kana, bank, o = STYLES.real) => {
    const MS = RATE / 1000, U = bank.units, seq = parse(kana), out = new Float32Array(Math.ceil(RATE * (1 + seq.length * 0.7 + seq.reduce((s, m) => s + (m.pause || 0), 0) / 500 + 1)));
    const plain = { ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お', を: 'お', ぢ: 'じ', づ: 'ず', ゔ: 'ぶ' };
    const LONG = [[/^は[ーぁあ]+$/, 'はぁ'], [/^ふん$/, 'ふん'], [/^へ[ーえぇ]+$/, 'へえ'], [/^あー+$/, 'あー'], [/^んー+$/, 'んー']];
    const whole = (x, gain) => { const n = Math.min(x.length, out.length - at | 0), f = 8 * MS; for (let j = 0; j < n; j++) out[(at | 0) + j] = x[j] * gain * Math.min(1, j / f, (n - j) / (f * 6)); at += n; };
    let at = 0, since = 0, joined = false;                          // at: 次の音を置く位置
    if (/^\s*[…]/.test(kana) && U['はぁ']) { whole(U['はぁ'].x, 0.6); at += 120 * MS; }      // 「……」で始まるセリフは、ため息から
    for (let i = 0; i < seq.length; i++) {
      const m = seq[i];
      if (i === 0 || seq[i - 1].pause) {          // 「ふん」「へえ」だけの所は、録音をそのまま流す
        let e = i; while (seq[e] && !seq[e].pause) e++;
        const w = seq.slice(i, e).map((q) => q.k).join(''), hit = LONG.find(([re, k]) => re.test(w) && U[k]);
        if (hit) { whole(U[hit[1]].x, 0.9); joined = false; i = e - 1; continue; }
      }
      if (m.pause) { at += m.pause * MS * o.rest; since = 0; joined = false; continue; }
      if (m.stop) { at += 85 * MS * o.slow; joined = false; continue; }
      const small = m.glide || (['sh', 'ch', 'j'].includes(m.c) && m.v !== 'i') ? { a: 'ゃ', u: 'ゅ', o: 'ょ' }[m.v] : '';
      const u = U[m.nasal ? 'ん' : m.k + (small || '')] || U[m.k === 'ー' || m.k === '~' || m.k === '〜' ? { a: 'あ', i: 'い', u: 'う', e: 'え', o: 'お' }[m.v] : plain[m.k] || m.k] || U['ん'];
      let more = 0; while (seq[i + 1] && seq[i + 1].c === '' && seq[i + 1].v === m.v && !seq[i + 1].pause) { more++; i++; }   // のばす音は、つなぎ直さず母音を長く使う
      const last = seq[i].last, ask = seq[i].ask, down = Math.max(0.92, 1.03 - since * 0.006); since += 1 + more;
      const k0 = Math.min(1.14, Math.max(0.88, o.f0 / u.f0 * down * (0.95 + 0.12 * (m.hi ?? 0.5))));
      const vowel = (m.mute ? 12 : last ? 165 : 88) * o.slow + more * 85 * o.slow, body = u.on + 12 * MS | 0, room = u.x.length - 2 - body, src = stretch(u.x, body, body + Math.round(room * (last ? 0.95 : 0.7)), Math.max(1, vowel * MS - 12 * MS | 0)), len = src.length - 1;
      const from = m.c === '' && !m.nasal && joined ? Math.max(0, u.on - 10 * MS) : 0;          // 母音どうしは立ち上がりを省いて滑らかに
      const n = Math.floor((len - from) / k0), y = new Float32Array(n);
      for (let j = 0, p = from; j < n && p < len; j++) { const a = p | 0; y[j] = src[a] + (src[a + 1] - src[a]) * (p - a); p += k0 * (ask ? 1 + 0.16 * (j / n) ** 2 : last ? 1 - 0.07 * (j / n) : 1); }
      const soft = m.c === '' || m.nasal || 'nmrywgzdbj'.includes(m.c), f = (joined ? (soft ? 26 : 9) : 3) * MS | 0;
      let pos = Math.max(0, Math.round(at - (joined ? f : 0)));
      if (joined && soft) {                    // 波の山がそろう位置を探してからつなぐ
        let best = -Infinity, shift = 0;
        for (let d = 0; d < RATE / 75; d += 4) { let c = 0, e = 1e-6; for (let j = 0; j < f; j += 3) { const v = out[Math.max(0, pos - d) + j]; c += v * y[j]; e += v * v; } c /= Math.sqrt(e); if (c > best) { best = c; shift = d; } }
        pos = Math.max(0, pos - shift);
      }
      const end = Math.round(at), tail = (last ? 70 : 6) * MS | 0;
      for (let j = pos + f; j < end; j++) out[j] = 0;             // 重ねた先の古い音を消す
      for (let j = 0; j < n; j++) {
        const w = Math.min(1, j / f), z = Math.min(1, (n - j) / tail), g = last ? 1 - 0.3 * j / n : 1;
        out[pos + j] = (j < f ? out[pos + j] * (1 - w) : 0) + y[j] * w * z * g;
      }
      at = pos + n; joined = true;
    }
    return finish(out.subarray(0, Math.min(out.length, Math.ceil(at + RATE * 0.2))), o);
  };
  const loadBank = (raw) => {
    if (raw?.rate !== RATE || !raw.units?.['あ'] || !raw.units['ん']) return null;
    const units = {};
    for (const [k, u] of Object.entries(raw.units)) { const s = atob(u.pcm), x = new Float32Array(s.length >> 1); for (let i = 0; i < x.length; i++) { const v = s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8; x[i] = (v > 32767 ? v - 65536 : v) / 32768; } units[k] = { x, on: u.on, f0: u.f0 }; }
    return { units };
  };

  const STYLES = {
    real: { slow: 1.85, rest: 1.8, f0: 80, dark: 9000, tank: 0.1 },
    oyaji: { f0: 98, tract: 0.93, slow: 1.12, rough: 0.022, creak: 0.16, breath: 0.09, wobble: 0.012, dark: 5200, tank: 0.2 },
    kobito: { f0: 205, tract: 1.2, slow: 0.95, rough: 0.012, creak: 0, breath: 0.05, wobble: 0.02, dark: 7000, tank: 0.22 },
  };

  // 読みが付いていない文を、用意した辞書でかなに直す。知らない漢字は2拍のつぶやきで埋める
  const kana = (text, dict = {}) => {
    const max = Math.max(1, ...Object.keys(dict).map((k) => k.length)), t = text.normalize('NFKC'); let r = '';
    for (let i = 0; i < t.length;) {
      let hit = 0;
      for (let l = Math.min(max, t.length - i); l > 0; l--) if (Object.hasOwn(dict, t.slice(i, i + l))) { r += (r && !/\s$/.test(r) && !/[ぁ-ん]$/.test(r) ? '' : ' ') + dict[t.slice(i, i + l)]; hit = l; break; }
      if (hit) { i += hit; if (t[i] === 'は' && !/[ぁ-ん]/.test(t[i + 1] || '、')) { r += 'わ '; i++; } continue; }
      const c = t[i++];
      if (/[0-9]/.test(c)) r += ['ぜろ', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'][c];
      else if (/[一-龠々a-zA-Z]/.test(c)) { const n = c.charCodeAt(0); r += 'かさたなまら'[n % 6] + 'いうくんつり'[(n >> 3) % 6]; }
      else if (c === 'は' && t[i] === '、') r += 'わ';
      else if (c === '-') r += '、'; else r += c;
    }
    return r;
  };
  // Claude が付けた読みを使ってよいか
  const usable = (yomi, text) => typeof yomi === 'string' && yomi.length <= 600 && !/[一-龠a-zA-Z0-9]/.test(yomi) && (yomi.match(/[ぁ-んァ-ヶー]/g) || []).length >= text.length * 0.6;

  return { wav, speakWith, loadBank, RATE, STYLES, parse, render, kana, usable };
})();
if (typeof module !== 'undefined') module.exports = Synth;
