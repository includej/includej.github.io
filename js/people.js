// people: un mare di lettere con i nomi intorno. Guardando un nome il mare si riscrive in un disegno, fatto con quello che quella persona ha dato al mondo.
// Ogni disegno è una funzione in DISEGNI: disegna forme e luci su un foglietto (due punti per tre in ogni casella), poi ogni casella diventa la lettera che le somiglia di più.
// Si muove solo mentre lo si guarda. Senza WebGL2 o senza JavaScript resta l'elenco, con la frase accanto a ogni nome.
(() => {
const sezione = document.querySelector("#people"), lista = sezione && sezione.querySelector(".gente"); if (!lista) return;

// ── DA PROVARE ──
const PRIMO = "fibonacci";   // il disegno che si trova aprendo la pagina
const VELOCE = 1.5;          // quanto corre l'onda che riscrive il mare (larghezze del foglio al secondo)
const MARE = .34;            // quanto si vede il mare dove non c'è niente (0-1)
const VELO = 58;             // in quanti px il mare si spegne avvicinandosi a un nome

const fermo = matchMedia("(prefers-reduced-motion: reduce)"), largo = matchMedia("(min-width: 900px)"), TAU = Math.PI * 2;
const limita = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), liscio = (a, b, v) => { v = limita((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const caso = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const onda = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return caso(i) * (1 - u) + caso(i + 1) * u; };
const rgb = (r, g, b, a = 1) => `rgba(${r},${g},${b},${a})`;
const linea = (g, punti, colore, spessore) => { g.strokeStyle = colore; g.lineWidth = spessore; g.beginPath(); punti.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
const punto = (g, x, y, r, colore) => { g.fillStyle = colore; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

// Le cifre di π, calcolate qui la prima volta che servono (formula di Machin).
let cifre = ""; const pigreco = n => { if (cifre.length >= n) return cifre; const u = 10n ** BigInt(n + 10), arco = k => { let t = u / k, s = t, q = k * k; for (let i = 3n, segno = -1n; t; i += 2n, segno = -segno) { t /= q; s += segno * (t / i); } return s; }; return cifre = (4n * (4n * arco(5n) - arco(239n)) / 10n ** 10n).toString(); };

// Ogni disegno riceve: g (il foglietto: x da -A a A, y da -1 in alto a 1), A, t (secondi da quando lo si guarda), m (il puntatore, nelle stesse misure), f ({ C, R } caselle).
// Può rispondere { scritto(c, r, acceso) → lettera, testi: [[x, y, "testo", [r, g, b]]] }.
const bagliore = (g, A, x, colore) => { const l = g.createRadialGradient(x, .1, 0, x, .1, 1.5); l.addColorStop(0, colore); l.addColorStop(1, "#000"); g.fillStyle = l; g.fillRect(-A, -1, 2 * A, 2); return { buio: .6, fine: true }; }; // i colori alla buona di un disegno fine: si vedono solo mentre passa l'onda
const DISEGNI = {
  graham(g, A, t, m) { // parentesi dentro parentesi: lisp
    for (let i = 0; i < 13; i++) { const r = ((i + t * .35) % 13) * .15 + .05, a = .62 + .16 * Math.sin(i), v = liscio(2., .5, r) * liscio(0, .16, r) * (.55 + .45 * Math.exp(-((Math.hypot(m.x, m.y) - r) ** 2) * 14)); g.strokeStyle = rgb(255, 122 + i * 5, 40, v); g.lineWidth = .055; for (const l of [0, Math.PI]) { g.beginPath(); g.ellipse(0, 0, r, r * .92, 0, l - a, l + a); g.stroke(); } }
    punto(g, 0, 0, .03, rgb(255, 230, 190));
    return { scritto: (c, r, si, f) => si ? (c < f.C / 2 ? "(" : ")") : "" };
  },
  hotz: (g, A) => bagliore(g, A, 0, "rgb(64,130,110)"), // il volante che gira da solo, scritto con le lettere fini: VOLANTE, più sotto
  karpathy(g, A, t, m) { // una rete neurale piccola, che si può seguire con gli occhi
    const S = [4, 7, 8, 7, 3], P = S.map((n, i) => Array.from({ length: n }, (_, j) => [(-1 + i / 2) * Math.min(1.25, A * .72), (j - (n - 1) / 2) * 1.5 / Math.max(6, n - 1)])); let vicino = null, d = .3; P.flat().forEach(p => { const q = Math.hypot(p[0] - m.x, p[1] - m.y); if (q < d) { d = q; vicino = p; } });
    for (let i = 0; i < 4; i++) P[i].forEach((a, j) => P[i + 1].forEach((b, k) => { const w = caso(i * 71 + j * 13 + k * 5), su = a === vicino || b === vicino, col = w > .5 ? [96, 205, 190] : [232, 120, 130]; linea(g, [a, b], rgb(...col, su ? .95 : .10 + .30 * Math.abs(w - .5) * 2), su ? .016 : .011);
      if (w > .62 || su) { const u = (t * (.35 + w * .3) + w * 9) % 1; punto(g, a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, .019, rgb(255, 244, 214, Math.sin(u * Math.PI))); } }));
    P.forEach((q, i) => q.forEach((p, j) => { const v = .45 + .55 * Math.sin(t * 1.4 - i * 1.1 + j * 1.7) ** 2; punto(g, p[0], p[1], p === vicino ? .068 : .05, rgb(255, 206, 120, v)); }));
  },
  bellard(g, A, t) { // un π fatto con le sue cifre
    g.fillStyle = rgb(120, 200, 150); g.beginPath(); g.moveTo(-.98, -.30); g.bezierCurveTo(-.86, -.66, -.66, -.74, -.40, -.74); g.lineTo(.98, -.74); g.lineTo(.98, -.50); g.lineTo(-.44, -.50); g.bezierCurveTo(-.66, -.50, -.78, -.44, -.86, -.30); g.fill();
    g.beginPath(); g.moveTo(-.38, -.52); g.lineTo(-.14, -.52); g.bezierCurveTo(-.16, .10, -.22, .52, -.42, .82); g.lineTo(-.70, .82); g.bezierCurveTo(-.46, .46, -.40, .06, -.38, -.52); g.fill();
    g.beginPath(); g.moveTo(.30, -.52); g.lineTo(.55, -.52); g.bezierCurveTo(.52, .02, .48, .40, .52, .56); g.bezierCurveTo(.56, .72, .74, .70, .84, .46); g.lineTo(.92, .50); g.bezierCurveTo(.82, .90, .56, .94, .42, .84); g.bezierCurveTo(.20, .68, .28, .16, .30, -.52); g.fill();
    const y = -1 + (t * .22 % 1.15) * 2, f = g.createLinearGradient(0, y - .5, 0, y + .03); f.addColorStop(0, rgb(255, 255, 220, 0)); f.addColorStop(.92, rgb(255, 250, 200, .75)); f.addColorStop(1, rgb(255, 255, 220, 0)); g.globalCompositeOperation = "source-atop"; g.fillStyle = f; g.fillRect(-A, y - .5, 2 * A, .53); g.globalCompositeOperation = "source-over";
    return { scritto: (c, r, si, f) => pigreco(12000)[(r * f.C + c) % 12000] };
  },
  fridman(g, A, t, m) { // due microfoni, e una conversazione che va avanti
    const chi = (Math.sin(t * .8) + 1) / 2, L = Math.min(1.12, A * .68), N = 74; // chi parla adesso
    for (let i = 0; i < N; i++) { const u = i / (N - 1), x = (-1 + 2 * u) * (L - .3), da = u * (1 - chi) + (1 - u) * chi, h = (.05 + .62 * onda(i * .55 + t * 6 * (chi > .5 ? -1 : 1)) * onda(i * .13 + 40 + t) * (.25 + 1.3 * da)) * (1 + .7 * Math.exp(-((x - m.x) ** 2) * 18)) * Math.sin(u * Math.PI) ** .5; g.fillStyle = rgb(130 + 125 * (1 - u), 165 + 20 * u, 90 + 165 * u, .55 + .45 * da); g.fillRect(x - .007, -h * .62, .014, h * 1.24); }
    for (const l of [-1, 1]) { const x = l * L, v = l < 0 ? chi : 1 - chi, c = l < 0 ? [255, 190, 110] : [130, 185, 255]; g.save(); g.translate(x, 0); g.rotate(l * .5); g.fillStyle = rgb(...c, .35 + .6 * v); g.beginPath(); g.roundRect(-.105, -.36, .21, .42, .105); g.fill(); g.strokeStyle = rgb(16, 19, 20, .75); g.lineWidth = .012; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(-.1, -.36 + i * .066); g.lineTo(.1, -.36 + i * .066); g.stroke(); } g.strokeStyle = rgb(170, 180, 180, .8); g.lineWidth = .022; g.beginPath(); g.arc(0, -.1, .165, .15, Math.PI - .15); g.stroke(); g.restore(); linea(g, [[x + l * .07, .06], [x + l * .2, .42], [x + l * .02, .86]], rgb(140, 150, 150, .8), .022); linea(g, [[x - .16, .87], [x + .16, .87]], rgb(140, 150, 150, .8), .03); }
  },
  caravaggio(g, A, t, m) { // la sua Medusa, al buio: la luce la porti tu, e i serpenti la seguono. Qui solo colori alla buona: quella vera è SCUDO, più sotto
    const q = foto.medusa; if (!q) return {}; const [x, y] = lampada(m, t); g.drawImage(q, -.985, -.985, 1.97, 1.97);
    const l = g.createRadialGradient(x, y, .05, x, y, 1.6); l.addColorStop(0, "#fff"); l.addColorStop(.5, "rgb(150,140,130)"); l.addColorStop(1, "rgb(86,80,78)"); g.globalCompositeOperation = "multiply"; g.fillStyle = l; g.fillRect(-A, -1, 2 * A, 2); g.globalCompositeOperation = "source-over"; return { buio: .45, fine: true, tondo: .50 };
  },
  antoniotti(g, A, t, m) { // gelsomini che si aprono, uno dopo l'altro
    const rami = [[-.95, -.3, .5], [-.5, -.54, .1], [0, -.36, -.1], [.5, -.58, .25], [1, -.25, -.4]];
    rami.forEach(([cx, cy, piega], i) => { const v = Math.sin(t * .9 + i) * .03 + (m.x - cx) * .05, x1 = cx * Math.min(1, A * .62) + v, y1 = cy, x0 = cx * .12, cresce = liscio(0, 1.2, t - i * .12), P = u => { const w = 1 - u; return [w * w * x0 + 2 * w * u * (x0 + piega * .5 + cx * .3) + u * u * x1, w * w * 1.02 + 2 * w * u * .2 + u * u * y1]; };
      linea(g, Array.from({ length: 22 }, (_, k) => P(k / 21 * cresce)), rgb(96, 160, 108, .9), .02);
      for (let k = 1; k < 5; k++) { const [x, y] = P(k * .19), a = (k % 2 ? 1 : -1) * .8 + piega, s = liscio(.4, 1.3, t - i * .12 - k * .1) * .16; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = rgb(74, 138, 92, .85); g.beginPath(); g.ellipse(s * .8, 0, s, s * .34, 0, 0, TAU); g.fill(); g.restore(); }
      const fiori = [[x1, y1, .25], [x1 + .22, y1 + .24, .17], [x1 - .22, y1 + .27, .16]];
      fiori.forEach(([x, y, s], n) => { const a = liscio(.6, 1.9, t - i * .16 - n * .2), z = s * a, giro = i + n + a * .8 + v * 3; if (z < .01) return; for (let k = 0; k < 5; k++) { g.save(); g.translate(x, y); g.rotate(giro + k * TAU / 5); const c = g.createLinearGradient(0, 0, z, 0); c.addColorStop(0, rgb(240, 200, 214)); c.addColorStop(.5, rgb(255, 250, 244)); c.addColorStop(1, rgb(226, 222, 236)); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(z * .35, -z * .42, z * .95, -z * .34, z, 0); g.bezierCurveTo(z * .95, z * .2, z * .35, z * .22, 0, 0); g.fill(); g.strokeStyle = rgb(70, 60, 80, .55); g.lineWidth = .009; g.stroke(); g.restore(); } punto(g, x, y, z * .15, rgb(250, 210, 96)); }); });
  },
  rani(g, A, t, m, f) { // Esja, una montagna fatta di corde: vibrano dove le tocchi. Si va da davanti a dietro, una colonna alla volta: così basta ricordare fin dove è coperto
    const W = f.C * 2, H = f.R * 3, N = 21, D = foglio.createImageData(W, H), d = D.data, S = .0045 * H; if (!monti || monti.W !== W || monti.A !== A) { monti = new Float32Array(N * W); monti.W = W; monti.A = A;
      for (let n = 0; n < N; n++) for (let i = 0; i < W; i++) { const z = n / (N - 1), x = ((i + .5) / W * 2 - 1) * A, monte = Math.exp(-((x + .18 - z * .3) ** 2) * 2.1) * .72 + Math.exp(-((x - .72) ** 2) * 5) * .38 + Math.exp(-((x + 1.05) ** 2) * 5) * .30, r = onda(x * 5 + n * 3.1 + 50) * .6 + onda(x * 13 + n * 7.7 + 90) * .3 + onda(x * 31 + n * 1.7) * .1; monti[n * W + i] = -.36 + z * 1.24 - (.95 * (1 - z) ** 1.25 + .04) * monte * (.45 + .75 * r); } }
    const prima = new Float32Array(N).fill(-1), vicino = Array.from({ length: N }, (_, n) => .035 * Math.exp(-((-.46 + n / (N - 1) * 1.24 - m.y) ** 2) * 5));
    for (let i = 0; i < W; i++) { let coperto = H; const x = ((i + .5) / W * 2 - 1) * A, qui = Math.exp(-((x - m.x) ** 2) * 9);
      for (let n = N - 1; n >= 0; n--) { const y = (monti[n * W + i] + qui * vicino[n] * Math.sin(x * 26 + t * 17 + n * 1.3) + 1) / 2 * H, p = i ? prima[n] : y, su = Math.min(y, p) - S, giu = Math.max(y, p) + S, z = n / (N - 1), a = .95 - z * .55; prima[n] = y;
        for (let j = Math.max(0, Math.floor(su)); j < Math.min(coperto, giu); j++) { const v = a * limita(Math.min(j + 1, giu) - Math.max(j, su)), o = (j * W + i) * 4; d[o] = (150 + 90 * (1 - z)) * v; d[o + 1] = (190 + 50 * (1 - z)) * v; d[o + 2] = (225 + 25 * (1 - z)) * v; d[o + 3] = 255; } coperto = Math.min(coperto, Math.floor(su)); } }
    foglio.putImageData(D, 0, 0);
  },
  fibonacci(g, A, t) { // un girasole, scritto con le lettere fini: GIRASOLE, più sotto
    const [a, b] = sboccia(t), r = .56 * a, l = g.createRadialGradient(0, 0, 0, 0, 0, r + .44 * b + .01); for (const [q, c] of [[0, "#4a4a16"], [r * .9, "#5a2a0c"], [r, "#b0620a"], [r + .3 * b, "#f0a81e"], [r + .44 * b, "#000"]]) l.addColorStop(q / (r + .44 * b + .01), c); g.fillStyle = l; g.fillRect(-A, -1, 2 * A, 2); return { buio: .6, fine: true, tondo: .88 };
  },
  escher(g, A, t, m, f) { // l'infinito dentro un cerchio: tutte le figure sono grandi uguali, è lo spazio che si stringe verso il bordo
    const W = f.C * 2, H = f.R * 3, D = foglio.createImageData(W, H), d = D.data, tx = limita(m.x, -1, 1) * .42 + .12 * Math.sin(t * .4), ty = limita(m.y, -1, 1) * .42, g2 = t * .1, cs = Math.cos(g2), sn = Math.sin(g2), CC = Math.cos(Math.PI / 6), SS = .5;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let x = ((i + .5) / W * 2 - 1) * A / .97, y = ((j + .5) / H * 2 - 1) / .97; const r2 = x * x + y * y; if (r2 >= 1) continue;
      { const nx = x + tx, ny = y + ty, dx = 1 + tx * x + ty * y, dy = tx * y - ty * x, q = dx * dx + dy * dy; [x, y] = [(nx * dx + ny * dy) / q, (ny * dx - nx * dy) / q]; } [x, y] = [x * cs - y * sn, x * sn + y * cs];
      let p = 0, giri = 0; for (; giri < 26; giri++) { for (let k = 0; k < 7; k++) { if (y < 0) { y = -y; p++; } const s = x * SS - y * CC; if (s < 0) { x -= 2 * s * SS; y += 2 * s * CC; p++; } else break; } const ex = x - Math.SQRT2, q = ex * ex + y * y; if (q >= 1) break; x = Math.SQRT2 + ex / q; y /= q; p++; }
      const o = (j * W + i) * 4, l = (p & 1 ? 1 : .17) * (1 - r2 ** 5 * .5), c = giri % 3; d[o] = (c === 0 ? 236 : c === 1 ? 214 : 120) * l; d[o + 1] = (c === 0 ? 226 : c === 1 ? 120 : 176) * l; d[o + 2] = (c === 0 ? 204 : c === 1 ? 92 : 190) * l; d[o + 3] = 255; }
    foglio.putImageData(D, 0, 0); return { tondo: .80 };
  },
  godel(g, A, t) { // una frase che parla di sé, dentro una frase che parla di sé
    const T = "this sentence cannot be proved. ";
    return { casella(c, r, f) { const n = Math.min(r, f.R - 1 - r, c >> 1, (f.C - 1 - c) >> 1), k = n / 3 | 0; if (n % 3) return null; const l = n * 2, w = f.C - 2 * l, h = f.R - 2 * n, giu = r - n, qua = c - l; if (h < 3) return null;
      let p = giu === 0 ? qua : qua >= w - 2 ? w + giu : giu === h - 1 ? w + h + (w - 1 - qua) : 2 * w + h + (h - 1 - giu); if (giu > 0 && giu < h - 1 && qua !== 0 && qua !== w - 1) return null; const q = p + Math.floor(t * (5 + k) * (k % 2 ? -1 : 1)) + k * 9, v = .20 + .8 * (n / (f.R / 2)) ** 1.1;
      return [T[((q % T.length) + T.length) % T.length], 250 * v, (170 + 50 * v) * v, (90 + 110 * v) * v]; } };
  },
  chopin: (g, A) => bagliore(g, A, -.42, "rgb(190,130,60)"), // un rigo scritto da lui, con le lettere fini: RIGO, più sotto
  leonardo(g, A, t, m) { // la macchina per volare, con le ali da pipistrello
    const f = Math.sin(t * 1.7) * .22 + m.y * -.12, K = Math.min(1, A / 1.5), sep = (v, a = 1) => rgb(230 * v, 186 * v, 128 * v, a);
    g.strokeStyle = sep(.5, .8); g.lineWidth = .013; for (const r of [.5, .92]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); } g.strokeRect(-.65, -.65, 1.3, 1.3);
    for (const l of [-1, 1]) { const Q = (x, y) => { const a = f * (.4 + x * .55), c = Math.cos(a), s = Math.sin(a); return [l * (x * c + y * s) * K, (y * c - x * s) * K - .1]; }, dita = [[1.42, -.18], [1.38, .12], [1.12, .34], [.78, .42], [.44, .40]].map(p => Q(...p)), polso = Q(.62, -.34), spalla = Q(.07, -.04);
      g.fillStyle = sep(.34, .8); g.beginPath(); g.moveTo(...spalla); g.lineTo(...polso); dita.forEach((p, i) => { const q = i ? dita[i - 1] : polso; g.quadraticCurveTo((p[0] + q[0]) / 2 * (i ? .93 : 1), (p[1] + q[1]) / 2 - (i ? .055 : .06), ...p); }); g.quadraticCurveTo(l * .2 * K, .2, ...spalla); g.fill(); g.strokeStyle = sep(.9); g.lineWidth = .016; g.stroke();
      dita.forEach((p, i) => { linea(g, [polso, p], sep(1), .02); for (let k = 1; k < 4; k++) if (i) { const q = dita[i - 1], u = k / 4, a = [polso[0] + (p[0] - polso[0]) * u, polso[1] + (p[1] - polso[1]) * u], b = [polso[0] + (q[0] - polso[0]) * u, polso[1] + (q[1] - polso[1]) * u]; linea(g, [a, [(a[0] + b[0]) / 2 * .985, (a[1] + b[1]) / 2 - .018], b], sep(.62, .7), .009); } }); linea(g, [spalla, polso], sep(1), .034); linea(g, [Q(.3, -.2), [0, .34 * K - .1]], sep(.7), .01); }
    g.fillStyle = sep(.8); g.beginPath(); g.ellipse(0, .02, .055, .24, 0, 0, TAU); g.fill(); punto(g, 0, -.27, .055, sep(1)); linea(g, [[-.05, .2], [-.12, .52]], sep(.8), .02); linea(g, [[.05, .2], [.12, .52]], sep(.8), .02); linea(g, [[0, .24], [-.2, .74], [.2, .74], [0, .24]], sep(.75), .016);
  },
  feynman(g, A, t, m) { // due elettroni che si scambiano un fotone
    const L = Math.min(1.25, A * .72), a = [-.42 + m.x * .12, .04 + m.y * .22], b = [.42 + m.x * .12, -.04 - m.y * .22 * .5], E = [[[-L, .86], a], [a, [-L, -.86]], [[L, .86], b], [b, [L, -.86]]], bianco = rgb(196, 220, 240);
    E.forEach(([p, q], i) => { linea(g, [p, q], bianco, .024); const u = .55, x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, h = Math.atan2(q[1] - p[1], q[0] - p[0]); g.save(); g.translate(x, y); g.rotate(h); g.fillStyle = "rgb(240,248,255)"; g.beginPath(); g.moveTo(.08, 0); g.lineTo(-.05, -.055); g.lineTo(-.05, .055); g.fill(); g.restore(); const c = (t * .55 + (i % 2 ? .5 : 0)) % 1; if (i % 2 ? c > .5 : c < .5) { const w = (c * 2) % 1; punto(g, p[0] + (q[0] - p[0]) * w, p[1] + (q[1] - p[1]) * w, .042, "rgb(130,200,255)"); } });
    const n = 90, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); linea(g, Array.from({ length: n + 1 }, (_, i) => { const u = i / n, s = Math.sin(u * TAU * 5 - t * 7) * .085 * Math.sin(u * Math.PI) ** .35; return [a[0] + dx * u - dy / l * s, a[1] + dy * u + dx / l * s]; }), "rgb(255,208,96)", .03);
    for (const p of [a, b]) { const h = g.createRadialGradient(...p, 0, ...p, .17); h.addColorStop(0, rgb(255, 244, 210)); h.addColorStop(.3, rgb(255, 200, 100, .55)); h.addColorStop(1, rgb(255, 170, 60, 0)); g.fillStyle = h; g.fillRect(p[0] - .2, p[1] - .2, .4, .4); }
    const c = [170, 200, 222]; return { testi: [[-L + .2, .78, "e-", c], [-L + .2, -.78, "e-", c], [L - .2, .78, "e-", c], [L - .2, -.78, "e-", c]] };
  },
};
let monti = null; const foto = {};
const lampada = (m, t) => m.vivo ? [m.x, m.y] : [-.30 + .10 * Math.sin(t * .7), -.34];

// ---- i disegni fini: tre scene per la scheda video, scritte in lettere piccole come quelle della home (js/lettere.js)
// quadro(e) dà il colore di un punto, già moltiplicato per la trasparenza: e ha le misure dei disegni qui sopra, y da -1 in alto a 1. Niente pow() di numeri negativi: su certe schede video diventano macchie nere.
// Caravaggio, la Medusa. L'onda è zero sul viso e sull'orlo dello scudo, e cresce verso la punta dei serpenti.
const SCUDO = `
vec4 quadro(vec2 e) {
  e /= .985; float d = length(e); if (d > 1.02) return vec4(0);
  float viso = length((e - vec2(-.01, .0)) / vec2(.35, .41)), k = smoothstep(1.1, 2., viso) * smoothstep(.96, .78, d) * (1. - .75 * smoothstep(.3, .42, e.y) * smoothstep(.12, .0, e.x) * smoothstep(-.42, -.3, e.x)); vec2 via = luce - e;
  vec2 o = vec2(sin(tempo * 1.5 + e.y * 7. + sin(e.x * 5.) * 1.4), cos(tempo * 1.25 + e.x * 8. + sin(e.y * 6. + 1.) * 1.3)) * .026 - normalize(via + 1e-4) * .035 * exp(-dot(via, via) * 3.);
  vec4 c = texture(foto, (e + o * k) * .5 + .5); c.rgb *= .40 + 1.05 * exp(-dot(via, via) * 1.5); return c;
}`;
// Chopin, un rigo scritto da lui: la fine dello Studio op. 25 n. 4, con la battuta che ha cancellato. La fotografia tiene solo l'inchiostro. Scorre come la musica, e le note si accendono passando da ORA.
// La pagina avanza di lettere intere (corre), e il pezzetto che manca lo aggiunge la stampa spostando tutto di qualche pixel (resto): così scivola, e le lettere non cambiano mentre si spostano.
const RIGO = `
const float ORA = -.42, LUNGO = 10.5;
vec4 quadro(vec2 e) {
  vec2 foglio = vec2(fract((e.x + corre) / LUNGO), e.y * .5 + .5); e.x -= resto; vec2 via = luce - e; float dopo = e.x - ORA, dentro = smoothstep(.012, .075, foglio.x) * smoothstep(.968, .895, foglio.x);
  float i = textureLod(foto, foglio, 0.).r, alone = textureLod(foto, foglio, 4.2).r, segno = smoothstep(.36 - .20 * dentro, .72, i), rigo = smoothstep(.07, .30, i) * (1. - segno) * dentro, lume = exp(-dot(via, via) * 2.4), acceso = exp(-dopo * dopo * 70.), brace = dopo < 0. ? exp(dopo * 1.25) : 0.;
  vec3 c = segno * (vec3(.34, .265, .165) + vec3(.80, .50, .17) * brace + vec3(1.2, 1.08, .79) * acceso + vec3(.62, .48, .26) * lume); // l'inchiostro
  c += rigo * (vec3(.150, .112, .064) + vec3(.26, .17, .06) * acceso + vec3(.12, .085, .04) * lume); // le righe del pentagramma: al margine del foglio sfumano
  c += vec3(1., .52, .14) * alone * (acceso * .80 + brace * .20 + lume * .10) + vec3(.11, .062, .022) * exp(-dopo * dopo * 10. - e.y * e.y * 2.6) + vec3(.085, .050, .020) * lume;
  float a = smoothstep(.02, .30, max(c.r, c.g)); return vec4(c * min(1., a * 1.6), a);
}`;
// Hotz, il posto di guida di notte, senza nessuno che tenga il volante. volta: quanto è girato (radianti); la strada piega con lui. Le misure sono decimetri, da chi guida.
const VOLANTE = `
const vec3 OCCHIO = vec3(0., 1.95, 5.7), AVANTI = vec3(0., -sin(.21), -cos(.21)), SU = vec3(0., cos(.21), -sin(.21)); const float SUOLO = -9.6, FUOCO = 2.35;
mat2 giro(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float scatola(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float unisci(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
vec3 dentro(vec3 p) { p.yz *= giro(-.42); p.xy *= giro(volta); return p; } // nelle misure del volante: sta nel piano xy
float mappa(vec3 q) { // quanto manca al volante: la corona, il mozzo più indietro, tre razze
  vec3 h = q + vec3(0., .02, .30); float corona = length(vec2(length(q.xy) - 1.86, q.z)) - .165, mozzo = max(length(h.xy * vec2(1., 1.08)) - .60, abs(h.z) - .10) - .06, a = abs(q.x);
  float lato = scatola(vec3(a - 1.16, q.y + .07 + .05 * a, q.z + .27 * (1. - smoothstep(.55, 1.75, a))), vec3(.74, .15 - .035 * smoothstep(.6, 1.6, a), .055), .05), sotto = scatola(vec3(a - .20, q.y + 1.16, q.z + .27 * (1. - smoothstep(.55, 1.75, -q.y))), vec3(.075, .74, .055), .05), razze = min(lato, sotto);
  return min(unisci(corona, razze, .16), unisci(mozzo, razze, .14));
}
vec2 cade(vec3 v) { return vec2(v.x, -dot(v, SU)) / max(dot(v, AVANTI), .01) * FUOCO; } // dove sta nel disegno un punto della strada
float lampione(int k) { return (float(k) + 1. - fract(tempo * .7)) * 300. - 90.; } // quanto è lontano
vec3 strada(vec2 e, vec3 d) { // il chiarore in fondo, l'asfalto bagnato, i lampioni che arrivano, l'auto davanti
  float curva = volta * .00016, corsa = tempo * 210., alto = d.y / -d.z; bool terra = d.y < 0.; vec3 c = vec3(.030, .070, .085) * exp(-abs(alto) * 6.) + vec3(.08, .17, .15) * exp(-abs(alto) * 30.);
  if (terra) { vec3 p = OCCHIO + d * (SUOLO - OCCHIO.y) / min(d.y, -.002); float z = -p.z, x = p.x - curva * z * z, vede = exp(-z * .0030), l = x / (20. + z * .15), faro = vede * smoothstep(14., 60., z) * exp(-l * l), largo = 1.2 + z * .0022, asfalto = smoothstep(50., 40., abs(x + 17.)), k = fract((z + corsa) / 120.);
    float riga = smoothstep(largo + .8, largo, abs(x - 17.5)) + smoothstep(largo + .8, largo, abs(x + 52.5)) + smoothstep(largo + .8, largo, abs(x + 17.5)) * smoothstep(.0, .03, k) * smoothstep(.42, .39, k), grana = .80 + .20 * sin((z + corsa) * .33 + sin(x * .8) * 2.4) * sin((z + corsa) * .11 + x * .35);
    c = mix(vec3(.010, .020, .022), (vec3(.080, .100, .102) + vec3(.21, .225, .20) * faro) * grana, asfalto) * (.35 + .65 * vede) + vec3(1., .98, .86) * riga * (.22 + 1.2 * faro) * exp(-z * .0007) + vec3(.075, .155, .145) * exp(alto * 17.); }
  for (int k = 0; k < 7; k++) for (int l = 0; l < 2; l++) { float z = lampione(k); if (z < 14.) continue; vec3 v = vec3((l == 0 ? 62. : -96.) + curva * z * z, 62., -z); float r = 5.5 / z * FUOCO, resta = smoothstep(2100., 600., z);
    if (!terra) { vec2 q = cade(v) - e; c += vec3(1., .74, .42) * min(r * r / (dot(q, q) + r * r * .12), 6.) * .34 * resta; }
    else { v.y = 2. * (SUOLO - OCCHIO.y) - 62.; vec2 q = cade(v) - e; float w = r * 1.7 + .006; c += vec3(1., .66, .34) * exp(-q.x * q.x / (w * w) - abs(q.y) * 3.4) * .20 * resta; } } // sull'asfalto bagnato ogni luce è una striscia
  vec2 q = cade(vec3(curva * 176400., -3.2, -420.)) - e; q.x = abs(q.x) - .038; float r = .000144; return c + vec3(1., .12, .06) * (min(r / (dot(q, q) + r * .2), 3.) * .6 + (terra ? exp(-q.x * q.x / (r * 2.) - abs(q.y) * 9.) * .5 : 0.));
}
vec3 cruscotto(vec2 e, float giu) { // nero, con gli strumenti accesi
  vec2 s = vec2(abs(e.x) - .235, e.y - .10); float r = length(s), ang = atan(s.x * sign(e.x), -s.y), arco = smoothstep(2.35, 2.25, abs(ang)); giu = max(giu, 0.);
  return vec3(.020, .029, .031) + vec3(.16, .25, .24) * exp(-giu * 46.) + vec3(.034, .054, .052) * exp(-giu * 4.5) + vec3(.20, .95, .55) * arco * (smoothstep(.013, .003, abs(r - .135)) * .75 + smoothstep(.016, .004, abs(r - .110)) * smoothstep(.55, .9, cos(ang * 11.)) * .6) + vec3(.05, .24, .14) * exp(-r * 11.);
}
vec3 volante(vec3 q, vec3 p, vec3 d) { // q è il punto nelle misure del volante, p lo stesso punto nell'abitacolo
  vec2 z = vec2(1., -1.) * .01; vec3 N = normalize(z.xyy * mappa(q + z.xyy) + z.yyx * mappa(q + z.yyx) + z.yxy * mappa(q + z.yxy) + z.xxx * mappa(q + z.xxx)); N.xy *= giro(-volta); N.yz *= giro(.42);
  float ao = clamp(mappa(dentro(p + N * .22)) / .22, 0., 1.), raggio = length(q.xy), grana = .88 + .12 * sin(q.x * 61.) * sin(q.y * 57. + q.x * 13.), orlo = clamp(1. - dot(N, -d), 0., 1.), giri = abs(atan(q.x, q.y));
  vec3 c = vec3(.052, .064, .068) * (.45 + .55 * ao) * grana; // la pelle nera, che di notte è grigia
  c += vec3(.11, .165, .175) * pow(clamp(.55 * N.y + .5, 0., 1.), 2.2) * ao * grana + vec3(.10, .15, .16) * orlo * orlo * orlo; // il freddo che entra dal parabrezza
  c += vec3(.075, .45, .255) * pow(max(dot(N, normalize(vec3(0., .75, -.95) - p * vec3(.55, .25, .1))), 0.), 1.4) * ao; // gli strumenti, da dietro
  for (int k = 0; k < 2; k++) for (int l = 0; l < 2; l++) { float z1 = lampione(k); vec3 v = normalize(vec3(l == 0 ? 62. : -96., 62., -z1)); c += vec3(1., .74, .44) * smoothstep(16., 70., z1) * smoothstep(420., 60., z1) * (max(dot(N, v), 0.) * .26 + pow(max(dot(N, normalize(v - d)), 0.), 34.) * 1.6) * ao; } // i lampioni che passano sopra
  c += smoothstep(.45, .95, cos(atan(q.y, q.x) * 120.)) * smoothstep(.045, .0, abs(raggio - 1.75)) * vec3(.22, .30, .27) * ao; // le cuciture
  return c + vec3(.20, .78, .38) * smoothstep(.40, .36, giri) * smoothstep(.062, .038, abs(raggio - 1.86)) * step(0., q.z) + vec3(.03, .15, .075) * smoothstep(.85, .3, giri) * smoothstep(.4, .1, abs(raggio - 1.86)); // la barra accesa in cima: vuol dire che le mani si possono togliere
}
vec4 quadro(vec2 e) { // si calcola solo quello che si vede: davanti il volante, poi il cruscotto, poi la strada
  vec3 d = normalize(AVANTI * FUOCO + vec3(e.x, 0., 0.) - SU * e.y), o = dentro(OCCHIO), w = dentro(d), q, c = vec3(0.); bool preso = false;
  float t = (.18 - o.z) / w.z, esce = (-.48 - o.z) / w.z, g = abs(e.x) / .56, giu = e.y + .02 - .05 * e.x * e.x + .075 * exp(-g * g * g * g * g * g); // il volante sta tutto in una fetta: si cerca lì
  if (length(e - vec2(0., .22)) < .92) for (int k = 0; k < 28 && t < esce; k++) { q = o + w * t; float h = mappa(q); if (h < .004) { preso = true; break; } t += h * .9; }
  if (preso) c = volante(q, OCCHIO + d * t, d); else { if (giu < .004) c = strada(e, d); if (giu > -.012) c = mix(c, cruscotto(e, giu), smoothstep(-.012, .004, giu)); }
  c = pow(c * 1.5, vec3(.88)); float a = smoothstep(.02, .10, max(c.r, max(c.g, c.b))); return vec4(c * a, a);
}`;
// Fibonacci, un girasole. Ogni seme nasce in mezzo, girato di 137,5 gradi rispetto a quello prima, e spinge gli altri verso l'orlo: le spirali vengono da sole, 21 in un verso e 34 nell'altro. I semi sono 233, i petali 34 davanti e 21 dietro.
// Il fiore si volta verso il puntatore come verso il sole (verso), e le due spirali che si incrociano lì si accendono (bracci).
const GIRASOLE = `
const float CUORE = .56, SEMI = 233., ORO = .61803399, GIRO = 6.2831853; const vec2 FAM = vec2(21., 34.); const float F[12] = float[](1., 2., 3., 5., 8., 13., 21., 34., 55., 89., 144., 233.);
float resta(float f) { return f * ORO - floor(f * ORO + .5); } // di quanto si manca il giro intero dopo f semi
vec4 seme(vec2 p, float cuore) { // il seme più vicino: quanto è lontano (due misure, in semi), quanti anni ha, che numero ha. Si cerca solo fra i vicini: i due passi giusti a quella distanza dal centro sono due numeri di Fibonacci
  float c = CUORE / sqrt(SEMI), eta = dot(p, p) / (c * c), u = atan(p.y, p.x) / GIRO, b = nati - eta, dove = 1e9; int k = 0; for (int i = 0; i < 10; i++) if (F[i + 1] < 2. * sqrt(max(eta, 1.))) k = i + 1;
  float f = F[k], g = F[k + 1], df = resta(f), dg = resta(g); vec2 q = floor(vec2(u * g - b * dg, b * df - u * f) / (df * g - dg * f)); vec4 meglio = vec4(9., 9., 0., 0.);
  for (int y = -1; y < 3; y++) for (int x = -1; x < 3; x++) { float i = (q.x + float(x)) * f + (q.y + float(y)) * g, e = nati - i; if (e < 0. || e > cuore * cuore / (c * c)) continue; float a = fract(i * ORO) * GIRO; vec2 d = p - c * sqrt(e) * vec2(cos(a), sin(a)); if (dot(d, d) < dove) { dove = dot(d, d); meglio = vec4(d / c, e, i); } }
  return meglio;
}
vec2 spire(float u, float b) { vec2 d = FAM * u - vec2(resta(21.), resta(34.)) * b - bracci; d -= FAM * floor(d / FAM + .5); return exp(-d * d * 3.); } // quanto si è vicini alle due spirali accese
vec3 luci(vec3 c, vec3 N, vec3 L, float vicino, float lucido) { return c * (.14 + 1.2 * max(dot(N, L), 0.) * vicino) + vec3(1., .82, .48) * pow(max(dot(N, normalize(L + vec3(0., 0., 1.))), 0.), 22.) * lucido * vicino; }
vec4 petali(vec2 p, float cuore, float quanti, float sfasa, float lungo, float largo, vec3 L, float vicino, float buio) { // un giro di petali, ognuno un po' diverso
  float r = length(p), a = atan(p.y, p.x) / GIRO * quanti + sfasa, n = floor(a + .5), sopra = -1., da = cuore * .86; vec2 su = p / max(r, 1e-3), lato = vec2(-su.y, su.x); vec4 c = vec4(0.);
  for (int k = -1; k <= 1; k++) {
    float i = mod(n + float(k), quanti), h = fract(i * .7548777 + sfasa * .37), g = fract(i * .5698403 + sfasa * .71), z = fract(i * .5 + .25 * h), d = (a - n - float(k) - (h - .5) * .55 - .10 * sin(tempo * 1.1 + i * 2.4)) / quanti * GIRO, q = (r * cos(d) - da) / (cuore - da + (lungo * (.88 + .15 * g) - CUORE) * apre.y); if (z < sopra || q < 0. || q > 1.) continue;
    float x = (r * sin(d) - .012 * sin(q * 3. + g * 6.)) / (largo * (.92 + .16 * h) * 1.75 * pow(q + .06, .42) * pow(1. - q, .62)); if (abs(x) > 1.) continue; sopra = z;
    vec3 N = normalize(vec3(su * (.55 * q * q - .25 * (1. - q)) + lato * (x * (.55 + .5 * h) + .35 * sin(x * 2.6 + g * 4.) * (1. - q)), 1.)), col = mix(mix(vec3(.90, .36, .02), vec3(1., .69, .07), smoothstep(.02, .55, q)), vec3(1., .80, .22), smoothstep(.6, 1., q) * .6);
    c = vec4(luci(col * (.92 + .08 * sin(x * 11. + g * 5.) - .30 * smoothstep(.72, 1., abs(x))), N, L, vicino, .10) * mix(.22, 1., smoothstep(cuore, cuore + .20, r)) * buio, 1.); // il bordo scuro stacca un petalo dall'altro
  } return c;
}
vec4 quadro(vec2 e) { // un piatto inclinato: dal punto sullo schermo si torna al punto sui petali (p) e a quello sui semi, che stanno un po' più avanti (s)
  float th = length(verso), cuore = CUORE * apre.x, C = cos(th), S = sin(th); vec2 d = th > 1e-4 ? verso / th : vec2(1., 0.), o = vec2(-d.y, d.x), a = (dot(e, d) - vec2(0., .085 * S)) * 3.4; a /= 3.4 * C - a / 3.4 * S;
  vec2 b = dot(e, o) * (1. + a * S / 3.4), p = a.x * d + b.x * o, s = a.y * d + b.y * o, via = luce - e; float r = length(s), vicino = .50 + .75 * exp(-dot(via, via) * 1.1); vec3 L = normalize(vec3(via, .62)), c; vec4 v = r < cuore * 1.1 ? seme(s, cuore) : vec4(9.); float l = length(v.xy);
  if (l < 1. || r < cuore * .97) { // i semi: verdi quelli appena nati, scuri, e in fiore verso l'orlo
    vec3 col = mix(mix(vec3(.40, .42, .12), vec3(.27, .125, .045), smoothstep(.10, .40, r / CUORE)), vec3(.93, .46, .06), smoothstep(.62, .95, r / CUORE)); float cupola = smoothstep(1.02, .30, l) * smoothstep(0., 1.2, v.z); vec2 qui = spire(atan(s.y, s.x) / GIRO, nati - r * r / (CUORE * CUORE) * SEMI), suo = spire(fract(v.w * ORO), v.w);
    c = luci(col, normalize(vec3(s * .9 + v.xy * .85, 1.)), L, vicino, .40) * (.12 + 1.05 * cupola); c = mix(c, vec3(1., .74, .24) * (.55 + .65 * cupola), min(1., max(suo.x, suo.y) * cupola + max(qui.x, qui.y) * .35) * forza) * mix(1., .6, smoothstep(.92, 1.04, r / cuore));
  } else { vec4 t = petali(p, cuore, 34., 0., .97, .058, L, vicino, 1.); if (t.a < .5) t = petali(p, cuore, 21., .33, 1., .078, L, vicino, .62); if (t.a < .5) return t; c = t.rgb; }
  float M = max(c.r, max(c.g, c.b)); return vec4(M > 1. ? mix(c / M, vec3(1., .95, .80), min(.6, (M - 1.) * .4)) : c, 1.); // troppa luce schiarisce, non cambia tinta
}`;
const sboccia = t => [.12 + .88 * (1 - (1 - limita(t / 1.7)) ** 3), liscio(.35, 2.3, t)]; // quanto sono cresciuti i semi e i petali: succede una volta sola, aprendo people
function sole({ x, y }, t) { // il sole è il puntatore: il fiore lo segue, ma non si volta mai del tutto
  const q = Math.hypot(x, y) || 1, gira = .62 * (1 - Math.exp(-q * .95)) / q, nati = 233 + t * 3, b = nati - Math.min(q, .5) ** 2 * 233 / .56 ** 2, u = Math.atan2(y, x) / TAU, oro = .61803399;
  return { luce: [x, y], verso: [x * gira, y * gira], apre: sboccia(t), nati, forza: .9 * liscio(.02, .18, q), bracci: [21, 34].map(f => f * u - (f * oro - Math.round(f * oro)) * b) }; // bracci: le due spirali che passano dal puntatore
}
const sterzo = (m, t) => .62 * Math.sin(t * .42 + .5) + .30 * Math.sin(t * .77 + 2) + (m.vivo ? m.x * .45 : 0); // le curve vengono da sole; il puntatore piega la strada, e il volante la segue
// foto: l'immagine in img/people. valori: quello che la scena vuole sapere a ogni fotogramma (chi scorre dà anche scarto, di quanti pixel la stampa si sposta a sinistra, e salto, di quante lettere è già andato avanti). lettere: come scriverla (vedi Lettere.macchina).
const FINI = {
  caravaggio: { foto: "medusa", scena: SCUDO, valori: (m, t) => ({ luce: lampada(m, t) }) },
  chopin: { foto: "chopin", scena: RIGO, scorre: 1, valori: (m, t, M) => { const { a, b, R } = M, meta = R * b / 2, px = Math.floor((6.72 + t * .24) * meta), scarto = px % a; return { luce: m.vivo ? [m.x, m.y] : [-.42, 0], corre: (px - scarto) / meta, resto: scarto / meta, scarto, salto: [(px - scarto) / a, 0] }; }, lettere: { fondo: .2 } }, // tratti sottili: dietro alle lettere quasi niente
  hotz: { scena: VOLANTE, valori: (m, t) => ({ volta: sterzo(m, t) }) },
  fibonacci: { scena: GIRASOLE, valori: (m, t) => sole(m, t) },
}, NOMI = Object.keys(FINI); // nelle caselle ognuno ha un numero suo al posto della lettera (127, 126, 125, 124): cambiando nome, chi se ne va resta com'è finché l'onda non lo copre. Al massimo quattro: ne servono tre immagini l'uno, più due e quella delle lettere, che è una per tutti; e una scheda video ne tiene di sicuro sedici
// ---- la stampa: ogni casella ha un colore e una lettera, e la scheda video le mette giù tutte insieme
const mare = document.createElement("div"); mare.className = "mare"; const tela = document.createElement("canvas"); tela.setAttribute("aria-hidden", "true");
if (!window.WebGL2RenderingContext) return;
let gl = null, programma, U, tCaselle, tAtlante, vuoto; // la scheda video si usa solo da quando si apre people
const dice = document.createElement("p"); dice.className = "dice"; if (lista.dataset.prima) dice.dataset.prima = lista.dataset.prima; dice.setAttribute("aria-hidden", "true");
const voci = [...lista.children].map(li => { const b = li.querySelector("b"), t = document.createElement("button"); t.type = "button"; t.textContent = b.textContent; b.replaceWith(t); const nota = li.querySelector(".nota"); return { li, b: t, chi: li.dataset.chi, nota: nota.textContent }; });
// dove stanno i nomi sul computer, in senso orario (0-1 del foglio), così in mezzo resta il posto per il disegno
const POSTI = [[.10, .06], [.36, .03], [.64, .05], [.90, .07], [.93, .28], [.91, .50], [.92, .73], [.89, .94], [.63, .97], [.38, .96], [.10, .94], [.06, .72], [.09, .50], [.08, .27]]; voci.forEach(({ li }, i) => { const [x, y] = POSTI[i % POSTI.length]; li.style.setProperty("--gx", x * 100 + "%"); li.style.setProperty("--gy", y); li.style.setProperty("--tinta", li.dataset.tinta || "#ffd071"); });
lista.before(mare); mare.append(tela); lista.after(dice); sezione.classList.add("viva"); // sul computer i nomi stanno sopra il mare, sul telefono sotto
const LETTERE = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)), sotto = document.createElement("canvas"), foglio = sotto.getContext("2d", { willReadFrequently: true });
function prepara() { const s = (tipo, t) => { const o = gl.createShader(tipo); gl.shaderSource(o, "#version 300 es\nprecision highp float; precision highp int;\n" + t); gl.compileShader(o); return o; }, p = gl.createProgram();
  gl.attachShader(p, s(gl.VERTEX_SHADER, "void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }"));
  gl.attachShader(p, s(gl.FRAGMENT_SHADER, `uniform sampler2D atlante; ${NOMI.map((_, i) => Lettere.LEGGI.replace(", atlante;", ";").replace(/\b(davanti|dietro|lettera|casella|leggi)\b/g, n => n + i) + `uniform int scarto${i};`).join("")} uniform sampler2D caselle, mie; uniform ivec2 grande; uniform int alta; out vec4 fuori;
    void main() { ivec2 t = ivec2(gl_FragCoord.x, float(alta) - gl_FragCoord.y), q = t / grande; vec4 c = texelFetch(caselle, q, 0); int s = int(c.a * 255. + .5); ${NOMI.map((_, i) => `if (s == ${127 - i}) { fuori = leggi${i}(t + ivec2(scarto${i}, 0)) * c.r; return; }`).join(" ")} bool piena = s > 127; s &= 127; if (s == 0 && !piena) { fuori = vec4(0); return; }
      float k = texelFetch(mie, ivec2(s * grande.x, 0) + t - q * grande, 0).r, l = max(c.r, max(c.g, c.b)), f = piena ? .46 * smoothstep(.1, .36, l) : 0.; fuori = vec4(c.rgb * mix(f, 1., k), max(k, f) * smoothstep(0., .16, l)); }`));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("people: " + gl.getProgramInfoLog(p)); programma = p; const posti = {}; U = n => posti[n] ??= gl.getUniformLocation(p, n);
  const foglietto = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [["MIN_FILTER", "NEAREST"], ["MAG_FILTER", "NEAREST"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[v]); return t; }; tCaselle = foglietto(); tAtlante = foglietto(); vuoto = gl.createVertexArray(); }
const accendi = () => { if (!gl && (gl = Lettere.apri(tela, { alpha: true, antialias: false }))) prepara(); return !!gl; };
tela.addEventListener("webglcontextlost", e => e.preventDefault()); tela.addEventListener("webglcontextrestored", () => { prepara(); f = null; macchine = {}; pronte = {}; scritta = null; apri(); });
function rinuncia() { mare.remove(); dice.remove(); sezione.classList.remove("viva"); voci.forEach(({ b }) => { const n = document.createElement("b"); n.textContent = b.textContent; b.replaceWith(n); }); removeEventListener("cambiosezione", apri); }

let f = null, ora = null, prima = null, quando = null, fili = new Float32Array(0), velo = fili, bordo = fili, raggi = fili, simili = null;
// Per ogni disposizione di luce nei sei punti di una casella (quattro livelli ognuno), le quattro lettere che le somigliano di più.
function impara(a, b) {
  const c = document.createElement("canvas"); c.width = a * 95; c.height = b; const g = c.getContext("2d", { willReadFrequently: true }); g.font = `700 ${a / .6}px "JetBrains Mono"`; g.textBaseline = "alphabetic"; g.fillStyle = "#fff"; LETTERE.forEach((l, i) => { g.save(); g.beginPath(); g.rect(i * a, 0, a, b); g.clip(); g.fillText(l, i * a, b * .78); g.restore(); });
  gl.bindTexture(gl.TEXTURE_2D, tAtlante); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); if (simili) return;
  const D = g.getImageData(0, 0, a * 95, b).data, forme = LETTERE.map((_, i) => Array.from({ length: 6 }, (_, k) => { let s = 0, n = 0; const x0 = Math.round((k % 2) * a / 2), x1 = Math.round((k % 2 + 1) * a / 2), y0 = Math.round((k >> 1) * b / 3), y1 = Math.round(((k >> 1) + 1) * b / 3); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++, n++) s += D[(y * a * 95 + i * a + x) * 4]; return s / n / 255; })), massimo = Math.max(...forme.flat());
  simili = new Uint8Array(4096 * 4); for (let k = 0; k < 4096; k++) { const v = Array.from({ length: 6 }, (_, i) => ((k >> i * 2) & 3) / 3); const o = forme.map((q, i) => [i, i ? q.reduce((s, w, j) => s + (w / massimo * 1.25 - v[j]) ** 2, 0) : 9]).sort((x, y) => x[1] - y[1]); for (let i = 0; i < 4; i++) simili[k * 4 + i] = o[i][1] < o[0][1] + .22 ? o[i][0] : o[0][0]; }
}
function misura() {
  const d = Math.min(devicePixelRatio || 1, 2), W = mare.clientWidth, H = mare.clientHeight, [cw, ch] = largo.matches ? [6, 11] : [5, 9], a = Math.max(4, Math.round(cw * d)), b = Math.max(7, Math.round(ch * d)), C = Math.floor(W * d / a), R = Math.floor(H * d / b); if (C < 10 || R < 6) return false;
  if (f && f.C === C && f.R === R && f.a === a) return true;
  tela.width = C * a; tela.height = R * b; tela.style.width = C * a / d + "px"; tela.style.height = R * b / d + "px"; impara(a, b); f = { C, R, a, b, A: C * a / (R * b), d, cw: a / d, ch: b / d }; sotto.width = C * 2; sotto.height = R * 3; ora = new Uint8Array(C * R * 4); prima = new Uint8Array(C * R * 4); quando = new Float32Array(C * R); [fili, velo, bordo, raggi] = [0, 1, 2, 3].map(() => new Float32Array(C * R)); velo.fill(1);
  const T = tela.getBoundingClientRect(); if (largo.matches) voci.forEach(({ b }) => { // intorno a ogni nome il mare e il disegno si spengono piano, senza bordi
    const r = b.getBoundingClientRect(), cx = (r.left + r.right) / 2 - T.left, cy = (r.top + r.bottom) / 2 - T.top, mx = Math.max(0, r.width / 2 - 14), my = 3; for (let y = 0; y < R; y++) { const dy = Math.max(0, Math.abs((y + .5) * f.ch - cy) - my) * 1.5; if (dy < VELO) for (let x = 0; x < C; x++) { const dx = Math.max(0, Math.abs((x + .5) * f.cw - cx) - mx); if (dx < VELO) velo[y * C + x] *= liscio(.12, 1, Math.hypot(dx, dy) / VELO); } } });
  for (let r = 0, i = 0; r < R; r++) for (let c = 0; c < C; c++, i++) { const x = Math.abs(c / C * 2 - 1), y = Math.abs(r / R * 2 - 1); fili[i] = liscio(1.02, .55, x) * liscio(1.05, .5, y) * (.55 + .45 * caso(i * 1.7)); bordo[i] = liscio(1, .62, x) * liscio(1, .74, y); raggi[i] = Math.hypot(x * f.A, y); } return true;
}
// ---- un fotogramma
let chi = null, t = 0, T = 9, ritmo = 0, ultimo = 0, giro = 0, mosso = -1e9, sopra = false, origine = [0, 0]; const m = { x: .2, y: -.1, vivo: false }, punta = { x: .2, y: -.1 };
function dipingi() {
  const { C, R, A } = f, N = C * R; foglio.setTransform(1, 0, 0, 1, 0, 0); foglio.globalCompositeOperation = "source-over"; foglio.fillStyle = "#000"; foglio.fillRect(0, 0, C * 2, R * 3); foglio.setTransform(C / A, 0, 0, R * 1.5, C, R * 1.5); foglio.lineCap = foglio.lineJoin = "round";
  const o = (chi && DISEGNI[chi.chi](foglio, A, t, m, f)) || {}, M = o.fine && macchine[chi.chi], numero = M && 127 - NOMI.indexOf(chi.chi), D = foglio.getImageData(0, 0, C * 2, R * 3).data, W = C * 2, onde = T < 9 && !fermo.matches;
  for (let r = 0, i = 0; r < R; r++) for (let c = 0; c < C; c++, i++) {
    const p = i * 4;
    const q = onde ? T - quando[i] : 1; if (q < 0) { ora[p] = prima[p]; ora[p + 1] = prima[p + 1]; ora[p + 2] = prima[p + 2]; ora[p + 3] = prima[p + 3]; continue; }
    const sfuma = bordo[i] * (o.tondo ? liscio(1, o.tondo, raggi[i]) : 1); // il disegno finisce nel mare, non contro un bordo
    const mareQui = MARE * fili[i] * (1 + 1.1 * lume(c, r)) * (o.buio || 1); let R0 = 0, G0 = 0, B0 = 0, L = 0, s = 0, si = false, speciale = o.casella && o.casella(c, r, f);
    if (speciale) { s = speciale[0].charCodeAt(0) - 32; R0 = speciale[1]; G0 = speciale[2]; B0 = speciale[3]; si = true; }
    else if (!o.casella) { let chiave = 0; const v = [0, 0, 0, 0, 0, 0]; for (let k = 0; k < 6; k++) { const z = ((r * 3 + (k >> 1)) * W + c * 2 + (k & 1)) * 4, l = Math.max(D[z], D[z + 1], D[z + 2]); v[k] = l; if (l > L) { L = l; R0 = D[z]; G0 = D[z + 1]; B0 = D[z + 2]; } } si = L * sfuma > Math.max(20, 150 * mareQui); if (si) { for (let k = 0; k < 6; k++) chiave |= Math.round(v[k] / L * 3) << k * 2; s = simili[chiave * 4 + (i * 7 + r * 3 & 3)]; if (Math.min(...v) > L * .45) s |= 128; } }
    if (o.scritto) { const l = o.scritto(c, r, si, f); if (l) s = l.charCodeAt(0) - 32 | s & 128; }
    if (M) si = sfuma > .03 + .12 * caso(i * 1.3); // anche le ombre di un disegno fine
    if (M && si && q >= .16) { ora[p] = 255 * sfuma * velo[i]; ora[p + 3] = numero; continue; }
    if (si) { R0 *= sfuma; G0 *= sfuma; B0 *= sfuma; } else { const v = mareQui; if (!o.scritto || !(s & 127)) s = 65 + Math.floor(caso(i * 3.3 + 5) * 26); R0 = Math.max(150 * v, R0 * sfuma); G0 = Math.max(180 * v, G0 * sfuma); B0 = Math.max(176 * v, B0 * sfuma); } // le luci troppo deboli per un disegno tingono il mare: così non c'è un gradino
    if (q < .16) { s = 1 + Math.floor(caso(i + Math.floor(q * 25) * 37) * 94); const v = 1 + (.16 - q) * 5, k = bordo[i]; R0 = Math.min(255, R0 * v + 30 * k); G0 = Math.min(255, G0 * v + 38 * k); B0 = Math.min(255, B0 * v + 34 * k); }
    const k = velo[i]; ora[p] = R0 * k; ora[p + 1] = G0 * k; ora[p + 2] = B0 * k; ora[p + 3] = s;
  }
  if (o.testi && !(onde && T < 1)) for (const [x, y, parola, c] of o.testi) { const c0 = Math.round((x / A + 1) / 2 * C), r0 = Math.round((y + 1) / 2 * R); [...parola].forEach((l, k) => { const i = r0 * C + c0 + k; ora.set([...c.map(v => v * bordo[i] * velo[i]), l.charCodeAt(0) - 32], i * 4); }); }
  if (M) scrivi(M, chi.chi, t); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, tela.width, tela.height); gl.useProgram(programma); gl.bindVertexArray(vuoto); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tCaselle); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, C, R, 0, gl.RGBA, gl.UNSIGNED_BYTE, ora); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tAtlante);
  gl.uniform1i(U("caselle"), 0); gl.uniform1i(U("mie"), 1); gl.uniform2i(U("grande"), f.a, f.b); NOMI.forEach((n, i) => { const M = macchine[n], L = M ? { ...M.pronte(3 + i * 3, 2), scarto: M.scarto } : { casella: [1, 1] }; for (const k in L) gl[k === "casella" ? "uniform2iv" : "uniform1i"](U(k + i), L[k]); }); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, scritta ? scritta.lettere : tAtlante); gl.uniform1i(U("atlante"), 2);
  gl.uniform1i(U("alta"), tela.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// Le macchine dei disegni fini, una per persona. Si preparano quando si apre people, senza fermare niente: la fotografia, il programma per la scheda video e un giro a vuoto. Così il primo disegno non arriva a scatti.
let macchine = {}, pronte = {}, scritta = null; const lasciato = {}; // lasciato: a che punto era un disegno fine, così tornandoci riparte da lì
function scrivi(M, n, t) { const d = f.d, F = FINI[n], [cw, ch] = innerWidth < 600 && d > 1.4 ? [2.67, 4] : d > 1.4 ? [3.5, 5.5] : [4, 6], a = Math.max(3, Math.round(cw * d)), b = Math.max(5, Math.round(ch * d));
  M.misura(Math.ceil(tela.width / a) + (F.scorre || 0), Math.ceil(tela.height / b), a, b, d); const v = F.valori(m, t, M); M.scarto = v.scarto || 0; M.scrivi({ tempo: t, ...v }, M.foto); scritta = M; } // chi scorre ha una colonna in più, per il pezzetto di lettera che entra
const allestisci = n => pronte[n] ||= (async () => {
  const F = FINI[n], mie = macchine, M = Lettere.macchina(gl, { scena: F.scena + "\nvec4 scena(vec2 p) { return quadro((p * 2. - schermo) / schermo.y); }", uniformi: "uniform sampler2D foto; uniform float tempo, volta, corre, resto, nati, forza; uniform vec2 luce, verso, bracci, apre;", ...F.lettere });
  if (F.foto) { const im = foto[F.foto] || new Image(); im.src ||= `img/people/${F.foto}.webp`; await im.decode(); foto[F.foto] = im; M.foto = { foto: M.immagine(im) }; } await M.attendi(); if (mie !== macchine) return; scrivi(M, n, 6); mie[n] = M; if (chi?.chi === n) sveglia(true);
})().catch(e => { delete pronte[n]; console.warn("people: " + n, e); }); // senza rete restano i colori alla buona, e si riprova la volta dopo
const lume = (c, r) => { if (!m.vivo) return 0; const x = (c / f.C * 2 - 1) * f.A - m.x, y = r / f.R * 2 - 1 - m.y; return Math.exp(-(x * x + y * y) * 9); }; // il mare si accende un po' vicino al puntatore
const attiva = () => sezione.classList.contains("attiva");
function sveglia(anche) { if (!giro && attiva() && f && !gl.isContextLost() && (anche || !fermo.matches)) giro = requestAnimationFrame(passo); }
function passo(ms) {
  giro = 0; if (!attiva() || !f) return; const dt = ultimo ? Math.min(.05, (ms - ultimo) / 1000) : .016; ultimo = ms;
  const vivo = !fermo.matches && (sopra || voci.some(v => v.b === document.activeElement && v.b.matches(":focus-visible"))) && ms - mosso < 8000, meta = vivo ? 1 : 0; ritmo += (meta - ritmo) * (1 - Math.exp(-dt * 4)); if (Math.abs(ritmo - meta) < .01) ritmo = meta;
  T += dt; t = fermo.matches ? 6 : t + dt * (T < 2.6 ? 1 : ritmo); const k = 1 - Math.exp(-dt * 7), dx = punta.x - m.x, dy = punta.y - m.y; m.x += dx * k; m.y += dy * k; dipingi();
  if (!fermo.matches && (ritmo > 0 || T < durata || T < 2.6 || Math.abs(dx) + Math.abs(dy) > .004)) sveglia(); else ultimo = 0;
}
let durata = 0, scelto = null, vero = false; // vero: il disegno di adesso è partito con le sue lettere fini. Che cosa si vede sta scritto anche su .mare (data-chi, data-lettere): lo leggono le prove
function guarda(v, da) { // il nome e la domanda cambiano subito; l'onda parte appena il disegno è pronto
  mosso = performance.now(); if (v === scelto) return sveglia(); scelto = v; voci.forEach(o => { o.li.classList.toggle("su", o === v); o.b.setAttribute("aria-pressed", o === v); }); dice.textContent = v.nota; dice.classList.toggle("specchio", v.chi === "leonardo"); // lui scriveva da destra a sinistra
  if (!f) return; if (!FINI[v.chi] || macchine[v.chi]) return parte(v, da); const via = () => { if (scelto === v && f) parte(v, da); }, basta = setTimeout(via, 400); allestisci(v.chi).then(() => { clearTimeout(basta); via(); }); // con la rete lenta si comincia con i colori alla buona, e l'onda ripassa quando il disegno arriva
}
function parte(v, da) {
  const c = !!macchine[v.chi]; if (v === chi && c === vero) return sveglia(true); vero = c; mare.dataset.chi = v.chi; mare.dataset.lettere = c ? "fini" : "grandi"; prima.set(ora); if (chi && FINI[chi.chi]) lasciato[chi.chi] = t; chi = v; t = lasciato[v.chi] || 0; T = 0;
  const q = da || [f.C / 2, f.R / 2]; durata = 0; for (let r = 0, i = 0; r < f.R; r++) for (let c = 0; c < f.C; c++, i++) { const x = (c - q[0]) / f.C, y = (r - q[1]) / f.C * f.ch / f.cw, d = Math.hypot(x, y) / VELOCE + caso(i * 2.1) * .26; quando[i] = d; if (d > durata) durata = d; } durata += .2; sveglia(true);
}
const casella = b => { if (!f) return; const T = tela.getBoundingClientRect(), r = b.getBoundingClientRect(); return [(r.left + r.width / 2 - T.left) / f.cw, limita((r.top + r.height / 2 - T.top) / f.ch, 0, f.R)]; };
voci.forEach(v => { let intento = 0; v.b.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") intento = setTimeout(() => guarda(v, casella(v.b)), 60); }); v.b.addEventListener("pointerleave", () => clearTimeout(intento)); v.b.addEventListener("focus", () => { if (v.b.matches(":focus-visible")) guarda(v, casella(v.b)); }); v.b.addEventListener("click", () => guarda(v, casella(v.b))); });
const segui = e => { const r = tela.getBoundingClientRect(); punta.x = limita(((e.clientX - r.left) / r.width * 2 - 1) * f.A, -f.A, f.A); punta.y = limita((e.clientY - r.top) / r.height * 2 - 1, -1, 1); m.vivo = sopra = true; mosso = performance.now(); sveglia(); };
for (const z of [mare, lista]) { z.addEventListener("pointermove", e => { if (f && (e.pointerType === "mouse" || z === mare)) segui(e); }); z.addEventListener("pointerdown", e => { if (f && z === mare) segui(e); }); z.addEventListener("pointerleave", () => { sopra = false; }); z.addEventListener("pointercancel", () => { sopra = false; }); }
async function apri() { if (!attiva()) return; if (!accendi()) return rinuncia(); await document.fonts.load('700 12px "JetBrains Mono"'); if (!attiva() || !misura()) return; const v = scelto || voci.find(v => v.chi === PRIMO) || voci[0]; if (v === chi) sveglia(true); else { scelto = null; guarda(v); } // scelto prima che ci fosse tutto: si comincia da quello
  if (!navigator.connection?.saveData) setTimeout(async () => { for (const n of NOMI) if (f && attiva()) await allestisci(n); }, 600); }
addEventListener("cambiosezione", apri); let attesa = 0; addEventListener("resize", () => { clearTimeout(attesa); attesa = setTimeout(apri, 140); }); apri();
})();
