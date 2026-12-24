// La pagina della home, senza disegni: quando disegnare, quando misurare, i libri in lettura, le mezze frasi.
window.Pagina = (() => {
const sezione = document.querySelector("#home"), largo = matchMedia("(min-width: 900px)"), fermo = matchMedia("(prefers-reduced-motion: reduce)"), tocco = matchMedia("(hover: none)");
const attiva = () => sezione.classList.contains("attiva");
// Disegna solo quando serve: f(dt, adesso) risponde true se qualcosa si muove ancora, altrimenti tutto si ferma e non consuma niente.
function ciclo(f) {
  let giro = 0, prima = 0;
  const passo = t => { giro = 0; if (!attiva()) return; const dt = prima ? Math.min(.1, (t - prima) / 1000) : .016; prima = t; if (f(dt, t)) sveglia(); else prima = 0; };
  const sveglia = () => { giro = giro || requestAnimationFrame(passo); }; return sveglia;
}
// Chiama f quando la home si apre e quando cambia la finestra (sul telefono solo se cambia la larghezza: la barra del browser va e viene).
function misure(f) {
  let ultima = "", attesa = 0; const prova = () => { if (!attiva()) return; const ora = [innerWidth, largo.matches ? innerHeight : 0, devicePixelRatio].join(); if (ora !== ultima) { ultima = ora; f(); sezione.classList.add("viva"); } };
  addEventListener("resize", () => { clearTimeout(attesa); attesa = setTimeout(prova, 130); }); addEventListener("cambiosezione", prova); prova();
}
// La tela copre tutto lo schermo sopra la barra in basso. Risponde larghezza e altezza.
function stendi(tela, alta = innerHeight - 36) { const s = sezione.getBoundingClientRect(); tela.style.left = -s.left + "px"; tela.style.top = -(s.top + scrollY) + "px"; return [document.documentElement.clientWidth, alta]; }
// Un collegamento da guardare: col mouse passandoci sopra, da tastiera con Tab.
function voce(a, guarda, lascia, quanto = () => 0) {
  let intento = 0;
  a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { const ms = quanto(); if (ms) intento = setTimeout(guarda, ms); else guarda(); } });
  a.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") { clearTimeout(intento); lascia(); } });
  a.addEventListener("focus", () => { if (a.matches(":focus-visible")) guarda(); }); a.addEventListener("blur", lascia);
}
// Chi va verso il quadro attraversa le altre righe in diagonale: finché il mouse corre a destra si aspetta un attimo prima di cambiare.
const corsa = { x: 0, y: 0 }; sezione.addEventListener("pointermove", e => { corsa.x = corsa.x * .7 + e.movementX * .3; corsa.y = corsa.y * .7 + e.movementY * .3; });
const indugio = altro => altro && corsa.x > Math.abs(corsa.y) * .7 ? 280 : 45;
// Sul telefono il primo tocco mostra, il secondo apre: come i libri in library.
const primoTocco = (a, su, mostra) => a.addEventListener("click", e => { if (tocco.matches && !su()) { e.preventDefault(); e.stopPropagation(); mostra(); } });
const libri = () => {
  const leggo = sezione.querySelector(".leggo"), L = libriInLettura(leggiLibri()); if (!leggo) return [];
  const aa = L.map(l => { const li = document.createElement("li"), a = document.createElement("a"), b = document.createElement("span"); b.className = "titolo"; b.textContent = l.titolo; a.append(b, ", " + l.autore); a.href = l.link; a.target = "_blank"; a.rel = "noopener"; li.append(a); leggo.querySelector("ul").append(li); return { a, l }; });
  leggo.hidden = !L.length; return aa;
};
// Le mezze frasi di ul.mezze: una sotto l'intro ogni volta che si guarda un nome, nell'ordine in cui sono scritte, ognuna seguita dalla sua correzione (data-poi).
const FRASI = [...sezione.querySelectorAll(".mezze li")].flatMap(li => { const porta = "porta" in li.dataset, poi = li.dataset.poi; return poi ? [{ t: li.textContent }, { t: poi, porta }] : [{ t: li.textContent, porta }]; });
let detta = 0, tace = 0;
function parla() {
  const mezza = sezione.querySelector(".mezza"); mezza.classList.add("via"); clearTimeout(tace);
  tace = setTimeout(() => { const f = FRASI[detta++ % FRASI.length]; mezza.textContent = f.t; mezza.classList.toggle("porta", !!f.porta); mezza.classList.remove("via"); }, fermo.matches ? 0 : 360);
}
// Toccando la porta (data-porta) si apre la sezione nascosta: è l'unica via dal telefono, e non lo dice.
sezione.querySelector(".mezza").addEventListener("click", e => { if (e.currentTarget.classList.contains("porta")) vai(NASCOSTA); });
// «currently building in»: le due coordinate (testo e data-poi) si alternano. Dove c'è spazio la riga sta appena sopra la * della neve, altrimenti in fondo alla colonna (css/site.css).
// ── DA PROVARE ── ogni quanti secondi cambia
const CAMBIO = 7;
{
  const dove = sezione.querySelector(".piede span");
  setInterval(() => { if (!attiva() || document.hidden || fermo.matches) return; dove.classList.add("via"); setTimeout(() => { const t = dove.textContent; dove.textContent = dove.dataset.poi; dove.dataset.poi = t; dove.classList.remove("via"); }, 600); }, CAMBIO * 1000);
}
const limita = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), verso = (v, meta, dt, quanto) => { const n = v + (meta - v) * (1 - Math.exp(-dt * quanto)); return Math.abs(n - meta) < .0015 * Math.max(1, Math.abs(meta)) ? meta : n; };
return { sezione, largo, fermo, attiva, ciclo, misure, stendi, voce, indugio, primoTocco, libri, parla, limita, verso };
})();
