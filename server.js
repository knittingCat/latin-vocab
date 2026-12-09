const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');

const HOST = '127.0.0.1';
const PUBLIC = path.join(__dirname, 'public');
const DATA_DIR = path.join(os.homedir(), '.latin-vocab');
const DATA_FILE = path.join(DATA_DIR, 'data.json');
const PID_FILE = path.join(os.homedir(), '.latin-vocab.pid');
const MAX_PORT_TRIES = 20;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
};

function requestedPort() {
  const flag = process.argv.indexOf('--port');
  if (flag !== -1 && process.argv[flag + 1]) return Number(process.argv[flag + 1]);
  return Number(process.env.PORT) || 3100;
}

function handleData(req, res) {
  if (req.method === 'GET') {
    let body = '{}';
    try { body = fs.readFileSync(DATA_FILE, 'utf8'); } catch (_) {}
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    return res.end(body);
  }
  if (req.method === 'PUT') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        JSON.parse(text);
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const tmp = DATA_FILE + '.tmp';
        fs.writeFileSync(tmp, text);
        fs.renameSync(tmp, DATA_FILE);
        res.writeHead(204).end();
      } catch (_) {
        res.writeHead(400).end('bad json');
      }
    });
    return;
  }
  res.writeHead(405).end();
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/data') return handleData(req, res);
  if (req.method !== 'GET') return res.writeHead(405).end();
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname);
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep)) return res.writeHead(403).end();
  fs.readFile(file, (err, buf) => {
    if (err) return res.writeHead(404).end('not found');
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    res.end(buf);
  });
});

function cleanupPidFile() {
  try {
    if (fs.readFileSync(PID_FILE, 'utf8').split(' ')[0] === String(process.pid)) fs.unlinkSync(PID_FILE);
  } catch (_) {}
}

function listen(port, triesLeft) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && triesLeft > 0) {
      listen(port + 1, triesLeft - 1);
    } else if (err.code === 'EADDRINUSE') {
      console.error(`Ports ${requestedPort()}-${port} are all in use. Try: latin-vocab --port 8080`);
      process.exit(1);
    } else {
      throw err;
    }
  });
  server.listen(port, HOST, () => {
    fs.writeFileSync(PID_FILE, `${process.pid} ${port}\n`);
    console.log(`Latin vocab running at http://localhost:${port}`);
    console.log(`Progress is saved in ${DATA_FILE}`);
    if (port !== requestedPort()) console.log(`(port ${requestedPort()} was busy)`);
  });
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => {
    cleanupPidFile();
    process.exit(0);
  });
}
process.on('exit', cleanupPidFile);

listen(requestedPort(), MAX_PORT_TRIES);
