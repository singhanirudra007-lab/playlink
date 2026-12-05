const byId = id => document.getElementById(id);
const {demo} = await fetch('/config').then(response => response.json());
byId('mode').textContent = demo ? '● Simulation' : '● Local Wi-Fi';
const controller = location.pathname === '/controller';
byId(controller ? 'controller' : 'dashboard').hidden = false;
const fragment = location.hash.slice(1);
if (fragment) history.replaceState(null, '', location.pathname);

if (controller) {
  document.body.classList.add('controller-page');
  byId('nav').textContent = 'Host dashboard ↗';
  byId('nav').href = '/';
  const status = byId('status');
  const join = byId('join');
  const keyInput = byId('key');
  const leave = byId('leave');
  const tiltControls = byId('tilt-controls');
  const tiltToggle = byId('tilt-toggle');
  const tiltCalibrate = byId('tilt-calibrate');
  const tiltReverse = byId('tilt-reverse');
  const tiltStatus = byId('tilt-status');
  let tiltEnabled = false, tiltPending = false, tiltNeutral, tiltHeading, tiltScreen, tiltTimer;
  let tiltX = 0;
  const radians = Math.PI / 180;

  function clearTilt(text) {
    clearTimeout(tiltTimer);
    tiltNeutral = tiltHeading = tiltScreen = undefined;
    tiltX = 0;
    if (tiltEnabled) tiltStatus.textContent = text;
  }

  function onOrientation(event) {
    if (!tiltEnabled || !paired || document.hidden || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma)) return;
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    const x = Math.cos(event.beta * radians) * Math.sin(event.gamma * radians);
    const y = Math.sin(event.beta * radians);
    if (Math.hypot(x, y) < .35) {
      clearTilt('Hold the phone more upright.');
      return;
    }
    if (tiltScreen !== angle) {
      tiltNeutral = undefined;
      tiltScreen = angle;
    }
    const rotation = angle * radians;
    const horizontal = x * Math.cos(rotation) + y * Math.sin(rotation);
    const vertical = y * Math.cos(rotation) - x * Math.sin(rotation);
    tiltHeading = Math.atan2(horizontal, vertical);
    if (tiltNeutral === undefined) tiltNeutral = tiltHeading;
    const diff = tiltHeading - tiltNeutral;
    const delta = Math.atan2(Math.sin(diff), Math.cos(diff)) / radians;
    const steering = Math.min(1, Math.max(0, (Math.abs(delta) - 3) / 27));
    tiltX = Math.sign(delta) * steering * (tiltReverse.checked ? -1 : 1);
    tiltStatus.textContent = 'Tilt steering active';
    clearTimeout(tiltTimer);
    tiltTimer = setTimeout(() => clearTilt('Waiting for phone motion…'), 750);
  }

  function setTilt(enabled) {
    tiltEnabled = enabled;
    tiltToggle.setAttribute('aria-pressed', String(enabled));
    tiltToggle.textContent = enabled ? 'Disable tilt steering' : 'Enable tilt steering';
    tiltCalibrate.hidden = byId('tilt-reverse-label').hidden = !enabled;
    clearTilt('Hold the phone upright and steady.');
    if (enabled) {
      window.addEventListener('deviceorientation', onOrientation);
      tiltTimer = setTimeout(() => clearTilt('No motion detected. Check your browser’s motion settings.'), 2200);
    } else {
      window.removeEventListener('deviceorientation', onOrientation);
      tiltStatus.textContent = '';
    }
  }

  tiltToggle.addEventListener('click', async () => {
    if (tiltEnabled) return setTilt(false);
    if (tiltPending) return;
    if (!window.isSecureContext) {
      tiltStatus.textContent = 'Your browser needs a secure connection for phone motion.';
      return;
    }
    const sensor = window.DeviceOrientationEvent;
    if (!sensor) {
      tiltStatus.textContent = 'Phone orientation is unavailable in this browser.';
      return;
    }
    tiltPending = true;
    try {
      if (typeof sensor.requestPermission === 'function' && await sensor.requestPermission() !== 'granted') {
        tiltStatus.textContent = 'Motion permission was declined.';
        return;
      }
      if (paired) setTilt(true);
    } catch {
      tiltStatus.textContent = 'Could not access phone motion.';
    } finally {
      tiltPending = false;
    }
  });
  tiltCalibrate.addEventListener('click', () => {
    if (tiltHeading === undefined) return;
    tiltNeutral = tiltHeading;
    tiltX = 0;
  });
  const axes = [0, 0, 0, 0];
  const held = new Map();
  const gamepad = document.querySelector('.gamepad');
  const controls = [...gamepad.querySelectorAll('[data-button]')];
  const sticks = [...gamepad.querySelectorAll('[data-stick]')];
  const stickOwners = new Map();
  let socket, paired = false, secret, reconnect, frame, lastSnapshot, lastSent = 0;

  function paint() {
    const buttons = new Set(held.values());
    for (const button of controls) button.classList.toggle('pressed', buttons.has(button.dataset.button));
    return [...buttons];
  }
  function sendState(force = false) {
    if (!paired || socket?.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (!force && now - lastSent < 15) return;
    const outputAxes = tiltEnabled && !stickOwners.has(sticks[0]) ? [tiltX, ...axes.slice(1)] : axes;
    const snapshot = JSON.stringify({type: 'state', axes: outputAxes, buttons: paint()});
    if ((force || snapshot !== lastSnapshot) && socket.bufferedAmount < 2048) {
      socket.send(snapshot);
      lastSnapshot = snapshot;
      lastSent = now;
    }
  }
  function update() {
    sendState();
    frame = requestAnimationFrame(update);
  }
  function reset() {
    clearTilt('Hold the phone upright and steady.');
    axes.fill(0);
    held.clear();
    stickOwners.clear();
    for (const stick of sticks) stick.firstElementChild.style.transform = '';
    paint();
    sendState(true);
  }
  function connect(key) {
    if (socket && socket.readyState < WebSocket.CLOSING) return;
    clearTimeout(reconnect);
    secret = key;
    status.textContent = 'Connecting…';
    join.querySelector('button').disabled = true;
    const url = new URL('/input', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const connection = new WebSocket(url);
    socket = connection;
    connection.addEventListener('open', () => connection.send(JSON.stringify({type: 'join', key})));
    connection.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.type !== 'joined') return;
      paired = true;
      lastSnapshot = undefined;
      join.hidden = true;
      leave.hidden = false;
      tiltControls.hidden = false;
      status.textContent = 'Player ' + message.slot + (demo ? ' · Connected to simulation' : ' · Connected');
      update();
    });
    connection.addEventListener('close', event => {
      paired = false;
      cancelAnimationFrame(frame);
      reset();
      join.hidden = false;
      leave.hidden = true;
      tiltControls.hidden = true;
      setTilt(false);
      join.querySelector('button').disabled = false;
      const retry = event.code === 1006 && secret !== undefined;
      status.textContent = retry ? 'Connection lost. Reconnecting…' : event.reason || 'Disconnected.';
      if (retry) reconnect = setTimeout(() => connect(secret), 1500);
    });
  }
  join.addEventListener('submit', event => {
    event.preventDefault();
    connect(keyInput.value.trim());
  });
  leave.addEventListener('click', () => {
    secret = undefined;
    reset();
    socket.close(1000, 'Disconnected');
  });
  for (const button of controls) {
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      button.setPointerCapture(event.pointerId);
      held.set(event.pointerId, button.dataset.button);
      paint();
      sendState(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      button.addEventListener(type, event => { if (held.delete(event.pointerId)) { paint(); sendState(true); } });
    }
    for (const [type, pressed] of [['keydown', true], ['keyup', false]]) {
      button.addEventListener(type, event => {
        if (![' ', 'Enter'].includes(event.key)) return;
        event.preventDefault();
        if (event.repeat) return;
        if (pressed) held.set(button, button.dataset.button);
        else held.delete(button);
        paint();
        sendState(true);
      });
    }
  }
  for (const stick of sticks) {
    const index = Number(stick.dataset.stick);
    function move(event) {
      if (stickOwners.get(stick) !== event.pointerId) return;
      const box = stick.getBoundingClientRect();
      const radius = box.width * .28;
      const x = (event.clientX - box.left - box.width / 2) / radius;
      const y = (event.clientY - box.top - box.height / 2) / radius;
      const scale = Math.max(1, Math.hypot(x, y));
      axes[index] = x / scale;
      axes[index + 1] = y / scale;
      stick.firstElementChild.style.transform = 'translate(' + axes[index] * radius + 'px,' + axes[index + 1] * radius + 'px)';
    }
    stick.addEventListener('pointerdown', event => {
      if (event.button !== 0 || stickOwners.has(stick)) return;
      stickOwners.set(stick, event.pointerId);
      stick.setPointerCapture(event.pointerId);
      move(event);
    });
    stick.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(type, event => {
        if (stickOwners.get(stick) !== event.pointerId) return;
        stickOwners.delete(stick);
        axes[index] = axes[index + 1] = 0;
        stick.firstElementChild.style.transform = '';
      });
    }
  }
  gamepad.addEventListener('contextmenu', event => event.preventDefault());
  window.addEventListener('blur', reset);
  window.addEventListener('pagehide', () => { reset(); socket?.close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  setInterval(() => {
    if (paired && socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({type: 'heartbeat'}));
  }, 1000);
  if (demo) {
    keyInput.placeholder = 'Optional in demo';
    status.textContent = 'Connect to try the gamepad simulation.';
  }
  if (fragment) connect(fragment);
} else {
  const admin = fragment || sessionStorage.getItem('playlink-admin') || '';
  if (fragment) sessionStorage.setItem('playlink-admin', fragment);
  const error = byId('host-error');
  const toggle = byId('toggle');
  const copy = byId('copy');
  const rotate = byId('rotate');
  const pin = byId('pin');
  const qr = byId('qr');
  const indicators = new Map();
  let view;
  if (demo) byId('pair-description').textContent = 'Open the controller in another tab or device to test inputs.';
  const rows = [1, 2, 3, 4].map(slot => {
    const row = document.createElement('div');
    row.className = 'slot';
    row.innerHTML = '<span class="number">' + slot + '</span><b>Player ' + slot +
      '</b><span>Open</span><button class="quiet" hidden>Disconnect</button>';
    const button = row.querySelector('button');
    button.addEventListener('click', () => action('disconnect/' + slot));
    button.setAttribute('aria-label', 'Disconnect player ' + slot);
    byId('slots').append(row);
    return row;
  });
  for (const name of 'a b x y up down left right lb rb lt rt start select ls rs'.split(' ')) {
    const indicator = document.createElement('span');
    indicator.textContent = name.toUpperCase();
    indicators.set(name, indicator);
    byId('indicators').append(indicator);
  }
  async function request(path, method = 'GET') {
    const response = await fetch('/host/' + path, {method, headers: {'X-PlayLink-Admin': admin}});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not reach the host.');
    return data;
  }
  function renderInputs() {
    const selected = Number(byId('monitor-player').value);
    const {axes, buttons} = view?.players.find(player => player.slot === selected)?.state || {axes: [0,0,0,0], buttons: []};
    for (const [name, indicator] of indicators) indicator.classList.toggle('active', buttons.includes(name));
    const coordinates = index => axes.slice(index, index + 2).map(value => value.toFixed(2)).join(' / ');
    byId('left-values').textContent = coordinates(0);
    byId('right-values').textContent = coordinates(2);
  }
  let loading = false;
  async function refresh() {
    if (loading) return;
    loading = true;
    try {
      view = await request('status');
      error.textContent = '';
      toggle.disabled = false;
      toggle.textContent = view.pairing ? 'Pause session' : 'Start session';
      copy.disabled = rotate.disabled = !view.pairing;
      pin.textContent = view.pairing ? view.pin : 'Paused';
      qr.hidden = !view.pairing;
      byId('qr-placeholder').hidden = view.pairing;
      if (qr.getAttribute('src') !== view.qr) qr.src = view.qr;
      byId('address').textContent = view.base;
      byId('count').textContent = view.players.length + ' / 4';
      rows.forEach((row, index) => {
        const online = view.players.some(player => player.slot === index + 1);
        row.classList.toggle('online', online);
        row.querySelector('span:last-of-type').textContent = online ? 'Connected' : 'Open';
        row.querySelector('button').hidden = !online;
      });
      renderInputs();
    } catch (failure) {
      error.textContent = failure.message;
      toggle.disabled = copy.disabled = rotate.disabled = true;
    } finally {
      loading = false;
    }
  }
  async function action(path) {
    try { await request(path, 'POST'); await refresh(); }
    catch (failure) { error.textContent = failure.message; }
  }
  toggle.addEventListener('click', () => action('toggle'));
  rotate.addEventListener('click', () => action('rotate'));
  byId('monitor-player').addEventListener('change', renderInputs);
  copy.addEventListener('click', async () => {
    const field = byId('pair-feedback');
    try { await navigator.clipboard.writeText(view.link); field.textContent = 'Link copied.'; }
    catch { field.textContent = view.link; field.style.overflowWrap = 'anywhere'; }
  });
  await refresh();
  setInterval(refresh, 200);
}
