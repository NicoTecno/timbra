// Ayudante local: convierte frases en español en cambios de parámetros. No usa red ni claves.
import { NOTES, DEFAULTS, clampParam } from './params.js';
import { ARTISTS } from './artists.js';
import { PRESETS } from './presets.js';

export const normalize = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

// [patrón del tema, nombre, [parámetro, paso al subir]...]
const TOPICS = [
  [/brill|aire|agud(?!a)|claridad|nitid/, 'brillo', ['tone.air', 1.5], ['tone.high', 1.5]],
  [/grave|cuerpo|bajos|peso|gorda/, 'cuerpo', ['tone.low', 2]],
  [/medios|presencia|al frente/, 'presencia', ['tone.mid', 2]],
  [/reverb|espacio|sala|ambiente/, 'reverb', ['space.mix', 12]],
  [/\becos?\b|delay|repeti/, 'eco', ['space.delayMix', 10]],
  [/compres|pegada|fuerza|nivelad/, 'compresión', ['dyn.amount', 15]],
  [/autotune|auto tune|afinacion|afinad|tune/, 'dureza del afinador', ['tune.speed', 20]],
  [/de-?esser|sibil|\beses\b/, 'de-esser', ['clean.deess', 15]],
  [/puerta|gate|ruido|respiraci/, 'puerta de ruido', ['clean.gate', 6]],
  [/satur|cinta|suciedad|sucia/, 'saturación', ['dyn.tape', 15]],
  [/volumen|fuerte|alto/, 'volumen', ['out.gain', 3]],
];

// Lo que depende de tu sala, tu equipo o tu canción no lo toca un estilo.
const PERSONAL = ['clean.gate', 'out.gain', 'tune.key', 'tune.scale', 'tune.mode', 'space.bpm'];

function artistStyle(artist) {
  const changes = { ...DEFAULTS, ...artist.params };
  for (const key of PERSONAL) delete changes[key];
  return { changes, style: true, reply: `Listo, estilo ${artist.name} (aproximado: suena a sus efectos, la voz sigue siendo la tuya). ${artist.tip}` };
}

const LESS = /\b(menos|baja\w*|quita\w*|reduce|sin|poco menos|suaviza\w*)\b/;
const OFF = /\b(sin|quita\w*|apaga\w*|desactiva\w*)\b/;

const PHRASES = [
  [/robot/, 'voz robótica', { 'fx.a': 'robot', 'fx.aAmount': 70, 'tune.speed': 100 }],
  [/telefon|radio antigua|walkie/, 'efecto teléfono', { 'fx.a': 'phone', 'fx.aAmount': 100, 'fx.aSpace': true }],
  [/lo-?fi|casete|vinilo/, 'textura lo-fi', { 'fx.a': 'lofi', 'fx.aAmount': 70 }],
  [/distorsion/, 'distorsión', { 'fx.a': 'distortion', 'fx.aAmount': 40 }],
  [/anch|estereo/, 'voz más ancha', { 'fx.b': 'widener', 'fx.bAmount': 60 }],
  [/coro|armoni/, 'coro', { 'fx.b': 'ensemble', 'fx.bAmount': 55 }],
  [/calid|calor|calientit/, 'voz más cálida', { 'tone.character': 'warm', 'dyn.character': 'warm', 'dyn.tape': 22 }],
  [/moderna?\b|actual/, 'sonido moderno', { 'tone.character': 'modern', 'tone.air': 5, 'dyn.character': 'punch' }],
  [/natural|transparente/, 'sonido natural', { 'tune.speed': 25, 'tone.character': 'natural', 'fx.a': 'none', 'fx.b': 'none' }],
  [/(autotune|afina\w*) .*(duro|fuerte|marcado)|trap|t-?pain/, 'afinación dura', { 'tune.on': true, 'tune.speed': 100 }],
  [/(autotune|afina\w*) .*(suave|sutil|natural)/, 'afinación suave', { 'tune.on': true, 'tune.speed': 25 }],
  [/octava (arriba|alta|mas)/, 'octava arriba doblada', { 'tune.bend': 1, 'tune.bendMix': 40 }],
  [/octava (abajo|baja|menos)/, 'octava abajo doblada', { 'tune.bend': -1, 'tune.bendMix': 40 }],
  [/(voz|mas) aguda|como ardilla/, 'voz más aguda', { 'tune.transpose': 4, 'tune.formant': 3 }],
  [/(voz|mas) grave|demonio|monstruo/, 'voz más grave', { 'tune.transpose': -4, 'tune.formant': -3 }],
  [/seca\b|sin espacio/, 'voz seca', { 'space.on': false }],
];

function parseKey(text) {
  const match = text.match(/\b(do|re|mi|fa|sol|la|si)( ?(#|sostenido|bemol|b\b))? ?(mayor|menor)\b/);
  if (!match) return null;
  const [, name, , accidental, mode] = match;
  let key = NOTES.findIndex((n) => normalize(n) === name);
  if (accidental === '#' || accidental === 'sostenido') key += 1;
  else if (accidental) key -= 1;
  key = (key + 12) % 12;
  return {
    say: `tono en ${NOTES[key]} ${mode}`,
    changes: { 'tune.on': true, 'tune.key': key, 'tune.scale': mode === 'mayor' ? 'major' : 'minor' },
  };
}

/** Devuelve { changes, reply } para una petición escrita o dictada. */
export function interpret(input, params) {
  const text = normalize(input);
  const artist = ARTISTS.find((x) => x.match.test(text));
  if (artist) return artistStyle(artist);
  if (/(sonar|suene|suena|estilo) (como|de|a) /.test(text) && !/robot|telefon|ardilla|demonio|monstruo|radio/.test(text)) {
    return { changes: {}, reply: `Ese estilo aún no lo tengo. Puedo hacer: ${ARTISTS.map((x) => x.name).join(', ')}.` };
  }
  const preset = PRESETS.find((p) => text.includes(normalize(p.name)));
  if (preset) return { preset, changes: {}, reply: `Cargado «${preset.name}».` };

  const changes = {};
  const said = [];
  const add = (label, delta) => {
    Object.assign(changes, delta);
    said.push(label);
  };

  // Cada tramo («más brillo pero menos reverb») lleva su propio sentido.
  for (const part of text.split(/,| y | pero |\./)) {
    const key = parseKey(part);
    if (key) { add(key.say, key.changes); continue; }

    const phrase = PHRASES.find(([re]) => re.test(part));
    if (phrase && !(LESS.test(part) && !/sin espacio|seca/.test(part))) { add(phrase[1], phrase[2]); continue; }

    const topic = TOPICS.find(([re]) => re.test(part));
    if (!topic) continue;
    const [, name, ...targets] = topic;
    // «quita ruido» significa subir la puerta, no bajarla.
    const isNoise = name === 'puerta de ruido';
    const down = LESS.test(part) && !(isNoise && /(quita|reduce|sin)\w* .*(ruido|respiraci)/.test(part));
    const strength = /mucho|bastante|muchisim/.test(part) ? 2 : /poco|pelin|ligera/.test(part) ? 0.5 : 1;
    for (const [param, step] of targets) {
      const off = down && OFF.test(part) && ['reverb', 'eco', 'compresión', 'saturación'].includes(name);
      const next = off ? 0 : params[param] + step * strength * (down ? -1 : 1);
      changes[param] = clampParam(param, next);
    }
    if (name === 'reverb' || name === 'eco') changes['space.on'] = true;
    said.push(`${down ? 'menos' : 'más'} ${name}`);
  }

  if (!said.length) {
    return { changes, reply: 'No te entendí. Prueba con «más brillo», «menos reverb», «La menor», «autotune duro», «voz cálida» o el nombre de un preset.' };
  }
  return { changes, reply: `Hecho: ${said.join(', ')}.` };
}

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/** Tonalidad más probable (Krumhansl) a partir de cuánto se cantó cada una de las 12 notas. */
export function detectKey(histogram) {
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const correlate = (a, b) => {
    const ma = mean(a), mb = mean(b);
    let num = 0, da = 0, db = 0;
    a.forEach((v, i) => {
      num += (v - ma) * (b[i] - mb);
      da += (v - ma) ** 2;
      db += (b[i] - mb) ** 2;
    });
    return num / Math.sqrt(da * db || 1);
  };
  let best = { score: -2 };
  for (let key = 0; key < 12; key++) {
    const rotated = histogram.map((_, i) => histogram[(i + key) % 12]);
    for (const [scale, profile] of [['major', MAJOR], ['minor', MINOR]]) {
      const score = correlate(rotated, profile);
      if (score > best.score) best = { key, scale, score };
    }
  }
  return best;
}

/** Calibra puerta, de-esser y tono a partir de unos segundos de escucha. */
export function calibrate({ levels, sibilance, histogram }, params) {
  const sorted = [...levels].sort((a, b) => a - b);
  const at = (q) => sorted[Math.floor(q * (sorted.length - 1))] ?? -100;
  const floor = at(0.1);
  const loud = at(0.9);
  if (loud < -50) return { changes: {}, reply: 'Casi no te oí. Canta o habla unos segundos y vuelve a probar.' };

  const changes = {};
  const notes = [];
  // La puerta va sobre el ruido de sala, pero lejos de la voz.
  if (loud - floor > 15) {
    changes['clean.gate'] = clampParam('clean.gate', Math.max(-65, Math.min(floor + 8, loud - 20)));
    notes.push(`puerta en ${changes['clean.gate']} dB`);
  } else {
    notes.push('puerta sin cambios (no hubo silencios para medir el ruido)');
  }
  changes['clean.on'] = true;
  changes['clean.deess'] = sibilance > 0.25 ? 55 : sibilance > 0.12 ? 40 : 25;
  notes.push(`de-esser al ${changes['clean.deess']}%`);
  changes['out.gain'] = clampParam('out.gain', Math.max(-6, Math.min(9, -12 - loud)));

  const sung = histogram.reduce((s, v) => s + v, 0);
  if (sung > 60 && histogram.filter((v) => v > sung * 0.05).length >= 4) {
    const { key, scale } = detectKey(histogram);
    Object.assign(changes, { 'tune.key': key, 'tune.scale': scale });
    notes.push(`tono probable: ${NOTES[key]} ${scale === 'major' ? 'mayor' : 'menor'}`);
  } else {
    notes.push('tono sin cambios (canta una melodía más variada para detectarlo)');
  }
  return { changes, reply: `Ajustado: ${notes.join('; ')}.` };
}
