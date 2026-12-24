// Prova della parte pura del koi: percorso, velocità, uscita, colore delle macchie.
const assert = require('assert');
const { percorsoKoi, velocitaKoi, uscitaKoi, coloreMacchie } = require('../js/koi.js');

const rnd = () => .5;
const p = percorsoKoi(400, 800, 200, rnd, true);
assert.strictEqual(p.length, 4);
assert.ok(p[0].x === 0 && p[3].x > 400);            // la testa sul bordo: si vede subito
assert.ok(p[0].x < p[1].x && p[1].x < p[2].x);
p.forEach(q => assert.ok(q.y >= .18 * 800 && q.y <= .82 * 800));
const d = percorsoKoi(400, 800, 200, rnd, false);
assert.ok(d[0].x === 400 && d[3].x < 0 && d[1].x > d[2].x);
// dal tocco sul nome (in alto a sinistra): parte da lì e va verso destra, qualunque sia «sinistra»
const q = percorsoKoi(400, 800, 200, rnd, false, { x: 90, y: 40 });
assert.deepStrictEqual(q[0], { x: 90, y: 40 });
assert.ok(q[1].x < q[2].x && q[3].x > 400);

// colore delle macchie: allarme se si distingue dal corpo, altrimenti il token più lontano
assert.strictEqual(coloreMacchie({ risalto: "#f1f5f2", allarme: "#e2786c", testo: "#c5ccc9", attenzione: "#d9b45b" }), "#e2786c");
assert.strictEqual(coloreMacchie({ risalto: "#ffd78f", allarme: "#ffe9c4", testo: "#f0a93a", attenzione: "#ffd78f" }), "#f0a93a");

// col mouse: piano sopra il puntatore, svelta da lontano, mai oltre 1,8 volte
assert.strictEqual(velocitaKoi(0, 200, 100), 35);
assert.strictEqual(velocitaKoi(160, 200, 100), 100);
assert.strictEqual(velocitaKoi(5000, 200, 100), 180);

// uscita: oltre il bordo più vicino, preferendo quello verso cui guarda
assert.deepStrictEqual(uscitaKoi(400, 800, 200, 20, 400, Math.PI), { x: -300, y: 400 });   // vicino a sinistra, guarda a sinistra
assert.deepStrictEqual(uscitaKoi(400, 800, 200, 380, 400, 0), { x: 700, y: 400 });
assert.deepStrictEqual(uscitaKoi(400, 800, 200, 200, 30, -Math.PI / 2), { x: 200, y: -300 });
assert.deepStrictEqual(uscitaKoi(400, 800, 200, 200, 790, Math.PI / 2), { x: 200, y: 1100 });
// quasi a pari distanza dai due lati: sceglie quello verso cui guarda
assert.strictEqual(uscitaKoi(400, 800, 200, 190, 400, 0).x, 700);
assert.strictEqual(uscitaKoi(400, 800, 200, 190, 400, Math.PI).x, -300);

console.log('OK');
