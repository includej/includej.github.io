#!/usr/bin/env node
// Anteprima dal vivo: serve la radice del repo e ricarica la pagina quando un file cambia.
// Uso: node tools/anteprima.js [porta=8000]
const http = require('http');
const fs = require('fs');
const path = require('path');

const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
const IGNORATE = ['.git', '.superpowers', '.playwright-mcp'];
// un file a parte e non codice nella pagina: la regola di sicurezza in index.html blocca gli script scritti dentro
const SCRIPT = '<script src="/__ricarica.js"></script>';
const RICARICA = 'new EventSource("/__ricarica").onmessage=function(){location.reload()}';

function crea(radice) {
  const base = path.resolve(radice);
  const clienti = new Set();

  const server = http.createServer((req, res) => {
    // Solo localhost / 127.0.0.1 sulla porta del server (difende da DNS rebinding)
    const porta = server.address() && server.address().port;
    if (!['localhost:' + porta, '127.0.0.1:' + porta].includes(req.headers.host)) {
      res.writeHead(421); return res.end('host non ammesso');
    }
    let percorso;
    try {
      percorso = decodeURIComponent(req.url.split('?')[0]);
    } catch (e) {
      res.writeHead(400); return res.end('richiesta non valida');
    }

    if (percorso.includes('\0')) {
      res.writeHead(400); return res.end('richiesta non valida');
    }

    if (percorso === '/__ricarica.js') {
      res.writeHead(200, { 'content-type': TIPI['.js'], 'cache-control': 'no-store' });
      return res.end(RICARICA);
    }
    if (percorso === '/__ricarica') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(': ok\n\n');
      clienti.add(res);
      req.on('close', () => clienti.delete(res));
      return;
    }

    // nessun file o cartella nascosti (.git, .superpowers, ...)
    if (percorso.split('/').some(s => s.startsWith('.'))) {
      res.writeHead(404); return res.end('non trovato');
    }
    if (percorso.endsWith('/')) percorso += 'index.html';
    const file = path.resolve(base, '.' + path.sep + percorso);
    if (file !== base && !file.startsWith(base + path.sep)) {
      res.writeHead(404); return res.end('non trovato');
    }
    fs.readFile(file, (err, dati) => {
      if (err) return fs.readFile(path.join(base, '404.html'), (manca, pagina) => { // come GitHub Pages
        res.writeHead(404, { 'content-type': manca ? TIPI['.txt'] : TIPI['.html'], 'cache-control': 'no-store' });
        res.end(manca ? 'non trovato' : pagina);
      });
      const ext = path.extname(file).toLowerCase();
      const tipo = TIPI[ext] || 'application/octet-stream';
      if (ext === '.html') {
        const testo = dati.toString('utf8');
        dati = Buffer.from(testo.includes('</body>') ? testo.replace('</body>', SCRIPT + '</body>') : testo + SCRIPT);
      }
      res.writeHead(200, { 'content-type': tipo, 'cache-control': 'no-store' });
      res.end(dati);
    });
  });

  // Avvisa i browser collegati che qualcosa è cambiato.
  server.ricarica = () => { for (const c of clienti) c.write('data: ricarica\n\n'); };
  return server;
}

module.exports = { crea };

if (require.main === module) {
  const radice = path.resolve(__dirname, '..');
  const porta = parseInt(process.argv[2], 10) || 8000;
  const server = crea(radice);
  let attesa = null;
  fs.watch(radice, { recursive: true }, (evento, nome) => {
    if (nome && IGNORATE.includes(nome.split(path.sep)[0])) return;
    clearTimeout(attesa);
    attesa = setTimeout(() => server.ricarica(), 80);
  });
  server.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? 'porta ' + porta + ' occupata: prova con un\'altra (node tools/anteprima.js <porta>)' : 'errore: ' + e.message);
    process.exit(1);
  });
  server.listen(porta, '127.0.0.1', () => console.log('anteprima su http://127.0.0.1:' + porta));
}
