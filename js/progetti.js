// projects: tre domande e tre figure che rispondono a chi le guarda. Da sole non si muovono.
// Su uno schermo largo sta tutto in una finestra: a sinistra le domande, a destra la figura di quella che si guarda. Altrimenti sono una sotto l'altra.
// Le lettere sono quelle dei quadri della home, ma qui le disegna il browser, partendo da due immagini piccole (img/projects/).
(() => {
const sezione = document.querySelector("#projects"), $ = s => sezione.querySelector(s), $$ = s => [...sezione.querySelectorAll(s)];
const RAMPA = " .'`,:;Ili><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$", CW = 3.6, CH = 6;
const ferme = matchMedia("(prefers-reduced-motion: reduce)"), larga = matchMedia("(min-width: 900px)");
let d = 1; // pixel veri per ogni pixel della pagina
const foglio = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const penna = (t, peso = 400) => { const c = t.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0); c.font = `${peso} ${CH}px "JetBrains Mono"`; c.textBaseline = "top"; return c; };
const mescola = (a, caso) => { for (let i = a.length - 1; i > 0; i--) { const j = caso() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const misura = (t, C, R) => { t.width = Math.round(C * CW * d); t.height = Math.round(R * CH * d); t.style.width = C * CW + "px"; t.style.height = R * CH + "px"; };

// Un'immagine in lettere: una per quadretto, più fitta dove c'è luce, un tratto dove c'è un bordo.
function leggi(im, C, R) {
  const s = foglio(C, R), g = s.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, C, R);
  const D = g.getImageData(0, 0, C, R).data, P = new Float32Array(C * R), out = new Array(C * R), lum = i => (D[i * 4] * .299 + D[i * 4 + 1] * .587 + D[i * 4 + 2] * .114) / 255;
  for (let i = 0; i < C * R; i++) P[i] = Math.pow(lum(i), .62);
  const a = (x, y) => P[Math.max(0, Math.min(R - 1, y)) * C + Math.max(0, Math.min(C - 1, x))];
  for (let y = 0, i = 0; y < R; y++) for (let x = 0; x < C; x++, i++) {
    const p = P[i], v = Math.max(.04, lum(i)), dx = a(x + 1, y) - a(x - 1, y), dy = a(x, y + 1) - a(x, y - 1), bordo = Math.hypot(dx, dy) > .2 && p < .7, w = (Math.atan2(dy, dx) * 180 / Math.PI + 180) % 180;
    const q = (.16 + 1.02 * p) / v * 255, c = k => Math.max(0, Math.min(255, (v + (D[i * 4 + k] / 255 - v) * 1.25) * q)) | 0; // i quadri sono scuri: più luce, stessi colori
    out[i] = [bordo ? (w < 22.5 || w >= 157.5 ? "|" : w < 67.5 ? "/" : w < 112.5 ? "-" : "\\") : RAMPA[Math.min(RAMPA.length - 1, (.1 + .9 * p) * RAMPA.length | 0)], c(0), c(1), c(2), p, bordo];
  }
  return out;
}

// 1. La porta: sta socchiusa, e dietro c'è solo testo. La luce che esce scalda lo spigolo dell'anta, gli stipiti e il pavimento. A chi arriva si apre.
const porta = $(".uscio"), ingresso = $(".ingresso"), vie = $$(".vie button"), file = $(".file"), riga = $(".aggiunta"), postilla = $(".postilla"), voce = $(".voce");
const LEGNO = [[34, 18, 12], [190, 110, 62], [255, 208, 132]]; // le scanalature, il legno, il filo che prende luce: nel quadro la porta è bianca
// La luce sul pavimento con l'anta aperta di tanti gradi: passa fra lo stipite (x0) e lo spigolo dell'anta, e viene da una lampada in fondo alla stanza, mai tanto di lato da uscire dal foglio. Risponde gli angoli della macchia, da dare a clip-path
function macchia(gradi, x0, cardine, alto, lunga, sposta) {
  const s = getComputedStyle(porta), P = parseFloat(s.perspective), [ox, oy] = s.perspectiveOrigin.split(" ").map(parseFloat), a = gradi * Math.PI / 180, largo = cardine - x0, k = P / (P - largo * Math.sin(a));
  const x = ox + (cardine - largo * Math.cos(a) - ox) * k, y = oy + (alto - oy) * k - alto, dietro = lunga * 1.25, lampada = x0 + Math.min(largo * .72, (x0 + sposta) * 1.25), va = (px, py) => px + (px - lampada) * (lunga - py) / (py + dietro);
  return [[x0, 0], [x, 0], [x, y], [va(x, y), lunga], [va(x0, 0), lunga]].map(([x, y]) => `${(x + sposta).toFixed(1)}px ${y.toFixed(1)}px`).join(", ");
}
function disegnaPorta(im) {
  const B = 5, C = Math.round(porta.clientWidth / CW), R = Math.round(porta.clientHeight / CH), stretta = porta.clientWidth < 150, F = stretta ? 5 : 13, E = stretta ? 0 : Math.round(C * .5), c1 = C - 2 * B, r1 = R - B; // B: lo stipite; F: le righe di luce sul pavimento; E: di quanto esce a sinistra
  const tinta = (c, ...q) => c.fillStyle = `rgb(${q.map(v => Math.min(255, v) | 0)})`, vicino = (x, l) => Math.exp(-x / l), tra = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const anta = $(".anta"); misura(anta, c1, r1); anta.style.left = B * CW + "px"; anta.style.top = B * CH + "px";
  const a = penna(anta, 700); a.fillStyle = "#140c08"; a.fillRect(0, 0, c1 * CW, r1 * CH);
  const netta = Math.max(1.15, 58 / c1); // da piccola i riquadri si perderebbero: più contrasto
  leggi(im, c1, r1).forEach(([k, r, g, b, p], i) => { // davanti è in ombra; la luce la prende di taglio, e dal pavimento
    const x = i % c1, y = i / c1 | 0, u = x / c1, v = 1 - y / r1, ottone = r - b > (stretta ? 34 : 70), q = .77 + (p - .77) * netta, t = (q - .34) / .43, f = (q - .8) / .14;
    const luce = .62 + .24 * (1 - u) + .34 * vicino(u, .12) + .42 * vicino(v, .15) * vicino(u, .8), legno = j => tra(tra(LEGNO[0][j], LEGNO[1][j], t), LEGNO[2][j], f) * luce + (x ? 0 : [70, 60, 20][j]);
    tinta(a, ...(!ottone ? [0, 1, 2].map(legno) : stretta ? [255, 208, 113] : [r, g, b])); a.fillText(ottone && stretta ? "=" : k, x * CW, y * CH);
  });
  const muro = $(".stipite"); misura(muro, C, R); const m = penna(muro, 700); // tre modanature: verso il vano sono dorate, soprattutto dal lato aperto
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    const lato = Math.min(x, C - 1 - x), e = Math.min(lato, y); if (e >= B) continue;
    const sopra = y < lato, k = [.27, .50, .24, .59, .29][e], oro = [.05, .20, .25, .70, 1][e] * (sopra ? .30 + .70 * vicino(x / C, .4) : (x < B ? 1 : .16) * (.55 + .45 * y / R));
    tinta(m, ...[200, 160, 74].map((q, j) => LEGNO[1][j] * k + q * oro)); m.fillText(sopra ? "=H=H_"[e] : "|H|H|"[e], x * CW, y * CH);
  }
  const testo = "- coffee [date:: 2026-12-22] [amount:: 3.2] #cat/food   204,2026-12-22,21:10,,,study   mood: 7   sleep_hours: 7.4   - walked to the lake, cold   ", scrivi = (c, x, y, q, colore) => { c.globalAlpha = Math.min(1, q); c.fillStyle = colore; c.fillText(testo[(y * 37 + x) % testo.length], x * CW, y * CH); };
  const luce = $(".luce"); misura(luce, C, R); const l = penna(luce); // più viva al centro, come una stanza accesa
  for (let y = B; y < R; y++) for (let x = B; x < C - B; x++) { const u = (x - B) / c1, v = y / R, q = .80 + .55 * Math.exp(-((u - .34) ** 2 * 4 + (v - .62) ** 2 * 5)); scrivi(l, x, y, q, q > 1.02 ? "#ffe6ad" : "#ffc95c"); }
  const terra = $(".pavimento"); misura(terra, E + C, F); terra.style.left = -E * CW + "px"; terra.style.top = R * CH + "px"; const t = penna(terra);
  for (let y = 0; y < F; y++) for (let x = 0; x < E + C; x++) { const q = 1.15 * (1 - y / F) ** 1.1; if (q > .02) scrivi(t, x, y, q, y < 4 ? "#ffd77e" : "#e8ad48"); }
  for (const [nome, come] of [["--stretto", "--socchiusa"], ["--largo", "--spalancata"]]) porta.style.setProperty(nome, macchia(parseFloat(getComputedStyle(porta).getPropertyValue(come)), B * CW, (C - B) * CW, R * CH, F * CH, E * CW));
}
const nuovo = (n, dove, a) => { const e = dove.appendChild(document.createElementNS("http://www.w3.org/2000/svg", n)); for (const k in a) e.setAttribute(k, a[k]); return e; };
const svg = nuovo("svg", ingresso, { "aria-hidden": true }), caldo = nuovo("linearGradient", svg, { id: "caldo", gradientUnits: "userSpaceOnUse" }); // vicino alla porta i fili prendono la sua luce
nuovo("stop", caldo, { class: "fredda" }); nuovo("stop", caldo, { class: "calda", offset: 1 }); ingresso.prepend(svg);
const fili = vie.map(() => nuovo("path", svg, { stroke: "url(#caldo)" })), accesi = vie.map(() => nuovo("path", svg, { class: "acceso" })); // quello della via scelta si accende sopra gli altri
function tendi() { // un filo per via, dal suo nome alla maniglia
  const o = ingresso.getBoundingClientRect(), p = porta.getBoundingClientRect(), mx = p.left - o.left - 7, my = p.top - o.top + p.height * .5;
  caldo.setAttribute("x1", mx - 74); caldo.setAttribute("x2", mx);
  vie.forEach((v, i) => { const r = document.createRange(); r.selectNodeContents(v.querySelector("b")); const t = r.getBoundingClientRect(), x = t.right - o.left + 12, y = t.top - o.top + t.height / 2, m = Math.max(x + 10, mx - 34);
    for (const f of [fili[i], accesi[i]]) f.setAttribute("d", `M${x} ${y}H${m - 8}C${m + 10} ${y} ${m - 2} ${my} ${mx} ${my}`); });
}
let batte = 0, scelta = null;
function entra(v) {
  if (v === scelta) return; scelta = v; clearInterval(batte);
  vie.forEach((b, i) => { b.classList.toggle("su", b === v); accesi[i].classList.toggle("su", b === v); });
  porta.classList.add("aperta"); file.textContent = v.dataset.file; postilla.textContent = "";
  const t = v.dataset.riga, nota = v.dataset.nota || "", fine = () => { clearInterval(batte); riga.textContent = t; postilla.textContent = nota; };
  voce.textContent = `${v.dataset.file}: ${t}. ${nota}`.trim(); // i lettori di schermo la sentono intera, non una lettera alla volta
  if (ferme.matches) return fine();
  let n = 0; riga.textContent = ""; batte = setInterval(() => { n += 2; if (n >= t.length) fine(); else riga.textContent = t.slice(0, n); }, 16);
}
vie.forEach(v => { v.addEventListener("pointerenter", e => e.pointerType === "mouse" && entra(v)); v.addEventListener("focus", () => entra(v)); v.addEventListener("click", () => entra(v)); });
porta.addEventListener("pointerenter", e => e.pointerType === "mouse" && vita[0]()); porta.addEventListener("click", () => vita[0]()); // anche la porta stessa: con il mouse o con un dito

// 2. Le parole: una pagina di Martin Eden, che le appendeva allo specchio per non dimenticarle. Le undici che restano sono scelte, le altre se ne vanno a caso.
const RESTANO = [98, 99, 100, 104, 155, 162, 189, 191, 193, 194, 195];
const pagina = $(".pagina-eden"), fasi = $$(".oblio tbody tr"), parole = pagina.textContent.trim().split(/\s+/).map(w => { const e = document.createElement("i"); e.textContent = w; return e; });
pagina.replaceChildren(...parole.flatMap(e => [e, " "]));
let seme = 42; const caso = () => (seme = (seme * 1103515245 + 12345) % 2147483648) / 2147483648; // sempre lo stesso ordine: chi se n'è andato non torna alla riga dopo
const ordine = mescola(parole.map((_, i) => i).filter(i => !RESTANO.includes(i)), caso);
function dimentica(r) {
  const p = parseInt(r.cells[0].textContent), via = new Set(ordine.slice(0, parole.length * p / 100 | 0));
  parole.forEach((e, i) => e.classList.toggle("persa", via.has(i))); pagina.classList.toggle("quasi", p >= 90);
  fasi.forEach(x => { x.classList.toggle("su", x === r); x.querySelector("button").setAttribute("aria-pressed", x === r); });
}
let perde = 0;
function svuota(daCapo) { // indicando la domanda la pagina perde le parole un passo alla volta, fino alle undici; tornandoci da un'altra ricomincia
  clearInterval(perde); if (ferme.matches) return dimentica(fasi[fasi.length - 1]); if (daCapo) dimentica(fasi[0]); let i = fasi.findIndex(r => r.classList.contains("su"));
  perde = setInterval(() => { if (++i < fasi.length && domande[1].classList.contains("su") && sezione.classList.contains("attiva")) dimentica(fasi[i]); else clearInterval(perde); }, 420);
}
const scegli = r => { clearInterval(perde); dimentica(r); };
fasi.forEach(r => { r.addEventListener("pointerenter", e => e.pointerType === "mouse" && scegli(r)); r.addEventListener("click", () => scegli(r)); r.querySelector("button").addEventListener("focus", () => scegli(r)); });
dimentica(fasi[0]);

// 3. Il pittore: uno schizzo spento, che prende colore dove lo si guarda e poi resta dipinto.
const studio = $(".studio"), tela = studio.querySelector("canvas"), stato = $(".stato");
let quadro = null, guarda = false, giro = 0, sosta = 0, px = 0, py = 0;
const quanto = () => { const s = tela.style, w = s.width, h = s.height; s.width = s.height = ""; const l = tela.clientWidth; s.width = w; s.height = h; return l; }; // la larghezza che gli dà il foglio di stile
function disegnaQuadro(im) {
  const C = Math.floor(quanto() / CW), R = Math.round(C * CW * im.height / im.width / CH), L = leggi(im, C, R), gia = quadro && quadro.quanti >= quadro.n;
  misura(tela, C, R); studio.classList.remove("pronto");
  const finito = foglio(tela.width, tela.height), f = penna(finito), c = penna(tela), q = quadro = { C, R, n: C * R, c, finito, fatto: new Uint8Array(C * R), quanti: 0, sigma: 9, buchi: null, pronto: false };
  let y = 0;
  (function righe() { // un po' alla volta, così la pagina resta pronta
    if (q !== quadro) return; // intanto la finestra è cambiata
    for (const fine = performance.now() + 7; y < R && performance.now() < fine; y++) for (let x = 0; x < C; x++) {
      const [k, r, g, b, p, bordo] = L[y * C + x]; f.fillStyle = `rgb(${r},${g},${b})`; f.fillText(k, x * CW, y * CH);
      c.globalAlpha = bordo ? .5 : .08 + .2 * p; c.fillStyle = "#9fb0ad"; c.fillText(k, x * CW, y * CH);
    }
    if (y < R) return requestAnimationFrame(righe);
    c.globalAlpha = 1; q.pronto = true; studio.classList.add("pronto");
    if (gia) for (let i = 0; i < q.n; i++) dipingi(i); else if (guarda) riprendi();
  })();
}
function dipingi(i) {
  const { C, c, finito, fatto } = quadro, x = Math.round(i % C * CW * d), y = Math.round((i / C | 0) * CH * d), w = Math.ceil(CW * d), h = CH * d;
  fatto[i] = 1; quadro.quanti++; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(x, y, w, h); c.drawImage(finito, x, y, w, h, x, y, w, h); c.restore();
}
const riprendi = () => { giro = giro || requestAnimationFrame(passo); };
function passo() {
  giro = 0; const q = quadro; if (!guarda || !q || !q.pronto || q.quanti >= q.n || !sezione.classList.contains("attiva")) return;
  const { C, R, n, fatto } = q, N = Math.max(30, n / 84 | 0); let gia = 0; // circa sette secondi, su ogni schermo
  for (let k = 0; k < N; k++) { // attorno allo sguardo, e più lontano quando lì ha finito
    const a = Math.random() * 6.283, r = q.sigma * Math.sqrt(-2 * Math.log(1 - Math.random())), x = px * C + Math.cos(a) * r | 0, y = py * R + Math.sin(a) * r * CW / CH | 0;
    if (x < 0 || y < 0 || x >= C || y >= R) continue; const i = y * C + x; if (fatto[i]) gia++; else dipingi(i);
  }
  q.sigma = Math.max(9, Math.min(C, q.sigma * (gia > N * .55 ? 1.03 : .985)));
  if (q.quanti > n * .7) { // verso la fine riempie i buchi rimasti, dovunque siano
    if (!q.buchi) q.buchi = mescola([...fatto.keys()].filter(i => !fatto[i]), Math.random);
    for (let k = 0; k < N / 4 && q.buchi.length;) { const i = q.buchi.pop(); if (!fatto[i]) { dipingi(i); k++; } }
  }
  stato.textContent = q.quanti >= n ? "finished. see?" : `he only paints while you're looking. ${q.quanti / n * 100 | 0}%`; riprendi();
}
const verso = e => { const b = tela.getBoundingClientRect(); px = (e.clientX - b.left) / b.width; py = (e.clientY - b.top) / b.height; clearTimeout(sosta); guarda = true; riprendi(); };
tela.addEventListener("pointermove", e => e.pointerType === "mouse" && verso(e)); tela.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") guarda = false; });
for (const t of ["touchstart", "touchmove"]) tela.addEventListener(t, e => verso(e.touches[0]), { passive: true });
for (const t of ["touchend", "touchcancel"]) tela.addEventListener(t, () => { sosta = setTimeout(() => guarda = false, 1400); }, { passive: true });

// Le domande: su uno schermo largo se ne accende una alla volta, passandoci sopra, con un clic o da tastiera (Tab e frecce), e la sua figura prende vita.
const domande = $$(".domanda");
function accendi(n) { domande.forEach((a, i) => { a.classList.toggle("su", i === n); const b = a.querySelector("h3 button"); if (b) b.setAttribute("aria-expanded", i === n); }); }
const vita = [() => scelta || entra(vie[0]), svuota, () => { px = .42; py = .58; clearTimeout(sosta); guarda = true; riprendi(); }];
function mostra(n) { if (!larga.matches) return; const nuova = !domande[n].classList.contains("su"); accendi(n); vita[n](nuova); }
function veste() { // il titolo è un bottone solo dove serve a qualcosa
  domande.forEach((a, n) => { const h = a.querySelector("h3"), b = h.querySelector("button"); if (larga.matches === !!b) return; if (b) return h.replaceChildren(...b.childNodes);
    const k = document.createElement("button"); k.type = "button"; k.append(...h.childNodes); k.setAttribute("aria-controls", a.querySelector(".figura").id = `figura-${n + 1}`); h.append(k);
    k.addEventListener("focus", () => mostra(n)); k.addEventListener("blur", () => { if (n === 2) guarda = false; }); });
  accendi(Math.max(0, domande.findIndex(a => a.classList.contains("su"))));
}
domande.forEach((a, n) => {
  let indugio = 0; const testi = [a.querySelector("h3"), a.querySelector(".risposta")]; // la pausa: andando verso la figura si passa sopra le altre domande
  for (const e of testi) { e.addEventListener("pointerenter", x => { if (x.pointerType === "mouse") indugio = setTimeout(() => mostra(n), 110); }); e.addEventListener("pointerleave", () => { clearTimeout(indugio); if (n === 2 && !a.querySelector("h3 button:focus")) guarda = false; }); e.addEventListener("click", () => mostra(n)); }
  a.addEventListener("focusin", e => { if (larga.matches && !e.target.closest("h3")) accendi(n); });
  a.addEventListener("keydown", e => { const v = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!v || !e.target.closest("h3") || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); domande[(n + v + 3) % 3].querySelector("h3 button").focus(); });
});
veste(); larga.addEventListener("change", veste); sezione.classList.add("viva");

// Si disegna la prima volta che la sezione si apre, e di nuovo quando la finestra cambia misure.
const carica = nome => { const im = new Image(); im.src = `img/projects/${nome}.webp`; return im.decode().then(() => im); };
let immagini = null, misure = "", attesa = 0;
async function disegna() {
  if (!sezione.classList.contains("attiva")) { guarda = false; return; }
  tendi(); const m = [porta.clientWidth, porta.clientHeight, quanto(), devicePixelRatio].join(); if (m === misure) return; misure = m;
  try {
    const [anta, scena] = await (immagini = immagini || Promise.all([carica("porta"), carica("pittore"), ...["400", "700"].map(p => document.fonts.load(`${p} ${CH}px "JetBrains Mono"`))]));
    if (m !== misure || !sezione.classList.contains("attiva")) { if (m === misure) misure = ""; return; }
    d = Math.min(2, devicePixelRatio || 1); disegnaPorta(anta); porta.classList.add("pronta"); disegnaQuadro(scena); tendi();
  } catch (e) { immagini = null; misure = ""; } // senza rete: si riprova alla prossima apertura
}
addEventListener("cambiosezione", disegna); addEventListener("resize", () => { tendi(); clearTimeout(attesa); attesa = setTimeout(disegna, 200); });
document.fonts.ready.then(tendi); disegna();
})();
