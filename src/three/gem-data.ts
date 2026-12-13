/* Asks the worker (gem-worker.ts) for panoramas and cuts, and keeps what it gets. If workers are unavailable or the
   worker fails, the same functions run here instead: slower to start, never broken. */
import { solid, type CutName, type CutSolid } from './cuts';
import { toHalfArray } from './half';
import { soften, studio, type LightName } from './studio';
import type { Job } from './gem-worker';

export interface LightData {
  sharp: Uint16Array;
  blur: Uint16Array;
}

let worker: Worker | null | undefined;
let next = 1;
const waiting = new Map<number, (r: any) => void>();

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./gem-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = e => {
      const done = waiting.get(e.data.id);
      waiting.delete(e.data.id);
      done?.(e.data);
    };
    worker.onerror = () => {
      /* answer everything still waiting on the main thread, and stop using the worker */
      worker = null;
      for (const [, done] of waiting) done(null);
      waiting.clear();
    };
  } catch {
    worker = null;
  }
  return worker;
}

type JobBody = Job extends infer J ? (J extends Job ? Omit<J, 'id'> : never) : never;
const ask = <T>(job: JobBody): Promise<T | null> => {
  const w = getWorker();
  if (!w) return Promise.resolve(null);
  const id = next++;
  return new Promise(res => {
    waiting.set(id, res);
    w.postMessage({ ...job, id });
  });
};

/** where the last answers came from, for the tests */
export const source = { light: '', cut: '' };

const lights = new Map<string, Promise<LightData>>();
export function light(name: LightName, width: number, soft: number): Promise<LightData> {
  const key = `${name}:${width}:${soft}`;
  let p = lights.get(key);
  if (!p) {
    p = ask<LightData>({ kind: 'light', name, width, soft }).then(r => {
      source.light = r ? 'worker' : 'page';
      if (r) return { sharp: r.sharp, blur: r.blur };
      const s = studio(name, width);
      return { sharp: toHalfArray(s.data), blur: toHalfArray(soften(s, soft).data) };
    });
    lights.set(key, p);
  }
  return p;
}

const cuts = new Map<string, Promise<CutSolid>>();
export function cut(name: CutName, pav: number): Promise<CutSolid> {
  const key = `${name}:${pav}`;
  let p = cuts.get(key);
  if (!p) {
    p = ask<{ solid: CutSolid }>({ kind: 'cut', name, pav }).then(r => {
      source.cut = r ? 'worker' : 'page';
      return r ? r.solid : solid(name, undefined, pav);
    });
    cuts.set(key, p);
  }
  return p;
}
