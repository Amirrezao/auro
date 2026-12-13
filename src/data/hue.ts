/* Each stone keeps one hue number in its data (an HSL hue, as the SVG drawings use it). The stylesheets draw frames, dots
   and glows in OKLCH, where a hue number means something slightly different, so this turns the stone's hue into the
   matching OKLCH hue once, in code. Frames, dots and glows then use only that hue with lightness and chroma tokens. */
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** sRGB (0..1) from HSL (hue in degrees, saturation and lightness 0..1). */
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

/** The OKLCH hue, in degrees, of a stone's HSL hue (taken at a mid saturation and lightness). */
export function okHue(h: number): number {
  const [r, g, b] = hslToRgb(h, 0.6, 0.5).map(lin) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return Math.round(((Math.atan2(B, A) * 180) / Math.PI + 360) % 360);
}

/** The style value that sets a stone's hue on an element: `style="${hueVar(h)}"`. */
export const hueVar = (h: number) => `--hue:${okHue(h)}`;
