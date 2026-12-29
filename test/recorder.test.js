const test = require('node:test'), assert = require('node:assert');
const Cut = require('../recorder/cut.js'), Synth = require('../synth.js');
const say = (list, gap = 0.9) => {               // 間をあけて読んだ録音の代わり
  const a = []; for (const k of list) { a.push(new Float32Array(Cut.RATE * gap), Synth.render(k, Synth.STYLES.oyaji)); } a.push(new Float32Array(Cut.RATE * 0.5));
  const x = new Float32Array(a.reduce((s, b) => s + b.length, 0)); let p = 0; for (const b of a) { x.set(b, p); p += b.length; }
  return x.map((v) => v * 0.4 + (Math.random() - 0.5) * 0.008);
};
test('全部で110音。重複しない', () => { assert.equal(Cut.LIST.length, 110); assert.equal(new Set(Cut.LIST.map((o) => o.id)).size, 110); });
test('間をあけた録音を、1音ずつ順番どおりに切り分ける', () => {
  for (const g of [0, 1, 2]) { const list = Cut.LIST.filter((o) => o.g === g).map((o) => o.k); const s = Cut.segments(say(list)); assert.equal(s.length, list.length); assert.ok(s.every((v, i) => !i || v.a >= s[i - 1].a)); }
});
test('無音や空の録音では何も見つけない', () => { assert.equal(Cut.segments(new Float32Array(48000)).length, 0); assert.equal(Cut.segments(new Float32Array(0)).length, 0); });
test('保存して戻しても音が変わらず、1件の上限に収まる', () => {
  const x = say(['あ']), y = Cut.fromText(Cut.toText(x)); assert.ok(x.every((v, i) => Math.abs(v - y[i]) < 1e-3));
  assert.ok(Cut.toText(new Float32Array(Cut.RATE * 3.5)).length < 250000);
});
test('つなげた声は音割れしない', () => { const y = Cut.join('また、きたのか。', (k) => say([k])); assert.ok(y.length > Cut.RATE * 0.8 && y.every((v) => Number.isFinite(v) && Math.abs(v) <= 1)); });
