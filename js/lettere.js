// Le lettere: come si riscrive una pittura in lettere, in tempo reale. Lo usano i quadri della home (js/home/motore.js) e people.
//   1. scena   la pittura, con 4x8 punti per ogni lettera
//   2. celle   per ogni casella la lettera la cui forma somiglia di più a quei punti, e due colori: l'inchiostro e quello che sta dietro
//   3. stampa  le lettere vere, disegnate a misura di pixel
window.Lettere = (() => {
const SX = 4, SY = 8, SEGNI = 95, COL = 16, FILE = 6;
const TESTA = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2D;
`;
const PIENO = `${TESTA}void main() { gl_Position = vec4(vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.), 0., 1.); }`;
const CELLE = `${TESTA}
uniform sampler2D scena, segni; uniform float fondo, forzaForma, luce; uniform vec2 densita; uniform ivec2 salto;
layout(location=0) out vec4 davanti; layout(location=1) out vec4 dietro; layout(location=2) out vec4 lettera;
float caso(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy), o = q * ivec2(${SX}, ${SY}); vec4 l[${SY}], S[${SX * SY}]; float m = 0., v = 0., al = 0.;
  for (int r = 0; r < ${SY}; r++) for (int c = 0; c < ${SX}; c++) { vec4 t = texelFetch(scena, o + ivec2(c, r), 0); S[r * ${SX} + c] = t; float y = dot(t.rgb, vec3(.299, .587, .114)); l[r][c] = y; m += y; al += t.a; }
  if (al < .6) { davanti = dietro = lettera = vec4(0); return; }
  m /= ${SX * SY}.; for (int r = 0; r < ${SY}; r++) { vec4 d = l[r] - m; l[r] = d; v += dot(d, d); } float dev = sqrt(v / ${SX * SY}.);
  float vuole = mix(densita.x, densita.y, pow(clamp(m, 0., 1.), .75)) + (caso(vec2(q + salto)) - .5) * .07, peso = smoothstep(.025, .15, dev / (m + .15)) * forzaForma, meglio = -1e9; int k = 0, qui = int(texelFetch(segni, ivec2(${SY + 1}, int(clamp(vuole, 0., .6) / .6 * ${SEGNI - 1}.)), 0).r * 255. + .5);
  for (int j = max(1, qui - 17); j < min(${SEGNI}, qui + 18); j++) {
    vec4 st = texelFetch(segni, ivec2(${SY}, j), 0); float s = 0.; for (int r = 0; r < ${SY}; r++) s += dot(l[r], texelFetch(segni, ivec2(r, j), 0));
    float punti = peso * s / (${SX * SY}. * max(dev, .004) * max(st.g * .5, .02)) - abs(st.r - vuole) * 5.; if (punti > meglio) { meglio = punti; k = j; }
  }
  vec4 a = vec4(0), b = vec4(0); float wa = 0., wb = 0.;
  for (int r = 0; r < ${SY}; r++) { vec4 g = texelFetch(segni, ivec2(r, k), 0); for (int c = 0; c < ${SX}; c++) { float w = g[c]; vec4 t = S[r * ${SX} + c]; a += t * w; wa += w; b += t * (1. - w); wb += 1. - w; } }
  a /= max(wa, .01); b /= max(wb, .01); vec4 st = texelFetch(segni, ivec2(${SY}, k), 0); float cop = max(st.r, .05);
  vec3 f = a.rgb * min((1. - fondo * (1. - cop)) / cop, 2.1) * luce; float M = max(f.r, max(f.g, f.b)); if (M > 1.) f = mix(f / M, vec3(1.), min(.55, (M - 1.) * .32));
  davanti = vec4(min(f, vec3(1.)), min(1., a.a * 1.15)); dietro = vec4(b.rgb * fondo * luce, b.a); lettera = vec4(st.b, cop, m, 1.);
}`;
// Le 95 lettere della tastiera, dalla più vuota alla più piena, con quanto inchiostro mettono in ognuno dei 4x8 punti.
let alfabeto = null;
function misuraLettere() {
  if (alfabeto) return alfabeto;
  const w = 32, h = 48, t = atlante(w, h), d = t.getContext("2d").getImageData(0, 0, t.width, t.height).data, L = [];
  for (let i = 0; i < SEGNI; i++) {
    const g = new Float32Array(SX * SY); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) g[(y / (h / SY) | 0) * SX + (x / (w / SX) | 0)] += d[(((i / COL | 0) * h + y) * t.width + i % COL * w + x) * 4] / 255 / (w * h / SX / SY);
    const m = g.reduce((a, b) => a + b) / g.length, s = Math.sqrt(g.reduce((a, b) => a + (b - m) ** 2, 0) / g.length); L.push({ i, g, m, s });
  }
  L.sort((a, b) => a.m - b.m); const px = new Uint8Array((SY + 2) * SEGNI * 4);
  L.forEach((o, j) => { const da = j * (SY + 2) * 4; o.g.forEach((v, k) => { px[da + k] = Math.round(v * 255); }); px[da + SY * 4] = Math.round(o.m * 255); px[da + SY * 4 + 1] = Math.round(Math.min(1, o.s * 2) * 255); px[da + SY * 4 + 2] = o.i;
    const vuole = j / (SEGNI - 1) * .6; let k = L.findIndex(q => q.m >= vuole); if (k < 0) k = SEGNI - 1; px[da + (SY + 1) * 4] = k; });
  return alfabeto = px;
}
function atlante(w, h, corpo = w / .6, riga = h * .5 + corpo * .33) { // tutte le lettere, bianche su nero, in caselle di w x h pixel
  const t = document.createElement("canvas"); t.width = w * COL; t.height = h * FILE; const c = t.getContext("2d", { willReadFrequently: true });
  c.fillStyle = "#000"; c.fillRect(0, 0, t.width, t.height); c.fillStyle = "#fff"; c.font = `700 ${corpo}px "JetBrains Mono"`; c.textBaseline = "alphabetic"; c.textAlign = "center";
  for (let i = 0; i < SEGNI; i++) { const x = i % COL * w, y = (i / COL | 0) * h; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillText(String.fromCharCode(32 + i), x + w / 2, y + riga); c.restore(); }
  return t;
}

// I programmi per la scheda video. Si mandano a compilare tutti insieme e si guarda com'è andata solo quando servono: attendi() aspetta che siano pronti senza bloccare la pagina.
function programmi(gl) {
  const insieme = gl.getExtension("KHR_parallel_shader_compile"); let corso = [];
  const programma = (frag, vert = PIENO) => {
    const p = gl.createProgram(), pezzi = [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag.startsWith("#version") ? frag : TESTA + frag]].map(([tipo, testo]) => { const s = gl.createShader(tipo); gl.shaderSource(s, testo); gl.compileShader(s); gl.attachShader(p, s); return s; }); gl.linkProgram(p); corso.push(p); let U = null;
    return { p, get U() { if (U) return U; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error([...pezzi.map(s => gl.getShaderInfoLog(s)), gl.getProgramInfoLog(p)].join(" ")); // U: dove stanno i valori da passare, per nome
      U = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); U[a.name.replace("[0]", "")] = [gl.getUniformLocation(p, a.name), a.type]; } return U; } };
  };
  const attendi = async () => { while (insieme && !gl.isContextLost() && corso.some(p => !gl.getProgramParameter(p, insieme.COMPLETION_STATUS_KHR))) await new Promise(r => setTimeout(r, 12)); corso = []; };
  return { programma, attendi };
}

// Una macchina da scrivere dentro un contesto WebGL2 già aperto. scena: codice GLSL con vec4 scena(vec2 p), p in px dall'angolo in alto a sinistra; colore moltiplicato per la trasparenza.
function macchina(gl, { scena, uniformi = "", fondo = .52, forma = 1, luce = 1.04, densita = [.13, .40] }) {
  const T = gl.TEXTURE_2D, { programma, attendi } = programmi(gl);
  const F = { [gl.FLOAT]: "uniform1fv", [gl.FLOAT_VEC2]: "uniform2fv", [gl.FLOAT_VEC3]: "uniform3fv", [gl.FLOAT_VEC4]: "uniform4fv", [gl.INT]: "uniform1iv", [gl.INT_VEC2]: "uniform2iv" }, usati = [];
  const lega = (unita, t) => { gl.activeTexture(gl.TEXTURE0 + unita); gl.bindTexture(T, t); }, regole = (min, mag = min) => { for (const [k, v] of [["MIN_FILTER", min], ["MAG_FILTER", mag], ["WRAP_S", gl.CLAMP_TO_EDGE], ["WRAP_T", gl.CLAMP_TO_EDGE]]) gl.texParameteri(T, gl["TEXTURE_" + k], v); };
  const usa = (P, valori) => { gl.useProgram(P.p); for (const n in valori) { const u = P.U[n], v = valori[n]; if (u) gl[F[u[1]] || "uniform1iv"](u[0], typeof v === "number" ? [v] : v); } gl.bindVertexArray(vuoto); gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const vuoto = gl.createVertexArray(), P1 = programma(`${uniformi}\nuniform vec2 schermo, passo; out vec4 fuori;\n${scena}\nvoid main() { fuori = clamp(scena(gl_FragCoord.xy * passo), 0., 1.); }`), P2 = programma(CELLE.replace(TESTA, "")), ts = gl.createTexture(), ta = gl.createTexture(), m = { gl, programma, attendi, usa, lega, regole, C: 0, R: 0 };
  lega(0, ts); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(T, 0, gl.RGBA8, SY + 2, SEGNI, 0, gl.RGBA, gl.UNSIGNED_BYTE, misuraLettere()); regole(gl.NEAREST);
  const foglio = (w, h) => { const t = gl.createTexture(); lega(0, t); gl.texStorage2D(T, 1, gl.RGBA8, w, h); regole(gl.NEAREST); usati.push(() => gl.deleteTexture(t)); return t; };
  const cornice = (...tt) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); tt.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, T, t, 0)); gl.drawBuffers(tt.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); usati.push(() => gl.deleteFramebuffer(f)); return f; };
  // un'immagine da usare nella scena: im può essere una foto o un canvas, già pronti
  m.immagine = im => { const t = gl.createTexture(); lega(0, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(T, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(T); regole(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR); return t; };
  // C e R: quante lettere; a e b: quanti pixel veri è grande una lettera; dpr: quanti pixel veri in un px della pagina
  m.misura = (C, R, a, b, dpr) => { if (C === m.C && R === m.R && a === m.a && b === m.b) return false; if (a !== m.a || b !== m.b) { lega(0, ta); gl.texImage2D(T, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, atlante(a, b)); regole(gl.LINEAR); }
    usati.splice(0).forEach(f => f()); Object.assign(m, { C, R, a, b, dpr, W: C * a / dpr, H: R * b / dpr }); const s = foglio(C * SX, R * SY); m.scena = s; m.fs = cornice(s); m.celle = [0, 1, 2].map(() => foglio(C, R)); m.fc = cornice(...m.celle); return true; };
  // riscrive la scena in lettere. immagini: { nome: texture }. salto: di quante caselle è andata avanti, se scorre: così le lettere si spostano senza cambiare
  m.scrivi = (valori, immagini = {}) => { const v = { ...valori }; gl.bindFramebuffer(gl.FRAMEBUFFER, m.fs); gl.viewport(0, 0, m.C * SX, m.R * SY); Object.keys(immagini).forEach((n, i) => { lega(i, immagini[n]); v[n] = i; }); usa(P1, { schermo: [m.W, m.H], passo: [m.W / m.C / SX, m.H / m.R / SY], ...v });
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.fc); gl.viewport(0, 0, m.C, m.R); lega(0, m.scena); lega(1, ts); usa(P2, { scena: 0, segni: 1, fondo, forzaForma: forma, luce, densita, salto: valori.salto || [0, 0] }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); };
  // da: prima unità libera, per davanti, dietro e lettera; poi l'atlante, che si può anche tenere in un'unità comune a più macchine (chi la usa ci lega m.lettere)
  m.lettere = ta; m.pronte = (da, comune) => { m.celle.forEach((t, i) => lega(da + i, t)); if (comune === undefined) lega(da + 3, ta); return { davanti: da, dietro: da + 1, lettera: da + 2, atlante: comune ?? da + 3, casella: [m.a, m.b] }; };
  return m;
}
// Come si legge una lettera nella stampa: t è il pixel dall'alto a sinistra
const LEGGI = `uniform sampler2D davanti, dietro, lettera, atlante; uniform ivec2 casella;
vec4 leggi(ivec2 t) { ivec2 q = t / casella, l = t - q * casella; vec4 g = texelFetch(lettera, q, 0); if (g.a < .5) return vec4(0); int s = int(g.r * 255. + .5); return mix(texelFetch(dietro, q, 0), texelFetch(davanti, q, 0), texelFetch(atlante, ivec2(s % ${COL}, s / ${COL}) * casella + l, 0).r); }
`;
// Il disegno 3D di una tela. Senza una scheda video alcuni browser la imitano con il processore, e un fotogramma può durare secondi: allora meglio niente, e ogni sezione mostra la sua versione semplice. Lo controlla la prova «imitata».
function apri(tela, opzioni) {
  const gl = tela.getContext("webgl2", opzioni), nome = gl && gl.getExtension("WEBGL_debug_renderer_info");
  return gl && /swiftshader|basic render/i.test(gl.getParameter(nome ? nome.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) ? null : gl;
}
return { SX, SY, SEGNI, COL, FILE, TESTA, PIENO, CELLE, misuraLettere, atlante, programmi, macchina, LEGGI, apri };
})();
