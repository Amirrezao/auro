import { RM } from '../data/catalogue';
import type { Sheen } from '../fx/sheen';

/* ===== 14. WebGPU: HDR glints on product photographs (high dynamic range screens only) ===== */
export const MIRROR = /[?&]mirror/.test(location.search);
const HDR =
  (typeof matchMedia === 'function' && matchMedia('(dynamic-range: high)').matches) ||
  /[?&]hdr/.test(location.search);
/* The graphics device is asked for only on a high-dynamic-range screen, and only when the first glint is needed:
   on every other screen nothing here touches the GPU. */
let gpuAsk: Promise<GPUDevice | null> | null = null;
const gpu = () =>
  (gpuAsk ??= (async () => {
    try {
      if (!navigator.gpu || RM) return null;
      const a = await navigator.gpu.requestAdapter();
      if (!a) return null;
      const d = await a.requestDevice();
      d.lost.then(() => {});
      return d;
    } catch (e) {
      return null;
    }
  })());
const GLINT_WGSL = `struct U{m:vec2f,tm:f32,k:f32,fit:vec4f};
@group(0) @binding(0) var<uniform> u:U;@group(0) @binding(1) var sm:sampler;@group(0) @binding(2) var tx:texture_2d<f32>;
struct VO{@builtin(position) p:vec4f,@location(0) uv:vec2f};
@vertex fn vs(@builtin(vertex_index) i:u32)->VO{var p=array<vec2f,3>(vec2f(-1.,-1.),vec2f(3.,-1.),vec2f(-1.,3.));var o:VO;o.p=vec4f(p[i],0.,1.);o.uv=vec2f(p[i].x*.5+.5,.5-p[i].y*.5);return o;}
fn h(p:vec2f)->f32{return fract(sin(dot(p,vec2f(127.1,311.7)))*43758.5453);}
@fragment fn fs(i:VO)->@location(0) vec4f{let q=(i.uv-u.fit.xy)/u.fit.zw;let c=textureSample(tx,sm,clamp(q,vec2f(0.),vec2f(1.)));if(c.a<.02||q.x<0.||q.y<0.||q.x>1.||q.y>1.){return vec4f(0.);}
 let l=dot(c.rgb,vec3f(.299,.587,.114));let cell=floor(q*150.);let r=h(cell);
 let tw=pow(max(0.,sin(u.tm*2.2+r*40.)),26.);let sp=step(.82,r)*tw*pow(l,3.);
 let d=distance(vec2f(i.uv.x,1.-i.uv.y),u.m);let near=exp(-d*d*8.);
 let v=sp*(.5+near*1.5)*smoothstep(.8,.98,c.a)*u.k;return vec4f(vec3f(1.,.98,.95)*v*3.,0.);}`;
let glintPipe: GPURenderPipeline | null = null;
export async function glintAttach(s: Sheen) {
  if (!HDR) return;
  const dev = await gpu();
  if (!dev || !s.cv.isConnected) return;
  try {
    const cv = document.createElement('canvas');
    cv.className = 'sheen glint';
    cv.setAttribute('aria-hidden', 'true');
    const ctx = cv.getContext('webgpu')!;
    ctx.configure({
      device: dev,
      format: 'rgba16float',
      alphaMode: 'premultiplied',
      toneMapping: { mode: 'extended' },
    });
    if (!glintPipe) {
      const mod = dev.createShaderModule({ code: GLINT_WGSL });
      glintPipe = dev.createRenderPipeline({
        layout: 'auto',
        vertex: { module: mod, entryPoint: 'vs' },
        fragment: {
          module: mod,
          entryPoint: 'fs',
          targets: [
            {
              format: 'rgba16float',
              blend: {
                color: { srcFactor: 'one', dstFactor: 'one' },
                alpha: { srcFactor: 'one', dstFactor: 'one' },
              },
            },
          ],
        },
        primitive: { topology: 'triangle-list' },
      });
    }
    const bm = await createImageBitmap(s.img);
    const tex = dev.createTexture({
      size: [bm.width, bm.height],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    dev.queue.copyExternalImageToTexture({ source: bm }, { texture: tex, premultipliedAlpha: false }, [
      bm.width,
      bm.height,
    ]);
    const ub = dev.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const bg = dev.createBindGroup({
      layout: glintPipe!.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: ub } },
        { binding: 1, resource: dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
        { binding: 2, resource: tex.createView() },
      ],
    });
    s.cv.insertAdjacentElement('afterend', cv);
    s.g = {
      cv,
      ctx,
      ub,
      bg,
      dev,
      tex,
      draw(W: number, H: number, mx: number, my: number, t: number) {
        if (cv.width !== W) {
          cv.width = W;
          cv.height = H;
        }
        const f = s.fit || [0, 0, 1, 1];
        dev.queue.writeBuffer(ub, 0, new Float32Array([mx, my, t, 1, f[0], f[1], f[2], f[3]]));
        const e = dev.createCommandEncoder(),
          p = e.beginRenderPass({
            colorAttachments: [
              {
                view: ctx.getCurrentTexture().createView(),
                clearValue: { r: 0, g: 0, b: 0, a: 0 },
                loadOp: 'clear',
                storeOp: 'store',
              },
            ],
          });
        p.setPipeline(glintPipe!);
        p.setBindGroup(0, bg);
        p.draw(3);
        p.end();
        dev.queue.submit([e.finish()]);
        if (window.__gsnap === 1) window.__gsnap = cv.toDataURL();
      },
      kill() {
        try {
          ctx.unconfigure();
          tex.destroy();
        } catch (e) {}
        cv.remove();
      },
    };
  } catch (e) {
    console.warn('glint', e);
  }
}
