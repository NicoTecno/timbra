import { DEFAULTS } from './params.js';
import { PRESETS } from './presets.js';
import { createStore } from './store.js';
import { createAudio } from './audio.js';
import { interpret, calibrate } from './assistant.js';
import { ARTISTS } from './artists.js';
import { buildModules } from './ui/modules.js';
import { createRibbon, drawEq, noteName } from './ui/visuals.js';
import { make } from './ui/controls.js';

const $ = (id) => document.getElementById(id);
const USER_KEY = 'timbra.presets';
const STATE_KEY = 'timbra.state';

const readJson = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};

const saved = readJson(STATE_KEY, {});
const store = createStore({ ...DEFAULTS, ...saved.params });
let userPresets = readJson(USER_KEY, []);
let current = saved.preset ?? 'Estudio limpio';
let meters = null;
let listening = null;

const status = (text, error = false) => {
  $('status').textContent = text;
  $('status').classList.toggle('error', error);
};

buildModules($('modules'), store);
const ribbon = createRibbon($('ribbon'));

const audio = createAudio({
  onMeters(m) {
    meters = m;
    ribbon.push(m);
    if (listening) collect(m);
  },
  onTake({ wet, dry }) {
    for (const [blob, player, link] of [[wet, 'takeWet', 'dlWet'], [dry, 'takeDry', 'dlDry']]) {
      URL.revokeObjectURL($(link).href);
      $(link).href = $(player).src = URL.createObjectURL(blob);
    }
    $('takeDialog').showModal();
  },
  onEnded: () => {},
});

let persist;
store.subscribe((changes) => {
  audio.send({ params: changes });
  clearTimeout(persist);
  persist = setTimeout(() => {
    try { localStorage.setItem(STATE_KEY, JSON.stringify({ params: store.all(), preset: current })); } catch { /* sin almacenamiento */ }
  }, 300);
});

// ---------- Presets ----------
function renderPresets() {
  const query = $('presetSearch').value.toLowerCase();
  const list = $('presetList');
  list.replaceChildren();
  let style = null;
  for (const preset of [...userPresets, ...PRESETS]) {
    if (!`${preset.name} ${preset.style} ${preset.blurb}`.toLowerCase().includes(query)) continue;
    if (preset.style !== style) list.append(make('h3', { textContent: (style = preset.style) }));
    const item = make('button', { className: 'preset' }, preset.name, make('small', { textContent: preset.blurb }));
    item.classList.toggle('active', preset.name === current);
    item.addEventListener('click', () => loadPreset(preset));
    if (preset.user) {
      const del = make('span', { className: 'del', textContent: '✕', title: 'Borrar preset' });
      del.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!confirm(`¿Borrar el preset «${preset.name}»?`)) return;
        userPresets = userPresets.filter((p) => p !== preset);
        localStorage.setItem(USER_KEY, JSON.stringify(userPresets));
        renderPresets();
      });
      item.append(del);
    }
    list.append(item);
  }
}

function loadPreset(preset) {
  current = preset.name;
  // La puerta depende de tu sala, y la salida de tu equipo: se respetan entre presets.
  const keep = { 'clean.gate': store.get('clean.gate'), 'out.gain': store.get('out.gain') };
  store.load({ ...keep, ...preset.params });
  renderPresets();
  status(`Preset «${preset.name}»: ${preset.blurb}.`);
}

$('presetSearch').addEventListener('input', renderPresets);
$('btnSave').addEventListener('click', () => {
  const name = prompt('Nombre del preset:')?.trim();
  if (!name) return;
  const params = Object.fromEntries(Object.entries(store.all()).filter(([k, v]) => v !== DEFAULTS[k]));
  userPresets = [{ name, style: 'Míos', blurb: 'Guardado por ti', params, user: true },
    ...userPresets.filter((p) => p.name !== name)];
  localStorage.setItem(USER_KEY, JSON.stringify(userPresets));
  current = name;
  renderPresets();
});

// ---------- Fuentes ----------
async function start(kind, run, message) {
  try {
    await run();
    audio.send({ params: store.all(), bypass: $('btnBypass').getAttribute('aria-pressed') === 'true' });
    for (const id of ['btnMic', 'btnDemo']) $(id).classList.toggle('primary', id === kind);
    $('btnStop').disabled = $('btnRecord').disabled = false;
    status(message);
    listDevices();
  } catch (error) {
    const denied = error.name === 'NotAllowedError';
    status(denied ? 'El navegador bloqueó el micrófono. Permítelo desde el icono junto a la dirección.' : `No se pudo abrir el audio: ${error.message}`, true);
  }
}

$('btnMic').addEventListener('click', () => start('btnMic', () => audio.useMic($('inputDevice').value),
  'Micrófono en vivo. Usa auriculares para evitar acoples.'));
$('btnDemo').addEventListener('click', () => start('btnDemo', () => audio.useDemo(),
  'Voz de prueba sintética, desafinada a propósito. Compara con el botón A/B.'));
$('file').addEventListener('change', (e) => {
  const [file] = e.target.files;
  if (file) start(null, () => audio.useFile(file), `Reproduciendo «${file.name}» en bucle.`);
  e.target.value = '';
});
$('inputDevice').addEventListener('change', () => { if (audio.active) $('btnMic').click(); });
$('outputDevice').addEventListener('change', (e) => audio.setOutput(e.target.value)
  .catch((error) => status(`No se pudo cambiar la salida: ${error.message}`, true)));

$('btnStop').addEventListener('click', () => {
  if ($('btnRecord').classList.contains('active')) $('btnRecord').click();
  audio.stop();
  $('btnStop').disabled = $('btnRecord').disabled = true;
  status('Audio detenido.');
});

async function listDevices() {
  const devices = await navigator.mediaDevices?.enumerateDevices() ?? [];
  for (const [id, kind] of [['inputDevice', 'audioinput'], ['outputDevice', 'audiooutput']]) {
    const input = $(id);
    const value = input.value;
    input.replaceChildren(new Option('Predeterminada', ''));
    devices.filter((d) => d.kind === kind && d.deviceId && !['default', 'communications'].includes(d.deviceId))
      .forEach((d, i) => input.add(new Option(d.label || `Dispositivo ${i + 1}`, d.deviceId)));
    input.value = value;
  }
}

$('btnBypass').addEventListener('click', () => {
  const on = $('btnBypass').getAttribute('aria-pressed') !== 'true';
  $('btnBypass').setAttribute('aria-pressed', on);
  audio.send({ bypass: on });
  status(on ? 'Escuchando la voz original.' : 'Escuchando la voz procesada.');
});

$('btnRecord').addEventListener('click', () => {
  const on = $('btnRecord').classList.toggle('active');
  $('btnRecord').textContent = on ? '■ Terminar' : '● Grabar';
  audio.record(on);
});

document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'b' && !e.target.closest('input, select, dialog') && !e.ctrlKey && !e.metaKey) $('btnBypass').click();
});

// ---------- Ayudante ----------
function say(text, mine = false) {
  const chat = $('chat');
  chat.append(make('div', { className: mine ? 'msg me' : 'msg', textContent: text }));
  chat.scrollTop = chat.scrollHeight;
}

function applyChanges(label, changes) {
  const undo = store.transaction(changes);
  if (!undo) return;
  const button = make('button', { textContent: 'Deshacer' });
  const item = make('li', {}, make('span', { textContent: label }), button);
  button.addEventListener('click', () => { undo(); item.remove(); });
  $('history').prepend(item);
}

function request(text) {
  say(text, true);
  const { changes, reply, preset, style } = interpret(text, store.all());
  if (preset) loadPreset(preset);
  else applyChanges(text, changes);
  // Un estilo reemplaza al preset: se quita el marcado de la lista.
  if (style) {
    current = '';
    renderPresets();
  }
  say(reply);
}

$('chatForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('prompt').value.trim();
  $('prompt').value = '';
  if (text) request(text);
});

for (const { name } of ARTISTS) {
  const button = make('button', { className: 'btn', textContent: name });
  button.addEventListener('click', () => request(`Quiero sonar como ${name}`));
  $('artists').append(button);
}

const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!Speech) $('btnTalk').disabled = true;
$('btnTalk').addEventListener('click', () => {
  const recognition = new Speech();
  recognition.lang = 'es-ES';
  recognition.onresult = (e) => request(e.results[0][0].transcript);
  recognition.onerror = (e) => say(`No pude usar el dictado (${e.error}). Escribe la petición.`);
  recognition.onend = () => $('btnTalk').classList.remove('active');
  $('btnTalk').classList.add('active');
  recognition.start();
});

function collect(m) {
  const data = new Uint8Array(listening.analyser.frequencyBinCount);
  listening.analyser.getByteFrequencyData(data);
  listening.levels.push(20 * Math.log10(m.peakIn + 1e-5));
  if (m.midi !== null) {
    listening.histogram[((Math.round(m.midi) % 12) + 12) % 12]++;
  }
  // Proporción de energía en la zona de las eses dentro de los tramos con señal.
  if (m.peakIn > 0.03) {
    const hz = audio.sampleRate / 2 / data.length;
    let high = 0, total = 0;
    data.forEach((v, i) => {
      const power = v * v;
      total += power;
      if (i * hz > 4500 && i * hz < 9000) high += power;
    });
    if (total) listening.sibilance.push(high / total);
  }
}

$('btnAnalyse').addEventListener('click', () => {
  if (!audio.active) return say('Primero activa el micrófono, la voz de prueba o carga un audio.');
  if (listening) return;
  listening = { analyser: audio.analyser, levels: [], sibilance: [], histogram: new Array(12).fill(0) };
  $('orb').classList.add('busy');
  $('btnAnalyse').disabled = true;
  say('Escuchando 8 segundos: canta, y deja alguna pausa en silencio.');
  setTimeout(() => {
    const data = listening;
    listening = null;
    data.sibilance = data.sibilance.reduce((s, v) => s + v, 0) / (data.sibilance.length || 1);
    const { changes, reply } = calibrate(data, store.all());
    applyChanges('Ajuste a mi voz', changes);
    say(reply);
    $('orb').classList.remove('busy');
    $('btnAnalyse').disabled = false;
  }, 8000);
});

// ---------- Dibujo ----------
const spectrum = new Uint8Array(1024);
function frame() {
  requestAnimationFrame(frame);
  ribbon.draw();
  drawEq($('eqCurve'), store.all(), audio.analyser, audio.sampleRate, spectrum);
  const live = audio.active && meters;
  const level = (peak) => `${Math.max(0, Math.min(100, ((20 * Math.log10(peak + 1e-5) + 60) / 60) * 100))}%`;
  $('meterIn').style.height = live ? level(meters.peakIn) : '0%';
  $('meterOut').style.height = live ? level(meters.peakOut) : '0%';
  $('gr').style.width = live ? `${Math.min(100, meters.reduction * 6)}%` : '0%';
  $('orb').style.setProperty('--level', live ? 1 + Math.min(0.35, meters.peakOut * 0.6) : 1);
  if (live && meters.midi !== null) {
    const note = Math.round(meters.output);
    const off = Math.round((meters.midi - Math.round(meters.midi)) * 100);
    $('note').textContent = noteName(note);
    $('cents').textContent = `entraste ${off > 0 ? '+' : ''}${off} cents`;
  } else {
    $('note').textContent = '··';
    $('cents').textContent = 'en silencio';
  }
  $('latency').textContent = live ? `latencia del afinador ${Math.round((meters.latency / audio.sampleRate) * 1000)} ms` : '';
}

renderPresets();
say('¡Hola! Pulsa «Micrófono», elige un artista y canta. No hace falta saber de música, y todo se puede deshacer.');
requestAnimationFrame(frame);
