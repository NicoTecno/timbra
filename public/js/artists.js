// Recetas aproximadas "al estilo de". Cambian efectos y afinación, no la voz de quien canta.
// Son ajustes propios a oído de género; no salen de las sesiones de ningún artista.

export const ARTISTS = [
  {
    name: 'Travis Scott', match: /travis/,
    tip: 'Canta o rapea alargando las notas, casi tarareando.',
    params: {
      'tune.speed': 100, 'tone.character': 'modern', 'tone.lowcut': 100, 'tone.highcut': 15000, 'tone.air': 4,
      'dyn.character': 'dense', 'dyn.amount': 60, 'dyn.tape': 25,
      'space.reverb': 'darkHall', 'space.mix': 34, 'space.time': 2.8, 'space.delayMix': 24, 'space.division': '1/4',
      'space.feedback': 42, 'space.duck': 60, 'fx.a': 'widener', 'fx.aAmount': 45,
    },
  },
  {
    name: 'Bad Bunny', match: /bad bunny|benito/,
    tip: 'Habla-canta relajado y con la voz baja.',
    params: {
      'tune.speed': 85, 'tone.character': 'warm', 'tone.air': 4, 'dyn.character': 'punch', 'dyn.amount': 52,
      'space.reverb': 'plate', 'space.mix': 16, 'space.delayMix': 14,
    },
  },
  {
    name: 'The Weeknd', match: /weeknd/,
    tip: 'Canta suave y agudo, sin forzar.',
    params: {
      'tune.speed': 60, 'tone.character': 'clarity', 'tone.air': 6, 'dyn.character': 'silk', 'dyn.amount': 50,
      'space.reverb': 'hall', 'space.mix': 36, 'space.time': 2.6, 'space.delayMix': 16, 'fx.a': 'chorus', 'fx.aAmount': 22,
    },
  },
  {
    name: 'Billie Eilish', match: /billie/,
    tip: 'Susurra muy cerca del micrófono.',
    params: {
      'tune.speed': 25, 'clean.deess': 55, 'tone.character': 'warm', 'tone.air': 6.5, 'dyn.character': 'dense',
      'dyn.amount': 65, 'space.reverb': 'ambience', 'space.mix': 16, 'space.delayMix': 0, 'fx.a': 'widener', 'fx.aAmount': 35,
    },
  },
  {
    name: 'T-Pain', match: /t ?-? ?pain/,
    tip: 'Mueve la voz entre notas: ahí se nota el efecto robótico.',
    params: {
      'tune.speed': 100, 'tone.character': 'clarity', 'tone.air': 4.5, 'dyn.character': 'punch', 'dyn.amount': 55,
      'space.mix': 18, 'space.delayMix': 8,
    },
  },
];
