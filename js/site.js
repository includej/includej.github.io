// DOM del sito: una sezione alla volta, con l'indirizzo sempre pulito, barra e tastiera. La logica pura sta in nav.js.

const MODO = { modo: "barra" };
const barraVoci = () => [...document.querySelectorAll(".barra a[data-i]")];
const voceAttiva = () => document.querySelector(".barra a.on");

function mostra(id) {
  if (TUTTE.indexOf(id) < 0) id = "home";
  if (id === NASCOSTA) mostraUno("#unsaid .pensieri", n => dellaSettimana(n, new Date()));
  document.querySelectorAll("main>section").forEach(s => s.classList.toggle("attiva", s.id === id));
  barraVoci().forEach(a => {
    const on = a.getAttribute("href") === "#" + id;
    a.classList.toggle("on", on);
    if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.title = "includej · " + (id === NASCOSTA ? "…" : "/" + id);
  window.scrollTo(0, 0);
}

// Di una lista si vede una voce sola; senza JavaScript si vedono tutte.
function mostraUno(lista, scegli) {
  const voci = [...document.querySelectorAll(lista + " li")];
  const k = scegli(voci.length);
  voci.forEach((li, i) => { li.hidden = i !== k; });
  return k;
}

function indiceAttivo() {
  return Math.max(0, TUTTE.indexOf(sezioneAttiva())); // non dalla barra: la sezione nascosta lì non c'è
}

function fuocoBarra() {
  const a = voceAttiva();
  if (a) { a.focus(); return; }
  // sezione nascosta: nessuna voce da illuminare, ma i tasti restano quelli della barra
  if (document.activeElement) document.activeElement.blur();
  MODO.modo = "barra";
}

const FOCALIZZABILI = "a[href], button, input, textarea, select, [tabindex]:not([tabindex='-1'])";
// Il titolo della sezione attiva prende il fuoco (senza far scorrere la pagina).
function fuocoTitolo() {
  const h = document.querySelector("main>section.attiva h2");
  if (!h) return;
  h.setAttribute("tabindex", "-1");
  h.focus({ preventScroll: true });
}

function fuocoContenuto() {
  const sez = document.querySelector("main>section.attiva");
  if (!sez) return;
  let el = sez.querySelector(FOCALIZZABILI);
  if (!el || el.getBoundingClientRect().top > innerHeight - 60) { // niente da premere, o è sotto un testo lungo: si parte dal titolo
    el = sez.querySelector("h2");
    if (!el) return;
    el.setAttribute("tabindex", "-1");
  }
  el.focus();
}

function inCampo() {
  const e = document.activeElement;
  return !!(e && e.matches("input, textarea, [contenteditable]"));
}

const sezioneAttiva = () => { const s = document.querySelector("main>section.attiva"); return s ? s.id : null; };
// L'indirizzo resta quello del sito: la sezione sta nello stato della cronologia (così indietro e ricarica funzionano).
const pulito = () => location.pathname + location.search;

// Cambia sezione. Se il fuoco era nel contenuto (un nome della home, per esempio) la sezione che si chiude lo
// farebbe cadere sul body: passa al titolo della nuova sezione e si resta in modo contenuto.
// Se partiva dalla barra, resta alla barra.
function apriSezione(id) {
  if (sezioneAttiva() === id) return;
  const e = document.activeElement;
  const nelContenuto = !!(e && e.closest("main")) || (MODO.modo === "contenuto" && (!e || e === document.body));
  mostra(id);
  if (nelContenuto) {
    fuocoTitolo();
    MODO.modo = "contenuto";
  } else if (e && e.closest(".barra")) MODO.modo = "barra";
  window.dispatchEvent(new Event("cambiosezione"));
}

// Come apriSezione, con una voce nuova nella cronologia.
function vai(id) {
  if (sezioneAttiva() === id) return;
  history.pushState({ sezione: id }, "", pulito());
  apriSezione(id);
}

// I link interni restano «#nome» (servono senza JavaScript e per aprirli in un'altra scheda).
document.addEventListener("click", e => {
  const a = e.target instanceof Element && e.target.closest('a[href^="#"]');
  if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const id = a.getAttribute("href").slice(1);
  if (TUTTE.indexOf(id) < 0) return;
  e.preventDefault();
  vai(id);
});

// Indietro e avanti.
window.addEventListener("popstate", e => {
  if (!location.hash) apriSezione((e.state && e.state.sezione) || "home");
});

// Un indirizzo con «#nome» scritto a mano o ricevuto: apre la sezione e si ripulisce.
window.addEventListener("hashchange", () => {
  if (!location.hash) return;
  const id = sezioneDaHash(location.hash);
  history.replaceState({ sezione: id }, "", pulito());
  apriSezione(id);
});

const bottoneNeve = document.querySelector("button.neve");
if (bottoneNeve) bottoneNeve.addEventListener("click", toccaNeve);
neveDiStagione();

const bottoneNome = document.querySelector("button.nome");
if (bottoneNome) bottoneNome.addEventListener("click", toccaKoi);

document.addEventListener("keydown", e => {
  // Sul tasto della neve e sul nome Invio e Spazio sono del browser (fanno clic): azioneTasto li prenderebbe come Invio della barra.
  if ((document.activeElement === bottoneNeve || document.activeElement === bottoneNome) && (e.key === "Enter" || e.key === " ")) return;
  // «*» accende e spegne la neve da qualunque punto (non scrivendo in un campo, non con Ctrl/Alt/Meta).
  if (e.key === "*" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing && !inCampo()) {
    e.preventDefault();
    toccaNeve();
    return;
  }
  const az = azioneTasto(e, { modo: MODO.modo, i: indiceAttivo(), n: SEZIONI.length, tot: TUTTE.length, inCampo: inCampo() });
  if (!az) {
    // Esc con il fuoco in un punto qualunque della barra: torna alla voce attiva.
    if (e.key === "Escape" && MODO.modo === "barra" && document.activeElement !== voceAttiva() && !inCampo()) fuocoBarra();
    return;
  }
  if (az.vai !== undefined) {
    e.preventDefault();
    vai(TUTTE[az.vai]);
    fuocoBarra();
    if (e.key === "Tab") indizioInvio(true);
  } else if (az.modo === "contenuto") {
    e.preventDefault();
    fuocoContenuto();
  } else if (az.modo === "barra") {
    e.preventDefault();
    fuocoBarra();
  }
});

document.addEventListener("focusin", e => {
  if (e.target.closest(".barra")) MODO.modo = "barra";
  else if (e.target.closest("main")) { MODO.modo = "contenuto"; indizioInvio(false); }
});
// Tab gira fra le sezioni: «↵ enter» in barra dice come entrarci. Sparisce entrando o usando il mouse.
document.addEventListener("pointerdown", () => indizioInvio(false));
function indizioInvio(si) { document.querySelector(".barra").classList.toggle("tasti", si); }

// «skip to content»: #contenuto non è una sezione, porta al modo contenuto.
const salta = document.querySelector("a.salta");
if (salta) salta.addEventListener("click", e => { e.preventDefault(); fuocoContenuto(); });

const conHash = !!location.hash;
{
  const id = conHash ? sezioneDaHash(location.hash) : (history.state && history.state.sezione) || "home";
  mostra(id);
  history.replaceState({ sezione: id }, "", pulito());
  // Chi arriva dritto a una sezione la vede quando anche gli altri script l'hanno preparata: è già nella sua forma, e niente si sposta.
  const radice = document.documentElement;
  if (radice.classList.contains("altrove")) {
    radice.classList.replace("altrove", "arriva");
    addEventListener("DOMContentLoaded", () => radice.classList.remove("arriva"), { once: true });
  }
}

// Apertura diretta con un hash: il browser salta all'ancora dopo mostra() e la testata sparirebbe.
// Non succede con ricarica e indietro/avanti, dove il browser ripristina la posizione.
{
  const nav = performance.getEntriesByType("navigation")[0];
  if (conHash && (!nav || nav.type === "navigate")) {
    const alto = () => window.scrollTo(0, 0);
    requestAnimationFrame(() => requestAnimationFrame(alto));
    window.addEventListener("load", () => { alto(); requestAnimationFrame(alto); }, { once: true });
  }
}

// I libri della library, come sono scritti in index.html. Li usano lo scaffale e il «currently reading» della home (js/home/pagina.js).
function leggiLibri() {
  return [...document.querySelectorAll("#library li.libro")].map(li => {
    const t = li.querySelector(".titolo"), a = li.querySelector(".autore"), link = li.querySelector(".titolo a");
    const pct = li.dataset.pct;
    return {
      titolo: t ? t.textContent.trim() : "",
      autore: a ? a.textContent.trim() : "",
      stato: li.dataset.stato,
      copertina: li.dataset.copertina,
      tinta: li.dataset.tinta || "",
      spessore: +li.dataset.spessore || 0,
      nota: li.dataset.nota || "",
      link: link ? link.href : "",
      pct: pct !== undefined && pct.trim() !== "" && isFinite(+pct) ? +pct : undefined,
    };
  });
}

// Il prompt: passando su un'app di tools (o arrivandoci da tastiera) sopra la barra si scrive «open <app>  # nota».
// Al tocco non compare (la nota sta sotto le icone, js/tools.js); i lettori di schermo la sentono come descrizione del link.
{
  const riga = document.createElement("div");
  riga.className = "riga-prompt";
  riga.hidden = true;
  riga.setAttribute("aria-hidden", "true");
  document.body.append(riga);
  const pezzo = classe => { const s = document.createElement("span"); s.className = classe; return s; };
  const chi = pezzo("chi"), cmd = pezzo("cmd"), nota = pezzo("nota"), cursore = pezzo("cursore");
  chi.textContent = "includej:~$ ";
  cursore.textContent = " ";
  riga.append(chi, cmd, nota, cursore);
  let testo = "", meta = "", tasti = null, uscita = null;
  const mostraTesto = v => {
    testo = v;
    const c = v.indexOf("  #"), fine = c < 0 ? v.length : c;
    cmd.textContent = v.slice(0, fine);
    nota.textContent = v.slice(fine);
  };
  // Un tasto alla volta verso il testo voluto: se quello scritto non c'entra si cancella (più in fretta), poi si scrive.
  const batti = () => {
    tasti = null;
    if (testo === meta) return;
    const cancella = !meta.startsWith(testo);
    if (cancella) {
      let n = testo.length - (testo.includes("  #") ? 3 : 1);
      while (n > 0 && meta.startsWith(testo.slice(0, n + 1))) n++; // non oltre la parte in comune
      mostraTesto(testo.slice(0, n));
    } else mostraTesto(meta.slice(0, testo.length + 1));
    tasti = setTimeout(batti, cancella ? 14 : 24);
  };
  const scrivi = a => {
    clearTimeout(uscita);
    meta = a.dataset.cmd + "  # " + a.dataset.nota + " ";
    riga.style.bottom = document.querySelector(".barra").offsetHeight + "px";
    if (riga.hidden) { riga.hidden = false; riga.offsetHeight; } // il reflow fa partire la dissolvenza
    riga.classList.add("su");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) mostraTesto(meta);
    else if (!tasti) batti();
  };
  // Aspetta un attimo: passando da un'app all'altra il prompt resta aperto e si riscrive.
  const chiudi = () => {
    clearTimeout(uscita);
    uscita = setTimeout(() => {
      riga.classList.remove("su");
      uscita = setTimeout(() => { clearTimeout(tasti); tasti = null; riga.hidden = true; mostraTesto(""); }, 250);
    }, 300);
  };
  document.querySelectorAll(".attrezzi [data-cmd]").forEach(a => {
    a.setAttribute("aria-description", a.dataset.nota);
    a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") scrivi(a); });
    a.addEventListener("pointerleave", chiudi);
    a.addEventListener("focus", () => { if (a.matches(":focus-visible")) scrivi(a); });
    a.addEventListener("blur", chiudi);
  });
  addEventListener("cambiosezione", chiudi);
}

// Email: con data-u e data-d pieni diventa un link mailto, altrimenti resta un segnaposto senza href.
function preparaMail() {
  document.querySelectorAll("a.mail").forEach(a => {
    const u = a.dataset.u || "", d = a.dataset.d || "";
    if (u && d) {
      const m = componiMail(u, d);
      a.href = "mailto:" + m;
      a.textContent = m;
    } else {
      a.removeAttribute("href");
      a.textContent = "[alias soon]";
    }
  });
}
preparaMail();
