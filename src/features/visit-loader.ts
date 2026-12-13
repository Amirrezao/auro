/* The booking form is a separate part of the site: it is fetched when its section is about to be seen. */
export function setup() {
  const arm = () => {
    /* the checkout form's checking is fetched as soon as the form is on the page */
    if (document.getElementById('coform')) void import('./checkout-form').then(m => m.attach());
    const el = document.getElementById('visit-app');
    if (!el || el.dataset.ready) return;
    const go = () => {
      el.dataset.ready = '1';
      import('./visit')
        .then(m => m.mount(el))
        .catch(() => {
          delete el.dataset.ready;
          el.textContent = 'The booking form could not load. Please reload the page.';
        });
    };
    if (!('IntersectionObserver' in window)) return go();
    const io = new IntersectionObserver(
      es => {
        if (es.some(e => e.isIntersecting)) {
          io.disconnect();
          go();
        }
      },
      { rootMargin: '900px 0px' },
    );
    io.observe(el);
  };
  arm();
  document.addEventListener('auro:drawn', arm);
}
