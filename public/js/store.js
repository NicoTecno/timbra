// Estado de los parámetros con historial de cambios reversibles.
import { DEFAULTS } from './params.js';

export function createStore(initial = DEFAULTS) {
  let state = { ...initial };
  let base = { ...initial };
  const watchers = new Map();
  const listeners = new Set();

  const apply = (changes, flash = false) => {
    const changed = Object.keys(changes).filter((k) => k in DEFAULTS && state[k] !== changes[k]);
    if (!changed.length) return [];
    for (const k of changed) state[k] = changes[k];
    for (const k of changed) for (const fn of watchers.get(k) || []) fn(flash);
    for (const fn of listeners) fn(Object.fromEntries(changed.map((k) => [k, state[k]])));
    return changed;
  };

  return {
    get: (key) => state[key],
    all: () => ({ ...state }),
    set: (changes) => apply(changes),
    reset: (key) => apply({ [key]: base[key] }),
    load(preset) {
      base = { ...DEFAULTS, ...preset };
      apply(base);
    },
    /** Aplica un cambio y devuelve una función que lo deshace, o null si no cambió nada. */
    transaction(changes) {
      const before = { ...state };
      const changed = apply(changes, true);
      if (!changed.length) return null;
      const after = { ...state };
      // Solo revierte lo que no se haya tocado después.
      return () => apply(
        Object.fromEntries(changed.filter((k) => state[k] === after[k]).map((k) => [k, before[k]])),
        true,
      );
    },
    watch(key, fn) {
      if (!watchers.has(key)) watchers.set(key, []);
      watchers.get(key).push(fn);
    },
    subscribe: (fn) => listeners.add(fn),
  };
}
