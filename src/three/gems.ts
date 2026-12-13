/* What a stone does to light, from measured values.
   Gemmologists quote a refractive index at the sodium D line (589.3 nm) and dispersion as the difference between the
   Fraunhofer B (686.7 nm) and G (430.8 nm) lines. From those two numbers a Cauchy curve, n(λ) = A + B/λ², gives the
   index at the three wavelengths the shader traces (red, green, blue). Colour comes from absorption: light loses a share
   of each colour for every unit of distance it travels inside the stone (Beer–Lambert), so a deeper path looks darker
   and richer, as in a real stone. Distances are in the units of cuts.ts (the round brilliant's girdle radius is 1). */

export type StoneName = 'diamond' | 'sapphire' | 'ruby' | 'emerald' | 'amethyst' | 'morganite';

export interface Stone {
  name: StoneName;
  /** refractive index at 589.3 nm */
  nD: number;
  /** n(430.8 nm) - n(686.7 nm) */
  dispersion: number;
  /** absorption per unit length for red, green, blue */
  absorb: [number, number, number];
  /** specific gravity: a carat of a lighter stone is a bigger stone */
  sg: number;
}

/* Sources: GIA and the International Gem Society tables (diamond 2.417, dispersion 0.044, SG 3.52; corundum
   1.762–1.770, dispersion 0.018, SG 4.00; emerald 1.577–1.583, dispersion 0.014, SG 2.72; amethyst (quartz) 1.544–1.553,
   dispersion 0.013, SG 2.65; morganite (beryl) 1.572–1.592, dispersion 0.014, SG 2.80). Doubly refracting stones use
   the middle of their range. Absorption is set by eye against the stones' known colours. */
export const STONES: Record<StoneName, Stone> = {
  diamond: { name: 'diamond', nD: 2.417, dispersion: 0.044, absorb: [0, 0, 0], sg: 3.52 },
  sapphire: { name: 'sapphire', nD: 1.766, dispersion: 0.018, absorb: [1.1, 0.55, 0.06], sg: 4.0 },
  ruby: { name: 'ruby', nD: 1.766, dispersion: 0.018, absorb: [0.05, 1.4, 0.9], sg: 4.0 },
  emerald: { name: 'emerald', nD: 1.58, dispersion: 0.014, absorb: [0.9, 0.12, 0.7], sg: 2.72 },
  amethyst: { name: 'amethyst', nD: 1.548, dispersion: 0.013, absorb: [0.22, 0.85, 0.12], sg: 2.65 },
  morganite: { name: 'morganite', nD: 1.582, dispersion: 0.014, absorb: [0.02, 0.22, 0.1], sg: 2.8 },
};

/** Degrees added to the pavilion angles for this material. Light stays inside a stone only past the critical angle,
    asin(1/n): 24° in diamond, 35° in corundum, but about 39–40° in beryl and quartz, right at the diamond pavilion's
    40.75°. Cutters give those stones a steeper pavilion so the table does not turn into a window. */
export const pavilionFor = (s: Stone) => (s.nD < 1.6 ? 3.5 : 0);

/** the scene scale of a stone of this weight: one carat of diamond is 0.86 (6.5 mm across as a round brilliant) */
export const scaleFor = (s: Stone, ct: number) => 0.86 * Math.cbrt((ct * STONES.diamond.sg) / s.sg);

/** wavelengths (nm) the shader traces for red, green and blue */
export const RGB_NM: [number, number, number] = [630, 532, 465];
const B_NM = 686.7,
  D_NM = 589.3,
  G_NM = 430.8;

/** refractive index at a wavelength, from a Cauchy curve fitted to nD and the B–G dispersion */
export function indexAt(s: Stone, nm: number): number {
  const um = (x: number) => x / 1000;
  const B = s.dispersion / (1 / um(G_NM) ** 2 - 1 / um(B_NM) ** 2);
  const A = s.nD - B / um(D_NM) ** 2;
  return A + B / um(nm) ** 2;
}

export const indicesRGB = (s: Stone): [number, number, number] =>
  RGB_NM.map(nm => indexAt(s, nm)) as [number, number, number];

/** Diamond's measured curve (one-term Sellmeier, Turri et al. 2017), to check the fitted curve against. */
export const diamondSellmeier = (nm: number) => Math.sqrt(1 + (4.658 * nm * nm) / (nm * nm - 112.5 * 112.5));

/** Unpolarised Fresnel reflectance between two media (n1 on the incoming side), from the cosine of the incoming angle. */
export function fresnel(cosI: number, n1: number, n2: number): number {
  const sinT2 = (n1 / n2) ** 2 * (1 - cosI * cosI);
  if (sinT2 >= 1) return 1;
  const cosT = Math.sqrt(1 - sinT2);
  const rs = (n1 * cosI - n2 * cosT) / (n1 * cosI + n2 * cosT);
  const rp = (n2 * cosI - n1 * cosT) / (n2 * cosI + n1 * cosT);
  return (rs * rs + rp * rp) / 2;
}

/** Diamond colour grades D (0) to M (9): a faint yellow body colour, which is blue light absorbed along the path. */
export const gradeAbsorb = (grade: number): [number, number, number] => {
  const k = Math.max(0, grade - 1);
  return [0.002 * k, 0.009 * k, 0.04 * k];
};
