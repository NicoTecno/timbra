// Cinta de tono, curva de EQ con espectro y medidores.
import { NOTES } from '../params.js';
import { eqCoefficients } from '../dsp/engine.js';
import { responseDb } from '../dsp/filters.js';

function fit(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  const g = canvas.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

export const noteName = (midi) => `${NOTES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

export function createRibbon(canvas) {
  const history = [];
  const LENGTH = 320;
  let centre = 60;

  return {
    push(meters) {
      const midi = meters?.midi ?? null;
      history.push(midi === null ? null : { raw: midi, fixed: meters.output });
      if (history.length > LENGTH) history.shift();
      if (midi !== null) centre += ((midi + meters.output) / 2 - centre) * 0.04;
    },

    draw() {
      const { g, w, h } = fit(canvas);
      const span = 24;
      const y = (m) => h / 2 - ((m - centre) / span) * h;
      g.font = '10px system-ui';
      for (let m = Math.floor(centre - span / 2); m <= centre + span / 2; m++) {
        const natural = !NOTES[((m % 12) + 12) % 12].includes('#');
        g.fillStyle = natural ? '#ffffff0a' : '#00000000';
        g.fillRect(0, y(m) - h / span / 2, w, h / span - 1);
        if (natural) {
          g.fillStyle = '#9a91b8';
          g.fillText(noteName(m), 8, y(m) + 3);
        }
      }
      const trace = (field, color, width) => {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineJoin = g.lineCap = 'round';
        g.shadowColor = color;
        g.shadowBlur = 12;
        g.beginPath();
        let drawing = false;
        history.forEach((point, i) => {
          if (!point) { drawing = false; return; }
          const x = 44 + ((LENGTH - history.length + i) / LENGTH) * (w - 54);
          if (drawing) g.lineTo(x, y(point[field]));
          else g.moveTo(x, y(point[field]));
          drawing = true;
        });
        g.stroke();
        g.shadowBlur = 0;
      };
      trace('raw', '#ff5c8a', 1.5);
      trace('fixed', '#b6ff5c', 3);
    },
  };
}

export function drawEq(canvas, params, analyser, sampleRate, spectrum) {
  const { g, w, h } = fit(canvas);
  const x = (f) => (Math.log(f / 30) / Math.log(20000 / 30)) * w;
  const freq = (px) => 30 * Math.pow(20000 / 30, px / w);

  if (analyser) {
    analyser.getByteFrequencyData(spectrum);
    g.fillStyle = '#5ce1ff33';
    for (let px = 0; px < w; px += 3) {
      const bin = Math.min(spectrum.length - 1, Math.round((freq(px) / (sampleRate / 2)) * spectrum.length));
      const height = (spectrum[bin] / 255) * h;
      g.fillRect(px, h - height, 2, height);
    }
  }

  const on = params['tone.on'];
  const chain = eqCoefficients(params, sampleRate);
  g.strokeStyle = on ? '#ffd45c' : '#ffd45c55';
  g.lineWidth = 2;
  g.beginPath();
  for (let px = 0; px <= w; px += 2) {
    const db = on ? responseDb(chain, freq(px), sampleRate) : 0;
    const py = h / 2 - (db / 18) * (h / 2);
    if (px) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.stroke();
  g.fillStyle = '#9a91b8';
  g.font = '9px system-ui';
  for (const [f, t] of [[100, '100'], [1000, '1k'], [10000, '10k']]) g.fillText(t, x(f), h - 3);
}
