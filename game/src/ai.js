// Rival drivers: chase a point ahead on the centreline, brake for bends,
// each with its own pace and racing line offset so the pack spreads out.
function makeDriver(car, skill) {
  return { car, skill, lane: (skill - 0.5) * 44, targetSpeed: 470 };
}

function driveAI(driver, track, dt) {
  const car = driver.car;
  const pts = track.points, n = pts.length;
  // Look ahead a short distance when fast; aim at a point on the racing line.
  // A long look-ahead cuts across hairpins, so keep it short and rejoin the
  // centreline first whenever the car has left the asphalt.
  const look = car.offTrack ? 6 : Math.floor(6 + Math.abs(car.speed) * 0.02);
  const target = pts[(car.trackIndex + look) % n];
  const lat = car.offTrack ? 0 : driver.lane;
  const tx = target.x + Math.cos(target.heading + Math.PI / 2) * lat;
  const ty = target.y + Math.sin(target.heading + Math.PI / 2) * lat;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;

  // Slow for the bend ahead: the sharper the bend, the lower the target speed.
  const bendAhead = pts[(car.trackIndex + 26) % n].bend;
  const cornerSpeed = 540 - Math.min(260, bendAhead * 420);
  const targetSpeed = Math.min(500, cornerSpeed) * (0.88 + driver.skill * 0.18);
  driver.targetSpeed = targetSpeed;

  const input = { up: false, down: false, left: false, right: false, handbrake: false };
  if (car.speed < targetSpeed) input.up = true;
  else if (car.speed > targetSpeed + 30) input.down = true;
  if (diff > 0.06) input.right = true;
  else if (diff < -0.06) input.left = true;
  // Unstick: if barely moving and pointing the wrong way, reverse briefly.
  if (Math.abs(car.speed) < 25 && Math.abs(diff) > 1.2) {
    input.up = false; input.down = true;
    input.left = diff > 0; input.right = diff < 0;
  }
  // Off-track recovery: ease off the throttle so the car rejoins instead of
  // ploughing across the sand at full speed.
  if (car.offTrack) {
    input.up = Math.abs(car.speed) < 180;
    if (Math.abs(car.speed) > 220) input.down = true;
  }
  stepCar(car, input, dt, track);
  return input;
}

// Autopilot for the player's car (demo / screenshot mode): same brain, full pace.
function driveAutopilot(car, track, dt) {
  const driver = { car, skill: 0.92, lane: 0, targetSpeed: 500 };
  return driveAI(driver, track, dt);
}
