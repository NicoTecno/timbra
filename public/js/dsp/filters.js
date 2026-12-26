// Filtros biquad (fórmulas RBJ). Compartidos por el motor y la curva de EQ en pantalla.

export function coefficients(type, freq, sampleRate, q = 0.707, gainDb = 0) {
  const w = (2 * Math.PI * Math.min(freq, sampleRate * 0.45)) / sampleRate;
  const cos = Math.cos(w);
  const sin = Math.sin(w);
  const alpha = sin / (2 * q);
  const A = Math.pow(10, gainDb / 40);
  let b0, b1, b2, a0, a1, a2;
  switch (type) {
    case 'lowpass':
      b1 = 1 - cos; b0 = b2 = b1 / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
      break;
    case 'highpass':
      b1 = -(1 + cos); b0 = b2 = (1 + cos) / 2;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
      break;
    case 'bandpass':
      b0 = alpha; b1 = 0; b2 = -alpha;
      a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
      break;
    case 'peaking':
      b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A;
      a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
      break;
    case 'lowshelf':
    case 'highshelf': {
      const s = type === 'lowshelf' ? 1 : -1;
      const k = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 - s * (A - 1) * cos + k);
      b1 = s * 2 * A * (A - 1 - s * (A + 1) * cos);
      b2 = A * (A + 1 - s * (A - 1) * cos - k);
      a0 = A + 1 + s * (A - 1) * cos + k;
      a1 = s * -2 * (A - 1 + s * (A + 1) * cos);
      a2 = A + 1 + s * (A - 1) * cos - k;
      break;
    }
    default:
      throw new Error(`Filtro desconocido: ${type}`);
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}

export class Biquad {
  constructor(sampleRate) {
    this.sr = sampleRate;
    this.c = [1, 0, 0, 0, 0];
    this.z1 = 0;
    this.z2 = 0;
  }

  set(type, freq, q, gainDb) {
    this.c = coefficients(type, freq, this.sr, q, gainDb);
    return this;
  }

  run(x) {
    const c = this.c;
    const y = c[0] * x + this.z1;
    this.z1 = c[1] * x - c[3] * y + this.z2;
    this.z2 = c[2] * x - c[4] * y;
    return y;
  }
}

/** Ganancia en dB de una cadena de coeficientes a una frecuencia dada. */
export function responseDb(chain, freq, sampleRate) {
  const w = (2 * Math.PI * freq) / sampleRate;
  const c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  let db = 0;
  for (const [b0, b1, b2, a1, a2] of chain) {
    const num = Math.hypot(b0 + b1 * c1 + b2 * c2, b1 * s1 + b2 * s2);
    const den = Math.hypot(1 + a1 * c1 + a2 * c2, a1 * s1 + a2 * s2);
    db += 20 * Math.log10(num / den + 1e-9);
  }
  return db;
}
