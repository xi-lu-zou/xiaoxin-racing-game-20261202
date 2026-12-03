// Canvas rendering: the coastal circuit, the cars, the dust and the minimap.
// The camera follows the player; an overview mode frames the whole track.
const Render = {
  canvas: null, ctx: null, mini: null, miniCtx: null,
  decorations: [],

  init() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.mini = document.getElementById('minimap');
    this.miniCtx = this.mini.getContext('2d');
    // Deterministic scenery: palms and bushes scattered off the asphalt.
    let seed = 20261202;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 90; i++) {
      this.decorations.push({
        x: 60 + rnd() * 2280, y: 180 + rnd() * 1180,
        r: 5 + rnd() * 9, palm: rnd() > 0.45, hue: rnd(),
      });
    }
  },

  // Camera: {x, y, zoom}. Chase follows the player; overview fits the track.
  cameraFor(mode, player, track) {
    if (mode === 'overview') {
      const b = trackBounds(track);
      const zoom = Math.min(1240 / (b.w + 260), 680 / (b.h + 260));
      return { x: b.minX + b.w / 2, y: b.minY + b.h / 2, zoom };
    }
    const look = 90;
    return {
      x: player.x + Math.cos(player.angle) * look,
      y: player.y + Math.sin(player.angle) * look,
      zoom: 1.0,
    };
  },

  draw(state) {
    const ctx = this.ctx, track = state.track;
    const cam = this.cameraFor(state.view, state.player, track);
    ctx.save();
    ctx.fillStyle = '#1d7a3a';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.translate(640, 360);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);
    this.drawGround(ctx, track);
    this.drawTrack(ctx, track);
    this.drawDecorations(ctx, track);
    // In overview the cars would be specks: draw them larger so the cover
    // still reads as a race, not an empty circuit.
    const carScale = cam.zoom < 0.8 ? 1.8 : 1;
    for (const car of state.cars) this.drawCar(ctx, car, carScale);
    this.drawParticles(ctx, state);
    ctx.restore();
    this.drawMinimap(state);
  },

  drawGround(ctx, track) {
    // Grass base, then a sand beach along the east edge and the sea beyond it.
    ctx.fillStyle = '#2f9e4f';
    ctx.fillRect(-400, -400, 3400, 2400);
    ctx.fillStyle = '#e8d28a';
    ctx.fillRect(2280, -400, 320, 2400);
    ctx.fillStyle = '#1b7fb8';
    ctx.fillRect(2600, -400, 800, 2400);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let y = -300; y < 2000; y += 180) {
      ctx.beginPath(); ctx.ellipse(2560, y, 26, 10, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    // A sandy infield patch so the loop reads as a coastal park, not a void.
    ctx.fillStyle = '#d9c27a';
    ctx.beginPath(); ctx.ellipse(1250, 800, 420, 200, 0.15, 0, Math.PI * 2); ctx.fill();
  },

  drawTrack(ctx, track) {
    const pts = track.points;
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
    };
    // Asphalt ribbon.
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    path(); ctx.strokeStyle = '#33383f'; ctx.lineWidth = track.halfWidth * 2; ctx.stroke();
    path(); ctx.strokeStyle = '#3d434c'; ctx.lineWidth = track.halfWidth * 2 - 14; ctx.stroke();
    // Red/white curbs on both edges.
    for (const side of [-1, 1]) {
      for (let i = 0; i < pts.length; i += 2) {
        const p = pts[i], q = pts[(i + 2) % pts.length];
        const nx = -Math.sin(p.heading) * side, ny = Math.cos(p.heading) * side;
        ctx.beginPath();
        ctx.moveTo(p.x + nx * (track.halfWidth - 4), p.y + ny * (track.halfWidth - 4));
        ctx.lineTo(q.x + nx * (track.halfWidth - 4), q.y + ny * (track.halfWidth - 4));
        ctx.strokeStyle = (Math.floor(i / 2) % 2 === 0) ? '#e23b3b' : '#f5f5f5';
        ctx.lineWidth = 9; ctx.stroke();
      }
    }
    // Yellow centre dashes.
    ctx.setLineDash([26, 30]);
    path(); ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4; ctx.stroke();
    ctx.setLineDash([]);
    this.drawStartLine(ctx, track);
  },

  drawStartLine(ctx, track) {
    const p = track.points[0];
    const nx = -Math.sin(p.heading), ny = Math.cos(p.heading);
    const hw = track.halfWidth;
    const sq = 11.5;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.heading);
    for (let row = -2; row < 2; row++) {
      for (let col = 0; col < Math.floor(hw * 2 / sq); col++) {
        const dark = (row + col) % 2 === 0;
        ctx.fillStyle = dark ? '#111' : '#fff';
        ctx.fillRect(row * sq, -hw + col * sq, sq, sq);
      }
    }
    ctx.restore();
    // "START" painted on the asphalt just past the line.
    ctx.save();
    ctx.translate(p.x + Math.cos(p.heading) * 95, p.y + Math.sin(p.heading) * 95);
    ctx.rotate(p.heading);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 44px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('START', 0, 16);
    ctx.restore();
  },

  drawDecorations(ctx, track) {
    for (const d of this.decorations) {
      const near = nearestOnTrack(track, d.x, d.y, 0);
      if (near.dist < track.halfWidth + 26) continue; // keep the asphalt clear
      if (d.palm) {
        ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + 6, d.y - 22); ctx.stroke();
        ctx.fillStyle = '#1f8a3d';
        for (let k = 0; k < 5; k++) {
          const a = k * 1.256 + d.hue;
          ctx.beginPath();
          ctx.ellipse(d.x + 6 + Math.cos(a) * 13, d.y - 22 + Math.sin(a) * 7, 15, 5, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.fillStyle = '#237a35';
        ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Grandstand block beside the start straight.
    ctx.fillStyle = '#e8e4d8';
    ctx.fillRect(1050, 1290, 260, 44);
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(1050, 1290, 260, 12);
    ctx.fillStyle = '#222';
    ctx.font = 'bold 20px Arial'; ctx.textAlign = 'center';
    ctx.fillText('MAIN STAND', 1180, 1322);
  },

  drawCar(ctx, car, scale) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    ctx.scale(scale || 1, scale || 1);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-20, -13, 42, 28);
    // Body: a rounded wedge with a nose stripe.
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(22, -11); ctx.lineTo(14, -13); ctx.lineTo(-18, -13);
    ctx.lineTo(-21, -8); ctx.lineTo(-21, 8); ctx.lineTo(-18, 13);
    ctx.lineTo(14, 13); ctx.lineTo(22, 11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(2, -9, 10, 18); // windshield band
    ctx.fillStyle = '#10202e';
    ctx.fillRect(-6, -8, 8, 16); // roof
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center';
    ctx.fillText(car.isPlayer ? 'YOU' : car.name, -2, 4);
    ctx.fillStyle = '#111';
    ctx.fillRect(18, -14, 5, 5); ctx.fillRect(18, 9, 5, 5); // front wheels
    ctx.fillRect(-16, -14, 5, 5); ctx.fillRect(-16, 9, 5, 5);
    ctx.restore();
    if (car.offTrack && car.dust > 0.2) {
      ctx.fillStyle = 'rgba(220,200,140,0.5)';
      ctx.beginPath(); ctx.arc(car.x, car.y, 16 + car.dust * 14, 0, Math.PI * 2); ctx.fill();
    }
  },

  drawParticles(ctx, state) {
    // Skid marks behind any car sliding hard on the asphalt.
    ctx.strokeStyle = 'rgba(20,20,20,0.35)'; ctx.lineWidth = 5;
    for (const car of state.cars) {
      if (Math.abs(car.steer) > 0.7 && Math.abs(car.speed) > 260 && !car.offTrack) {
        ctx.beginPath();
        ctx.moveTo(car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20);
        ctx.lineTo(car.x - Math.cos(car.angle) * 34, car.y - Math.sin(car.angle) * 34);
        ctx.stroke();
      }
    }
  },

  drawMinimap(state) {
    const m = this.miniCtx, track = state.track;
    if (!m) return;
    const b = trackBounds(track);
    m.clearRect(0, 0, 220, 150);
    const sx = 200 / (b.w + 200), sy = 130 / (b.h + 200);
    const s = Math.min(sx, sy);
    const ox = 10 + (200 - b.w * s) / 2 - b.minX * s;
    const oy = 10 + (130 - b.h * s) / 2 - b.minY * s;
    m.beginPath();
    for (let i = 0; i < track.points.length; i += 2) {
      const p = track.points[i];
      if (i === 0) m.moveTo(p.x * s + ox, p.y * s + oy);
      else m.lineTo(p.x * s + ox, p.y * s + oy);
    }
    m.closePath();
    m.strokeStyle = '#fff'; m.lineWidth = 5; m.stroke();
    for (const car of state.cars) {
      m.fillStyle = car.color;
      m.beginPath();
      m.arc(car.x * s + ox, car.y * s + oy, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      m.fill();
      if (car.isPlayer) { m.strokeStyle = '#ffd23e'; m.lineWidth = 2; m.stroke(); }
    }
  },
};
