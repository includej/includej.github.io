// Prova della parte pura della neve: inviluppo, fiocchi, sagoma.
const assert = require('assert');
const { inverno, sagomaRitratto, inviluppo, nuoviFiocchi, passoFiocchi } = require('../js/neve.js');

// Inverno: 1° dicembre - fine febbraio (anche bisestile)
for (const d of [[2026, 11, 1], [2026, 11, 31], [2027, 0, 15], [2027, 1, 28], [2028, 1, 29]]) assert.ok(inverno(new Date(...d)), 'inverno ' + d);
for (const d of [[2026, 10, 30], [2027, 2, 1], [2027, 6, 1]]) assert.ok(!inverno(new Date(...d)), 'non inverno ' + d);

assert.strictEqual(inviluppo(-1, 30, 3), 0); assert.strictEqual(inviluppo(0, 30, 3), 0);
assert.strictEqual(inviluppo(1.5, 30, 3), .5); assert.strictEqual(inviluppo(15, 30, 3), 1);
assert.strictEqual(inviluppo(28.5, 30, 3), .5); assert.strictEqual(inviluppo(31, 30, 3), 0);
assert.strictEqual(inviluppo(15, Infinity, 3), 1);

{
  let s = 1; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const f = nuoviFiocchi(50, 390, 844, rnd);
  assert.strictEqual(f.length, 50);
  assert.ok(f.every(p => p.x >= 0 && p.x < 390 && p.y >= -844 && p.y < 0 && p.v > 0 && ['*', '·', '.'].includes(p.ch)));
  const giu = [{ x: 10, y: 843, v: 100, ch: '*' }, { x: 20, y: 10, v: 100, ch: '.' }];
  assert.strictEqual(passoFiocchi(giu, .1, 390, 844, true, rnd).length, 2);   // rinasce
  assert.strictEqual(passoFiocchi(giu, .1, 390, 844, false, rnd).length, 1);  // smette: esce e basta
  assert.ok(passoFiocchi(giu, .1, 390, 844, false, rnd)[0].y > 10);
}

assert.deepStrictEqual(sagomaRitratto(['  ##  ', '      ', '#     '], 1, 0), [[0, 1, 5], [2, 0, 2]]);
assert.deepStrictEqual(sagomaRitratto(['  ##  ', '      ', '#     '], 1, 1), [[0, 1, 5], [1, 0, 5], [2, 0, 2]]);
assert.deepStrictEqual(sagomaRitratto(['#  #'], 0, 0), [[0, 0, 1], [0, 3, 4]]);
assert.deepStrictEqual(sagomaRitratto(['    '], 2, 1), []);
console.log('OK');
