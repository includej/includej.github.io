// tools: le icone sull'acqua, scritte in lettere (js/lettere.js). Passando crescono, e quella sotto il mouse diventa vera; il riflesso resta sempre di lettere.
// Le app sono le righe di .attrezzi in index.html, quante e nell'ordine in cui sono scritte: qui non c'è niente da cambiare per aggiungerne una.
// Si muove solo mentre la si guarda. Senza WebGL2 o senza JavaScript resta l'elenco con le icone.
(() => {
const sezione = document.querySelector("#tools"), lista = sezione && sezione.querySelector(".attrezzi"); if (!lista || !window.WebGL2RenderingContext) return;

// ── DA PROVARE ──
const LUCE = 1.22;      // quanto sono luminose le lettere
const FONDO = .68;      // quanto colore c'è dietro ogni lettera (0 = solo lettere, 1 = pieno)
const ORLO = .55;       // quanto si vede il bordo delle icone da ferme
const RIPOSO = .106;    // quanto sono larghe le icone da ferme (parte della pagina), sul computer
const VICINE = .13;     // quante vicine si porta dietro quella che cresce

const app = [...lista.children].map(li => { const h = li.dataset.tinta || "#c5ccc9"; li.style.setProperty("--tinta", h); return { li, a: li.querySelector("[data-cmd]"), img: li.querySelector("img"), tinta: [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) }; }), N = app.length;
const fermo = matchMedia("(prefers-reduced-motion: reduce)"), attiva = () => sezione.classList.contains("attiva"), LATO = 192, PASSO = LATO + 32; // le icone in fila su un foglio, con un po' di vuoto in mezzo
const GLSL = `uniform sampler2D icone; uniform vec3 posto[${N}], tinte[${N}]; uniform float acqua, piccola, massima, tempo, dentro; uniform vec2 punta; uniform float fitto; // fitto: quanti punti in un px
vec4 icona(int i, vec2 u) { return textureLod(icone, (vec2(float(i) * ${PASSO}. + 16., 16.) + u * ${LATO}.) / vec2(${N * PASSO}., ${PASSO}.), max(0., log2(${LATO}. / posto[i].z / fitto))); } // il livello è scritto a mano: sul bordo il browser sceglierebbe quello sbagliato, e si vedrebbe un filo
float grande(int i) { return clamp((posto[i].z - piccola) / (massima - piccola), 0., 1.); }
int quale(vec2 p, out vec2 u) { for (int i = 0; i < ${N}; i++) { vec3 q = posto[i]; u = (p - q.xy) / q.z + vec2(.5, 1.); if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) return i; } return -1; } // posto: il piede dell'icona, e quanto è larga
`;
const SCENA = `
float caso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rumore(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1, 0)), f.x), mix(caso(i + vec2(0, 1)), caso(i + 1.), f.x), f.y); }
vec4 fila(vec2 p) {
  vec2 u; int i = quale(p, u); if (i < 0) return vec4(0); vec4 c = icona(i, u); float g = grande(i); vec2 d = abs(u - .5) - .5 + .224; float bordo = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .224; // le icone scure sul fondo scuro si perdono: un po' di luce dentro, e un orlo del loro colore
  c.rgb += c.a * vec3(.055) * (1. - g); return c + vec4(mix(tinte[i], vec3(1.), .15), 0.) * c.a * ${ORLO.toFixed(3)} * (1. - g) * smoothstep(5.5, 2.5, -bordo * posto[i].z);
}
vec4 scena(vec2 p) {
  if (p.y < acqua) return fila(p);
  float giu = p.y - acqua, f = giu / (schermo.y - acqua), r = length((p - vec2(punta.x, max(punta.y, acqua + 14.))) * vec2(1., 2.6)), an = sin(r * .16 - tempo * 6.) * exp(-r * .012) * dentro * 5.; // i cerchi attorno al mouse
  float o = sin(p.y * .42 - tempo * 2.1 + sin(p.x * .013) * 2.) * (1.5 + giu * .035) + sin(p.y * .17 + tempo * 1.3 + p.x * .02) * (1. + giu * .03) + an;
  vec4 c = fila(vec2(p.x + o, acqua - giu * .92 + an * .4)); c *= .80 * exp(-f * 1.45);
  float l = smoothstep(.60, .86, rumore(vec2(p.x * .010 + tempo * .12, p.y * .115 - tempo * .35)) * .7 + rumore(vec2(p.x * .031, p.y * .21 + tempo * .5)) * .4); vec3 cielo = vec3(.18, .28, .32); // i luccichii, che prendono il colore di chi è vicino
  for (int i = 0; i < ${N}; i++) { float x = (p.x - posto[i].x) / (60. + posto[i].z * .7); cielo += tinte[i] * (.16 + .95 * grande(i)) * exp(-x * x); }
  float bordo = smoothstep(0., 90., p.x) * smoothstep(0., 90., schermo.x - p.x); return vec4(c.rgb + cielo * l * .55 * (1. - f * .75) * smoothstep(0., .05, f) * bordo, max(c.a, l * bordo));
}`;
// la stampa: quella che si guarda diventa vera
const STAMPA = `uniform float alta, dpr; out vec4 fuori;
void main() { ivec2 t = ivec2(gl_FragCoord.x, alta - gl_FragCoord.y); vec2 p = (vec2(t) + .5) / dpr, u; vec4 c = leggi(t); if (p.y < acqua) { int i = quale(p, u); if (i >= 0) { float v = smoothstep(.72, .98, grande(i)); vec4 q = icona(i, u); c = mix(c, q + c * (1. - q.a), v * step(.01, q.a)); } } fuori = c; }`;

const riva = document.createElement("div"), tela = document.createElement("canvas"); riva.className = "riva"; tela.setAttribute("aria-hidden", "true"); riva.append(tela); const detto = document.createElement("p"); detto.className = "dice"; detto.setAttribute("aria-hidden", "true"); lista.before(riva, detto); sezione.classList.add("viva"); // la nota dell'icona che si guarda: con il mouse sta nella riga di comando (js/site.js), con il dito qui
let gl = null, m, stampa, foglio, pronta = false, giro = 0, ultimo = 0, su = -1, t = 0, ritmo = 0, dentro = 0, sopra = false, mosso = -1e9, lascio = 0, W = 0, H = 0, tel = false, piccola = 1, massima = 2, acqua = 0;
const k = app.map(() => 0), v = app.map(() => 0), posto = new Float32Array(N * 3), tinte = app.flatMap(o => o.tinta), x = { ora: 0, meta: 0 }, y = { ora: 0, meta: 0 };
function prepara() { m = Lettere.macchina(gl, { scena: SCENA, uniformi: GLSL, luce: LUCE, fondo: FONDO }); stampa = m.programma(Lettere.LEGGI + GLSL + STAMPA);
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = N * PASSO; c.height = PASSO; g.imageSmoothingQuality = "high"; app.forEach(({ img }, i) => { g.save(); g.beginPath(); g.roundRect(i * PASSO + 16, 16, LATO, LATO, 43); g.clip(); g.drawImage(img, i * PASSO + 16, 16, LATO, LATO); g.restore(); }); foglio = m.immagine(c); }
function misura() { const d = Math.min(2, devicePixelRatio || 1), [cw, ch] = innerWidth < 600 && d > 1.4 ? [2.67, 4] : d > 1.4 ? [3.5, 5.5] : [4, 6], a = Math.max(3, Math.round(cw * d)), b = Math.max(5, Math.round(ch * d)); W = riva.clientWidth; H = riva.clientHeight; const C = Math.floor(W * d / a), R = Math.floor(H * d / b);
  tela.width = C * a; tela.height = R * b; tela.style.width = C * a / d + "px"; tela.style.height = R * b / d + "px"; m.misura(C, R, a, b, d); tel = W < 700; acqua = H * (tel ? .58 : .5); piccola = tel ? W * .74 / (N + 1.2) : Math.min(W * RIPOSO, H * .27); massima = tel ? Math.min(W * .74 / (N + 1.2) * 2.75, acqua - 8) : Math.min(W * .212, acqua - 18); if (!sopra) { x.ora = x.meta = W / 2; y.ora = y.meta = H / 2; } }
// quanto è grande ognuna, e dove finisce: il vuoto fra una e l'altra si stringe, così i due capi restano fermi
function disponi() { const w = app.map((_, i) => { const c = ((i + .5) / N * W - x.ora) / (W * VICINE); return piccola + (massima - piccola) * Math.max(tel ? 0 : Math.exp(-c * c) * dentro, k[i]); }), vuoto = (W - w.reduce((a, b) => a + b, 0)) / N; let da = vuoto / 2; w.forEach((l, i) => { posto.set([da + l / 2, acqua - 5 - (l - piccola) * .06 - Math.sin(t * 1.3 + i * 1.7) * 2.2, l], i * 3); da += l + vuoto; }); }
function disegna() { disponi(); const u = { posto, tinte, acqua, piccola, massima, tempo: t, dentro, punta: [x.ora, y.ora], fitto: 1 }; m.scrivi(u, { icone: foglio }); gl.viewport(0, 0, tela.width, tela.height); const q = m.pronte(0); m.lega(4, foglio); m.usa(stampa, { ...u, ...q, icone: 4, fitto: m.dpr, alta: tela.height, dpr: m.dpr }); }
const guardata = () => sopra || app.some(o => o.a === document.activeElement && o.a.matches(":focus-visible")), sveglia = () => { if (!giro && pronta && m.celle && attiva() && !gl.isContextLost()) giro = requestAnimationFrame(passo); };
function passo(ms) {
  giro = 0; if (!attiva()) return; const subito = fermo.matches, dt = ultimo ? Math.min(.05, (ms - ultimo) / 1000) : .016; ultimo = ms; let ancora = false; const vivo = !subito && guardata() && performance.now() - mosso < 9000 ? 1 : 0; ritmo += (vivo - ritmo) * (1 - Math.exp(-dt * 4)); if (Math.abs(ritmo - vivo) < .01) ritmo = vivo; if (ritmo) ancora = true; t += dt * ritmo;
  app.forEach((_, i) => { const u = i === su ? 1 : 0; if (subito) { k[i] = u; return; } const w = 9, d = k[i] - u, c = v[i] + w * d, e = Math.exp(-w * dt); k[i] = u + (d + c * dt) * e; v[i] = (v[i] - w * c * dt) * e; if (Math.abs(k[i] - u) < .003 && Math.abs(v[i]) < .02) { k[i] = u; v[i] = 0; } else ancora = true; });
  for (const o of [x, y]) { const d = o.meta - o.ora; o.ora += subito ? d : d * (1 - Math.exp(-dt * 8)); if (Math.abs(o.meta - o.ora) > .3) ancora = true; } const d = (sopra && !subito ? 1 : 0) - dentro; dentro += d * (1 - Math.exp(-dt * 5)); if (Math.abs(d) < .004) dentro += d; else ancora = true;
  disegna(); if (ancora) sveglia(); else ultimo = 0;
}
const guarda = i => { clearTimeout(lascio); mosso = performance.now(); su = i; detto.textContent = i < 0 ? "" : app[i].a.dataset.nota; app.forEach((o, j) => o.li.classList.toggle("su", j === i)); sveglia(); }, lascia = () => { clearTimeout(lascio); if (!tel) lascio = setTimeout(() => guarda(-1), 140); };
let dito = false; addEventListener("pointerdown", e => { dito = e.pointerType !== "mouse"; }, true);
app.forEach(({ a }, i) => { a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") guarda(i); }); a.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") lascia(); }); a.addEventListener("focus", () => { if (a.matches(":focus-visible")) guarda(i); }); a.addEventListener("blur", lascia); a.addEventListener("click", e => { if (dito && su !== i) { e.preventDefault(); guarda(i); } }); }); // con il dito: il primo tocco la fa vedere, il secondo la apre
const segui = e => { const r = riva.getBoundingClientRect(); x.meta = e.clientX - r.left; y.meta = e.clientY - r.top; if (!sopra && dentro < .01) { x.ora = x.meta; y.ora = y.meta; } sopra = true; mosso = performance.now(); sveglia(); };
for (const z of [riva, lista]) { z.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || z === riva) segui(e); }); z.addEventListener("pointerdown", e => { if (z !== riva) return; segui(e); if (e.pointerType !== "mouse") { const c = x.meta; let i = 0; app.forEach((_, j) => { if (Math.abs(posto[j * 3] - c) < Math.abs(posto[i * 3] - c)) i = j; }); guarda(i); } }); for (const n of ["pointerleave", "pointercancel"]) z.addEventListener(n, e => { if (!(e.relatedTarget && (riva.contains(e.relatedTarget) || lista.contains(e.relatedTarget)))) { sopra = false; sveglia(); } }); }
const rinuncia = () => { riva.remove(); detto.remove(); sezione.classList.remove("viva"); removeEventListener("cambiosezione", apri); };
async function apri() { // la scheda video si usa solo da quando si apre tools
  if (!attiva()) return; try { await Promise.all([document.fonts.load('700 24px "JetBrains Mono"'), ...app.map(o => { o.img.loading = "eager"; return o.img.decode(); })]); } catch (e) { return rinuncia(); }
  if (!attiva()) return; if (!gl) { gl = Lettere.apri(tela, { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return rinuncia(); prepara(); } await m.attendi(); if (!attiva()) return; misura(); if (!pronta) { pronta = true; if (tel) guarda(Math.floor(N / 2)); } sveglia(); // sul telefono sono piccole: una è già aperta
}
tela.addEventListener("webglcontextlost", e => e.preventDefault()); tela.addEventListener("webglcontextrestored", () => { prepara(); apri(); });
addEventListener("cambiosezione", apri); let attesa = 0; addEventListener("resize", () => { clearTimeout(attesa); attesa = setTimeout(apri, 140); }); apri();
})();
