/* How big a stone of a given weight is, face up, in millimetres. A carat is a weight (0.2 g), so a lighter material
   makes a bigger stone: the volume is the weight over the specific gravity. The outlines below are the cut shapes the
   3D stone is built from (src/three/cuts.ts), measured at the scale where a one-carat round diamond is 6.5 mm across;
   tests/flows/gem.ts checks they still match the geometry. Kept as numbers here so the page does not need the
   geometry code. */
import type { Cut } from '../types';

/** length and width of each outline, in units where the round is 2 × 2 */
export const OUTLINE: Record<Cut, [number, number]> = {
  round: [2, 2],
  oval: [2.3386, 1.7338],
  cushion: [1.9332, 1.85],
  emerald: [2.1667, 1.5073],
  pear: [2.5441, 1.8621],
};

/** specific gravity of the stones the shop sets */
export const SG: Record<string, number> = {
  diamond: 3.52,
  sapphire: 4.0,
  ruby: 4.0,
  emerald: 2.72,
  amethyst: 2.65,
  morganite: 2.8,
};

/** "8.1 × 6.0 mm", or "6.5 mm" for a round; null when the stone is not one the shop knows */
export function mmOf(cut: Cut, stone: string, ct: number): string | null {
  const sg = SG[stone];
  if (!sg) return null;
  /* 3.25 mm per unit: half of a one-carat round diamond's 6.5 mm */
  const k = 3.25 * Math.cbrt((ct * SG.diamond) / sg);
  const [l, w] = OUTLINE[cut].map(v => v * k);
  return cut === 'round' ? `${l.toFixed(1)} mm` : `${l.toFixed(1)} × ${w.toFixed(1)} mm`;
}
