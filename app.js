(() => {
  const qs = (s, p=document) => p.querySelector(s);
  const qsa = (s, p=document) => Array.from(p.querySelectorAll(s));

  let slides = [];
  let currentIndex = 0;
  let isWheelLocked = false;
  let observer;

  const deck = qs('#deck');
  const sideDots = qs('#sideDots');
  const topProgress = qs('#topProgressBar');
  const prevBtn = qs('#prevBtn');
  const nextBtn = qs('#nextBtn');
  const exportBtn = qs('#exportPdfBtn');
  const topNav = qs('#topNav');
  const brandTitle = qs('#brandTitle');

  function setTopOffsetVar() {
    const navH = topNav ? topNav.offsetHeight : 0;
    document.documentElement.style.setProperty('--topOffset', (navH) + 'px');
  }

  function setCompactMode() {
    const h = window.innerHeight;
    if (h < 720) {
      document.body.classList.add('compact');
    } else {
      document.body.classList.remove('compact');
    }
  }

  function clamp(num, min, max){ return Math.max(min, Math.min(max, num)); }

  function fitTypographyForSlide(slide){
    if (!slide) return;
    const content = slide.querySelector('.slideContent');
    if (!content) return;
    // Reset scale first
    slide.style.setProperty('--textScale', '1');

    const maxScale = 1.08;
    const minScale = 0.85;
    const step = 0.02;

    // Ensure measurements after layout
    const fits = () => content.scrollHeight <= content.clientHeight;

    // Reduce scale if overflowing
    let scale = 1.0;
    let guard = 0;
    while (!fits() && scale > minScale && guard < 50){
      scale -= step;
      slide.style.setProperty('--textScale', String(scale));
      guard++;
    }

    // If there is plenty of free space, gently increase scale
    // Only expand if content uses less than ~70% of height
    guard = 0;
    const enoughSpace = () => (content.scrollHeight / content.clientHeight) < 0.70;
    while (fits() && enoughSpace() && scale < maxScale && guard < 50){
      scale += step;
      slide.style.setProperty('--textScale', String(scale));
      guard++;
    }

    // Final clamp
    scale = clamp(scale, minScale, maxScale);
    slide.style.setProperty('--textScale', String(scale));
  }

  function fitTypography(){
    slides.forEach(s => fitTypographyForSlide(s));
  }

  function updateProgressUI(){
    if (!slides.length) return;
    const pct = (currentIndex / (slides.length - 1)) * 100;
    if (topProgress) topProgress.style.width = pct + '%';

    // Update side dots aria + active
    qsa('button', sideDots).forEach((btn, i) => {
      if (i === currentIndex){
        btn.classList.add('active');
        btn.setAttribute('aria-current', 'true');
      } else {
        btn.classList.remove('active');
        btn.removeAttribute('aria-current');
      }
    });

    // Update nav button disabled states
    if (prevBtn) prevBtn.disabled = currentIndex === 0;
    if (nextBtn) nextBtn.disabled = currentIndex === slides.length - 1;
  }

  function scrollToIndex(index, behavior='smooth'){
    index = clamp(index, 0, slides.length - 1);
    const slide = slides[index];
    if (!slide) return;
    currentIndex = index;
    slide.scrollIntoView({ block: 'start', behavior });
    updateProgressUI();
  }

  function goNext(){ scrollToIndex(currentIndex + 1); }
  function goPrev(){ scrollToIndex(currentIndex - 1); }

  function setupObserver(){
    if (!deck) return;
    if (observer) observer.disconnect();
    observer = new IntersectionObserver((entries) => {
      // Identify the most visible slide
      let maxEntry = null;
      entries.forEach(e => {
        const ratio = e.intersectionRatio;
        if (!maxEntry || ratio > maxEntry.intersectionRatio) maxEntry = e;
      });
      if (maxEntry && maxEntry.isIntersecting){
        slides.forEach(s => s.classList.remove('is-active'));
        const el = maxEntry.target;
        el.classList.add('is-active');
        currentIndex = slides.indexOf(el);
        updateProgressUI();
        // Fit type for the active slide in case layout changed
        fitTypographyForSlide(el);
      }
    }, { root: deck, threshold: [0.55, 0.75, 0.98] });

    slides.forEach(s => observer.observe(s));
  }

  function createEl(tag, cls, attrs={}){
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k, v));
    return el;
  }

  function addAnim(el, i){
    if (!el) return el;
    el.setAttribute('data-animate', '');
    el.style.setProperty('--i', i);
    return el;
  }

  function buildTitleSlide(s){
    const slide = createEl('section', 'slide type-title');
    const wrap = createEl('div', 'slideWrap card');
    const content = createEl('div', 'slideContent');

    const k = createEl('div', 'eyebrow');
    k.textContent = (window.__deckMeta && window.__deckMeta.theme) ? (window.__deckMeta.theme + ' theme') : 'Deck';
    addAnim(k, 0);

    const h = createEl('h1', 'headline grad');
    h.textContent = s.headline || '';
    addAnim(h, 1);

    if (s.subheadline){
      const sh = createEl('p', 'subheadline');
      sh.textContent = s.subheadline;
      addAnim(sh, 2);
      content.append(k, h, sh);
    } else {
      content.append(k, h);
    }

    wrap.appendChild(content);
    slide.appendChild(wrap);
    return slide;
  }

  function buildSectionSlide(s){
    const slide = createEl('section', 'slide type-section');
    const wrap = createEl('div', 'slideWrap card section');
    const content = createEl('div', 'slideContent');

    const label = createEl('div', 'eyebrow');
    label.textContent = 'Section';
    addAnim(label, 0);

    const h = createEl('h2', 'headline grad');
    h.textContent = s.headline || '';
    addAnim(h, 1);

    if (s.subheadline){
      const sh = createEl('p', 'subheadline');
      sh.textContent = s.subheadline;
      addAnim(sh, 2);
      content.append(label, h, sh);
    } else {
      content.append(label, h);
    }

    wrap.appendChild(content);
    slide.appendChild(wrap);
    return slide;
  }

  function buildContentSlide(s){
    const slide = createEl('section', 'slide type-content');
    const wrap = createEl('div', 'slideWrap card');
    const content = createEl('div', 'slideContent');

    const header = createEl('div', 'headerRow');
    const h = createEl('h3', 'headline');
    h.textContent = s.headline || '';
    addAnim(h, 0);
    header.appendChild(h);

    const grid = createEl('div', 'contentGrid');

    const left = createEl('div', 'col left');
    if (Array.isArray(s.bullets) && s.bullets.length){
      const ul = createEl('ul', 'bullets');
      s.bullets.slice(0,6).forEach((b, idx) => {
        const li = createEl('li');
        li.textContent = b;
        addAnim(li, idx + 1);
        ul.appendChild(li);
      });
      left.appendChild(ul);
    }

    const right = createEl('div', 'col right');
    const aside = createEl('div', 'asideCard');
    if (s.note){
      const t = createEl('div', 'asideTitle grad');
      t.textContent = 'Insight';
      const p = createEl('p', 'asideText');
      p.textContent = s.note;
      addAnim(t, 2);
      addAnim(p, 3);
      aside.append(t, p);
    } else {
      // Decorative placeholder to keep grid balanced on widescreen
      const deco = createEl('div', 'asideDeco');
      addAnim(deco, 2);
      aside.appendChild(deco);
    }
    right.appendChild(aside);

    grid.append(left, right);

    content.append(header, grid);
    wrap.appendChild(content);
    slide.appendChild(wrap);
    return slide;
  }

  function buildClosingSlide(s){
    const slide = createEl('section', 'slide type-closing');
    const wrap = createEl('div', 'slideWrap card closing');
    const content = createEl('div', 'slideContent');

    const h = createEl('h2', 'headline grad');
    h.textContent = s.headline || 'Thank you';
    addAnim(h, 0);

    if (s.subheadline){
      const sh = createEl('p', 'subheadline');
      sh.textContent = s.subheadline;
      addAnim(sh, 1);
      content.append(h, sh);
    } else {
      content.append(h);
    }

    wrap.appendChild(content);
    slide.appendChild(wrap);
    return slide;
  }

  function buildSlides(data){
    if (!deck) return;
    deck.innerHTML = '';

    if (data && data.meta) {
      window.__deckMeta = data.meta;
      if (brandTitle && data.meta.title) brandTitle.textContent = data.meta.title;
      document.documentElement.setAttribute('data-theme', data.meta.theme || 'blue');
    }

    const built = [];
    (data.slides || []).forEach((s) => {
      let el = null;
      switch (s.type){
        case 'title': el = buildTitleSlide(s); break;
        case 'section': el = buildSectionSlide(s); break;
        case 'closing': el = buildClosingSlide(s); break;
        case 'content':
        default:
          el = buildContentSlide(s); break;
      }
      if (el){
        deck.appendChild(el);
        built.push(el);
      }
    });

    slides = built;

    // Setup side dots
    if (sideDots){
      sideDots.innerHTML = '';
      slides.forEach((s, i) => {
        const b = document.createElement('button');
        b.className = 'dot';
        b.type = 'button';
        b.setAttribute('aria-label', 'Go to slide ' + (i+1));
        b.addEventListener('click', () => scrollToIndex(i));
        sideDots.appendChild(b);
      });
    }

    // Initial states
    if (slides[0]) slides[0].classList.add('is-active');

    updateProgressUI();
    setupObserver();
    setTimeout(() => fitTypography(), 30);
  }

  function setupNav(){
    if (prevBtn) prevBtn.addEventListener('click', goPrev);
    if (nextBtn) nextBtn.addEventListener('click', goNext);

    document.addEventListener('keydown', (e) => {
      if (['INPUT','TEXTAREA','SELECT','BUTTON'].includes(e.target.tagName)) return;
      const key = e.key;
      if (key === ' '){
        e.preventDefault();
        if (e.shiftKey) goPrev(); else goNext();
      } else if (key === 'ArrowRight' || key === 'PageDown'){
        goNext();
      } else if (key === 'ArrowLeft' || key === 'PageUp'){
        goPrev();
      } else if (key === 'Home'){
        scrollToIndex(0);
      } else if (key === 'End'){
        scrollToIndex(slides.length - 1);
      }
    });

    // Wheel/trackpad navigation with debounce and inner scroll allowance
    window.addEventListener('wheel', (e) => {
      if (isWheelLocked) return; // throttle

      // Allow inner scrollable areas first
      const path = e.composedPath ? e.composedPath() : (e.path || []);
      let scroller = null;
      for (const node of path){
        if (!node || !node.closest) continue;
        if (node === document || node === window) break;
        if (node instanceof HTMLElement){
          const style = getComputedStyle(node);
          const canScrollY = /(auto|scroll)/.test(style.overflowY);
          if (canScrollY && node.scrollHeight > node.clientHeight){
            scroller = node; break;
          }
        }
      }
      if (scroller){
        const delta = e.deltaY;
        const atTop = Math.round(scroller.scrollTop) <= 0;
        const atBottom = Math.round(scroller.scrollTop + scroller.clientHeight) >= (scroller.scrollHeight - 1);
        if ((delta < 0 && !atTop) || (delta > 0 && !atBottom)){
          // let it scroll normally inside
          return;
        }
      }

      // Otherwise navigate slides
      isWheelLocked = true;
      if (e.deltaY > 0) goNext(); else goPrev();
      setTimeout(() => { isWheelLocked = false; }, 400);
    }, { passive: true });

    window.addEventListener('resize', () => {
      setTopOffsetVar();
      setCompactMode();
      fitTypography();
    });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => { setTopOffsetVar(); setCompactMode(); fitTypography(); }, 80);
    });
  }

  async function setupPdfExport(){
    if (!exportBtn) return;
    const loadScript = (src) => new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });

    exportBtn.addEventListener('click', async () => {
      try {
        exportBtn.disabled = true;
        const origLabel = exportBtn.textContent;
        exportBtn.textContent = 'Exporting…';
        document.body.classList.add('exportingPdf');

        // Force all slides visible for consistency
        slides.forEach(s => s.classList.add('is-active'));

        // Load libs
        if (!window.html2canvas) {
          await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
        }
        if (!window.jspdf || !window.jspdf.jsPDF) {
          await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
        }

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'px', format: [1920, 1080] });

        // Create stage once
        let stage = qs('#pdfStage');
        if (!stage){
          stage = document.createElement('div');
          stage.id = 'pdfStage';
          document.body.appendChild(stage);
        }

        // Helper to clear stage content
        const empty = (el) => { while (el.firstChild) el.removeChild(el.firstChild); };

        // Clone bg layers into stage
        function cloneBackgroundLayers(into){
          const bgs = qsa('.bgLayer');
          bgs.forEach(bg => into.appendChild(bg.cloneNode(true)));
        }

        for (let i = 0; i < slides.length; i++){
          empty(stage);
          cloneBackgroundLayers(stage);
          const clone = slides[i].cloneNode(true);
          clone.classList.add('is-active');
          // Remove any IDs in clone to avoid conflicts
          clone.removeAttribute('id');
          stage.appendChild(clone);

          // Capture
          const scale = Math.max(window.devicePixelRatio || 1, 2);
          const canvas = await window.html2canvas(stage, {
            backgroundColor: '#050611',
            scale,
            width: 1920,
            height: 1080,
            windowWidth: 1920,
            windowHeight: 1080,
            useCORS: true
          });

          const imgData = canvas.toDataURL('image/png');
          if (i > 0) pdf.addPage([1920,1080], 'landscape');
          pdf.addImage(imgData, 'PNG', 0, 0, 1920, 1080);
        }

        pdf.save('FlowPitch.pdf');

      } catch (err) {
        console.error(err);
        alert('PDF export failed. Please allow cdnjs.cloudflare.com or self-host the libraries.');
      } finally {
        document.body.classList.remove('exportingPdf');
        if (exportBtn){ exportBtn.disabled = false; exportBtn.textContent = 'Export PDF'; }
        // Re-activate only the visible slide
        slides.forEach((s, idx) => s.classList.toggle('is-active', idx === currentIndex));
      }
    });
  }

  async function init(){
    setTopOffsetVar();
    setCompactMode();
    setupNav();
    setupPdfExport();

    try {
      const res = await fetch('./content.json?ts=' + Date.now(), { cache: 'no-store' });
      const data = await res.json();
      buildSlides(data);

      // Ensure first slide in view
      scrollToIndex(0, 'auto');
    } catch (e) {
      console.error('Failed to load content.json', e);
      if (deck){
        deck.innerHTML = '<section class="slide type-content"><div class="slideWrap card"><div class="slideContent"><h3 class="headline">Failed to load content</h3><p>Please ensure content.json is present.</p></div></div></section>';
        slides = qsa('.slide', deck);
        setupObserver();
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
