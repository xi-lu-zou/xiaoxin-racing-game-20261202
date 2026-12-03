// Synthesised sound, no audio files: a two-oscillator engine hum whose pitch
// follows speed, plus a skid noise and a short beep for the countdown.
const AudioSys = {
  ctx: null, engineOsc: null, engineOsc2: null, engineGain: null,
  noise: null, noiseGain: null, muted: false, started: false,

  init() {
    if (this.started) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc2.type = 'square';
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineGain);
      this.engineOsc2.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.start(); this.engineOsc2.start();
      // Looping white-noise buffer for skids and off-track rumble.
      const len = this.ctx.sampleRate * 1;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = this.ctx.createBufferSource();
      this.noise.buffer = buf; this.noise.loop = true;
      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0;
      this.noise.connect(this.noiseGain);
      this.noiseGain.connect(this.ctx.destination);
      this.noise.start();
      this.started = true;
    } catch (e) { /* sound is optional; the game plays on silently */ }
  },

  update(speed, skidding, running) {
    if (!this.started || !this.ctx) return;
    const t = this.ctx.currentTime;
    const norm = Math.min(1, Math.abs(speed) / 540);
    const vol = this.muted || !running ? 0 : 0.05 + norm * 0.06;
    this.engineGain.gain.setTargetAtTime(vol, t, 0.08);
    this.engineOsc.frequency.setTargetAtTime(55 + norm * 165, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(110 + norm * 330, t, 0.08);
    this.noiseGain.gain.setTargetAtTime(this.muted ? 0 : (skidding ? 0.10 : 0), t, 0.05);
  },

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  },

  beep(freq, dur) {
    if (!this.started || !this.ctx || this.muted) return;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.18, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(); o.stop(this.ctx.currentTime + dur);
  },
};
