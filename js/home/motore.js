// Il motore della home: prende una scena dipinta (i sei quadri di img/home/) e la riscrive in lettere, in tempo reale.
// Tre passaggi sulla scheda video (WebGL2, nessuna libreria):
//   1. scena   la pittura, con 4x8 punti per ogni lettera
//   2. celle   per ogni casella la lettera la cui forma somiglia di più a quei punti, e due colori: l'inchiostro e quello che sta dietro
//   3. stampa  le lettere vere, disegnate a misura di pixel (Parole.stampa)
window.Motore = (() => {
const ORDINE = ["whoami", "projects", "people", "tools", "now", "library"];
const DIM = [[72, 72], [111.5, 1186 / 12], [75.57, 117.83], [113, 40], [85.83, 114.33], [136.6, 86.3]]; // quanto sono grandi, in em
const PX = [[800, 800], [1338, 1186], [869, 1355], [1130, 400], [1030, 1372], [1366, 863]], FL = 1376, FH = 1392, ML = 344, MH = 348;
const LARGHI = PX.map(([w]) => w); LARGHI[2] = 1220; // people.webp è più larga del quadro: a destra c'è il telo da solo, spostato di TELO pixel
const TELO = 339;
const PALPEBRA = "vec4(.87, .72, .61, 1.)", RIGA = "vec4(.13, .08, .10, 1.)"; // la palpebra degli occhi sulle mani, e la sua riga
const { SX, SY, SEGNI, COL, FILE, TESTA, PIENO, misuraLettere, atlante, CELLE } = window.Lettere; // js/lettere.js
const qui = new URL("../../img/home/", document.currentScript.src).href;

const META = Math.min(screen.width, screen.height) < 600 ? 2 : 1; // sul telefono i quadri servono a metà grandezza: si scaricano già così (img/home/*-tel.webp)
const carica = async nome => { const im = new Image(); im.src = `${qui}${nome}.webp`; await im.decode(); return im; };
let promessa = null;
const fonti = () => promessa = promessa || Promise.all([document.fonts.load('700 24px "JetBrains Mono"'), ...ORDINE.map(n => carica(META > 1 ? n + "-tel" : n)), carica("forme")]).then(([, ...f]) => f);

const v2 = l => `vec2[6](${l.map(([a, b]) => `vec2(${a.toFixed(5)},${b.toFixed(5)})`).join(",")})`;
// Quello che ogni scena può usare: quadro(i, e, em) dà il colore del quadro i nel punto e (in em), già con il suo gesto.
const LIBRERIA = `
uniform sampler2DArray quadri, forme;
uniform vec4 gesti[6];   // secondi da quando lo guardi, quanto (0-1), puntatore x e y (-1..1)
uniform vec2 schermo, passo;
const float TELO = ${TELO}., FL = ${FL}., FH = ${FH}.;
const vec2 DIM[6] = ${v2(DIM)}, USA[6] = ${v2(PX.map(([w, h]) => [w / FL, h / FH]))};
const float PXEM[6] = float[6](${PX.map(([w], i) => (w / DIM[i][0]).toFixed(3)).join(",")});
float caso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rumore(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(caso(i), caso(i + vec2(1, 0)), f.x), mix(caso(i + vec2(0, 1)), caso(i + 1.), f.x), f.y); }
vec2 ruota(vec2 p, vec2 c, float a) { float s = sin(a), k = cos(a); p -= c; return c + vec2(k * p.x + s * p.y, -s * p.x + k * p.y); }  // dove stava prima di girare
vec3 tieni(vec3 c) { float M = max(c.r, max(c.g, c.b)); return M > 1. ? mix(c / M, vec3(1., .97, .88), min(.7, (M - 1.) * .45)) : c; }  // troppa luce schiarisce, non cambia tinta
bool dentro(int i, vec2 e) { return e.x >= 0. && e.y >= 0. && e.x <= DIM[i].x && e.y <= DIM[i].y; }
float livello(int i, float em) { return max(0., log2(PXEM[i] * max(passo.x, passo.y) / max(em, .01)) - .25); }
vec4 cruda(int i, vec2 e, float lod) { return dentro(i, e) ? textureLod(quadri, vec3(e / DIM[i] * USA[i], float(i)), lod) : vec4(0); }
vec4 telo(vec2 e, float lod) { return e.x > 49.6 && e.x < DIM[2].x && e.y > 11.3 && e.y < 93. ? textureLod(quadri, vec3((e * PXEM[2] + vec2(TELO, 0.)) / vec2(FL, FH), 2.), lod) : vec4(0); }  // il telo di people, accanto alla ragazza nella stessa immagine
vec3 forma(int i, vec2 e) { return textureLod(forme, vec3(clamp(e / DIM[i], 0., 1.) * USA[i], float(i)), 0.).rgb; }  // profondità, maschera, seconda maschera
float spegni(vec2 e, float y0, float y1, float x, float l) { float d = (e.x - x) / l; return smoothstep(y1, y0, e.y + d * d * (y1 - y0) * .5); }  // in basso il quadro finisce nel buio, prima ai lati: whoami e projects ce l'hanno già nella loro immagine
float quanto(float s, float T) { return max(0., 1. - abs(mod(s, T) - .21) / .17); }
// i due occhi sulle mani del ritratto: guardano il puntatore e sbattono
vec4 occhioMano(vec4 c, vec2 e, vec2 o, vec2 r, vec2 ax, vec4 g, float lod) {
  vec2 d = e - o, ay = vec2(-ax.y, ax.x); ay *= sign(ay.y); vec2 q = vec2(dot(d, ax), dot(d, ay)); float k = dot(q / r, q / r);
  if (k > 1.25 || g.y <= 0.) return c;
  if (k < 1.) { vec2 via = vec2(g.z * 1.5, g.w * .9) * (r.x / 4.36) * g.y * (1. - k * k); c = cruda(0, e - via, lod); }
  float f = quanto(g.x, 3.7) * g.y; if (f <= 0.) return c; float orlo = -r.y + 2. * r.y * f;
  if (k < 1. && q.y < orlo) c = ${PALPEBRA};
  return mix(c, ${RIGA}, smoothstep(.42, .16, abs(q.y - orlo)) * step(k, 1.08));
}
vec4 iride(vec4 c, vec2 e, vec4 g) { // l'occhio di Redon: guarda verso l'infinito, poi guarda te
  vec2 o = vec2(44.9, 37.8), r = vec2(21.6, 20.5), q = (e - o) / r; float k = length(q); if (k > 1.) return c;
  vec2 riposo = vec2(-.03, -.44), dove = mix(riposo, vec2(g.z * .46, g.w * .44), g.y), d = q - dove;
  vec2 n = normalize(dove + 1e-4); float fuga = sqrt(max(.2, 1. - dot(dove, dove) * .8)); float u = dot(d, n) / fuga, v = dot(d, vec2(-n.y, n.x)), R = .565, w = length(vec2(u, v)) / R;
  if (w < 1.) {
    float a = atan(v, u), fibre = rumore(vec2(a * 9., w * 3.)) * .6 + rumore(vec2(a * 23., w * 5.)) * .4, pup = .40 + .05 * g.y;
    vec3 col = mix(vec3(1., .50, .16), vec3(.93, .27, .13), smoothstep(.42, .95, w)); col *= .72 + .55 * fibre;
    col = mix(col, vec3(1., .74, .34), smoothstep(.16, .0, abs(w - pup - .12)) * .55);
    col = mix(col, vec3(.34, .07, .12), smoothstep(.84, 1., w) * .85);
    col = mix(vec3(.30, .06, .17), col, smoothstep(pup - .03, pup + .03, w)); col = mix(col, vec3(.12, .03, .09), smoothstep(pup, .0, w) * .8);
    c = mix(c, vec4(col, 1.), smoothstep(1., .955, w));
  }
  vec2 l = q - dove * .75 - vec2(.17, -.13); c = mix(c, vec4(1., .985, .90, 1.), smoothstep(.115, .085, length(l * vec2(1., 1.15))) * step(w, 1.02));
  float ombra = smoothstep(-1.02, -.45, q.y + q.x * q.x * .18); c.rgb *= mix(.42, 1., ombra); c.rgb *= mix(.55, 1., smoothstep(1., .86, k));
  return c;
}
vec4 quadro(int i, vec2 e, float em) {
  float lod = livello(i, em); vec4 g = gesti[i], c; float s = g.x, k = g.y;
  if (i == 0) { c = cruda(0, e, lod); c = occhioMano(c, e, vec2(33.496, 25.861), vec2(4.36, 3.0), vec2(.944, -.329), g, lod); return occhioMano(c, e, vec2(34.112, 56.822), vec2(2.7, 2.12), vec2(.875, .484), vec4(s - .12, g.yzw), lod); }
  if (i == 1) { // la torre: si fa sera, e le finestre si accendono una alla volta
    c = cruda(1, e, lod); if (k <= 0.) return c; float f = smoothstep(.34, .72, forma(1, e).g), q = caso(floor(e / vec2(2.4, 3.4))), su = smoothstep(q * 2.4 + .2, q * 2.4 + .5, s) * k * (.82 + .18 * sin(s * 3. + q * 40.));
    c.rgb = c.rgb * (1. - .50 * k) + vec3(1., .70, .26) * f * su * c.a * 1.25; return c;
  }
  if (i == 2) {
    // Il telo sta in uno strato suo e passa davanti alla schiena. È appeso al nodo: ogni suo punto gira attorno a lì, quindi non si allunga e la punta si alza un po'.
    // L'onda parte dal nodo e arriva alla punta in ritardo; il vento soffia sempre verso la spalla, così il telo non esce mai dal limite di destra.
    vec2 nodo = vec2(52.3, 14.); float r = length(e - nodo), giu = smoothstep(3., 46., r), a = 0., luce = 0.; c = cruda(2, e, lod) * spegni(e, 88., 117., 38., 38.);
    if (k > 0.) { float raffica = .125 + .055 * sin(s * 1.25 - 1.3) + .02 * sin(s * 2.3 - r * .035), onda = s * 5.2 - r * .15; a = k * giu * (raffica + .016 * sin(onda)); luce = k * giu * .09 * cos(onda + e.x * .12); }
    vec4 t = telo(ruota(e, nodo, a), lod); c.rgb *= 1. - .5 * min(1., a * 9.) * telo(ruota(e + vec2(.9, -1.2), nodo, a), lod + 3.).a; t.rgb *= 1. + luce;
    return t + c * (1. - t.a);
  }
  if (i == 3) { // le due mani: lontane quando non le guardi, si toccano quando le guardi
    float v = 1.9 - 2.95 * k; vec2 a = e + vec2(v, .35 * k), b = e - vec2(v, .35 * k);
    c = a.x < 53.75 ? cruda(3, a, lod) : vec4(0); if (b.x > 53.75) c += cruda(3, b, lod);
    float d = length((e - vec2(53.75, 19.8)) * vec2(1., 1.1)), l = k * k * k * exp(-d * d / 5.) * (.55 + .45 * exp(-s * 1.2)); c.rgb += vec3(1., .86, .55) * l; c.a = min(1., c.a + l);
    return c;
  }
  if (i == 4) { c = cruda(4, e, lod); return c.a > .5 ? iride(c, e, g) : c; }
  float buio = spegni(e, 62., 86., 78., 66.);
  if (k > 0.) { // san Girolamo scrive: la mano va e torna, la testa la segue
    float u = mod(s, 2.6) / 2.6, x = u < .6 ? u / .6 : (1. - u) / .4, su = u < .6 ? .5 * abs(sin(u * 26.)) : 1.6 * sin((u - .6) / .4 * 3.14159); vec3 f = forma(5, e);
    vec2 p = ruota(e, vec2(38.4, 28.8), .035 * abs(sin(u * 26.))) - vec2(4.6 * x - 1.5, -su); vec2 t = ruota(e, vec2(94., 24.), -.05 * x);
    e += (p - e) * f.g * k + (t - e) * f.b * k;
  }
  return cruda(5, e, lod) * buio;
}
`;
// Una tela che si riscrive in lettere. scena: codice GLSL con vec4 scena(vec2 p), p in px dall'angolo in alto a sinistra; colore moltiplicato per la trasparenza.
async function crea(tela, { scena, uniformi = "", fondo = .52, forma = 1, luce = 1.04, densita = [.13, .40] }) {
  const gl = window.Lettere.apri(tela, { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" }); if (!gl) { document.querySelector("#home")?.classList.add("semplice"); return null; }
  const { programma: nuovo, attendi } = window.Lettere.programmi(gl), programma = (vert, frag) => nuovo(frag, vert);
  const corpo = `${TESTA}${LIBRERIA}\n${uniformi}\nout vec4 fuori;\n${scena}\nvoid main() { fuori = clamp(scena(gl_FragCoord.xy * passo), 0., 1.); }`;
  const P1 = programma(PIENO, corpo), P2 = programma(PIENO, CELLE), vuoto = gl.createVertexArray();
  const immagini = await fonti(); // intanto la scheda video prepara i programmi
  const F = { [gl.FLOAT]: "uniform1fv", [gl.FLOAT_VEC2]: "uniform2fv", [gl.FLOAT_VEC3]: "uniform3fv", [gl.FLOAT_VEC4]: "uniform4fv", [gl.INT]: "uniform1iv", [gl.INT_VEC2]: "uniform2iv", [gl.INT_VEC4]: "uniform4iv" };
  const metti = (P, valori) => { for (const n in valori) { const u = P.U[n]; if (!u) continue; const v = valori[n]; gl[F[u[1]] || "uniform1iv"](u[0], typeof v === "number" ? [v] : v); } };
  const lega = (unita, bersaglio, t) => { gl.activeTexture(gl.TEXTURE0 + unita); gl.bindTexture(bersaglio, t); };
  const regole = (b, min, mag = min) => { gl.texParameteri(b, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(b, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(b, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(b, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };

  // i sei quadri: una pila di sei fogli uguali (sul telefono a metà grandezza)
  const A = gl.TEXTURE_2D_ARRAY, tq = gl.createTexture(), tf = gl.createTexture();
  lega(0, A, tq); gl.texStorage3D(A, 5, gl.RGBA8, FL / META, FH / META, 6); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); const tmp = document.createElement("canvas");
  for (let i = 0; i < 6; i++) gl.texSubImage3D(A, 0, 0, 0, i, Math.floor(LARGHI[i] / META), Math.floor(PX[i][1] / META), 1, gl.RGBA, gl.UNSIGNED_BYTE, immagini[i]);
  gl.generateMipmap(A); regole(A, gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  { // profondità e maschere arrivano in un foglio grigio solo: qui diventano i tre canali di una texture
    tmp.width = ML * 6; tmp.height = MH * 3; const c = tmp.getContext("2d", { willReadFrequently: true }); c.drawImage(immagini[6], 0, 0); const d = c.getImageData(0, 0, ML * 6, MH * 3).data, px = new Uint8Array(ML * MH * 6 * 4);
    for (let i = 0, o = 0; i < 6; i++) for (let y = 0; y < MH; y++) for (let x = 0; x < ML; x++, o += 4) for (let r = 0; r < 3; r++) px[o + r] = d[((r * MH + y) * ML * 6 + i * ML + x) * 4];
    lega(1, A, tf); gl.texStorage3D(A, 1, gl.RGBA8, ML, MH, 6); gl.texSubImage3D(A, 0, 0, 0, 0, ML, MH, 6, gl.RGBA, gl.UNSIGNED_BYTE, px); regole(A, gl.LINEAR);
  }
  const T = gl.TEXTURE_2D, ts = gl.createTexture(), ta = gl.createTexture(); lega(2, T, ts); gl.texImage2D(T, 0, gl.RGBA8, SY + 2, SEGNI, 0, gl.RGBA, gl.UNSIGNED_BYTE, misuraLettere()); regole(T, gl.NEAREST);

  const m = { gl, tela, programma, attendi, metti, lega, regole, C: 0, R: 0, cw: 4, ch: 6, W: 0, H: 0, dpr: 1 };

  const foglio = (w, h, filtro) => { const t = gl.createTexture(); lega(7, T, t); gl.texStorage2D(T, 1, gl.RGBA8, w, h); regole(T, filtro); return t; };
  const cornice = (...tt) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); tt.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, T, t, 0)); gl.drawBuffers(tt.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; };
  m.griglia = (C = m.C, R = m.R) => { const t = [0, 1, 2].map(() => foglio(C, R, gl.NEAREST)); return { t, f: cornice(...t), C, R }; }; // un posto dove tenere un quadro già scritto in lettere
  m.butta = g => { if (!g) return; g.t.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(g.f); };
  // w e h in px della pagina. La casella è sempre un numero intero di pixel veri: così le lettere restano nitide.
  m.misura = (w, h) => {
    // sugli schermi con pixel più fitti le lettere possono essere più piccole e restare nitide: più lettere, più dettaglio
    const d = m.dpr = Math.min(3, window.devicePixelRatio || 1), [cw, ch] = innerWidth < 600 && d > 1.4 ? [2.67, 4] : d > 1.4 ? [3.5, 5.5] : [4, 6], a = Math.max(3, Math.round(cw * d)), b = Math.max(5, Math.round(ch * d)), C = Math.ceil(w * d / a - .001), R = Math.ceil(h * d / b - .001);
    if (C === m.C && R === m.R && a === m.a && b === m.b) return false;
    if (a !== m.a || b !== m.b) { lega(3, T, ta); gl.texImage2D(T, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, atlante(a, b)); regole(T, gl.LINEAR); }
    Object.assign(m, { a, b, C, R, cw: a / d, ch: b / d, W: C * a / d, H: R * b / d }); tela.width = C * a; tela.height = R * b; tela.style.width = m.W + "px"; tela.style.height = m.H + "px";
    if (m.ts) { gl.deleteTexture(m.ts); gl.deleteFramebuffer(m.fs); m.butta(m.celle); } m.ts = foglio(C * SX, R * SY, gl.NEAREST); m.fs = cornice(m.ts); m.celle = m.griglia(); return true;
  };
  const tri = () => { gl.bindVertexArray(vuoto); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  // la scena diventa una griglia di lettere (dentro m.celle, o in un'altra)
  m.scrivi = (valori, dove = m.celle) => {
    gl.disable(gl.BLEND); lega(0, A, tq); lega(1, A, tf); gl.useProgram(P1.p); gl.bindFramebuffer(gl.FRAMEBUFFER, m.fs); gl.viewport(0, 0, dove.C * SX, dove.R * SY);
    metti(P1, { quadri: 0, forme: 1, schermo: [m.W, m.H], passo: [m.W / dove.C / SX, m.H / dove.R / SY], ...valori }); tri();
    gl.useProgram(P2.p); gl.bindFramebuffer(gl.FRAMEBUFFER, dove.f); gl.viewport(0, 0, dove.C, dove.R); lega(4, T, m.ts); lega(2, T, ts); metti(P2, { scena: 4, segni: 2, fondo, forzaForma: forma, luce, densita }); tri();
  };
  m.pulisci = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.width, tela.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
  // la stampa: frag riceve i tre fogli delle caselle (davanti, dietro, lettera), l'atlante e i suoi uniformi
  m.passata = frag => { const P = programma(PIENO, TESTA + frag); return valori => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.width, tela.height); gl.useProgram(P.p); m.celle.t.forEach((t, i) => lega(4 + i, T, t)); lega(3, T, ta);
    metti(P, { davanti: 4, dietro: 5, lettera: 6, atlante: 3, casella: [m.a, m.b], alta: tela.height, dpr: m.dpr, schermo: [m.W, m.H], ...valori }); tri();
  }; };
  // uno sciame: ogni lettera è un rettangolo suo, che va dove dice il codice. campi: { nome: quanti numeri } letti da un elenco di numeri.
  // il codice riempie pos (centro, px), grande, giro, segno e cd e cb (colore davanti e dietro)
  m.sciame = (campi, codice, uniformi = "") => {
    const nomi = Object.keys(campi), passo = nomi.reduce((s, n) => s + campi[n], 0), tipo = n => ["", "float", "vec2", "vec3", "vec4"][n];
    const P = programma(`${TESTA}${nomi.map((n, i) => `layout(location=${i}) in ${tipo(campi[n])} ${n};`).join("\n")}
uniform vec2 schermo, casella; ${uniformi}
out vec4 vd, vb; out vec2 vl; flat out float vs;
void main() {
  vec2 pos = vec2(-99.); float grande = 1., giro = 0., segno = 0.; vec4 cd = vec4(0), cb = vec4(0);
  { ${codice} }
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1); vl = k * casella; vec2 d = (k - .5) * casella * grande; float s = sin(giro), c = cos(giro); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
  vd = cd; vb = cb; vs = segno; vec2 p = pos + d; gl_Position = cd.a < .004 && cb.a < .004 ? vec4(2., 2., 2., 1.) : vec4(p.x / schermo.x * 2. - 1., 1. - p.y / schermo.y * 2., 0., 1.);
}`, `${TESTA}in vec4 vd, vb; in vec2 vl; flat in float vs; uniform sampler2D atlante; uniform float dpr; uniform vec2 casella; out vec4 fuori;
void main() { ivec2 n = textureSize(atlante, 0); vec2 cel = vec2(n) / vec2(${COL}., ${FILE}.); int s = int(vs + .5); vec2 l = clamp(vl / casella * cel, vec2(.5), cel - .5); float c = textureLod(atlante, (vec2(s % ${COL}, s / ${COL}) * cel + l) / vec2(n), 0.).r; fuori = mix(vb, vd, c); if (fuori.a < .02) discard; }`);
    const va = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, buf); let da = 0;
    nomi.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, campi[n], gl.FLOAT, false, passo * 4, da * 4); gl.vertexAttribDivisor(i, 1); da += campi[n]; }); gl.bindVertexArray(null);
    return { passo, carica(dati) { gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, dati, gl.DYNAMIC_DRAW); }, disegna(n, valori) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.width, tela.height); gl.useProgram(P.p); gl.bindVertexArray(va); lega(3, T, ta); metti(P, { atlante: 3, schermo: [m.W, m.H], casella: [m.cw, m.ch], dpr: m.dpr, ...valori });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    } };
  };
  // le lettere di una griglia, lette una volta sola: servono a chi le fa volare
  m.leggi = g => { const n = g.C * g.R * 4, [f, b, l] = [0, 1, 2].map(i => { const px = new Uint8Array(n); gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, g.C, g.R, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; }); return { davanti: f, dietro: b, lettera: l, C: g.C, R: g.R }; };
  return m;
}

// I gesti dei sei quadri: k sale mentre lo guardi e torna giù quando smetti. passo() dice se c'è ancora qualcosa che si muove.
// Parte e si ferma piano, come una molla che non rimbalza.
function gesti() {
  const g = ORDINE.map(() => ({ k: 0, v: 0, da: 0, s: 0, px: 0, py: 0 })), dati = new Float32Array(24);
  return { dati, azzera() { g.forEach(o => { o.k = o.v = o.da = 0; }); }, passo(dt, adesso, chi, punta) {
    let vivo = false;
    g.forEach((o, i) => {
      const si = chi === i, w = i === 3 ? 4 : 5.5, m = si ? 1 : 0, x = o.k - m, c = o.v + w * x, e = Math.exp(-w * dt); if (si && !o.da) o.da = adesso; o.s = o.da ? (adesso - o.da) / 1000 : 0;
      o.k = m + (x + c * dt) * e; o.v = (o.v - w * c * dt) * e; if (!si && o.k < .004) { o.k = o.v = 0; o.da = 0; }
      if (si) { const p = punta(i), f = 1 - Math.exp(-dt * 6), l = v => Math.max(-1, Math.min(1, v)); o.px += (l(p[0]) - o.px) * f; o.py += (l(p[1]) - o.py) * f; }
      if (o.k) vivo = true; dati.set([o.s, o.k, o.px, o.py], i * 4);
    }); return vivo;
  } };
}
return { ORDINE, DIM, crea, gesti };
})();
