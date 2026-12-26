// Esquema único de parámetros: lo usan el motor, la interfaz, los presets y el asistente.

export const NOTES = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];

export const SCALES = {
  chromatic: { label: 'Cromática', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  major: { label: 'Mayor', steps: [0, 2, 4, 5, 7, 9, 11] },
  minor: { label: 'Menor', steps: [0, 2, 3, 5, 7, 8, 10] },
  pentaMinor: { label: 'Penta menor', steps: [0, 3, 5, 7, 10] },
};

export const EQ_CHARACTERS = {
  natural: { label: 'Natural', low: 0, mid: 0, high: 0, midF: 900 },
  modern: { label: 'Moderno', low: 1, mid: -2.5, high: 2.5, midF: 450 },
  clarity: { label: 'Claridad', low: -1.5, mid: -1.5, high: 3.5, midF: 350 },
  warm: { label: 'Cálido', low: 2.5, mid: 0.5, high: -1.5, midF: 700 },
  vintage: { label: 'Vintage', low: 1.5, mid: 2.5, high: -3, midF: 1400 },
  contour: { label: 'Contorno', low: 2.5, mid: -4, high: 2, midF: 650 },
};

// attack/release en segundos
export const COMP_CHARACTERS = {
  punch: { label: 'Pegada', attack: 0.012, release: 0.09, ratio: 4, knee: 4 },
  silk: { label: 'Seda', attack: 0.02, release: 0.22, ratio: 2.5, knee: 12 },
  smooth: { label: 'Suave', attack: 0.03, release: 0.3, ratio: 3, knee: 10 },
  warm: { label: 'Cálido', attack: 0.015, release: 0.18, ratio: 3.5, knee: 8 },
  dense: { label: 'Denso', attack: 0.004, release: 0.1, ratio: 6, knee: 6 },
  fet: { label: 'FET', attack: 0.0008, release: 0.05, ratio: 10, knee: 2 },
};

export const REVERBS = {
  room: { label: 'Sala', size: 0.65, damp: 0.45, pre: 0.008 },
  plate: { label: 'Placa', size: 0.8, damp: 0.15, pre: 0.012 },
  hall: { label: 'Auditorio', size: 1.35, damp: 0.3, pre: 0.028 },
  darkHall: { label: 'Auditorio oscuro', size: 1.4, damp: 0.65, pre: 0.03 },
  chamber: { label: 'Cámara', size: 1.0, damp: 0.35, pre: 0.018 },
  ambience: { label: 'Ambiente', size: 0.45, damp: 0.3, pre: 0.004 },
  shimmer: { label: 'Brillante', size: 1.15, damp: 0.05, pre: 0.022 },
  arena: { label: 'Estadio', size: 1.7, damp: 0.4, pre: 0.055 },
};

export const DIVISIONS = {
  '1/1': 4, '1/2': 2, '1/4': 1, '1/4T': 2 / 3, '1/8': 0.5, '1/8T': 1 / 3, '1/16': 0.25, '1/16T': 1 / 6,
};

export const FX_TYPES = {
  none: 'Ninguno',
  widener: 'Ensanchador',
  chorus: 'Chorus',
  wobble: 'Vaivén',
  phaser: 'Phaser',
  ensemble: 'Coro múltiple',
  distortion: 'Distorsión',
  warmth: 'Calor analógico',
  tube: 'Válvulas',
  lofi: 'Cinta lo-fi',
  phone: 'Teléfono',
  robot: 'Robot',
};

export const DEFAULTS = {
  'tune.on': true, 'tune.key': 0, 'tune.scale': 'chromatic', 'tune.speed': 60, 'tune.mode': 'live',
  'tune.transpose': 0, 'tune.formant': 0, 'tune.bend': 0, 'tune.bendMix': 0,

  'clean.on': true, 'clean.gate': -55, 'clean.deess': 35, 'clean.focus': 5200,

  'tone.on': true, 'tone.character': 'natural', 'tone.lowcut': 85, 'tone.highcut': 18000,
  'tone.low': 0, 'tone.mid': 0, 'tone.high': 0, 'tone.air': 3,

  'dyn.on': true, 'dyn.character': 'smooth', 'dyn.amount': 40, 'dyn.glue': 20, 'dyn.tape': 10, 'dyn.exciter': 10,

  'space.on': true, 'space.reverb': 'plate', 'space.mix': 18, 'space.time': 1.6, 'space.tone': 60,
  'space.delayMix': 8, 'space.division': '1/8', 'space.feedback': 30, 'space.bpm': 100, 'space.duck': 45,

  'fx.on': true,
  'fx.a': 'none', 'fx.aAmount': 40, 'fx.aSpace': false,
  'fx.b': 'none', 'fx.bAmount': 30, 'fx.bSpace': false,

  'out.gain': 0,
};

// Rango de cada control continuo: [mín, máx, paso, unidad]
export const RANGES = {
  'tune.speed': [0, 100, 1, '%'], 'tune.transpose': [-12, 12, 1, 'st'], 'tune.formant': [-6, 6, 0.5, 'st'],
  'tune.bendMix': [0, 100, 1, '%'],
  'clean.gate': [-80, -20, 1, 'dB'], 'clean.deess': [0, 100, 1, '%'], 'clean.focus': [3000, 9000, 100, 'Hz'],
  'tone.lowcut': [20, 300, 1, 'Hz'], 'tone.highcut': [4000, 20000, 100, 'Hz'],
  'tone.low': [-9, 9, 0.5, 'dB'], 'tone.mid': [-9, 9, 0.5, 'dB'], 'tone.high': [-9, 9, 0.5, 'dB'],
  'tone.air': [0, 9, 0.5, 'dB'],
  'dyn.amount': [0, 100, 1, '%'], 'dyn.glue': [0, 100, 1, '%'], 'dyn.tape': [0, 100, 1, '%'], 'dyn.exciter': [0, 100, 1, '%'],
  'space.mix': [0, 100, 1, '%'], 'space.time': [0.3, 6, 0.1, 's'], 'space.tone': [0, 100, 1, '%'],
  'space.delayMix': [0, 100, 1, '%'], 'space.feedback': [0, 85, 1, '%'], 'space.bpm': [50, 200, 1, 'bpm'],
  'space.duck': [0, 100, 1, '%'],
  'fx.aAmount': [0, 100, 1, '%'], 'fx.bAmount': [0, 100, 1, '%'],
  'out.gain': [-18, 12, 0.5, 'dB'],
};

export function clampParam(key, value) {
  const range = RANGES[key];
  if (!range) return value;
  const [min, max, step] = range;
  const snapped = Math.round(value / step) * step;
  return Math.min(max, Math.max(min, Number(snapped.toFixed(2))));
}
