// Synthesised sound: the Mothlight's puttering engine, wind over the wings,
// ring chimes that climb a pentatonic ladder, touchdown thumps and a gentle
// dawn music loop. No audio files — WebAudio oscillators and filtered noise.
export class ValeAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ringStep = 0;
  }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'square';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    // Wind: looping noise buffer through a bandpass, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.windSrc = ctx.createBufferSource();
    this.windSrc.buffer = buffer; this.windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700; this.windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.master);
    this.windSrc.start();
    this.musicTimer = 0;
    this.musicStep = 0;
  }
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }
  update(plane, dt, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 46 + plane.throttle * 88 + plane.speed * 0.22 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying ? 0.05 + plane.throttle * 0.075 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying ? Math.min(0.16, plane.speed / 620) : 0, t, 0.2);
    this.windFilter.frequency.setTargetAtTime(480 + plane.speed * 7, t, 0.2);
    // Dawn music: slow plucked pentatonic, quieter under power.
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.92;
      const scale = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3];
      const seq = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 3, 2, 1, 0, -1, 0];
      const note = scale[(seq[this.musicStep % seq.length] + scale.length) % scale.length];
      this.musicStep += 1;
      this.pluck(note, flying ? 0.035 : 0.07, 1.6);
      if (this.musicStep % 4 === 0) this.pluck(note / 2, 0.05, 2.6);
    }
  }
  pluck(freq, gain, decay) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle'; osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + decay + 0.05);
  }
  ring() {
    const scale = [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5, 1174.7, 1318.5];
    this.pluck(scale[this.ringStep % scale.length], 0.16, 1.1);
    this.pluck(scale[this.ringStep % scale.length] * 2, 0.05, 0.7);
    this.ringStep += 1;
  }
  thump(hard) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hard ? 90 : 64, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(hard ? 0.5 : 0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + 0.4);
  }
  stallWarning() { this.pluck(1568, 0.07, 0.22); }
  fanfare() {
    [523.3, 659.3, 784.0, 1046.5].forEach((f, i) => {
      setTimeout(() => this.pluck(f, 0.16, 1.8), i * 150);
    });
  }
}
