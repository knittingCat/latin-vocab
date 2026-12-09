const http = require('http');
const path = require('path');
const fs = require('fs');
const os = require('os');
const ai = require('./ai');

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

function readJson(req, res, then) {
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size > 200000) { res.writeHead(413).end(); req.destroy(); } else chunks.push(c);
  });
  req.on('end', () => {
    let body;
    try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (_) { return res.writeHead(400).end('bad json'); }
    then(body);
  });
}

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function handleAi(req, res, name) {
  if (name === 'status' && req.method === 'GET') return sendJson(res, 200, { enabled: ai.enabled() });
  if (req.method !== 'POST' && req.method !== 'PUT') return res.writeHead(405).end();
  readJson(req, res, async (body) => {
    try {
      if (name === 'key') {
        ai.saveApiKey(String(body.key || '').trim());
        return sendJson(res, 200, { enabled: ai.enabled() });
      }
      if (!ai.enabled()) return sendJson(res, 400, { error: 'No API key set. Add one in the AI help settings.' });
      if (name === 'explain') return sendJson(res, 200, { text: await ai.explainWord(body) });
      if (name === 'plan') return sendJson(res, 200, { text: await ai.studyPlan(body) });
      res.writeHead(404).end();
    } catch (err) {
      const [status, message] = ai.describeError(err);
      sendJson(res, status, { error: message });
    }
  });
}

const server = http.createServer((req, res) => {
  // Local-only guard: refuse DNS-rebinding hosts, and require a custom header on writes so
  // other websites open in the browser can't trigger them (it forces a CORS preflight we never answer).
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '')) return res.writeHead(403).end();
  if (req.method !== 'GET' && req.headers['x-requested-with'] !== 'latin-vocab') return res.writeHead(403).end();
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api/data') return handleData(req, res);
  if (url.pathname.startsWith('/api/ai/')) return handleAi(req, res, url.pathname.slice('/api/ai/'.length));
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
