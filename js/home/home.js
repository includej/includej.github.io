// La home: i nomi sono pieni del loro quadro. Quello che indichi si svuota, e le sue lettere vanno a dipingerlo.
(async () => {
const { sezione, fermo } = Pagina, { tela } = Nomi; Pagina.libri();
// i quadri si scaricano la prima volta che si apre la home: chi arriva in un'altra sezione non li aspetta
if (!Pagina.attiva()) await new Promise(r => addEventListener("cambiosezione", function f() { if (Pagina.attiva()) { removeEventListener("cambiosezione", f); r(); } }));

// ── DA PROVARE ── In che ordine arrivano le lettere. x e y dicono dove andranno nel quadro (0 sinistra/alto, 1 destra/basso), caso è un numero fra 0 e 1 diverso per ognuna.
// 0 arriva subito, 1 arriva per ultima. Più conta il caso, più il quadro affiora tutto insieme; più conta la posizione, più si vede un fronte che avanza.
// Per costruire la torre dal basso: return (1 - y) * .7 + caso * .3;
function ordine(x, y, caso) {
  return x * .25 + caso * .75;
}
const DURATA = 1.5, GESTO = .5; // quanto dura tutto il volo, in secondi, e a che punto (0-1) il quadro comincia a muoversi: mentre le ultime lettere stanno ancora arrivando

const m = await Motore.crea(tela, { luce: 1.07, uniformi: Parole.GLSL + Nomi.UNIFORMI + "uniform vec3 grande; uniform int chi;", scena: Parole.GLSL_FINESTRA + Nomi.SCENA + `
vec4 scena(vec2 p) { vec4 n = nomi(p); if (n.a > 0. || chi < 0) return n; return quadro(chi, (p - grande.xy) / grande.z, grande.z); }` });
if (!m) return; // senza scheda video: resta l'indice semplice (.semplice)
tela.addEventListener("webglcontextlost", () => sezione.classList.add("semplice")); // il telefono si è ripreso la scheda video: i nomi tornano testo
const taglia = Nomi.stampa(m, { uniformi: Stormo.UNIFORMI, resto: Stormo.RESTO }), tp = Parole.crea(m), stormo = Stormo(m, { durata: DURATA, ritardo: 1.3, ordine }), B = Nomi.bicchieri(), TUTTI = [0, 1, 2, 3, 4, 5];
let ora = -1, meta = -1, M = null, grandi = [], casa = [], quadri = [], foglio = null, campo = null, gesto = 0, lancio = 0, inCoda = false, rientra = TUTTI.map(() => 0);
const valori = o => { m.lega(8, m.gl.TEXTURE_2D_ARRAY, tp); return { parole: 8, righe: M.righe.flat(), muri: Parole.MURI.flat(), piccoli: M.piccoli.flat(), livelli: B.l, accesi: B.accesi, margine: 7, grande: grandi[Math.max(0, o.chi)], gesti: S.G.dati, ...o }; };
const scritte = o => { m.scrivi(valori({ gesti: new Float32Array(24), margine: 1, ...o }), foglio); return stormo.pronto(stormo.elenco(m.leggi(foglio))); }, dipinto = j => quadri[j] = quadri[j] || scritte({ chi: j, livelli: TUTTI.map(() => 0) });
const S = Parole.guida({ attesa: () => Pagina.indugio(S.su < 0 && ora >= 0), misura, quando: i => i === ora && stormo.t >= gesto, cambia: i => { if (i >= 0) meta = i; }, punta: i => { const [x, y, z] = grandi[i], [w, h] = Motore.DIM[i]; return [(S.topo.x - x - w * z * .5) / (w * z * .6), (S.topo.y - y - h * z * .35) / (h * z * .5)]; },
  passo: dt => {
    if (lancio) { dt = Math.min(dt, .017); lancio--; } // il fotogramma in cui si parte è il più pesante: se tarda, le lettere non saltano avanti
    stormo.passo(dt); if (!stormo.vola) { gesto = 0; rientra.fill(0); } if (meta !== ora) { parti(meta); lancio = 2; }
    const v = stormo.vola, pieno = B.passo(dt, i => i === ora || (v && stormo.t < rientra[i]), S.su), u = valori({ chi: ora, ...stormo.valori() }); m.scrivi(u); m.pulisci(); taglia(u); stormo.disegna(); if (!v) prenota(); return v || pieno;
  } });
// Il quadro di prima torna nel suo nome, quello nuovo parte dal suo. Chi era già in aria cambia strada da dov'è
function parti(n) {
  const prima = ora; ora = n; Nomi.segna(S.voci, n); S.G.azzera(); if (fermo.matches) return stormo.ferma();
  const viva = m.leggi(m.celle), aria = stormo.inAria(n, viva), torna = prima < 0 ? null : unisci(stormo.elenco(viva, campo, true), stormo.inAria(prima, viva));
  if (torna) { stormo.manda(prima, torna, casa[prima], 0); rientra[prima] = stormo.t + DURATA * .5; }
  if (aria.length) { const [resta, qui, volta, la, vuoti] = stormo.ritorna(aria, dipinto(n)); stormo.manda(n, casa[n].L, vuoti, 2); stormo.manda(n, volta, la, 1, { insieme: true }); stormo.manda(n, resta, qui, 1, { insieme: true, coppie: true }); } else stormo.manda(n, casa[n].L, dipinto(n), 2);
  gesto = stormo.t + DURATA * GESTO;
}
const unisci = (a, b) => { const c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
function misura() {
  M = Nomi.misura(m, S.voci); m.butta(foglio); foglio = m.griglia(); grandi = Motore.DIM.map((_, i) => Nomi.quadro(i, M.zona)); quadri = []; casa = TUTTI.map(j => scritte({ chi: -1, livelli: TUTTI.map(i => +(i === j)) }));
  const [, y, , h] = M.zona; campo = M.telefono ? [0, y - 8, m.W, y + h + 8] : [M.fine, 0, m.W, m.H]; stormo.ferma(); m.scrivi(valori({ chi: -1 })); if (meta < 0) meta = 0; // la prima volta le lettere escono dal primo nome; se cambia la finestra il quadro resta dov'è
}
// i quadri si preparano nei momenti liberi, uno alla volta: così il primo passaggio del mouse non deve aspettare
// Se intanto parte un volo, o si cambia pagina, si smette: riprende al prossimo fotogramma fermo
function prenota() { if (inCoda || fermo.matches || TUTTI.every(i => quadri[i])) return; inCoda = true; (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { inCoda = false; if (stormo.vola || !Pagina.attiva()) return; dipinto(TUTTI.find(i => !quadri[i])); prenota(); }); }
await m.attendi(); Nomi.guardaQuadro(S, () => meta); S.avvia();
})().catch(e => { console.error(e); Pagina.sezione.classList.add("semplice"); });
