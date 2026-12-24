// La neve: ASCII che cade su un canvas dietro il testo.
// La parte pura è provata in Node (tests/test_neve.js); il DOM sta sotto, in avviaNeve/fermaNeve/toccaNeve.

// quanto è accesa la neve al secondo t: sale in «sfuma» secondi, resta, scende negli ultimi «sfuma»
function inviluppo(t, durata, sfuma) {
  if (!(t > 0 && t < durata)) return 0;
  return Math.min(1, t / sfuma, (durata - t) / sfuma);
}
const FIOCCHI = ["*", "·", "."];
const fiocco = (W, H, rnd, sopra) => ({ x: rnd() * W * .9999, y: sopra ? -rnd() * H * .25 - 1 : -rnd() * (H - 1) - 1, v: 20 + rnd() * 40, ch: FIOCCHI[Math.floor(rnd() * 3) % 3] });
function nuoviFiocchi(n, W, H, rnd) { return Array.from({ length: n }, () => fiocco(W, H, rnd, false)); }
// un passo: cadono, ondeggiano un po'; chi esce in basso rinasce in alto se nevica ancora, altrimenti sparisce
function passoFiocchi(f, dt, W, H, nevica, rnd) {
  const out = [];
  for (const p of f) {
    const y = p.y + p.v * dt;
    if (y >= H) { if (nevica) out.push(fiocco(W, H, rnd, true)); continue; }
    out.push({ ...p, y, x: ((p.x + Math.sin(y * .02 + p.v) * dt * 12) % W + W) % W });
  }
  return out;
}

// la sagoma di un disegno ASCII: per riga, i tratti [riga, da, a) dei caratteri non vuoti allargati di dx colonne e dy righe,
// così la neve entra negli spazi vuoti intorno alla figura ma non fra i caratteri del volto
function sagomaRitratto(righe, dx = 1, dy = 0) {
  const W = Math.max(0, ...righe.map(r => r.length));
  const piene = righe.map(r => { const m = new Array(W).fill(false); for (let i = 0; i < r.length; i++) if (r[i] !== " ") for (let j = Math.max(0, i - dx); j <= Math.min(W - 1, i + dx); j++) m[j] = true; return m; });
  const out = [];
  piene.forEach((_, r) => {
    let da = -1;
    for (let c = 0; c <= W; c++) {
      let su = false; if (c < W) for (let k = Math.max(0, r - dy); k <= Math.min(piene.length - 1, r + dy) && !su; k++) su = piene[k][c];
      if (su && da < 0) da = c; else if (!su && da >= 0) { out.push([r, da, c]); da = -1; }
    }
  });
  return out;
}

// Inverno: dal 1° dicembre alla fine di febbraio, giorni compresi (mesi di Date: 11, 0, 1).
const MESI_NEVE = [11, 0, 1];
function inverno(data) { return MESI_NEVE.includes(data.getMonth()); }

if (typeof module !== "undefined") module.exports = { inverno, inviluppo, nuoviFiocchi, passoFiocchi, sagomaRitratto };

/* ── DOM ── */
const NEVE_SFUMA = 1.5, NEVE_ALFA = .5;
let neve = null;
const nevicaOra = () => !!(neve && !neve.uscendo());
const movimentoRidotto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function segnaNeve() {
  document.body.classList.toggle("cielo", !!neve);
  const b = document.querySelector("button.neve");
  if (b) b.setAttribute("aria-pressed", String(nevicaOra()));
}

// La sagoma di ogni disegno si calcola una volta sola: rileggerne le migliaia di caratteri a ogni fotogramma bloccava i telefoni.
// L'occhio che si chiude o che guarda cambia i caratteri, non il contorno.
const sagome = new WeakMap();
function sagomaDi(pre) {
  if (!sagome.has(pre)) {
    const righe = pre.textContent.split("\n");
    const tratti = righe.map(() => []); // per riga, così si guardano solo quelle vicine a un fiocco
    for (const [riga, da, a] of sagomaRitratto(righe)) tratti[riga].push([da, a]);
    sagome.set(pre, { colonne: Math.max(1, ...righe.map(x => x.length)), righe: righe.length, tratti });
  }
  return sagome.get(pre);
}

// opz: t e fiocchi per ripartire (dopo un resize)
function avviaNeve(opz = {}) {
  fermaNeve(true);
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  const cv = document.createElement("canvas");
  cv.id = "cielo-neve"; cv.className = "cielo-tela"; cv.setAttribute("aria-hidden", "true");
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  document.body.prepend(cv);
  const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr);
  const bs = getComputedStyle(document.body), fs = parseFloat(bs.fontSize) || 14;
  ctx.font = `400 ${fs}px ${bs.fontFamily}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const colore = getComputedStyle(document.documentElement).getPropertyValue("--testo").trim() || "#c5ccc9";
  let t = opz.t || 0, prima = null, raf = 0, uscita = null, luceUscita = 1, disegnato = -1;
  let fiocchi = opz.fiocchi || nuoviFiocchi(Math.max(30, Math.min(150, Math.round(W * H / 12000))), W, H, Math.random);
  const S = { uscendo: () => uscita !== null };
  // fermata presto scende dalla luce che aveva, senza risalire prima
  const luce = () => uscita === null ? inviluppo(t, Infinity, NEVE_SFUMA) : luceUscita * Math.max(0, 1 - (t - uscita) / NEVE_SFUMA);
  function disegna(a) {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = colore; ctx.globalAlpha = NEVE_ALFA * a;
    for (const p of fiocchi) ctx.fillText(p.ch, p.x, p.y);
    ctx.globalAlpha = 1;
    // dietro ogni disegno ASCII niente neve (fra i suoi caratteri farebbe un disegno strano); negli spazi vuoti intorno sì.
    // Si cancella solo intorno ai fiocchi che ci passano: ripulire tutta la sagoma a ogni fotogramma faceva scattare la pagina
    for (const pre of document.querySelectorAll("pre.ascii")) {
      const r = pre.getBoundingClientRect();
      if (!(r.bottom > 0 && r.top < H && r.width)) continue;
      const { colonne, righe, tratti } = sagomaDi(pre), cx = r.width / colonne, cy = r.height / righe;
      const pulite = new Set();
      for (const p of fiocchi) {
        if (p.x < r.left - fs || p.x > r.right + fs || p.y < r.top - fs || p.y > r.bottom + fs) continue;
        const ultima = Math.min(righe - 1, Math.ceil((p.y + fs - r.top) / cy));
        for (let riga = Math.max(0, Math.floor((p.y - fs - r.top) / cy) - 1); riga <= ultima; riga++) {
          if (pulite.has(riga)) continue;
          pulite.add(riga);
          for (const [da, a2] of tratti[riga]) ctx.clearRect(r.left + da * cx, r.top + riga * cy, (a2 - da) * cx, cy + .5);
        }
      }
    }
  }
  function giro(ora) {
    raf = 0; if (document.hidden) { prima = null; return; } // a scheda nascosta si ferma; riparte da visibilitychange
    const dt = prima === null ? 0 : Math.min(.1, (ora - prima) / 1000); prima = ora; t += dt;
    const a = luce();
    if (t > 0 && a <= 0) { fermaNeve(true); return; }
    fiocchi = passoFiocchi(fiocchi, dt, W, H, !S.uscendo(), Math.random);
    if (ora - disegnato >= 30) { disegnato = ora; disegna(a); }
    raf = requestAnimationFrame(giro);
  }
  S.esci = () => { if (uscita === null) { luceUscita = luce(); uscita = t; } segnaNeve(); };
  const riparti = () => { if (neve === S && uscita === null) avviaNeve({ t: Math.max(t, NEVE_SFUMA), fiocchi }); };
  const vista = () => { if (!document.hidden && !raf) raf = requestAnimationFrame(giro); };
  addEventListener("resize", riparti); document.addEventListener("visibilitychange", vista);
  S.stop = () => { cancelAnimationFrame(raf); cv.remove(); removeEventListener("resize", riparti); document.removeEventListener("visibilitychange", vista); };
  neve = S; segnaNeve(); raf = requestAnimationFrame(giro);
}

// subito: via e basta (una nuova al suo posto); altrimenti sfuma in NEVE_SFUMA secondi
function fermaNeve(subito = false) {
  const s = neve; if (!s) return;
  if (!subito) { s.esci(); return; }
  neve = null; s.stop(); segnaNeve();
}

// La scelta fatta con «*» vale finché la scheda resta aperta (senza memoria del browser si riparte dalla stagione).
const ricordaNeve = v => { try { sessionStorage.setItem("neve", v); } catch (e) { /* memoria negata */ } };
const neveScelta = () => { try { return sessionStorage.getItem("neve"); } catch (e) { return null; } };

function toccaNeve() {
  if (nevicaOra()) { ricordaNeve("no"); fermaNeve(); return; }
  if (movimentoRidotto()) return;
  ricordaNeve("si");
  avviaNeve();
}

// All'apertura: la scelta di prima, altrimenti nevica da sola solo d'inverno. Mai con il movimento ridotto.
function neveDiStagione() {
  const scelta = neveScelta();
  if (movimentoRidotto() || !(scelta ? scelta === "si" : inverno(new Date()))) return;
  avviaNeve();
}
