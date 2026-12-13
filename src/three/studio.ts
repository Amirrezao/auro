/* The light around the stone, made in code as a high-dynamic-range panorama (equirectangular, linear light).
   A cut stone shows almost nothing of itself: it shows, broken into pieces, what is around it. So the studio is
   built like a jewellery photographer's: the walls of a light tent glowing evenly, a large panel overhead, two tall
   strip boxes at the sides, black cards beside the camera and a dark gap where the lens looks in (the contrast is
   what makes the white flashes read), and a few small, very bright points that split into colour (fire).
   Candlelight is the opposite room: dark and warm, lit by small flames that are almost points.
   Coloured stones bend light less than diamond and send much of it back towards the viewer, where the diamond studio
   keeps its black cards; photographed that way they look grey. 'front' is the same studio with a large softbox behind
   the camera in place of the cards, as coloured stones are lit.

   Directions follow three.js's equirectUV: φ = atan2(z, x), θ = asin(y); the camera looks from +z (φ = 90°). */
export type LightName = 'day' | 'front' | 'candle';

type RGB = [number, number, number];
const D = Math.PI / 180;

/** colour of a light at a colour temperature (kelvin), as linear sRGB scaled so the largest channel is 1 */
export function kelvin(k: number): RGB {
  const t = k / 100;
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g =
    t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  const lin = (v: number) => {
    const c = Math.min(255, Math.max(0, v)) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const out = [lin(r), lin(g), lin(b)] as RGB;
  const m = Math.max(...out);
  return out.map(v => v / m) as RGB;
}

/** a soft-edged patch of light on the sphere: centre (φ, θ), half width and height in degrees, brightness, colour */
interface Patch {
  phi: number;
  theta: number;
  hw: number;
  hh: number;
  power: number;
  rgb: RGB;
  /** share of the patch over which the edge fades */
  soft: number;
  /** 'add' adds light; 'set' replaces what is behind (cards and the lens gap are dark) */
  mode?: 'add' | 'set';
  /** a round patch (flames, points) instead of a rectangle */
  round?: boolean;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* a fixed scatter of points, the same on every visit */
function scatter(n: number, seed: number, lo: number, hi: number): [number, number][] {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  return Array.from({ length: n }, () => [rnd() * 360 - 180, lo + rnd() * (hi - lo)]);
}

function dayStudio(front = false): { base: (theta: number, phi: number) => RGB; patches: Patch[] } {
  /* photographers balance the camera to the studio lights, so the main lights read as neutral white */
  const white = kelvin(6500),
    cool = kelvin(7800);
  const patches: Patch[] = [
    /* the tent: a faint glow all round, and a ring of tall panels with dark seams between them. The alternation of
       light and dark is what the facets break into the black-and-white pattern of a well-lit diamond */
    { phi: 0, theta: 22, hw: 180, hh: 30, power: 0.06, rgb: white, soft: 0.3 },
    /* the large panel overhead */
    { phi: 0, theta: 90, hw: 180, hh: 30, power: 3, rgb: white, soft: 0.3 },
    /* two tall strip boxes, left and right of the camera */
    { phi: 90 - 72, theta: 20, hw: 6, hh: 34, power: 9, rgb: white, soft: 0.15 },
    { phi: 90 + 72, theta: 20, hw: 6, hh: 34, power: 9, rgb: white, soft: 0.15 },
    /* two softboxes behind the stone, a touch cooler */
    { phi: -90 - 38, theta: 34, hw: 14, hh: 12, power: 5, rgb: cool, soft: 0.2 },
    { phi: -90 + 38, theta: 34, hw: 14, hh: 12, power: 5, rgb: cool, soft: 0.2 },
  ];
  for (let k = 0; k < 12; k++)
    patches.push({ phi: -180 + k * 30 + 15, theta: 16, hw: 7, hh: 22, power: 1.6, rgb: white, soft: 0.35 });
  if (front)
    patches.push(
      /* a large softbox behind the camera, lighting the stone face on */
      { phi: 90, theta: 12, hw: 30, hh: 22, power: 2.2, rgb: white, soft: 0.35, mode: 'set' },
    );
  else
    patches.push(
      /* black cards beside the camera, and the dark gap the lens looks through */
      { phi: 90 - 34, theta: 8, hw: 9, hh: 26, power: 0.002, rgb: white, soft: 0.2, mode: 'set' },
      { phi: 90 + 34, theta: 8, hw: 9, hh: 26, power: 0.002, rgb: white, soft: 0.2, mode: 'set' },
      { phi: 90, theta: 6, hw: 11, hh: 14, power: 0.001, rgb: white, soft: 0.35, mode: 'set' },
    );
  /* small bright points high up: they make the fire */
  for (const [p, t] of scatter(20, 7, 14, 72))
    patches.push({ phi: p, theta: t, hw: 0.8, hh: 0.8, power: 120, rgb: white, soft: 0.6, round: true });
  /* the floor of the tent: dark, rising to a pale sweep at the horizon */
  const base = (theta: number): RGB => {
    const sweep = 0.008 + 0.14 * smooth(-30, -2, theta) * (1 - smooth(-2, 4, theta));
    return [sweep, sweep, sweep];
  };
  return { base, patches };
}

function candleRoom(): { base: (theta: number, phi: number) => RGB; patches: Patch[] } {
  const flame = kelvin(1850),
    room = kelvin(2400);
  const patches: Patch[] = [];
  /* twenty-odd candles around the table at eye height and a little above: each a bright flame in a small halo */
  for (const [p, t] of scatter(22, 11, 2, 34)) {
    patches.push({ phi: p, theta: t + 2, hw: 1.1, hh: 2.2, power: 140, rgb: flame, soft: 0.5, round: true });
    patches.push({ phi: p, theta: t + 1.5, hw: 5, hh: 5, power: 0.1, rgb: flame, soft: 1, round: true });
  }
  /* a little warm light off the walls */
  patches.push({ phi: 0, theta: 18, hw: 180, hh: 22, power: 0.012, rgb: room, soft: 0.6 });
  const base = (theta: number): RGB => {
    const v = 0.002 + 0.012 * smooth(-60, -5, theta) * (1 - smooth(-5, 2, theta));
    return [v * room[0], v * room[1], v * room[2]];
  };
  return { base, patches };
}

/** Linear RGBA floats, width × height, rows from the bottom (v = 0) up, as three.js samples them. */
export function studio(name: LightName, width = 1024): { width: number; height: number; data: Float32Array } {
  const height = width / 2;
  const { base, patches } = name === 'candle' ? candleRoom() : dayStudio(name === 'front');
  const data = new Float32Array(width * height * 4);
  const pre = patches.map(p => ({ ...p, phi: p.phi * D, theta: p.theta * D, hw: p.hw * D, hh: p.hh * D }));
  const rowOf = (t: number) => Math.round((t / Math.PI + 0.5) * height - 0.5);
  const colOf = (f: number) => Math.round((f / (Math.PI * 2) + 0.5) * width - 0.5);
  /* the background, row by row */
  for (let j = 0; j < height; j++) {
    const c = base((((j + 0.5) / height - 0.5) * Math.PI) / D, 0);
    for (let i = 0; i < width; i++) data.set([c[0], c[1], c[2], 1], (j * width + i) * 4);
  }
  /* each light only touches the rows and columns it covers */
  for (const p of pre) {
    const cap = p.theta > 80 * D;
    const across = p.hw >= Math.PI - 1e-6;
    const j0 = Math.max(0, rowOf(p.theta - p.hh) - 1),
      j1 = Math.min(height - 1, rowOf(p.theta + p.hh) + 1);
    for (let j = j0; j <= j1; j++) {
      const theta = ((j + 0.5) / height - 0.5) * Math.PI;
      const cosT = Math.max(Math.cos(theta), 0.02);
      const dy = (theta - p.theta) / p.hh;
      if (Math.abs(dy) > 1) continue;
      const span = p.hw / cosT;
      const full = across || cap || span >= Math.PI;
      const i0 = full ? 0 : colOf(p.phi - span) - 1,
        i1 = full ? width - 1 : colOf(p.phi + span) + 1;
      for (let ii = i0; ii <= i1; ii++) {
        const i = ((ii % width) + width) % width;
        const phi = ((i + 0.5) / width - 0.5) * Math.PI * 2;
        /* distances measured across the sphere, so patches away from the horizon are not stretched */
        const dx = (wrap(phi - p.phi) * cosT) / p.hw;
        const d = p.round ? Math.hypot(dx, dy) : Math.max(across || cap ? 0 : Math.abs(dx), Math.abs(dy));
        const w = 1 - smooth(1 - p.soft, 1, d);
        if (w <= 0) continue;
        const o = (j * width + i) * 4;
        for (let k = 0; k < 3; k++)
          data[o + k] =
            p.mode === 'set'
              ? data[o + k] * (1 - w) + p.power * p.rgb[k] * w
              : data[o + k] + p.power * p.rgb[k] * w;
      }
    }
  }
  return { width, height, data };
}

/** A small, softened copy of a panorama (box-blurred three times, which is close to a Gaussian), for the faint haze
    a polished metal adds around every reflection. Rows wrap around in φ and stop at the poles. */
export function soften(src: { width: number; height: number; data: Float32Array }, width = 256, radius = 5) {
  const height = width / 2;
  const sx = src.width / width,
    sy = src.height / height;
  let a = new Float32Array(width * height * 4);
  /* average each block of the large panorama into one texel */
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const o = (j * width + i) * 4;
      for (let y = 0; y < sy; y++)
        for (let x = 0; x < sx; x++) {
          const q = ((j * sy + y) * src.width + i * sx + x) * 4;
          for (let k = 0; k < 3; k++) a[o + k] += src.data[q + k] / (sx * sy);
        }
      a[o + 3] = 1;
    }
  let b = new Float32Array(a.length);
  const pass = (from: Float32Array, to: Float32Array, horizontal: boolean) => {
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const o = (j * width + i) * 4;
        let r = 0,
          g = 0,
          bl = 0;
        for (let d = -radius; d <= radius; d++) {
          const ii = horizontal ? (i + d + width) % width : i;
          const jj = horizontal ? j : Math.min(height - 1, Math.max(0, j + d));
          const q = (jj * width + ii) * 4;
          r += from[q];
          g += from[q + 1];
          bl += from[q + 2];
        }
        const n = 2 * radius + 1;
        to[o] = r / n;
        to[o + 1] = g / n;
        to[o + 2] = bl / n;
        to[o + 3] = 1;
      }
  };
  for (let t = 0; t < 3; t++) {
    pass(a, b, true);
    pass(b, a, false);
  }
  b = a;
  return { width, height, data: b };
}
