import { RM } from '../data/catalogue';
import { glintAttach } from '../three/glint-webgpu';
import { LOWP } from '../ui/overlay';

/** A glow canvas laid over one product photo. */
export interface Sheen {
  img: HTMLImageElement;
  cv: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  U: Record<'m' | 'tm' | 'k' | 'fit', WebGLUniformLocation | null>;
  /** Smoothed light position, 0 to 1. */
  mx: number;
  my: number;
  vis: boolean;
  io?: IntersectionObserver;
  seen?: number;
  r?: DOMRect;
  box?: { w: number; h: number; l: number; tp: number };
  /** Where the picture sits inside its box (object-fit: contain). */
  fit?: number[];
  /** Extra HDR sparkle layer, when WebGPU and an HDR screen are available. */
  g?: {
    cv: HTMLCanvasElement;
    ctx: GPUCanvasContext;
    ub: GPUBuffer;
    bg: GPUBindGroup;
    dev: GPUDevice;
    tex: GPUTexture;
    draw(W: number, H: number, mx: number, my: number, t: number): void;
    kill(): void;
  };
}

/* 1. WebGL light on the jewels */
const SHEEN_SEL = '.hring img, .room .pic img.main, .pstage .art img.photo, .jlayer[data-l="3"] img';
const SVS = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const SFS = `precision mediump float;varying vec2 uv;uniform sampler2D t;uniform vec2 m;uniform float tm;uniform float k;uniform vec4 fit;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 q=(uv-fit.xy)/fit.zw;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.){gl_FragColor=vec4(0.);return;}vec4 c=texture2D(t,q);float a=c.a;if(a<.02){gl_FragColor=vec4(0.);return;}
 float l=dot(c.rgb,vec3(.299,.587,.114));float spec=smoothstep(.5,1.,l);
 float d=distance(uv,m);float pool=exp(-d*d*10.)*spec*.6;
 vec2 dir=normalize(m-vec2(.5)+vec2(.0001));float band=pow(sin(dot(uv,dir)*8.-tm*.55)*.5+.5,14.)*spec*.4;
 vec2 cell=floor(q*150.);float r=h(cell);float tw=pow(max(0.,sin(tm*2.2+r*40.)),26.);float sp=step(.84,r)*tw*pow(l,4.)*1.6;
 float v=clamp((pool+band+sp)*k*smoothstep(.8,.98,a),0.,1.);gl_FragColor=vec4(vec3(1.,.97,.92)*v,v);}`;
let sheens: Sheen[] = [],
  sheenRaf = 0;
export const ptr = { x: -1, y: -1, t: 0 };
export let scrollT = 0;
function wake() {
  if (!sheenRaf && sheens.length) sheenRaf = requestAnimationFrame(sheenLoop);
}
let sheenQ: HTMLImageElement[] = [],
  sheenQT: ReturnType<typeof setTimeout> | 0 = 0;
function makeSheen(img: HTMLImageElement) {
  if (img.dataset.sheen) return;
  img.dataset.sheen = 'q';
  sheenQ.push(img);
  if (!sheenQT) sheenQT = setTimeout(sheenDrain, 0);
}
async function sheenDrain() {
  while (sheenQ.length) {
    const im = sheenQ.shift()!;
    if (im.isConnected) makeSheen0(im);
    await (globalThis.scheduler && scheduler.yield ? scheduler.yield() : new Promise(r => setTimeout(r, 0)));
  }
  sheenQT = 0;
}
function makeSheen0(img: HTMLImageElement) {
  if (img.dataset.sheen === '1') return;
  img.dataset.sheen = '1';
  const cv = document.createElement('canvas');
  cv.style.visibility = 'hidden';
  cv.className = 'sheen';
  cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return;
  const sh = (ty: number, src: string) => {
    const o = gl.createShader(ty)!;
    gl.shaderSource(o, src);
    gl.compileShader(o);
    return o;
  };
  const pr = gl.createProgram()!;
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, SVS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, SFS));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  try {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  } catch (e) {
    return;
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  img.insertAdjacentElement('afterend', cv);
  const s: Sheen = {
    img,
    cv,
    gl,
    U: {
      m: gl.getUniformLocation(pr, 'm'),
      tm: gl.getUniformLocation(pr, 'tm'),
      k: gl.getUniformLocation(pr, 'k'),
      fit: gl.getUniformLocation(pr, 'fit'),
    },
    mx: 0.5,
    my: 0.6,
    vis: true,
  };
  if ('IntersectionObserver' in window) {
    s.io = new IntersectionObserver(es => {
      s.vis = es[es.length - 1].isIntersecting;
      if (s.vis) {
        s.seen = performance.now();
        wake();
      }
    });
    s.io.observe(img);
  }
  sheens.push(s);
  if (!sheenRaf) sheenRaf = requestAnimationFrame(sheenLoop);
  glintAttach(s);
}
let sheenLast = 0,
  sheenN = 0;
function sheenLoop(t: number) {
  sheenRaf = 0;
  sheens = sheens.filter(s => {
    if (s.cv.isConnected && s.img.isConnected) return true;
    try {
      s.g && s.g.kill();
      s.io && s.io.disconnect();
      const x = s.gl.getExtension('WEBGL_lose_context');
      x && x.loseContext();
    } catch (e) {}
    s.cv.remove();
    return false;
  });
  if (!sheens.length) return;
  if (document.hidden) return;
  const VH = innerHeight;
  for (const s of sheens) {
    const b = s.img.getBoundingClientRect();
    s.vis = b.bottom > 0 && b.top < VH && b.width > 0;
    s.r = b;
  }
  if (!sheens.some(s => s.vis)) return;
  const moving = sheens.some(s => s.vis && s.img.getAnimations && s.img.getAnimations().length);
  const active = moving || (ptr.t && t - ptr.t < 1500) || t - scrollT < 600;
  if (!active && t - sheenLast < 30) {
    sheenRaf = requestAnimationFrame(sheenLoop);
    return;
  }
  sheenLast = t;
  sheenN++;
  const fresh = active || sheenN % 20 === 0;
  for (const s of sheens) {
    if (!s.vis) continue;
    const { img, cv, gl } = s;
    const anim = img.getAnimations ? img.getAnimations().length > 0 : true;
    if (anim || fresh || !s.box || t - (s.seen || 0) < 2500) {
      const w = img.offsetWidth,
        h = img.offsetHeight;
      s.box = { w, h, l: img.offsetLeft, tp: img.offsetTop };
      const cs = getComputedStyle(img);
      const tf = cs.transform === 'none' ? '' : cs.transform;
      if (cv.style.transform !== tf) cv.style.transform = tf;
      if (cv.style.opacity !== cs.opacity) cv.style.opacity = cs.opacity;
    }
    const { w, h } = s.box;
    if (!w || !h) continue;
    const dpr = Math.min(LOWP ? 1 : 2, devicePixelRatio || 1),
      W = Math.round(w * dpr),
      H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) {
      cv.width = W;
      cv.height = H;
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
    }
    const L = s.box.l + 'px',
      T = s.box.tp + 'px';
    if (cv.style.left !== L) cv.style.left = L;
    if (cv.style.top !== T) cv.style.top = T;
    if (cv.style.visibility) cv.style.visibility = '';
    const r = s.r!;
    let tx, ty;
    if (ptr.t && t - ptr.t < 4000 && ptr.x >= 0) {
      tx = (ptr.x - r.left) / r.width;
      ty = 1 - (ptr.y - r.top) / r.height;
    } else {
      tx = 0.5 + 0.3 * Math.cos(t / 2600);
      ty = 0.55 + 0.22 * Math.sin(t / 2100);
    }
    s.mx += (tx - s.mx) * 0.08;
    s.my += (ty - s.my) * 0.08;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const nw = img.naturalWidth || w,
      nh = img.naturalHeight || h,
      sc = Math.min(w / nw, h / nh),
      fw = (nw * sc) / w,
      fh = (nh * sc) / h;
    s.fit = [(1 - fw) / 2, (1 - fh) / 2, fw, fh];
    gl.uniform4f(s.U.fit, s.fit[0], s.fit[1], fw, fh);
    gl.uniform2f(s.U.m, s.mx, s.my);
    gl.uniform1f(s.U.tm, t / 1000);
    gl.uniform1f(s.U.k, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (s.g) {
      const g = s.g.cv;
      g.style.cssText = cv.style.cssText;
      s.g.draw(W, H, s.mx, s.my, t / 1000);
    }
  }
  sheenRaf = requestAnimationFrame(sheenLoop);
}
export function initSheen() {
  if (RM) return;
  document.querySelectorAll<HTMLImageElement>(SHEEN_SEL).forEach(img => {
    if (img.complete && img.naturalWidth) makeSheen(img);
    else img.addEventListener('load', () => makeSheen(img), { once: true });
  });
}

export function setup() {
  addEventListener(
    'pointermove',
    e => {
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      ptr.t = performance.now();
      wake();
    },
    { passive: true },
  );
  addEventListener(
    'scroll',
    () => {
      scrollT = performance.now();
      wake();
    },
    { passive: true },
  );
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) wake();
  });
}
