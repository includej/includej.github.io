// Una rete come quella della prova (HNSW), in piccolo: qualche centinaio di parole vere, costruita nel browser quando serve.
// Solo conti, niente pagina: la disegna js/95-in-100.js, la controlla tests/test_rete.js.
const Rete = (() => {
  // i vettori arrivano come testo, un byte per numero: qui tornano lunghi 1, così la vicinanza è un prodotto
  function vettori(testo, righe) {
    const s = atob(testo), d = s.length / righe, V = [];
    for (let i = 0; i < righe; i++) {
      const v = new Float32Array(d); let n = 0;
      for (let k = 0; k < d; k++) { v[k] = s.charCodeAt(i * d + k) << 24 >> 24; n += v[k] * v[k]; }
      n = Math.sqrt(n); for (let k = 0; k < d; k++) v[k] /= n;
      V.push(v);
    }
    return V;
  }
  const vicino = (a, b) => { let s = 0; for (let k = 0; k < a.length; k++) s += a[k] * b[k]; return s; };
  const caso = seme => () => { seme = seme + 0x6D2B79F5 | 0; let t = Math.imul(seme ^ seme >>> 15, 1 | seme); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // cerca in un piano: tiene le `ef` migliori, e si ferma quando la prossima da guardare è peggio di tutte quelle che ha in mano
  function piano(r, q, da, ef, p, visto) {
    const s = i => { const v = vicino(q, r.V[i]); visto && visto(i, v, p); return v; };
    const provate = new Set(da), mano = da.map(i => [i, s(i)]).sort((a, b) => b[1] - a[1]), coda = [...mano];
    while (coda.length) {
      let k = 0; for (let i = 1; i < coda.length; i++) if (coda[i][1] > coda[k][1]) k = i;
      const [c, v] = coda.splice(k, 1)[0];
      if (mano.length >= ef && v < mano[mano.length - 1][1]) break;
      for (const n of r.fili[c][p]) {
        if (provate.has(n)) continue;
        provate.add(n); const w = s(n);
        if (mano.length < ef || w > mano[mano.length - 1][1]) {
          coda.push([n, w]); let i = mano.length; while (i && mano[i - 1][1] < w) i--;
          mano.splice(i, 0, [n, w]); if (mano.length > ef) mano.pop();
        }
      }
    }
    return mano;
  }

  // fra le candidate prende le più vicine, ma salta quelle già coperte da una presa prima: così i fili vanno in direzioni diverse
  function scegli(r, mano, quante) {
    const prese = [], dopo = [];
    for (const [i, v] of mano) (prese.length < quante && prese.every(([j]) => vicino(r.V[i], r.V[j]) < v) ? prese : dopo).push([i, v]);
    while (prese.length < quante && dopo.length) prese.push(dopo.shift());
    return prese.map(([i]) => i);
  }

  const posti = (r, p) => p ? r.M : r.M * 2;
  function lega(r, a, b, p) { r.fili[a][p].push(b); r.fili[b][p].push(a); }
  function slega(r, a, b, p) { r.fili[a][p] = r.fili[a][p].filter(x => x !== b); r.fili[b][p] = r.fili[b][p].filter(x => x !== a); }

  function inserisci(r, i, alto) {
    r.fili[i] = Array.from({ length: alto + 1 }, () => []);
    if (r.capo < 0) { r.capo = i; return; }
    let da = [r.capo]; const cima = r.fili[r.capo].length - 1;
    for (let p = cima; p > alto; p--) da = [piano(r, r.V[i], da, 1, p)[0][0]];
    for (let p = Math.min(cima, alto); p >= 0; p--) {
      const mano = piano(r, r.V[i], da, r.cura, p); da = mano.map(m => m[0]);
      for (const n of scegli(r, mano, r.M)) {
        lega(r, i, n, p);
        if (r.fili[n][p].length <= posti(r, p)) continue;
        const suoi = r.fili[n][p].map(x => [x, vicino(r.V[n], r.V[x])]).sort((a, b) => b[1] - a[1]), tiene = new Set(scegli(r, suoi, posti(r, p)));
        const via = suoi.map(x => x[0]).reverse().find(x => !tiene.has(x) && r.fili[x][p].length > 1);   // nessuna resta senza fili
        if (via !== undefined) slega(r, n, via, p);
      }
    }
    if (alto > cima) r.capo = i;
  }

  function tessi(V, M = 4, cura = 40, seme = 7) {
    const r = { V, M, cura, fili: [], capo: -1 }, d = caso(seme);
    for (let i = 0; i < V.length; i++) inserisci(r, i, Math.min(3, Math.floor(-Math.log(1 - d()) / Math.log(M))));
    return r;
  }

  // Una ricerca dall'inizio alla fine. passi: ogni volta che trova una parola più vicina; viste: tutte quelle con cui si è confrontata.
  function cerca(r, q, ef = 10, quante = 10, tranne = -1) {
    const viste = new Map(), passi = []; let meglio = -2;
    const visto = (i, v, p) => { viste.set(i, v); if (v > meglio) { meglio = v; passi.push([i, p]); } };
    let da = [r.capo];
    for (let p = r.fili[r.capo].length - 1; p > 0; p--) da = [piano(r, q, da, 1, p, visto)[0][0]];
    const mano = piano(r, q, da, Math.max(ef, quante) + (tranne >= 0), 0, visto).map(m => m[0]).filter(i => i !== tranne).slice(0, quante);
    return { passi, viste: [...viste.keys()], trovate: mano };
  }
  const esatte = (V, q, quante = 10, tranne = -1) => V.map((v, i) => [i, vicino(q, v)]).filter(([i]) => i !== tranne).sort((a, b) => b[1] - a[1]).slice(0, quante).map(x => x[0]);

  // Una parola se ne va e le sue vicine perdono un filo ciascuna. Ognuno dei due motori le riaccoppia a modo suo:
  // redis dà un voto a ogni coppia (vicine fra loro, e che non rubi una coppia migliore alle altre); vespa prende sempre la coppia più vicina.
  // Da modules/vector-sets/hnsw.c (hnsw_reconnect_nodes) e searchlib/.../tensor/hnsw_index.cpp (mutual_reconnect).
  function riaccoppia(r, vicine, come, p = 0) {
    const n = vicine.length, d = vicine.map(a => vicine.map(b => 1 - vicino(r.V[a], r.V[b]))), legate = (i, j) => r.fili[vicine[i]][p].includes(vicine[j]);
    const media = d.map((x, i) => x.reduce((s, v, j) => s + (i === j ? 0 : v), 0) / Math.max(1, n - 1)), senza = (i, j) => n > 2 ? (media[i] * (n - 1) - d[i][j]) / (n - 2) : 0;
    const voto = (i, j) => come === "redis" ? .7 * (2 - d[i][j]) + .3 * (senza(i, j) + senza(j, i)) / 2 : -d[i][j];
    const coppie = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!legate(i, j)) coppie.push([i, j, voto(i, j)]);
    coppie.sort((a, b) => b[2] - a[2]);
    const prese = new Set(), nuove = [];
    for (const [i, j] of coppie) if (!prese.has(i) && !prese.has(j)) { prese.add(i); prese.add(j); nuove.push([vicine[i], vicine[j]]); }
    const sole = vicine.filter((_, i) => !prese.has(i));
    // chi resta sola: vespa la lascia con un filo in meno; redis le cerca un posto fra le stesse parole, la più vicina che ne ha uno libero
    if (come === "redis") for (const s of sole) {
      const i = vicine.indexOf(s), libere = vicine.filter((x, j) => j !== i && !legate(i, j) && r.fili[x][p].length + nuove.flat().filter(y => y === x).length < posti(r, p)).sort((a, b) => d[i][vicine.indexOf(a)] - d[i][vicine.indexOf(b)]);
      if (libere.length) nuove.push([s, libere[0]]);
    }
    return { nuove, sole };
  }

  // L'esempio della pagina: "gloves" se ne va da una rete fatta con tutte le parole. tests/test_rete.js controlla che venga ancora così.
  const esempio = { parola: "gloves", vicine: ["boots", "coat", "wallet", "bicycle", "arm", "hat", "dress"], legate: [["coat", "boots"]], coppie: [["dress", "boots"], ["wallet", "coat"], ["hat", "arm"]], sola: "bicycle", posto: "boots" };

  return { esempio, vettori, vicino, tessi, cerca, esatte, riaccoppia, inserisci, slega, lega };
})();
if (typeof module === "object") module.exports = Rete;
