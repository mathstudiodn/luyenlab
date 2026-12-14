// Phone exam viewport only. The page shell follows the actual visible area,
// not the large layout viewport (which can extend underneath Safari's chrome).
(() => {
  const query = '(pointer: coarse) and (hover: none) and (max-width: 600px), (pointer: coarse) and (hover: none) and (orientation: landscape) and (max-width: 1000px) and (max-height: 500px)';
  const phones = window.matchMedia(query);
  const root = document.documentElement;
  const body = document.body;
  const viewport = window.visualViewport;
  let active = false, compact = false, frame = 0;

  const set = (key, value) => {
    if (root.style.getPropertyValue(key) !== value) root.style.setProperty(key, value);
  };
  function sync() {
    frame = 0;
    if (!phones.matches || body.dataset.page !== 'exam') {
      if (!active) return; // Do not touch the viewport on desktop/tablet or other pages.
      active = compact = false;
      root.classList.remove('tmath-mobile-exam', 'tmath-mobile-exam-short');
      root.style.removeProperty('--tmath-exam-visible-height');
      root.style.removeProperty('--tmath-exam-visible-top');
      body.scrollTop = 0;
      return;
    }
    if (!active) {
      active = true;
      root.classList.add('tmath-mobile-exam');
      // An exam can be opened from a practice menu that was already scrolled.
      // Clear that document scroll on entry, never on individual answer changes.
      window.scrollTo(0, 0);
    }
    // Keep native pinch zoom functional. Do not reflow the exam into the tiny
    // visual viewport while the user is intentionally zooming the page.
    const zoomed = viewport && Math.abs(viewport.scale - 1) > 0.01;
    const usable = !zoomed && viewport && Number.isFinite(viewport.height) && viewport.height > 0;
    const height = usable ? viewport.height : window.innerHeight;
    if (usable) {
      set('--tmath-exam-visible-height', Math.floor(height) + 'px');
      // The shell is in document flow, so use the document-relative pageTop.
      // offsetTop alone is relative to the layout viewport and misses root scrolling.
      const top = Number.isFinite(viewport.pageTop) ? viewport.pageTop : (window.scrollY || 0) + (Number.isFinite(viewport.offsetTop) ? viewport.offsetTop : 0);
      set('--tmath-exam-visible-top', Math.max(0, Math.floor(top)) + 'px');
    } else {
      root.style.removeProperty('--tmath-exam-visible-height');
      root.style.removeProperty('--tmath-exam-visible-top');
    }
    // In very short viewports (e.g. landscape with the keyboard open), allow
    // the shell itself to scroll rather than squeezing the question to zero.
    const short = !zoomed && height < 300;
    root.classList.toggle('tmath-mobile-exam-short', short);
    if (compact && !short) body.scrollTop = 0;
    compact = short;
  }
  function schedule() {
    if (!frame) frame = window.requestAnimationFrame(sync);
  }
  new MutationObserver(schedule).observe(body, {attributes: true, attributeFilter: ['data-page']});
  if (phones.addEventListener) phones.addEventListener('change', schedule);
  else phones.addListener(schedule);
  window.addEventListener('resize', schedule, {passive: true});
  window.addEventListener('orientationchange', schedule, {passive: true});
  window.addEventListener('pageshow', schedule);
  if (viewport) {
    viewport.addEventListener('resize', schedule, {passive: true});
    viewport.addEventListener('scroll', schedule, {passive: true});
  }
  schedule();
})();
