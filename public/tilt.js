const radians = Math.PI / 180;
const staleAfter = 1800;

export function angularDifference(value, reference) {
  const radiansApart = (value - reference) * radians;
  return Math.atan2(Math.sin(radiansApart), Math.cos(radiansApart)) / radians;
}

function motionAngles(x, y, z, screenAngle) {
  const length = Math.hypot(x, y, z);
  if (!length || Math.hypot(x, y) / length < .3) return null;
  // Screen Orientation gives the clockwise angle of the screen coordinate system.
  const angle = screenAngle * radians;
  const horizontal = x * Math.cos(angle) - y * Math.sin(angle);
  const vertical = x * Math.sin(angle) + y * Math.cos(angle);
  return {
    roll: Math.atan2(horizontal, vertical) / radians,
    pitch: Math.atan2(z, Math.hypot(x, y)) / radians,
  };
}

export function orientationAngles(event, screenAngle) {
  const {beta, gamma} = event;
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return undefined;
  return motionAngles(
    Math.cos(beta * radians) * Math.sin(gamma * radians),
    Math.sin(beta * radians),
    Math.cos(beta * radians) * Math.cos(gamma * radians),
    screenAngle,
  );
}

export function accelerationAngles(event, screenAngle) {
  const vector = event.accelerationIncludingGravity;
  if (!vector || ![vector.x, vector.y, vector.z].every(Number.isFinite)) return undefined;
  return motionAngles(-vector.x, vector.y, vector.z, screenAngle);
}

export function averageNeutral(samples) {
  const reference = samples[0];
  if (samples.some(sample => Math.abs(angularDifference(sample.roll, reference.roll)) > 5 ||
      Math.abs(sample.pitch - reference.pitch) > 5)) return null;
  return {
    roll: reference.roll + samples.reduce((sum, sample) => sum + angularDifference(sample.roll, reference.roll), 0) / samples.length,
    pitch: samples.reduce((sum, sample) => sum + sample.pitch, 0) / samples.length,
  };
}

export function stickDeflection(degrees, mode, sensitivity) {
  const deadZone = mode === 'aim' ? 1.25 : 2;
  const fullTilt = (mode === 'aim' ? 23 : 32) * 1.18 ** (5 - sensitivity);
  const magnitude = Math.min(1, Math.max(0, (Math.abs(degrees) - deadZone) / (fullTilt - deadZone)));
  return Math.sign(degrees) * magnitude ** (mode === 'aim' ? 1.55 : 1.15);
}

export function createTiltControls({toggle, calibrate, options, status, mode, sensitivity, reverse, invertY, invertYLabel, onCenter}) {
  let enabled = false;
  let permissionRequest = 0;
  let selectedSource, screenAngle, latest, neutral, calibration, staleTimer;
  let lastSampleAt = -Infinity;
  let output = [0, 0], target = [0, 0], lastOutputAt = performance.now();

  function show(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  function center() {
    output = target = [0, 0];
    lastOutputAt = performance.now();
    onCenter();
  }

  function cancelCalibration() {
    if (calibration) clearTimeout(calibration.timer);
    calibration = undefined;
  }

  function clearCenter() {
    cancelCalibration();
    neutral = undefined;
    center();
  }

  function takeSample(event, source, readAngles) {
    if (!enabled || document.hidden) return;
    const now = performance.now();
    const angle = screen.orientation?.angle ?? window.orientation ?? 0;
    const angles = readAngles(event, angle);
    if (angles === undefined) return;
    // Stick to one sensor stream so the center cannot jump between sensor estimates.
    if (selectedSource && selectedSource !== source && now - lastSampleAt < staleAfter) return;
    if (screenAngle !== undefined && (screenAngle !== angle || selectedSource !== source)) clearCenter();
    selectedSource = source;
    screenAngle = angle;
    lastSampleAt = now;
    latest = angles;
    clearTimeout(staleTimer);
    staleTimer = setTimeout(() => {
      latest = undefined;
      cancelCalibration();
      center();
      show('Motion paused. Move the phone to resume.');
    }, staleAfter);

    if (!angles) {
      cancelCalibration();
      if (output.some(value => value !== 0)) center();
      show('Hold the phone more upright.');
      return;
    }
    if (calibration) {
      calibration.samples.push(angles);
      return;
    }
    if (!neutral) {
      show('Motion ready. Hold steady and tap Calibrate.');
      return;
    }

    const profile = mode.value;
    let x = stickDeflection(angularDifference(angles.roll, neutral.roll), profile, Number(sensitivity.value));
    let y = profile === 'aim' ? stickDeflection(angles.pitch - neutral.pitch, profile, Number(sensitivity.value)) : 0;
    x *= reverse.checked ? -1 : 1;
    y *= invertY.checked ? -1 : 1;
    const scale = Math.max(1, Math.hypot(x, y));
    target = [x / scale, y / scale];
    show('Calibrated · ' + (profile === 'aim' ? 'Right stick active' : 'Left stick active'));
  }

  const onOrientation = event => takeSample(event, 'orientation', orientationAngles);
  const onMotion = event => takeSample(event, 'motion', accelerationAngles);

  function reset() {
    selectedSource = latest = screenAngle = undefined;
    lastSampleAt = -Infinity;
    clearTimeout(staleTimer);
    clearCenter();
    if (enabled) show('Hold upright, then tap Calibrate.');
  }

  function suspend() {
    cancelCalibration();
    latest = undefined;
    center();
    if (enabled) show('Motion paused. Move the phone to resume.');
  }

  function disable() {
    permissionRequest++;
    enabled = false;
    reset();
    toggle.disabled = false;
    toggle.textContent = 'Enable tilt';
    toggle.setAttribute('aria-pressed', 'false');
    calibrate.hidden = options.hidden = true;
    window.removeEventListener('deviceorientation', onOrientation);
    window.removeEventListener('devicemotion', onMotion);
    show('Tilt can steer or move the camera.');
  }

  toggle.addEventListener('click', async () => {
    if (enabled) return disable();
    if (!window.isSecureContext) {
      show('Tilt needs trusted HTTPS. Set it up on the PC, then scan the new HTTPS QR code.');
      return;
    }
    const orientation = window.DeviceOrientationEvent;
    const motion = window.DeviceMotionEvent;
    if (!orientation && !motion) {
      show('This browser does not provide phone motion.');
      return;
    }
    // Request permission from the tap on browsers that require an explicit grant.
    const api = [orientation, motion].find(sensor => typeof sensor?.requestPermission === 'function');
    const request = ++permissionRequest;
    toggle.disabled = true;
    try {
      if (api && await api.requestPermission() !== 'granted') {
        if (request === permissionRequest) show('Motion access denied. Allow motion in your browser settings.');
        return;
      }
      if (request !== permissionRequest) return;
      enabled = true;
      toggle.textContent = 'Disable tilt';
      toggle.setAttribute('aria-pressed', 'true');
      calibrate.hidden = options.hidden = false;
      show('Waiting for motion. Hold the phone upright.');
      window.addEventListener('deviceorientation', onOrientation);
      window.addEventListener('devicemotion', onMotion);
      staleTimer = setTimeout(() => show('No motion detected. Check this site’s motion permission.'), 2600);
    } catch {
      if (request === permissionRequest) show('Motion access could not start. Check your browser permissions.');
    } finally {
      toggle.disabled = false;
    }
  });

  calibrate.addEventListener('click', () => {
    clearCenter();
    if (!latest || performance.now() - lastSampleAt >= staleAfter - 450) {
      show('No recent motion. Hold the phone upright, move it slightly, and try again.');
      return;
    }
    show('Calibrating… hold still.');
    calibration = {
      samples: [latest],
      timer: setTimeout(() => {
        neutral = averageNeutral(calibration.samples);
        calibration = undefined;
        if (!neutral) {
          show('Phone moved during calibration. Hold still and try again.');
          return;
        }
        show('Calibrated · ' + (mode.value === 'aim' ? 'Right stick active' : 'Left stick active'));
      }, 450),
    };
  });

  mode.addEventListener('change', () => {
    invertYLabel.hidden = mode.value !== 'aim';
    center();
    if (neutral) show('Calibrated · ' + (mode.value === 'aim' ? 'Right stick active' : 'Left stick active'));
  });

  return {
    disable,
    suspend,
    axis(now) {
      if (!enabled || !neutral) return null;
      const aiming = mode.value === 'aim';
      const smoothing = 1 - Math.exp(-(now - lastOutputAt) / (aiming ? 28 : 42));
      lastOutputAt = now;
      output = output.map((previous, index) => previous + (target[index] - previous) * smoothing);
      const values = output.map(value => Math.abs(value) < .001 ? 0 : Math.round(value * 10000) / 10000);
      return {index: aiming ? 2 : 0, output: values};
    },
  };
}
