/* "See it at true size": the solitaire chosen in the atelier, exported as USDZ and opened in AR Quick Look on iPhone
   and iPad. Built in the browser from the same cut and setting code as the 3D view, at real scale (1 scene unit is
   3.78 mm), standing upright with its band on the table. Quick Look draws with its own standard materials, not with
   this site's light tracing: the stone is a clear, slightly tinted glass of the right refractive index and the metal
   a polished metal of the alloy's colour, so the size and the shape are exact, the sparkle is approximate.
   Loaded only when the visitor asks; shown only where Safari supports rel="ar". */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
} from 'three';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { GRADE_PAVILION, solid, type CutName } from './cuts';
import { STONES, pavilionFor, scaleFor, type StoneName } from './gems';
import { METALS, f0, type MetalName } from './metals';
import { buildSetting } from './setting';

export interface ArSpec {
  cut: CutName;
  ct: number;
  /** cut grade 0 (Fair) to 3 (Excellent) */
  grade: number;
  metal: MetalName;
  stone?: StoneName;
}

/** metres per scene unit */
export const METRES = 0.00378;

export function arScene(spec: ArSpec): Group {
  const stone = STONES[spec.stone ?? 'diamond'];
  const cut = solid(spec.cut, undefined, (GRADE_PAVILION[spec.grade] ?? 0) + pavilionFor(stone));
  const S = scaleFor(stone, spec.ct);

  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(cut.position, 3));
  g.setAttribute('normal', new BufferAttribute(cut.normal, 3));
  /* the stone's own colour: what is left of white light after crossing it once */
  const t = stone.absorb.map(a => Math.exp(-a * 1.6));
  const glass = new MeshPhysicalMaterial({
    color: new Color().setRGB(t[0], t[1], t[2]),
    metalness: 0,
    roughness: 0,
    transparent: true,
    opacity: 0.28,
    ior: stone.nD,
  });
  const gem = new Mesh(g, glass);
  gem.scale.setScalar(S);

  /* the metal's colour is its reflectance straight on */
  const m = METALS[spec.metal];
  const r = f0(m);
  const metal = new MeshStandardMaterial({
    color: new Color().setRGB(r[0], r[1], r[2]),
    metalness: 1,
    roughness: 0.16,
  });
  const setting = buildSetting(cut, S, 0, cut.box.min[1] * S, metal, true);

  const ring = new Group();
  ring.add(gem, setting.group);
  /* stand it on the table: the lowest point of the band at zero, real size in metres */
  ring.updateMatrixWorld(true);
  let low = Infinity;
  ring.traverse(o => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld);
    low = Math.min(low, b.min.y);
  });
  ring.position.y = -low;
  const root = new Group();
  root.add(ring);
  root.scale.setScalar(METRES);
  return root;
}

export async function usdz(spec: ArSpec): Promise<Uint8Array> {
  const scene = arScene(spec);
  scene.updateMatrixWorld(true);
  return new USDZExporter().parseAsync(scene, { quickLookCompatible: true });
}

export const arSupported = () =>
  typeof document !== 'undefined' && document.createElement('a').relList.supports('ar');

/** Opens AR Quick Look with the stone at true size (scaling off). */
export async function openAR(spec: ArSpec, preview: string): Promise<void> {
  const bytes = await usdz(spec);
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'model/vnd.usdz+zip' }));
  const a = document.createElement('a');
  a.rel = 'ar';
  /* Quick Look must not let the visitor pinch the stone bigger: the point is its real size */
  a.href = url + '#allowsContentScaling=0';
  const img = document.createElement('img');
  img.src = preview;
  img.alt = '';
  a.appendChild(img);
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 60000);
}
