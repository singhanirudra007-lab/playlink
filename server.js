import {createServer} from 'node:http';
import {createServer as createSecureServer} from 'node:https';
import {readFile} from 'node:fs/promises';
import {networkInterfaces} from 'node:os';
import {randomBytes, randomInt} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {WebSocketServer} from 'ws';
import QRCode from 'qrcode';

const demo = process.argv.includes('--demo');
if (!demo && process.platform !== 'win32') throw new Error('The Windows gamepad host requires Windows. Use npm run demo for simulation.');
const port = Number(process.env.PORT || 3000);
const isPrivate = ip => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip.replace(/^::ffff:/, ''));
const interfaces = Object.values(networkInterfaces()).flat().filter(n => n.family === 'IPv4' && !n.internal && isPrivate(n.address));
const address = process.env.PLAYLINK_IP || interfaces[0]?.address || '127.0.0.1';
if (!demo && address !== '127.0.0.1' && !interfaces.some(n => n.address === address)) throw new Error('PLAYLINK_IP must be a private IPv4 address assigned to this computer.');
const certificate = process.env.PLAYLINK_TLS_CERT;
const privateKey = process.env.PLAYLINK_TLS_KEY;
if (Boolean(certificate) !== Boolean(privateKey)) throw new Error('Set both PLAYLINK_TLS_CERT and PLAYLINK_TLS_KEY for HTTPS.');
const tls = certificate && {
  cert: await readFile(certificate),
  key: await readFile(privateKey)
};
const protocol = tls ? 'https://' : 'http://';
const base = protocol + address + ':' + port;
const previewBase = demo && process.env.PLAYLINK_PREVIEW_URL
  ? new URL(process.env.PLAYLINK_PREVIEW_URL).origin : null;
const local = protocol + '127.0.0.1:' + port;
const adminSecret = randomBytes(24).toString('hex');
let pairing = true;
let pin, token, link, qr;
const demoQrs = new Map();
function rotate() {
  demoQrs.clear();
  pin = String(randomInt(100000, 1000000));
  token = randomBytes(24).toString('hex');
  link = base + '/controller#' + token;
  qr = QRCode.toDataURL(link, {margin: 2, width: 240});
}
rotate();
let bridge;
if (!demo) {
  bridge = spawn('python', ['-u', fileURLToPath(new URL('./bridge.py', import.meta.url))], {stdio: ['pipe', 'pipe', 'inherit']});
  bridge.stdin.on('error', () => process.exit(1));
  bridge.on('error', error => { console.error(error.message); process.exit(1); });
  bridge.on('exit', () => { console.error('Windows gamepad bridge stopped.'); process.exit(1); });
  await new Promise(resolve => bridge.stdout.once('data', resolve));
}
const players = new Map();
const wss = new WebSocketServer({noServer: true, maxPayload: 1024});
function command(message) {
  if (bridge) bridge.stdin.write(JSON.stringify(message) + '\n');
}
function remove(ws) {
  const player = players.get(ws);
  if (!player) return;
  players.delete(ws);
  command({op: 'remove', slot: player.slot});
}
const validHost = req => demo || [new URL(base).host, new URL(local).host].includes(req.headers.host);
const isAdmin = req => demo || (req.socket.remoteAddress?.replace(/^::ffff:/, '') === '127.0.0.1' &&
  req.headers.host === new URL(local).host && req.headers['x-playlink-admin'] === adminSecret);

const assets = new Map(await Promise.all([
  ['/', 'index.html', 'text/html'], ['/controller', 'index.html', 'text/html'],
  ['/app.js', 'app.js', 'text/javascript'], ['/tilt.js', 'tilt.js', 'text/javascript'], ['/style.css', 'style.css', 'text/css']
].map(async ([route, file, type]) => [route, [await readFile(new URL('./public/' + file, import.meta.url)), type]])));
async function handleRequest(req, res) {
  const path = req.url.split('?')[0];
  const send = (status, value) => {
    res.writeHead(status, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
    res.end(JSON.stringify(value));
  };
  if (!validHost(req)) return send(403, {});
  if (path === '/config' && req.method === 'GET') return send(200, {demo});
  if (path.startsWith('/host/')) {
    if (!isAdmin(req)) return send(403, {error: 'Open the host URL printed on the PC.'});
    if (req.method === 'GET' && path === '/host/status') {
      const demoBase = demo ? previewBase || protocol + req.headers.host : base;
      const joinLink = demo ? demoBase + '/controller#' + token : link;
      const image = demo ? demoQrs.get(joinLink) || QRCode.toDataURL(joinLink, {margin: 2, width: 240}) : qr;
      if (demo && demoQrs.size < 8) demoQrs.set(joinLink, image);
      return send(200, {pairing, pin, link: joinLink, base: demoBase,
        qr: await image,
        players: [...players.values()].map(({slot, state}) => ({slot, state}))});
    }
    if (req.method === 'POST') {
      if (path === '/host/toggle') {
        pairing = !pairing;
        if (pairing) rotate();
        else for (const ws of players.keys()) { remove(ws); ws.close(4004, 'Session ended'); }
        return send(200, {});
      }
      if (path === '/host/rotate') { rotate(); return send(200, {}); }
      const slot = /^\/host\/disconnect\/([1-4])$/.exec(path);
      if (slot) {
        for (const [ws, player] of players) {
          if (player.slot === Number(slot[1])) { remove(ws); ws.close(4004, 'Disconnected by host'); }
        }
        return send(200, {});
      }
    }
    return send(404, {});
  }
  if (demo && path === '/download' && req.method === 'GET' && process.env.PLAYLINK_DOWNLOAD) {
    try {
      const archive = await readFile(process.env.PLAYLINK_DOWNLOAD);
      res.writeHead(200, {'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="PlayLink.zip"'});
      return res.end(archive);
    } catch { return send(404, {}); }
  }
  const asset = assets.get(path);
  if (!asset || req.method !== 'GET') return send(404, {});
  res.writeHead(200, {'Content-Type': asset[1] + '; charset=utf-8', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store'});
  res.end(asset[0]);
}
const server = tls ? createSecureServer(tls, handleRequest) : createServer(handleRequest);
server.on('upgrade', (req, socket, head) => {
  const origin = req.headers.origin;
  const expected = demo ? [previewBase, 'https://' + req.headers.host, 'http://' + req.headers.host] : [base, local];
  if (req.url !== '/input' || !validHost(req) || !expected.includes(origin) ||
      (!demo && !isPrivate(req.socket.remoteAddress || '')) || wss.clients.size >= 32) return socket.destroy();
  wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws));
});
const buttons = new Set('a b x y up down left right lb rb lt rt start select ls rs'.split(' '));
let attempts = [];
wss.on('connection', ws => {
  ws.on('error', () => remove(ws));
  ws.on('close', () => remove(ws));
  ws.lastSeen = Date.now();
  ws.on('message', data => {
    let msg;
    try { msg = JSON.parse(data); } catch { return ws.close(4000, 'Invalid message'); }
    if (!msg || typeof msg !== 'object') return ws.close(4000, 'Invalid message');
    const player = players.get(ws);
    if (!player) {
      if (msg.type !== 'join' || !pairing) return ws.close(4001, 'Pairing is paused');
      if (msg.key !== token && !demo) {
        attempts = attempts.filter(time => time > Date.now() - 60000);
        if (attempts.length >= 20) return ws.close(4001, 'Use the QR code or retry in a minute');
        attempts.push(Date.now());
        if (msg.key !== pin) return ws.close(4001, 'Incorrect pairing code');
      }
      const used = new Set([...players.values()].map(p => p.slot));
      const slot = [1, 2, 3, 4].find(number => !used.has(number));
      if (!slot) return ws.close(4002, 'All four controller slots are occupied');
      ws.lastSeen = Date.now();
      players.set(ws, {slot, state: {axes: [0,0,0,0], buttons: []}});
      command({op: 'add', slot});
      ws.send(JSON.stringify({type: 'joined', slot}));
      return;
    }
    if (msg.type === 'heartbeat') {
      ws.lastSeen = Date.now();
      return;
    }
    if (msg.type !== 'state' || !Array.isArray(msg.axes) || msg.axes.length !== 4 ||
        !msg.axes.every(v => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1) ||
        !Array.isArray(msg.buttons) || msg.buttons.length > buttons.size || !msg.buttons.every(v => buttons.has(v))) {
      remove(ws);
      return ws.close(4000, 'Invalid controller state');
    }
    const now = Date.now();
    if (!player.inputWindow || now - player.inputWindow >= 1000) {
      player.inputWindow = now;
      player.inputCount = 0;
    }
    if (++player.inputCount > 180) {
      remove(ws);
      return ws.close(4000, 'Input rate exceeded');
    }
    ws.lastSeen = now;
    player.state = {axes: msg.axes, buttons: [...new Set(msg.buttons)]};
    command({op: 'state', slot: player.slot, ...player.state});
  });
});
setInterval(() => {
  for (const ws of wss.clients) {
    if (Date.now() - ws.lastSeen > (players.has(ws) ? 5000 : 3000)) {
      remove(ws);
      ws.terminate();
    }
  }
}, 500).unref();
server.listen(port, '0.0.0.0', () => {
  console.log(demo ? 'Demo running on port ' + port : 'PC dashboard: ' + local + '/#' + adminSecret);
});
