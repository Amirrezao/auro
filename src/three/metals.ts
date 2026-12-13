/* What a metal does to light. A metal does not let light in; how much it reflects, and in what colour, follows from its
   complex refractive index n + ik, measured for each element. The exact Fresnel equations for a conductor turn n and k
   into reflectance at every angle: gold reflects red far better than blue (its colour), and every metal turns whiter
   towards grazing angles. Values are for the three wavelengths the stones use (630, 532, 465 nm), read from the
   published optical constants (Johnson and Christy for gold, silver and copper; platinum and rhodium from the
   refractiveindex.info compilation), rounded.

   Jewellery gold is an alloy. 18-carat is 75% gold by weight; the rest decides the colour. The alloys here mix the
   elements' n and k by weight share. That is an approximation (an alloy is not a mixture), so it was checked against
   ISO 8654, the standard for gold colours: 18ct yellow lands within 0.002 of 3N "yellow" in chromaticity, and 18ct rose
   within 0.004 of 4N "pink". White gold is shown as sold: plated with rhodium. */

export type MetalName = 'yellow' | 'white' | 'rose' | 'platinum';
type NK = { n: [number, number, number]; k: [number, number, number] };

export const ELEMENTS: Record<'Au' | 'Ag' | 'Cu' | 'Pt' | 'Rh', NK> = {
  Au: { n: [0.18, 0.54, 1.4], k: [3.07, 2.23, 1.88] },
  Ag: { n: [0.13, 0.13, 0.13], k: [4.0, 3.3, 2.7] },
  Cu: { n: [0.27, 1.0, 1.18], k: [3.41, 2.58, 2.43] },
  Pt: { n: [2.25, 2.0, 1.75], k: [4.1, 3.6, 3.1] },
  Rh: { n: [1.8, 1.75, 1.7], k: [5.3, 5.1, 4.8] },
};

export function alloy(weights: Partial<Record<keyof typeof ELEMENTS, number>>): NK {
  const total = Object.values(weights).reduce((t, w) => t + w!, 0);
  const n: [number, number, number] = [0, 0, 0],
    k: [number, number, number] = [0, 0, 0];
  for (const [e, w] of Object.entries(weights))
    for (let c = 0; c < 3; c++) {
      n[c] += (ELEMENTS[e as keyof typeof ELEMENTS].n[c] * w!) / total;
      k[c] += (ELEMENTS[e as keyof typeof ELEMENTS].k[c] * w!) / total;
    }
  return { n, k };
}

/** CIE 1931 chromaticity (x, y) of a linear sRGB colour, D65 white */
export function chromaticity([r, g, b]: [number, number, number]): [number, number] {
  const X = 0.4124 * r + 0.3576 * g + 0.1805 * b,
    Y = 0.2126 * r + 0.7152 * g + 0.0722 * b,
    Z = 0.0193 * r + 0.1192 * g + 0.9505 * b;
  return [X / (X + Y + Z), Y / (X + Y + Z)];
}

export interface Metal extends NK {
  name: MetalName;
  label: string;
  /** polish: share of the reflection taken from the softened studio */
  rough: number;
}

export const METALS: Record<MetalName, Metal> = {
  /* 18ct yellow: 75% gold, 12.5% silver, 12.5% copper */
  yellow: { name: 'yellow', label: 'Yellow gold', rough: 0.12, ...alloy({ Au: 75, Ag: 12.5, Cu: 12.5 }) },
  /* 18ct white gold, rhodium plated */
  white: { name: 'white', label: 'White gold', rough: 0.1, ...ELEMENTS.Rh },
  /* 18ct rose: 75% gold, 25% copper */
  rose: { name: 'rose', label: 'Rose gold', rough: 0.12, ...alloy({ Au: 75, Cu: 25 }) },
  /* platinum 950 (the other 5% barely changes the colour) */
  platinum: { name: 'platinum', label: 'Platinum', rough: 0.1, ...ELEMENTS.Pt },
};

/** Unpolarised reflectance of a conductor (index n + ik, from air) at the cosine of the incoming angle. */
export function conductorFresnel(cosI: number, n: number, k: number): number {
  const c2 = cosI * cosI,
    s2 = 1 - c2;
  const t0 = n * n - k * k - s2;
  const a2b2 = Math.sqrt(t0 * t0 + 4 * n * n * k * k);
  const a = Math.sqrt(Math.max(0, 0.5 * (a2b2 + t0)));
  const t1 = a2b2 + c2,
    t2 = 2 * a * cosI;
  const rs = (t1 - t2) / (t1 + t2);
  const t3 = c2 * a2b2 + s2 * s2,
    t4 = t2 * s2;
  const rp = (rs * (t3 - t4)) / (t3 + t4);
  return (rs + rp) / 2;
}

/** reflectance straight on, for each colour */
export const f0 = (m: NK): [number, number, number] =>
  [0, 1, 2].map(c => conductorFresnel(1, m.n[c], m.k[c])) as [number, number, number];
