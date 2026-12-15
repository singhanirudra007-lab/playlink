import test from 'node:test';
import assert from 'node:assert/strict';
import {accelerationAngles, angularDifference, averageNeutral, orientationAngles, stickDeflection} from '../public/tilt.js';

test('averages across the roll boundary and rejects movement during calibration', () => {
  const center = averageNeutral([{roll: 179, pitch: 10}, {roll: -179, pitch: 12}]);
  assert.equal(center.pitch, 11);
  assert.ok(Math.abs(angularDifference(center.roll, 180)) < 0.001);
  assert.equal(averageNeutral([{roll: 179, pitch: 10}, {roll: -165, pitch: 10}]), null);
  assert.equal(averageNeutral([{roll: 0, pitch: 10}, {roll: 0, pitch: 20}]), null);
});

test('remaps a normal portrait or landscape grip to the center of the roll axis', () => {
  assert.ok(Math.abs(orientationAngles({beta: 75, gamma: 0}, 0).roll) < 0.001);
  assert.ok(Math.abs(orientationAngles({beta: 0, gamma: 75}, 90).roll) < 0.001);
  assert.ok(Math.abs(orientationAngles({beta: 0, gamma: -75}, 270).roll) < 0.001);
  assert.equal(orientationAngles({beta: 0, gamma: 0}, 0), null);
});

test('gravity fallback and orientation data agree when the phone is stationary', () => {
  const orientation = orientationAngles({beta: 60, gamma: 0}, 0);
  const motion = accelerationAngles({accelerationIncludingGravity: {x: 0, y: Math.sqrt(3), z: 1}}, 0);
  assert.ok(Math.abs(orientation.pitch - motion.pitch) < 0.001);
  assert.ok(Math.abs(orientation.roll - motion.roll) < 0.001);
  assert.equal(accelerationAngles({accelerationIncludingGravity: null}, 0), undefined);
});

test('aim curve dampens small tilts and sensitivity changes the physical range', () => {
  assert.equal(stickDeflection(1, 'aim', 5), 0);
  assert.equal(stickDeflection(-90, 'aim', 5), -1);
  assert.equal(stickDeflection(90, 'steer', 5), 1);
  assert.ok(stickDeflection(8, 'aim', 9) > stickDeflection(8, 'aim', 1));
  assert.ok(stickDeflection(6, 'aim', 5) < (6 - 1.25) / (23 - 1.25));
});
