// Prova della logica pura di navigazione: hash, tasti, email.
const assert = require('assert');
const { SEZIONI, sezioneDaHash, azioneTasto, componiMail } = require('../js/nav.js');

assert.deepStrictEqual(SEZIONI, ['home', 'whoami', 'projects', 'people', 'tools', 'now', 'library']);

// Hash: vuoto, noto, tollerato, sconosciuto → mai una pagina vuota.
assert.strictEqual(sezioneDaHash(''), 'home');
assert.strictEqual(sezioneDaHash('#'), 'home');
assert.strictEqual(sezioneDaHash('#home'), 'home');
assert.strictEqual(sezioneDaHash('#people'), 'people');
assert.strictEqual(sezioneDaHash('#/people'), 'people');
assert.strictEqual(sezioneDaHash('#People'), 'people');
assert.strictEqual(sezioneDaHash('#library'), 'library');
assert.strictEqual(sezioneDaHash('#foo'), 'home');
assert.strictEqual(sezioneDaHash('#/foo'), 'home');
assert.strictEqual(sezioneDaHash('#constructor'), 'home');
assert.strictEqual(sezioneDaHash(undefined), 'home');

assert.strictEqual(sezioneDaHash('#unsaid'), 'unsaid');

// Tasti.
const barra = (i) => ({ modo: 'barra', i, n: 7, inCampo: false });
const cont = (i) => ({ modo: 'contenuto', i, n: 7, inCampo: false });
const k = (key, extra) => Object.assign({ key, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, isComposing: false }, extra);

assert.deepStrictEqual(azioneTasto(k('Tab'), barra(6)), { vai: 0 });
assert.deepStrictEqual(azioneTasto(k('Tab'), barra(2)), { vai: 3 });
assert.deepStrictEqual(azioneTasto(k('Tab', { shiftKey: true }), barra(0)), { vai: 6 });
assert.deepStrictEqual(azioneTasto(k('Tab', { shiftKey: true }), barra(5)), { vai: 4 });
assert.deepStrictEqual(azioneTasto(k('3'), cont(0)), { vai: 3 });
assert.deepStrictEqual(azioneTasto(k('0'), barra(4)), { vai: 0 });
assert.deepStrictEqual(azioneTasto(k('6'), barra(0)), { vai: 6 });
assert.strictEqual(azioneTasto(k('7'), barra(0)), null);
assert.strictEqual(azioneTasto(k('8'), barra(0)), null);
// La sezione nascosta: si apre con 7, il numero dopo l'ultimo della barra; Tab non ci passa e da lì torna nel giro.
const tutte = (i) => Object.assign(barra(i), { tot: 8 });
assert.deepStrictEqual(azioneTasto(k('7'), tutte(0)), { vai: 7 });
for (const c of ['8', '9']) assert.strictEqual(azioneTasto(k(c), tutte(0)), null);
assert.deepStrictEqual(azioneTasto(k('Tab'), tutte(6)), { vai: 0 });
assert.deepStrictEqual(azioneTasto(k('Tab'), tutte(7)), { vai: 0 });
assert.deepStrictEqual(azioneTasto(k('Tab', { shiftKey: true }), tutte(7)), { vai: 6 });
assert.strictEqual(azioneTasto(k('3', { shiftKey: true }), barra(0)), null);
assert.strictEqual(azioneTasto(k('Tab'), cont(1)), null);
assert.deepStrictEqual(azioneTasto(k('Escape'), cont(1)), { modo: 'barra' });
assert.strictEqual(azioneTasto(k('Escape'), barra(1)), null);
assert.deepStrictEqual(azioneTasto(k('ArrowDown'), barra(1)), { modo: 'contenuto' });
assert.deepStrictEqual(azioneTasto(k('Enter'), barra(1)), { modo: 'contenuto' });
assert.strictEqual(azioneTasto(k('Enter'), cont(1)), null);
assert.strictEqual(azioneTasto(k('ArrowDown'), cont(1)), null);
assert.strictEqual(azioneTasto(k('x'), barra(1)), null);
// Modificatori, composizione, campi di testo.
for (const m of ['ctrlKey', 'altKey', 'metaKey', 'isComposing']) {
  assert.strictEqual(azioneTasto(k('Tab', { [m]: true }), barra(1)), null, m);
  assert.strictEqual(azioneTasto(k('2', { [m]: true }), barra(1)), null, m);
}
assert.strictEqual(azioneTasto(k('2'), { modo: 'barra', i: 0, n: 7, inCampo: true }), null);
// Campi mancanti in e contano come false.
assert.deepStrictEqual(azioneTasto({ key: '2' }, barra(0)), { vai: 2 });

assert.strictEqual(componiMail('a', 'b.c'), 'a@b.c');

// Frasi che cambiano.
const { dellaSettimana } = require('../js/nav.js');
const lun = new Date(2026, 11, 21), sett = dellaSettimana(6, lun);
assert.strictEqual(lun.getDay(), 1);
assert.strictEqual(dellaSettimana(6, new Date(2026, 11, 27, 23, 59)), sett);
assert.strictEqual(dellaSettimana(6, new Date(2026, 11, 28)), (sett + 1) % 6);
assert.notStrictEqual(dellaSettimana(6, new Date(2026, 11, 20, 23, 59)), sett);

// Library.
const { libriInLettura, barraLettura } = require('../js/nav.js');
assert.strictEqual(barraLettura(62), '▓▓▓▓▓▓▓░░░░ 62%');
assert.strictEqual(barraLettura(62.5), '▓▓▓▓▓▓▓░░░░ 63%');
assert.strictEqual(barraLettura(150), '▓'.repeat(11) + ' 100%');
assert.strictEqual(barraLettura(-5), '░'.repeat(11) + ' 0%');
assert.strictEqual(barraLettura(undefined), '');
assert.strictEqual(barraLettura('x'), '');
const L = (t, a, pct) => ({ titolo: t, autore: a, stato: 'reading', pct });
assert.deepStrictEqual(libriInLettura([L('a', 'b', 1), { titolo: 'c', autore: 'd', stato: 'read' }, L('e', 'f', 2)]).map(l => l.titolo), ['a', 'e']);

// Consiglio di un libro: tutto codificato, gli a capo nel titolo non aggiungono intestazioni.
const { letteraLibro } = require('../js/nav.js');
const parti = u => { const q = new URLSearchParams(u.split('?')[1].replace(/\+/g, '%2B')); return [u.split('?')[0], [...q.keys()].join(), q.get('subject'), q.get('body')]; };
assert.deepStrictEqual(parti(letteraLibro('', { titolo: ' Dune ', autore: 'Herbert', perche: 'a\nb', da: 'x' })), ['mailto:', 'subject,body', 'a book for you: Dune', 'Dune, Herbert\r\n\r\na\r\nb\r\n\r\nfrom: x']);
assert.deepStrictEqual(parti(letteraLibro('', { titolo: 'A&cc=z?\r\nBcc: k', autore: '', perche: '', da: '' })), ['mailto:', 'subject,body', 'a book for you: A&cc=z? Bcc: k', 'A&cc=z? Bcc: k']);

console.log('OK');
