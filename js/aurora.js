// L'aurora dietro whoami: veli di luce tradotti in lettere, quasi spenti. Si accende dove passa il mouse (o il dito) e da sola non si muove.
(() => {
const sezione = document.querySelector("#whoami"), molo = sezione && sezione.querySelector(".molo");
if (!molo) return;
const Q = 3, CW = 6, CH = 10, SEGNI = " .'`,:;~-+|/()il!Iftjrxvczu"; // la luce si disegna a un terzo; CW x CH: una lettera
const riquadro = document.createElement("div"); riquadro.className = "dietro"; riquadro.setAttribute("aria-hidden", "true"); document.body.append(riquadro); // taglia il lume ai bordi della pagina
const nuova = classe => { const t = document.createElement("canvas"); t.className = classe; riquadro.append(t); return t; };
const cielo = nuova("aurora"), lume = nuova("aurora lume"), l = lume.getContext("2d"); // il cielo è disegnato acceso e mostrato quasi spento; il lume ne ricopia un cerchio
const LX = 660, LY = 600;
let d = 1, pronta = "", giro = 0;

// rumore liscio, sempre uguale: l'aurora è la stessa a ogni visita
const caso = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const onda = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return caso(i) * (1 - u) + caso(i + 1) * u; };
const raggi = (t, s) => .3 + 1.33 * Math.pow(onda(t * 26 + s) * .55 + onda(t * 74 + s * 3) * .3 + onda(t * 190 + s * 7) * .15, 1.5);
const liscio = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const foglio = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext("2d", { willReadFrequently: true })]; };

// un raggio: verde al piede, poi verde acqua, blu e un filo di rosa in cima
const [raggio, r] = foglio(1, 256), tinte = r.createLinearGradient(0, 0, 0, 256);
[[0, "rgba(150,90,130,0)"], [.16, "rgba(140,88,130,.1)"], [.36, "rgba(62,110,150,.24)"], [.6, "rgba(48,160,140,.48)"], [.82, "rgba(78,214,140,.88)"], [.915, "rgb(150,244,176)"], [.95, "rgba(110,226,150,.6)"], [1, "rgba(60,180,120,0)"]].forEach(p => tinte.addColorStop(...p));
r.fillStyle = tinte; r.fillRect(0, 0, 1, 256);

// un velo: tanti raggi lungo una curva che attraversa la pagina
function velo(g, W, alto, s, i) {
  const passi = 2200, x = t => W * (-.05 + 1.1 * t) + Math.min(44, W * .03) * Math.sin(t * 13 + i * 2), medio = W * .88; let prima = x(0);
  g.globalCompositeOperation = "lighter";
  for (let n = 1; n <= passi; n++) {
    const t = n / passi, px = x(t), dx = Math.abs(px - prima), y = alto + 60 * Math.sin(t * 4.4 + i * 1.9), h = 380 * (.72 + .5 * onda(t * 40 + s * 5)); prima = px;
    g.globalAlpha = Math.min(1, .24 * raggi(t, s) * liscio(t / .12) * liscio((1 - t) / .12) * Math.max(.22, Math.min(1, dx * passi / medio)));
    g.drawImage(raggio, px / Q, (y - h) / Q, Math.max(.8, dx / Q + .6), h / Q);
  }
}

function misure() {
  const y = scrollY, W = document.documentElement.clientWidth, H = Math.ceil(document.body.getBoundingClientRect().bottom + y), q = molo.querySelector("canvas").getBoundingClientRect(), stretto = molo.classList.contains("stretto");
  const testo = sezione.querySelector(".presentazione").getBoundingClientRect(), alto = sezione.getBoundingClientRect().top;
  const nomi = [...molo.querySelectorAll("h3, li")].map(e => { const g = document.createRange(); g.selectNodeContents(e); const b = g.getBoundingClientRect(); return [b.left, b.top + y, b.width, b.height]; });
  return { W, H, stretto, tetti: stretto ? q.top + y + 20 : molo.querySelector("li").getBoundingClientRect().bottom + y - 190, testo: [testo.left, alto + y, testo.width, testo.bottom - alto], nomi };
}

// Tutto in un foglietto piccolo: un pixel per lettera, già più scuro dove c'è da leggere.
function traduci(m, c, g) {
  const [ombra, o] = foglio(m.W / Q, m.H / Q), [pochi, p] = foglio(m.W / CW, m.H / CH);
  const copri = ([x, y, w, h], mx, my) => o.fillRect(x / Q - mx, y / Q - my, w / Q + mx * 2, h / Q + my * 2);
  o.filter = "blur(22px)"; o.fillStyle = `rgba(0,0,0,${m.stretto ? .78 : .7})`; copri(m.testo, 6, 8);
  o.filter = "blur(5px)"; o.fillStyle = "rgba(0,0,0,.72)"; m.nomi.forEach(n => copri(n, 5, 3));
  g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; g.drawImage(ombra, 0, 0);
  p.filter = "blur(.6px)"; p.imageSmoothingQuality = "high"; p.drawImage(c, 0, 0, pochi.width, pochi.height);
  return p.getImageData(0, 0, pochi.width, pochi.height);
}

function disegna() {
  if (!sezione.classList.contains("attiva")) return;
  const m = misure(), chiave = [m.W, m.H, m.testo[3] | 0, devicePixelRatio].join();
  if (chiave === pronta) return;
  pronta = chiave; cancelAnimationFrame(giro); lume.classList.remove("su"); cielo.classList.remove("su");
  const [c, luce] = foglio(m.W / Q, m.H / Q); let i = 0;
  const veli = () => { if (i < 4) { velo(luce, m.W, 300 + i * (m.tetti - 300) / 3, 5 + i * 11, i); i++; giro = requestAnimationFrame(veli); } else scrivi(); }; // uno per fotogramma
  const scrivi = () => {
    const { data: D, width: C, height: R } = traduci(m, c, luce), g = cielo.getContext("2d"); let y = 0;
    d = Math.min(2, devicePixelRatio || 1, Math.sqrt(16e6 / (m.W * m.H)));
    cielo.width = m.W * d; cielo.height = m.H * d; riquadro.style.width = cielo.style.width = m.W + "px"; riquadro.style.height = cielo.style.height = m.H + "px";
    lume.width = LX * d; lume.height = LY * d; lume.style.width = LX + "px"; lume.style.height = LY + "px";
    g.scale(d, d); g.font = `400 ${CH}px "JetBrains Mono"`; g.textBaseline = "top";
    const righe = () => { // un po' di righe per fotogramma, così la pagina resta pronta
      for (const fine = performance.now() + 7; y < R && performance.now() < fine; y++) for (let x = 0; x < C; x++) {
        const i = (y * C + x) * 4, a = D[i + 3] / 255; if (a < .035) continue;
        g.globalAlpha = Math.min(1, a * 2.1); g.fillStyle = `rgb(${D[i]},${D[i + 1]},${D[i + 2]})`;
        g.fillText(SEGNI[Math.min(SEGNI.length - 1, Math.pow(a, .7) * SEGNI.length + (x * 7 + y * 13) % 4 | 0)], x * CW, y * CH);
      }
      if (y < R) giro = requestAnimationFrame(righe); else cielo.classList.add("su");
    };
    giro = requestAnimationFrame(righe);
  };
  giro = requestAnimationFrame(veli);
}

// Il lume: un cerchio di cielo acceso attorno al puntatore, anche mentre la pagina scorre.
let mx = 0, my = 0, chiesto = 0;
function illumina() {
  chiesto = 0; if (!cielo.classList.contains("su") || !sezione.classList.contains("attiva")) return;
  const x = Math.round(mx - LX / 2), y = Math.round(my + scrollY - LY / 2);
  l.globalCompositeOperation = "source-over"; l.setTransform(1, 0, 0, 1, 0, 0); l.clearRect(0, 0, lume.width, lume.height); l.drawImage(cielo, -x * d, -y * d);
  l.globalCompositeOperation = "destination-in"; l.setTransform(LX / 2 * d, 0, 0, LY / 2 * d, LX / 2 * d, LY / 2 * d);
  const g = l.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, "#000"); g.addColorStop(.45, "rgba(0,0,0,.6)"); g.addColorStop(1, "rgba(0,0,0,0)"); l.fillStyle = g; l.fillRect(-1, -1, 2, 2);
  lume.style.transform = `translate(${x}px, ${y}px)`; lume.classList.add("su");
}
const chiedi = () => { if (!chiesto) chiesto = requestAnimationFrame(illumina); };
const verso = p => { mx = p.clientX; my = p.clientY; chiedi(); }, spegni = () => { cancelAnimationFrame(chiesto); chiesto = 0; lume.classList.remove("su"); };
addEventListener("pointermove", e => { if (e.pointerType === "mouse") verso(e); });
document.documentElement.addEventListener("pointerleave", spegni);
for (const t of ["touchstart", "touchmove"]) addEventListener(t, e => verso(e.touches[0]), { passive: true });
for (const t of ["touchend", "touchcancel"]) addEventListener(t, spegni, { passive: true });
addEventListener("scroll", () => { if (lume.classList.contains("su")) chiedi(); }, { passive: true });

let attesa = 0;
const poi = () => { clearTimeout(attesa); attesa = setTimeout(disegna, 160); }; // dopo le casette, che danno la misura alla pagina
addEventListener("cambiosezione", () => { spegni(); poi(); });
addEventListener("resize", poi);
document.fonts.load(`400 ${CH}px "JetBrains Mono"`).then(poi);
})();
