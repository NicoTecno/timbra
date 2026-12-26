// Fuentes de audio (micrófono, archivo, voz de prueba), procesador y grabación.

export function createAudio({ onMeters, onTake, onEnded }) {
  let ctx = null;
  let node = null;
  let source = null;
  let stream = null;
  let analyser = null;
  let chunks = [];
  let starting = null;

  async function init() {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    await ctx.audioWorklet.addModule(new URL('./worklet.js', import.meta.url));
    node = new AudioWorkletNode(ctx, 'timbra', { outputChannelCount: [2] });
    analyser = new AnalyserNode(ctx, { fftSize: 2048, smoothingTimeConstant: 0.75 });
    node.connect(analyser);
    analyser.connect(ctx.destination);
    node.port.onmessage = ({ data }) => {
      if (data.meters) onMeters(data.meters);
      if (data.audio) chunks.push(data.audio);
      if (data.recorded) finishTake();
    };
  }

  async function ensure() {
    starting ||= init();
    await starting;
    await ctx.resume();
  }

  function disconnect() {
    if (source) {
      source.onended = null;
      source.stop?.();
      source.disconnect();
    }
    stream?.getTracks().forEach((t) => t.stop());
    source = stream = null;
  }

  function connect(next) {
    source = next;
    source.connect(node);
  }

  function finishTake() {
    const join = (field) => {
      const all = new Float32Array(chunks.reduce((n, c) => n + c[field].length, 0));
      let at = 0;
      for (const c of chunks) { all.set(c[field], at); at += c[field].length; }
      return all;
    };
    if (chunks.length) {
      onTake({ wet: wav([join('left'), join('right')], ctx.sampleRate), dry: wav([join('dry')], ctx.sampleRate) });
    }
    chunks = [];
  }

  return {
    get sampleRate() { return ctx?.sampleRate ?? 48000; },
    get analyser() { return analyser; },
    get active() { return source !== null; },
    send: (message) => node?.port.postMessage(message),
    ensure,

    async useMic(deviceId) {
      await ensure();
      disconnect();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1,
        },
      });
      connect(ctx.createMediaStreamSource(stream));
    },

    async useFile(file) {
      await ensure();
      const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
      disconnect();
      const player = new AudioBufferSourceNode(ctx, { buffer, loop: true });
      connect(player);
      player.start();
    },

    async useDemo() {
      await ensure();
      disconnect();
      const player = new AudioBufferSourceNode(ctx, { buffer: demoVoice(ctx), loop: true });
      connect(player);
      player.onended = onEnded;
      player.start();
    },

    stop: disconnect,

    setOutput: async (id) => { await ensure(); await ctx.setSinkId?.(id); },

    record(on) {
      if (on) chunks = [];
      node?.port.postMessage({ recording: on });
    },
  };
}

/** Voz sintética que canta una frase en La menor, algo desafinada a propósito. */
function demoVoice(ctx) {
  const sr = ctx.sampleRate;
  // [nota MIDI (0 = silencio), segundos, desafinación en semitonos, vocal]
  const phrase = [
    [57, 0.55, 0.3, 'a'], [60, 0.45, -0.35, 'e'], [64, 0.7, 0.4, 'a'], [62, 0.4, -0.25, 'o'],
    [60, 0.4, 0.35, 'o'], [59, 0.4, -0.4, 'i'], [57, 0.9, 0.2, 'a'], [0, 0.5, 0, 'a'],
    [64, 0.45, -0.3, 'e'], [65, 0.35, 0.35, 'e'], [64, 0.45, 0.25, 'i'], [60, 0.55, -0.35, 'o'],
    [62, 0.4, 0.3, 'a'], [57, 1.1, -0.3, 'a'], [0, 0.8, 0, 'a'],
  ];
  const vowels = {
    a: [800, 1150, 2900], e: [450, 1900, 2600], i: [300, 2250, 3000], o: [480, 850, 2800],
  };
  const total = phrase.reduce((s, [, d]) => s + d, 0);
  const buffer = ctx.createBuffer(1, Math.ceil(total * sr), sr);
  const out = buffer.getChannelData(0);
  const resonators = [0, 1, 2].map(() => ({ y1: 0, y2: 0 }));
  let at = 0;
  let phase = 0;
  let freq = 220;
  for (const [midi, seconds, off, vowel] of phrase) {
    const length = Math.floor(seconds * sr);
    const target = midi ? 440 * 2 ** ((midi + off - 69) / 12) : freq;
    for (let i = 0; i < length && at < out.length; i++, at++) {
      const t = i / sr;
      freq += (target - freq) * 0.0015;
      const vibrato = 1 + 0.008 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t * 3);
      phase = (phase + (freq * vibrato) / sr) % 1;
      const env = midi ? Math.min(1, t / 0.04, (seconds - t) / 0.06) : 0;
      const glottal = (phase < 0.6 ? Math.sin((Math.PI * phase) / 0.6) ** 2 : 0) + (Math.random() - 0.5) * 0.01;
      let s = 0;
      vowels[vowel].forEach((f, k) => {
        const r = Math.exp((-Math.PI * (80 + k * 40)) / sr);
        const res = resonators[k];
        const y = (1 - r) * glottal + 2 * r * Math.cos((2 * Math.PI * f) / sr) * res.y1 - r * r * res.y2;
        res.y2 = res.y1;
        res.y1 = y;
        s += y * [1, 0.6, 0.3][k];
      });
      out[at] = s * env + (Math.random() - 0.5) * 0.0008;
    }
  }
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < out.length; i++) out[i] *= 0.4 / peak;
  return buffer;
}

function wav(channels, sampleRate) {
  const frames = channels[0].length;
  const bytes = frames * channels.length * 2;
  const view = new DataView(new ArrayBuffer(44 + bytes));
  const text = (at, s) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels.length, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels.length * 2, true);
  view.setUint16(32, channels.length * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, bytes, true);
  let at = 44;
  for (let i = 0; i < frames; i++) {
    for (const channel of channels) {
      view.setInt16(at, Math.max(-1, Math.min(1, channel[i])) * 32767, true);
      at += 2;
    }
  }
  return new Blob([view], { type: 'audio/wav' });
}
