const test = require('node:test');
const assert = require('node:assert');
const Core = require('../core.js');
const Talk = require('../talk.js');
const grown = (stage) => Object.assign(Core.fresh(0), { stage, heater: 25, temp: 25, form: stage === 3 ? 'sage' : null });

test('卵は冷たいと孵化せず、温めると孵化する', () => {
  const s = Core.fresh(0); Core.tick(s, 5, 0); assert.equal(s.stage, 0);
  s.heater = 25; for (let i = 0; i < 40 && s.stage === 0; i++) Core.tick(s, 0.05, 0); assert.equal(s.stage, 1);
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
const AI = require('../ai.js');
test('AIの返答からセリフと記録を分ける。書きかけでも記録は見せない', () => {
  const raw = 'タロウか。平凡だな。\n### {"mood":9,"facts":{"name":"タロウ","evil":"x","job":3},"notes":["猫を飼っている",5]}';
  assert.equal(AI.speech(raw), 'タロウか。平凡だな。');
  for (let i = 0; i <= raw.length; i++) assert.doesNotMatch(AI.speech(raw.slice(0, i)), /[#{]/);
  const s = grown(2); AI.apply(s, AI.record(raw)); AI.apply(s, AI.record(raw));
  assert.deepEqual(s.memory, { name: 'タロウ' }); assert.deepEqual(s.notes, ['猫を飼っている']); assert.equal(s.bond, 28);
});
test('記録が壊れていても無くても会話できる', () => {
  for (const x of ['うん。', 'うん。\n### {bad', 'うん。\n### null', 'うん。\n###']) { assert.equal(AI.speech(x), 'うん。'); assert.deepEqual(AI.record(x), { yomi: '', mood: 0, facts: {}, notes: [] }); }
});
test('AIに渡す会話は利用者の発言で始まり終わり、記憶を含み、伸び続けない', () => {
  const s = grown(2); s.notes = ['猫を飼っている'];
  for (let i = 0; i < 100; i++) AI.remember(s, i % 2 === 0, 'あ'.repeat(900));
  const m = AI.messages(s, 'やあ', 0);
  assert.equal(m[0].role, 'user'); assert.equal(m.at(-1).role, 'user'); assert.match(m[0].content, /猫を飼っている/); assert.ok(JSON.stringify(m).length < 15000);
});
const Synth = require('../synth.js'), YOMI = require('../yomi.js');
test('用意したセリフの漢字はすべて読める', () => {
  const src = require('node:fs').readFileSync(require.resolve('../talk.js'), 'utf8').split('\n').filter((l) => !/^ *\/\//.test(l)).join('\n');
  for (const [, x] of src.matchAll(/'([^'\n]*[。？…][^'\n]*)'/g)) { const y = x.normalize('NFKC').replace(new RegExp(Object.keys(YOMI).sort((a, b) => b.length - a.length).join('|'), 'g'), ''); assert.doesNotMatch(y, /[一-龠]/, x); }
});
test('声は音割れせず、下がり目で低くなり、変な読みは使わない', () => {
  for (const o of [Synth.STYLES.oyaji, Synth.STYLES.kobito]) for (const t of ['さむ\'いんだよ。', 'っー、', '', 'きゃっちょー？ んん']) { const x = Synth.render(t, o); assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) < 0.95)); }
  const m = Synth.parse("さむ'い"); assert.ok(m[1].hi > m[2].hi);
  assert.ok(Synth.usable('さかなわ さむい。', '魚は寒い。')); assert.ok(!Synth.usable('魚は', '魚は寒い。')); assert.ok(!Synth.usable('さ', '魚は寒いんだよ。'));
});
test('録音をつないだ声は、途切れや音割れがなく、読み全体を話す', () => {
  const units = {}; for (const k of 'あいうえおかきくけこさしすせそたちつてとなにぬねのまみむめもらりるれろわんがぎぐげござじずぜぞだで') { const x = Synth.render(k, Synth.STYLES.oyaji); units[k] = { x, on: 1500, f0: 80 }; }
  const a = Synth.speakWith("おまえ、 またき'たのか。", { units }), b = Synth.speakWith("おまえ、 またき'たのか。 おまえ、 またき'たのか。", { units });
  for (const x of [a, b, Synth.speakWith('ー、っ', { units }), Synth.speakWith('', { units })]) assert.ok(x.every((v) => Number.isFinite(v) && Math.abs(v) < 0.95));
  assert.ok(a.length > Synth.RATE && b.length > a.length * 1.8);
  const sigh = { ...units, 'はぁ': { x: new Float32Array(Synth.RATE).fill(0.05), on: 0, f0: 80 } }, len = (k) => Synth.speakWith(k, { units: sigh }).length;
  assert.ok(len('……またか。') > len('またか。') + Synth.RATE); assert.ok(len('はぁ。') > Synth.RATE);
  assert.equal(Synth.loadBank(null), null); assert.equal(Synth.loadBank({ rate: 1 }), null);
});
