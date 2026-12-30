// ジンメの返事を声にする。標準は自前の合成音声（synth.js）。
// 好みで、端末の日本語音声と Claude の音声（tts）にも切り替えられる。
var Voice = (() => {
  const LIST = [['real', '届いた声', '録音した本人の声'], ['oyaji', '水底のおやじ', '低くて、だるそう'], ['kobito', '小さいおっさん', '高くて、せっかち'], ['device', '端末の声', '読み上げ機能を低めに'], ['claude', 'Claudeの声', '一番なめらか']];
  let bank = null, tts = null, denied = false, owned = false, ownedOn = false, slotAsked = false, speaking = false, turn = 0, current = null;
  let ctx = null, node = null, curve = null, began = 0, clock = () => 0, style = 'oyaji', slot = null, onChange = () => {};
  const syn = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null;
  const Ctx = typeof AudioContext !== 'undefined' ? AudioContext : typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null;
  const set = (v) => { if (speaking !== v) { speaking = v; onChange(); } };
  const japanese = () => { const v = syn.getVoices().filter((x) => /^ja/i.test(x.lang)); return v.find((x) => /otoya|hattori|ichiro|keita|男/i.test(x.name)) || v.find((x) => x.localService) || v[0]; };
  const usable = (k) => k === 'real' ? !!bank : Synth.STYLES[k] ? !!Ctx : k === 'device' ? !!syn && (!syn.getVoices().length || !!japanese()) : !!tts && !denied;

  const claimSlot = async () => {          // 音のボタンを画面側が出す環境向け。Claude の声を選んだときだけ使う
    if (!tts || slotAsked || style !== 'claude') return;
    slotAsked = true; owned = !!(await tts.soundButton?.(slot, { tone: 'light' }).catch(() => false)); onChange();
  };
  const init = (el, change, arrived) => {
    // 録音の声は別ファイル。GitHub には置かないので、無ければ合成の声のまま
    fetch('voice-bank.json').then((r) => r.ok ? r.json() : null).then((j) => { bank = j && Synth.loadBank(j); if (bank) arrived(); onChange(); }).catch(() => {});
    slot = el; onChange = change; syn?.getVoices();
    window.claude?.use?.('tts').then((f) => {
      if (!f) return;
      tts = f;
      f.onState(({ state, reason }) => { if (reason === 'not_granted') denied = true; if (style === 'claude') set(state === 'speaking'); onChange(); });
      f.onSound?.((e) => { ownedOn = e.on; onChange(); });
      claimSlot(); onChange();
    }).catch(() => {});
  };
  // <audio> を使うのは、iPhone の消音モードでも鳴らすため
  let el = null, url = '';
  const load = (x) => { el ||= new Audio(); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([Synth.wav(x)], { type: 'audio/wav' })); el.onended = null; el.src = url; };
  // スマホでは、操作の直後に音を出す準備をしておかないと、あとから鳴らせない
  const unlock = () => {
    if (Synth.STYLES[style] && Ctx) {
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 未対応 */ }
      load(new Float32Array(240)); el.play().catch(() => {});      // 後から鳴らせるよう、操作の直後に無音を鳴らす
      ctx ||= new Ctx(); if (ctx.state !== 'running') ctx.resume().catch(() => {});
      const b = ctx.createBufferSource(); b.buffer = ctx.createBuffer(1, 1, 22050); b.connect(ctx.destination); b.start();
    } else if (style === 'device' && syn && !syn.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u); }
  };

  const own = async (text, yomi) => {
    const my = turn;
    const kana = Synth.usable(yomi, text) ? yomi : Synth.kana(text, YOMI);
    const wave = style === 'real' ? Synth.speakWith(kana, bank) : Synth.render(kana, Synth.STYLES[style]);
    const hop = Synth.RATE / 50, shape = [];
    for (let i = 0; i < wave.length; i += hop) { let e = 0; for (let j = i; j < Math.min(wave.length, i + hop); j++) e += wave[j] ** 2; shape.push(Math.min(1, Math.sqrt(e / hop) * 3.2)); }
    load(wave);
    if (await el.play().then(() => true, () => false)) {
      if (my !== turn) return true;
      return new Promise((done) => {
        const b = node = { stop: () => { el.pause(); done(true); } };
        el.onended = () => { if (node === b) { node = curve = null; set(false); } done(true); };
        curve = shape; clock = () => el.currentTime; set(true);
      });
    }
    if (my !== turn) return true;
    ctx ||= new Ctx();
    if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    if (my !== turn) return true;
    if (ctx.state !== 'running') return 'no_gesture';
    const buf = ctx.createBuffer(1, wave.length, Synth.RATE); buf.getChannelData(0).set(wave);
    return new Promise((done) => {
      const b = node = ctx.createBufferSource(); b.buffer = buf; b.connect(ctx.destination);
      b.onended = () => { if (node === b) { node = curve = null; set(false); } done(true); };
      began = ctx.currentTime; curve = shape; clock = () => ctx.currentTime - began; b.start(); set(true);
    });
  };
  const device = (text) => new Promise((done) => {
    const u = current = new SpeechSynthesisUtterance(text), v = japanese(); let on = false;
    u.lang = 'ja-JP'; if (v) u.voice = v; u.pitch = 0.45; u.rate = 0.9;
    const end = (ok) => { clearTimeout(timer); if (current === u) { current = null; set(false); } done(ok); };
    const timer = setTimeout(() => { if (!on && current === u) { syn.cancel(); end(false); } }, 4000);
    u.onstart = () => { on = true; if (current === u) set(true); };
    u.onend = () => end(true); u.onerror = (e) => end(on || e.error === 'canceled' || e.error === 'interrupted');
    // iOS では cancel の直後に speak すると無音になるので、少し間をあける
    const busy = syn.speaking || syn.pending; if (busy) syn.cancel();
    setTimeout(() => { if (current === u) syn.speak(u); else end(true); }, busy ? 120 : 0);
  });
  const claude = async (text) => {
    if (owned && !ownedOn) return 'sound_off';
    const my = turn;
    try { await tts.speak(text, { voice: 'rounded', rate: 0.88, language: 'ja' }); return true; } catch (e) {
      if (e?.code === 'not_granted') { denied = true; onChange(); }
      if (my !== turn || e?.code === 'stopped') return true;
      return e?.code === 'no_gesture' ? 'no_gesture' : false;
    }
  };
  // 話せた・本人が止めた → true。声が出なかった → false か理由
  const speak = async (text, yomi) => {
    if (!usable(style)) return false;
    stop();
    try { return await (Synth.STYLES[style] ? own(text, yomi) : style === 'device' ? device(text) : claude(text)); } catch { return false; }
  };
  const stop = () => {
    turn++;
    if (node) { const b = node; node = curve = null; b.stop(); }
    if (current) { current = null; syn.cancel(); }
    if (style === 'claude' && speaking) tts?.stop().catch(() => {});
    set(false);
  };
  const choose = (k) => { stop(); style = LIST.some(([n]) => n === k) ? k : 'oyaji'; claimSlot(); onChange(); };
  // 口の開き。波形がわかる声だけ、実際の音量に合わせる
  const level = () => curve ? curve[Math.floor(clock() * 50)] ?? 0 : null;

  return { LIST, init, unlock, speak, stop, choose, usable, level, speaking: () => speaking, available: () => usable(style), owned: () => owned && style === 'claude' };
})();
