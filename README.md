# includej.github.io

Il sito personale di includej, per GitHub Pages. Nessuna build: i file del repo sono il sito.
Il sito è in inglese; documenti e codice sono in italiano.

## Anteprima dal vivo

```
node tools/anteprima.js        # porta 8000
node tools/anteprima.js 8001   # altra porta (la 8080 è tua: non usarla)
```

Serve la radice del repo su `127.0.0.1` e ricarica la pagina quando cambia un file.

Se il sito si costruisce su un'altra macchina, apri un tunnel dal tuo computer
(sostituisci `<user>@<host>` con i tuoi dati; non scriverli mai nel repo, che è pubblico):

```
ssh -N -L 8000:localhost:8000 <user>@<host>
```

poi apri http://localhost:8000.

## Test

Tutti i test, dalla radice del repo (ognuno dei `node` stampa `OK` ed esce con 0):

```
for t in tests/test_*.js; do node "$t"; done      # nav, neve, koi, anteprima, privacy, rete, condivisione, indirizzi, sicurezza
```

`tests/test_privacy.js` controlla che nel repo non ci siano dati personali (percorsi, host, email).

### Prova nel browser

Apre il sito vero in Chrome (navigazione da tastiera, neve, koi, telefono, senza JS). Serve
`playwright-core`, che non è nel repo: installalo in una cartella a parte, fuori dal repo
(`mkdir /tmp/pw && cd /tmp/pw && npm i playwright-core`) oppure usa quello già nella cache di npx
(`ls ~/.npm/_npx/*/node_modules/playwright-core`). Poi:

```
node tools/anteprima.js 8000 &        # la 8000, non la 8080
PLAYWRIGHT=/tmp/pw/node_modules/playwright-core CHROME=/usr/bin/google-chrome \
  node tests/prova-browser.js http://127.0.0.1:8000
kill %1                                # ferma l'anteprima
```

`PLAYWRIGHT` è il percorso di `playwright-core`, `CHROME` quello di un Chrome/Chromium installato.
Stampa `fallimenti 0` se va tutto bene. Per lanciare solo alcune aree: i nomi dopo l'indirizzo, separati da virgole (l'elenco è `aree`, in fondo al file).
La data è ferma al primo luglio, così la neve non parte; timer e fotogrammi sono quelli veri. Ogni errore non gestito di una pagina conta come un fallimento, in qualunque area.

## Modificare i testi

I testi sono in `index.html`. Quelli ancora da scrivere sono segnaposto fra parentesi quadre:
`[what i do: ...]`,
`[title]` / `[author]`, `[description: ...]`. Sostituisci l'intero `[...]`.
Il sito è in inglese.

### Frasi che cambiano

- `.presentazione` in `#whoami`: la presentazione. Su un computer la pagina sta tutta nella finestra: il testo va su due colonne e le case prendono l'altezza che resta
  (`disponi` in `js/case.js`), quindi un testo più lungo le rimpicciolisce; sotto i 640px circa di altezza si torna a scorrere. Lo controlla l'area `finestra` delle prove. Sotto, le casette sul fiume (`js/case.js`): ogni `li[data-casa]` di `.recapiti` è un contatto con la sua casa (contate da 0, dal più formale al più personale; `DENTRO` è quello che si vede dalla porta);
  l'ultima casa ha la luce sempre accesa.
  Dietro c'è l'aurora di lettere (`js/aurora.js`): quasi spenta, si accende attorno al mouse o al dito.
- `ul.mezze` nella home: le mezze frasi. Ne compare una sotto l'intro ogni volta che si guarda un nome, nell'ordine in cui sono scritte;
  `data-poi` è la frase che viene subito dopo e la corregge («nothing to see here» → «look again»). Quello a cui alludono deve essere vero.

Per aggiungerne basta un `<li>`. `data-bozza` segna una lista con frasi non ancora approvate: toglilo quando vanno bene
(`tools/prima_di_pubblicare.js` lo ricorda).

Accanto a ogni nome della home c'è la sua descrizione (`.nota`).

### Projects: tre domande

In cima (`.perche`) c'è la domanda che le tiene insieme. Ogni `article.domanda` di `#projects` è un momento in cui farla (`h3`), la risposta (`.risposta`) e una figura che risponde a chi la guarda (`js/progetti.js`).
Dai 900px di larghezza sta tutto nella finestra: le tre domande a sinistra, a destra la figura di quella indicata (`.su`), con il mouse, un clic, Tab o le frecce ↑↓. Più stretto, o senza JavaScript, le figure stanno una sotto l'altra.
Una domanda o una risposta più lunga di così non entra più nella finestra: lo controlla la prova `finestra`. Le figure stanno ferme finché non si indicano (o si toccano):

- **la porta**: sta socchiusa, con la luce che esce sul pavimento, e si apre indicando la sua domanda, una delle vie o la porta stessa. Quanto è aperta sta in `css/site.css` (`--socchiusa`, `--spalancata`), il colore del legno in `LEGNO`: nel quadro da cui viene è bianca. Ogni `button` di `ul.vie` è un modo di scrivere nei file. `data-file` e `data-riga` sono quello che si legge dietro la porta (dati inventati), `data-nota` è il commento, facoltativo.
- **le parole**: indicando la domanda se ne vanno un passo alla volta; passando su una colonna della tabella resta quella percentuale. Le undici che restano al 95% sono scelte (`RESTANO`) e formano una frase:
  cambiando il testo di `.pagina-eden` vanno riscelte. I numeri della tabella vengono da una prova vera, che sta in un repo a parte: si copiano a mano.
- **il pittore**: uno schizzo che prende colore finché si resta sulla sua domanda, o attorno al mouse e al dito.

Le due immagini sono piccole (`img/projects/`), le lettere le disegna il browser. Vengono da quadri di pubblico dominio:
«Hvide døre» di Vilhelm Hammershøi (1899, raddrizzata e con i pannelli ridisegnati) e «L'arte della pittura» di Johannes Vermeer (un ritaglio).
Il brano è di *Martin Eden* di Jack London, pubblico dominio.

La prima domanda ha una pagina sua, `one-door/` (`css/one-door.css`, `js/one-door.js`): racconta com'è fatto il progetto, senza dati veri. Se il progetto cambia va aggiornata a mano.

### Aggiungere un libro

In `#library`, una riga nella lista:

```html
<li class="libro" data-stato="reading" data-copertina="img/libri/titolo.jpg"><span class="titolo">Titolo</span> <span class="autore">Autore</span></li>
```

- `data-stato` è `reading` (in lettura) o `read` (letto);
- `data-copertina` è l'immagine piccola in `img/libri/` (circa 240px di larghezza), facoltativa;
- un link al libro va dentro `.titolo`: `<span class="titolo"><a href="https://..." target="_blank" rel="noopener">Titolo</a></span>`; nella home diventa cliccabile tutta la riga.

«currently reading» nella home si costruisce da solo dai libri `reading`.

### People: i nomi e i disegni

In `#people` ogni riga di `.gente` è una persona: `<li data-chi="escher" data-tinta="#f3937a"><b>Escher</b> <span class="nota">frase</span></li>`.
`js/people.js` mette i nomi intorno a un mare di lettere, che guardando un nome si riscrive in un disegno; la frase compare sotto, dopo quello che c'è scritto in `data-prima` della lista («i'd ask:»; senza `data-prima` si legge solo la frase).
I disegni sono funzioni in `DISEGNI`, una per ogni `data-chi`: per aggiungere una persona servono la riga, la sua funzione e un posto in `POSTI`.
Non ci sono ritratti: ognuno è rappresentato da quello che ha fatto.
Quattro disegni sono scritti con le lettere fini della home, ognuno con la sua scena in `FINI`: la Medusa di Caravaggio, un rigo scritto da Chopin, per George Hotz un volante che gira da solo e per Fibonacci un girasole. Gli altri sono calcolati con lettere grandi. I fini possono essere al massimo quattro: ognuno usa tre delle sedici immagini che una scheda video tiene insieme di sicuro, più due della pagina e quella delle lettere, che è una per tutti.
Il girasole cresce come quelli veri: ogni seme nasce in mezzo, girato di 137,5 gradi rispetto a quello prima, e spinge gli altri verso l'orlo. Le spirali che ne vengono sono 21 in un verso e 34 nell'altro. Il fiore sboccia una volta, aprendo people; poi si volta verso il puntatore e accende le due spirali che si incrociano lì.
Le due immagini in `img/people/` sono di pubblico dominio. `medusa.webp` è lo scudo di Caravaggio. `chopin.webp` è la fine dello Studio op. 25 n. 4, con la battuta che ha cancellato, dal manoscritto della Bibliothèque nationale de France (Gallica, `btv1b10537069w`; su Wikimedia Commons «4.me Etude (manuscrit autographe)», foglio 4): tiene solo l'inchiostro, bianco su nero, e la scena gli dà il colore.
Aprendo people i disegni fini si preparano uno alla volta. Se la rete è lenta il nome e la domanda cambiano subito, il disegno comincia con lettere grandi e diventa fine quando l'immagine arriva. Tornando su un disegno fine si riprende da dove lo si era lasciato. Li controlla la prova `fini`.
`data-tinta` è il colore della persona: il suo nome ne ha un po' sempre, e lo prende tutto quando lo si guarda.
Niente bordi netti: intorno ai nomi il mare si spegne piano (`VELO`), e ogni disegno sfuma verso i lati. Uno rotondo restituisce anche `tondo`, da che punto del raggio comincia a sfumare (0-1). Lo controlla la prova `sfumature`.
In cima al file ci sono le costanti da provare. Senza WebGL2 o senza JavaScript resta l'elenco con le frasi.

### Aggiungere un'app in tools

Icona quadrata da 192px in `img/tools/`, poi una riga in `#tools`, nel punto in cui la si vuole vedere:

```html
<li data-tinta="#a78bfa"><a href="https://..." target="_blank" rel="noopener" data-cmd="open nome" data-nota="frase breve del prompt"><img src="img/tools/nome.png" alt="" width="72" height="72"><span class="et">nome</span></a></li>
```

`data-tinta` è il colore dell'app: il nome quando la si guarda, il bordo dell'icona e la luce sull'acqua.
Le icone stanno sull'acqua, scritte in lettere (`js/tools.js`): quella che si guarda cresce e diventa vera, il riflesso resta di lettere. In cima al file ci sono le costanti da provare (luce, bordo, grandezza).
`data-nota` si legge nella riga di comando sopra la barra; con il dito, sotto l'acqua.
Con il dito il primo tocco la mostra, il secondo la apre. Senza WebGL2 o senza JavaScript resta l'elenco con le icone.

### Now

In `.adesso` il primo `<p>` è la riga grande, gli altri sono il testo. La data sotto (`.sp`) si aggiorna a mano; su uno schermo largo sta in alto a destra.

### Alias email

In `#whoami`, sopra la casa di mail, `<a class="mail" data-u="utente" data-d="dominio.tld">`: la parte prima della chiocciola sta in
`data-u` e il dominio in `data-d` (la chiocciola la mette il sito, così chi raccoglie indirizzi leggendo le pagine non lo trova intero). Cambiandolo **cambia anche** il testo
dentro il link, quello che si vede senza JavaScript: `utente [at] dominio.tld`.
Finché `data-u`/`data-d` sono vuoti il sito mostra `[alias soon]`, senza link.

### Lo scaffale e il libro dei consigli

In `#library` i primi undici `li.libro` diventano dorsi sullo scaffale (quelli con il titolo fra quadre non si vedono): i libri nuovi vanno in cima.
Ogni libro ha `data-copertina` (immagine alta 400px in `img/libri/`) e `data-tinta="#tela #scritta #fregio"`, i tre colori del dorso presi dalla copertina; senza, il libro è verde e oro.
`data-spessore` su un libro è la larghezza del dorso (se manca, la sceglie il sito). Quelli `reading` hanno il segnalibro.

Lo scaffale è scritto in lettere (`js/library.js`, con `js/lettere.js`): il libro che si guarda si gira e diventa vero, gli altri gli fanno posto. In cima al file le costanti da provare. Si prepara a passi mentre si guarda un'altra sezione, così arrivandoci è già pronto.
Al tocco il primo mostra il libro, il secondo apre il link. Dietro, dai 900px in su, un muro fatto con le frasi di `ul.citazioni`: `data-di` è l'autore, `data-libro` (il titolo esatto) la fa accendere con quel libro.
Le citazioni sono testuali, prese dagli originali. Senza WebGL2 o senza JavaScript resta l'elenco. Tela e disegno della copertina (`copertina.svg`) sono generati; il carattere è EB Garamond (`fonts/OFL-eb-garamond.txt`).

L'ultimo dorso, verde, è il libro dei consigli (lo apre anche il bottone `.lascia` nella frase sotto il titolo): si tira fuori, si apre in mezzo, e con Esc o cliccando fuori torna al suo posto. Sul telefono sta sotto lo scaffale e arrivando si apre da solo.
Le pagine invecchiate sono immagini (`libro-s.webp`, `libro-d.webp`, sul telefono `libro-tel.webp`) fatte per un libro di 640x320: cambiando l'altezza vanno rifatte.
La scrittura è La Belle Aurore (`fonts/OFL-la-belle-aurore.txt`), con il punto interrogativo di un altro carattere della stessa autrice perché il suo sembrava un esclamativo.
Si scrive finché c'è pagina: quello che non ci sta non entra (`riempi` in `js/library.js`), così non compaiono barre di scorrimento.
Non manda niente da solo: apre la posta di chi scrive con il messaggio pronto (`letteraLibro` in `js/nav.js`),
indirizzato all'alias di `#whoami`. Finché l'alias è vuoto il destinatario resta vuoto. Senza JavaScript non si vede.

### La home

A sinistra l'intro, i sei nomi e le letture; a destra un quadro. I nomi sono pieni del loro quadro: quello che si guarda (mouse, Tab, dito) si svuota e le sue
lettere volano a dipingerlo. Tutto sta fra la linea di `includej` e quella di `2026©` (`--larga`), anche mentre si muove. Fermi, non si disegna niente.
Sul telefono il quadro sta fra l'intro e i nomi, il primo tocco mostra e il secondo apre. Con «riduci movimento» il cambio è immediato.
Senza WebGL2 resta un indice semplice (`.semplice`), senza JavaScript i sei link con la descrizione.
Una scheda video imitata dal processore conta come una che non c'è, in tutte le sezioni (`Lettere.apri`): disegnerebbe la home in molti secondi, bloccando la pagina. Lo controlla la prova `imitata`.

Il modo di scegliere le lettere sta in `js/lettere.js`, che serve anche a people. In `js/home/`, nell'ordine in cui si caricano: `motore.js` (scena → caselle → lettere, e il gesto di ogni quadro), `pagina.js` (quando disegnare e misurare, libri, mezze frasi),
`parole.js` (i nomi come finestre), `nomi.js` (dove stanno nomi e quadro), `stormo.js` (il volo), `home.js` (mette insieme: qui ci sono `ordine`, `DURATA` e `GESTO` da provare).
La grandezza dei nomi è `--c` in `css/site.css`. Sotto i 500px di altezza (sul telefono 640) la home si scorre.

I quadri sono in `img/home/`, circa 1,2 MB in tutto, e si scaricano solo quando si apre la home. Il telefono prende quelli che finiscono in `-tel`, a metà grandezza (340 KB): cambiando un quadro va rifatto anche il suo,
riducendolo a metà e salvandolo in WebP a qualità 85 (la prova `lenta` se ne accorge). `forme.webp` dice al motore dove stanno le figure che si muovono:
cambiando un quadro va rifatta la sua parte, e in `nomi.js` va rimisurato `VISTO` (dove comincia e finisce quello che si vede).
In basso nessun quadro finisce tagliato: il ritratto e Babele sfumano già nella loro immagine, la ragazza e san Girolamo li spegne `spegni` in `motore.js`.

### Le pagine alla stessa altezza

La riga sotto il titolo di people e tools è `.sotto`: sta dove le altre pagine cominciano.

Dai 900px di larghezza tutte le pagine stanno nella stessa cornice, così passando da una all'altra niente salta. Le misure sono tre, su `body` in `css/site.css`:
`--larga` (quanto è larga la colonna), `--alto` (quanto è alto il riquadro) e `--cima` (dove comincia). La riga di mezzo è a metà finestra, 6px più sotto.
Una pagina nuova deve usare queste, senza misure sue: la prova `livelli` in `tests/prova-browser.js` confronta titoli, bordi, inizio e riga di mezzo a tre grandezze.
Il posto di ogni disegno è tenuto da subito, così con poca rete niente si sposta quando arriva: lo controlla la prova `lenta`. Chi arriva dritto a una sezione la vede quando gli script l'hanno già preparata (`arriva` in `js/site.js`).
Nessuna scheda si scorre, dai 650px di altezza circa in su: premendo Tab da una all'altra cambia solo il contenuto. Lo controlla la prova `finestra`, che guarda anche la barra:
le voci stanno al centro e non si spostano, perché il posto per l'asterisco di quella accesa è sempre tenuto.

### I caratteri

JetBrains Mono (`fonts/OFL.txt`) è ridotto ai caratteri che servono: latino europeo, punteggiatura, frecce, cornici e quelli usati nelle pagine. Se un carattere nuovo si vede diverso dagli altri, manca lì:
si riparte dai file completi di JetBrains e si rifà la riduzione con `pyftsubset` (fontTools), aggiungendolo.

### Il link condiviso

Quando qualcuno manda il link, chi lo riceve vede titolo, descrizione e immagine: sono i `<meta>` in cima a `index.html`, `one-door/` e `95-in-100/`.
La descrizione è la prima frase della pagina, parola per parola: cambiando quella va cambiata anche qui (`tests/test_condivisione.js` se ne accorge).
L'immagine è `img/anteprima.jpg`, 1200x630 e sotto i 300 KB, altrimenti alcune chat non la mostrano: il ritratto della home con le righe dell'introduzione, senza coordinate. `95-in-100/` ha la sua, `img/anteprima-95.jpg`, stesse misure: il titolo, la domanda e il grafico della trappola.

### Gli indirizzi

`404.html` è la pagina che GitHub Pages mostra a chi arriva a un indirizzo che non c'è: può essere in fondo a qualunque cartella, quindi i suoi percorsi partono da `/`.
`robots.txt` e `sitemap.xml` sono per i motori di ricerca: una pagina nuova va aggiunta alla mappa.
`tests/test_indirizzi.js` controlla tutto questo e che ogni collegamento interno porti a qualcosa.

### La regola di sicurezza

È il `<meta>` in cima a ogni pagina, uguale per tutte: il browser esegue e carica solo i file del sito. Quindi niente `style="..."`, `<style>` o `<script>` scritti dentro le pagine, e niente HTML costruito da una scritta:
si creano gli elementi, oppure, nelle due pagine dei progetti, si passa da `H.createHTML`, dove entrano solo frasi scritte nel codice. `tests/test_sicurezza.js` controlla.

### L'icona della scheda

`img/ritratto-64.png` (la scheda del browser) e `img/ritratto-180.png` (la schermata Home del telefono) sono un ritaglio di `img/home/whoami.webp`, il ritratto della home: 600 px di lato da (100, 0), sul colore di sfondo del sito.
Se cambia il ritratto vanno rifatte: la prova `indirizzo` confronta i colori. Cambiandole conviene cambiare anche il nome del file, perché i browser le tengono in memoria per indirizzo.

### Link esterni

Si aprono in una scheda nuova: ogni `<a>` verso un altro sito ha `target="_blank" rel="noopener"`.

### Indirizzi

L'indirizzo non cambia da una sezione all'altra. Per mandare a qualcuno una sezione precisa si usa il link con `#`,
per esempio `https://includej.github.io/#library`: si apre lì e poi l'indirizzo si ripulisce.

### Neve

Dal 1° dicembre a fine febbraio nevica da sola; `*` la ferma e la riaccende tutto l'anno, e la scelta vale
finché la scheda resta aperta. I mesi sono in `MESI_NEVE` (`js/neve.js`). Con il movimento ridotto non parte.

### Città

In `.piede` della home, dopo «currently building in:»: il testo e `data-poi` sono le due coordinate che si alternano, ogni `CAMBIO` secondi (`js/home/pagina.js`); con «riduci movimento» resta la prima.
Dai 1040px di larghezza la riga sta appena sopra la `*` della neve, più stretto resta in fondo alla colonna.

## Pubblicare

Prima controlla che non restino segnaposto:

```
node tools/prima_di_pubblicare.js
```

Elenca ogni segnaposto e ogni frase in bozza rimasti nelle pagine ed esce con 1 se ce n'è (con 0 se è tutto scritto).
Non fa parte dei test: fallisce finché i testi non sono finiti. Pubblicare = fare push su `main`: solo con un tuo OK esplicito, dopo test e controllo.
`.nojekyll` dice a GitHub Pages di servire i file così come sono.
