// Perillas, selectores e interruptores ligados al estado.
import { RANGES, clampParam } from '../params.js';

const NS = 'http://www.w3.org/2000/svg';
const point = (angle, r) => {
  const a = ((angle - 90) * Math.PI) / 180;
  return [25 + r * Math.cos(a), 25 + r * Math.sin(a)];
};
const arc = (from, to) => {
  const [x0, y0] = point(from, 20);
  const [x1, y1] = point(to, 20);
  return `M${x0} ${y0}A20 20 0 ${to - from > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};

const format = (value, unit) => {
  if (unit === 'Hz') return value >= 1000 ? `${(value / 1000).toFixed(1)} kHz` : `${value} Hz`;
  const sign = (unit === 'st' || unit === 'dB') && value > 0 ? '+' : '';
  return `${sign}${value}${unit === '%' ? '%' : ` ${unit}`}`;
};

export function knob(store, key, label) {
  const [min, max, step, unit] = RANGES[key];
  const el = document.createElement('div');
  el.className = 'knob';
  el.tabIndex = 0;
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', label);
  el.setAttribute('aria-valuemin', min);
  el.setAttribute('aria-valuemax', max);
  el.innerHTML = `<svg viewBox="0 0 50 50"><path class="track" d="${arc(-135, 135)}"/><path class="value"/>
    <circle class="cap" cx="25" cy="25" r="14"/><line class="needle"/></svg><label>${label}</label><output></output>`;
  const value = el.querySelector('.value');
  const needle = el.querySelector('.needle');
  const output = el.querySelector('output');

  const paint = () => {
    const v = store.get(key);
    const angle = -135 + (270 * (v - min)) / (max - min);
    value.setAttribute('d', angle > -134 ? arc(-135, angle) : '');
    const [x0, y0] = point(angle, 5);
    const [x1, y1] = point(angle, 13);
    for (const [name, n] of [['x1', x0], ['y1', y0], ['x2', x1], ['y2', y1]]) needle.setAttribute(name, n);
    output.textContent = format(v, unit);
    el.setAttribute('aria-valuenow', v);
    el.setAttribute('aria-valuetext', output.textContent);
  };

  const set = (v) => store.set({ [key]: clampParam(key, v) });

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    el.focus();
    el.setPointerCapture(e.pointerId);
    const startY = e.clientY;
    const start = store.get(key);
    const move = (ev) => set(start + ((startY - ev.clientY) / (ev.shiftKey ? 800 : 160)) * (max - min));
    el.addEventListener('pointermove', move);
    el.addEventListener('lostpointercapture', () => el.removeEventListener('pointermove', move), { once: true });
  });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    set(store.get(key) - Math.sign(e.deltaY) * Math.max(step, (max - min) / 50));
  }, { passive: false });
  el.addEventListener('keydown', (e) => {
    const dir = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    set(store.get(key) + dir * Math.max(step, (max - min) / 100));
  });
  el.addEventListener('dblclick', () => store.reset(key));

  store.watch(key, (flash) => {
    paint();
    if (flash) {
      el.classList.remove('flash');
      void el.offsetWidth;
      el.classList.add('flash');
    }
  });
  paint();
  return el;
}

/** `options` es una lista de [valor, texto]. */
export function select(store, key, label, options) {
  const el = document.createElement('label');
  el.className = 'field';
  el.textContent = label;
  const input = document.createElement('select');
  for (const [value, text] of options) input.add(new Option(text, value));
  const numeric = typeof options[0][0] === 'number';
  input.addEventListener('change', () => store.set({ [key]: numeric ? Number(input.value) : input.value }));
  const paint = () => { input.value = store.get(key); };
  store.watch(key, paint);
  paint();
  el.append(input);
  return el;
}

export function toggle(store, key, label) {
  const el = document.createElement('button');
  el.className = 'btn toggle';
  el.textContent = label;
  const paint = () => el.setAttribute('aria-pressed', store.get(key));
  el.addEventListener('click', () => store.set({ [key]: !store.get(key) }));
  store.watch(key, paint);
  paint();
  return el;
}

export function power(store, key, name, moduleEl) {
  const el = document.createElement('button');
  el.className = 'switch';
  el.setAttribute('role', 'switch');
  el.setAttribute('aria-label', `Activar ${name}`);
  const paint = () => {
    el.setAttribute('aria-checked', store.get(key));
    moduleEl.classList.toggle('off', !store.get(key));
  };
  el.addEventListener('click', () => store.set({ [key]: !store.get(key) }));
  store.watch(key, paint);
  paint();
  return el;
}

export const make = (tag, props = {}, ...children) => {
  const el = Object.assign(document.createElementNS(tag === 'svg' ? NS : 'http://www.w3.org/1999/xhtml', tag), props);
  el.append(...children);
  return el;
};
