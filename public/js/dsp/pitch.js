// Detección de tono (YIN) y desplazamiento PSOLA síncrono con el periodo.
import { SCALES } from '../params.js';

const RING = 1 << 15;
const MASK = RING - 1;

export const freqToMidi = (f) => 69 + 12 * Math.log2(f / 440);

/** Nota de la escala más cercana a `midi`; `previous` añade histéresis para evitar saltos. */
export function snapToScale(midi, key, scale, previous = null) {
  const steps = SCALES[scale].steps;
  const inScale = (n) => steps.includes((((n - key) % 12) + 12) % 12);
  let best = null;
  for (let n = Math.floor(midi) - 3; n <= Math.ceil(midi) + 3; n++) {
    if (inScale(n) && (best === null || Math.abs(n - midi) < Math.abs(best - midi))) best = n;
  }
  if (previous !== null && inScale(previous) && Math.abs(previous - midi) < Math.abs(best - midi) + 0.2) {
    return previous;
  }
  return best;
}

export class PitchDetector {
  constructor(sampleRate) {
    this.sr = sampleRate;
    this.dec = Math.max(1, Math.round(sampleRate / 12000));
    this.rate = sampleRate / this.dec;
    this.minTau = Math.floor(this.rate / 1000);
    this.maxTau = Math.ceil(this.rate / 65);
    this.win = 420;
    this.buf = new Float32Array(this.win + this.maxTau);
    this.diff = new Float32Array(this.maxTau + 1);
  }

  /** Analiza las muestras más recientes del búfer circular. Devuelve Hz o 0 si no hay voz afinable. */
  detect(ring, end) {
    const { dec, buf, diff, win, maxTau, minTau } = this;
    const len = buf.length;
    let energy = 0;
    for (let i = 0; i < len; i++) {
      const start = end - (len - i) * dec;
      let sum = 0;
      for (let k = 0; k < dec; k++) sum += ring[(start + k) & MASK];
      buf[i] = sum / dec;
      energy += buf[i] * buf[i];
    }
    if (energy / len < 1e-6) return 0;

    // Se compara la ventana más reciente con sus versiones retrasadas.
    const base = maxTau;
    let running = 0;
    let found = 0;
    for (let tau = 1; tau <= maxTau; tau++) {
      let d = 0;
      for (let i = 0; i < win; i++) {
        const delta = buf[base + i] - buf[base + i - tau];
        d += delta * delta;
      }
      running += d;
      diff[tau] = running > 0 ? (d * tau) / running : 1;
      const prev = tau - 1;
      if (prev >= minTau && diff[prev] < 0.15 && diff[tau] >= diff[prev]) {
        found = prev;
        break;
      }
    }
    if (!found) return 0;

    // Afinado del periodo a la frecuencia de muestreo completa.
    const centre = found * dec;
    const span = win * dec;
    const fullDiff = (tau) => {
      let d = 0;
      for (let i = 0; i < span; i += 2) {
        const delta = ring[(end - span + i) & MASK] - ring[(end - span + i - tau) & MASK];
        d += delta * delta;
      }
      return d;
    };
    let tau = centre;
    let low = fullDiff(centre);
    for (let t = centre - dec; t <= centre + dec; t++) {
      const d = fullDiff(t);
      if (d < low) { low = d; tau = t; }
    }
    const a = fullDiff(tau - 1);
    const c = fullDiff(tau + 1);
    const denom = a - 2 * low + c;
    const offset = denom > 0 ? (0.5 * (a - c)) / denom : 0;
    return this.sr / (tau + Math.max(-0.5, Math.min(0.5, offset)));
  }
}

/** Una voz resintetizada: coloca granos de dos periodos con la separación del tono destino. */
class GrainVoice {
  constructor() {
    this.out = new Float32Array(RING);
    this.weight = new Float32Array(RING);
    this.next = 0;
  }

  synth(shifter, readPos, ratio, formant) {
    const period = shifter.period;
    const half = Math.round(period);
    // Si la voz se quedó atrás (cambio de modo o recién activada), se reengancha.
    if (this.next < readPos + 1) this.next = readPos + 1;
    while (this.next - half <= readPos + 1) {
      const centre = Math.round(this.next);
      const mark = shifter.nearestMark(centre);
      for (let i = -half; i < half; i++) {
        const at = centre + i;
        if (at < readPos) continue;
        const w = 0.5 + 0.5 * Math.cos((Math.PI * i) / half);
        const src = mark + i * formant;
        const j = Math.floor(src);
        const frac = src - j;
        const sample = shifter.ring[j & MASK] * (1 - frac) + shifter.ring[(j + 1) & MASK] * frac;
        this.out[at & MASK] += sample * w;
        this.weight[at & MASK] += w;
      }
      this.next += Math.max(16, period / ratio);
    }
  }

  take(pos) {
    const i = pos & MASK;
    const y = this.out[i] / Math.max(1, this.weight[i]);
    this.out[i] = 0;
    this.weight[i] = 0;
    return y;
  }
}

export class PitchShifter {
  constructor(sampleRate) {
    this.sr = sampleRate;
    this.ring = new Float32Array(RING);
    this.detector = new PitchDetector(sampleRate);
    this.main = new GrainVoice();
    this.layer = new GrainVoice();
    this.write = 0;
    this.period = sampleRate / 200;
    this.voiced = false;
    this.marks = [0];
    this.correction = 0;
    this.note = null;
    this.hop = 0;
    this.info = { hz: 0, midi: null, target: null };
    this.setMode('live');
  }

  setMode(mode) {
    this.mode = mode;
    this.maxPeriod = this.sr / (mode === 'studio' ? 65 : 100);
    this.latency = Math.round(this.maxPeriod * 2.6);
  }

  analyse(p) {
    const hz = this.detector.detect(this.ring, this.write);
    const fits = hz > 0 && this.sr / hz <= this.maxPeriod;
    this.voiced = fits;
    let goal = 0;
    if (fits) {
      this.period = this.sr / hz;
      const midi = freqToMidi(hz);
      this.note = snapToScale(midi, p['tune.key'], p['tune.scale'], this.note);
      goal = p['tune.on'] ? this.note - midi : 0;
      this.info = { hz, midi, target: this.note + p['tune.transpose'] };
    } else {
      this.period = this.sr / 200;
      this.note = null;
      this.info = { hz: 0, midi: null, target: null };
    }
    // velocidad 100 = corrección instantánea; velocidad 0 = casi 250 ms
    const tau = 0.25 * Math.pow(1 - p['tune.speed'] / 100, 2);
    const alpha = tau < 0.001 ? 1 : 1 - Math.exp(-256 / this.sr / tau);
    this.correction += (goal - this.correction) * alpha;
  }

  /** Marca el inicio de cada periodo, alineándola con la anterior por correlación. */
  trackMarks(formant) {
    const period = Math.round(this.period);
    const search = this.voiced ? Math.round(period * 0.2) : 0;
    const reach = Math.ceil(period * Math.max(1, formant)) + 2;
    let last = this.marks[this.marks.length - 1];
    while (last + period + search + reach <= this.write) {
      let best = last + period;
      if (search) {
        let top = -Infinity;
        const half = period >> 1;
        for (let off = -search; off <= search; off++) {
          let corr = 0;
          for (let i = -half; i < half; i += 2) {
            corr += this.ring[(last + i) & MASK] * this.ring[(last + period + off + i) & MASK];
          }
          if (corr > top) { top = corr; best = last + period + off; }
        }
      }
      this.marks.push(best);
      if (this.marks.length > 24) this.marks.shift();
      last = best;
    }
  }

  nearestMark(t) {
    let best = this.marks[0];
    for (const m of this.marks) if (Math.abs(m - t) < Math.abs(best - t)) best = m;
    return best;
  }

  process(x, p) {
    if (p['tune.mode'] !== this.mode) this.setMode(p['tune.mode']);
    this.ring[this.write & MASK] = x;
    this.write++;
    if (++this.hop >= 256) {
      this.hop = 0;
      this.analyse(p);
    }
    const formant = Math.pow(2, p['tune.formant'] / 12);
    this.trackMarks(formant);

    const readPos = this.write - this.latency;
    if (readPos < 0) return 0;

    const transpose = this.voiced ? p['tune.transpose'] : 0;
    const semis = (this.voiced ? this.correction : 0) + transpose;
    this.main.synth(this, readPos, Math.pow(2, semis / 12), formant);
    let y = this.main.take(readPos);

    const mix = p['tune.bendMix'] / 100;
    if (p['tune.bend'] !== 0 && mix > 0) {
      const octave = this.voiced ? p['tune.bend'] * 12 : 0;
      this.layer.synth(this, readPos, Math.pow(2, (semis + octave) / 12), formant);
      y = y * (1 - mix * 0.5) + this.layer.take(readPos) * mix;
    } else {
      this.layer.take(readPos);
    }
    return y;
  }
}
