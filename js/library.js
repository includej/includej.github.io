// library: i libri su uno scaffale, scritti in lettere (js/lettere.js). Quello che si guarda si gira e diventa vero, gli altri gli fanno posto.
// I primi undici li.libro di index.html diventano dorsi; l'elenco resta nella pagina per chi non ha JavaScript o WebGL2. Dietro, un muro di frasi
// (ul.citazioni) che si accendono vicino al mouse. L'ultimo libro dello scaffale è vuoto: si tira fuori, si apre, e chi vuole ne consiglia uno.
// Nessun server: «send it» apre la posta di chi scrive con il messaggio pronto (l'indirizzo è quello di whoami), e il consiglio finisce sullo scaffale.
(() => {
const sezione = document.querySelector("#library"), elenco = sezione && sezione.querySelector(".libri"), form = sezione && sezione.querySelector("form.consiglia"); if (!elenco) return;

// ── DA PROVARE ──
const GIRO = 78;        // di quanti gradi si gira il libro che si guarda (90 = solo la copertina, 0 = solo il dorso)
const LUCE = 1.24;      // quanto sono luminose le lettere
const FONDO = .66;      // quanto colore c'è dietro ogni lettera (0 = solo lettere, 1 = pieno)
const ALTI = 400;       // quanto è alto al massimo il libro più alto, in px
const INCLINATI = { 2: 7, 5: 5, 7: 9 }; // quali dorsi si appoggiano a quello prima, e di quanti gradi

const nuovo = (tag, classe, testo = "") => { const e = document.createElement(tag); e.className = classe; e.textContent = testo; return e; }, limita = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const calma = matchMedia("(prefers-reduced-motion: reduce)"), largo = matchMedia("(min-width: 900px)"), attiva = () => sezione.classList.contains("attiva");
const MAX = 13, FILA = 7, LONTANO = 1500, D = { w: 200, h: 800 }, P = { w: 300, h: 440 }, BORDO = 8; // D e P: quanto è grande un dorso, e una copertina, sui due fogli da cui li legge la scheda video
const scaffale = nuovo("div", "scaffale"), tela = document.createElement("canvas"), mensola = nuovo("ul", "mensola"), vista = nuovo("div", "vista"), sussurri = nuovo("div", "sussurri");
for (const e of [tela, vista, sussurri]) e.setAttribute("aria-hidden", "true"); // titolo e autore li dice già il dorso; le frasi sono decorazione
const citazioni = [...sezione.querySelectorAll(".citazioni li")].map(li => ({ testo: li.textContent, di: li.dataset.di, libro: li.dataset.libro || "" }));

// ---- i libri. Le misure sono per uno scaffale con i libri alti al massimo 190: poi si ingrandiscono tutti insieme
const LETTERA = .46, libri = []; // larghezza media di una lettera di EB Garamond, in em
function posa(l, i) {
  const li = document.createElement("li"), e = document.createElement(l.link ? "a" : l.apre ? "button" : "span"), caso = [...l.titolo].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7); // ogni libro ha la sua misura, sempre quella
  const lungo = l.titolo.length * 14.5 * LETTERA, righe = Math.min(3, Math.ceil(lungo / 154)), alto = l.apre ? 158 : Math.round(Math.max(164 + caso % 27, righe > 1 ? 184 : Math.min(190, lungo + 42))); // un titolo lungo va su due o tre righe
  if (l.link) { e.href = l.link; e.target = "_blank"; e.rel = "noopener"; } if (l.apre) e.type = "button";
  e.className = "dorso " + l.stato; e.setAttribute("aria-label", l.titolo + (l.autore ? ", " + l.autore : "")); e.append(nuovo("span", "scritta-dorso", l.titolo)); li.append(e);
  const [tinta, scritta, fregio] = l.tinta ? l.tinta.split(" ") : [], b = { l, li, e, righe, alto, largo: l.spessore || (l.apre ? 36 : righe > 1 ? 12 + righe * 14 : 26 + caso % 10), gradi: INCLINATI[i] || (l.apre ? 6 : 0), stacco: 0, tela: tinta || "#1c3526", scritta: scritta || "#ecd592", fregio: fregio || "#b48d45", formato: l.apre ? .98 : .65, k: 0, v: 0, c: l.stato === "tuo" ? 0 : 1 };
  const [r, g, u] = b.tela.match(/[0-9a-f]{2}/gi).map(x => parseInt(x, 16)); b.chiaro = r * .3 + g * .59 + u * .11 > 130; // titolo su un'etichetta, se no fra le lettere non si legge
  if (l.apre || !verde) { libri.push(b); mensola.append(li); } else { libri.splice(libri.indexOf(verde), 0, b); verde.li.before(li); }
  e.addEventListener("focus", () => { if (e.matches(":focus-visible")) { x.meta = b.z0 + b.zona / 2; guarda(b); } }); e.addEventListener("blur", () => { if (!tel) guarda(null); });
  e.addEventListener("click", q => { if (dito && scelto !== b) { q.preventDefault(); x.meta = b.z0 + b.zona / 2; guarda(b); } else if (l.apre) apriLibro(); }); // con il dito: il primo tocco lo mostra, il secondo apre il link
  return b;
}

// ---- come si legge un libro: il dorso, e quando si gira la copertina, in prospettiva. Lo usano la scena (che poi diventa lettere) e la stampa
const GLSL = `uniform vec4 libro[${MAX}], giro[${MAX}]; uniform vec3 modo[${MAX}]; uniform float piani[2], fitto; uniform vec2 fascia, tratto[${MAX}]; uniform sampler2D dorsi, coperte;
// libro: il piede a sinistra, largo, alto. giro: coseno, seno, copertina, quanto è guardato. fascia: da dove a dove, in altezza, c'è qualcosa; tratto: da dove a dove, in larghezza, un libro. modo: inclinazione, quanto c'è, se è in lettura
bool tocca(int i, vec2 p, out vec2 u, out float faccia) {
  vec4 L = libro[i], G = giro[i]; if (L.w < 1. || p.y < L.y - L.w * 1.12) return false; vec2 q = p - L.xy; float a = modo[i].x; if (a > 0.) { float s = sin(a), c = cos(a); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); }
  float d = q.x - L.z * G.x / (1. + L.z * G.y / ${LONTANO}.), t, z; if (d < 0.) { t = -d / (G.x + d * G.y / ${LONTANO}.); if (t < 0. || t > L.z) return false; z = t * G.y; u.x = 1. - t / L.z; faccia = 0.; } else { if (G.y < .01) return false; t = d / (G.y - d * G.x / ${LONTANO}.); if (t < 0. || t > G.z) return false; z = t * G.x; u.x = t / G.z; faccia = 1.; }
  float occhi = -L.w * .55; u.y = 1. + (occhi + (q.y - occhi) * (1. + z / ${LONTANO}.)) / L.w; return u.y >= 0. && u.y <= 1.;
}
int quale(vec2 p, out vec2 u, out float faccia) { int chi = -1; float k = -1.; vec2 v; float f; for (int i = 0; i < ${MAX}; i++) if (p.x > tratto[i].x && p.x < tratto[i].y && giro[i].w > k && tocca(i, p, v, f)) { chi = i; k = giro[i].w; u = v; faccia = f; } return chi; }
vec4 dal(sampler2D foglio, int i, vec2 u, vec2 cella, float h) { vec2 o = vec2(i % ${FILA}, i / ${FILA}) * (cella + ${2 * BORDO}.) + ${BORDO}. + clamp(u, 0., 1.) * cella; return textureLod(foglio, o / vec2(textureSize(foglio, 0)), max(0., log2(cella.y / h / fitto))); }
vec3 colore(int i, vec2 u, float faccia) { vec4 G = giro[i]; return faccia < .5 ? dal(dorsi, i, u, vec2(${D.w}., ${D.h}.), libro[i].w).rgb * (.45 + .55 * G.x) : dal(coperte, i, u, vec2(${P.w}., ${P.h}.), libro[i].w).rgb * (.5 + .5 * G.y); }
`;
const SCENA = `
float caso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rumore(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1, 0)), f.x), mix(caso(i + vec2(0, 1)), caso(i + 1.), f.x), f.y); }
vec4 scena(vec2 p) {
  if (p.y < fascia.x || p.y > fascia.y) return vec4(0);
  vec2 u; float f; int i = quale(p, u, f); if (i >= 0) return vec4(colore(i, u, f), 1.) * modo[i].y;
  for (int r = 0; r < 2; r++) { float y = p.y - piani[r]; if (piani[r] < 1. || y < 0. || y > 34.) continue;
    float n = rumore(vec2(p.x * .011, p.y * .42)) * .6 + rumore(vec2(p.x * .05 + 9., p.y * .9)) * .4; vec3 c = mix(vec3(.13, .075, .05), vec3(.46, .285, .17), n); float luce = y < 11. ? .62 + .03 * y : 1.12 - (y - 11.) * .026; if (y > 11. && y < 12.6) luce = 1.5; // sopra, il bordo, davanti
    for (int j = 0; j < ${MAX}; j++) { vec4 L = libro[j]; if (L.w < 1. || abs(L.y - piani[r]) > 20.) continue; float w = L.z * giro[j].x + giro[j].z * giro[j].y; if (y < 13.) luce *= 1. - .5 * modo[j].y * smoothstep(5., -2., max(L.x - p.x, p.x - L.x - w)) * smoothstep(13., 4., y - (L.y - piani[r]));
      if (modo[j].z > 0. && y > 3.) { float x = p.x - L.x - L.z * .5; if (abs(x) < 4.5 && giro[j].w < .5) { c = vec3(.85, .62, .26); luce = .95 - .02 * y; } } } // il segnalibro di quelli che sto leggendo
    return vec4(c * luce, 1.); }
  return vec4(0);
}`;
const STAMPA = `uniform sampler2D titoli; uniform float alta, dpr; out vec4 fuori;
void main() { ivec2 t = ivec2(gl_FragCoord.x, alta - gl_FragCoord.y); vec2 p = (vec2(t) + .5) / dpr, u; float f; if (p.y < fascia.x || p.y > fascia.y) { fuori = vec4(0); return; } vec4 c = leggi(t); int i = quale(p, u, f);
  if (i >= 0 && modo[i].y > .5) { c = mix(c, vec4(colore(i, u, f), 1.), smoothstep(.55, .97, giro[i].w)); if (f < .5) { vec4 s = dal(titoli, i, u, vec2(${D.w}., ${D.h}.), libro[i].w) * smoothstep(.5, 1., modo[i].y); s.rgb *= .45 + .55 * giro[i].x; c = c * (1. - s.a) + s; } } fuori = c; }`;

// ---- i fogli: dorsi (la tela), titoli (scritte e filetti, che restano nitidi sopra le lettere), copertine
const foglio = c => { const t = document.createElement("canvas"); t.width = FILA * (c.w + 2 * BORDO); t.height = 2 * (c.h + 2 * BORDO); return t; }, posto = (i, c) => [i % FILA * (c.w + 2 * BORDO) + BORDO, (i / FILA | 0) * (c.h + 2 * BORDO) + BORDO];
function aCapo(testo, righe) { const p = testo.split(" "); let meglio = [testo], quanto = 1e9; const prova = (da, fatte) => { if (fatte.length === righe - 1) { const r = [...fatte, p.slice(da).join(" ")], m = Math.max(...r.map(s => s.length)); if (m < quanto) { quanto = m; meglio = r; } return; } for (let k = da + 1; k < p.length; k++) prova(k, [...fatte, p.slice(da, k).join(" ")]); }; if (righe > 1 && p.length >= righe) prova(0, []); return meglio; } // le righe più pari che si può
function disegnaDorsi() {
  const a = foglio(D), b = foglio(D), g = a.getContext("2d", { willReadFrequently: true }), t = b.getContext("2d", { willReadFrequently: true }); // disegnati dal processore: altrimenti il browser si ferma ad aspettare che la scheda video glieli ridia
  
  libri.forEach((o, i) => { const [X, Y] = posto(i, D), W = o.largo, H = o.alto, righe = aCapo(o.l.titolo, o.righe), corpo = Math.min(14.5, (H - 40) / (Math.max(...righe.map(r => r.length)) + 1) / LETTERA, W / righe.length * .8);
    for (const c of [g, t]) { c.save(); c.translate(X, Y); c.scale(D.w / W, D.h / H); }
    g.fillStyle = o.tela; g.fillRect(-2, -2, W + 4, H + 4); const l = g.createLinearGradient(0, 0, W, 0); for (const [q, s] of [[0, "rgb(0 0 0/.5)"], [.2, "rgb(255 255 255/.18)"], [.45, "rgb(255 255 255/.05)"], [.72, "rgb(0 0 0/.14)"], [1, "rgb(0 0 0/.55)"]]) l.addColorStop(q, s); g.fillStyle = l; g.fillRect(-2, -2, W + 4, H + 4);
    for (const y of [9, H - 13]) for (const c of [g, t]) { c.fillStyle = o.fregio; c.globalAlpha = .9; c.fillRect(0, y, W, 1); c.fillRect(0, y + 2.4, W, 1); c.globalAlpha = 1; }
    const alta = corpo * 1.12, lunga = Math.max(...righe.map(r => { t.font = `500 ${corpo}px "EB Garamond", Georgia, serif`; return t.measureText(r).width; })), cx = W / 2, cy = H / 2 - 2, sw = righe.length * alta + 5, sh = lunga + 14;
    if (o.chiaro) { t.fillStyle = o.tela; t.fillRect(cx - sw / 2, cy - sh / 2, sw, sh); t.fillStyle = "rgb(20 24 26/.16)"; t.fillRect(cx - sw / 2, cy - sh / 2, sw, sh); } else { g.save(); g.filter = "blur(6px)"; g.fillStyle = "rgb(0 0 0/.42)"; g.fillRect(cx - sw / 2 + 2, cy - sh / 2, sw - 4, sh); g.restore(); } // dietro il titolo le lettere si fanno più scure, così si legge
    t.fillStyle = o.chiaro ? "#1c1512" : o.scritta; t.textAlign = "center"; t.textBaseline = "middle"; righe.forEach((r, k) => { t.save(); t.translate(cx + (righe.length - 1) / 2 * alta - k * alta, cy); t.rotate(Math.PI / 2); t.fillText(r, 0, corpo * .04); t.restore(); });
    for (const c of [g, t]) c.restore(); });
  return [a, b];
}
function disegnaCoperte() {
  const a = foglio(P), g = a.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high";
  libri.forEach((o, i) => { const [X, Y] = posto(i, P); g.save(); g.beginPath(); g.rect(X - BORDO, Y - BORDO, P.w + 2 * BORDO, P.h + 2 * BORDO); g.clip();
    if (o.foto) { g.drawImage(o.foto, X - BORDO, Y - BORDO, P.w + 2 * BORDO, P.h + 2 * BORDO); g.drawImage(o.foto, X, Y, P.w, P.h); } else { // tela e oro: il libro da scrivere, e quello che qualcuno ha appena consigliato
      g.fillStyle = o.tela; g.fillRect(X - BORDO, Y - BORDO, P.w + 2 * BORDO, P.h + 2 * BORDO); g.globalCompositeOperation = "hard-light"; if (stoffa) for (let y = 0; y < P.h; y += 240) for (let q = 0; q < P.w; q += 240) g.drawImage(stoffa, X + q, Y + y, 240, 240); g.globalCompositeOperation = "source-over"; const l = g.createRadialGradient(X + 70, Y + 40, 0, X + 70, Y + 40, 380); l.addColorStop(0, "rgb(255 235 190/.3)"); l.addColorStop(1, "rgb(0 0 0/.12)"); g.fillStyle = l; g.fillRect(X, Y, P.w, P.h);
      g.strokeStyle = "#c9a35a"; g.lineWidth = 2.4; g.strokeRect(X + 34, Y + 22, P.w - 50, P.h - 44); if (o.l.apre && oro) { const w = P.w * .62, h = w * 128 / 215.5 * (P.h / P.w) * o.formato; g.drawImage(oro, X + 25 + (P.w - w) / 2 - 16, Y + (P.h - h) / 2, w, h); } else { g.fillStyle = o.scritta; g.textAlign = "center"; g.font = '500 34px "EB Garamond", Georgia, serif'; aCapo(o.l.titolo, Math.min(4, Math.ceil(o.l.titolo.length / 14))).forEach((r, k, q) => g.fillText(r, X + 25 + P.w / 2 - 16, Y + P.h * .42 + (k - q.length / 2) * 42, P.w - 70)); } }
    const l = g.createLinearGradient(X, 0, X + P.w, 0); for (const [q, s] of [[0, "rgb(0 0 0/.35)"], [.025, "rgb(255 255 255/.16)"], [.05, "rgb(0 0 0/.22)"], [.09, "rgb(0 0 0/0)"]]) l.addColorStop(q, s); g.fillStyle = l; g.fillRect(X, Y, P.w * .1, P.h); g.restore(); }); // la piega vicino al dorso
  return a;
}

// ---- lo scaffale
let gl = null, m, stampa, fogli = [], pronto = false, giro = 0, ultimo = 0, scelto = null, tel = false, dito = false, lascio = 0, W = 0, H = 0, verde = null, topo = { x: 0, y: 0 }, posato = null, stoffa = null, oro = null, righe = [], chiesto = false;
const x = { ora: 0, meta: 0 }, radianti = g => g * Math.PI / 180;
leggiLibri().filter(l => l.titolo && !l.titolo.startsWith("[")).slice(0, 11).forEach(posa); verde = posa({ titolo: form.querySelector("h3").textContent, autore: "", stato: "vuoto", tinta: "", link: "", apre: true }, -1);
scaffale.append(sussurri, tela, mensola, vista); elenco.before(scaffale);

// il muro di frasi: tutte in fila, ogni riga comincia da un punto diverso; ognuna sa di che libro è
{ let caso = 5; const tira = n => (caso = caso * 16807 % 2147483647) % n; const pezzi = citazioni.map(c => { const r = [""]; for (const p of c.testo.split(" ")) { if ((r.at(-1) + " " + p).length > 34) r.push(p); else r.push((r.pop() + " " + p).trim()); } return [...r, "— " + c.di].map(t => ({ t, libro: c.libro })); }).flat(); // al massimo 34 lettere, poi l'autore
  for (let r = 0; r < 24; r++) { const riga = nuovo("p", ""); riga.style.marginLeft = -tira(150) + "px"; for (let k = 0; k < 7; k++) { const f = pezzi[(r + k * 9) % pezzi.length], i = nuovo("i", "", f.t); if (f.libro) i.dataset.libro = f.libro; i.style.marginRight = 22 + tira(46) + "px"; riga.append(i); } sussurri.append(riga); } }
const parole = [...sussurri.querySelectorAll("i")]; let conto = 0;
sezione.addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || conto || !sussurri.clientWidth) return; conto = requestAnimationFrame(() => { conto = 0; const vicine = parole.map(i => { const r = i.getBoundingClientRect(); return Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), r.top + r.height / 2 - e.clientY) < 46; }); parole.forEach((i, k) => i.classList.toggle("accesa", vicine[k])); }); });

const fuori = () => sezione.classList.contains("apre") && !sezione.classList.contains("torna"); // il libro dei consigli è uscito dallo scaffale, e non ci sta tornando
function guarda(b) {
  clearTimeout(lascio); if (fuori()) return; const fai = () => { lascio = 0; if (b === scelto) return; scelto = b; libri.forEach(o => o.e.classList.toggle("scelto", o === b)); parole.forEach(i => i.classList.toggle("sua", !!b && i.dataset.libro === b.l.titolo)); vista.replaceChildren(); if (b) { esito.textContent = ""; mostraVista(b); } sveglia(); };
  if (b) fai(); else if (scelto) lascio = setTimeout(fai, 120); // fra un libro e l'altro non si torna indietro
}
function mostraVista(b) { const sua = citazioni.find(c => c.libro === b.l.titolo); vista.append(nuovo("b", "", b.l.titolo)); if (b.l.autore) vista.append(nuovo("span", "", b.l.autore)); if (sua) vista.append(nuovo("i", "", sua.testo)); vista.style.left = tel ? "" : Math.max(0, Math.min(W - 440, b.z0)) + "px"; }
mensola.addEventListener("pointerleave", e => { if (e.pointerType === "mouse" && !form.contains(e.relatedTarget)) guarda(null); }); // se è il libro dei consigli che tornando passa sopra al mouse, il mouse non se n'è andato
scaffale.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; topo = { x: e.clientX, y: e.clientY }; if (posato && Math.hypot(topo.x - posato.x, topo.y - posato.y) < 8) return; posato = null; // appena richiuso il libro, il mouse fermo non apre quello che si trova sotto
  const q = x.meta, b = libri.find(o => o.e.contains(e.target)); x.meta = e.clientX - scaffale.getBoundingClientRect().left; if (b) guarda(b); else if (scelto) guarda(null); if (libri.every(b => b.k < .01)) x.ora = x.meta; if (scelto && Math.abs(q - x.meta) > .2) sveglia(); });
addEventListener("pointerdown", e => { dito = e.pointerType !== "mouse"; }, true);

// quanti pixel è grande una lettera
function casella() { const d = Math.min(2, devicePixelRatio || 1), [cw, ch] = !largo.matches && d > 1.4 ? [2.67, 4] : d > 1.4 ? [3.5, 5.5] : [4, 6]; return { d, a: Math.max(3, Math.round(cw * d)), b: Math.max(5, Math.round(ch * d)) }; }
// quanto sono grandi i libri, su quante file, e dove stanno da fermi
function misura() {
  tel = !largo.matches; sezione.classList.toggle("stretta", tel); W = scaffale.clientWidth; const tutti = libri.filter(b => !(tel && b === verde)), taglia = tel ? Math.ceil(tutti.length / 2) : tutti.length; verde.li.hidden = tel; form.elements.da.enterKeyHint = tel ? "next" : "send"; righe = []; for (let i = 0; i < tutti.length; i += taglia) righe.push(tutti.slice(i, i + taglia));
  const spazio = b => b.largo + b.stacco + Math.tan(radianti(b.gradi)) * 160, piena = Math.max(...righe.map(r => r.reduce((s, b) => s + spazio(b), 0) + Math.max(...r.map(b => 1.05 * b.alto * b.formato - b.largo * .7)))); if (!tel) H = scaffale.clientHeight;
  const s = Math.min((W - (tel ? 0 : 16)) / piena, tel ? 1.6 : Math.min(ALTI, H * .735 - 46) / 190), fila = tel ? Math.round(190 * s * 1.06 + 58) : 0; if (tel) { H = fila * righe.length; scaffale.style.height = H + "px"; } else scaffale.style.height = "";
  righe.forEach((r, j) => { r.piano = tel ? fila * (j + 1) - 44 : Math.round(H / 2 + 95 * s - 17); // i libri e il ripiano, insieme, a metà della cornice
    let prima = 0; r.forEach(b => { b.w = b.largo * s; b.h = b.alto * s; b.cop = b.h * b.formato; b.vuoto = b.stacco * s + (b.gradi ? 1 + Math.min(b.h, prima || b.h) * Math.tan(radianti(b.gradi)) : 1); b.zona = b.vuoto + b.w; b.piano = r.piano; prima = b.h; }); r.somma = r.reduce((q, b) => q + b.zona, 0); r.da = (W - r.somma) / 2; let da = r.da;
    r.forEach(b => { b.z0 = da; da += b.zona; b.e.style.cssText = `left:${b.z0}px;top:${b.piano - b.h}px;width:${b.zona}px;height:${b.h + 12}px`; }); });
  vista.style.top = tel ? "" : righe[0].piano + 52 + "px"; esito.style.top = tel ? "" : righe[0].piano + 52 + "px"; sussurri.style.height = tel ? "" : righe[0].piano + "px";
  const { a, b, d } = casella(), C = Math.floor(W * d / a), R = Math.floor(H * d / b); tela.width = C * a; tela.height = R * b; tela.style.width = C * a / d + "px"; tela.style.height = R * b / d + "px"; m.misura(C, R, a, b, d);
}
// il libro che si guarda si gira e si allarga; quelli prima vanno a sinistra e quelli dopo a destra, in modo che il punto sotto il mouse resti sullo stesso libro
function disponi() {
  const L = new Float32Array(MAX * 4), G = new Float32Array(MAX * 4), M = new Float32Array(MAX * 3), T = new Float32Array(MAX * 2); righe.forEach(r => { let piu = 0, prima = 0;
    r.forEach(b => { const a = radianti(GIRO) * b.k, z = 1 + .05 * b.k; b.cos = Math.cos(a); b.sin = Math.sin(a); b.W = b.w * z; b.H = b.h * z; b.C = b.cop * z; b.V = b.vuoto * (1 - b.k * .8); b.ora = b.V + b.W * b.cos / (1 + b.W * b.sin / LONTANO) + b.C * b.sin / (1 + b.C * b.cos / LONTANO); const q = b.ora - b.zona; piu += q; prima += q * limita((x.ora - b.z0) / b.zona); });
    let da = limita(r.da - prima, 0, Math.max(0, W - r.somma - piu)); r.forEach(b => { const i = libri.indexOf(b); b.X = da + b.V; b.Y = b.piano + 4 + 6 * b.k; L.set([b.X, b.Y, b.W, b.H], i * 4); G.set([b.cos, b.sin, b.C, b.k], i * 4); M.set([radianti(b.gradi) * (1 - b.k), b.c, b.l.stato === "reading" ? 1 : 0], i * 3); T.set([b.X - b.H * Math.sin(radianti(b.gradi) * (1 - b.k)) - 2, da + b.ora + 6], i * 2); da += b.ora; }); });
  return { libro: L, giro: G, modo: M, tratto: T, piani: [righe[0].piano, righe[1] ? righe[1].piano : 0], fascia: [Math.min(...righe[0].map(b => b.Y - b.H * 1.08)), righe.at(-1).piano + 34] };
}
function disegna() { const u = disponi(); m.scrivi({ ...u, fitto: 1 }, { dorsi: fogli[0], coperte: fogli[2] }); stampaTutto(u); }
function stampaTutto(u) { gl.viewport(0, 0, tela.width, tela.height); const q = m.pronte(0); fogli.forEach((f, i) => m.lega(4 + i, f)); m.usa(stampa, { ...u, ...q, dorsi: 4, titoli: 5, coperte: 6, fitto: m.dpr, alta: tela.height, dpr: m.dpr }); }
const sveglia = () => { if (!giro && pronto && m.celle && attiva() && !gl.isContextLost()) giro = requestAnimationFrame(passo); };
function passo(ms) {
  giro = 0; if (!attiva()) return; const subito = calma.matches, dt = ultimo ? Math.min(.05, (ms - ultimo) / 1000) : .016; ultimo = ms; let ancora = false;
  for (const b of libri) { const u = b === scelto ? 1 : 0, w = 8.5, d = b.k - u, c = b.v + w * d, e = Math.exp(-w * dt); if (subito) { b.k = u; b.c = b.meta ?? 1; continue; } b.k = u + (d + c * dt) * e; b.v = (b.v - w * c * dt) * e; if (Math.abs(b.k - u) < .002 && Math.abs(b.v) < .02) { b.k = u; b.v = 0; } else ancora = true; const p = (b.meta ?? 1) - b.c; b.c += p * (1 - Math.exp(-dt * 7)); if (Math.abs(p) < .01) b.c += p; else ancora = true; }
  const d = x.meta - x.ora; x.ora += subito ? d : d * (1 - Math.exp(-dt * 9)); if (Math.abs(x.meta - x.ora) > .3) ancora = true; disegna(); if (volo) volo.segui(); if (ancora) sveglia(); else ultimo = 0;
}
function rifaiFogli() { const [a, b] = disegnaDorsi(); fogli.forEach(f => gl.deleteTexture(f)); fogli = [a, b, disegnaCoperte()].map(m.immagine); }
let mosso = 0; const muove = () => { mosso = performance.now(); }; for (const t of ["pointermove", "pointerdown", "keydown", "scroll", "cambiosezione"]) addEventListener(t, muove, { passive: true, capture: true });
const pausa = ms => new Promise(r => setTimeout(r, ms));
async function respiro() { // fra un passo e l'altro la pagina risponde. Se si sta guardando altro, si aspetta che mouse e tasti siano fermi: lo scatto non deve finire in un'altra sezione
  while (!attiva() && performance.now() - mosso < 600) await pausa(100); if (attiva() || !window.requestIdleCallback) return pausa(0); await new Promise(r => requestIdleCallback(r, { timeout: 500 }));
}
async function prepara() { // prima i programmi, poi un foglio alla volta: tutto insieme bloccava la pagina per quasi un secondo
  m = Lettere.macchina(gl, { scena: SCENA, uniformi: GLSL, luce: LUCE, fondo: FONDO }); stampa = m.programma(Lettere.LEGGI + GLSL + STAMPA); fogli = []; await m.attendi(); await respiro();
  const tele = disegnaDorsi(); await respiro(); tele.push(disegnaCoperte()); for (const t of tele) { await respiro(); fogli.push(m.immagine(t)); } await respiro(); if (attiva()) return;
  const { a, b, d } = casella(); tela.width = a; tela.height = b; m.misura(1, 1, a, b, d); m.scrivi({}, { dorsi: fogli[0], coperte: fogli[2] }); stampaTutto({}); gl.flush(); // una prova da una lettera sola: la scheda video finisce di prepararsi al primo disegno, e senza flush lo rimanderebbe a quando si apre la pagina
}
const rinuncia = () => { scaffale.remove(); elenco.hidden = false; sezione.classList.remove("viva"); sezione.classList.add("stretta"); tel = true; removeEventListener("cambiosezione", apri); arrivo(); };
const foto = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
let scaricate = null, preparata = null; // una volta sola, da chi arriva prima: chi apre la library o chi ci sta per passare
async function scarica() {
  try { const [s, o] = await Promise.all([foto("img/library/tela.webp"), foto("img/library/copertina.svg"), document.fonts.load('700 24px "JetBrains Mono"'), document.fonts.load('500 20px "EB Garamond"'), ...libri.map(async b => { if (b.l.copertina) try { b.foto = await foto(b.l.copertina); b.formato = b.foto.naturalWidth / b.foto.naturalHeight; } catch (e) {} })]); stoffa = s; oro = o; } catch (e) {}
}
async function preparaTutto() {
  await (scaricate ??= scarica()); await respiro(); gl = window.WebGL2RenderingContext && Lettere.apri(tela, { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return rinuncia(); await prepara(); pronto = true;
}
async function apri() {
  if (!attiva()) return; await (preparata ??= preparaTutto()); if (!pronto || !attiva()) return;
  if (!chiesto && largo.matches) { chiesto = true; for (const s of ["libro-s", "libro-d", "trama"]) foto(`img/library/${s}.webp`).catch(() => {}); document.fonts.load('23px "La Belle Aurore"'); } // il libro da scrivere
  misura(); if (tel && !scelto) { x.meta = x.ora = righe[0][0].z0; guarda(righe[0][0]); } sveglia(); // sul telefono il primo è già aperto
  scaffale.classList.add("pronto"); // chi arriva prima che sia pronta vede affiorare libri e frasi insieme; dopo, è già tutto lì
}
// Si prepara mentre si guarda altro, dal primo cambio di sezione. Sulla home ferma il computer scarica soltanto: la scheda video lì serve ai quadri. Con il risparmio dati, tutto solo aprendola.
if (!navigator.connection?.saveData) { addEventListener("cambiosezione", () => { preparata ??= preparaTutto(); }, { once: true }); if (largo.matches) addEventListener("load", () => setTimeout(() => { scaricate ??= scarica(); }, 2500)); }
sezione.classList.add("viva"); elenco.hidden = true; tela.addEventListener("webglcontextlost", e => e.preventDefault()); tela.addEventListener("webglcontextrestored", async () => { pronto = false; await (preparata = prepara().then(() => { pronto = true; })); apri(); });
let attesaMisura = 0; addEventListener("resize", () => { clearTimeout(attesaMisura); attesaMisura = setTimeout(apri, 140); });

// ---- il libro dei consigli. Sullo schermo largo sta sullo scaffale: si tira fuori, si apre in mezzo, e con Esc o cliccando fuori torna al suo posto.
// Sul telefono è sotto: arrivando mostra la copertina e si apre da solo, e dopo l'invio resta chiuso finché non lo si tocca
const esito = form.querySelector(".esito"), libro = form.querySelector(".aperto"), { titolo, autore } = form.elements; form.hidden = false; form.classList.add("chiuso"); let attesa = 0, asciuga = 0, volo = null;
const dove = b => { const r = form.getBoundingClientRect(), s = scaffale.getBoundingClientRect(), dorso = b.W * b.cos, cop = b.C * b.sin, g = limita(2 * (cop - dorso) / (cop + dorso)), w = dorso + (cop - dorso) * g; // il libro chiuso, grande come quello che si vede sullo scaffale (la copertina, o il dorso se non si è ancora girato) e nello stesso punto
  return [`${s.left + b.X + dorso * g + w / 2 - r.left - r.width / 2}px ${s.top + b.Y - b.H / 2 - r.top - r.height / 2}px`, `${w / 330} ${b.H / 335}`]; };
// il viaggio fra lo scaffale e il centro: lo spostamento va avanti alla grandezza, così il libro non esce mai dalla colonna; intanto le pagine si aprono (css), e il viaggio dura quanto loro.
// Se si cambia idea a metà si gira da dov'è, e in meno tempo. Mentre torna segue il suo posto (segui), che si muove se intanto si guarda un altro libro
const CENTRO = ["0px 0px", "1 1"], fermaVolo = () => { if (volo) volo.moti.forEach(a => a.cancel()); volo = null; };
function vola(b, torna, arriva = () => {}) {
  const s = getComputedStyle(libro), da = volo ? [s.translate, s.scale] : torna ? CENTRO : dove(b), passi = () => { const a = torna ? dove(b) : CENTRO; return [{ translate: [da[0], a[0]] }, { scale: [da[1], a[1]] }]; };
  const duration = Math.max(150, ...libro.getAnimations({ subtree: true }).filter(a => a.transitionProperty === "transform").map(a => a.effect.getComputedTiming().duration)), curve = torna ? ["cubic-bezier(.75, 0, .7, .4)", "cubic-bezier(.3, .4, .3, 1)"] : ["cubic-bezier(.2, .65, .2, 1)", "cubic-bezier(.6, .1, .3, 1)"]; fermaVolo();
  const moti = passi().map((k, i) => libro.animate(k, { duration, easing: curve[i] })), mio = volo = { moti, segui: () => { if (torna) passi().forEach((k, i) => moti[i].effect.setKeyframes(k)); } }, fine = () => { if (volo === mio) { fermaVolo(); arriva(); } };
  moti[1].finished.then(fine, () => {}); setTimeout(fine, 1500); // non onfinish: quello arriva solo con un fotogramma, che con il computer molto carico può tardare. E se l'animazione non parte, dopo un secondo e mezzo arriva comunque
}
function apriLibro() {
  if (fuori() || !pronto) return; scelto = null; guarda(verde); esito.textContent = ""; vista.replaceChildren(); libri.forEach(b => { b.meta = 1; }); verde.meta = verde.c = 0;
  sezione.classList.remove("torna"); sezione.classList.add("apre"); form.classList.remove("chiuso"); if (!calma.matches && libro.animate) vola(verde); sveglia(); titolo.focus({ preventScroll: true });
}
function chiudiLibro(verso = verde) {
  if (!fuori()) return; posato = { ...topo }; form.classList.add("chiuso"); sezione.classList.add("torna"); if (verso !== verde) guarda(null);
  const fine = () => { sezione.classList.remove("apre", "torna"); libri.forEach(b => { b.meta = 1; }); verso.c = 1; const b = !posato && libri.find(o => o.e.contains(document.elementFromPoint(topo.x, topo.y))); if (b) guarda(b); else if (!scelto?.e.matches(":focus-visible")) guarda(null); sveglia(); }; // appena posato, lo scaffale guarda dov'è finito il mouse
  if (calma.matches || !libro.animate) fine(); else vola(verso, true, fine);
}
form.addEventListener("keydown", e => { if (e.key === "Escape" && !tel && !e.isComposing) { e.preventDefault(); e.stopPropagation(); chiudiLibro(); verde.e.focus({ preventScroll: true }); } });
for (const t of ["pointermove", "pointerleave"]) sezione.addEventListener(t, e => { topo = { x: e.clientX, y: e.clientY }; }); sezione.addEventListener("pointerdown", e => { if (!e.target.closest(".aperto, .lascia")) chiudiLibro(); });
const apriQui = () => { clearTimeout(attesa); if (!tel) return; form.classList.remove("chiuso"); esito.textContent = ""; };
function arrivo() { clearTimeout(attesa); if (!attiva()) { fermaVolo(); sezione.classList.remove("apre", "torna"); libri.forEach(b => { b.meta = b.c = 1; }); form.classList.add("chiuso"); scelto = null; vista.replaceChildren(); libri.forEach(b => { b.k = b.v = 0; b.e.classList.remove("scelto"); }); return; } if (!largo.matches || sezione.classList.contains("stretta")) { tel = true; if (calma.matches) apriQui(); else attesa = setTimeout(apriQui, 700); } }
addEventListener("cambiosezione", arrivo); addEventListener("cambiosezione", apri); arrivo(); apri();
let mouse = null, inviato = null; // dopo l'invio il libro torna sotto il mouse fermo: non si riapre finché il mouse non si sposta davvero, così si legge il messaggio
form.addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || !tel) return; mouse = { x: e.clientX, y: e.clientY }; if (!e.target.matches(".coperta") || inviato && Math.hypot(mouse.x - inviato.x, mouse.y - inviato.y) < 30) return; inviato = null; apriQui(); });
sezione.querySelector(".lascia").addEventListener("click", () => { if (!tel) return apriLibro(); form.scrollIntoView({ block: "center", behavior: calma.matches ? "auto" : "smooth" }); apriQui(); }); // la frase sotto il titolo porta al libro
form.querySelector(".coperta").addEventListener("click", () => { if (tel) apriQui(); else apriLibro(); }); form.addEventListener("focusin", apriQui);

// si scrive finché c'è pagina: quello che non ci sta non entra (di un testo incollato resta la parte che ci sta), così niente scorre
const misuraCampo = c => {
  if (c === titolo) c.classList.remove("lungo");
  if (c === titolo || c === autore) { c.style.height = "auto"; c.style.height = c.scrollHeight + "px"; }
  if (c === titolo && c.scrollHeight > c.clientHeight + 1) { c.classList.add("lungo"); c.style.height = "auto"; c.style.height = c.scrollHeight + "px"; }
  return c.matches("input") ? c.scrollWidth <= c.clientWidth + 1 : c.scrollHeight <= c.clientHeight + 1; // la firma è una riga sola: conta la larghezza
};
const riempi = c => {
  c.classList.remove("piena");
  if (misuraCampo(c)) return;
  const v = c.value, fine = c.selectionStart, prova = n => { c.value = v.slice(0, n) + v.slice(fine); return misuraCampo(c); };
  let ci = 0, no = fine; // quante lettere prima del cursore ci stanno
  while (no - ci > 1) { const n = (ci + no) >> 1; if (prova(n)) ci = n; else no = n; }
  if (/[\uD800-\uDBFF]/.test(v[ci - 1] || "")) ci--; // mai mezza emoji
  prova(ci);
  c.setSelectionRange(ci, ci);
  c.scrollTop = c.scrollLeft = 0;
  c.offsetWidth; // fa ripartire la scossa
  c.classList.add("piena");
};
form.addEventListener("compositionend", e => riempi(e.target));
form.addEventListener("input", e => {
  if (!e.isComposing) riempi(e.target);
  titolo.classList.remove("manca");
  e.target.classList.add("bagnato"); // l'inchiostro appena scritto è scuro, poi asciuga
  clearTimeout(asciuga);
  asciuga = setTimeout(() => form.querySelectorAll(".bagnato").forEach(c => c.classList.remove("bagnato")), 120);
});
// titolo e autore vanno a capo da soli: Invio passa al campo dopo. Sul telefono anche dalla firma al perché, che lì sta sotto; sullo schermo largo dalla firma si manda
[[titolo, autore], [autore, form.elements.da], [form.elements.da, form.elements.perche]].forEach(([da, a]) => da.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && (tel || da !== form.elements.da)) { e.preventDefault(); a.focus(); } }));

// il consiglio appena mandato si chiude e diventa un dorso: lo vede solo chi l'ha scritto, finché non ricarica la pagina. Quello che si è scritto resta nel libro, se la posta non si fosse aperta
function riponi(l) {
  const v = libri.findIndex(b => b.l.stato === "tuo"); if (v >= 0) { libri[v].li.remove(); libri.splice(v, 1); } if (!pronto) { form.classList.add("chiuso"); return; }
  const b = posa(l, 11); b.meta = b.c = 0; rifaiFogli(); misura(); disponi(); if (!tel) return chiudiLibro(b);
  guarda(b); clearTimeout(attesa); form.classList.add("chiuso"); b.meta = 1; sveglia();
}
form.addEventListener("submit", e => {
  e.preventDefault(); if (sezione.classList.contains("torna")) return;
  const t = titolo.value.replace(/\s+/g, " ").trim(); if (!t) { titolo.classList.remove("manca"); titolo.offsetWidth; titolo.classList.add("manca"); titolo.focus(); return; }
  const { u, d } = document.querySelector("a.mail").dataset, a = document.createElement("a"); a.href = letteraLibro(u && d ? componiMail(u, d) : "", Object.fromEntries(new FormData(form))); a.click();
  if (document.activeElement && form.contains(document.activeElement)) document.activeElement.blur(); inviato = mouse;
  riponi({ titolo: t, autore: autore.value.replace(/\s+/g, " ").trim(), stato: "tuo", link: "", tinta: "" }); esito.textContent = "your mail should be open now.";
});
})();
