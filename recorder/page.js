{
  const $ = (id) => document.getElementById(id), { LIST, GROUPS, RATE } = Cut;
  const clips = new Map();                      // id → Float32Array
  let db = null, loaded = false, tab = 0, sel = null, ctx = null, src = null, playing = 0;
  let wave = null, file = null, segs = [], live = null;
  const msg = (t) => { $('msg').textContent = t; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const audio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; };
  const el = new Audio(); let url = '', finish = null;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 未対応 */ }
  const halt = () => { playing++; el.pause(); if (src) { src.onended = null; try { src.stop(); } catch { /* 停止済み */ } src = null; } const f = finish; finish = null; f?.(); };
  const direct = (x) => { const c = audio(), b = c.createBuffer(1, Math.max(1, x.length), RATE); b.getChannelData(0).set(x); src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.onended = () => { const f = finish; finish = null; f?.(); }; src.start(); };
  // 小さい録音は、聞くときだけ大きくする（保存する音は変えない）
  const loud = (x) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); const g = p > 0.002 ? Math.min(20, 0.9 / p) : 1; return g > 1 ? x.map((v) => v * g) : x; };
  const sound = (x) => new Promise((done) => {
    finish = done; const y = loud(x); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([Cut.wav(y)], { type: 'audio/wav' })); const mine = url;
    el.src = url; el.onended = () => { if (finish === done) { finish = null; done(); } };
    el.play().catch((e) => {
      if (finish !== done || mine !== url || e?.name === 'AbortError') return;
      try { direct(y); if (ctx.state !== 'running') throw 0; } catch { msg(`音を再生できませんでした（${e?.name || '不明なエラー'}）。この表示を教えてください。`); }
    });
    setTimeout(() => { if (finish === done && !src && el.currentTime === 0) msg('音が始まりません。もう一度押しても同じなら、この表示を教えてください。'); }, 2500);
  });
  const play = (x) => { halt(); return sound(x); };

  const store = async (id, data) => {
    if (!db) return;
    for (let i = 0; ; i++) try { await db.doc(id).set(data); return; } catch (e) { if (i > 3 || !['resource_exhausted', 'unavailable'].includes(e?.code)) throw e; await wait(800 * (i + 1)); }
  };
  const keep = async (item, x) => {
    x = x.slice(0, RATE * 3.5);                  // 1件256KBの上限に収める
    clips.set(item.id, x); await store(`clips/${item.id}`, { k: item.k, i: item.i, rate: RATE, pcm: Cut.toText(x) });
  };
  const failed = (e) => msg(e?.code === 'quota_exceeded' ? '保存場所がいっぱいです。' : `保存できませんでした（${e?.code || '不明なエラー'}）。少し待って、もう一度試してください。`);

  const PHRASES = ['おい。', 'あおい、かお。', 'また、きたのか。', 'おまえ、ひまなの？', 'みず、かえて。', 'しゃべれるぞ。'];
  const draw = () => {
    $('count').textContent = !loaded ? '読み込んでいます' : `${LIST.length}音のうち ${clips.size}音`; $('bar').style.width = `${clips.size / LIST.length * 100}%`;
    $('tabs').innerHTML = GROUPS.map((g, i) => `<button type="button" data-t="${i}" aria-pressed="${i === tab}">${g.name} ${g.rows.flat().filter((o) => clips.has(o.id)).length}/${g.rows.flat().length}</button>`).join('');
    $('grid').innerHTML = GROUPS[tab].rows.map((r) => `<div class="line ${tab > 1 ? 'w' : ''}">${r.map((o) => { const x = clips.get(o.id), p = x && Cut.problem(x); return `<button type="button" data-i="${o.i}" class="${x ? p ? 'bad' : 'has' : ''} ${sel === o ? 'sel' : ''}">${o.k}${p ? `<small>${p}</small>` : ''}</button>`; }).join('')}</div>`).join('');
    $('one').hidden = !sel; if (sel) { $('oneName').textContent = `「${sel.k}」`; $('play').disabled = $('del').disabled = !clips.has(sel.id); }
    $('lines').innerHTML = PHRASES.map((p, i) => { const miss = [...new Set(Cut.units(p).filter((k) => /[ぁ-ん]/.test(k) && !clip(k)))]; return `<button type="button" data-p="${i}" ${miss.length ? 'disabled' : ''}>${p}${miss.length ? `（あと${miss.length}音）` : ''}</button>`; }).join('');
  };
  const clip = (k) => { const o = LIST.find((v) => v.k === k); return o && clips.get(o.id); };
  const firstEmpty = () => { const a = LIST.findIndex((o) => o.g === tab && !clips.has(o.id)); return a < 0 ? LIST.findIndex((o) => o.g === tab) : a; };

  // ファイルの切り分け
  const label = (n) => LIST[+$('from').value + n];
  const review = () => {
    $('review').hidden = !wave; if (!wave) return;
    const left = LIST.length - $('from').value, use = Math.min(segs.length, left), last = label(use - 1);
    $('found').textContent = segs.length ? `${segs.length}個の音を見つけました` : '音が見つかりませんでした';
    $('segs').innerHTML = segs.map((s, n) => { const o = label(n), p = Cut.problem(wave.subarray(s.a, s.b)); return `<div class="seg ${o ? '' : 'extra'}" id="seg${n}"><b>${o ? o.k : 'あまり'}</b><small>${p || ((s.b - s.a) / RATE).toFixed(1) + '秒'}</small><div><button type="button" data-n="${n}" data-a="play">聞く</button><button type="button" class="quiet" data-n="${n}" data-a="cut">外す</button><button type="button" class="quiet" data-n="${n}" data-a="join" ${n === segs.length - 1 ? 'disabled' : ''}>つなぐ</button></div></div>`; }).join('');
    const old = Array.from({ length: use }, (_, n) => label(n)).filter((o) => clips.has(o.id)).length;
    $('over').textContent = use ? `「${label(0).k}」から「${last.k}」まで${use}音を保存します。${old ? `録音済みの${old}音は上書きされます。` : ''}` : '';
    const lens = segs.map((v) => (v.b - v.a) / RATE).sort((p, q) => p - q), mid = lens[lens.length >> 1] || 0;
    if (mid > 0.75 && label(0).g < 3) $('over').textContent = '1個に数音ずつまとまっているようです。このまま保存すると、文字と声がずれます。「元のファイルを渡す」を押してください。';
    $('save').disabled = !use; $('all').disabled = !segs.length;
  };
  const recut = () => { halt(); segs = Cut.segments(wave, +$('gap').value); review(); };
  $('from').innerHTML = LIST.map((o) => `<option value="${o.i}">${o.k}</option>`).join('');
  $('file').onchange = async (e) => {
    file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (file.size > 40e6) { msg('ファイルが大きすぎます。40MBまでにしてください。'); return; }
    stopLive(); msg('読み込んでいます');
    try {
      const b = await audio().decodeAudioData(await file.arrayBuffer()), m = new Float32Array(b.length);
      for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < m.length; i++) m[i] += d[i] / b.numberOfChannels; }
      wave = Cut.resample(m, b.sampleRate); $('from').value = firstEmpty(); $('gap').value = 260; recut(); msg('');
      $('review').scrollIntoView({ block: 'start' });
    } catch {
      wave = new Float32Array(0); segs = []; review(); msg('このファイルは再生できない形式でした。下の「元のファイルを渡す」なら、Claudeが変換を試せます。');
    }
  };
  $('from').onchange = review; $('gap').oninput = recut;
  $('segs').onclick = (e) => {
    const { n, a } = e.target.dataset; if (!a) return; const s = segs[n];
    if (a === 'play') play(wave.subarray(s.a, s.b));
    else { halt(); if (a === 'join') s.b = segs[+n + 1].b; segs.splice(a === 'join' ? +n + 1 : +n, 1); review(); }
  };
  $('all').onclick = async () => {
    halt(); const my = playing;
    for (let n = 0; n < segs.length && my === playing; n++) { const el = $(`seg${n}`); el.classList.add('on'); el.scrollIntoView({ block: 'nearest' }); await sound(wave.subarray(segs[n].a, segs[n].b)); el.classList.remove('on'); if (my === playing) await wait(120); }
  };
  const close = () => { halt(); wave = file = null; segs = []; review(); draw(); };
  const busy = (on) => { for (const id of ['save', 'raw', 'drop', 'file', 'mic']) $(id).disabled = on; };
  $('drop').onclick = close;
  $('save').onclick = async () => {
    const jobs = segs.map((s, n) => [label(n), wave.slice(s.a, s.b)]).filter(([o]) => o); halt(); busy(true);
    try { for (let i = 0; i < jobs.length; i++) { msg(`保存しています ${i + 1}/${jobs.length}`); await keep(...jobs[i]); } tab = jobs[0][0].g; close(); msg(`${jobs.length}音を保存しました。${db ? '' : 'ただし、この画面では保存場所を使えないため、閉じると消えます。'}`); } catch (e) { failed(e); draw(); } finally { busy(false); }
  };
  $('raw').onclick = async () => {
    if (!db) { msg('この画面では保存場所を使えません。'); return; }
    busy(true);
    try {
      const b = new Uint8Array(await file.arrayBuffer()), size = 180000, n = Math.ceil(b.length / size), id = Date.now().toString(36);
      for (let i = 0; i < n; i++) { msg(`元のファイルを渡しています ${i + 1}/${n}`); await store(`raw/${id}-${String(i).padStart(4, '0')}`, { i, n, type: file.type, from: label(0).k, data: Cut.bytesToText(b.subarray(i * size, (i + 1) * size)) }); }
      close(); msg('元のファイルを渡しました。チャットで「渡した」と伝えてください。');
    } catch (e) { failed(e); } finally { busy(false); }
  };

  // マイク：声が出たら録り、黙ったら次の音へ進む
  const showLive = () => { const o = LIST[live.at]; if (!o) { stopLive(); msg('最後の音まで録りました。'); return; } $('now').textContent = o.k; $('now').style.fontSize = o.k.length > 2 ? '56px' : ''; live.buf = []; live.on = false; live.quiet = 0; };
  const stopLive = () => { if (!live) return; live.node.disconnect(); live.in.disconnect(); live.stream.getTracks().forEach((t) => t.stop()); live = null; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 未対応 */ } $('live').hidden = true; draw(); };
  const hear = (x) => {
    const L = live; if (!L) return; const v = Cut.rms(x, 0, x.length), sec = x.length / L.rate; $('level').firstChild.style.width = `${Math.min(100, v * 500)}%`;
    if (L.warm < 0.9) { L.warm += sec; if (L.warm > 0.3) L.noise = Math.max(L.noise, v); if (L.warm >= 0.9) { L.th = Math.max(0.006, Math.min(0.05, L.noise * 2.5)); $('liveTip').textContent = '大きく出た音を、棒読みで言ってください。黙ると次に進みます。'; showLive(); } return; }
    L.buf.push(x); if (v > L.th) { L.on = true; L.quiet = 0; } else L.quiet += sec;
    if (!L.on) { while (L.buf.length * sec > 0.3) L.buf.shift(); return; }
    const o = LIST[L.at];
    if (L.quiet > (o.g === 3 ? 0.9 : 0.4) || L.buf.length * sec > 3.4) {
      const all = new Float32Array(L.buf.length * x.length); L.buf.forEach((b, i) => all.set(b, i * x.length));
      const w = Cut.resample(all, L.rate), s = Cut.segments(w, 900)[0];
      if (s && s.b - s.a > RATE * 0.1) { keep(o, w.slice(s.a, s.b)).catch(failed); tab = o.g; L.at++; draw(); }
      showLive();
    }
  };
  const startLive = async (at) => {
    halt(); msg('');
    try {
      const c = audio(), stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* 未対応 */ }
      stopLive(); const input = c.createMediaStreamSource(stream), node = c.createScriptProcessor(2048, 1, 1);
      live = { stream, in: input, node, at, rate: c.sampleRate, warm: 0, noise: 0, th: 0.02, buf: [], on: false, quiet: 0 };
      node.onaudioprocess = (e) => hear(e.inputBuffer.getChannelData(0).slice()); input.connect(node); node.connect(c.destination);
      $('liveTip').textContent = '静かにしてください。まわりの音を測っています。'; $('now').textContent = '…'; $('live').hidden = false; $('live').scrollIntoView({ block: 'start' });
    } catch (e) {
      msg(e?.name === 'NotFoundError' ? 'マイクが見つかりません。' : 'この画面ではマイクを使えません。ボイスメモで録って「音声ファイルを選ぶ」から入れてください。マイクを許可した直後なら、もう一度押してください。');
    }
  };
  $('beep').onclick = () => { const x = new Float32Array(RATE * 0.8).map((_, i) => Math.sin(i / RATE * 6.283 * (i < RATE * 0.4 ? 660 : 880)) * 0.5 * Math.min(1, i / 400)); msg('「ポン・ピン」と鳴っていれば、端末の音は出ています。'); play(x); };
  $('mic').onclick = () => startLive(firstEmpty());
  $('stop').onclick = stopLive;
  $('skip').onclick = () => { if (live?.warm >= 0.9) { live.at++; showLive(); } };
  $('redo').onclick = () => { if (live?.warm >= 0.9) { live.at = Math.max(0, live.at - 1); showLive(); } };

  $('tabs').onclick = (e) => { const t = e.target.dataset.t; if (t) { tab = +t; sel = null; draw(); } };
  $('grid').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; sel = LIST[b.dataset.i]; draw(); $('grid').querySelector(`[data-i="${sel.i}"]`).focus({ preventScroll: true }); const x = clips.get(sel.id); if (x) play(x); };
  $('play').onclick = () => play(clips.get(sel.id));
  $('again').onclick = () => startLive(sel.i);
  $('del').onclick = async () => { const o = sel; halt(); try { if (db) await db.doc(`clips/${o.id}`).delete(); clips.delete(o.id); draw(); } catch (e) { failed(e); } };
  $('lines').onclick = (e) => { const p = e.target.dataset.p; if (p) play(Cut.join(PHRASES[p], clip)); };

  const boot = async () => {
    draw(); $('file').disabled = $('mic').disabled = true;
    const slow = setTimeout(() => msg('保存場所につながるのを待っています。'), 10000);
    try {
      db = window.claude?.use ? await window.claude.use('db') : null;
      if (db) for (const d of (await db.collection('clips').limit(1000).get()).docs) { const v = d.data(), o = LIST.find((q) => q.id === d.id); if (o && typeof v?.pcm === 'string') clips.set(o.id, Cut.fromText(v.pcm)); }
      msg(db ? '' : 'この画面では保存できません。試すことはできますが、閉じると消えます。');
    } catch (e) { db = null; msg(`保存場所を開けませんでした（${e?.code || '不明なエラー'}）。ページを開き直してください。`); }
    clearTimeout(slow); loaded = true; $('file').disabled = $('mic').disabled = false; draw();
  };
  boot();
}
