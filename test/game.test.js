const test = require('node:test');
const assert = require('node:assert');
const Core = require('../core.js');
const Talk = require('../talk.js');
const grown = (stage) => Object.assign(Core.fresh(0), { stage, heater: 25, temp: 25, form: stage === 3 ? 'sage' : null });

test('卵は冷たいと孵化せず、温めると孵化する', () => {
  const s = Core.fresh(0); Core.tick(s, 5, 0); assert.equal(s.stage, 0);
  s.heater = 25; Core.tick(s, 2, 0); assert.equal(s.stage, 1);
});
test('世話を続ければ成体になり、会話量で姿が変わる', () => {
  for (const [talks, form] of [[20, 'sage'], [0, 'round']]) {
    const s = Core.fresh(0); s.heater = 25; s.talks = talks;
    for (let i = 0; i < 20; i++) { Core.tick(s, 1, 0); s.food = 80; s.oxygen = 80; Core.clean(s); }
    assert.equal(s.stage, 3); assert.equal(s.form, form); assert.ok(s.alive);
  }
});
test('目の前で放っておくと死ぬが、留守中は死なない', () => {
  const a = grown(2); Core.tick(a, 60, 0); assert.equal(a.alive, false);
  const b = grown(2); const r = Core.advance(b, 30 * 864e5); assert.ok(r.away && b.alive && b.health > 0);
});
test('留守中に弱った体力が勝手に増えない', () => {
  const s = grown(2); Object.assign(s, { health: 5, food: 0, oxygen: 0 });
  Core.tick(s, 1, 0, true); assert.ok(s.health <= 5);
});
test('壊れた保存データでも起動できる', () => {
  for (const x of [null, 3, {}, { v: 1, food: 'x', log: 1, stage: 99 }]) { const s = Core.load(x, 0); assert.ok(Number.isFinite(s.food) && Array.isArray(s.log) && s.stage <= 3); }
  const s = grown(3); assert.deepEqual(Core.load(JSON.parse(JSON.stringify(s)), 9), s);
});
test('質問への答えを覚える', () => {
  const s = grown(2); Talk.pend('name');
  assert.match(Talk.reply(s, '僕はタロウです。'), /タロウ/); assert.equal(s.memory.name, 'タロウ');
  assert.match(Talk.reply(Object.assign(s, { food: 90 }), '俺の名前は？'), /タロウ/);
  Talk.pend('food'); Talk.reply(s, 'カレーが好き'); assert.equal(s.memory.food, 'カレー');
});
test('深刻な相談は茶化さず窓口を案内する（どの段階でも）', () => {
  for (let i = 0; i < 4; i++) assert.match(Talk.reply(grown(i), '消えたい'), /0120-279-338/);
});
test('どんな入力にも返事をする', () => {
  const s = grown(3);
  for (const t of ['あ', '???', 'ラーメン食べたい', '😀', 'hello', '宇宙開発について', '元気？']) for (let i = 0; i < 40; i++) { const r = Talk.reply(s, t); assert.ok(typeof r === 'string' && r && !/undefined|null/.test(r), `${t}: ${r}`); }
});
