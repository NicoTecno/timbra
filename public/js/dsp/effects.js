// Limpieza, dinámica, efectos creativos y espacio.
import { Biquad } from './filters.js';
import { COMP_CHARACTERS, REVERBS, DIVISIONS } from '../params.js';

export const dbToGain = (db) => Math.pow(10, db / 20);
export const gainToDb = (g) => 20 * Math.log10(g + 1e-9);
const coef = (seconds, sr) => Math.exp(-1 / (seconds * sr));

class Follower {
  constructor(sr, attack, release) {
    this.sr = sr;
    this.value = 0;
    this.times(attack, release);
  }

  times(attack, release) {
    this.a = coef(attack, this.sr);
    this.r = coef(release, this.sr);
  }

  run(x) {
    const level = Math.abs(x);
    const c = level > this.value ? this.a : this.r;
    this.value = level + (this.value - level) * c;
    return this.value;
  }
}

export class Gate {
  constructor(sr) {
    this.env = new Follower(sr, 0.001, 0.06);
    this.open = coef(0.003, sr);
    this.close = coef(0.09, sr);
    this.holdSamples = Math.round(sr * 0.1);
    this.hold = 0;
    this.gain = 1;
  }

  run(x, thresholdDb) {
    if (thresholdDb <= -80) { this.gain = 1; return x; }
    if (this.env.run(x) > dbToGain(thresholdDb)) this.hold = this.holdSamples;
    else if (this.hold > 0) this.hold--;
    const goal = this.hold > 0 ? 1 : 0.02;
    const c = goal > this.gain ? this.open : this.close;
    this.gain = goal + (this.gain - goal) * c;
    return x * this.gain;
  }
}

export class DeEsser {
  constructor(sr) {
    this.split = new Biquad(sr);
    this.high = new Follower(sr, 0.001, 0.05);
    this.full = new Follower(sr, 0.001, 0.05);
  }

  set(focus) {
    this.split.set('highpass', focus, 0.707);
  }

  run(x, amount) {
    const high = this.split.run(x);
    const ratio = this.high.run(high) / (this.full.run(x) + 1e-6);
    const excess = Math.max(0, Math.min(1, (ratio - 0.3) * 2.5));
    return x - high * excess * (amount / 100) * 0.85;
  }
}

export class Compressor {
  constructor(sr) {
    this.env = new Follower(sr, 0.01, 0.1);
    this.reduction = 0;
    this.set('smooth');
  }

  set(character) {
    this.p = COMP_CHARACTERS[character] || COMP_CHARACTERS.smooth;
    this.env.times(this.p.attack, this.p.release);
  }

  run(x, amount) {
    const level = gainToDb(this.env.run(x));
    if (amount <= 0) { this.reduction = 0; return x; }
    const { ratio, knee } = this.p;
    const threshold = -8 - 28 * (amount / 100);
    const over = level - threshold;
    const slope = 1 - 1 / ratio;
    let reduce = 0;
    if (over >= knee / 2) reduce = over * slope;
    else if (over > -knee / 2) reduce = (slope * (over + knee / 2) ** 2) / (2 * knee);
    this.reduction = reduce;
    const makeup = (-threshold - 8) * slope * 0.5 + 2 * (amount / 100);
    return x * dbToGain(makeup - reduce);
  }
}

export const saturate = (x, drive) => (drive <= 0 ? x : Math.tanh(x * (1 + drive)) / Math.tanh(1 + drive) * 0.9);

class Delay {
  constructor(size) {
    this.buf = new Float32Array(size);
    this.i = 0;
  }

  push(x) {
    this.buf[this.i] = x;
    this.i = (this.i + 1) % this.buf.length;
  }

  /** Lee `samples` muestras atrás, con interpolación lineal. */
  read(samples) {
    const n = this.buf.length;
    let pos = this.i - Math.max(1, Math.min(n - 2, samples));
    if (pos < 0) pos += n;
    const j = Math.floor(pos);
    const f = pos - j;
    return this.buf[j % n] * (1 - f) + this.buf[(j + 1) % n] * f;
  }
}

/** Ranura de efecto creativo, estéreo. Procesa `io` ([L, R]) en el sitio. */
export class FxSlot {
  constructor(sr) {
    this.sr = sr;
    this.lines = [new Delay(Math.ceil(sr * 0.08)), new Delay(Math.ceil(sr * 0.08))];
    this.filters = [0, 1].map(() => [new Biquad(sr), new Biquad(sr)]);
    this.phase = 0;
    this.ap = [new Float32Array(6), new Float32Array(6)];
    this.fb = [0, 0];
    this.held = [0, 0];
    this.count = 0;
    this.type = 'none';
  }

  setType(type) {
    if (type === this.type) return;
    this.type = type;
    for (const [a, b] of this.filters) {
      if (type === 'phone') { a.set('highpass', 500, 0.9); b.set('lowpass', 3200, 0.9); }
      else if (type === 'lofi') { a.set('highpass', 160, 0.7); b.set('lowpass', 4800, 0.7); }
      else if (type === 'warmth') { a.set('lowshelf', 220, 0.7, 3); b.set('highshelf', 6000, 0.7, -2.5); }
      else if (type === 'distortion') { a.set('highpass', 200, 0.7); b.set('lowpass', 6000, 0.7); }
      else if (type === 'tube') { a.set('peaking', 1800, 0.8, 2); b.set('lowpass', 11000, 0.7); }
    }
  }

  run(io, amount) {
    if (this.type === 'none' || amount <= 0) return;
    const amt = amount / 100;
    const sr = this.sr;
    const ms = sr / 1000;
    this.phase += 1 / sr;
    const lfo = (hz, offset = 0) => Math.sin(2 * Math.PI * (this.phase * hz + offset));
    this.count++;

    for (let ch = 0; ch < 2; ch++) {
      const x = io[ch];
      const line = this.lines[ch];
      const [f1, f2] = this.filters[ch];
      line.push(x);
      let y = x;
      switch (this.type) {
        case 'widener':
          y = x + (ch ? -1 : 1) * line.read((ch ? 17 : 11) * ms) * 0.7 * amt;
          break;
        case 'chorus':
          y = x + line.read((14 + 4 * lfo(0.8, ch * 0.25)) * ms) * 0.8 * amt;
          y /= 1 + 0.3 * amt;
          break;
        case 'wobble':
          y = line.read((8 + 5 * amt * lfo(3.2, ch * 0.1)) * ms);
          break;
        case 'ensemble': {
          let sum = 0;
          for (let v = 0; v < 3; v++) sum += line.read((11 + v * 6 + 2.5 * lfo(0.5 + v * 0.27, v / 3 + ch * 0.5)) * ms);
          y = x * (1 - 0.3 * amt) + sum * 0.4 * amt;
          break;
        }
        case 'phaser': {
          const sweep = 300 + 1500 * (0.5 + 0.5 * lfo(0.4, ch * 0.25));
          const t = Math.tan((Math.PI * sweep) / sr);
          const a = (t - 1) / (t + 1);
          let s = x + this.fb[ch] * 0.5 * amt;
          const z = this.ap[ch];
          for (let k = 0; k < 6; k++) {
            const out = a * s + z[k];
            z[k] = s - a * out;
            s = out;
          }
          this.fb[ch] = s;
          y = x * (1 - 0.5 * amt) + s * 0.5 * amt;
          break;
        }
        case 'distortion':
          y = f2.run(Math.tanh(f1.run(x) * (1 + 24 * amt))) * 0.5;
          y = x * (1 - amt) + y * amt;
          break;
        case 'warmth':
          y = x * (1 - amt) + saturate(f2.run(f1.run(x)), 1.2) * amt;
          break;
        case 'tube': {
          const d = 1 + 6 * amt;
          // asimétrica: añade armónicos pares
          const t = (Math.tanh(x * d + 0.25) - Math.tanh(0.25)) / Math.tanh(d);
          y = x * (1 - amt) + f2.run(f1.run(t)) * 0.85 * amt;
          break;
        }
        case 'lofi': {
          if (this.count % 3 === 0) this.held[ch] = Math.round(line.read((6 + 2.5 * lfo(0.9) + 0.3 * lfo(7)) * ms) * 90) / 90;
          y = x * (1 - amt) + f2.run(f1.run(this.held[ch])) * amt;
          break;
        }
        case 'phone':
          y = x * (1 - amt) + saturate(f2.run(f1.run(x)) * 1.6, 2) * 0.7 * amt;
          break;
        case 'robot':
          y = x * (1 - amt) + (x * lfo(70) + line.read(9 * ms) * 0.7) * amt;
          break;
      }
      io[ch] = y;
    }
  }
}

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASS = [556, 441, 341, 225];

/** Reverb algorítmica (topología Freeverb) con predelay. */
class Reverb {
  constructor(sr) {
    this.sr = sr;
    const scale = sr / 44100;
    this.channels = [0, 23].map((spread) => ({
      combs: COMBS.map((n) => ({ buf: new Float32Array(Math.ceil((n + spread) * scale * 2)), len: 1, i: 0, store: 0, g: 0.8 })),
      all: ALLPASS.map((n) => ({ buf: new Float32Array(Math.round((n + spread) * scale)), i: 0 })),
      base: COMBS.map((n) => (n + spread) * scale),
    }));
    this.pre = new Delay(Math.ceil(sr * 0.1));
    this.preSamples = 1;
    this.damp = 0.3;
  }

  set(type, time, tone) {
    const r = REVERBS[type] || REVERBS.plate;
    this.preSamples = r.pre * this.sr;
    this.damp = Math.min(0.9, r.damp + (1 - tone / 100) * 0.45);
    for (const ch of this.channels) {
      ch.combs.forEach((c, k) => {
        c.len = Math.min(c.buf.length, Math.max(16, Math.round(ch.base[k] * r.size)));
        c.i %= c.len;
        // ganancia para que la cola caiga 60 dB en `time` segundos
        c.g = Math.pow(10, (-3 * c.len) / (time * this.sr));
      });
    }
  }

  run(x, io) {
    this.pre.push(x);
    const input = this.pre.read(this.preSamples) * 0.06;
    for (let n = 0; n < 2; n++) {
      const ch = this.channels[n];
      let sum = 0;
      for (const c of ch.combs) {
        const y = c.buf[c.i];
        c.store = y * (1 - this.damp) + c.store * this.damp;
        c.buf[c.i] = input + c.store * c.g;
        c.i = (c.i + 1) % c.len;
        sum += y;
      }
      for (const a of ch.all) {
        const buffered = a.buf[a.i];
        a.buf[a.i] = sum + buffered * 0.5;
        a.i = (a.i + 1) % a.buf.length;
        sum = buffered - sum;
      }
      io[n] = sum;
    }
  }
}

/** Delay ping-pong sincronizado + reverb, atenuados mientras hay voz (ducking). */
export class Space {
  constructor(sr) {
    this.sr = sr;
    this.reverb = new Reverb(sr);
    this.left = new Delay(sr * 5);
    this.right = new Delay(sr * 5);
    this.lp = [0, 0];
    this.env = new Follower(sr, 0.008, 0.28);
    this.samples = sr * 0.3;
    this.current = this.samples;
    this.wet = [0, 0];
  }

  set(p) {
    this.reverb.set(p['space.reverb'], p['space.time'], p['space.tone']);
    const beat = 60 / p['space.bpm'];
    this.samples = Math.min(4.8, beat * DIVISIONS[p['space.division']]) * this.sr;
  }

  run(x, dry, p, out) {
    this.reverb.run(x, this.wet);
    this.current += (this.samples - this.current) * 0.0004;
    const l = this.left.read(this.current);
    const r = this.right.read(this.current);
    const bright = 0.25 + 0.6 * (p['space.tone'] / 100);
    this.lp[0] += (r - this.lp[0]) * bright;
    this.lp[1] += (l - this.lp[1]) * bright;
    const feedback = p['space.feedback'] / 100;
    this.left.push(x + this.lp[0] * feedback);
    this.right.push(this.lp[1] * feedback + (feedback > 0 ? 0 : x));

    const talking = Math.min(1, this.env.run(dry) * 8);
    const duck = 1 - (p['space.duck'] / 100) * talking * 0.85;
    const rev = (p['space.mix'] / 100) * 1.4;
    const del = p['space.delayMix'] / 100;
    out[0] = (this.wet[0] * rev + l * del) * duck;
    out[1] = (this.wet[1] * rev + r * del) * duck;
  }
}
