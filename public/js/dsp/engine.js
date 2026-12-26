// Cadena completa: Limpieza -> Afinación -> Tono -> Dinámica -> FX -> Espacio.
import { DEFAULTS, EQ_CHARACTERS } from '../params.js';
import { Biquad, coefficients } from './filters.js';
import { PitchShifter } from './pitch.js';
import { Gate, DeEsser, Compressor, FxSlot, Space, saturate, dbToGain, gainToDb } from './effects.js';

/** Bandas de EQ activas; la interfaz las usa para dibujar la misma curva que suena. */
export function eqBands(p) {
  const c = EQ_CHARACTERS[p['tone.character']] || EQ_CHARACTERS.natural;
  return [
    ['highpass', p['tone.lowcut'], 0.707, 0],
    ['lowshelf', 220, 0.707, c.low + p['tone.low']],
    ['peaking', c.midF, 0.9, c.mid],
    ['peaking', 2200, 0.8, p['tone.mid']],
    ['highshelf', 5500, 0.707, c.high + p['tone.high']],
    ['highshelf', 11500, 0.707, p['tone.air']],
    ['lowpass', p['tone.highcut'], 0.707, 0],
  ];
}

export const eqCoefficients = (p, sr) => eqBands(p).map(([t, f, q, g]) => coefficients(t, f, sr, q, g));

export class Engine {
  constructor(sampleRate, params = {}) {
    this.sr = sampleRate;
    this.rumble = new Biquad(sampleRate).set('highpass', 55, 0.707);
    this.gate = new Gate(sampleRate);
    this.pitch = new PitchShifter(sampleRate);
    this.deesser = new DeEsser(sampleRate);
    this.eq = Array.from({ length: 7 }, () => new Biquad(sampleRate));
    this.comp = new Compressor(sampleRate);
    this.glue = new Compressor(sampleRate);
    this.glue.p = { attack: 0.03, release: 0.25, ratio: 2, knee: 10 };
    this.glue.env.times(0.03, 0.25);
    this.excite = new Biquad(sampleRate).set('highpass', 3500, 0.707);
    this.slots = [new FxSlot(sampleRate), new FxSlot(sampleRate)];
    this.space = new Space(sampleRate);
    this.io = [0, 0];
    this.send = [0, 0];
    this.wet = [0, 0];
    this.params = { ...DEFAULTS };
    this.setParams(params);
  }

  setParams(changes) {
    this.params = { ...this.params, ...changes };
    const p = this.params;
    eqCoefficients(p, this.sr).forEach((c, i) => { this.eq[i].c = c; });
    this.deesser.set(p['clean.focus']);
    this.comp.set(p['dyn.character']);
    this.slots[0].setType(p['fx.a']);
    this.slots[1].setType(p['fx.b']);
    this.space.set(p);
    this.outGain = dbToGain(p['out.gain']);
  }

  get latencySamples() {
    return this.pitch.latency;
  }

  processSample(input, out) {
    const p = this.params;
    let x = this.rumble.run(input);
    if (p['clean.on']) x = this.gate.run(x, p['clean.gate']);
    // La voz pasa siempre por el afinador: apagado solo deja de corregir.
    x = this.pitch.process(x, p);
    if (p['clean.on']) x = this.deesser.run(x, p['clean.deess']);
    if (p['tone.on']) for (const band of this.eq) x = band.run(x);
    if (p['dyn.on']) {
      x = this.comp.run(x, p['dyn.amount']);
      if (p['dyn.glue'] > 0) x = this.glue.run(x, p['dyn.glue'] * 0.6);
      const tape = p['dyn.tape'] / 100;
      if (tape > 0) x = x * (1 - tape) + saturate(x, 1.5) * tape;
      const exciter = p['dyn.exciter'] / 100;
      if (exciter > 0) x += Math.tanh(this.excite.run(x) * 4) * 0.12 * exciter;
    } else {
      this.comp.reduction = 0;
    }

    const io = this.io;
    const send = this.send;
    io[0] = io[1] = x;
    const fx = p['fx.on'];
    // Primero los efectos "solo voz": el envío a la reverb queda limpio.
    if (fx && !p['fx.aSpace']) this.slots[0].run(io, p['fx.aAmount']);
    if (fx && !p['fx.bSpace']) this.slots[1].run(io, p['fx.bAmount']);
    send[0] = x;

    if (p['space.on']) {
      this.space.run(send[0], x, p, this.wet);
      io[0] += this.wet[0];
      io[1] += this.wet[1];
    }
    // Después los efectos "+ espacio", sobre voz y colas a la vez.
    if (fx && p['fx.aSpace']) this.slots[0].run(io, p['fx.aAmount']);
    if (fx && p['fx.bSpace']) this.slots[1].run(io, p['fx.bAmount']);

    for (let ch = 0; ch < 2; ch++) {
      const y = io[ch] * this.outGain;
      // limitador suave a partir de -3 dBFS
      const a = Math.abs(y);
      out[ch] = a <= 0.7 ? y : Math.sign(y) * (0.7 + 0.29 * Math.tanh((a - 0.7) / 0.29));
    }
  }

  meters() {
    return {
      ...this.pitch.info,
      output: this.pitch.info.midi === null ? null
        : this.pitch.info.midi + this.pitch.correction + this.params['tune.transpose'],
      reduction: this.comp.reduction,
      gate: gainToDb(this.gate.gain),
    };
  }
}
