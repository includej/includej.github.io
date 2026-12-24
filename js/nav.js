// Logica pura di navigazione: nessun DOM, testata in Node (tests/test_nav.js).
const SEZIONI = ["home", "whoami", "projects", "people", "tools", "now", "library"];
// La sezione che il menu non nomina: si apre con «7», il numero dopo l'ultimo della barra, dalle frasi «porta» della home o dall'ottava casa di whoami; nella barra non c'è e Tab la salta.
const NASCOSTA = "unsaid", TASTO_NASCOSTA = String(SEZIONI.length);
const TUTTE = [...SEZIONI, NASCOSTA];

// Hash → nome di sezione. Tollera "#/nome" e maiuscole; il resto apre la home.
function sezioneDaHash(hash) {
  const nome = String(hash || "").replace(/^#\/?/, "").toLowerCase();
  return TUTTE.indexOf(nome) >= 0 ? nome : "home";
}

// n: sezioni del giro di Tab; tot (facoltativo): con quella nascosta, che è l'ultima.
// Tasto → azione: {vai:indice}, {modo:"contenuto"|"barra"} oppure null (lo gestisce il browser).
function azioneTasto(e, stato) {
  if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing || stato.inCampo) return null;
  const { key } = e, { modo, i, n, tot = n } = stato;
  if (!e.shiftKey && /^[0-9]$/.test(key) && +key < n) return { vai: +key };
  if (!e.shiftKey && key === TASTO_NASCOSTA && tot > n) return { vai: n };
  if (modo === "barra") {
    if (key === "Tab" && i >= n) return { vai: e.shiftKey ? n - 1 : 0 };
    if (key === "Tab") return { vai: e.shiftKey ? (i + n - 1) % n : (i + 1) % n };
    if (key === "ArrowDown" || key === "Enter") return { modo: "contenuto" };
  } else if (modo === "contenuto") {
    if (key === "Escape") return { modo: "barra" };
  }
  return null;
}

// Il pensiero della settimana: cambia il lunedì a mezzanotte (ora di chi guarda) e gira in tondo.
function dellaSettimana(n, data) {
  const giorni = Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) / 864e5; // il giorno 0 era un giovedì
  return Math.floor((giorni + 3) / 7) % n;
}

function componiMail(u, d) { return u + "@" + d; }

// Libri in lettura, nell'ordine dato.
function libriInLettura(libri) { return libri.filter(l => l.stato === "reading"); }

// Barra di avanzamento: round(pct/100*w) blocchi pieni, il resto vuoti, poi " pct%". Non numerico → "".
function barraLettura(pct, w = 11) {
  if (typeof pct !== "number" || !isFinite(pct)) return "";
  const p = Math.round(Math.max(0, Math.min(100, pct)));
  const n = Math.round(p / 100 * w);
  return "▓".repeat(n) + "░".repeat(w - n) + " " + p + "%";
}

// Il consiglio di un libro diventa un messaggio già scritto nella posta di chi consiglia. Senza alias il destinatario resta vuoto.
function letteraLibro(mail, { titolo, autore, perche, da }) {
  const riga = s => (s || "").replace(/\s+/g, " ").trim(), t = riga(titolo), a = riga(autore), p = (perche || "").trim(), d = riga(da);
  const corpo = [t + (a ? ", " + a : ""), p, d && "from: " + d].filter(Boolean).join("\n\n").replace(/\r?\n/g, "\r\n");
  return "mailto:" + mail + "?subject=" + encodeURIComponent("a book for you: " + t) + "&body=" + encodeURIComponent(corpo);
}

if (typeof module !== "undefined") module.exports = { letteraLibro, SEZIONI, NASCOSTA, TUTTE, sezioneDaHash, azioneTasto, dellaSettimana, componiMail, libriInLettura, barraLettura };
