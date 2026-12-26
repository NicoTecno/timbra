// Las seis tarjetas de la cadena vocal.
import { NOTES, SCALES, EQ_CHARACTERS, COMP_CHARACTERS, REVERBS, DIVISIONS, FX_TYPES } from '../params.js';
import { knob, select, toggle, power, make } from './controls.js';

const labels = (obj) => Object.entries(obj).map(([k, v]) => [k, v.label ?? v]);

export function buildModules(container, store) {
  const card = (id, title, color, ...body) => {
    const section = make('section', { className: 'module', id: `mod-${id}` });
    section.style.setProperty('--c', color);
    const head = make('header', {}, make('h2', { textContent: title }));
    head.append(power(store, `${id}.on`, title, section));
    section.append(head, make('div', { className: 'body' }, ...body));
    container.append(section);
  };
  const row = (...c) => make('div', { className: 'row' }, ...c);
  const knobs = (...list) => make('div', { className: 'knobs' }, ...list.map(([k, l]) => knob(store, k, l)));

  card('tune', 'Afinación', '#b6ff5c',
    row(
      select(store, 'tune.key', 'Tono', NOTES.map((n, i) => [i, n])),
      select(store, 'tune.scale', 'Escala', labels(SCALES)),
      select(store, 'tune.mode', 'Modo', [['live', 'Directo'], ['studio', 'Estudio']]),
    ),
    knobs(['tune.speed', 'Dureza'], ['tune.transpose', 'Altura'], ['tune.formant', 'Formante'], ['tune.bendMix', 'Mezcla 8ª']),
    row(select(store, 'tune.bend', 'Voz doblada', [[0, 'Sin doblar'], [1, 'Octava arriba'], [-1, 'Octava abajo']])),
  );

  card('clean', 'Limpieza', '#5ce1ff',
    knobs(['clean.gate', 'Puerta'], ['clean.deess', 'De-esser'], ['clean.focus', 'Foco']),
  );

  card('tone', 'Tono y EQ', '#ffd45c',
    make('canvas', { id: 'eqCurve' }),
    row(select(store, 'tone.character', 'Carácter', labels(EQ_CHARACTERS))),
    knobs(['tone.lowcut', 'Corte grave'], ['tone.low', 'Graves'], ['tone.mid', 'Medios'],
      ['tone.high', 'Agudos'], ['tone.air', 'Aire'], ['tone.highcut', 'Corte agudo']),
  );

  card('dyn', 'Dinámica', '#ff9a5c',
    make('div', { className: 'gr', title: 'Reducción de ganancia' }, make('b', { id: 'gr' })),
    row(select(store, 'dyn.character', 'Compresor', labels(COMP_CHARACTERS))),
    knobs(['dyn.amount', 'Compresión'], ['dyn.glue', 'Cohesión'], ['dyn.tape', 'Cinta'], ['dyn.exciter', 'Brillo']),
  );

  card('space', 'Espacio', '#b18cff',
    row(
      select(store, 'space.reverb', 'Reverb', labels(REVERBS)),
      select(store, 'space.division', 'Eco', Object.keys(DIVISIONS).map((d) => [d, d])),
    ),
    knobs(['space.mix', 'Reverb'], ['space.time', 'Cola'], ['space.tone', 'Color'], ['space.duck', 'Ducking'],
      ['space.delayMix', 'Eco'], ['space.feedback', 'Repetición'], ['space.bpm', 'Tempo']),
  );

  const slot = (id, name) => row(
    select(store, `fx.${id}`, name, labels(FX_TYPES)),
    knob(store, `fx.${id}Amount`, 'Cantidad'),
    toggle(store, `fx.${id}Space`, '+ Espacio'),
  );
  card('fx', 'Efectos', '#ff5c8a', slot('a', 'Efecto 1'), slot('b', 'Efecto 2'));
}
