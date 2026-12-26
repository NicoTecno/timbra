// Presets de fábrica. Cada uno solo declara lo que cambia respecto a DEFAULTS.

const p = (name, style, blurb, params) => ({ name, style, blurb, params });

export const PRESETS = [
  p('Estudio limpio', 'Base', 'Voz pulida y natural', {}),
  p('Crudo afinado', 'Base', 'Solo afinación, sin adornos', {
    'tune.speed': 70, 'tone.on': false, 'dyn.on': false, 'space.on': false, 'fx.on': false,
  }),
  p('Pódcast', 'Base', 'Hablar con cuerpo y sin ruido', {
    'tune.on': false, 'clean.gate': -48, 'clean.deess': 45, 'tone.character': 'warm', 'tone.lowcut': 75,
    'dyn.character': 'dense', 'dyn.amount': 50, 'space.on': false,
  }),

  p('Trap duro', 'Urbano', 'Afinación robótica y brillo', {
    'tune.speed': 100, 'tune.scale': 'minor', 'tone.character': 'modern', 'tone.lowcut': 105, 'tone.air': 5,
    'dyn.character': 'punch', 'dyn.amount': 58, 'dyn.exciter': 22, 'space.reverb': 'room', 'space.mix': 12,
    'space.delayMix': 14, 'space.division': '1/16',
  }),
  p('Nube melódica', 'Urbano', 'Flotante, ancha y con eco', {
    'tune.speed': 88, 'tune.scale': 'minor', 'tone.character': 'modern', 'tone.air': 6,
    'dyn.character': 'silk', 'space.reverb': 'shimmer', 'space.mix': 48, 'space.time': 2.4,
    'space.delayMix': 20, 'space.duck': 60, 'fx.a': 'widener', 'fx.aAmount': 45,
  }),
  p('Drill oscuro', 'Urbano', 'Seca, cerca y agresiva', {
    'tune.speed': 82, 'tune.scale': 'minor', 'tone.character': 'contour', 'tone.lowcut': 95, 'tone.highcut': 14000,
    'dyn.character': 'fet', 'dyn.amount': 55, 'dyn.tape': 28, 'space.reverb': 'ambience', 'space.mix': 10,
    'space.delayMix': 6,
  }),
  p('Perreo brillante', 'Urbano', 'Presente y con delay rítmico', {
    'tune.speed': 92, 'tune.scale': 'minor', 'tone.character': 'clarity', 'tone.air': 5.5,
    'dyn.character': 'punch', 'dyn.amount': 52, 'space.bpm': 95, 'space.delayMix': 18, 'space.division': '1/8',
    'space.reverb': 'plate', 'space.mix': 16,
  }),

  p('Pop radio', 'Pop', 'Primer plano, limpia y brillante', {
    'tune.speed': 65, 'tune.scale': 'major', 'tone.character': 'clarity', 'tone.lowcut': 100, 'tone.air': 4.5,
    'dyn.character': 'dense', 'dyn.amount': 48, 'dyn.exciter': 20, 'space.mix': 20,
    'fx.a': 'widener', 'fx.aAmount': 25,
  }),
  p('Balada', 'Pop', 'Cálida con cola larga', {
    'tune.speed': 35, 'tune.scale': 'major', 'tone.character': 'warm', 'dyn.character': 'silk', 'dyn.amount': 38,
    'space.reverb': 'hall', 'space.mix': 34, 'space.time': 3, 'space.bpm': 72, 'space.delayMix': 10,
    'space.division': '1/4', 'space.duck': 60,
  }),
  p('R&B seda', 'Pop', 'Suave, afinado y envolvente', {
    'tune.speed': 55, 'tune.scale': 'minor', 'tone.character': 'natural', 'tone.air': 5,
    'dyn.character': 'silk', 'dyn.amount': 46, 'dyn.tape': 18, 'space.reverb': 'chamber', 'space.mix': 26,
    'fx.a': 'chorus', 'fx.aAmount': 18,
  }),

  p('Rock sucio', 'Banda', 'Saturada y empujada', {
    'tune.speed': 20, 'tone.character': 'vintage', 'dyn.character': 'fet', 'dyn.amount': 62, 'dyn.tape': 35,
    'fx.a': 'tube', 'fx.aAmount': 55, 'space.reverb': 'room', 'space.mix': 18, 'space.delayMix': 12,
  }),
  p('Indie lo-fi', 'Banda', 'Cinta gastada', {
    'tune.speed': 25, 'tone.character': 'vintage', 'tone.highcut': 9000, 'dyn.character': 'warm',
    'fx.a': 'lofi', 'fx.aAmount': 70, 'space.reverb': 'plate', 'space.mix': 24,
  }),

  p('Hyperpop', 'Creativo', 'Aguda, dura y brillante', {
    'tune.speed': 100, 'tune.scale': 'major', 'tune.transpose': 4, 'tune.formant': 3, 'tone.character': 'clarity',
    'tone.air': 7, 'dyn.character': 'fet', 'dyn.amount': 65, 'fx.a': 'chorus', 'fx.aAmount': 35,
    'space.delayMix': 16, 'space.division': '1/16',
  }),
  p('Demonio', 'Creativo', 'Grave y enorme', {
    'tune.speed': 40, 'tune.transpose': -5, 'tune.formant': -4, 'tune.bend': -1, 'tune.bendMix': 45,
    'tone.character': 'warm', 'fx.a': 'distortion', 'fx.aAmount': 22, 'space.reverb': 'darkHall',
    'space.mix': 40, 'space.time': 3.5,
  }),
  p('Ardilla', 'Creativo', 'Voz pequeñita de dibujo', {
    'tune.speed': 50, 'tune.transpose': 9, 'tune.formant': 5, 'space.mix': 8, 'space.delayMix': 0,
  }),
  p('Androide', 'Creativo', 'Metálica y sin emoción', {
    'tune.speed': 100, 'tune.formant': -1, 'fx.a': 'robot', 'fx.aAmount': 70, 'fx.b': 'phaser', 'fx.bAmount': 30,
    'space.reverb': 'plate', 'space.mix': 14,
  }),
  p('Llamada', 'Creativo', 'Como por teléfono', {
    'tune.on': false, 'fx.a': 'phone', 'fx.aAmount': 100, 'fx.aSpace': true, 'space.on': false,
  }),
  p('Coro celestial', 'Creativo', 'Octava arriba y catedral', {
    'tune.speed': 75, 'tune.scale': 'major', 'tune.bend': 1, 'tune.bendMix': 35, 'fx.a': 'ensemble',
    'fx.aAmount': 70, 'space.reverb': 'arena', 'space.mix': 55, 'space.time': 4.5,
  }),
];
