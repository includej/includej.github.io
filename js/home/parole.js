// Le parole come distanze: per ogni punto, quanto è lontano dal bordo delle lettere (negativo dentro). Così un nome può fare da finestra sul suo quadro, svuotarsi e riempirsi.
window.Parole = (() => {
const { ORDINE } = Motore, RIS = 96; // px per corpo (la grandezza del carattere)
// lo spazio di una parola: x dall'inizio della prima lettera, y dalla linea di base, tutto in corpi (in JetBrains Mono ogni lettera è larga .6)
const A = [-.4, -1.08], Z = [5.2, .52];
// distanza esatta da un insieme di punti (Felzenszwalb): prima le righe, poi le colonne
function distanze(g, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1);
  const riga = (da, passo, quanti) => {
    v[0] = 0; z[0] = -1e20; z[1] = 1e20; f[0] = g[da];
    for (let q = 1, k = 0, s = 0; q < quanti; q++) { f[q] = g[da + q * passo]; const q2 = q * q; do { const r = v[k]; s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; }
    for (let q = 0, k = 0; q < quanti; q++) { while (z[k + 1] < q) k++; const r = v[k], d = q - r; g[da + q * passo] = f[r] + d * d; }
  };
  for (let x = 0; x < w; x++) riga(x, w, h); for (let y = 0; y < h; y++) riga(y * w, 1, w);
}
function foglio(testi, a, z) { // una pila di distanze, una per testo, in corpi
  const w = Math.round((z[0] - a[0]) * RIS), h = Math.round((z[1] - a[1]) * RIS), t = document.createElement("canvas"); t.width = w; t.height = h; const c = t.getContext("2d", { willReadFrequently: true }), dati = new Float32Array(w * h * testi.length), fuori = new Float64Array(w * h), dentro = new Float64Array(w * h);
  testi.forEach((testo, i) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = "#fff"; c.save(); c.translate(-a[0] * RIS, -a[1] * RIS); c.font = `700 ${RIS}px "JetBrains Mono"`; c.textBaseline = "alphabetic"; c.fillText(testo, 0, 0); c.restore(); const px = c.getImageData(0, 0, w, h).data;
    for (let o = 0; o < w * h; o++) { const k = px[o * 4] / 255; fuori[o] = k >= 1 ? 0 : k <= 0 ? 1e20 : Math.max(0, .5 - k) ** 2; dentro[o] = k >= 1 ? 1e20 : k <= 0 ? 0 : Math.max(0, k - .5) ** 2; }
    distanze(fuori, w, h); distanze(dentro, w, h); for (let o = 0; o < w * h; o++) dati[i * w * h + o] = (Math.sqrt(fuori[o]) - Math.sqrt(dentro[o])) / RIS;
  });
  return { w, h, n: testi.length, dati };
}
const carica = (m, f) => { const { gl } = m, T = gl.TEXTURE_2D_ARRAY, t = gl.createTexture(); m.lega(8, T, t); gl.texImage3D(T, 0, gl.R16F, f.w, f.h, f.n, 0, gl.RED, gl.FLOAT, f.dati); m.regole(T, gl.LINEAR); return t; };

const n2 = v => v.map(x => x.toFixed(3)).join(","), GLSL = `
uniform sampler2DArray parole; uniform vec4 righe[6]; // x della prima lettera, y della linea di base, corpo, quante lettere
float bordo(int i, vec2 p) { vec4 r = righe[i]; vec2 a = vec2(${n2(A)}), z = vec2(${n2(Z)}), u = (p - r.xy) / r.z, q = clamp(u, a, z); return (textureLod(parole, vec3((q - a) / (z - a), float(i)), 0.).r + length(u - q)) * r.z; } // px dal bordo della parola i
`;
// Che striscia di quadro si vede dentro ogni nome (il punto al centro e quanti em in larghezza), e il colore del muro dove il quadro è vuoto.
const STRISCE = [[33.5, 27, 66], [60, 34, 84], [34, 43, 66], [54, 19.5, 70], [45, 38, 50], [62, 27, 108]];
const MURI = [[.19, .29, .32], [.20, .27, .40], [.17, .27, .30], [.34, .27, .20], [.38, .11, .14], [.34, .10, .06]];

// Dove mettere un quadro, [x, y, px per em], perché il suo pezzo migliore stia al centro di un nome
const striscia = (i, [x, y, w, h], zoom = 1) => { const [cx, cy, em] = STRISCE[i], z = w / em * zoom; return [x + w / 2 - cx * z, y + h / 2 - cy * z, z]; };

// Per le scene: il quadro i in una cornice o, sopra il colore del suo muro
const GLSL_FINESTRA = `uniform vec3 muri[6];
vec4 finestra(int i, vec2 p, vec3 o) { vec2 e = (p - o.xy) / o.z; vec4 q = quadro(i, e, o.z); return vec4(q.rgb + muri[i] * (.58 + .84 * rumore(e * .06 + float(i) * 9.)) * (1. - q.a * smoothstep(.02, .30, dot(q.rgb, vec3(.30, .59, .11)))), 1.); } // dove il quadro è nero resta il muro: la parola si legge sempre
`;
// La stampa con le forbici: dentro le lettere restano intere, il bordo delle parole è tagliato a misura di pixel. taglio(p): quanto si vede (0-1); sopra(p): un colore da mettere davanti; pieno(p): dove il segno è troppo sottile per le lettere, quanto riempirlo di colore
const stampa = (m, { uniformi = "", taglio, sopra, pieno }) => m.passata(`
uniform sampler2D davanti, dietro, lettera, atlante; uniform ivec2 casella; uniform float alta, dpr; out vec4 fuori;
${GLSL}${uniformi}
float filo(float d) { return clamp(.5 - d * dpr, 0., 1.); } // da distanza a bordo netto
float taglio(vec2 p) { ${taglio} }
vec4 velo(vec2 p) { ${sopra} }
float pieno(vec2 p) { ${pieno} }
void main() {
  ivec2 t = ivec2(gl_FragCoord.x, alta - gl_FragCoord.y), q = t / casella, l = t - q * casella; vec2 p = (vec2(t) + .5) / dpr; vec4 g = texelFetch(lettera, q, 0), c = vec4(0);
  if (g.a > .5) { float k = taglio(p); if (k > 0.) { int s = int(g.r * 255. + .5); vec4 f = texelFetch(davanti, q, 0); c = mix(texelFetch(dietro, q, 0), f, texelFetch(atlante, ivec2(s % 16, s / 16) * casella + l, 0).r); c = mix(c, f * .9, pieno(p)); c *= k; } }
  vec4 s = velo(p); fuori = s + c * (1. - s.a); if (fuori.a < .004) discard;
}`);

// Il filo comune: chi si sta guardando (S.su), quanto (S.k), dov'è il puntatore, e quando ridisegnare. Quando niente si muove più, tutto si ferma.
// quieto: dopo quanti ms di mouse immobile su un nome si ferma anche il gesto. quando(i): se il gesto del quadro i può cominciare
function guida({ sale = 3, scende = 5, attesa, resta = 7000, quieto = 10000, quando, punta, passo, misura, cambia }) {
  const { sezione, fermo, verso } = Pagina, tela = sezione.querySelector(".tela"), G = Motore.gesti(), S = { su: -1, ultima: 0, k: [0, 0, 0, 0, 0, 0], topo: { x: -999, y: -999 }, G }; let scade = 0, pronta = false, mosso = 0, ritmo = 1, orologio = 0;
  S.voci = [...sezione.querySelectorAll(".voci li")].map((li, i) => ({ li, a: li.querySelector("a"), b: li.querySelector("b"), nota: li.querySelector(".nota"), n: ORDINE[i].length }));
  S.sveglia = Pagina.ciclo((dt, ms) => {
    if (!pronta) return false; if (scade && ms > scade) { scade = 0; S.guarda(-1); } let vivo = false;
    S.k.forEach((k, i) => { const t = i === S.su ? 1 : 0; S.k[i] = fermo.matches ? t : verso(k, t, dt, t ? sale : scende); if (S.k[i] !== t) vivo = true; });
    // il gesto ha un orologio suo: quando il mouse resta immobile rallenta fino a fermarsi, e riparte piano
    const sveglio = ms - mosso < quieto; ritmo = verso(ritmo, sveglio ? 1 : 0, dt, 3); orologio += dt * 1000 * ritmo;
    const si = !fermo.matches && S.su >= 0 && (sveglio || ritmo > 0); if (G.passo(dt, orologio, si && quando(S.su) ? S.su : -1, punta)) vivo = true;
    return !!passo(dt, ms) || vivo || si;
  });
  S.guarda = i => { mosso = performance.now(); if (i === S.su) return; const prima = S.su; S.su = i; if (i >= 0) { S.ultima = i; Pagina.parla(); } S.voci.forEach((v, j) => v.li.classList.toggle("su", j === i)); cambia(i, prima); S.sveglia(); };
  S.voci.forEach((v, i) => { Pagina.voce(v.a, () => { scade = 0; S.guarda(i); }, () => S.su === i && S.guarda(-1), () => attesa(i)); Pagina.primoTocco(v.a, () => S.su === i, () => { S.guarda(i); scade = performance.now() + resta; }); });
  sezione.addEventListener("pointermove", e => { const T = tela.getBoundingClientRect(); S.topo.x = e.clientX - T.left; S.topo.y = e.clientY - T.top; if (S.su >= 0) { const era = mosso; mosso = performance.now(); if (mosso - era > quieto) S.sveglia(); } });
  // il primo quadro si disegna subito, e si aspetta che sia pronto: solo dopo il testo vero diventa invisibile
  const subito = () => { passo(.001, performance.now()); const gl = tela.getContext("webgl2"); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); };
  S.avvia = () => { Pagina.misure(() => { misura(); pronta = true; subito(); S.sveglia(); }); addEventListener("cambiosezione", () => { S.guarda(-1); S.sveglia(); }); };
  return S;
}
return { GLSL, GLSL_FINESTRA, MURI, striscia, stampa, guida, crea: m => carica(m, foglio(ORDINE, A, Z)) };
})();
