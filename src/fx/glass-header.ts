export function setup() {
  /* ===== 12. liquid glass header ===== */
  (function () {
    const top = document.querySelector<HTMLElement>('.top');
    if (!top) return;
    const chromium = !!window.chrome && CSS.supports('backdrop-filter', 'blur(1px)');
    if (!chromium) {
      document.documentElement.classList.add('lg-soft');
      return;
    }
    const NS = 'http://www.w3.org/2000/svg',
      svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.position = 'absolute';
    svg.innerHTML =
      '<filter id="lgf" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB" filterUnits="userSpaceOnUse"><feImage id="lgm" x="0" y="0" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="56" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.appendChild(svg);
    const fe = svg.querySelector('#lgm')!,
      fl = svg.querySelector('#lgf')!;
    let resizeT: ReturnType<typeof setTimeout> | undefined;
    function build() {
      const w = top!.offsetWidth,
        h = top!.offsetHeight;
      if (!w || !h) return;
      const c = document.createElement('canvas');
      c.width = Math.ceil(w / 2);
      c.height = Math.ceil(h / 2);
      const x = c.getContext('2d')!,
        im = x.createImageData(c.width, c.height),
        d = im.data;
      for (let j = 0; j < c.height; j++) {
        const v = j / (c.height - 1);
        for (let i = 0; i < c.width; i++) {
          const u = i / (c.width - 1);
          const ey = Math.pow(Math.max(0, (v - 0.45) / 0.55), 2.2),
            ex = Math.pow(Math.max(0, Math.abs(u - 0.5) * 2 - 0.94) / 0.06, 2);
          const gy = 128 - ey * 110,
            gx = 128 + (u < 0.5 ? ex : -ex) * 90,
            k = (j * c.width + i) * 4;
          d[k] = gx;
          d[k + 1] = gy;
          d[k + 2] = 128;
          d[k + 3] = 255;
        }
      }
      x.putImageData(im, 0, 0);
      fe.setAttribute('href', c.toDataURL());
      fe.setAttribute('width', String(w));
      fe.setAttribute('height', String(h));
      fl.setAttribute('width', String(w));
      fl.setAttribute('height', String(h));
    }
    build();
    addEventListener('resize', () => {
      clearTimeout(resizeT);
      resizeT = setTimeout(build, 150);
    });
    document.documentElement.classList.add('lg-on');
  })();
}
