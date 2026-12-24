/* ── il koi: una carpa nuota sopra la pagina. Le lettere di #contenuto diventano acqua: il koi le spinge via,
   le trascina nella scia e le fa diventare cifre per un attimo, poi tornano al loro posto.
   Si avvia cliccando il nome in testata (button.nome): entra da lì, passa per
   due punti a caso, esce dall'altro lato e se ne va da solo. Fermato (Esc, un clic, di nuovo il nome) non sparisce:
   nuota fino al bordo più vicino (uscitaKoi) ed esce, e le lettere tornano a posto. Se le lettere non valgono più
   (scorrimento, sezione nuova) tornano subito quelle vere e il koi esce lo stesso. Il ridimensionamento lo toglie di colpo.
   Col mouse segue il puntatore e gli gira intorno; fermo per 4 secondi (o fuori dalla finestra) riprende il giro ed esce.
   Colori solo dai token CSS: corpo --risalto, macchie --allarme (o il token più lontano dal corpo), pinne --spento,
   cifre --attenzione. Con «riduci movimento» non parte. I nomi della home, che sono dipinti, non si toccano.
   La parte pura è provata in Node (tests/test_koi.js); il DOM sta sotto. Usa movimentoRidotto() di neve.js. ── */

const KOI_CIFRE = "0123456789";
const koiClamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// il percorso: la testa sul bordo (si vede subito) o nel punto da, due punti dentro, fuori dall'altra parte.
// rnd() fra 0 e 1, sinistra = va verso destra. Con da (il clic sul nome) parte da lì e va dal lato opposto
function percorsoKoi(W, H, len, rnd = Math.random, sinistra = rnd() < .5, da = null) {
  if (da) sinistra = da.x < W / 2;
  const fuori = len * 1.2, x = f => sinistra ? f * W : (1 - f) * W, y = () => (.18 + rnd() * .64) * H;
  return [da ? { x: da.x, y: da.y } : { x: sinistra ? 0 : W, y: y() }, { x: x(.2 + rnd() * .25), y: y() }, { x: x(.55 + rnd() * .25), y: y() }, { x: sinistra ? W + fuori * 1.6 : -fuori * 1.6, y: y() }];
}

// fra allarme, testo e attenzione: il colore più lontano dal corpo (risalto), così le macchie si vedono sempre
function luminanza(h) { const n = parseInt(String(h).replace("#", ""), 16); return .2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255); }
function coloreMacchie(t) {
  if (Math.abs(luminanza(t.allarme) - luminanza(t.risalto)) > 60) return t.allarme;
  return [t.allarme, t.testo, t.attenzione].sort((a, b) => Math.abs(luminanza(b) - luminanza(t.risalto)) - Math.abs(luminanza(a) - luminanza(t.risalto)))[0];
}

// velocità quando segue il mouse: più svelta se il puntatore è lontano, piano quando gli è sopra (così gli gira intorno)
function velocitaKoi(d, len, vel) { return vel * koiClamp(d / (len * .8), .35, 1.8); }

// dove va quando la fermi: oltre il bordo più vicino, preferendo quello verso cui guarda già (così non fa inversioni strane)
function uscitaKoi(W, H, len, x, y, ang) {
  const fuori = len * 1.5, bordi = [
    { d: x, nx: -1, ny: 0, p: { x: -fuori, y } }, { d: W - x, nx: 1, ny: 0, p: { x: W + fuori, y } },
    { d: y, nx: 0, ny: -1, p: { x, y: -fuori } }, { d: H - y, nx: 0, ny: 1, p: { x, y: H + fuori } }];
  const costo = b => b.d + len * .6 * (1 - (Math.cos(ang) * b.nx + Math.sin(ang) * b.ny));
  return bordi.reduce((a, b) => costo(b) < costo(a) ? b : a).p;
}

if (typeof module !== "undefined") module.exports = { percorsoKoi, velocitaKoi, uscitaKoi, coloreMacchie };

/* ── DOM ── */
const KOI = { attivo: null };
const KOI_PUNTI = "button.nome, button.neve"; // un clic qui non fa scappare il koi: il nome lo ferma da sé, la neve è un altro effetto

// clic sul nome: se nuota lo ferma; altrimenti parte da sotto il nome. Con «riduci movimento» non fa niente
function toccaKoi(e) {
  if (KOI.attivo && !KOI.attivo.uscendo()) { fermaKoi(); return; } // mentre esce, un altro clic la fa ripartire
  if (movimentoRidotto()) return;
  const el = (e && e.currentTarget) || document.querySelector("button.nome");
  if (!el) return;
  const r = el.getBoundingClientRect();
  avviaKoi({ x: r.left + r.width / 2, y: r.bottom + 4 });
}

// le lettere visibili di #contenuto, una per una, con posizione, font e colore veri. segnati: gli elementi le cui lettere
// ridisegna il canvas (solo quelli diventano trasparenti). Mai i nomi della home, che sono dipinti su una tela
function lettereKoi(main, W, H, segnati = new Set()) {
  const out = [], walk = document.createTreeWalker(main, NodeFilter.SHOW_TEXT), r = document.createRange();
  let n;
  while ((n = walk.nextNode()) && out.length < 12000) {
    const el = n.parentElement;
    if (!el || el.closest("pre.ascii, #home.viva .voci b, .mezza, .mensola, input, textarea, select, script, style")) continue;
    const b = el.getBoundingClientRect();
    if (b.bottom < 0 || b.top > H || b.width <= 1.5 && b.height <= 1.5) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.clip && cs.clip !== "auto" || cs.clipPath !== "none") continue;
    const font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, t = n.data;
    for (let i = 0; i < t.length; i++) {
      const ch = t[i]; if (/\s/.test(ch)) continue;
      r.setStart(n, i); r.setEnd(n, i + 1);
      const q = r.getBoundingClientRect(); if (!q.width || q.bottom < 0 || q.top > H || q.right < 0 || q.left > W) continue;
      const x = q.left + q.width / 2, y = q.top + q.height / 2;
      segnati.add(el); out.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, o: ch, ch, g: 0, nt: 0, font, color: cs.color });
    }
  }
  return out;
}

function avviaKoi(da = null) {
  fermaKoi(true);
  const main = document.querySelector("#contenuto"); if (!main) return;
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), st = getComputedStyle(document.documentElement), v = n => st.getPropertyValue(n).trim();
  const t = { sfondo: v("--sfondo"), testo: v("--testo"), risalto: v("--risalto"), spento: v("--spento"), allarme: v("--allarme"), attenzione: v("--attenzione") };
  const colori = { koi: t.risalto, patch: coloreMacchie(t), sumi: null, fin: t.spento, eye: t.sfondo, scale: koiHexA(t.sfondo, .22), glow: "rgba(0,0,0,0)" };
  const segnati = new Set(), lettere = lettereKoi(main, W, H, segnati);
  const cv = document.createElement("canvas"); cv.id = "koi-acqua"; cv.setAttribute("aria-hidden", "true");
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  document.body.append(cv); segnati.forEach(el => el.classList.add("koi-testo"));
  const ctx = cv.getContext("2d"), len = Math.min(Math.min(W, H) * .7, 460), via = percorsoKoi(W, H, len, Math.random, Math.random() < .5, da),
    a0 = Math.atan2(via[1].y - via[0].y, via[1].x - via[0].x), pesce = new Koi(len, via[0].x, via[0].y, a0), vel = Math.min(W, H) * .26;
  let tappa = 1, tempo = 0, prima = 0, raf = 0, seguito = 0, uscendo = false, valide = true, tUscita = 0, metaUscita = null;
  const topo = { x: 0, y: 0, t: -1 }; // l'ultimo movimento del mouse; t=-1: fermo da sempre o fuori dalla finestra
  const S = { stop: null };
  function campioni() {
    const out = [], sp = pesce.sp, N = pesce.N;
    for (let i = 0; i < N; i += 2) { const u = i / (N - 1), r = pesce.width(u) * 1.35 + 8 + (Math.abs(u - .2) < .08 ? len * .08 : 0); out.push({ x: sp[i].x, y: sp[i].y, vx: sp[i].vx, vy: sp[i].vy, r, r2: r * r }); }
    const tg = pesce.tailGeom(), r = tg.tl * .5 + 8;
    out.push({ x: tg.T.x + Math.cos(tg.ang) * tg.tl * .5, y: tg.T.y + Math.sin(tg.ang) * tg.tl * .5, vx: tg.T.vx * 1.3, vy: tg.T.vy * 1.3, r, r2: r * r });
    return out;
  }
  // tutta fuori dallo schermo, pinne e coda comprese
  function fuori() { const m = len * .35; return pesce.sp.every(p => p.x < -m || p.x > W + m || p.y < -m || p.y > H + m); }
  function passo(dt) {
    tempo += dt;
    if (uscendo) {
      pesce.update(dt, metaUscita.x, metaUscita.y, vel * 1.9, 2.8);
      const ferme = lettereFerme(dt, true, fuori()); // sempre: le lettere si muovono anche mentre esce; a koi uscito richiamo più forte, così il testo vero torna presto
      return !(fuori() && ferme) && tempo - tUscita < 8;
    }
    const h = pesce.sp[0], segue = topo.t >= 0 && tempo - topo.t < 4;
    if (segue) { seguito = tempo; if (tappa >= via.length) tappa = via.length - 1; } // se era già uscita torna indietro
    const dentro = tappa < via.length;
    if (!segue && dentro && Math.hypot(h.x - via[tappa].x, h.y - via[tappa].y) < len * .3) tappa++;
    if (segue) pesce.update(dt, topo.x, topo.y, velocitaKoi(Math.hypot(h.x - topo.x, h.y - topo.y), len, vel), 2.6);
    else { const meta = via[Math.min(tappa, via.length - 1)]; pesce.update(dt, meta.x, meta.y, vel, 1.4); }
    const ferme = lettereFerme(dt, dentro); // sempre, prima del return: con || non verrebbe chiamata mentre il koi è dentro
    return dentro || !ferme;
  }
  // muove le lettere (spinte dal koi se tocca) e dice se sono tutte tornate al loro posto
  function lettereFerme(dt, tocca, richiamo = false) {
    if (!valide) return true;
    const C = tocca ? campioni() : [], PUSH = 1.2 * Math.min(W, H), K = richiamo ? 9 : 2.2, B = richiamo ? 5.4 : 2.1;
    let ferme = true;
    for (const c of lettere) {
      for (const s of C) {
        const dx = c.x - s.x, dy = c.y - s.y, d2 = dx * dx + dy * dy;
        if (d2 < s.r2) {
          const d = Math.sqrt(d2) + 1e-3, f = 1 - d / s.r;
          c.vx += (dx / d * PUSH * f + (s.vx - c.vx) * 5 * f) * dt; c.vy += (dy / d * PUSH * f + (s.vy - c.vy) * 5 * f) * dt;
          if (f > .12 && c.g < f * 1.6) c.g = Math.min(1, f * 1.6);
        }
      }
      c.vx += ((c.hx - c.x) * K - c.vx * B) * dt; c.vy += ((c.hy - c.y) * K - c.vy * B) * dt; c.x += c.vx * dt; c.y += c.vy * dt;
      if (c.g > 0) {
        c.g -= dt * (richiamo ? 2 : .5);
        if (c.g <= 0) { c.g = 0; c.ch = c.o; }
        else if (tempo >= c.nt) { c.ch = Math.random() < c.g ? KOI_CIFRE[Math.random() * 10 | 0] : c.o; c.nt = tempo + .04 + Math.random() * .1; }
      }
      if (c.g || Math.abs(c.x - c.hx) > .4 || Math.abs(c.y - c.hy) > .4) ferme = false;
    }
    return ferme;
  }
  function disegna() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    let font = "", col = "";
    if (valide) for (const c of lettere) {
      if (c.font !== font) ctx.font = font = c.font;
      const k = c.ch !== c.o ? t.attenzione : c.color; if (k !== col) ctx.fillStyle = col = k;
      ctx.fillText(c.ch, c.x, c.y);
    }
    if (uscendo || tappa < via.length) pesce.draw(ctx, colori, KOI_MACCHIE);
  }
  function giro(ora) {
    raf = requestAnimationFrame(giro);
    if (!prima) prima = ora;
    const dt = Math.min((ora - prima) / 1000, 1 / 30); prima = ora;
    const vivo = passo(dt); disegna();
    if (!vivo) fermaKoi(true); else if (!uscendo && tempo - seguito > 45) S.esci(true);
  }
  // le lettere non valgono più (scorrimento, sezione nuova): tornano subito vere, il koi esce lo stesso
  function rimetti() { if (!valide) return; valide = false; segnati.forEach(el => el.classList.remove("koi-testo")); }
  S.uscendo = () => uscendo;
  S.esci = lettereValide => {
    if (!lettereValide) rimetti();
    if (uscendo) return;
    uscendo = true; tUscita = tempo; const h = pesce.sp[0]; metaUscita = uscitaKoi(W, H, len, h.x, h.y, pesce.heading);
  };
  const invalida = () => S.esci(false), fermaSubito = () => fermaKoi(true);
  // scorrere della pagina sposta le lettere; il browser però può mandare un scroll spurio senza spostare niente
  const y0 = scrollY, scorre = e => { if (e.target !== document || scrollY !== y0) invalida(); };
  // Esc: se il koi nuota ferma solo lui (site.js non cambia modo); mentre esce il tasto passa
  const tasto = e => { if (e.key === "Escape" && !uscendo) { e.preventDefault(); e.stopImmediatePropagation(); S.esci(true); } };
  const tocco = e => { if (!(e.target.closest && e.target.closest(KOI_PUNTI))) S.esci(true); };
  const muovi = e => { if (e.pointerType === "mouse") { topo.x = e.clientX; topo.y = e.clientY; topo.t = tempo; } };
  const esce = () => { topo.t = -1; };
  addEventListener("keydown", tasto, true); addEventListener("pointerdown", tocco, true);
  addEventListener("pointermove", muovi, { passive: true }); document.documentElement.addEventListener("mouseleave", esce);
  addEventListener("scroll", scorre, { passive: true, capture: true }); addEventListener("resize", fermaSubito); addEventListener("cambiosezione", invalida);
  S.stop = () => {
    cancelAnimationFrame(raf); cv.remove(); segnati.forEach(el => el.classList.remove("koi-testo"));
    removeEventListener("keydown", tasto, true); removeEventListener("pointerdown", tocco, true);
    removeEventListener("pointermove", muovi); document.documentElement.removeEventListener("mouseleave", esce);
    removeEventListener("scroll", scorre, { capture: true }); removeEventListener("resize", fermaSubito); removeEventListener("cambiosezione", invalida);
  };
  KOI.attivo = S; raf = requestAnimationFrame(giro);
}

// subito: via e basta (un koi nuovo, la finestra ridimensionata); altrimenti nuota fino al bordo più vicino ed esce
function fermaKoi(subito = false) {
  if (!KOI.attivo) return;
  if (!subito) { KOI.attivo.esci(true); return; }
  const s = KOI.attivo; KOI.attivo = null; s.stop();
}

/* ── il disegno della carpa: corpo, macchie, pinne, occhi, barbigli. Nessun DOM, solo il contesto 2D ── */
const {Koi,KOI_MACCHIE,koiHexA}=(()=>{
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrap = (a) => {
    a = (a + Math.PI) % TAU;
    if (a < 0) a += TAU;
    return a - Math.PI;
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const GLYPHS = '0123456789';

  const hexA = (h, a) => {
    h = String(h).replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };

  // [posizione lungo il corpo 0..1, offset laterale -1..1, raggio in semilarghezze]
  const PATTERN = {
    hi: [
      [0.07, 0, 0.72],
      [0.24, 0.25, 0.62],
      [0.31, -0.2, 0.58],
      [0.47, -0.3, 0.6],
      [0.54, 0.15, 0.5],
      [0.71, 0.2, 0.42],
    ],
    sumi: [
      [0.36, 0.55, 0.16],
      [0.43, 0.0, 0.11],
      [0.57, -0.5, 0.14],
      [0.66, 0.35, 0.1],
      [0.27, -0.55, 0.1],
    ],
  };

  // profilo del corpo visto dall'alto: [t, semilarghezza relativa]
  const PROFILE = [
    [0, 0.42], [0.05, 0.68], [0.12, 0.86], [0.28, 1], [0.45, 0.94],
    [0.6, 0.74], [0.74, 0.46], [0.87, 0.24], [1, 0.15],
  ];

  function Koi(len, x, y, heading) {
    this.len = len;
    this.N = 26;
    this.seg = (len * 0.72) / (this.N - 1);
    this.maxW = len * 0.105;
    this.heading = heading;
    this.phase = 0;
    this.base = [];
    this.sp = [];
    for (let i = 0; i < this.N; i++) {
      const px = x - Math.cos(heading) * this.seg * i;
      const py = y - Math.sin(heading) * this.seg * i;
      this.base.push({ x: px, y: py });
      this.sp.push({ x: px, y: py, vx: 0, vy: 0, nx: 0, ny: 0, fx: 1, fy: 0 });
    }
  }

  // semilarghezza del corpo, t = 0 testa … 1 coda
  Koi.prototype.width = function (t) {
    t = clamp(t, 0, 1);
    for (let i = 1; i < PROFILE.length; i++) {
      if (t <= PROFILE[i][0]) {
        const a = PROFILE[i - 1];
        const b = PROFILE[i];
        const u = (t - a[0]) / (b[0] - a[0]);
        const k = (1 - Math.cos(u * Math.PI)) / 2;
        return this.maxW * (a[1] + (b[1] - a[1]) * k);
      }
    }
    return this.maxW * PROFILE[PROFILE.length - 1][1];
  };

  Koi.prototype.update = function (dt, tx, ty, v, turn) {
    const b = this.base;
    const N = this.N;
    const h = b[0];

    // sterzata morbida verso il target
    const desired = Math.atan2(ty - h.y, tx - h.x);
    this.heading = wrap(this.heading + clamp(wrap(desired - this.heading), -turn * dt, turn * dt));
    h.x += Math.cos(this.heading) * v * dt;
    h.y += Math.sin(this.heading) * v * dt;

    // la spina dorsale segue la testa, con curvatura massima tra segmenti
    let prevA = this.heading + Math.PI;
    const maxBend = 0.2;
    for (let i = 1; i < N; i++) {
      let a = Math.atan2(b[i].y - b[i - 1].y, b[i].x - b[i - 1].x);
      a = prevA + clamp(wrap(a - prevA), -maxBend, maxBend);
      b[i].x = b[i - 1].x + Math.cos(a) * this.seg;
      b[i].y = b[i - 1].y + Math.sin(a) * this.seg;
      prevA = a;
    }

    // ondulazione del nuoto: ampiezza crescente verso la coda
    this.phase += dt * (3 + (v / this.len) * 4);
    const A = this.maxW * 0.7; // i koi ondeggiano poco: la spinta arriva dalla coda
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const p = i === 0 ? b[0] : b[i - 1];
      const q = i === 0 ? b[1] : b[i];
      let dx = q.x - p.x;
      let dy = q.y - p.y;
      const l = Math.hypot(dx, dy) || 1;
      dx /= l;
      dy /= l;
      const off = A * (0.06 + Math.pow(t, 1.7)) * Math.sin(this.phase - t * 3.4);
      const s = this.sp[i];
      const x = b[i].x - dy * off;
      const y = b[i].y + dx * off;
      if (dt > 0) {
        s.vx = (x - s.x) / dt;
        s.vy = (y - s.y) / dt;
      }
      s.x = x;
      s.y = y;
    }

    // direzione in avanti e normale per ogni punto della spina visibile
    for (let i = 0; i < N; i++) {
      const a = this.sp[Math.max(0, i - 1)];
      const c = this.sp[Math.min(N - 1, i + 1)];
      let fx = a.x - c.x;
      let fy = a.y - c.y;
      const l = Math.hypot(fx, fy) || 1;
      fx /= l;
      fy /= l;
      const s = this.sp[i];
      s.fx = fx;
      s.fy = fy;
      s.nx = -fy;
      s.ny = fx;
    }
  };

  Koi.prototype.tailGeom = function () {
    const sp = this.sp;
    const N = this.N;
    const T = sp[N - 1];
    const P = sp[N - 2];
    let bx = T.x - P.x;
    let by = T.y - P.y;
    const bl = Math.hypot(bx, by) || 1;
    bx /= bl;
    by /= bl;
    return {
      T: T,
      bx: bx,
      by: by,
      tl: this.len * 0.3,
      ang: Math.atan2(by, bx) + Math.sin(this.phase - 3.9) * 0.38,
    };
  };

  Koi.prototype.bodyPath = function () {
    const sp = this.sp;
    const N = this.N;
    const m = this.maxW;
    const pts = [];
    const h = sp[0];
    pts.push([h.x + h.fx * m * 0.45, h.y + h.fy * m * 0.45]);
    for (let i = 0; i < N; i++) {
      const w = this.width(i / (N - 1));
      const p = sp[i];
      pts.push([p.x + p.nx * w, p.y + p.ny * w]);
    }
    for (let i = N - 1; i >= 0; i--) {
      const w = this.width(i / (N - 1));
      const p = sp[i];
      pts.push([p.x - p.nx * w, p.y - p.ny * w]);
    }
    const path = new Path2D();
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const s = mid(pts[n - 1], pts[0]);
    path.moveTo(s[0], s[1]);
    for (let k = 0; k < n; k++) {
      const p = pts[k];
      const mm = mid(p, pts[(k + 1) % n]);
      path.quadraticCurveTo(p[0], p[1], mm[0], mm[1]);
    }
    path.closePath();
    return path;
  };

  Koi.prototype.draw = function (ctx, col, pattern) {
    const sp = this.sp;
    const N = this.N;
    const m = this.maxW;
    const len = this.len;
    const ph = this.phase;
    const self = this;
    const at = (t) => sp[Math.round(clamp(t, 0, 1) * (N - 1))];
    const thin = Math.max(0.5, m * 0.024);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    /* -- pinna caudale: ampia, traslucida, leggermente biforcuta, con raggi -- */
    const tg = this.tailGeom();
    const T = tg.T;
    const ang = tg.ang;
    const tl = tg.tl;
    const lag = Math.sin(ph - 4.6) * 0.22; // le punte seguono in ritardo
    const dir = (a, r) => [T.x + Math.cos(a) * r, T.y + Math.sin(a) * r];
    const wT = this.width(1) * 1.3;
    const nx = -tg.by;
    const ny = tg.bx;
    const A = dir(ang + 0.62 + lag, tl);
    const B = dir(ang - 0.62 + lag, tl);
    const C = dir(ang + lag * 0.6, tl * 0.5);
    const cA = dir(ang + 0.95 + lag * 0.5, tl * 0.6);
    const cA2 = dir(ang + 0.25 + lag, tl * 0.85);
    const cB2 = dir(ang - 0.25 + lag, tl * 0.85);
    const cB = dir(ang - 0.95 + lag * 0.5, tl * 0.6);
    ctx.beginPath();
    ctx.moveTo(T.x + nx * wT, T.y + ny * wT);
    ctx.quadraticCurveTo(cA[0], cA[1], A[0], A[1]);
    ctx.quadraticCurveTo(cA2[0], cA2[1], C[0], C[1]);
    ctx.quadraticCurveTo(cB2[0], cB2[1], B[0], B[1]);
    ctx.quadraticCurveTo(cB[0], cB[1], T.x - nx * wT, T.y - ny * wT);
    ctx.closePath();
    const tEnd = dir(ang, tl);
    let g = ctx.createLinearGradient(T.x, T.y, tEnd[0], tEnd[1]);
    g.addColorStop(0, hexA(col.fin, 0.9));
    g.addColorStop(1, hexA(col.fin, 0.28));
    ctx.shadowColor = col.glow;
    ctx.shadowBlur = m * 0.5;
    ctx.fillStyle = g;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    for (let k = -4; k <= 4; k++) {
      const u = k / 4;
      const e = dir(ang + u * 0.58 + lag * (0.4 + 0.6 * Math.abs(u)), tl * (0.5 + 0.45 * Math.abs(u)));
      const c = dir(ang + u * 0.3 + lag * 0.3, tl * 0.3);
      ctx.moveTo(T.x, T.y);
      ctx.quadraticCurveTo(c[0], c[1], e[0], e[1]);
    }
    ctx.strokeStyle = hexA(col.fin, 0.35);
    ctx.lineWidth = thin;
    ctx.stroke();

    /* -- pinne a ventaglio (pettorali grandi, ventrali piccole) -- */
    const fin = (t, side, fl, spread, base, amp, off) => {
      const p = at(t);
      const w = self.width(t) * 0.8;
      const ox = p.x + p.nx * side * w;
      const oy = p.y + p.ny * side * w;
      const backA = Math.atan2(-p.fy, -p.fx);
      const a = backA - side * (base + Math.sin(ph * 0.8 + off) * amp);
      const d2 = (aa, r) => [ox + Math.cos(aa) * r, oy + Math.sin(aa) * r];
      const P1 = d2(a + spread, fl * 0.82);
      const P2 = d2(a - spread, fl * 0.95);
      const Cc = d2(a, fl * 1.18);
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(P1[0], P1[1]);
      ctx.quadraticCurveTo(Cc[0], Cc[1], P2[0], P2[1]);
      ctx.closePath();
      const fg = ctx.createRadialGradient(ox, oy, 0, ox, oy, fl);
      fg.addColorStop(0, hexA(col.fin, 0.85));
      fg.addColorStop(1, hexA(col.fin, 0.22));
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.beginPath();
      for (let k = -3; k <= 3; k++) {
        const e = d2(a + (k / 3) * spread * 0.85, fl * (0.85 + 0.15 * (1 - Math.abs(k / 3))));
        ctx.moveTo(ox, oy);
        ctx.lineTo(e[0], e[1]);
      }
      ctx.strokeStyle = hexA(col.fin, 0.3);
      ctx.lineWidth = thin;
      ctx.stroke();
    };
    fin(0.6, 1, len * 0.1, 0.35, 1.1, 0.12, 0.5);
    fin(0.6, -1, len * 0.1, 0.35, 1.1, 0.12, 0.5 + Math.PI);
    fin(0.2, 1, len * 0.19, 0.42, 1.0, 0.3, 0);
    fin(0.2, -1, len * 0.19, 0.42, 1.0, 0.3, Math.PI);

    /* -- corpo -- */
    const body = this.bodyPath();
    ctx.shadowColor = col.glow;
    ctx.shadowBlur = m * 0.7;
    ctx.fillStyle = col.koi;
    ctx.fill(body);
    ctx.shadowBlur = 0;

    ctx.save();
    ctx.clip(body);

    // macchie (hi) e macchie nere (sumi): bordi netti ma morbidi
    const spot = (s, color, hard) => {
      const p = at(s[0]);
      const w = self.width(s[0]);
      const x = p.x + p.nx * s[1] * w;
      const y = p.y + p.ny * s[1] * w;
      const R = s[2] * m;
      const pg = ctx.createRadialGradient(x, y, 0, x, y, R);
      pg.addColorStop(0, hexA(color, 1));
      pg.addColorStop(hard, hexA(color, 0.96));
      pg.addColorStop(1, hexA(color, 0));
      ctx.fillStyle = pg;
      ctx.fillRect(x - R, y - R, R * 2, R * 2);
    };
    if (col.patch) for (const s of pattern.hi) spot(s, col.patch, 0.74);
    if (col.sumi) for (const s of pattern.sumi) spot(s, col.sumi, 0.6);

    // squame: archi sfalsati con il bordo libero verso la coda
    ctx.beginPath();
    const r = this.seg * 0.8;
    for (let i = 3; i < N - 3; i++) {
      const p = sp[i];
      const w = this.width(i / (N - 1));
      const backA = Math.atan2(-p.fy, -p.fx);
      for (let k = -3; k <= 3; k++) {
        const off = ((k + (i % 2 ? 0.5 : 0)) / 3.2) * w;
        if (Math.abs(off) > w * 0.9) continue;
        const x = p.x + p.nx * off;
        const y = p.y + p.ny * off;
        ctx.moveTo(x + Math.cos(backA - 1.1) * r, y + Math.sin(backA - 1.1) * r);
        ctx.arc(x, y, r, backA - 1.1, backA + 1.1);
      }
    }
    ctx.strokeStyle = col.scale;
    ctx.lineWidth = thin;
    ctx.stroke();

    // volume: fianchi più scuri, luce lungo la schiena
    ctx.strokeStyle = 'rgba(0,0,0,0.1)';
    ctx.lineWidth = m * 0.7;
    ctx.stroke(body);
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = m * 0.3;
    ctx.stroke(body);
    ctx.beginPath();
    ctx.moveTo(sp[1].x, sp[1].y);
    for (let i = 2; i < N - 3; i++) ctx.lineTo(sp[i].x, sp[i].y);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = m * 0.32;
    ctx.stroke();

    ctx.restore();

    /* -- pinna dorsale: cresta sottile e traslucida lungo la schiena -- */
    ctx.beginPath();
    const d0 = Math.round(0.3 * (N - 1));
    const d1 = Math.round(0.62 * (N - 1));
    for (let i = d0; i <= d1; i++) {
      const p = sp[i];
      const off = Math.sin(ph * 0.7 + i * 0.5) * m * 0.1;
      if (i === d0) ctx.moveTo(p.x + p.nx * off, p.y + p.ny * off);
      else ctx.lineTo(p.x + p.nx * off, p.y + p.ny * off);
    }
    ctx.strokeStyle = hexA(col.fin, 0.38);
    ctx.lineWidth = m * 0.13;
    ctx.stroke();

    /* -- occhi -- */
    const pe = at(0.08);
    const we = this.width(0.08) * 0.8;
    for (const side of [1, -1]) {
      const ex = pe.x + pe.nx * side * we;
      const ey = pe.y + pe.ny * side * we;
      ctx.beginPath();
      ctx.arc(ex, ey, m * 0.09, 0, TAU);
      ctx.fillStyle = col.eye;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + pe.fx * m * 0.03, ey + pe.fy * m * 0.03, m * 0.03, 0, TAU);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fill();
    }

    /* -- barbigli -- */
    const h = sp[0];
    const tipX = h.x + h.fx * m * 0.32;
    const tipY = h.y + h.fy * m * 0.32;
    ctx.beginPath();
    for (const side of [1, -1]) {
      const sx = tipX + h.nx * side * m * 0.2;
      const sy = tipY + h.ny * side * m * 0.2;
      const wob = Math.sin(ph * 1.3 + side) * 0.06 * m;
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        sx + h.fx * m * 0.2,
        sy + h.fy * m * 0.2,
        sx + h.fx * m * 0.12 + h.nx * side * (m * 0.26 + wob),
        sy + h.fy * m * 0.12 + h.ny * side * (m * 0.26 + wob)
      );
    }
    ctx.strokeStyle = hexA(col.fin, 0.85);
    ctx.lineWidth = Math.max(0.7, m * 0.035);
    ctx.stroke();

    ctx.restore();
  };

  return {Koi:Koi,KOI_MACCHIE:PATTERN,koiHexA:hexA};
})();
