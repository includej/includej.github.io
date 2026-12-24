// I sei nomi in colonna, con la descrizione accanto. Il testo vero decide dove stanno; qui si dipingono, si svuotano e si riempiono.
window.Nomi = (() => {
const { sezione, largo, fermo, verso } = Pagina, $ = s => sezione.querySelector(s), tela = $(".tela"), colonna = $(".colonna"), mezza = $(".mezza"), lista = $(".voci"), palco = $(".palco");
// livelli: quanto è pieno ogni nome (0-1), come un bicchiere. Dentro c'è il pezzo migliore del suo quadro, abbastanza chiaro da leggersi
const UNIFORMI = "uniform float livelli[6], margine; uniform vec3 piccoli[6];\n";
const SCENA = `vec4 nomi(vec2 p) { for (int i = 0; i < 6; i++) { vec4 r = righe[i]; if (livelli[i] <= 0. || abs(p.y - r.y + r.z * .27) > r.z * .7 || p.x < r.x - 12. || p.x > r.x + r.w * .6 * r.z + 12.) continue; if (bordo(i, p) < margine) { vec4 c = finestra(i, p, piccoli[i]); return vec4(c.rgb * 1.14, 1.); } } return vec4(0); }\n`;
// Le lettere dei nomi piccoli sono sottili: il segno si riempie di colore, una casella per volta. Del nome svuotato resta il contorno.
// resto: quanto si vede quello che c'è fuori dai nomi
const VICINO = "vec4 r = righe[i]; if (abs(p.y - r.y + r.z * .26) > r.z * .48 + 12. || p.x < r.x - 14. || p.x > r.x + r.w * .6 * r.z + 14.) continue; float b = bordo(i, p) - r.z * .008;";
const stampa = (m, { uniformi, resto }) => Parole.stampa(m, { uniformi: UNIFORMI + "uniform float accesi[6]; float inNome = 0.;\n" + uniformi,
  taglio: `float d = 1e3; for (int i = 0; i < 6; i++) { ${VICINO} inNome = 1.; d = min(d, livelli[i] >= 1. ? b : max(b, r.y + r.z * (.23 - 1.02 * livelli[i]) + sin(p.x * .22) * r.z * .025 - p.y)); } if (inNome > 0.) return filo(d); ${resto}`,
  pieno: "return inNome;",
  sopra: `float d = 1e3, su = 0., v = 0.; for (int i = 0; i < 6; i++) { if (livelli[i] >= 1.) continue; ${VICINO} b = abs(b + .5); if (b < d) { d = b; su = accesi[i]; v = smoothstep(1., .85, livelli[i]); } } return vec4(mix(vec3(.78, .82, .80), vec3(1., .82, .44), su), 1.) * filo(d - .5) * mix(.55, .85, su) * v;` });

// Dove sono i sei nomi (dal testo vero, che è trasparente) e quanto spazio resta per il quadro: a destra della colonna, o sul telefono fra l'intro e i nomi
// Il quadro finisce sulla linea di 2026© e della * della neve, cioè dove finisce la colonna del sito
// Sul computer è alto quanto la colonna, dall'intro alle letture; le coordinate, quando stanno fisse sopra la *, non sono della colonna: il quadro si ferma prima
const basso = () => { const C = [...colonna.children].map(e => [e.getBoundingClientRect(), getComputedStyle(e).position === "fixed"]); return Math.min(...C.filter(c => c[1]).map(c => c[0].top - 10), Math.max(...C.filter(c => !c[1]).map(c => c[0].bottom))); };
function misura(m, voci) {
  const telefono = !largo.matches, stile = getComputedStyle;
  m.misura(...Pagina.stendi(tela)); const T = tela.getBoundingClientRect(), s = sezione.getBoundingClientRect(), k = colonna.getBoundingClientRect(), q = mezza.getBoundingClientRect();
  const righe = voci.map(v => { const r = v.b.getBoundingClientRect(), c = parseFloat(stile(v.b).fontSize); return [r.left - T.left, r.top - T.top + .91 * c, c, v.n]; }); // riga alta 1.1 corpi: la linea di base sta a .91
  const x0 = telefono ? s.left - T.left : k.right - T.left + 26, y0 = telefono ? q.bottom - T.top + 8 : colonna.firstElementChild.getBoundingClientRect().top - T.top, x1 = s.right - T.left, y1 = telefono ? lista.getBoundingClientRect().top - T.top - 12 : basso() - T.top,
    zona = [x0, y0, x1 - x0, y1 - y0];
  if (telefono) voci.forEach(v => { const a = v.a.getBoundingClientRect(); v.nota.style.left = q.left - a.left + "px"; v.nota.style.top = q.top - a.top + "px"; }); else voci.forEach(v => { v.nota.style.cssText = ""; }); // sul telefono la descrizione prende il posto della mezza frase
  palco.style.cssText = `left:${x0 + T.left - s.left}px;top:${y0 + T.top - s.top}px;width:${x1 - x0}px;height:${y1 - y0}px`;
  return { telefono, righe, zona, c: righe[0][2], fine: k.right - T.left, piccoli: righe.map(([x, b, c, n], i) => Parole.striscia(i, [x, b - c * .73, n * .6 * c, c * .8], [1, .9, 1, 1, .8, 1][i])) };
}
// Dove comincia e finisce davvero quello che si vede in ogni quadro (sinistra, destra, alto, basso, da 0 a 1): intorno c'è del vuoto
const VISTO = [[.025, .983, 0, .98], [.026, .978, 0, .938], [0, .989, 0, 1], [.045, .954, .124, .933], [0, 1, .015, 1], [0, .985, 0, 1]];
// Il quadro più grande che sta nella zona senza uscirne. Se avanza spazio ai lati: appoggiato al limite di destra, sul telefono in mezzo
const quadro = (i, [x, y, w, h], massimo = 14) => { const [a, b] = Motore.DIM[i], [s, d, su, giu] = VISTO[i], z = Math.min(w / (a * (d - s)), h / (b * (giu - su)), massimo); return [x + (w - a * (d - s) * z) * (largo.matches ? 1 : .5) - a * s * z, y + h / 2 - b * (su + giu) / 2 * z, z]; };

// I nomi che si svuotano: ognuno scende e risale con il suo passo
function bicchieri() { const l = [0, 0, 0, 0, 0, 0], accesi = [0, 0, 0, 0, 0, 0]; let nati = 0;
  return { l, accesi, passo(dt, vuoti, su) { let vivo = false; nati = Math.min(1, nati + dt * 1.1); // all'apertura si riempiono uno dopo l'altro
    for (let i = 0; i < 6; i++) { const meta = vuoti(i) || nati * 1.6 < i * .1 + .1 ? 0 : 1, a = su === i ? 1 : 0; if (fermo.matches) { l[i] = vuoti(i) ? 0 : 1; accesi[i] = a; continue; } l[i] = meta ? Math.min(1, l[i] + dt * 1.9) : Math.max(0, l[i] - dt * 2.4); accesi[i] = verso(accesi[i], a, dt, 9); if (l[i] !== meta || accesi[i] !== a) vivo = true; } if (nati < 1 && !fermo.matches) vivo = true; return vivo; } }; }
const segna = (voci, n) => { voci.forEach((v, j) => v.li.classList.toggle("ora", j === n)); palco.setAttribute("href", "#" + Motore.ORDINE[n]); };
// il mouse sul quadro vale come sul nome
const guardaQuadro = (S, chi) => { palco.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") S.guarda(chi()); }); palco.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") S.guarda(-1); }); };
return { tela, UNIFORMI, SCENA, stampa, misura, quadro, bicchieri, segna, guardaQuadro };
})();
