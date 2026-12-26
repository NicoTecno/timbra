import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret, detectKey, calibrate } from '../public/js/assistant.js';
import { createStore } from '../public/js/store.js';
import { PRESETS } from '../public/js/presets.js';
import { DEFAULTS, RANGES, clampParam } from '../public/js/params.js';

const ask = (text) => interpret(text, { ...DEFAULTS });

test('entiende subir y bajar en la misma frase', () => {
  const { changes } = ask('más brillo pero menos reverb');
  assert.ok(changes['tone.air'] > DEFAULTS['tone.air']);
  assert.ok(changes['space.mix'] < DEFAULTS['space.mix']);
});

test('entiende tonalidades', () => {
  assert.deepEqual([ask('pon La menor').changes['tune.key'], ask('pon La menor').changes['tune.scale']], [9, 'minor']);
  assert.equal(ask('fa sostenido mayor').changes['tune.key'], 6);
  assert.equal(ask('si bemol mayor').changes['tune.key'], 10);
});

test('quitar ruido sube la puerta y quitar reverb la anula', () => {
  assert.ok(ask('quita el ruido').changes['clean.gate'] > DEFAULTS['clean.gate']);
  assert.equal(ask('quita la reverb').changes['space.mix'], 0);
});

test('frases de estilo, presets y peticiones desconocidas', () => {
  assert.equal(ask('autotune duro').changes['tune.speed'], 100);
  assert.equal(ask('hazme voz de robot').changes['fx.a'], 'robot');
  assert.equal(ask('ponme pop radio').preset.name, 'Pop radio');
  assert.deepEqual(ask('qué hora es').changes, {});
});

test('detecta Do mayor por las notas cantadas', () => {
  const histogram = [30, 0, 12, 0, 20, 10, 0, 25, 0, 10, 0, 5];
  assert.deepEqual([detectKey(histogram).key, detectKey(histogram).scale], [0, 'major']);
});

test('calibrar coloca la puerta entre el ruido y la voz', () => {
  const levels = [...Array(30).fill(-70), ...Array(70).fill(-18)];
  const { changes } = calibrate({ levels, sibilance: 0.05, histogram: new Array(12).fill(0) }, DEFAULTS);
  assert.ok(changes['clean.gate'] > -70 && changes['clean.gate'] < -18);
});

test('deshacer no pisa ajustes posteriores', () => {
  const store = createStore();
  const undo = store.transaction({ 'space.mix': 50, 'tone.air': 8 });
  store.set({ 'tone.air': 2 });
  undo();
  assert.equal(store.get('space.mix'), DEFAULTS['space.mix']);
  assert.equal(store.get('tone.air'), 2);
});

test('los presets solo usan parámetros válidos y dentro de rango', () => {
  for (const preset of PRESETS) {
    for (const [key, value] of Object.entries(preset.params)) {
      assert.ok(key in DEFAULTS, `${preset.name}: ${key}`);
      if (key in RANGES) assert.equal(clampParam(key, value), value, `${preset.name}: ${key}=${value}`);
    }
  }
});

test('«quiero sonar como…» aplica el estilo sin tocar puerta ni tono', () => {
  const { changes } = ask('quiero sonar como Travis Scott');
  assert.equal(changes['tune.speed'], 100);
  assert.ok(!('clean.gate' in changes) && !('tune.key' in changes));
  for (const [key, value] of Object.entries(changes)) {
    if (key in RANGES) assert.equal(clampParam(key, value), value, key);
  }
  assert.match(ask('quiero sonar como Shakira').reply, /aún no lo tengo/);
});
