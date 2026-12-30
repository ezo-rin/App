{
  const KEY = 'jinme.v1', $ = (id) => document.getElementById(id);
  const cv = $('view'), c = cv.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let s, w = 1, h = 1, t = 0, prev = 0, saved = 0, talkEnd = 0, hideAt = 0, nextIdle = 0, blinkAt = 2, sureUntil = 0, forgetUntil = 0;
  let sample = null, aiOff = false, ctl = null, notice = '', noticeUntil = 0;
  let pellets = [], bubbles = [], attract = null, look = null;
  const p = { x: 0, y: 0, tx: 0, ty: 0, turn: 1, dir: 1, tilt: 0, size: 100, vx: 0, wait: 0 };

  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 保存できない環境でも遊べる */ } };
  const say = (text) => {
    if (!text) return;
    $('bubble').textContent = text; $('bubble').hidden = false; $('bubble').scrollTop = 0;
    talkEnd = t + Math.min(6, text.length * 0.09); hideAt = t + Math.max(5, text.length * 0.22); nextIdle = t + 25 + Math.random() * 20;
  };
  // 話しかけられたときの返事だけ声に出す。独り言や、つつかれた文句は文字のまま。
  const voiced = () => s.voice && Voice.available();
  let voiceTold = false;
  const answer = async (text, yomi) => {
    if (!text) return;
    say(text); if (!voiced()) return;
    const left = talkEnd - t; talkEnd = 0;
    const r = await Voice.speak(text, yomi);
    if (r === true) { hideAt = Math.max(hideAt, t + 2.5); return; }
    if ($('bubble').textContent === text) talkEnd = t + left;
    if (r === 'sound_off') tell('右上の音のボタンを押すと、声が出ます。');
    if (r === false && !voiceTold) { voiceTold = true; tell('この端末では声を出せませんでした。文字で返します。'); }
    if (r === 'no_gesture') { s.voice = false; voiceBtn(); tell('声が止まっています。「声 切」を押すと、また話します。'); }
  };
  const voiceBtn = () => {
    const on = Voice.available(), b = $('voice'); b.hidden = Voice.owned(); $('sound').hidden = !Voice.owned();
    b.disabled = !on; b.textContent = !on ? '声 なし' : Voice.speaking() ? '止める' : s.voice ? '声 入' : '声 切';
  };
  const stream = (text) => { $('bubble').textContent = text; $('bubble').hidden = false; if (!voiced()) talkEnd = t + 0.7; hideAt = Infinity; };
  const tell = (text) => { notice = text; noticeUntil = t + 9; panel(); };
  const canAsk = () => !aiOff && s.ai && s.alive && s.stage >= 2;
  // Claude の準備を待つ。待たずに用意したセリフを返すと、AI が壊れているように見えるため。
  let ready = Promise.resolve(null);
  const until = (p, sec, signal) => new Promise((ok, no) => {
    const id = setTimeout(() => ok(null), sec * 1000); signal.addEventListener('abort', () => { clearTimeout(id); no({ code: 'cancelled' }); }); p.then(ok, () => ok(null));
  });
  const stop = () => { ctl?.abort(); };
  const scripted = (text) => { const r = Talk.reply(s, text); if (!r) return; if (s.stage >= 2) { AI.remember(s, true, text); AI.remember(s, false, r); } answer(r); };
  const converse = async (text) => {
    if (Talk.crisis(text) || !canAsk()) { scripted(text); return; }
    const me = s, my = ctl = new AbortController();
    $('send').textContent = 'やめる'; $('bubble').textContent = '……'; $('bubble').hidden = false; $('bubble').scrollTop = 0; hideAt = Infinity;
    try {
      const ask = sample || await until(ready, 20, my.signal); if (s !== me) return; if (!ask) throw { code: 'not_ready' };
      const { text: raw } = await ask(AI.messages(me, text, Date.now()), {
        cache: false, signal: my.signal, onText: ({ text: now }) => { const v = AI.speech(now); if (v && s === me) stream(v); },
      });
      if (s !== me) return;
      const line = AI.speech(raw); if (!line) throw { code: 'empty_completion' };
      const rec = AI.record(raw); Talk.count(me); Talk.reset(); AI.apply(me, rec); AI.remember(me, true, text); AI.remember(me, false, line);
      answer(line, rec.yomi); save();
    } catch (e) {
      if (s !== me) return;
      if (e?.code === 'cancelled') { $('bubble').hidden = true; hideAt = 0; if (s.alive && !$('say').value) $('say').value = text; return; }
      const f = AI.failure(e?.code); if (f.off) aiOff = true;
      if (f.line) answer(f.line); else scripted(text);
      if (f.note) tell(f.note);
    } finally { if (ctl === my) { ctl = null; $('send').textContent = '話す'; nextIdle = t + 30; } }
  };
  const puff = (n, x, y) => { for (let i = 0; i < n; i++) bubbles.push({ x: x + (Math.random() - 0.5) * 40, y: y + Math.random() * 60, r: 2 + Math.random() * 7, k: Math.random() * 6 }); };

  const gauge = [
    ['満腹', () => s.food, () => s.food < 20], ['空気', () => s.oxygen, () => s.oxygen < 25],
    ['水質', () => 100 - s.dirt, () => s.dirt > 70], ['水温', () => (s.temp - 12) / 22 * 100, () => !Core.tempOk(s), () => `${s.temp.toFixed(0)}度`], ['体力', () => s.health, () => s.health < 40],
  ];
  $('gauges').innerHTML = gauge.map(([n]) => `<div><span>${n}<b></b></span><i><u></u></i></div>`).join('');
  const cells = [...$('gauges').children];
  const panel = () => {
    gauge.forEach(([, v, bad, txt], i) => {
      const e = cells[i], n = Core.clamp(v(), 0, 100);
      e.classList.toggle('bad', bad()); e.querySelector('u').style.width = `${n}%`; e.querySelector('b').textContent = txt ? txt() : Math.round(n);
    });
    $('stage').textContent = s.alive ? Core.title(s) + (s.stage < 2 ? '（まだ片言）' : !s.ai || aiOff ? '（決まったセリフで会話中）' : sample ? '（AIで会話中）' : '（AIに接続中）') : '……'; $('set').textContent = `${s.heater}度`;
    for (const id of ['feed', 'air', 'clean']) $(id).disabled = !s.alive || s.stage === 0;
    $('hint').textContent = t < noticeUntil ? notice : !s.alive ? '静かになってしまった。「日誌」から、もう一度卵を迎えられます。'
      : s.stage === 0 ? (Core.tempOk(s) ? 'もうすぐ生まれそう。' : s.temp < 22 ? '卵が冷えている。温度設定を25度くらいに上げよう。' : '熱すぎる。温度を25度くらいに下げよう。')
      : s.stage === 1 ? 'まだ言葉を覚えている途中。世話をしながら話しかけてみよう。' : '';
  };
  const happen = (events) => {
    if (events.includes('grow')) { puff(24, p.x, p.y); say(Talk.grew(s)); save(); }
    if (events.includes('dead')) { stop(); Voice.stop(); $('bubble').hidden = true; save(); }
  };

  const resize = () => {
    const d = Math.min(2, devicePixelRatio || 1), ow = w, oh = h;
    w = cv.clientWidth || 1; h = cv.clientHeight || 1; cv.width = w * d; cv.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
    for (const o of [p, ...pellets, ...bubbles]) { o.x *= w / ow; o.y *= h / oh; } p.tx = p.x; p.ty = p.y;
  };
  const swim = (dt) => {
    p.size = Math.min(w * 0.42, h * 0.5, 300) * [0.75, 0.5, 0.95, 1.1][s.stage];
    if (s.stage === 0) { p.x = w / 2; p.y = h * 0.9 - p.size * 0.3; p.turn = p.dir = 1; p.tilt = 0; return; }
    if (!s.alive) { p.y += (p.size * 0.4 + 60 - p.y) * dt * 0.3; return; }
    const m = p.size * 0.72, top = Math.min(h * 0.6, p.size * 0.45 + 70), low = Math.max(top, h * 0.9 - p.size * 0.42);
    const food = s.food < 92 && pellets[0];
    if (food) { p.tx = food.x - p.dir * p.size * 0.32; p.ty = food.y; }
    else if (attract) { p.tx = attract.x; p.ty = attract.y; if (t > attract.until) attract = null; }
    else if (t > p.wait) { p.tx = Math.random() * w; p.ty = top + Math.random() * (low - top); p.wait = t + 4 + Math.random() * 6; }
    const tx = Core.clamp(p.tx, Math.min(m, w / 2), Math.max(w - m, w / 2)), ty = Core.clamp(p.ty, top, low);
    const dx = tx - p.x, dy = ty - p.y, sp = (food ? 1.7 : 0.6) * (s.health < 30 ? 0.4 : 1) * (calm.matches ? 0.5 : 1);
    p.vx += (Core.clamp(dx, -130, 130) * sp - p.vx) * Math.min(1, dt * 2.5);
    p.x += p.vx * dt; p.y += Core.clamp(dy, -90, 90) * sp * dt;
    if (Math.abs(dx) > 25) p.dir = Math.sign(dx);
    p.turn += (p.dir - p.turn) * Math.min(1, dt * 6); if (Math.abs(p.turn) < 0.08) p.turn = 0.08 * p.dir;
    p.tilt += (Core.clamp(dy / 300, -0.2, 0.2) - p.tilt) * Math.min(1, dt * 2);
  };
  const frame = (ms) => {
    const dt = Math.min(0.05, (ms - prev) / 1000 || 0); prev = ms; t += dt;
    const r = Core.advance(s, Date.now()); happen(r.events);
    if (!r.events.length && r.away) say(Talk.back(s, r.minutes));
    swim(dt);
    const mx = p.x + p.turn * p.size * 0.32, my = p.y;
    pellets = pellets.filter((f) => {
      f.y = Math.min(h * 0.92, f.y + 26 * dt); f.x += Math.sin(t * 2 + f.k) * 6 * dt; f.age += dt;
      if (s.alive && s.stage && Math.abs(f.x - mx) < p.size * 0.32 && Math.abs(f.y - my) < p.size * 0.34 && Core.eat(s)) { talkEnd = Math.max(talkEnd, t + 0.5); return false; }
      if (f.age > 40) { Core.rot(s); return false; } return true;
    });
    if (Math.random() < dt * 0.8) puff(1, w * 0.72, h * 0.9);
    bubbles = bubbles.filter((b) => { b.y -= (35 + b.r * 7) * dt; b.x += Math.sin(t * 3 + b.k) * 12 * dt; return b.y > -10; });
    if (Voice.speaking()) { talkEnd = t + 0.15; hideAt = Math.max(hideAt, t + 2.5); nextIdle = Math.max(nextIdle, t + 20); }
    if (t > hideAt) $('bubble').hidden = true;
    if (t > nextIdle) { nextIdle = t + 30; if (!ctl && !$('say').value) { const v = Talk.idle(s, new Date().getHours()); if (v && s.stage >= 2) AI.remember(s, false, v); say(v); } }
    if (t > blinkAt + 0.14) blinkAt = t + 2 + Math.random() * 4;

    const tr = Core.trouble(s), eye = look && t < look.until ? look : { x: w / 2, y: h * 0.8 };
    const move = calm.matches ? 0.15 : 1, mt = calm.matches ? t * 0.3 : t;
    Draw.water(c, w, h, mt, s); Draw.weeds(c, w, h, mt, false); Draw.sand(c, w, h);
    Draw.beast(c, s, p, mt, {
      lx: Core.clamp((eye.x - mx) / 160, -1, 1), ly: Core.clamp((eye.y - my) / 160, -1, 1), move: s.alive ? move : 0,
      blink: !s.alive || t > blinkAt, lid: tr ? 0.5 : 0.38 - s.bond / 100 * 0.2, brow: tr ? 0.02 : 0.1 - s.bond / 1000,
      mouth: Voice.level() !== null ? Voice.level() : t < talkEnd ? 0.35 + 0.65 * Math.abs(Math.sin(t * 11) * Math.sin(t * 4.3)) : 0, sick: s.health < 35,
    });
    for (const f of pellets) { Draw.oval(c, f.x, f.y, 5, 4, '#5a2a14'); Draw.oval(c, f.x - 1, f.y - 1.5, 2.5, 1.5, '#c9824a'); }
    for (const b of bubbles) { Draw.oval(c, b.x, b.y, b.r, b.r, '#d9fff033'); c.lineWidth = 1.2; c.strokeStyle = '#e9fff5aa'; c.stroke(); Draw.oval(c, b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, b.r * 0.22, '#fff'); }
    Draw.weeds(c, w, h, mt, true);
    if (ms - saved > 500) { saved = ms; panel(); save(); }
    requestAnimationFrame(frame);
  };

  const styles = () => { for (const e of $('styles').querySelectorAll('input')) { e.checked = e.value === s.style; e.disabled = !Voice.usable(e.value); } };
  const book = () => {
    const m = s.memory, known = Object.keys(AI.KEYS).filter((k) => m[k]).map((k) => `${AI.KEYS[k]}は「${m[k]}」`).concat(s.notes);
    $('facts').textContent = `話した回数 ${s.talks}回、食べた粒 ${s.meals}個。` + (known.length ? 'あなたについて覚えていること：' : 'あなたのことは、まだ何も覚えていない。');
    $('notes').replaceChildren(...known.map((v) => { const li = document.createElement('li'); li.textContent = v; return li; }));
    $('forget').hidden = !known.length && !s.chat.length; $('forget').textContent = '覚えたことを全部消す'; forgetUntil = 0;
    $('ai').checked = s.ai && !!sample && !aiOff; $('ai').disabled = !sample || aiOff;
    $('aiNote').textContent = $('ai').disabled ? 'この画面ではAIを使えないため、用意したセリフで話します。' : '話した内容と覚えたことをClaudeに送ります。あなたのClaudeの利用枠を使います。';
    $('log').replaceChildren(...[...s.log].reverse().map((e) => {
      const li = document.createElement('li'), tm = document.createElement('time'), d = new Date(e.t);
      tm.textContent = `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; li.append(tm, e.text); return li;
    }));
    $('skip').disabled = !s.alive; $('restart').textContent = '卵からやり直す'; sureUntil = 0; styles();
  };

  const start = (hot) => {
    let raw = hot?.s; if (!raw) try { raw = JSON.parse(localStorage.getItem(KEY)); } catch { /* 新しく始める */ }
    s = Core.load(raw, Date.now()); if (hot?.draft) $('say').value = hot.draft; Talk.pend(hot?.ask ?? null);
    $('heater').value = s.heater; resize(); p.x = p.tx = w / 2; p.y = p.ty = h * 0.55; nextIdle = 8;
    new ResizeObserver(resize).observe(cv); panel(); requestAnimationFrame(frame);
    window.claude?.hot?.snapshot?.(() => ({ s, draft: $('say').value, ask: Talk.pend() }));

    $('feed').onclick = () => { if (s.food > 92) { say(Talk.full(s)); return; } if (pellets.length < 12) for (let i = 0; i < 3; i++) pellets.push({ x: w * (0.3 + Math.random() * 0.4), y: 60 + i * 14, k: Math.random() * 6, age: 0 }); };
    $('air').onclick = () => { Core.air(s); puff(18, w * 0.72, h * 0.85); panel(); };
    $('clean').onclick = () => { Core.clean(s); pellets = []; puff(10, w * 0.4, h * 0.9); panel(); };
    $('heater').oninput = (e) => { s.heater = +e.target.value; panel(); };
    $('talk').onsubmit = (e) => { e.preventDefault(); if (ctl) { stop(); return; } const v = $('say').value.trim(); if (!v) return; $('say').value = ''; look = null; Voice.stop(); if (s.voice) Voice.unlock(); converse(v); };
    cv.onpointerdown = (e) => {
      const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; look = { x, y, until: t + 4 };
      if (!s.alive || !s.stage) return;
      if (Math.hypot(x - p.x, y - p.y) < p.size * 0.5) { say(Talk.poke(s)); p.vx -= p.dir * 120; } else attract = { x, y, until: t + 4 };
    };
    cv.onpointermove = (e) => { const b = cv.getBoundingClientRect(); look = { x: e.clientX - b.left, y: e.clientY - b.top, until: t + 3 }; };
    $('menuBtn').onclick = () => { book(); $('menu').showModal(); };
    $('close').onclick = () => $('menu').close();
    $('skip').onclick = () => { happen(Core.tick(s, 3, Date.now(), true)); panel(); save(); book(); };
    $('restart').onclick = () => {
      if (Date.now() > sureUntil) { sureUntil = Date.now() + 4000; $('restart').textContent = 'もう一度押すと消えます'; return; }
      stop(); Voice.stop(); const { ai, voice, style, realSeen } = s; s = Core.fresh(Date.now()); Object.assign(s, { ai, voice, style, realSeen }); Talk.reset(); pellets = []; $('heater').value = s.heater; $('bubble').hidden = true; panel(); save(); $('menu').close();
    };
    $('ai').onchange = (e) => { s.ai = e.target.checked; save(); };
    $('forget').onclick = () => {
      if (Date.now() > forgetUntil) { forgetUntil = Date.now() + 4000; $('forget').textContent = 'もう一度押すと消えます'; return; }
      stop(); AI.forget(s); Talk.reset(); save(); book();
    };
    $('voice').onclick = () => {
      if (Voice.speaking()) { Voice.stop(); return; }
      s.voice = !s.voice; save(); voiceBtn(); if (s.voice) Voice.unlock();
      if (s.voice && s.alive && s.stage >= 2) answer('あー、あー。聞こえるか。');
    };
    $('styles').insertAdjacentHTML('beforeend', Voice.LIST.map(([k, n, d]) => `<label for="st-${k}"><input type="radio" name="style" id="st-${k}" value="${k}"><span>${n}<small>${d}</small></span></label>`).join(''));
    $('styles').onclick = (e) => { if (e.target.name !== 'style') return; s.style = e.target.value; s.voice = true; Voice.choose(s.style); Voice.unlock(); save(); Voice.speak('おまえ、今日も来たのか。……暇だな。', "おまえ、 きょ'おも きたのか。……ひまだな'。"); };
    Voice.choose(s.style); Voice.init($('sound'), () => { voiceBtn(); styles(); }, () => { if (!s.realSeen) { s.realSeen = true; s.style = 'real'; } Voice.choose(s.style); save(); }); voiceBtn();
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener?.('voiceschanged', voiceBtn);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { Voice.stop(); save(); } });
    addEventListener('pagehide', () => { Voice.stop(); save(); });
    ready = window.claude?.use ? window.claude.use('sample').catch(() => null) : Promise.resolve(null);
    ready.then((f) => { sample = f; if (!f) aiOff = true; panel(); if ($('menu').open) book(); });
  };
  const hot = window.claude?.hot;
  if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
