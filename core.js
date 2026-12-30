// 飼育シミュレーション。画面に依存しないので Node でもテストできる。
// 時間の単位 m は「ゲーム内の分」。開いている間は実時間と同じ、放置中は AWAY_RATE 倍で進む。
var Core = (() => {
  const AWAY_RATE = 0.05;
  const STAGES = [
    { id: 'egg', name: '卵', need: 0.1 },
    { id: 'larva', name: '稚魚', need: 0.4 },
    { id: 'fish', name: '人面魚', need: 8 },
    { id: 'adult', name: '成体', need: Infinity },
  ];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const fresh = (now) => ({
    v: 1, born: now, last: now, clock: 0,
    stage: 0, growth: 0, form: null,
    food: 70, oxygen: 80, dirt: 10, temp: 19, heater: 19, health: 100,
    bond: 20, talks: 0, meals: 0, alive: true,
    memory: {}, notes: [], chat: [], ai: true, voice: true, style: 'oyaji', realSeen: false, log: [{ t: now, text: '卵がひとつ、届いた。' }],
  });

  const tempOk = (s) => s.temp >= 22 && s.temp <= 28;
  const note = (s, now, text) => { s.log.push({ t: now, text }); if (s.log.length > 60) s.log.shift(); };
  const title = (s) => s.stage === 3 ? (s.form === 'sage' ? '長老型' : 'まんまる型') : STAGES[s.stage].name;

  // いま一番困っていること。なければ null。
  const trouble = (s) => {
    if (s.stage === 0) return tempOk(s) ? null : s.temp < 22 ? 'cold' : 'hot';
    if (s.oxygen < 25) return 'air';
    if (s.food < 20) return 'hungry';
    if (s.temp < 21) return 'cold';
    if (s.temp > 29) return 'hot';
    if (s.dirt > 70) return 'dirty';
    return null;
  };

  // m 分進める。起きた出来事の配列を返す。放置中は死なない。
  const tick = (s, m, now, away = false) => {
    const events = [];
    while (m > 1e-9 && s.alive) {
      const d = Math.min(m, 0.1); m -= d; s.clock += d;
      const room = Math.sin(s.clock / 1.3) * 1.5;          // 室温のゆらぎ
      s.temp += (s.heater + room - s.temp) * (1 - Math.exp(-d * 2.5));
      if (s.stage > 0) {
        s.food = clamp(s.food - 2 * d, 0, 100);
        s.oxygen = clamp(s.oxygen - 2 * d, 0, 100);
        s.dirt = clamp(s.dirt + 1.5 * d, 0, 100);
        let harm = 0;
        if (s.food < 5) harm += 6;
        if (s.oxygen < 12) harm += 10;
        if (s.temp < 18 || s.temp > 31) harm += 6;
        if (s.dirt > 88) harm += 4;
        s.health = clamp(s.health + (harm ? -harm : 4) * d, away ? Math.min(15, s.health) : 0, 100);
        if (harm) s.bond = clamp(s.bond - 1.5 * d, 0, 100);
        if (s.health <= 0) {
          s.alive = false; note(s, now, '静かになった。'); events.push('dead'); break;
        }
      }
      if (s.stage === 0 ? tempOk(s) : s.health > 30 && s.food > 15) s.growth += d;
      if (s.growth >= STAGES[s.stage].need) {
        s.growth = 0; s.stage++;
        if (s.stage === 3) s.form = s.talks >= 12 ? 'sage' : 'round';
        note(s, now, ['', '孵化した。もう顔がある。', '人面魚になった。口も達者になった。', `成体になった。${title(s)}らしい。`][s.stage]);
        events.push('grow');
      }
    }
    return events;
  };

  // 前回からの経過を反映する。5秒以上あいていたら放置とみなす。
  const advance = (s, now) => {
    const real = Math.max(0, now - s.last) / 60000; s.last = now;
    const away = real > 5 / 60;
    return { away, minutes: real, events: tick(s, away ? Math.min(real * AWAY_RATE, 240) : real, now, away) };
  };

  const eat = (s) => {
    if (s.food > 92) return false;
    s.food = clamp(s.food + 9, 0, 100); s.meals++; s.bond = clamp(s.bond + 0.5, 0, 100);
    return true;
  };
  const air = (s) => { s.oxygen = clamp(s.oxygen + 30, 0, 100); };
  const clean = (s) => { s.dirt = 0; };
  const rot = (s) => { s.dirt = clamp(s.dirt + 4, 0, 100); };

  // 壊れた・古い保存データで起動できなくなるのを防ぐ
  const load = (raw, now) => {
    const base = fresh(now);
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return base;
    for (const k of Object.keys(base)) {
      const a = raw[k], b = base[k];
      if (typeof b === 'number' ? Number.isFinite(a) : k === 'form' ? a === 'sage' || a === 'round' : Array.isArray(b) ? Array.isArray(a) : a && typeof a === typeof b) base[k] = a;
    }
    base.notes = base.notes.filter((n) => typeof n === 'string');
    base.chat = base.chat.filter((m) => m && typeof m.text === 'string' && m.text);
    base.alive = raw.alive !== false;
    base.stage = clamp(Math.floor(base.stage), 0, 3);
    if (base.stage === 3 && !base.form) base.form = 'round';
    return base;
  };

  return { STAGES, clamp, fresh, load, tick, advance, eat, air, clean, rot, note, title, trouble, tempOk };
})();
if (typeof module !== 'undefined') module.exports = Core;
