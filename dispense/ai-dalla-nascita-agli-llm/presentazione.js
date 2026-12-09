(() => {
  const slides = [...document.querySelectorAll('.slide')];
  const header = document.querySelector('.header');
  const deck = document.querySelector('.deck');
  const controls = document.querySelector('.controls-shell');
  const previous = document.querySelector('#previous');
  const next = document.querySelector('#next');
  const current = document.querySelector('#current');
  const progress = document.querySelector('#progress');
  const announcement = document.querySelector('#announcement');
  const index = document.querySelector('#indice');
  const indexButton = document.querySelector('#open-index');
  const indexLinks = [...index.querySelectorAll('.index a')];
  const viewButton = document.querySelector('#change-view');
  const fullscreenButton = document.querySelector('#fullscreen');
  const printButton = document.querySelector('#print');
  const desktop = window.matchMedia('(min-width: 761px)');
  let position = 0;
  let step = 0;
  let original = false;

  function fitSlide() {
    const slide = slides[position];
    slide.classList.remove('compact');
    if (original || !desktop.matches) return;
    const { marginTop, marginBottom } = getComputedStyle(deck);
    const available = window.innerHeight - header.offsetHeight - controls.offsetHeight
      - parseFloat(marginTop) - parseFloat(marginBottom);
    slide.classList.toggle('compact', slide.offsetHeight > available);
  }

  function updateReveals(animate = false) {
    const reveals = [...slides[position].querySelectorAll('[data-reveal]')];
    for (const element of reveals) {
      element.hidden = Number(element.dataset.reveal) > step;
      element.classList.toggle('reveal-in', animate && Number(element.dataset.reveal) === step);
    }
    const more = reveals.some(element => element.hidden);
    next.textContent = more && !original ? 'Mostra altro' : 'Successiva';
    next.disabled = position === slides.length - 1 && (!more || original);
    previous.disabled = position === 0 && step === 0;
    fitSlide();
  }

  function show(target, options = {}) {
    const { historyEntry = false, focus = false, complete = false } = options;
    if (!Number.isInteger(target) || target < 0 || target >= slides.length) return;
    position = target;
    step = complete ? Number(slides[target].dataset.steps) : 0;
    slides.forEach((slide, number) => { slide.hidden = number !== target; });
    const slide = slides[target];
    slide.querySelector('.web-view').hidden = original;
    const originalSlide = slide.querySelector('.original');
    if (originalSlide) originalSlide.hidden = !original;
    index.querySelector('[aria-current]')?.removeAttribute('aria-current');
    indexLinks[target].setAttribute('aria-current', 'location');
    current.textContent = `${target + 1} / ${slides.length}`;
    progress.value = target + 1;
    announcement.textContent = `Slide ${target + 1} di ${slides.length}. ${slide.dataset.title}`;
    if (historyEntry && location.hash !== `#${slide.id}`) history.pushState(null, '', `#${slide.id}`);
    updateReveals();
    if (focus) slide.querySelector(original ? '.original-title' : '.slide-title').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function move(direction) {
    const count = Number(slides[position].dataset.steps);
    if (!original && direction > 0 && step < count) {
      step += 1;
      updateReveals(true);
      announcement.textContent = `Passaggio ${step} di ${count}`;
      const reveal = slides[position].querySelector(`[data-reveal="${step}"]`);
      if (reveal?.getBoundingClientRect().bottom > controls.getBoundingClientRect().top) {
        reveal.scrollIntoView({ block: 'center' });
      }
      return;
    }
    if (!original && direction < 0 && step > 0) {
      step -= 1;
      updateReveals();
      announcement.textContent = step ? `Passaggio ${step} di ${count}` : 'Inizio della slide';
      return;
    }
    show(position + direction, { historyEntry: true, complete: direction < 0 });
  }

  function slideFromHash() {
    const match = /^#(?:slide-)?(\d+)$/.exec(location.hash);
    const target = match ? Number(match[1]) - 1 : 0;
    return target >= 0 && target < slides.length ? target : 0;
  }

  function openIndex() {
    const link = indexLinks[position];
    link.closest('details').open = true;
    index.showModal();
    link.focus();
  }

  function toggleView() {
    original = !original;
    viewButton.setAttribute('aria-pressed', String(original));
    document.body.classList.toggle('show-original', original);
    const slide = slides[position];
    slide.querySelector('.web-view').hidden = original;
    slide.querySelector('.original').hidden = !original;
    announcement.textContent = original ? 'Vista PowerPoint' : 'Vista HTML';
    updateReveals();
    window.scrollTo(0, 0);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      announcement.textContent = 'Schermo intero non disponibile in questo browser.';
    }
  }

  function loadPrintImages() {
    const images = [...deck.querySelectorAll('.web-view img')];
    for (const image of images) image.loading = 'eager';
    return images;
  }

  previous.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  indexButton.addEventListener('click', openIndex);
  viewButton?.addEventListener('click', toggleView);
  fullscreenButton.addEventListener('click', toggleFullscreen);
  printButton.addEventListener('click', async () => {
    printButton.disabled = true;
    await Promise.allSettled(loadPrintImages().map(image => image.decode()));
    printButton.disabled = false;
    window.print();
  });
  window.addEventListener('beforeprint', loadPrintImages);
  document.addEventListener('fullscreenchange', () => {
    fullscreenButton.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
  });
  index.addEventListener('click', event => {
    const link = event.target.closest('.index a');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    index.close();
    show(indexLinks.indexOf(link), { historyEntry: true, focus: true, complete: true });
  });
  window.addEventListener('hashchange', () => {
    if (location.hash === '#presentazione') return;
    show(slideFromHash(), { complete: true });
  });
  window.addEventListener('resize', fitSlide);
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || index.open) return;
    const target = event.target instanceof Element ? event.target : document.activeElement;
    if (target?.closest('input, textarea, select, [contenteditable], [data-slide-scroll]')) return;
    const key = event.key.toLowerCase();
    if (key === 'arrowright' || key === 'arrowleft' || key === 'pageup' || key === 'pagedown') {
      event.preventDefault();
      move(key === 'arrowright' || key === 'pagedown' ? 1 : -1);
    } else if (key === ' ' && !target?.closest('a, button, summary')) {
      event.preventDefault();
      move(1);
    } else if (key === 'i') {
      openIndex();
    } else if (key === 'f' && !fullscreenButton.hidden) {
      toggleFullscreen();
    }
  });

  controls.hidden = false;
  indexButton.hidden = printButton.hidden = false;
  if (viewButton) viewButton.hidden = false;
  fullscreenButton.hidden = !document.fullscreenEnabled;
  document.body.classList.add('interactive');
  show(slideFromHash(), { complete: Boolean(location.hash) });
})();
