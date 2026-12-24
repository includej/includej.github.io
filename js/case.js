// Le casette sul fiume in fondo a whoami: una casa per contatto, più qualche vicino. Si disegnano in piccolo (2x2 pixel per lettera)
// e ogni quadretto diventa una lettera del suo colore, come i quadri della home. Stanno ferme: si accendono al passaggio del mouse.
(() => {
const sezione = document.querySelector("#whoami"), molo = sezione && sezione.querySelector(".molo");
if (!molo) return;

// larghezza, altezza, tinta, porta. I contatti prendono la loro dalla lista (data-casa); l'ultima ha una finestra sempre accesa.
const CASE = [[136, 176, "#6b5846", "#2f3d33"], [150, 212, "#8f3329", "#20303a"], [160, 190, "#b23f30", "#1f4636"], [164, 236, "#cf922f", "#234a68"],
  [164, 204, "#44775a", "#7d2f26"], [160, 222, "#d9caa6", "#4b3a5e"], [150, 186, "#8a3a30", "#2c3d33"], [136, 206, "#4d7287", "#7a2f2a"]];
const ULTIMA = CASE.length - 1, ALTA = 236, ACQUA = 178, NOMI = 96; // ALTA: la casa più alta; ACQUA: quanta al massimo; NOMI: lo spazio per fumo e nomi sopra i tetti, se ce n'è
const RAMPA = " .'`,:;Ili><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$";
const ferme = matchMedia("(prefers-reduced-motion: reduce)");
const contatti = new Map([...molo.querySelectorAll(".recapiti li")].map(li => [+li.dataset.casa, li]));
const nomeDi = i => contatti.has(i) ? contatti.get(i).querySelector("b").textContent : "";

const tela = document.createElement("canvas"), c = tela.getContext("2d");
const bozza = document.createElement("canvas"), g = bozza.getContext("2d", { willReadFrequently: true });
tela.setAttribute("aria-hidden", "true");
molo.prepend(tela);
const luce = CASE.map(() => 0), meta = CASE.map(() => 0);
let W = 0, H = 0, k = 1, riva = 0, nomi = NOMI, sposta = new Map(), CW = 3.6, CH = 6, colonne = 0, righe = 0, q = 1, stretto = false, posti = [], prima = null;

const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
const misto = (a, b, t) => { const p = rgb(a), r = rgb(b); t = Math.max(0, Math.min(1, t)); return "#" + p.map((x, i) => Math.round(x + (r[i] - x) * t).toString(16).padStart(2, "0")).join(""); };
const sfuma = (grad, ...punti) => { punti.forEach(([p, col]) => grad.addColorStop(p, col)); return grad; };
const lineare = (x0, y0, x1, y1, ...p) => sfuma(g.createLinearGradient(x0, y0, x1, y1), ...p);
const tondo = (x, y, r, ...p) => sfuma(g.createRadialGradient(x, y, 0, x, y, r), ...p);
const area = (...punti) => { g.beginPath(); punti.forEach(p => g.lineTo(...p)); g.fill(); };
const ovale = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };

function finestra(x, y, w, h, l, tinta, calda) {
  g.fillStyle = misto("#e6e2d2", tinta, .35); g.fillRect(x - 3 * k, y - 3 * k, w + 6 * k, h + 6 * k);
  if (l > .02) { g.globalAlpha = l * .55; g.fillStyle = tondo(x + w / 2, y + h / 2, w * 1.5, [0, calda], [1, calda + "00"]); g.fillRect(x - w, y - w, w * 3, h + w * 2); g.globalAlpha = 1; }
  g.fillStyle = misto("#141b20", calda, l); g.fillRect(x, y, w, h);
  g.fillStyle = misto("#39444a", "#8a5a24", l); g.fillRect(x + w / 2 - 1.2 * k, y, 2.4 * k, h); g.fillRect(x, y + h * .42, w, 2 * k);
}

// chi sta dietro la porta
const DENTRO = {
  linkedin(x, w) { const px = x + w * .62; g.strokeStyle = g.fillStyle = "#1b110b"; g.lineWidth = 2.6 * k; g.strokeRect(px - 4.5 * k, riva - 25 * k, 9 * k, 8 * k); g.fillRect(px - 11 * k, riva - 19 * k, 22 * k, 17 * k); g.fillStyle = "#f0c96a"; g.fillRect(px - 2.4 * k, riva - 13 * k, 4.8 * k, 4 * k); }, // una valigetta
  mail(x, w) { for (let a = 0; a < 4; a++) { const px = x + w * .38 + a % 2 * 3 * k, y = riva - a * 7 * k; g.fillStyle = "#fffaf0"; g.fillRect(px, y - 6 * k, 17 * k, 6 * k); g.fillStyle = "#8a5a24"; g.fillRect(px, y - k, 17 * k, 1.4 * k); } },
  github(x, w) { // un gatto
    g.save(); g.translate(x + w * .64, riva); g.scale(.44 * k, .44 * k); g.fillStyle = "#120c08"; ovale(0, -26, 21, 27); ovale(0, -60, 17, 15);
    for (const d of [-1, 1]) area([d * 16, -62], [d * 15, -88], [d * 2, -72]);
    g.fillStyle = "#d8f07a"; for (const d of [-1, 1]) g.fillRect(d * 8 - 4, -64, 8, 8);
    g.restore();
  },
  instagram(x, w) { const px = x + w * .66; g.fillStyle = "#1b110b"; ovale(px, riva - 31 * k, 5.5 * k, 6.5 * k); ovale(px, riva, 9 * k, 25 * k); g.fillStyle = "#fff"; g.fillRect(px - 3 * k, riva - 32 * k, 6 * k, 3.4 * k); },
};

function casa(i, t) {
  const { x, w, h } = posti[i], [, , tinta, legno] = CASE[i], l = luce[i], nome = nomeDi(i), y = riva - h, gronda = y + w * .3;
  const tv = nome === "twitch", trema = tv && !ferme.matches ? .6 + .4 * Math.sin(t / 83) * Math.sin(t / 31) : 1, calda = tv ? "#a9beff" : "#ffd071", vivo = l * trema;
  // muro di assi, più scuro in basso
  g.fillStyle = lineare(x, y, x + w, y + h * .5, [0, misto(tinta, "#ffffff", .1)], [.4, tinta], [1, misto(tinta, "#0c1013", .5)]);
  area([x, riva], [x, gronda], [x + w / 2, y], [x + w, gronda], [x + w, riva]);
  g.save(); g.clip();
  g.fillStyle = "rgba(0,0,0,.2)"; for (let a = x + 9 * k; a < x + w; a += 9 * k) g.fillRect(a, y, 2 * k, h);
  g.fillStyle = "rgba(0,0,0,.38)"; area([x, gronda + 13 * k], [x + w / 2, y + 13 * k], [x + w, gronda + 13 * k], [x + w, gronda], [x + w / 2, y], [x, gronda]);
  g.fillStyle = lineare(0, riva - h * .35, 0, riva, [0, "rgba(8,11,13,0)"], [1, "rgba(8,11,13,.42)"]); g.fillRect(x, y, w, h);
  g.restore();
  g.strokeStyle = "#e6edf0"; g.lineWidth = 6 * k; g.lineJoin = "round"; // neve sul tetto
  g.beginPath(); g.moveTo(x - 3 * k, gronda + 2 * k); g.lineTo(x + w / 2, y - k); g.lineTo(x + w + 3 * k, gronda + 2 * k); g.stroke();
  if (nome) { // il camino: solo dove abita qualcuno
    const cx = x + w * .7, cy = y + w * .3 * .48 - 24 * k; g.fillStyle = lineare(cx, 0, cx + 13 * k, 0, [0, "#8a5a48"], [1, "#4a2f27"]); g.fillRect(cx, cy, 13 * k, 30 * k);
    g.fillStyle = "#e6edf0"; g.fillRect(cx - 2 * k, cy - 4 * k, 17 * k, 5 * k);
  }
  const fw = w * .16, su = gronda + 14 * k, piano = (riva - 66 * k - su) / 2;
  finestra(x + w / 2 - fw * .42, y + w * .3 * .52, fw * .84, fw * .95, vivo * .8, tinta, calda);
  for (let r = 0; r < 2; r++) for (let a = 0; a < 3; a++) finestra(x + w * (.2 + a * .3) - fw / 2, su + r * piano, fw, piano * .66, i === ULTIMA && r === 1 && a === 2 ? .92 : vivo * ((a + r * 2 + i) % 4 === 3 ? .2 : 1), tinta, calda);
  for (const a of [.2, .8]) finestra(x + w * a - fw / 2, riva - 50 * k, fw, 27 * k, vivo * .9, tinta, calda);
  // la porta: stipite chiaro, luce dentro, anta che si apre (quella di twitch appena), gradino
  const pw = 30 * k, ph = 52 * k, px = x + w / 2 - pw / 2, py = riva - ph, aperta = l * (tv ? .16 : .8);
  g.fillStyle = misto("#efe9d6", tinta, .15); g.fillRect(px - 5 * k, py - 6 * k, pw + 10 * k, ph + 6 * k);
  g.fillStyle = misto("#0b0a09", calda, vivo); g.fillRect(px, py, pw, ph);
  if (l > .02 && DENTRO[nome]) {
    g.save(); g.beginPath(); g.rect(px, py, pw, ph); g.clip();
    g.fillStyle = tondo(px + pw * .6, py + ph * .4, ph * .7, [0, `rgba(255,246,214,${l})`], [1, `rgba(214,126,44,${l})`]); g.fillRect(px, py, pw, ph);
    g.globalAlpha = l; DENTRO[nome](px, pw); g.restore();
  }
  const aw = pw * Math.cos(aperta * 1.35);
  g.fillStyle = lineare(px, py, px + aw, riva, [0, misto(legno, "#ffffff", .3)], [1, misto(legno, "#000000", .15)]);
  area([px, py], [px + aw, py + ph * .1 * aperta], [px + aw, riva - ph * .06 * aperta], [px, riva]);
  g.fillStyle = misto(legno, "#000000", .5); for (const [a, b] of [[.12, .3], [.52, .34]]) g.fillRect(px + aw * .22, py + ph * a, aw * .56, ph * b);
  g.fillStyle = "#f0c96a"; g.fillRect(px + aw * .8, py + ph * .5, 3.6 * k, 4 * k);
  g.fillStyle = "#39322a"; g.fillRect(px - 9 * k, riva - 3 * k, pw + 18 * k, 5 * k);
  if (l > .02) { g.globalAlpha = vivo; g.fillStyle = lineare(px - 20 * k, 0, px + pw + 20 * k, 0, [0, calda + "00"], [.5, calda], [1, calda + "00"]); g.fillRect(px - 20 * k, riva - k, pw + 40 * k, 6 * k); g.globalAlpha = 1; }
}

// Disegna la fascia fra le colonne di lettere c0 e c1: case, molo, riflesso; poi la traduce in lettere.
function dipingi(t, c0 = 0, c1 = colonne, aPezzi) {
  const da = c0 * CW, a = c1 * CW, X = c0 * 2, L = (c1 - c0) * 2, alta = bozza.height, ey = alta / H;
  g.setTransform(bozza.width / W, 0, 0, ey, 0, 0);
  g.save(); g.beginPath(); g.rect(da, 0, a - da, H); g.clip(); g.clearRect(da, 0, a - da, H);
  posti.forEach((p, i) => { if (p && p.x < a + 10 && p.x + p.w > da - 10) casa(i, t); });
  g.fillStyle = "#2a2119"; g.fillRect(0, riva, W, 7 * k); g.fillStyle = "#4b3d2e"; g.fillRect(0, riva, W, 2.4 * k);
  g.restore();
  // l'acqua: le righe di sopra capovolte, un po' spostate, sempre più scure
  const ya = Math.round((riva + 7 * k) * ey), fondo = alta - ya, m = Math.min(14, X);
  g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); g.rect(X, ya, L, fondo); g.clip(); g.fillStyle = "#0d161b"; g.fillRect(X, ya, L, fondo);
  for (let y = ya; y < alta; y++) {
    const d = y - ya, s = ya - 2 - Math.round(d * 1.12); if (s < 0) break;
    g.globalAlpha = (d % 5 === 4 ? .3 : .62) * (1 - d / fondo * .82);
    g.drawImage(bozza, X - m, s, L + m + 14, 1, X - m + Math.sin(d * .9) * (1 + d * .035) + Math.sin(d * .37) * (.6 + d * .03), y, L + m + 14, 1);
  }
  g.globalAlpha = 1; g.fillStyle = "#0a0e11"; for (let x = 0; x < W; x += 22 * k) g.fillRect(x * 2 / CW, ya, 8 * k / CW, 14 * k * ey); // i pali
  // svanisce ai lati e in fondo
  const lato = (stretto ? 14 : 128) / W;
  g.globalCompositeOperation = "destination-in"; g.fillStyle = sfuma(g.createLinearGradient(0, ya, 0, alta), [0, "#000"], [.45, "rgba(0,0,0,.85)"], [1, "rgba(0,0,0,0)"]); g.fillRect(X, ya, L, fondo); g.restore();
  g.save(); g.beginPath(); g.rect(X, 0, L, alta); g.clip(); g.globalCompositeOperation = "destination-in"; g.fillStyle = sfuma(g.createLinearGradient(0, 0, bozza.width, 0), [0, "rgba(0,0,0,0)"], [lato, "#000"], [1 - lato, "#000"], [1, "rgba(0,0,0,0)"]); g.fillRect(X, 0, L, alta); g.restore();
  const D = g.getImageData(X, 0, L, alta).data;
  if (!aPezzi) return lettere(c0, c1, D);
  let y = 0; // la prima volta sono tutte: qualche riga per fotogramma, così la pagina non si ferma
  resto = () => { cancelAnimationFrame(pezzo); resto = null; lettere(c0, c1, D, y); };
  const avanti = () => { const fine = performance.now() + 8; while (y < righe && performance.now() < fine) lettere(c0, c1, D, y, ++y); if (y < righe) pezzo = requestAnimationFrame(avanti); else resto = null; };
  cancelAnimationFrame(pezzo); avanti();
}
let resto = null, pezzo = 0;

// Si riscrivono solo le lettere il cui colore è cambiato: quando si accende una casa sono poche.
function lettere(c0, c1, D, y0 = 0, y1 = righe) {
  const L = (c1 - c0) * 2;
  c.setTransform(q, 0, 0, q, 0, 0); c.font = `700 ${CH}px "JetBrains Mono"`; c.textBaseline = "top";
  for (let y = y0; y < y1; y++) for (let x = c0; x < c1; x++) {
    let r = 0, v = 0, b = 0, a = 0;
    for (let j = 0; j < 4; j++) { const i = ((y * 2 + (j >> 1)) * L + (x - c0) * 2 + (j & 1)) * 4, o = D[i + 3]; r += D[i] * o; v += D[i + 1] * o; b += D[i + 2] * o; a += o; }
    if (a < 24) a = 0; else { r /= a; v /= a; b /= a; a = Math.min(255, a >> 2); }
    const chiave = a ? (r >> 2) << 18 | (v >> 2) << 12 | (b >> 2) << 6 | a >> 2 : -1, n = y * colonne + x;
    if (prima[n] === chiave) continue;
    prima[n] = chiave; c.clearRect(x * CW, y * CH, CW, CH);
    if (!a) continue;
    const l = r * .3 + v * .59 + b * .11, spento = z => z + (l - z) * .14, chiaro = z => Math.min(255, spento(z) * 1.32 + 5) | 0; // un filo meno accese, vicino ai quadri della home
    c.globalAlpha = a / 255; c.fillStyle = `rgba(${spento(r) | 0},${spento(v) | 0},${spento(b) | 0},.5)`; c.fillRect(x * CW, y * CH, CW, CH);
    c.fillStyle = `rgb(${chiaro(r)},${chiaro(v)},${chiaro(b)})`;
    c.fillText(RAMPA[Math.max(4, Math.min(RAMPA.length - 1, Math.pow(l / 255, .55) * RAMPA.length + (x * 7 + y * 13) % 5 - 2 | 0))], x * CW, y * CH + .2);
  }
  c.globalAlpha = 1;
}

// Le luci: ogni casa va verso la sua meta; a cose ferme non gira niente.
let gira = 0, ultimo = 0;
function passo(t) {
  const f = 1 - Math.exp(-Math.min(50, t - ultimo) / 150); let ancora = false;
  ultimo = t; gira = 0; if (resto) resto(); // passa il mouse prima che il disegno sia finito
  posti.forEach((p, i) => {
    const d = meta[i] - luce[i], trema = meta[i] && nomeDi(i) === "twitch" && !ferme.matches;
    if (!p || (!d && !trema)) return;
    luce[i] = Math.abs(d) < .004 || ferme.matches ? meta[i] : luce[i] + d * f; ancora = true;
    dipingi(t, Math.max(0, Math.floor((p.x - 26 * k) / CW)), Math.min(colonne, Math.ceil((p.x + p.w + 26 * k) / CW)));
  });
  if (ancora && sezione.classList.contains("attiva")) gira = requestAnimationFrame(passo);
}
function accendi(i, si) {
  meta[i] = si ? 1 : 0;
  contatti.get(i).classList.toggle("su", si);
  const fumo = molo.querySelector(".fumo-" + i); if (fumo) fumo.classList.toggle("su", si);
  if (!gira) { ultimo = performance.now(); gira = requestAnimationFrame(passo); }
}
contatti.forEach((li, i) => {
  li.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") accendi(i, true); });
  li.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") accendi(i, false); });
  li.addEventListener("focusin", () => accendi(i, true));
  li.addEventListener("focusout", () => accendi(i, false));
});

// Bussare. Dai vicini non c'è nessuno; l'ultima casa porta alla sezione nascosta. Si misura dalla tela: sul telefono il riquadro comincia più su, con la scritta.
const casaIn = e => { const r = tela.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return posti.findIndex(p => p && x >= p.x && x < p.x + p.w && y > riva - p.h && y < riva + 8); };
let dito = 0;
molo.addEventListener("click", e => {
  const i = casaIn(e); if (i < 0) return;
  const s = document.createElement("span"); s.className = "colpo"; s.setAttribute("aria-hidden", "true");
  s.textContent = i === ULTIMA ? "how did you know?" : contatti.has(i) ? "knock knock" : "nobody's home.";
  s.style.left = Math.max(70, Math.min(W - 70, posti[i].x + posti[i].w / 2)) + "px"; s.style.top = riva - 70 * k + "px";
  molo.append(s); setTimeout(() => s.remove(), 1100);
  if (i === ULTIMA) setTimeout(() => vai(NASCOSTA), ferme.matches ? 0 : 700);
  else if (stretto && contatti.has(i)) { clearTimeout(dito); contatti.forEach((_, j) => { if (j !== i && meta[j]) accendi(j, false); }); accendi(i, true); dito = setTimeout(() => accendi(i, false), 3000); }
});
molo.addEventListener("pointermove", e => { molo.style.cursor = casaIn(e) === ULTIMA ? "pointer" : ""; });

// Il fumo, dal camino al nome: lettere anche lui, ferme.
const segno = (tipo, dati, scritta = "") => { const e = document.createElementNS("http://www.w3.org/2000/svg", tipo); for (const k in dati) e.setAttribute(k, dati[k]); e.textContent = scritta; return e; };
function fumo() {
  molo.querySelector("svg")?.remove();
  if (stretto || nomi < 78) return; // finestra bassa: i nomi stanno subito sopra i tetti
  const s = segno("svg", { "aria-hidden": "true", width: W, height: H });
  for (const i of contatti.keys()) {
    const p = posti[i], cima = riva - p.h, x1 = p.x + p.w / 2 + (sposta.get(i) || 0), x0 = p.x + p.w * .74, y0 = cima + p.w * .144 - 30 * k, y1 = cima - (nomi - 58);
    const g = s.appendChild(segno("g", { class: "fumo fumo-" + i })), lettera = (x, y, o, c) => g.append(segno("text", { x: x.toFixed(1), y: y.toFixed(1), opacity: o.toFixed(2) }, c));
    for (let j = 0; j < 9; j++) { const f = j / 8, x = x0 + (x1 - x0) * f * f + Math.sin(j * .85 + i) * (3 + j * .9), y = y0 + (y1 - y0) * f;
      lettera(x, y, .75 - f * .5, "()~°'(~)`.~'"[(j + i) % 12]);
      if (j > 3) lettera(x + 7 + f * 5, y + 3, .45 - f * .3, "~')(.~"[j % 6]); }
  }
  tela.after(s);
}

// I nomi vicini si allargano finché non si toccano più: il fumo li segue.
function allarga() {
  const V = [...contatti].map(([i, li]) => { const r = document.createRange(); r.selectNodeContents(li); li.style.setProperty("--sposta", "0px"); return { i, li, c: posti[i].x + posti[i].w / 2, mezza: r.getBoundingClientRect().width / 2 + 8 }; }).sort((a, b) => a.c - b.c), da = V.map(v => v.c);
  for (let giro = 0; giro < 60; giro++) for (let j = 1; j < V.length; j++) { const d = V[j - 1].mezza + V[j].mezza - (V[j].c - V[j - 1].c); if (d > 0) { V[j - 1].c -= d / 2; V[j].c += d / 2; } }
  sposta = new Map(V.map((v, j) => [v.i, v.c - da[j]])); V.forEach(v => v.li.style.setProperty("--sposta", sposta.get(v.i).toFixed(1) + "px"));
}

// Misure: sul telefono restano le case con un contatto e l'ultima, con i nomi in lista sotto. Altrove tutto sta nella finestra: le case prendono l'altezza che il testo lascia.
function disponi() {
  const largo = document.documentElement.clientWidth, colonna = sezione.clientWidth; stretto = largo < 760;
  const chi = CASE.map((_, i) => i).filter(i => !stretto || contatti.has(i) || i === ULTIMA), somma = chi.reduce((s, i) => s + CASE[i][0], 0);
  [CW, CH] = stretto ? [2.4, 4] : [3.6, 6];
  molo.style.marginTop = ""; const libero = innerHeight - document.querySelector(".barra").offsetHeight - molo.getBoundingClientRect().top - scrollY; nomi = Math.max(58, Math.min(NOMI, libero * .28));
  k = stretto ? Math.min(.8, (largo - 32) / somma) : Math.min(colonna / somma, Math.max(.45, (libero - nomi) / ALTA / 1.22));
  colonne = Math.floor((stretto ? largo : Math.min(largo, colonna + 260)) / CW); W = colonne * CW;
  riva = Math.ceil((ALTA * k + (stretto ? 26 * k : nomi)) / CH) * CH; righe = riva / CH + (stretto ? Math.ceil(120 * k / CH) : Math.floor(Math.max(18, Math.min(ACQUA * k, libero - riva)) / CH)); H = righe * CH;
  if (!stretto && libero > H) molo.style.marginTop = parseFloat(getComputedStyle(molo).marginTop) + (libero - H) * .55 + "px"; // finestra alta: un po' d'aria fra il testo e le case
  let x = (W - somma * k) / 2; posti = CASE.map(() => null);
  chi.forEach(i => { posti[i] = { x, w: CASE[i][0] * k, h: CASE[i][1] * k }; x += CASE[i][0] * k; });
  q = Math.min(stretto ? 3 : 2, devicePixelRatio || 1); tela.width = Math.round(W * q); tela.height = Math.round(H * q); tela.style.width = W + "px"; tela.style.height = H + "px";
  bozza.width = colonne * 2; bozza.height = righe * 2; prima = new Int32Array(colonne * righe).fill(-1);
  molo.classList.toggle("stretto", stretto); molo.style.width = W + "px"; molo.style.marginLeft = (colonna - W) / 2 + "px"; molo.style.height = stretto ? "" : H + "px";
  contatti.forEach((li, i) => { const p = posti[i], su = riva - p.h - nomi + 8; li.style.cssText = stretto ? "" : `left:${p.x}px;width:${p.w}px;top:${su}px;height:${riva - su}px`; });
  if (!stretto) allarga(); fumo(); dipingi(0, 0, colonne, true);
}

// Si disegna solo quando whoami è aperta, la prima volta e a ogni cambio di misura.
let misura = "";
function apri() {
  if (!sezione.classList.contains("attiva")) return;
  const ora = document.documentElement.clientWidth + "x" + (innerWidth < 760 ? "" : innerHeight); // sul telefono l'altezza cambia scorrendo
  if (ora !== misura) { misura = ora; disponi(); }
}
let attesa = 0;
addEventListener("cambiosezione", apri);
addEventListener("resize", () => { clearTimeout(attesa); attesa = setTimeout(apri, 120); });
apri();
document.fonts.load('700 6px "JetBrains Mono"').then(() => { misura = ""; apri(); }); // con il carattere vero: prima era quello di riserva
})();
