// Prova dell'anteprima: serve i file, inietta il ricaricamento, non esce dalla radice.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { crea } = require('../tools/anteprima.js');

// La radice servita è una sottocartella: accanto ci sta un file segreto da non raggiungere.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'anteprima-'));
const radice = path.join(tmp, 'radice');
fs.mkdirSync(radice);
fs.writeFileSync(path.join(tmp, 'segreto.txt'), 'segreto');
fs.writeFileSync(path.join(radice, 'index.html'), '<html><body>ciao</body></html>');
fs.mkdirSync(path.join(radice, 'fonts'));
fs.writeFileSync(path.join(radice, 'fonts', 'x.woff2'), 'finto');

function chiedi(porta, percorso, soloIntestazioni, host) {
  return new Promise((ok, ko) => {
    // http.request non normalizza il percorso, così ../ arriva davvero al server
    const rq = http.request({ host: '127.0.0.1', port: porta, path: percorso, headers: host ? { Host: host } : {} }, (rs) => {
      if (soloIntestazioni) { rs.destroy(); return ok({ stato: rs.statusCode, tipo: rs.headers['content-type'], corpo: '' }); }
      let corpo = '';
      rs.on('data', (d) => (corpo += d));
      rs.on('end', () => ok({ stato: rs.statusCode, tipo: rs.headers['content-type'], corpo }));
    });
    rq.on('error', ko);
    rq.end();
  });
}

(async () => {
  const server = crea(radice);
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const porta = server.address().port;
  try {
    let r = await chiedi(porta, '/');
    assert.strictEqual(r.stato, 200);
    assert.ok(r.corpo.includes('src="/__ricarica.js"'), 'script di ricaricamento iniettato');
    r = await chiedi(porta, '/__ricarica.js');
    assert.ok(r.stato === 200 && /javascript/.test(r.tipo) && r.corpo.includes('EventSource("/__ricarica")'), 'script di ricaricamento');

    r = await chiedi(porta, '/fonts/x.woff2');
    assert.strictEqual(r.stato, 200);
    assert.strictEqual(r.tipo, 'font/woff2');

    // un indirizzo che non c'è: la pagina 404 del sito, come GitHub Pages; se il sito non ce l'ha, due parole
    r = await chiedi(porta, '/non/esiste');
    assert.ok(r.stato === 404 && r.corpo === 'non trovato');
    fs.writeFileSync(path.join(radice, '404.html'), '<p>persa</p>');
    r = await chiedi(porta, '/non/esiste');
    assert.ok(r.stato === 404 && /html/.test(r.tipo) && r.corpo.includes('persa'), 'pagina 404');

    r = await chiedi(porta, '/../segreto.txt');
    assert.strictEqual(r.stato, 404);
    r = await chiedi(porta, '/%2e%2e/segreto.txt');
    assert.strictEqual(r.stato, 404);

    r = await chiedi(porta, '/__ricarica', true);
    assert.strictEqual(r.tipo, 'text/event-stream');
    // File e cartelle con il punto (.git, .superpowers) non si servono
    fs.mkdirSync(path.join(radice, '.git'));
    fs.writeFileSync(path.join(radice, '.git', 'config'), 'segreto');
    r = await chiedi(porta, '/.git/config');
    assert.strictEqual(r.stato, 404);
    r = await chiedi(porta, '/fonts/../.git/config');
    assert.strictEqual(r.stato, 404);
    r = await chiedi(porta, '/%2egit/config');
    assert.strictEqual(r.stato, 404);

    // Host diverso da localhost / 127.0.0.1 con la porta giusta: rifiutato
    r = await chiedi(porta, '/', false, 'evil.example:' + porta);
    assert.strictEqual(r.stato, 421);
    r = await chiedi(porta, '/', false, '127.0.0.1:1');
    assert.strictEqual(r.stato, 421);
    r = await chiedi(porta, '/', false, 'localhost:' + porta);
    assert.strictEqual(r.stato, 200);

    // %00: 400 e il server resta vivo
    r = await chiedi(porta, '/%00');
    assert.strictEqual(r.stato, 400);
    r = await chiedi(porta, '/');
    assert.strictEqual(r.stato, 200);

    console.log('OK');
  } finally {
    server.closeAllConnections();
    server.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((e) => { console.error(e); process.exit(1); });
