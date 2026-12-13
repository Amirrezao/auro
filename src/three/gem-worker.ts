/* Builds what the 3D stone needs off the main thread: the light panoramas (sharp and softened, as half floats ready for
   the graphics card) and the cut solids. Each takes tens to hundreds of milliseconds of plain arithmetic; done here, the
   page keeps answering taps and scrolls meanwhile. Results go back as transferred buffers, never copied. */
import { solid, type CutName } from './cuts';
import { toHalfArray } from './half';
import { soften, studio, type LightName } from './studio';

export type Job =
  | { id: number; kind: 'light'; name: LightName; width: number; soft: number }
  | { id: number; kind: 'cut'; name: CutName; pav: number };

self.onmessage = (e: MessageEvent<Job>) => {
  const job = e.data;
  if (job.kind === 'light') {
    const s = studio(job.name, job.width);
    const sharp = toHalfArray(s.data);
    const blur = toHalfArray(soften(s, job.soft).data);
    (self as unknown as Worker).postMessage({ id: job.id, sharp, blur }, [sharp.buffer, blur.buffer]);
  } else {
    const c = solid(job.name, undefined, job.pav);
    (self as unknown as Worker).postMessage({ id: job.id, solid: c }, [
      c.position.buffer,
      c.normal.buffer,
      c.face.buffer,
    ]);
  }
};
