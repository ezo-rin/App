// ジンメの声。Claude の音声（tts）があれば使い、なければ端末の日本語音声で話す。
// どちらも使えないときは false を返すので、画面側は口パクと文字だけで続ける。
var Voice = (() => {
  let tts = null, denied = false, owned = false, ownedOn = false, speaking = false, turn = 0, current = null;
  let onChange = () => {};
  const syn = typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined' ? speechSynthesis : null;
  const set = (v) => { if (speaking !== v) { speaking = v; onChange(); } };
  const japanese = () => { const v = syn.getVoices().filter((x) => /^ja/i.test(x.lang)); return v.find((x) => /otoya|hattori|ichiro|keita|男/i.test(x.name)) || v.find((x) => x.localService) || v[0]; };
  const mode = () => denied ? null : tts ? 'claude' : syn && (!syn.getVoices().length || japanese()) ? 'browser' : null;

  const init = (slot, change) => {
    onChange = change;
    syn?.getVoices();                       // 一覧の読み込みを始めさせる
    window.claude?.use?.('tts').then(async (f) => {
      if (!f) return;
      stop(); tts = f;
      f.onState(({ state, reason }) => { if (reason === 'not_granted') denied = true; set(state === 'speaking'); onChange(); });
      f.onSound?.((e) => { ownedOn = e.on; onChange(); });
      owned = !!(await f.soundButton?.(slot, { tone: 'light' }).catch(() => false)); onChange();
    }).catch(() => {});
  };
  // iOS は操作の直後に一度鳴らさないと、あとから話せない
  const unlock = () => { if (mode() !== 'browser' || syn.speaking) return; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; syn.speak(u); };

  const browser = (text) => new Promise((done) => {
    const u = current = new SpeechSynthesisUtterance(text), v = japanese(); let began = false;
    u.lang = 'ja-JP'; if (v) u.voice = v; u.pitch = 0.55; u.rate = 0.95;
    const end = (ok) => { clearTimeout(timer); if (current === u) { current = null; set(false); } done(ok); };
    const timer = setTimeout(() => { if (!began && current === u) { syn.cancel(); end(false); } }, 4000);
    u.onstart = () => { began = true; if (current === u) set(true); };
    u.onend = () => end(true); u.onerror = (e) => end(began || e.error === 'canceled' || e.error === 'interrupted');
    // iOS では cancel の直後に speak すると無音になるので、少し間をあける
    const busy = syn.speaking || syn.pending; if (busy) syn.cancel();
    setTimeout(() => { if (current === u) syn.speak(u); else end(true); }, busy ? 120 : 0);
  });
  // 話せた・本人が止めた → true、声が出なかった → false か 'no_gesture'
  const speak = async (text) => {
    const m = mode(); if (!m) return false; if (owned && !ownedOn) return 'sound_off';
    const my = ++turn;
    if (m === 'browser') return browser(text);
    try { await tts.speak(text, { voice: 'rounded', rate: 0.92, language: 'ja' }); return true; } catch (e) {
      if (e?.code === 'not_granted') { denied = true; onChange(); }
      if (my !== turn || e?.code === 'stopped') return true;
      return e?.code === 'no_gesture' ? 'no_gesture' : false;
    }
  };
  const stop = () => { turn++; if (tts) tts.stop().catch(() => {}); else if (syn && current) { current = null; syn.cancel(); } set(false); };

  return { init, unlock, speak, stop, speaking: () => speaking, available: () => !!mode(), owned: () => owned };
})();
