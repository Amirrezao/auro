/* Optical alignment for large headings. A letter's ink does not start where its box starts: a C or an S sits a few
   pixels in, an A, J or V hangs a little out, and at display sizes that is visible as headings that do not line up with
   the text under them. For each large heading this measures where the first letter's ink really begins (canvas
   measureText, in the heading's own font and size) and shifts the first line by exactly that much, so the ink of every
   heading starts on the same line as the body text. */
const MIN_SIZE = 40;
const ctx = document.createElement('canvas').getContext('2d');

function firstLetter(el: HTMLElement): string {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if ((n.parentElement as HTMLElement | null)?.closest('.sr,.vh')) continue;
    const t = n.textContent?.trimStart();
    if (t) return [...t][0]!;
  }
  return '';
}

function align(el: HTMLElement) {
  if (!ctx) return;
  el.style.textIndent = '';
  const cs = getComputedStyle(el);
  const size = parseFloat(cs.fontSize);
  if (size < MIN_SIZE || cs.textAlign === 'center' || cs.direction === 'rtl') return;
  const ch = firstLetter(el);
  if (!ch) return;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`;
  /* actualBoundingBoxLeft: how far the ink reaches left of the pen position (negative when it starts to the right) */
  const offset = ctx.measureText(ch).actualBoundingBoxLeft;
  if (Math.abs(offset) > 0.5 && Math.abs(offset) < size * 0.2) el.style.textIndent = `${offset.toFixed(1)}px`;
}

function run() {
  document.querySelectorAll<HTMLElement>('main h1, main h2, main .bigpr').forEach(align);
}

export function setup() {
  document.fonts?.ready.then(run);
  run();
  document.addEventListener('auro:drawn', () => requestAnimationFrame(run));
  let t = 0;
  addEventListener('resize', () => {
    clearTimeout(t);
    t = window.setTimeout(run, 150);
  });
}
