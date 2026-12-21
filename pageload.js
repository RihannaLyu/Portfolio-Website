/* ═══════════════════════════════════════════════════════════
   PAGE LOADING — the home wall comes first; every page's pictures and videos wait until they're needed.
     • a page wakes up when it opens, or a moment earlier: when its item on the wall (or in the Index)
       is hovered, touched or focused
     • once the home wall has loaded, the other pages fill in quietly in the background, one at a time,
       so they're ready before anyone clicks (skipped on data-saver / very slow connections)
   In index.html a page's media carry data-src instead of src. Galleries show small previews
   (images/thumbs/…, ~1000px); opening a piece shows the full picture (fullSize below).
   ═══════════════════════════════════════════════════════════ */
(() => {
  // the pictures that have a gallery preview in images/thumbs/ (made by tools/shrink-images.py)
  const THUMBS = new Set(["images/Artindividuals/3minfigures.jpg", "images/Artindividuals/boundaries-1.jpg", "images/Artindividuals/boundaries-2.jpg", "images/Artindividuals/boywhodontwanthaircut.jpg", "images/Artindividuals/cycle.jpg", "images/Artindividuals/envy.jpg", "images/Artindividuals/escape.jpg", "images/Artindividuals/fearless.jpg", "images/Artindividuals/myprecious.jpg", "images/Artindividuals/reflect.jpg", "images/Artindividuals/stilllifedavid.jpg", "images/Artindividuals/thief.jpg", "images/Chinesetraditional/godless.jpg", "images/Chinesetraditional/meihua.jpg", "images/Chinesetraditional/still-life-1.jpg", "images/Chinesetraditional/still-life-3.jpg", "images/Chinesetraditional/still-life-8.jpg", "images/Chinesetraditional/zhuazi.jpg", "images/DigitalIndividuals/Welcome_LV_Collective.jpg", "images/DigitalIndividuals/newshades.jpg", "images/DigitalIndividuals/seeyousooncowboy.jpg", "images/DigitalIndividuals/spread.jpg", "images/DigitalIndividuals/uiforchef.jpg", "images/DigitalIndividuals/uiforpiano.png", "images/Faceless/fishtankface2.jpg", "images/Faceless/smileyface2.png", "images/HookdLayout/hookd-1.jpg", "images/HookdLayout/hookd-2.jpg", "images/HookdLayout/hookd-3.jpg", "images/HookdLayout/hookd-4.jpg", "images/TheDailyTexanIllustrations/AI.jpg", "images/TheDailyTexanIllustrations/doseofperfection.jpg", "images/TheDailyTexanIllustrations/lowkeydramatic.jpg", "images/TheDailyTexanIllustrations/sealed.jpg", "images/TheDailyTexanIllustrations/stateofmind.jpg", "images/TheDailyTexanIllustrations/thepillofsuccess.png", "images/above.jpg", "images/anchor.jpg", "images/below.jpg", "images/flooded.jpg", "images/floraldesign/floral4.jpg", "images/flowers-vertical.png", "images/gamedesign/facelessisland-painted.png", "images/gamedesign/facelessisland.PNG", "images/gamedesign/kungfuisland-painted.png", "images/gamedesign/kungfuisland.PNG", "images/gamedesign/lbjisland-painted.png", "images/gamedesign/lbjisland.PNG", "images/gamedesign/nianisland-painted.png", "images/gamedesign/nianisland.PNG", "images/gemini.jpg", "images/lighting/stage.jpg", "images/self-portrait.jpg", "images/software/colorstudio-thumb.jpg", "images/submerged.jpg", "images/window.PNG"]);
  const clean = (s) => s.split('?')[0];
  window.thumb = (src) => (THUMBS.has(clean(src)) ? 'images/thumbs/' + src.slice(7) : src);
  window.fullSize = (src) => String(src || '').replace(/(^|\/)images\/thumbs\//, '$1images/');

  // safety net: if a preview can't load (missing, blocked), show the full picture instead, so no card stays empty
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (el.tagName !== 'IMG' || el.dataset.fellBack) return;
    const full = fullSize(el.getAttribute('src') || '');
    if (full && full !== el.getAttribute('src')) { el.dataset.fellBack = '1'; el.src = full; }
  }, true);

  const woken = new WeakSet();
  function wakeMedia(el, urgent) {
    if (!el.dataset.src) return;
    if (el.tagName === 'IMG') { el.fetchPriority = urgent ? 'high' : 'low'; el.loading = 'eager'; }
    el.src = el.dataset.src; el.removeAttribute('data-src');
  }
  // load every waiting picture/video in a page; resolves when its pictures are in (or after 15 s)
  // urgent = the visitor is opening it (or reaching for it): its pictures jump the queue
  function wake(root, urgent = true) {
    if (!root) return Promise.resolve();
    woken.add(root);
    const media = [...root.querySelectorAll('[data-src]')];
    media.forEach((m) => wakeMedia(m, urgent));
    if (urgent) root.querySelectorAll('img').forEach((i) => { if (!i.complete) i.fetchPriority = 'high'; });
    const imgs = media.filter((m) => m.tagName === 'IMG' && !m.complete);
    if (!imgs.length) return Promise.resolve();
    return Promise.race([
      Promise.all(imgs.map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))),
      new Promise((r) => setTimeout(r, 15000)),
    ]);
  }
  window.wakePage = wake;
  window.isWoken = (root) => woken.has(root);

  const $ = (id) => document.getElementById(id);
  // which page each wall item opens (and the Index buttons, which point at wall items)
  const PAGES = {
    portraitItem: ['notebookWrap'], nameplateItem: ['notebookWrap'],
    gametableItem: ['gamesPage'], artItem: ['artPage', 'windowPage'], windowItem: ['windowPage'],
    lightingItem: ['lightingPage'], flowersItem: ['flowersPage'], noteboardItem: ['notesPage'],
    softwareItem: ['softwarePage'], shelfItem: ['modelsPage'],
  };
  const pagesFor = (itemId) => (PAGES[itemId] || []).map($).filter(Boolean);

  function init() {
    // 1. a page opens: wake it (and keep watching, so pages opened from anywhere are covered)
    const roots = [...document.querySelectorAll('[id$="Page"], #notebookWrap, #seriesOverlay, #pieceViewer, #lightbox')];
    const mo = new MutationObserver((list) => list.forEach((m) => {
      const t = m.target;
      if (t === document.body) { if (t.classList.contains('art-tabs-open')) { wake($('artPage')); wake($('windowPage')); } return; }
      if (t.classList.contains('open') || (t.hasAttribute('hidden') === false && m.attributeName === 'hidden')) wake(t);
    }));
    roots.forEach((r) => mo.observe(r, { attributes: true, attributeFilter: ['class', 'hidden'] }));
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    // 2. a hand reaching for a wall item (or its Index entry): start loading that page now
    const warm = (itemId) => pagesFor(itemId).forEach((p) => { if (!woken.has(p)) wake(p); });
    Object.keys(PAGES).forEach((id) => {
      const el = $(id); if (!el) return;
      ['pointerenter', 'touchstart', 'focusin'].forEach((ev) => el.addEventListener(ev, () => warm(id), { passive: true }));
    });
    document.querySelectorAll('[data-target]').forEach((b) =>
      ['pointerenter', 'touchstart', 'focusin'].forEach((ev) => b.addEventListener(ev, () => warm(b.dataset.target), { passive: true })));

    // 3. the wall is up: fill in the rest, one page at a time, while the visitor looks around
    const c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return;
    const ORDER = ['gamesPage', 'artPage', 'windowPage', 'softwarePage', 'lightingPage', 'flowersPage', 'notesPage', 'notebookWrap'];
    const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 300));
    const next = (i) => {
      if (i >= ORDER.length) return;
      const p = $(ORDER[i]);
      idle(() => wake(p, false).then(() => setTimeout(() => next(i + 1), 250)));
    };
    const go = () => setTimeout(() => next(0), 1200);
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
