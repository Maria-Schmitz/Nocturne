const sets = {
  step: [90, 31, 0.08, 0.1, "triangle"],
  hit: [128, 39, 0.14, 0.16, "sawtooth"],
  shot: [220, 33, 0.17, 0.22, "sawtooth"],
  swing: [260, 66, 0.09, 0.11, "triangle"],
  reload: [560, 230, 0.12, 0.07, "square"],
  loot: [380, 800, 0.16, 0.12, "sine"],
  growl: [77, 46, 0.32, 0.06, "sawtooth"],
  radio: [680, 940, 0.32, 0.08, "sine"],
};
export class Sound {
  constructor(opt) {
    this.opt = opt;
  }
  start() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const c = this.ctx;
      this.master = c.createGain();
      this.master.connect(c.destination);
      this.fx = c.createGain();
      this.fx.connect(this.master);
      this.amb = c.createGain();
      this.amb.connect(this.master);
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      let prev = 0;
      const a = this.noise.getChannelData(0);
      for (let i = 0; i < a.length; i++) {
        prev = (prev + 0.12 * (Math.random() * 2 - 1)) / 1.08;
        a[i] = prev;
      }
      const src = c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const low = c.createBiquadFilter();
      low.frequency.value = 640;
      src.connect(low).connect(this.amb);
      src.start();
      // Quiet, pulsing insects sit above the filtered night wind.
      const crickets = c.createOscillator(),
        pulse = c.createOscillator(),
        gate = c.createGain(),
        depth = c.createGain();
      crickets.frequency.value = 2740;
      pulse.type = "sine";
      pulse.frequency.value = 3.6;
      depth.gain.value = 0.028;
      gate.gain.value = 0.032;
      pulse.connect(depth).connect(gate.gain);
      crickets.connect(gate).connect(this.amb);
      crickets.start();
      pulse.start();
      this.motor = c.createOscillator();
      this.motor.type = "triangle";
      this.engine = c.createGain();
      this.engine.gain.value = 0;
      this.motor.connect(this.engine).connect(this.fx);
      this.motor.start();
      this.levels();
    }
    this.ctx.resume().catch(() => {});
  }
  levels() {
    if (!this.ctx) return;
    this.master.gain.value = this.opt.master;
    this.fx.gain.value = this.opt.sfx;
    this.amb.gain.value = this.opt.ambient * 0.23;
  }
  drive(speed, on) {
    if (!this.ctx) return;
    this.engine.gain.setTargetAtTime(
      on ? 0.035 : 0,
      this.ctx.currentTime,
      0.12,
    );
    this.motor.frequency.setTargetAtTime(
      40 + Math.abs(speed) * 4,
      this.ctx.currentTime,
      0.1,
    );
  }
  play(key) {
    if (!this.ctx) return;
    const [a, b, d, v, type] = sets[key] || sets.loot,
      c = this.ctx,
      t = c.currentTime,
      osc = c.createOscillator(),
      g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(a, t);
    osc.frequency.exponentialRampToValueAtTime(b, t + d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(this.fx);
    osc.start(t);
    osc.stop(t + d);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }
}
