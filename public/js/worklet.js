// Puente entre el motor y el hilo de audio del navegador.
import { Engine } from './dsp/engine.js';

class TimbraProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.engine = new Engine(sampleRate);
    this.bypass = false;
    this.recording = false;
    this.chunk = null;
    this.blocks = 0;
    this.peakIn = 0;
    this.peakOut = 0;
    this.frame = [0, 0];
    this.port.onmessage = ({ data }) => {
      if (data.params) this.engine.setParams(data.params);
      if ('bypass' in data) this.bypass = data.bypass;
      if ('recording' in data) {
        if (!data.recording) this.flush(true);
        this.recording = data.recording;
      }
    };
  }

  flush(last = false) {
    if (this.chunk && this.chunk.n) {
      const { dry, left, right, n } = this.chunk;
      this.port.postMessage({ audio: { dry: dry.slice(0, n), left: left.slice(0, n), right: right.slice(0, n) } });
    }
    this.chunk = null;
    if (last) this.port.postMessage({ recorded: true });
  }

  process(inputs, outputs) {
    const channels = inputs[0];
    const [left, right = left] = outputs[0];
    for (let i = 0; i < left.length; i++) {
      let x = 0;
      if (channels.length) {
        for (const c of channels) x += c[i];
        x /= channels.length;
      }
      this.engine.processSample(x, this.frame);
      left[i] = this.bypass ? x : this.frame[0];
      right[i] = this.bypass ? x : this.frame[1];
      this.peakIn = Math.max(this.peakIn, Math.abs(x));
      this.peakOut = Math.max(this.peakOut, Math.abs(left[i]), Math.abs(right[i]));

      if (this.recording) {
        this.chunk ||= { dry: new Float32Array(8192), left: new Float32Array(8192), right: new Float32Array(8192), n: 0 };
        this.chunk.dry[this.chunk.n] = x;
        this.chunk.left[this.chunk.n] = left[i];
        this.chunk.right[this.chunk.n] = right[i];
        if (++this.chunk.n === 8192) this.flush();
      }
    }
    if (++this.blocks >= 8) {
      this.port.postMessage({
        meters: { ...this.engine.meters(), peakIn: this.peakIn, peakOut: this.peakOut, latency: this.engine.latencySamples },
      });
      this.blocks = 0;
      this.peakIn = this.peakOut = 0;
    }
    return true;
  }
}

registerProcessor('timbra', TimbraProcessor);
