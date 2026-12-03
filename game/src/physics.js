// Arcade car physics: forward speed along the heading, lateral grip that
// bleeds off in a slide, and a hard speed penalty for leaving the asphalt.
function makeCar(opts) {
  const track = opts.track;
  const start = track.points[opts.startIndex || 0];
  const car = {
    name: opts.name, color: opts.color, isPlayer: !!opts.isPlayer,
    x: start.x, y: start.y, angle: start.heading,
    speed: 0, steer: 0, offTrack: false, trackIndex: opts.startIndex || 0,
    lateral: opts.lateral || 0, finished: false, finishTime: 0,
    lap: 1, nextGate: 1, lapStart: 0, lastLap: 0, bestLap: 0, prevIndex: opts.startIndex || 0,
    progress: 0, // total distance raced, for position ranking
    dust: 0,
  };
  // Stagger the grid behind the line, two cars per row, bumpers clear.
  const row = Math.floor((opts.grid || 0) / 2), col = (opts.grid || 0) % 2;
  const back = start.heading + Math.PI;
  car.x = start.x + Math.cos(back) * (30 + row * 56) + Math.cos(start.heading + Math.PI / 2) * (col === 0 ? -26 : 26);
  car.y = start.y + Math.sin(back) * (30 + row * 56) + Math.sin(start.heading + Math.PI / 2) * (col === 0 ? -26 : 26);
  car.angle = start.heading;
  return car;
}

function stepCar(car, input, dt, track) {
  const onAsphalt = !car.offTrack;
  const accel = onAsphalt ? 430 : 240;
  const maxSpeed = onAsphalt ? 540 : 215;
  const maxReverse = 150;
  if (input.up) car.speed += accel * dt;
  if (input.down) car.speed -= (car.speed > 0 ? 620 : 300) * dt;
  if (!input.up && !input.down) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 140 * dt);
  if (input.handbrake) car.speed -= Math.sign(car.speed) * Math.min(Math.abs(car.speed), 520 * dt);
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - 700 * dt);
  if (car.speed < -maxReverse) car.speed = -maxReverse;

  // Steering bites harder at speed, but never spins the car at a standstill.
  const steerAuthority = Math.min(1, Math.abs(car.speed) / 130);
  const targetSteer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const steerRate = onAsphalt ? 3.1 : 2.1;
  car.steer += (targetSteer - car.steer) * Math.min(1, 10 * dt);
  car.angle += car.steer * steerRate * steerAuthority * dt * Math.sign(car.speed || 1);
  if (input.handbrake && Math.abs(car.speed) > 120) {
    car.angle += car.steer * 1.4 * dt * Math.sign(car.speed);
    car.dust = 1;
  }

  const nx = car.x + Math.cos(car.angle) * car.speed * dt;
  const ny = car.y + Math.sin(car.angle) * car.speed * dt;
  car.x = nx; car.y = ny;

  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.offTrack = near.offTrack;
  car.lateral = lateralOffset(track, near.index, car.x, car.y);
  if (car.offTrack && Math.abs(car.speed) > 60) car.dust = Math.min(1, car.dust + dt * 3);
  else car.dust = Math.max(0, car.dust - dt * 2);

  // Lap logic: gates in order, then the start line closes the lap.
  const gate = gateIndexAt(track, near.index);
  if (gate === car.nextGate % GATE_COUNT) car.nextGate++;
  if (car.nextGate >= GATE_COUNT && near.index < 24 && car.prevIndex > track.points.length - 40) {
    car.lap++;
    car.nextGate = 0;
  }
  car.prevIndex = near.index;
  car.progress = (car.lap - 1) * track.length + track.points[near.index].dist;
  return car;
}

// Soft bumper-car collision: push overlapping cars apart positionally, then
// transfer a little momentum along the line between them when they are
// closing. (Averaging both speeds every frame used to weld the grid into a
// slow traffic jam at the start; this keeps contact brief instead.)
function collideCars(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 34;
  if (d >= min || d === 0) return;
  const push = (min - d) / 2;
  const ux = dx / d, uy = dy / d;
  a.x -= ux * push; a.y -= uy * push;
  b.x += ux * push; b.y += uy * push;
  const lineAngle = Math.atan2(dy, dx);
  const closing = a.speed * Math.cos(a.angle - lineAngle) - b.speed * Math.cos(b.angle - lineAngle);
  if (closing > 0) {
    const transfer = closing * 0.25;
    a.speed -= transfer;
    b.speed += transfer;
  }
}
