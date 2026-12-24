// La sezione nascosta (tasto 7): un occhio scritto in lettere (js/lettere.js). È l'unica pagina che si muove quando si sta fermi: l'occhio si apre, guarda, si avvicina, e nella pupilla c'è il pensiero della settimana. Muovendosi si chiude.
// Si disegna solo finché cambia qualcosa: aperto del tutto, o in un'altra sezione, non consuma niente. Senza WebGL2 o senza JavaScript resta il pensiero scritto; con «riduci movimento» è già aperto.
// Queste note stanno qui e non nel README, che su GitHub è la prima cosa che si legge: di questa pagina il sito non parla, si trova.
// Ci si arriva con il tasto 7 (il numero dopo l'ultimo della barra), dalle mezze frasi data-porta della home e dall'ultima casa di whoami: dal telefono solo così. Le mezze frasi che vi alludono devono dire il vero (il tasto, il lunedì, whoami, l'occhio, la carpa).
// I pensieri sono i <li> di ul.pensieri in #unsaid (index.html): se ne vede uno solo, cambia il lunedì e gira in tondo; per aggiungerne basta un <li>. data-nosnippet li tiene fuori dai riassunti dei motori di ricerca.
// La palpebra di sotto è fatta come quella vera: aperta sfiora il bordo dell'iride (orlo), ha uno spessore umido con un filo di lacrima (spessore) e ciglia rade e curve, calcolate una per una (ciglia). Il mezzo dell'apertura sta sulla riga di mezzo delle altre pagine (SU).
// Aprirsi e avvicinarsi sono un movimento solo: la prova `palpebra` misura ogni fotogramma e fallisce se c'è uno scatto o una pausa.
(() => {
const sezione = document.querySelector("#unsaid"); if (!sezione || !window.WebGL2RenderingContext) return;

// ── DA PROVARE ──
const ATTESA = .7;      // dopo quanti secondi di quiete comincia ad aprirsi
const APRE = 2.6;       // in quanti secondi si apre
const AVVICINA = 5;     // in quanti secondi si avvicina e si legge: comincia mentre si sta ancora aprendo, così è un movimento solo
const PAURA = 170;      // quanti px di mouse bastano per farlo chiudere
const TREMITO = 14;     // meno di questi px in un attimo sono la mano che trema: l'occhio non se ne accorge

const ZOOM = 1.5, PUPILLA = .27, SU = .03; // quanto si avvicina, quanto è larga la pupilla alla fine, di quanto sta più in su del mezzo (sotto ci sono palpebra e ciglia)
const SCENA = `
float caso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rumore(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1, 0)), f.x), mix(caso(i + vec2(0, 1)), caso(i + 1.), f.x), f.y); }
float nebbia(vec2 p) { return rumore(p) * .55 + rumore(p * 2.1 + 7.) * .28 + rumore(p * 4.3 + 19.) * .17; }
vec3 occhio(vec2 q, float su, float giu) {
  const float R = .345; vec2 o = q - vec2(0., .02) - sguardo, l = q - sguardo * .55; float x = abs(q.x), r = length(o), an = atan(o.y, o.x); vec3 c = vec3(0.);
  if (r > R - .02) { // il bianco: una sfera, con le vene verso gli angoli
    c = vec3(.60, .575, .54) * max(1.08 - .92 * dot(q * vec2(.9, 1.5), q * vec2(.9, 1.5)), .12); if (x > .4) c = mix(c, vec3(.50, .16, .12), smoothstep(.030, .0, abs(nebbia(vec2(an * 6., r * 4.) + 3.) - .5)) * smoothstep(.40, .95, x) * .5); c = mix(c, vec3(.60, .30, .27), smoothstep(.80, 1., -q.x) * .8);
  }
  if (r < R + .03) { // l'iride, chiara in basso dove la luce attraversa
    float fibre = rumore(vec2(an * 23., r * 7.)) * .5 + rumore(vec2(an * 61., r * 14. + 5.)) * .5, s = clamp((r - pupilla) / (R - pupilla), 0., 1.); vec3 i = mix(vec3(.80, .52, .20), vec3(.21, .37, .33), smoothstep(.10, .62, s + (fibre - .5) * .45)) * (.34 + 1.05 * fibre) * (1. - .80 * smoothstep(.76, 1., s)) * (.62 + .75 * smoothstep(-.3, .3, o.y));
    c = mix(mix(vec3(.012, .014, .016), i, smoothstep(pupilla - .012, pupilla + .018, r + (fibre - .5) * .016)), c, smoothstep(R - .018, R + .022, r));
  }
  vec2 f = (l + .135) / vec2(.058, .072); f.x += f.y * .12; c = mix(c, vec3(.93, .97, 1.), step(max(abs(f.x), abs(f.y)), 1.) * step(.10, abs(f.x)) * step(.08, abs(f.y)) * .92 * smoothstep(.35, .8, apre)); vec2 g = (l - vec2(.16, .15)) / vec2(.10, .05); c += vec3(.10, .13, .15) * exp(-dot(g, g)); // una finestra riflessa
  return c * (smoothstep(-.03, .20, q.y - su) * .78 + .22) * (.55 + .45 * smoothstep(0., .05, giu - q.y)) * (smoothstep(1., .86, x) * .6 + .4) * mix(.25, 1., smoothstep(0., .5, apre));
}
// la palpebra di sotto: aperta, sfiora il bordo dell'iride. spessore: quanto se ne vede fra l'occhio e le ciglia
float orlo(float x) { float k = max(0., 1. - x * x); return .16 * k + .20 * apre * pow(k, .92) * (1. + .10 * x); }
float spessore(float x) { return .044 * smoothstep(1.02, .45, abs(x)) * smoothstep(.04, .55, apre); }
// le ciglia di sotto, una per una: radici irregolari, punte che si cercano a gruppi e girano verso l'alto. x: il pelo, y: la sua ombra, che si stacca dalla pelle verso la punta
vec2 ciglia(vec2 q, float e) { // e: quanto si è sotto l'orlo
  const float FITTE = 29.; vec2 r = vec2(0.); float qui = floor(q.x * (1. - 1.5 * max(0., e - .04)) * FITTE); // più si scende, più la radice sta verso il centro
  for (int j = -5; j <= 5; j++) {
    float i = qui + float(j), a = caso(vec2(i, 3.)) - .5, b = caso(vec2(i, 5.)) - .5, d = caso(vec2(i, 9.)), g = floor(i / 3.), x = (i + .5 + a * .9) / FITTE, gruppo = (g * 3. + 1. + caso(vec2(g, 2.))) / FITTE, h = .24 + .18 * caso(vec2(i, 4.)); if (abs(x) > .97 || d < .10) continue;
    float lunga = (.070 + .085 * d) * smoothstep(1., .70, abs(x)) * (1. + .18 * x) * smoothstep(.02, .40, apre), y = (q.y - orlo(x) - spessore(x) * (.98 + .30 * b)) / lunga; if (y < 0. || y > 1. - h) continue;
    float v = (1. - sqrt(1. - 4. * h * y)) / (2. * h), via = lunga * (x * .50 + a * .70), curva = lunga * (x * .80 + b * 1.1) + (gruppo - x) * .55, dx = q.x - x - via * v - curva * v * v, m = (via + 2. * curva * v) / (lunga * (1.02 - 2. * h * v)), s = inversesqrt(1. + m * m), w = .0036 * (1. - .62 * v) * (.75 + .5 * d);
    r = max(r, vec2(smoothstep(w + .0011, w - .0011, abs(dx) * s) * smoothstep(1., .90, v), smoothstep(w * 2. + .008, .0, abs(dx - .034 * v) * s) * (.60 - .45 * v)));
  }
  return r;
}
vec4 scena(vec2 p) {
  vec2 q = (p - centro) / raggio; float x = q.x, ax = abs(x), k = max(0., 1. - x * x), su = 0., giu = 0.; if (ax < 1.) { su = -mix(-.16, .345, apre) * pow(k, .80) * (1. + .10 * x); giu = orlo(x); }
  bool dentro = ax < 1. && q.y > su && q.y < giu; vec3 c;
  if (dentro) c = occhio(q, su, giu); else {
  // la palpebra e la pelle: una luce sola, dall'alto a sinistra. Copre tutto lo schermo e va nel buio piano, così ai lati non c'è un bordo
  float lontano = length(q * vec2(.72, 1.05)), fuori = max(0., ax - 1.), piega = (q.y - su + .17 + .05 * k) / .030, gonfio = (q.y - su + .085) / .055, sotto = smoothstep(-.002 - fuori * .5, .002 + fuori * .5, q.y - giu);
  float lume = (.34 + .30 * smoothstep(.5, -.9, x + q.y * .8)) * (1. - .55 * exp(-piega * piega) * smoothstep(1.15, .55, ax)) + .28 * exp(-gonfio * gonfio) * k * step(q.y, su);
  // sotto l'occhio la pelle gira: chiara appena sotto le ciglia, poi una piega che scende dall'angolo interno, poi la guancia. E rughe sottili, quasi parallele alla palpebra
  float e = q.y - giu, b = ax < 1. ? spessore(x) : 0., t = e - b, vicino = sotto * smoothstep(1.35, .70, ax); vec3 tinta = vec3(.62, .40, .30);
  if (vicino > 0.) {
    float rialzo = (t - .050) / .055, solco = (t - .115 - .11 * smoothstep(-1., .35, x)) / .030, guancia = (t - .30) / .10, r = rumore(vec2(x * 4. + e * 5., (e - .10 * x) * 40.)), r2 = rumore(vec2(x * 9. - e * 7., (e + .06 * x) * 74. + 11.));
    lume = mix(lume, lume * (1.12 - .62 * exp(-solco * solco) * smoothstep(.75, .1, x)) + .30 * exp(-rialzo * rialzo) * k + .07 * exp(-guancia * guancia), vicino); lume *= 1. - vicino * (.34 * smoothstep(.17, .0, abs(r - .5)) + .20 * smoothstep(.15, .0, abs(r2 - .5))) + vicino * .16 * smoothstep(.62, .95, r2); tinta = mix(tinta, vec3(.70, .39, .33), vicino * .65 * exp(-max(t, 0.) * 9.));
  }
  c = tinta * (.55 + .55 * nebbia(q * 9.)) * lume * (.05 + .95 * exp(-lontano * lontano * 1.55)) * mix(.50, 1., apre);
  if (ax < 1. && e > 0. && t < 0.) { // lo spessore della palpebra: rosa, umido, e in alto il filo di lacrima che prende la luce
    float v = e / b, lustro = rumore(vec2(x * 60., e * 95.)) * rumore(vec2(x * 23. + 5., e * 40.)); c = mix(vec3(.70, .47, .40) * (.63 - .27 * v) * (.75 + .5 * rumore(vec2(x * 34., e * 30.))), c, smoothstep(.45, 1., v)); c += vec3(.85, .80, .78) * smoothstep(.34, .62, lustro) * .55 * smoothstep(.95, .3, v) * exp(-(x + .18) * (x + .18) * 2.2); c *= mix(.45, 1., apre);
  }
  float angolo = (q.y - .22 * fuori) / (.012 + .03 * fuori); if (ax > .96) c *= 1. - .72 * exp(-angolo * angolo) * smoothstep(1.34, 1., ax); // la piega che continua oltre l'angolo
  if (ax < 1.03) c *= mix(1., .15, step(abs(q.y - su), .013) * smoothstep(1.03, .97, ax));
  }
  if (ax < 1.03) { // le ciglia, più corte verso gli angoli
    float alza = mix(-1., 1., smoothstep(.02, .78, apre)), d = (su - q.y) * sign(alza), giro = smoothstep(1.03, .74, ax), lungo = (.15 + .07 * x * sign(.2 + x)) * (.75 + .25 * k) * giro * abs(alza); // seguono la palpebra: chiusa puntano in giù, a metà verso chi guarda (e sembrano corte), aperta in su
    if (d > 0. && d < lungo) { float v = d / lungo, n = (x - x * .55 * d - .30 * d * v * sign(x) * step(.05, ax)) * 34., i = floor(n), w = (.40 * (1. - v) + .04) * (.6 + .5 * caso(vec2(i, 3.))); if (v < .62 + .38 * caso(vec2(i, 1.)) && abs(fract(n) - .5 + (caso(vec2(i, 2.)) - .5) * .5) < w) c *= .10; }
    float e = q.y - giu; if (e > 0. && e < .19) { vec2 z = ciglia(q, e); c *= 1. - .55 * z.y; c = mix(c, vec3(.030, .021, .017), z.x); }
    float filo = (e - .001) / .0036; c += vec3(.90, .94, .98) * exp(-filo * filo) * (.25 + .75 * smoothstep(.3, .75, rumore(vec2(x * 17., 2.)))) * smoothstep(.97, .6, ax) * smoothstep(.35, .85, apre) * .75; // il filo di lacrima
  }
  return vec4(c, 1.);
}`;
const STAMPA = `uniform float alta; out vec4 fuori; void main() { fuori = leggi(ivec2(gl_FragCoord.x, alta - gl_FragCoord.y)); }`;

const fermo = matchMedia("(prefers-reduced-motion: reduce)"), attiva = () => sezione.classList.contains("attiva"), limita = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), verso = (da, a, v, dt) => a + (da - a) * Math.exp(-v * dt), liscio = (a, b, v) => { v = limita((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const tela = document.createElement("canvas"), detto = document.createElement("p"); tela.className = "occhio"; detto.className = "detto"; for (const e of [tela, detto]) e.setAttribute("aria-hidden", "true"); // chi ascolta la pagina ha già il pensiero nell'elenco
let gl = null, m, stampa, pronta = false, giro = 0, ultimo = 0, W = 0, H = 0, meta = 0, raggio = 1, strada = 0, moto = 0, x = 0, y = 0, sopra = false, quiete = 0, vicino = 0, ritmo = 0, agita = 0, ora = 0, rapido = 7, apre = 0, sx = 0, sy = 0, pup = .1, zoom = 1;
const uniformi = "uniform vec2 centro, sguardo; uniform float raggio, apre, pupilla;", prepara = () => { m = Lettere.macchina(gl, { scena: SCENA, uniformi, luce: 1.16, fondo: .62 }); stampa = m.programma(Lettere.LEGGI + STAMPA); };
function misura() {
  const d = Math.min(2, devicePixelRatio || 1), tel = innerWidth < 700, f = d > 1.4 ? tel ? .68 : .9 : 1, a = Math.max(3, Math.round(4 * f * d)), b = Math.max(5, Math.round(6 * f * d)); W = document.documentElement.clientWidth; H = innerHeight - document.querySelector(".barra").offsetHeight;
  const C = Math.ceil(W * d / a), R = Math.ceil(H * d / b); tela.width = C * a; tela.height = R * b; tela.style.width = C * a / d + "px"; tela.style.height = R * b / d + "px"; m.misura(C, R, a, b, d); raggio = Math.min(W * (tel ? .86 : .36), H * .59); meta = innerWidth < 900 ? H * .47 : innerHeight / 2 + 6; // meta: la stessa riga su cui stanno le altre pagine
  const r = raggio * ZOOM; detto.style.top = meta + r * (.05 - SU) + "px"; detto.style.width = Math.min(300, r * PUPILLA * 1.86) + "px"; if (!sopra) { x = W / 2; y = H / 2; }
}
function disegna() { m.scrivi({ centro: [W / 2, meta - raggio * zoom * SU], sguardo: [sx, sy], raggio: raggio * zoom, apre, pupilla: pup }); gl.viewport(0, 0, tela.width, tela.height); m.usa(stampa, { ...m.pronte(0), alta: tela.height }); }
const sveglia = () => { if (!giro && pronta && m.celle && attiva() && !gl.isContextLost()) giro = requestAnimationFrame(passo); };
function passo(ms) {
  giro = 0; if (!attiva()) return; const subito = fermo.matches, dt = subito ? 9 : ultimo ? Math.min(.07, (ms - ultimo) / 1000) : .016, adesso = performance.now(); ultimo = ms; agita = agita * Math.exp((ora - adesso) / 250) + strada; ora = adesso; const spavento = agita > TREMITO;
  if (subito) quiete = vicino = 1; else {
    if (spavento) { quiete = limita(quiete - strada / PAURA); vicino = limita(vicino - strada / PAURA * 1.2); ritmo = 0; moto = adesso; }
    ritmo = verso(ritmo, adesso - moto > ATTESA * 1000 ? 1 : 0, 5, dt); quiete = limita(quiete + ritmo * dt / APRE); vicino = limita(vicino + ritmo * dt / AVVICINA * liscio(.3, .9, quiete)); // ritmo: parte piano, mai di colpo
  } strada = 0; rapido = verso(rapido, spavento ? 22 : 7, 14, dt);
  const cx = W / 2, cy = meta, g = 1 - liscio(.1, .7, vicino); apre = verso(apre, liscio(0, 1, quiete), rapido, dt); // prima segue il mouse, poi guarda chi guarda
  sx = verso(sx, limita((x - cx) / W * .75, -.30, .30) * g, 6, dt); sy = verso(sy, limita((y - cy) / H * .30, -.11, .11) * g, 6, dt); pup = verso(pup, .115 + (PUPILLA - .115) * liscio(.05, .9, vicino) + .03 * (1 - apre), 3, dt); zoom = verso(zoom, 1 + (ZOOM - 1) * liscio(0, 1, vicino), 3, dt);
  detto.style.opacity = liscio(.55, .98, vicino) * apre; disegna(); if (!subito && (vicino < 1 || ZOOM - zoom > .002)) sveglia(); else ultimo = 0;
}
const muovi = e => { if (!attiva()) return; if (sopra) strada += Math.hypot(e.clientX - x, e.clientY - y); x = e.clientX; y = e.clientY; sopra = true; sveglia(); };
addEventListener("pointermove", muovi); addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { sopra = false; if (attiva()) strada += PAURA; } muovi(e); }); addEventListener("wheel", e => { if (!attiva()) return; strada += Math.min(120, Math.abs(e.deltaY)); sveglia(); }, { passive: true });
async function apri() { // la scheda video si usa solo da quando si apre
  sezione.classList.remove("desta"); if (!attiva()) { ultimo = 0; return; } sezione.classList.add("viva"); await Promise.all(["700", "400"].map(p => document.fonts.load(p + ' 16px "JetBrains Mono"'))); if (!attiva()) return;
  if (!gl) { gl = Lettere.apri(tela, { alpha: false, antialias: false }); if (!gl) { sezione.classList.remove("viva"); return removeEventListener("cambiosezione", apri); } prepara(); sezione.prepend(tela); sezione.append(detto); pronta = true; }
  await m.attendi(); if (!attiva()) return; misura(); detto.textContent = sezione.querySelector(".pensieri li:not([hidden])").textContent.trim(); quiete = vicino = ritmo = agita = apre = strada = sx = sy = 0; zoom = 1; pup = .145; rapido = 7; detto.style.opacity = 0;
  disegna(); sezione.classList.add("desta"); moto = ora = performance.now(); ultimo = 0; sveglia(); // si mostra solo quando il primo disegno, il più lento, è già fatto
}
tela.addEventListener("webglcontextlost", e => e.preventDefault()); tela.addEventListener("webglcontextrestored", () => { prepara(); apri(); });
addEventListener("cambiosezione", apri); let attesa = 0; addEventListener("resize", () => { clearTimeout(attesa); attesa = setTimeout(() => { if (pronta && attiva()) { misura(); sveglia(); } }, 140); }); apri();
})();
