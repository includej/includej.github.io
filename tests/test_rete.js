// La rete piccola della pagina 95-in-100: si costruisce, cerca, e l'esempio disegnato è quello che esce davvero dai conti.
const assert = require("assert");
const Rete = require("../js/rete.js"), PAROLE = require("../js/parole.js");

const n = PAROLE.w.length, V = Rete.vettori(PAROLE.v, n), Q = Rete.vettori(PAROLE.qv, PAROLE.q.length), rete = Rete.tessi(V);
assert.ok(new Set(PAROLE.w).size === n && ["x", "y", "a", "g"].every(k => PAROLE[k].length === n && PAROLE[k].every(v => v >= 0 && v < 1000)));
V.concat(Q).forEach(v => assert.ok(Math.abs(Rete.vicino(v, v) - 1) < 1e-5));

// i fili vanno sempre nei due sensi, nessuno oltre i posti, e da una parola si arriva a tutte
rete.fili.forEach((piani, i) => piani.forEach((f, p) => { assert.ok(f.length <= rete.M * (p ? 1 : 2) + 1); f.forEach(j => assert.ok(j !== i && rete.fili[j][p].includes(i))); }));
const viste = new Set([rete.capo]), coda = [rete.capo];
while (coda.length) for (const j of rete.fili[coda.pop()][0]) if (!viste.has(j)) { viste.add(j); coda.push(j); }
assert.strictEqual(viste.size, n);

// più sforzo, più parole trovate e più parole guardate; le risposte esatte sono in ordine
const media = ef => { let trovate = 0, guardate = 0; V.forEach((v, i) => { const r = Rete.cerca(rete, v, ef, 10, i), e = Rete.esatte(V, v, 10, i); trovate += e.filter(k => r.trovate.includes(k)).length; guardate += r.viste.length; }); return [trovate / n, guardate / n]; };
const [a, b, c] = [10, 20, 40].map(media);
assert.ok(a[0] > 8 && a[0] < b[0] && b[0] < c[0] && a[1] < b[1] && b[1] < c[1] && c[1] < n / 2, JSON.stringify([a, b, c]));
const e = Rete.esatte(V, Q[0]); assert.ok(e.length === 10 && e.every((k, i) => !i || Rete.vicino(Q[0], V[e[i - 1]]) >= Rete.vicino(Q[0], V[k])));

// l'esempio della riparazione: stesse vicine, stesse coppie, la stessa parola che resta sola
const E = Rete.esempio, nome = i => PAROLE.w[i], coppie = l => l.map(c => c.map(nome).sort().join("+")).sort(), attese = l => l.map(c => [...c].sort().join("+")).sort();
const via = PAROLE.w.indexOf(E.parola), vicine = rete.fili[via][0].slice();
assert.deepStrictEqual(vicine.map(nome).sort(), [...E.vicine].sort());
assert.deepStrictEqual(coppie(vicine.flatMap((x, i) => vicine.slice(i + 1).filter(y => rete.fili[x][0].includes(y)).map(y => [x, y]))), attese(E.legate));
vicine.forEach(x => Rete.slega(rete, via, x, 0));
const redis = Rete.riaccoppia(rete, vicine, "redis"), vespa = Rete.riaccoppia(rete, vicine, "vespa");
assert.deepStrictEqual(coppie(vespa.nuove), attese(E.coppie));
assert.deepStrictEqual(coppie(redis.nuove), attese([...E.coppie, [E.sola, E.posto]]));
assert.deepStrictEqual([redis.sole, vespa.sole].map(s => s.map(nome)), [[E.sola], [E.sola]]);
console.log("OK");
