import test from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../public/js/dsp/engine.js';
import { PitchDetector, snapToScale, freqToMidi } from '../public/js/dsp/pitch.js';
import { DEFAULTS, FX_TYPES, REVERBS, COMP_CHARACTERS, EQ_CHARACTERS } from '../public/js/params.js';

const SR = 48000;

/** Señal tipo voz: fundamental con armónicos decrecientes. */
function voice(hz, seconds, level = 0.3) {
  const out = new Float32Array(Math.round(SR * seconds));
  for (let i = 0; i < out.length; i++) {
    let s = 0;
    for (let h = 1; h <= 8; h++) s += Math.sin((2 * Math.PI * hz * h * i) / SR) / (h * h ** 0.3);
    out[i] = s * level * 0.6;
  }
  return out;
}

const DRY = {
  'clean.on': false, 'tone.on': false, 'dyn.on': false, 'space.on': false, 'fx.on': false,
};

function render(input, params) {
  const engine = new Engine(SR, params);
  const out = new Float32Array(input.length);
  const frame = [0, 0];
  for (let i = 0; i < input.length; i++) {
    engine.processSample(input[i], frame);
    out[i] = frame[0];
  }
  return { out, engine };
}

/** Tono medido sobre los últimos 200 ms. */
function measure(signal) {
  const detector = new PitchDetector(SR);
  const ring = new Float32Array(1 << 15);
  ring.set(signal.subarray(signal.length - SR / 5));
  return detector.detect(ring, SR / 5);
}

const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
const cents = (a, b) => 1200 * Math.log2(a / b);

test('el detector acierta en todo el rango vocal', () => {
  for (const hz of [82.4, 130.8, 220, 329.6, 523.3, 880]) {
    assert.ok(Math.abs(cents(measure(voice(hz, 0.5)), hz)) < 5, `falla en ${hz} Hz`);
  }
});

test('snapToScale respeta tono y escala', () => {
  assert.equal(snapToScale(61.2, 0, 'major'), 62);
  assert.equal(snapToScale(61.2, 0, 'chromatic'), 61);
  assert.equal(snapToScale(68.4, 9, 'minor'), 69);
  assert.ok(Math.abs(freqToMidi(440) - 69) < 1e-9);
});

for (const mode of ['live', 'studio']) {
  test(`corrige una nota desafinada al semitono (${mode})`, () => {
    for (const hz of [138, 227, 452]) {
      const target = 440 * 2 ** ((Math.round(freqToMidi(hz)) - 69) / 12);
      const { out } = render(voice(hz, 1), { ...DRY, 'tune.speed': 100, 'tune.mode': mode });
      assert.ok(Math.abs(cents(measure(out), target)) < 12, `${hz} Hz dio ${measure(out)}, esperaba ${target}`);
    }
  });
}

test('con la afinación apagada el tono no cambia y el nivel se conserva', () => {
  const input = voice(227, 1);
  const { out } = render(input, { ...DRY, 'tune.on': false });
  assert.ok(Math.abs(cents(measure(out), 227)) < 5);
  const ratio = rms(out.subarray(SR / 2)) / rms(input.subarray(SR / 2));
  assert.ok(ratio > 0.85 && ratio < 1.15, `ganancia ${ratio}`);
});

test('transposición de +7 y -12 semitonos', () => {
  for (const semis of [7, -12]) {
    const { out } = render(voice(220, 1), { ...DRY, 'tune.speed': 100, 'tune.transpose': semis });
    assert.ok(Math.abs(cents(measure(out), 220 * 2 ** (semis / 12))) < 15, `${semis}: ${measure(out)}`);
  }
});

test('la puerta silencia el ruido de sala', () => {
  const noise = Float32Array.from({ length: SR }, (_, i) => 0.001 * Math.sin(i * 1.7) * Math.cos(i * 0.31));
  const { out } = render(noise, { ...DRY, 'clean.on': true, 'clean.gate': -45, 'clean.deess': 0 });
  assert.ok(rms(out.subarray(SR / 2)) < rms(noise) * 0.1);
});

test('todos los efectos, reverbs y caracteres producen audio finito y sin recortar', () => {
  const input = voice(200, 0.4, 0.8);
  const variants = [
    ...Object.keys(FX_TYPES).map((t) => ({ 'fx.a': t, 'fx.aAmount': 100, 'fx.b': t, 'fx.bSpace': true })),
    ...Object.keys(REVERBS).map((r) => ({ 'space.reverb': r, 'space.mix': 100, 'space.time': 6 })),
    ...Object.keys(COMP_CHARACTERS).map((c) => ({ 'dyn.character': c, 'dyn.amount': 100 })),
    ...Object.keys(EQ_CHARACTERS).map((c) => ({ 'tone.character': c, 'out.gain': 12 })),
    { 'tune.bend': 1, 'tune.bendMix': 100, 'tune.formant': 6 },
    { 'tune.bend': -1, 'tune.bendMix': 100, 'tune.formant': -6, 'tune.mode': 'studio' },
  ];
  for (const v of variants) {
    const { out } = render(input, { ...DEFAULTS, ...v });
    assert.ok(out.every((s) => Number.isFinite(s) && Math.abs(s) <= 1), JSON.stringify(v));
    assert.ok(rms(out.subarray(out.length / 2)) > 0.005, `silencio con ${JSON.stringify(v)}`);
  }
});

test('el motor va holgado respecto al tiempo real', () => {
  const input = voice(180, 3);
  const start = performance.now();
  render(input, { 'fx.a': 'ensemble', 'fx.b': 'phaser', 'tune.bend': 1, 'tune.bendMix': 50 });
  const load = (performance.now() - start) / 3000;
  console.log(`    carga de CPU: ${(load * 100).toFixed(1)} %`);
  assert.ok(load < 0.5);
});
