/* 32-bit floats to 16-bit (half) floats, as the graphics card stores the light panoramas. Written out here so the
   worker that builds the panoramas does not need to load three.js for one small function. Rounds to nearest, keeps
   infinities, flushes tiny values to signed zero. */
const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);

export function toHalf(v: number): number {
  f32[0] = v;
  const x = u32[0];
  const sign = (x >>> 16) & 0x8000;
  const exp = ((x >>> 23) & 0xff) - 127 + 15;
  let mant = x & 0x7fffff;
  if (exp >= 31)
    return sign | 0x7c00 | (exp === 128 + 15 && mant ? 0x200 : 0); /* too large: infinity (or NaN) */
  if (exp <= 0) {
    if (exp < -10) return sign; /* too small: zero */
    mant = (mant | 0x800000) >> (1 - exp);
    return sign | ((mant + 0x1000) >> 13);
  }
  const h = sign | (exp << 10) | (mant >> 13);
  /* round to nearest: carrying into the exponent is correct, it rounds up to the next power of two */
  return mant & 0x1000 ? h + 1 : h;
}

export function toHalfArray(src: Float32Array, cap = 65000): Uint16Array {
  const out = new Uint16Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = toHalf(Math.min(src[i], cap));
  return out;
}
