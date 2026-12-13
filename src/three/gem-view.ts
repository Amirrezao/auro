/* The turning stone on the atelier page, drawn with three.js.
   WebGPURenderer runs on WebGPU where the browser has it and falls back to WebGL 2 on its own; the stone's material is
   written once in TSL (three.js's shading language), which three.js turns into WGSL or GLSL for whichever is running.
   This file is loaded only when the stone is about to come into view (see diamond.ts), so the library never weighs on
   the first paint.

   The material is physically based. Light enters through the facet that was hit and is followed inside against the
   cut's own facet planes (cuts.ts). At every facet the exact Fresnel equations split it into the part that reflects and
   the part that leaves; past the critical angle all of it stays inside (total internal reflection). The stone's index
   differs for red, green and blue (gems.ts), so on capable devices each colour is followed along its own path and the
   colours part where they leave (fire); elsewhere one path is followed and only the exit splits. Body colour is
   absorption along the path (Beer–Lambert). What each ray finally sees is the light studio (studio.ts), stored as a
   high-dynamic-range panorama in linear light; Khronos PBR Neutral tone mapping brings it to the screen. */
import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FrontSide,
  Group,
  HalfFloatType,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicNodeMaterial,
  NeutralToneMapping,
  NoToneMapping,
  PerspectiveCamera,
  RenderPipeline,
  RenderTarget,
  RGBAFormat,
  Scene,
  SRGBColorSpace,
  Vector3,
  Vector4,
  WebGPURenderer,
} from 'three/webgpu';
import {
  Break,
  Fn,
  If,
  Loop,
  cameraPosition,
  clamp,
  dot,
  equirectUV,
  exp,
  float,
  int,
  length,
  max,
  min,
  mix,
  modelWorldMatrix,
  modelWorldMatrixInverse,
  normalGeometry,
  normalWorld,
  pass,
  positionWorld,
  normalize,
  positionGeometry,
  reflect,
  screenSize,
  screenUV,
  select,
  sqrt,
  texture,
  uniform,
  uniformArray,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { c4 } from '../core/state';
import { GRADE_PAVILION, INC, type CutName, type CutSolid } from './cuts';
import { STONES, gradeAbsorb, indicesRGB, pavilionFor, scaleFor, type StoneName } from './gems';
import type { LightName } from './studio';
import { cut as cutData, light as lightData, source as dataSource } from './gem-data';
import { Governor, LEVELS, startLevel, type Level } from './quality';
import { METALS, type MetalName } from './metals';
import { buildSetting, type Setting } from './setting';

/* TSL values are built from chained calls; their types are too deep to spell out here */
type N = any;

const MAX_PLANES = 128;

/* refraction that returns nothing when the light cannot leave */
const refr = (i: N, n: N, eta: N) => {
  const k = float(1).sub(eta.mul(eta).mul(float(1).sub(dot(n, i).mul(dot(n, i)))));
  return select(k.lessThan(0), vec3(0), i.mul(eta).sub(n.mul(eta.mul(dot(n, i)).add(sqrt(max(k, 0))))));
};
/* unpolarised Fresnel reflectance from medium n1 into n2, for the cosine of the incoming angle (1 past the critical angle) */
const fresnel = (cosI: N, n1: N, n2: N) => {
  const sinT2 = n1
    .div(n2)
    .pow(2)
    .mul(float(1).sub(cosI.mul(cosI)));
  const cosT = sqrt(max(float(1).sub(sinT2), 0));
  const rs = n1
    .mul(cosI)
    .sub(n2.mul(cosT))
    .div(n1.mul(cosI).add(n2.mul(cosT)));
  const rp = n2
    .mul(cosI)
    .sub(n1.mul(cosT))
    .div(n2.mul(cosI).add(n1.mul(cosT)));
  return select(sinT2.greaterThanEqual(1), float(1), rs.mul(rs).add(rp.mul(rp)).mul(0.5));
};

/* reflectance of a metal (index n + ik, per colour) at the cosine of the incoming angle: the exact conductor equations */
const conductor = (cosI: N, n: N, k: N): N => {
  const c2 = cosI.mul(cosI),
    s2 = float(1).sub(c2);
  const t0 = n.mul(n).sub(k.mul(k)).sub(s2);
  const a2b2 = sqrt(t0.mul(t0).add(n.mul(n).mul(k.mul(k)).mul(4)));
  const a = sqrt(max(a2b2.add(t0).mul(0.5), 0));
  const t1 = a2b2.add(c2),
    t2 = a.mul(cosI).mul(2);
  const rs = t1.sub(t2).div(t1.add(t2));
  const t3 = c2.mul(a2b2).add(s2.mul(s2)),
    t4 = t2.mul(s2);
  const rp = rs.mul(t3.sub(t4)).div(t3.add(t4));
  return rs.add(rp).mul(0.5);
};

/** What stone to draw. The atelier reads its sliders; a product page gives its piece. */
export interface Spec {
  ct: number;
  /** diamond colour grade, 0 (D) to 9 (M) */
  col: number;
  /** clarity, 0 to 4 */
  cla: number;
  /** cut grade, 0 (Fair) to 3 (Excellent) */
  grade: number;
  stone: StoneName;
}
export interface Options {
  spec: () => Spec;
  /** a full ring, or only the claws and basket that hold the stone */
  setting: 'ring' | 'head';
  /** keep the stone the same size on screen whatever its weight (a product page); the atelier lets it grow */
  fit?: boolean;
  /** starting tilt in radians (π/2 is face up) */
  tilt?: number;
  /** a ring of small diamonds round the centre stone (the bespoke studio's halo) */
  halo?: boolean;
  /** one claw at each corner, or two close together (a pair) as some pieces are made */
  claws?: 'single' | 'paired';
}
/* camera distance and height that frame a whole ring at the starting tilt, found by eye on the five cuts */
const WHOLE = { far: 11, low: -1.5 };
const atelier: Options = {
  spec: () => ({ ct: c4.ct, col: c4.col, cla: c4.cla, grade: c4.cut, stone: 'diamond' }),
  setting: 'ring',
};

export interface GemView {
  backend: 'webgpu' | 'webgl2';
  /** the canvas in use: a new one if WebGPU had to be given up (a canvas keeps the first kind of context it gets) */
  canvas: HTMLCanvasElement;
  hdr: boolean;
  /** each colour followed along its own path */
  spectral: boolean;
  setCut(name: CutName): void;
  setLight(name: LightName): void;
  /** a ring in this metal, or the loose stone */
  setMetal(name: MetalName | ''): void;
  /** resolves once the first frame is on screen, drawn at the poster's angle */
  shown: Promise<void>;
  /** start the slow turn (after the poster has faded) */
  startSpin(): void;
  stop(): void;
}

/* the level to start at: from the address for tests (?q=0..4 fixes it), otherwise from what the device suggests */
const firstLevel = (): { level: number; fixed: boolean } => {
  const m = /[?&]q=(\d)/.exec(location.search);
  if (m) return { level: Number(m[1]), fixed: true };
  if (/[?&]spectral/.test(location.search)) return { level: 0, fixed: true };
  if (/[?&]fast/.test(location.search)) return { level: 1, fixed: true };
  return {
    level: startLevel({
      finePointer: matchMedia('(hover:hover) and (pointer:fine)').matches,
      cores: navigator.hardwareConcurrency || 2,
      memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    }),
    fixed: false,
  };
};

export async function startGem(
  cv: HTMLCanvasElement,
  wrap: HTMLElement,
  opts: Options = atelier,
): Promise<GemView | null> {
  const forceGL = /[?&]nogpu/.test(location.search);
  const first = await build(cv, wrap, forceGL, opts);
  if (!first) return null;
  const test = /[?&]gemtest/.test(location.search);
  if ((first.backend === 'webgl2' && !test) || (await first.check())) {
    first.begin();
    return first;
  }
  /* WebGPU said it was ready but drew nothing (seen on machines without a real graphics chip): start again on WebGL 2,
     on a fresh canvas */
  first.stop();
  const fresh = cv.cloneNode() as HTMLCanvasElement;
  cv.replaceWith(fresh);
  const gl = await build(fresh, wrap, true, opts);
  gl?.begin();
  return gl;
}

async function build(
  cv: HTMLCanvasElement,
  wrap: HTMLElement,
  forceGL: boolean,
  opts: Options,
): Promise<(GemView & { check(): Promise<boolean>; begin(): void }) | null> {
  const wantHDR =
    !forceGL &&
    ((typeof matchMedia === 'function' && matchMedia('(dynamic-range: high)').matches) ||
      /[?&]hdr/.test(location.search));
  const renderer = new WebGPURenderer({
    canvas: cv,
    antialias: true,
    alpha: true,
    forceWebGL: forceGL,
    ...(wantHDR ? { outputType: HalfFloatType } : {}),
  });
  try {
    await renderer.init();
  } catch (e) {
    console.warn('3D view unavailable', e);
    return null;
  }
  if (!cv.isConnected) {
    renderer.dispose();
    return null;
  }
  const gpu = !!(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend;
  const hdr = gpu && wantHDR;
  /* the material works in linear light; on an ordinary screen PBR Neutral compresses the highlights and keeps colour
     true, on a high-dynamic-range screen the highlights are left bright */
  renderer.toneMapping = hdr ? NoToneMapping : NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = hdr ? LinearSRGBColorSpace : SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  const first = firstLevel();
  const gov = new Governor(first.level, undefined, first.fixed);
  let lv: Level = LEVELS[gov.level];
  wrap.dataset.quality = String(gov.level);

  /* ---------- the light studio: one panorama texture, rewritten when the light changes ---------- */
  const W = 1024,
    H = 512;
  const half = new Uint16Array(W * H * 4);
  const envTex = new DataTexture(half, W, H, RGBAFormat, HalfFloatType);
  envTex.minFilter = envTex.magFilter = LinearFilter;
  envTex.generateMipmaps = false;
  envTex.colorSpace = LinearSRGBColorSpace;
  const BW = 256,
    BH = 128;
  const halfBlur = new Uint16Array(BW * BH * 4);
  const blurTex = new DataTexture(halfBlur, BW, BH, RGBAFormat, HalfFloatType);
  blurTex.minFilter = blurTex.magFilter = LinearFilter;
  blurTex.generateMipmaps = false;
  blurTex.colorSpace = LinearSRGBColorSpace;
  let light: LightName = (wrap.dataset.light as LightName) || 'day';
  /* built in the worker; the last choice wins if the visitor clicks quickly */
  let lightAsked: LightName = light;
  const loadLight = async (name: LightName) => {
    lightAsked = name;
    const d = await lightData(name, W, BW);
    if (lightAsked !== name) return;
    half.set(d.sharp);
    halfBlur.set(d.blur);
    envTex.needsUpdate = true;
    blurTex.needsUpdate = true;
    light = name;
    wrap.dataset.light = name;
  };
  const lightReady = loadLight(light);

  /* ---------- uniforms ---------- */
  const planes = uniformArray(
    Array.from({ length: MAX_PLANES }, () => new Vector4()),
    'vec4',
  );
  const nPlanes = uniform(0, 'int');
  const incs = uniformArray(
    Array.from({ length: INC.length }, () => new Vector4()),
    'vec4',
  );
  const nInc = uniform(0, 'int');
  const ior = uniform(new Vector3(2.41, 2.42, 2.44));
  const absorb = uniform(new Vector3());
  const exposure = uniform(1);

  /* ---------- the stone's material ---------- */
  const shade = (spectral: boolean, BOUNCES: number) =>
    Fn(() => {
      const camL = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz;
      const sky = (d: N) =>
        texture(envTex, equirectUV(normalize(modelWorldMatrix.mul(vec4(d, 0)).xyz))).level(float(0)).rgb;
      const o = positionGeometry;
      const d = normalize(o.sub(camL));
      const nIn = normalize(normalGeometry);
      const cosIn = dot(d, nIn).negate().toVar();
      /* the light reflected straight off the surface: the same for every colour, near enough */
      const F = fresnel(cosIn, float(1), ior.y);
      const col = sky(reflect(d, nIn)).mul(F).toVar();

      /* one pass per colour (spectral) or one shared pass whose exits split into three */
      const passes = spectral ? 3 : 1;
      for (let c = 0; c < passes; c++) {
        const n = spectral ? (c === 0 ? ior.x : c === 1 ? ior.y : ior.z) : ior.y;
        const mask = spectral ? vec3(c === 0 ? 1 : 0, c === 1 ? 1 : 0, c === 2 ? 1 : 0) : vec3(1);
        const p = vec3(o).toVar();
        const dd = normalize(refr(d, nIn, float(1).div(n))).toVar();
        const thr = mask.mul(float(1).sub(fresnel(cosIn, float(1), n))).toVar();

        Loop(BOUNCES, ({ i: b }: { i: N }) => {
          /* the facet the ray reaches next: the nearest plane it is heading out through */
          const tm = float(1e9).toVar();
          const nO = vec3(0, 1, 0).toVar();
          Loop({ start: int(0), end: nPlanes, type: 'int', condition: '<' }, ({ i }: { i: N }) => {
            const pl: N = planes.element(i);
            const dn = dot(pl.xyz, dd);
            If(dn.greaterThan(1e-5), () => {
              const t = pl.w.sub(dot(pl.xyz, p)).div(dn);
              If(t.greaterThan(1e-4).and(t.lessThan(tm)), () => {
                tm.assign(t);
                nO.assign(pl.xyz);
              });
            });
          });
          If(tm.greaterThan(9), () => {
            Break();
          });
          /* crystals inside the stone (clarity) block part of the first stretch of light they lie across */
          If(b.equal(0), () => {
            Loop({ start: int(0), end: nInc, type: 'int', condition: '<' }, ({ i }: { i: N }) => {
              const q: N = incs.element(i);
              const w = q.xyz.sub(p);
              const s = clamp(dot(w, dd), 0, tm);
              If(length(w.sub(dd.mul(s))).lessThan(q.w), () => {
                thr.mulAssign(0.25);
              });
            });
          });
          /* body colour: each colour fades with the distance travelled */
          thr.mulAssign(exp(absorb.mul(tm).negate()));
          p.addAssign(dd.mul(tm));
          /* made a variable here, so the If below and the line after it read the same value */
          const Fo = fresnel(dot(dd, nO), n, float(1)).toVar();
          If(Fo.lessThan(1), () => {
            const nB = nO.negate();
            if (spectral) col.addAssign(thr.mul(float(1).sub(Fo)).mul(sky(refr(dd, nB, n))));
            else {
              /* one shared path: each colour leaves at its own angle */
              const r = sky(refr(dd, nB, ior.x)).x;
              const g = sky(refr(dd, nB, ior.y)).y;
              const bl = sky(refr(dd, nB, ior.z)).z;
              col.addAssign(thr.mul(float(1).sub(Fo)).mul(vec3(r, g, bl)));
            }
          });
          thr.mulAssign(Fo);
          dd.assign(reflect(dd, nO.negate()));
          /* nothing left worth following */
          If(max(thr.x, max(thr.y, thr.z)).lessThan(0.004), () => {
            Break();
          });
        });
        /* whatever is still inside after the last bounce leaves the way it is heading */
        col.addAssign(thr.mul(sky(dd)));
      }
      return vec4(col.mul(exposure), 1);
    });

  const mat = new MeshBasicNodeMaterial({ side: FrontSide });
  mat.colorNode = shade(lv.spectral, lv.bounces)();

  /* ---------- the metal: polished, reflecting the studio; colour comes from the conductor Fresnel equations ---------- */
  const metalN = uniform(new Vector3(0.18, 0.54, 1.4));
  const metalK = uniform(new Vector3(3.07, 2.23, 1.88));
  const rough = uniform(0.12);
  const reflector = (nU: N, kU: N, rU: N) => {
    const m = new MeshBasicNodeMaterial({ side: FrontSide });
    m.colorNode = Fn(() => {
      const v = normalize(positionWorld.sub(cameraPosition));
      const nW = normalize(normalWorld);
      const r = reflect(v, nW);
      const cosI = clamp(dot(v, nW).negate(), 0.0001, 1);
      const F = vec3(conductor(cosI, nU.x, kU.x), conductor(cosI, nU.y, kU.y), conductor(cosI, nU.z, kU.z));
      const uv = equirectUV(r);
      const sharp = texture(envTex, uv).level(float(0)).rgb;
      const soft = texture(blurTex, uv).level(float(0)).rgb;
      return vec4(F.mul(mix(sharp, soft, rU)).mul(exposure), 1);
    })();
    return m;
  };
  const metalMat = reflector(metalN, metalK, rough);
  /* the halo's small diamonds, about 1.3 mm each: too small to trace one by one at this size on screen. What the eye
     gets from them is facets flashing white, so they are drawn as faceted mirrors of an almost colourless reflector
     (silver's optical constants), reflecting the same studio. An approximation, named as one on the page. */
  const meleeMat = new MeshBasicNodeMaterial({ side: FrontSide });
  meleeMat.colorNode = Fn(() => {
    const v = normalize(positionWorld.sub(cameraPosition));
    const nW = normalize(normalWorld);
    /* a little light off the surface, and most of it as if sent back up through the stone: the second direction
       turns sharply from facet to facet, so neighbouring facets catch different parts of the studio, light and dark,
       which is what makes a small diamond read as one */
    const outer = texture(envTex, equirectUV(reflect(v, nW))).level(float(0)).rgb;
    const back = texture(envTex, equirectUV(reflect(v, normalize(nW.mul(vec3(1.6, -1, 1.6)))))).level(
      float(0),
    ).rgb;
    return vec4(outer.mul(0.3).add(back.mul(0.9)).mul(exposure), 1);
  })();

  /* ---------- scene: a tilt holder, a spin holder, the stone ---------- */
  const scene = new Scene();
  const camera = new PerspectiveCamera(29.8, 1, 0.1, 20);
  camera.position.set(0, 0, 4.4);
  const tilt = new Group(),
    spin = new Group();
  const mesh = new Mesh(new BufferGeometry(), mat);
  /* a stone is never culled: it is always the whole picture */
  mesh.frustumCulled = false;
  scene.add(tilt);
  tilt.add(spin);
  spin.add(mesh);

  let cut: CutSolid | null = null;
  let cutName: CutName = (wrap.dataset.cut as CutName) || 'round';
  let cutAsked = '';
  /* the cut actually built (cutAsked is the one on its way) */
  let cutHave = '';
  /* the pavilion depends on the grade and on the material: beryl and quartz need a steeper one */
  const pavOf = () => {
    const sp = opts.spec();
    return (GRADE_PAVILION[sp.grade] ?? 0) + pavilionFor(STONES[sp.stone] ?? STONES.diamond);
  };
  const applyCut = async () => {
    const want = cutName,
      g4 = opts.spec().grade,
      pav = pavOf();
    const key = want + ':' + g4 + ':' + pav;
    if (key === cutAsked) return;
    cutAsked = key;
    const s = await cutData(want, pav);
    /* a later choice arrived while this one was being built */
    if (cutAsked !== key) return;
    cut = s;
    cutHave = key;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(s.position, 3));
    g.setAttribute('normal', new BufferAttribute(s.normal, 3));
    mesh.geometry.dispose();
    mesh.geometry = g;
    s.planes.forEach((pl, i) => (planes.array[i] as Vector4).set(pl.n[0], pl.n[1], pl.n[2], pl.w));
    nPlanes.value = Math.min(s.planes.length, MAX_PLANES);
    wrap.dataset.cut = cutName;
  };
  const setCut = (name: CutName) => {
    cutName = name;
    void applyCut();
  };
  const cutReady = applyCut();

  /* the ring, rebuilt when the stone's cut, grade or weight changes */
  let metal: MetalName | '' = (wrap.dataset.metal as MetalName | '') || '';
  let setting: Setting | null = null;
  let settingKey = '';
  const placeSetting = (S: number) => {
    const key =
      metal && cut
        ? `${cutHave}:${S.toFixed(3)}:${opts.setting}:${opts.halo ? 1 : 0}:${opts.claws ?? 'single'}`
        : '';
    if (key === settingKey) return;
    settingKey = key;
    if (setting) {
      spin.remove(setting.group);
      setting.dispose();
      setting = null;
    }
    if (!key || !cut) return;
    const gy = mesh.position.y;
    setting = buildSetting(
      cut,
      S,
      gy,
      gy + cut.box.min[1] * S,
      metalMat,
      opts.setting === 'ring',
      opts.halo ? meleeMat : null,
      opts.claws === 'paired',
    );
    spin.add(setting.group);
  };
  const setMetal = (name: MetalName | '') => {
    metal = name;
    wrap.dataset.metal = name;
    if (name) {
      const m = METALS[name];
      metalN.value.set(...m.n);
      metalK.value.set(...m.k);
      rough.value = m.rough;
    }
    settingKey = 'stale';
  };
  setMetal(metal);

  /* ---------- turning: drag to turn, it keeps a slow spin of its own ---------- */
  /* still at first: the first frames must match the poster; the turn starts once the poster has faded */
  const st = { ry: 0.6, rx: opts.tilt ?? 1.05, vy: 0, drag: false, lx: 0, ly: 0, vis: true };
  const onDown = (e: PointerEvent) => {
    st.drag = true;
    st.lx = e.clientX;
    st.ly = e.clientY;
    st.vy = 0;
    cv.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!st.drag) return;
    const dx = e.clientX - st.lx,
      dy = e.clientY - st.ly;
    st.lx = e.clientX;
    st.ly = e.clientY;
    st.ry += dx * 0.008;
    st.vy = dx * 0.008;
    st.rx = Math.max(-0.2, Math.min(1.4, st.rx + dy * 0.006));
  };
  const onUp = () => {
    st.drag = false;
    if (Math.abs(st.vy) < 0.0035) st.vy = 0.0035 * Math.sign(st.vy || 1);
  };
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);

  /* ---------- after the picture: a soft bloom on the brightest light, and a fine four-point star on the very brightest
     points, as a cross-screen filter on a camera draws it. Both work on the picture in linear light, before tone
     mapping, so only light that is really bright blooms. ---------- */
  const post = !/[?&]nopost/.test(location.search);
  /* glow and stars on top of the scene, or the scene alone at the lowest level */
  let pipeline: RenderPipeline | null = null;
  if (post) {
    pipeline = new RenderPipeline(renderer);
    const scenePass = pass(scene, camera);
    const color: N = scenePass.getTextureNode('output');
    /* the glow is fed light capped at a few times white: a flame is hundreds of times brighter than white, and
       uncapped it would wash the whole stone. The cap scales all three colours together, so the hue stays */
    const cap = (c: N) => c.mul(min(float(1), float(24).div(max(max(c.x, max(c.y, c.z)), 1e-4))));
    const capped = vec4(cap(color.rgb), color.a);
    const glow = bloom(capped, 0.16, 0.2, 8);
    const star = Fn(() => {
      const px = vec2(1).div(screenSize);
      const acc = vec3(0).toVar();
      const arms = [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ].map(([x, y]) => vec2(x * Math.SQRT1_2, y * Math.SQRT1_2));
      const steps = [2, 3, 5, 7, 10, 14, 19, 25];
      for (const arm of arms)
        for (const st of steps) {
          const c = cap(color.sample(screenUV.add(arm.mul(px).mul(st))).rgb);
          const lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          acc.addAssign(c.mul(max(lum.sub(4), 0).div(max(lum, 1e-4))).mul(Math.exp(-st / 9)));
        }
      return acc.mul(0.05);
    })();
    pipeline.outputNode = vec4(color.rgb.add(glow.rgb).add(star), color.a);
  }

  /* a level change: a new shader only when the tracing itself changes; size and glow change on the next frame */
  const setLevel = (n: number) => {
    const next = LEVELS[n];
    if (next.spectral !== lv.spectral || next.bounces !== lv.bounces) {
      mat.colorNode = shade(next.spectral, next.bounces)();
      mat.needsUpdate = true;
    }
    lv = next;
    wrap.dataset.quality = String(n);
  };

  let last = 0,
    firstShown: () => void = () => {};
  const shown = new Promise<void>(r => (firstShown = r));
  let frames = 0;
  const frame = (t: number) => {
    if (!cv.isConnected) return stop();
    if (!update()) return;
    if (pipeline && lv.post) pipeline.render();
    else renderer.render(scene, camera);
    if (++frames === 2) firstShown();
    if (last) {
      const n = gov.frame(t - last);
      if (n !== null) setLevel(n);
    }
    last = t;
  };
  const update = (offscreen = false) => {
    /* never more than 1.5 device pixels per CSS pixel: every pixel follows several paths */
    const dpr = Math.min(devicePixelRatio || 1, lv.dpr),
      w = cv.clientWidth,
      h = cv.clientHeight;
    if (offscreen) {
      camera.aspect = 1;
      camera.updateProjectionMatrix();
    } else if (!w || !h) return false;
    else if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const C = window.__gemCtl;
    if (C) {
      st.ry = C.ry;
      st.rx = C.rx;
      st.vy = 0;
    } else if (!st.drag) {
      st.ry += st.vy;
      const base = 0.0035 * Math.sign(st.vy || 1);
      st.vy += (base - st.vy) * 0.03;
    }
    tilt.rotation.x = st.rx;
    spin.rotation.y = st.ry;
    const sp = opts.spec();
    if (cutAsked !== cutName + ':' + sp.grade + ':' + pavOf()) void applyCut();

    /* carat is weight: the stone grows with the cube root, and every shape keeps the same volume */
    const stone = STONES[sp.stone] ?? STONES.diamond;
    const S = scaleFor(stone, sp.ct);
    mesh.scale.setScalar(S);
    if (cut) mesh.position.y = (-(cut.box.min[1] + cut.box.max[1]) / 2) * S;
    placeSetting(S);
    /* a ring needs a wider view: step back and look a little lower, so the head and the top of the band show */
    /* fitted: grows with the stone, and steps back further in a narrow frame, where the width is what runs out */
    const ring = metal && opts.setting === 'ring';
    /* a halo widens the head by two small stones */
    const grow = opts.fit
      ? 1.3 * Math.max(0.6, S / 0.86) * Math.max(1, 1.15 / camera.aspect) * (opts.halo ? 1.25 : 1)
      : 1;
    /* fitted with its band (the bespoke studio): the whole ring in the frame, whatever the stone */
    const whole = ring && opts.fit;
    const far = whole
        ? WHOLE.far * Math.max(1, 1.1 / camera.aspect) * Math.max(1, Math.sqrt(S / 0.86))
        : (ring ? 7.4 : metal ? 5 : 4.4) * grow,
      low = whole ? WHOLE.low : (ring ? -0.75 : metal ? -0.2 : 0) * grow;
    if (Math.abs(camera.position.z - far) > 1e-3) {
      camera.position.set(0, low, far);
      camera.lookAt(0, low, 0);
    }
    const n = indicesRGB(stone);
    ior.value.set(n[0], n[1], n[2]);
    /* absorption is per unit of the stone's own size, so a bigger stone of the same colour grade looks the same */
    const a = stone.name === 'diamond' ? gradeAbsorb(sp.col) : stone.absorb;
    absorb.value.set(a[0], a[1], a[2]);
    /* candlelight is dim: open up the exposure as the eye would */
    exposure.value = light === 'candle' ? 2.6 : 0.9;
    const r = sp.cla === 4 ? 0.042 : 0.028;
    INC.forEach((q, k) => (incs.array[k] as Vector4).set(q[0], q[1], q[2], r));
    nInc.value = [0, 1, 2, 4, 7][sp.cla];
    return true;
  };

  /* draws one small frame off screen and reads it back: true when the stone shows up in it */
  const check = async () => {
    update(true);
    /* tests ask for a larger frame and keep it, so both drawing paths can be compared pixel by pixel */
    const test = /[?&]gemtest/.test(location.search);
    const size = test ? 192 : 48;
    const rt = new RenderTarget(size, size);
    try {
      renderer.setRenderTarget(rt);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      const px = (await Promise.race([
        renderer.readRenderTargetPixelsAsync(rt, 0, 0, size, size),
        new Promise(f => setTimeout(() => f(null), 2500)),
      ])) as ArrayLike<number> | null;
      if (!px) return false;
      let lit = 0;
      for (let i = 3; i < px.length; i += 4) if (px[i] > 0) lit++;
      if (test) (window as unknown as { __gemPx?: number[] }).__gemPx = Array.from(px);
      return lit > size;
    } catch (e) {
      return false;
    } finally {
      renderer.setRenderTarget(null);
      rt.dispose();
    }
  };

  /* draw only while the stone is on screen (after the check above, so a failed start draws nothing) */
  const io = new IntersectionObserver(es => {
    st.vis = es[0].isIntersecting;
    last = 0;
    renderer.setAnimationLoop(st.vis ? frame : null);
  });
  const begin = () => io.observe(cv);
  let stopped = false;
  function stop() {
    if (stopped) return;
    stopped = true;
    io.disconnect();
    renderer.setAnimationLoop(null);
    cv.removeEventListener('pointerdown', onDown);
    cv.removeEventListener('pointermove', onMove);
    cv.removeEventListener('pointerup', onUp);
    cv.removeEventListener('pointercancel', onUp);
    mesh.geometry.dispose();
    setting?.dispose();
    mat.dispose();
    metalMat.dispose();
    meleeMat.dispose();
    envTex.dispose();
    blurTex.dispose();
    pipeline?.dispose();
    renderer.dispose();
  }
  /* nothing is drawn until the worker has sent the light and the cut, and the shaders are prepared off the frame:
     the first frame then comes out complete and on time */
  await Promise.all([lightReady, cutReady]);
  /* where the light and cut were built (worker or page), for the tests */
  wrap.dataset.built = dataSource.light;
  update(true);
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compiled at the first frame instead */
  }
  if (!cv.isConnected) {
    stop();
    return null;
  }
  return {
    backend: gpu ? 'webgpu' : 'webgl2',
    canvas: cv,
    hdr,
    get spectral() {
      return lv.spectral;
    },
    setCut,
    setLight: name => void loadLight(name),
    setMetal,
    shown,
    startSpin: () => {
      if (!st.drag && !st.vy) st.vy = 0.0035;
    },
    stop,
    check,
    begin,
  };
}
