// Sunset Coast Grand Prix: race state, input, countdown, lap timing,
// positions, finish, and the screenshot presets (?shot=cover|corner|finish|overtake).
const TOTAL_LAPS = 3;
const Game = {
  track: null, cars: [], player: null, drivers: [],
  state: 'menu', // menu | countdown | racing | paused | finished
  view: 'chase', raceTime: 0, lapStart: 0, countdownT: 0, lastCount: 4,
  keys: {}, autopilot: false, toastT: 0,

  init() {
    this.track = buildTrack();
    Render.init();
    const mk = (name, color, skill, grid, isPlayer) => {
      const car = makeCar({ track: this.track, name, color, grid, isPlayer, startIndex: 0 });
      return { car, skill, isPlayer };
    };
    const entries = [
      mk('YOU', '#e23b3b', 1, 3, true),
      mk('AZU', '#2b7de9', 0.85, 0, false),
      mk('KIM', '#f2b705', 0.7, 1, false),
      mk('LEO', '#22a06b', 0.55, 2, false),
    ];
    this.cars = entries.map(e => e.car);
    this.player = entries[0].car;
    this.drivers = entries.slice(1).map(e => makeDriver(e.car, e.skill));
    this.bindInput();
    this.applyShot(new URLSearchParams(location.search).get('shot'));
    this.updateHUD();
    requestAnimationFrame((t) => this.loop(t));
    window.__game = this; // test hook: state, player, cars, track
  },

  bindInput() {
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === 'p' || e.key === 'P') this.togglePause();
      if (e.key === 'm' || e.key === 'M') AudioSys.toggleMute();
      if (e.key === 'r' || e.key === 'R') this.resetPlayer();
      if ((e.key === 'Enter' || e.key === ' ') && this.state === 'menu') this.startRace();
      if ((e.key === 'Enter' || e.key === ' ') && this.state === 'finished') this.startRace();
    });
    addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
    document.getElementById('btn-start').addEventListener('click', () => this.startRace());
    document.getElementById('btn-again').addEventListener('click', () => this.startRace());
    this.canvasClick = () => AudioSys.init();
    addEventListener('pointerdown', this.canvasClick, { once: true });
  },

  readInput() {
    const k = this.keys;
    return {
      up: !!(k['w'] || k['arrowup']),
      down: !!(k['s'] || k['arrowdown']),
      left: !!(k['a'] || k['arrowleft']),
      right: !!(k['d'] || k['arrowright']),
      handbrake: !!k[' '],
    };
  },

  startRace() {
    AudioSys.init();
    document.getElementById('menu').style.display = 'none';
    document.getElementById('finish').hidden = true;
    // Re-grid every car behind the line.
    for (let i = 0; i < this.cars.length; i++) {
      const fresh = makeCar({ track: this.track, name: this.cars[i].name, color: this.cars[i].color, grid: [3, 0, 1, 2][i], isPlayer: i === 0, startIndex: 0 });
      Object.assign(this.cars[i], fresh);
    }
    this.player = this.cars[0];
    this.drivers = this.cars.slice(1).map((c, i) => makeDriver(c, [0.85, 0.7, 0.55][i]));
    this.raceTime = 0; this.lapStart = 0; this._shownLap = 1;
    this.state = 'countdown'; this.countdownT = 3.2; this.lastCount = 4;
    this.setBanner('3');
    this.showToast('3 laps — beat AZU, KIM and LEO');
  },

  resetPlayer() {
    if (this.state !== 'racing') return;
    const p = this.track.points[this.player.trackIndex];
    this.player.x = p.x; this.player.y = p.y;
    this.player.angle = p.heading; this.player.speed = 0;
  },

  togglePause() {
    if (this.state === 'racing') { this.state = 'paused'; this.showToast('PAUSED — press P to resume'); }
    else if (this.state === 'paused') { this.state = 'racing'; this.showToast(''); }
  },

  setBanner(text) {
    const b = document.getElementById('banner');
    b.textContent = text;
    b.style.display = text ? 'block' : 'none';
  },

  showToast(text) {
    document.getElementById('toast').textContent = text;
  },

  fmt(t) {
    if (!t || t <= 0) return '--:--.-';
    const m = Math.floor(t / 60), s = t - m * 60;
    return m + ':' + s.toFixed(1).padStart(4, '0');
  },

  updateHUD() {
    const p = this.player;
    document.getElementById('hud-lap').textContent = Math.min(p.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS;
    document.getElementById('hud-speed').textContent = Math.round(Math.abs(p.speed) * 0.42);
    document.getElementById('hud-time').textContent = this.fmt(this.raceTime);
    document.getElementById('hud-best').textContent = this.fmt(p.bestLap);
    document.getElementById('hud-last').textContent = this.fmt(p.lastLap);
    const order = [...this.cars].sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.progress - a.progress;
    });
    const pos = order.indexOf(p) + 1;
    document.getElementById('hud-pos').textContent = pos + (pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th');
  },

  update(dt) {
    if (this.state === 'countdown') {
      this.countdownT -= dt;
      const n = Math.ceil(this.countdownT);
      if (n !== this.lastCount && n > 0) {
        this.lastCount = n; this.setBanner(String(n)); AudioSys.beep(440, 0.15);
      }
      if (this.countdownT <= 0) {
        this.state = 'racing'; this.setBanner('GO!');
        AudioSys.beep(880, 0.4);
        setTimeout(() => { if (this.state === 'racing') this.setBanner(''); }, 700);
      }
      return;
    }
    if (this.state !== 'racing') return;
    this.raceTime += dt;
    const input = this.autopilot ? driveAutopilot(this.player, this.track, dt) : null;
    if (!this.autopilot) stepCar(this.player, this.readInput(), dt, this.track);
    for (const d of this.drivers) driveAI(d, this.track, dt);
    for (let i = 0; i < this.cars.length; i++)
      for (let j = i + 1; j < this.cars.length; j++) collideCars(this.cars[i], this.cars[j]);

    // Lap timing for the player.
    const p = this.player;
    if (p.lap > this._shownLap) {
      const lapTime = this.raceTime - this.lapStart;
      p.lastLap = lapTime;
      if (!p.bestLap || lapTime < p.bestLap) p.bestLap = lapTime;
      this.lapStart = this.raceTime;
      this._shownLap = p.lap;
      if (p.lap <= TOTAL_LAPS) {
        this.showToast(p.lap === TOTAL_LAPS ? 'FINAL LAP!' : 'LAP ' + p.lap);
        AudioSys.beep(660, 0.2);
      }
    }
    if (p.lap > TOTAL_LAPS && !p.finished) {
      p.finished = true; p.finishTime = this.raceTime;
      this.finishRace();
    }
    for (const c of this.cars) {
      if (c.lap > TOTAL_LAPS && !c.finished) { c.finished = true; c.finishTime = this.raceTime; }
    }
    if (p.offTrack && Math.abs(p.speed) > 80) this.showToast('OFF TRACK — SLOW!');
    else if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.showToast(''); }
    const skidding = Math.abs(p.steer) > 0.7 && Math.abs(p.speed) > 260;
    AudioSys.update(p.speed, skidding || p.offTrack, true);
    this.updateHUD();
  },

  finishRace() {
    this.state = 'finished';
    const order = [...this.cars].sort((a, b) => (a.finishTime || 1e9) - (b.finishTime || 1e9));
    const pos = order.indexOf(this.player) + 1;
    document.getElementById('finish-title').textContent =
      pos === 1 ? 'YOU WIN!' : 'RACE COMPLETE — ' + pos + (pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th');
    document.getElementById('finish-detail').textContent =
      'Total time ' + this.fmt(this.player.finishTime) + '  ·  Best lap ' + this.fmt(this.player.bestLap);
    document.getElementById('finish').hidden = false;
    this.setBanner('');
    AudioSys.update(0, false, false);
  },

  loop(t) {
    requestAnimationFrame((nt) => this.loop(nt));
    const dt = Math.min(0.05, ((t - (this._last || t)) / 1000) || 0.016);
    this._last = t;
    if (this.state === 'racing' || this.state === 'countdown') this.update(dt);
    Render.draw({ track: this.track, cars: this.cars, player: this.player, view: this.view });
  },

  // Place a car on the centreline at a sample index, with a lateral offset.
  placeCarAt(car, sampleIndex, lateral) {
    const p = this.track.points[sampleIndex % this.track.points.length];
    const nx = -Math.sin(p.heading), ny = Math.cos(p.heading);
    car.x = p.x + nx * lateral; car.y = p.y + ny * lateral;
    car.angle = p.heading; car.trackIndex = sampleIndex % this.track.points.length;
    car.prevIndex = car.trackIndex; car.nextGate = gateIndexAt(this.track, car.trackIndex) + 1;
  },

  applyShot(shot) {
    if (!shot) return;
    // Screenshot presets: hide the menu, start a race in autopilot, and put
    // the cars where the shot needs them. The game itself is unchanged.
    document.getElementById('menu').style.display = 'none';
    this.autopilot = true;
    this.state = 'racing';
    this.view = shot === 'cover' ? 'overview' : 'chase';
    const place = (car, idx, lat, lap, speed) => {
      this.placeCarAt(car, idx, lat);
      car.lap = lap; car.speed = speed;
      car.nextGate = gateIndexAt(this.track, idx) + 1;
      if (idx < 24) car.nextGate = 0;
      car.progress = (lap - 1) * this.track.length + this.track.points[idx].dist;
    };
    if (shot === 'cover') {
      this.raceTime = 96.4; this.lapStart = 64.1;
      this.player.bestLap = 31.8; this.player.lastLap = 32.4;
      place(this.player, 12, -14, 2, 430);
      place(this.cars[1], 34, 16, 2, 445);
      place(this.cars[2], 374, 10, 2, 410);
      place(this.cars[3], 272, -12, 1, 390);
    } else if (shot === 'corner') {
      this.raceTime = 58.2; this.lapStart = 27.5;
      this.player.bestLap = 30.9; this.player.lastLap = 31.2;
      place(this.player, 104, -8, 2, 360);
      place(this.cars[1], 120, 14, 2, 375);
      place(this.cars[2], 90, 18, 2, 340);
      place(this.cars[3], 72, -18, 2, 330);
    } else if (shot === 'finish') {
      this.raceTime = 124.7; this.lapStart = 93.0;
      this.player.bestLap = 30.4; this.player.lastLap = 30.8;
      place(this.player, 302, 0, 3, 520);
      place(this.cars[1], 290, -20, 3, 500);
      place(this.cars[2], 278, 20, 3, 490);
      place(this.cars[3], 262, -10, 3, 480);
    } else if (shot === 'overtake') {
      this.raceTime = 41.6; this.lapStart = 12.3;
      this.player.bestLap = 31.5; this.player.lastLap = 32.1;
      place(this.player, 24, -16, 2, 505);
      place(this.cars[1], 30, 16, 2, 470);
      place(this.cars[2], 16, 14, 2, 460);
      place(this.cars[3], 2, -14, 1, 440);
    }
    this._shownLap = this.player.lap;
    this.updateHUD();
  },
};

addEventListener('DOMContentLoaded', () => Game.init());
