import {
  CACHE_TTL_MS,
  fetchStableReleases,
  formatExactTimestamp,
  formatRelativeTime,
  LATEST_RELEASE_PAGE_URL,
  MANUAL_REFRESH_COOLDOWN_MS,
  RELEASES_PAGE_URL,
  renderReleaseMarkdown,
} from './releases.js';
import { SCREENSHOTS, SCREENSHOT_FILTERS } from './screenshots.js';
import {
  APP_HIGHLIGHTS,
  EDITORIAL_COLLECTIONS,
  FEATURES,
  SEARCH_INDEX,
  TECH_STACK,
  TOP_PICKS,
} from './editorial.js';

// =========================================================================
// SVG Icon Helper (strictly static trusted inline icons)
// =========================================================================
function createIcon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.75');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const paths = {
    zap: ['M13 2L3 14h9l-1 8 10-12h-9l1-8z'],
    wave: ['M4 17c3.5 0 5-10 8-10s4.5 10 8 10', 'M4 7c3.5 0 5 10 8 10s4.5-10 8-10'],
    headphones: ['M3 18v-6a9 9 0 0118 0v6', 'M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3v5zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3v5z'],
    layers: ['M12 2L2 7l10 5 10-5-10-5z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5'],
    lyrics: ['M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z', 'M8 9h8', 'M8 13h5'],
    folder: ['M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z'],
    chart: ['M12 20V10', 'M18 20V4', 'M6 20v-4'],
    download: ['M12 3v12m0 0l-4-4m4 4l4-4', 'M4 19h16'],
    sliders: ['M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6'],
  };

  (paths[name] || paths.zap).forEach((d, idx) => {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    if (name === 'wave' && idx === 1) p.setAttribute('opacity', '0.45');
    svg.appendChild(p);
  });

  return svg;
}

// =========================================================================
// Year & Navigation State
// =========================================================================
const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = String(new Date().getFullYear());

// Active nav highlighting on scroll
function initSectionSpy() {
  const sections = document.querySelectorAll('[data-section]');
  const navLinks = document.querySelectorAll('[data-nav-link]');
  if (!sections.length || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.getAttribute('data-section');
        navLinks.forEach((link) => {
          link.classList.toggle('is-active', link.getAttribute('data-nav-link') === id);
        });
      });
    },
    { rootMargin: '-28% 0px -56% 0px', threshold: 0.01 }
  );

  sections.forEach((sec) => observer.observe(sec));
}

// Mobile drawer
const menuToggle = document.getElementById('menu-toggle');
const mobileDrawer = document.getElementById('mobile-drawer');

function setDrawerOpen(open) {
  if (!menuToggle || !mobileDrawer) return;
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
  mobileDrawer.hidden = !open;
}

menuToggle?.addEventListener('click', () => {
  setDrawerOpen(menuToggle.getAttribute('aria-expanded') !== 'true');
});
mobileDrawer?.querySelectorAll('a').forEach((a) => {
  a.addEventListener('click', () => setDrawerOpen(false));
});

// Subtle reveal animation
function initReveal() {
  const nodes = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    nodes.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.01, rootMargin: '0px 0px 60px 0px' }
  );
  nodes.forEach((el) => io.observe(el));
}

// =========================================================================
// Shared Screen Preview State (Hero + Meet Saturn Stage + Bottom Dock)
// =========================================================================
let activeScreenIndex = 0;
let autoCycleTimer = null;

const heroDeviceImg = document.getElementById('hero-device-img');
const stagePreviewImg = document.getElementById('stage-preview-img');
const stageScreenName = document.getElementById('stage-screen-name');
const stageScreenDesc = document.getElementById('stage-screen-desc');
const dockThumb = document.getElementById('dock-thumb');
const dockTitle = document.getElementById('dock-title');
const dockSub = document.getElementById('dock-sub');
const dockIdx = document.getElementById('dock-idx');
const dockTotal = document.getElementById('dock-total');
const dockTrackFill = document.getElementById('dock-track-fill');

if (dockTotal) {
  dockTotal.textContent = String(SCREENSHOTS.length).padStart(2, '0');
}

function setActiveScreen(index, { syncHero = false } = {}) {
  activeScreenIndex = (index + SCREENSHOTS.length) % SCREENSHOTS.length;
  const shot = SCREENSHOTS[activeScreenIndex];

  if (stagePreviewImg) {
    stagePreviewImg.src = shot.src;
    stagePreviewImg.alt = shot.alt;
  }
  if (stageScreenName) stageScreenName.textContent = shot.label;
  if (stageScreenDesc) stageScreenDesc.textContent = shot.caption;

  document.querySelectorAll('.stage-tab').forEach((btn, idx) => {
    const active = idx === activeScreenIndex;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (dockThumb) dockThumb.src = shot.src;
  if (dockTitle) dockTitle.textContent = shot.label;
  if (dockSub) dockSub.textContent = shot.shortDesc;
  if (dockIdx) dockIdx.textContent = String(activeScreenIndex + 1).padStart(2, '0');
  if (dockTrackFill) {
    dockTrackFill.style.width = `${((activeScreenIndex + 1) / SCREENSHOTS.length) * 100}%`;
  }

  if (syncHero && heroDeviceImg) {
    heroDeviceImg.src = shot.src;
    heroDeviceImg.alt = shot.alt;
    document.querySelectorAll('[data-hero-screen]').forEach((pill) => {
      const match = pill.getAttribute('data-hero-screen') === shot.id;
      pill.classList.toggle('is-active', match);
      pill.setAttribute('aria-selected', String(match));
    });
  }
}

function selectScreenById(id, options = {}) {
  const idx = SCREENSHOTS.findIndex((s) => s.id === id);
  if (idx >= 0) setActiveScreen(idx, options);
}

// Hero screen switcher pills
document.querySelectorAll('[data-hero-screen]').forEach((btn) => {
  btn.addEventListener('click', () => {
    selectScreenById(btn.getAttribute('data-hero-screen'), { syncHero: true });
  });
});

document.getElementById('hero-device-btn')?.addEventListener('click', () => {
  const activeHeroPill = document.querySelector('[data-hero-screen].is-active');
  const heroId = activeHeroPill?.getAttribute('data-hero-screen') || 'player';
  const idx = Math.max(0, SCREENSHOTS.findIndex((s) => s.id === heroId));
  openLightbox(idx);
});

document.getElementById('stage-open-lightbox')?.addEventListener('click', () => {
  openLightbox(activeScreenIndex);
});

// Dock controls
document.getElementById('dock-prev')?.addEventListener('click', () => {
  setActiveScreen(activeScreenIndex - 1);
});
document.getElementById('dock-next')?.addEventListener('click', () => {
  setActiveScreen(activeScreenIndex + 1);
});
document.getElementById('dock-open-lightbox')?.addEventListener('click', () => {
  openLightbox(activeScreenIndex);
});
document.getElementById('dock-expand')?.addEventListener('click', () => {
  openLightbox(activeScreenIndex);
});

const dockCycleBtn = document.getElementById('dock-toggle-cycle');
const dockPlayIcon = document.getElementById('dock-play-icon');
const dockPauseIcon = document.getElementById('dock-pause-icon');

function setCycling(active) {
  if (autoCycleTimer) {
    window.clearInterval(autoCycleTimer);
    autoCycleTimer = null;
  }
  if (dockCycleBtn) dockCycleBtn.setAttribute('aria-pressed', String(active));
  if (dockPlayIcon) dockPlayIcon.hidden = active;
  if (dockPauseIcon) dockPauseIcon.hidden = !active;
  if (active) {
    autoCycleTimer = window.setInterval(() => {
      setActiveScreen(activeScreenIndex + 1);
    }, 3200);
  }
}

dockCycleBtn?.addEventListener('click', () => {
  setCycling(!autoCycleTimer);
});

// =========================================================================
// Render Editorial Discovery (Top Picks & Featured Shelf)
// =========================================================================
let activeCollectionScreenId = 'player';
const collectionModal = document.getElementById('collection-modal');
const collectionImg = document.getElementById('collection-modal-img');
const collectionTag = document.getElementById('collection-modal-tag');
const collectionTitle = document.getElementById('collection-modal-title');
const collectionDesc = document.getElementById('collection-modal-desc');

function openCollectionModal(item) {
  if (!collectionModal) return;
  activeCollectionScreenId = item.screenshotId || 'player';
  if (collectionImg) {
    collectionImg.src = item.image;
    collectionImg.alt = item.title;
  }
  if (collectionTag) collectionTag.textContent = item.tag || item.eyebrow || 'Featured';
  if (collectionTitle) collectionTitle.textContent = item.title;
  if (collectionDesc) collectionDesc.textContent = item.detail || item.subtitle;
  collectionModal.hidden = false;
  document.body.style.overflow = 'hidden';
  collectionModal.querySelector('.modal-close-btn')?.focus();
}

function closeCollectionModal() {
  if (!collectionModal || collectionModal.hidden) return;
  collectionModal.hidden = true;
  document.body.style.overflow = '';
}

collectionModal?.querySelectorAll('[data-close-collection]').forEach((el) => {
  el.addEventListener('click', closeCollectionModal);
});

document.getElementById('collection-view-screen')?.addEventListener('click', () => {
  closeCollectionModal();
  const idx = Math.max(0, SCREENSHOTS.findIndex((s) => s.id === activeCollectionScreenId));
  setActiveScreen(idx);
  openLightbox(idx);
});

function renderDiscover() {
  const picksGrid = document.getElementById('top-picks-grid');
  if (picksGrid) {
    const frag = document.createDocumentFragment();
    TOP_PICKS.forEach((pick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pick-card';
      btn.addEventListener('click', () => openCollectionModal({
        title: pick.title,
        tag: pick.eyebrow,
        detail: pick.subtitle,
        image: pick.image,
        screenshotId: pick.screenshotId,
      }));

      const copy = document.createElement('div');
      copy.className = 'pick-copy';

      const top = document.createElement('div');
      const eye = document.createElement('p');
      eye.className = 'pick-eyebrow';
      eye.textContent = pick.eyebrow;

      const h3 = document.createElement('h3');
      h3.className = 'pick-title';
      h3.textContent = pick.title;

      const sub = document.createElement('p');
      sub.className = 'pick-subtitle';
      sub.textContent = pick.subtitle;

      top.append(eye, h3, sub);

      const meta = document.createElement('p');
      meta.className = 'pick-meta';
      meta.textContent = pick.meta;

      copy.append(top, meta);

      const art = document.createElement('div');
      art.className = 'pick-art';
      const img = document.createElement('img');
      img.src = pick.image;
      img.alt = pick.title;
      img.loading = 'lazy';
      art.appendChild(img);

      btn.append(copy, art);
      frag.appendChild(btn);
    });
    picksGrid.appendChild(frag);
  }

  const shelf = document.getElementById('editorial-shelf');
  if (shelf) {
    const frag = document.createDocumentFragment();
    EDITORIAL_COLLECTIONS.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'art-card';
      btn.addEventListener('click', () => openCollectionModal(item));

      const frame = document.createElement('div');
      frame.className = 'art-card-frame';

      const img = document.createElement('img');
      img.src = item.image;
      img.alt = item.title;
      img.loading = 'lazy';

      const badge = document.createElement('span');
      badge.className = 'art-card-badge';
      badge.textContent = item.tag;

      frame.append(img, badge);

      const title = document.createElement('p');
      title.className = 'art-card-title';
      title.textContent = item.title;

      const sub = document.createElement('p');
      sub.className = 'art-card-sub';
      sub.textContent = item.subtitle;

      btn.append(frame, title, sub);
      frag.appendChild(btn);
    });
    shelf.appendChild(frag);

    const prev = document.getElementById('editorial-prev');
    const next = document.getElementById('editorial-next');
    const updateButtons = () => {
      if (!prev || !next) return;
      prev.disabled = shelf.scrollLeft <= 4;
      next.disabled = shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 4;
    };
    prev?.addEventListener('click', () => shelf.scrollBy({ left: -260, behavior: 'smooth' }));
    next?.addEventListener('click', () => shelf.scrollBy({ left: 260, behavior: 'smooth' }));
    shelf.addEventListener('scroll', updateButtons, { passive: true });
    window.addEventListener('resize', updateButtons, { passive: true });
    updateButtons();
  }
}

// =========================================================================
// Render App Highlights, Stage Tabs, Features & Stack
// =========================================================================
function renderAppIntroAndFeatures() {
  const highlightsList = document.getElementById('app-highlights');
  if (highlightsList) {
    const frag = document.createDocumentFragment();
    APP_HIGHLIGHTS.forEach((h, i) => {
      const li = document.createElement('li');
      const num = document.createElement('span');
      num.className = 'highlight-num';
      num.textContent = String(i + 1).padStart(2, '0');
      const wrap = document.createElement('div');
      const strong = document.createElement('strong');
      strong.textContent = h.title;
      const p = document.createElement('p');
      p.textContent = h.detail;
      wrap.append(strong, p);
      li.append(num, wrap);
      frag.appendChild(li);
    });
    highlightsList.appendChild(frag);
  }

  const stageTabs = document.getElementById('stage-tabs');
  if (stageTabs) {
    const frag = document.createDocumentFragment();
    SCREENSHOTS.forEach((shot, idx) => {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.role = 'tab';
      tab.className = `stage-tab${idx === 0 ? ' is-active' : ''}`;
      tab.setAttribute('aria-selected', String(idx === 0));
      tab.textContent = shot.label;
      tab.addEventListener('click', () => setActiveScreen(idx));
      frag.appendChild(tab);
    });
    stageTabs.appendChild(frag);
  }

  const featuresGrid = document.getElementById('features-grid');
  if (featuresGrid) {
    const frag = document.createDocumentFragment();
    FEATURES.forEach((feat) => {
      const card = document.createElement('article');
      card.className = `feature-card reveal${feat.span === 'wide' ? ' feature-card-wide' : ''}`;

      const top = document.createElement('div');
      top.className = 'feature-card-top';
      const iconWrap = document.createElement('div');
      iconWrap.className = 'feature-icon';
      iconWrap.appendChild(createIcon(feat.icon));
      const idx = document.createElement('span');
      idx.className = 'feature-index';
      idx.textContent = feat.index;
      top.append(iconWrap, idx);

      const h3 = document.createElement('h3');
      h3.textContent = feat.title;

      const p = document.createElement('p');
      p.textContent = feat.description;

      const meta = document.createElement('p');
      meta.className = 'feature-meta';
      meta.textContent = feat.meta;

      card.append(top, h3, p, meta);
      frag.appendChild(card);
    });
    featuresGrid.appendChild(frag);
  }

  const stackPills = document.getElementById('stack-pills');
  if (stackPills) {
    const frag = document.createDocumentFragment();
    TECH_STACK.forEach((label) => {
      const li = document.createElement('li');
      li.textContent = label;
      frag.appendChild(li);
    });
    stackPills.appendChild(frag);
  }
}

// =========================================================================
// Screenshots Gallery + Filters + Lightbox
// =========================================================================
let activeFilter = 'all';
let activeLightboxIndex = 0;
let lastFocusedEl = null;

function renderScreenshotTrack() {
  const track = document.getElementById('screenshots-track');
  if (!track) return;
  track.textContent = '';

  const filtered = activeFilter === 'all'
    ? SCREENSHOTS
    : SCREENSHOTS.filter((s) => s.category === activeFilter);

  const frag = document.createDocumentFragment();
  filtered.forEach((shot) => {
    const globalIdx = SCREENSHOTS.findIndex((s) => s.id === shot.id);
    const fig = document.createElement('figure');
    fig.className = 'screenshot-item';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'screenshot-trigger';
    btn.setAttribute('aria-label', `Inspect ${shot.label} screenshot`);
    btn.addEventListener('click', () => {
      setActiveScreen(globalIdx);
      openLightbox(globalIdx);
    });

    const img = document.createElement('img');
    img.src = shot.src;
    img.alt = shot.alt;
    img.width = 666;
    img.height = 1280;
    img.loading = 'lazy';
    img.decoding = 'async';
    btn.appendChild(img);

    const cap = document.createElement('figcaption');
    const title = document.createElement('p');
    title.className = 'screenshot-label';
    title.textContent = shot.label;
    const desc = document.createElement('p');
    desc.className = 'screenshot-desc';
    desc.textContent = shot.shortDesc;
    cap.append(title, desc);

    fig.append(btn, cap);
    frag.appendChild(fig);
  });

  track.appendChild(frag);
  track.scrollLeft = 0;
  track.dispatchEvent(new Event('scroll'));
}

function initScreenshots() {
  const filterWrap = document.getElementById('screenshot-filters');
  if (filterWrap) {
    const frag = document.createDocumentFragment();
    SCREENSHOT_FILTERS.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = `filter-pill${f.id === activeFilter ? ' is-active' : ''}`;
      btn.setAttribute('aria-selected', String(f.id === activeFilter));
      btn.textContent = f.label;
      btn.addEventListener('click', () => {
        activeFilter = f.id;
        filterWrap.querySelectorAll('.filter-pill').forEach((p) => {
          const isActive = p === btn;
          p.classList.toggle('is-active', isActive);
          p.setAttribute('aria-selected', String(isActive));
        });
        renderScreenshotTrack();
      });
      frag.appendChild(btn);
    });
    filterWrap.appendChild(frag);
  }

  const track = document.getElementById('screenshots-track');
  const prevBtn = document.getElementById('scroll-prev');
  const nextBtn = document.getElementById('scroll-next');

  const updateBtns = () => {
    if (!track || !prevBtn || !nextBtn) return;
    prevBtn.disabled = track.scrollLeft <= 4;
    nextBtn.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  };

  prevBtn?.addEventListener('click', () => track?.scrollBy({ left: -280, behavior: 'smooth' }));
  nextBtn?.addEventListener('click', () => track?.scrollBy({ left: 280, behavior: 'smooth' }));
  track?.addEventListener('scroll', updateBtns, { passive: true });
  window.addEventListener('resize', updateBtns, { passive: true });

  renderScreenshotTrack();
}

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxCounter = document.getElementById('lightbox-counter');

function showLightboxSlide(index) {
  activeLightboxIndex = (index + SCREENSHOTS.length) % SCREENSHOTS.length;
  const shot = SCREENSHOTS[activeLightboxIndex];
  if (lightboxImg) {
    lightboxImg.src = shot.src;
    lightboxImg.alt = shot.alt;
  }
  if (lightboxTitle) lightboxTitle.textContent = shot.label;
  if (lightboxCaption) lightboxCaption.textContent = shot.caption;
  if (lightboxCounter) lightboxCounter.textContent = `${activeLightboxIndex + 1} / ${SCREENSHOTS.length}`;
}

function openLightbox(index) {
  if (!lightbox) return;
  lastFocusedEl = document.activeElement;
  showLightboxSlide(index);
  lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
  lightbox.querySelector('.lightbox-close')?.focus();
}

function closeLightbox() {
  if (!lightbox || lightbox.hidden) return;
  lightbox.hidden = true;
  document.body.style.overflow = '';
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
  }
}

lightbox?.querySelectorAll('[data-close-lightbox]').forEach((el) => {
  el.addEventListener('click', closeLightbox);
});
document.getElementById('lightbox-prev')?.addEventListener('click', () => showLightboxSlide(activeLightboxIndex - 1));
document.getElementById('lightbox-next')?.addEventListener('click', () => showLightboxSlide(activeLightboxIndex + 1));

// =========================================================================
// Live Search (Desktop Sidebar Dropdown + Mobile/Cmd+K Modal)
// =========================================================================
function renderSearchMatches(container, query, onPick) {
  container.textContent = '';
  const q = query.trim().toLowerCase();
  const matches = q
    ? SEARCH_INDEX.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q)
      ).slice(0, 10)
    : SEARCH_INDEX.slice(0, 7);

  if (matches.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'search-empty';
    empty.textContent = 'No matching features or screens found.';
    container.appendChild(empty);
    return;
  }

  const frag = document.createDocumentFragment();
  matches.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'option';
    btn.className = 'search-result-item';

    const top = document.createElement('div');
    top.className = 'search-result-top';
    const title = document.createElement('span');
    title.className = 'search-result-title';
    title.textContent = item.title;
    const type = document.createElement('span');
    type.className = 'search-result-type';
    type.textContent = item.type;
    top.append(title, type);

    const sub = document.createElement('span');
    sub.className = 'search-result-sub';
    sub.textContent = item.subtitle;

    btn.append(top, sub);
    btn.addEventListener('click', () => {
      onPick();
      if (item.screenshotId) {
        const idx = SCREENSHOTS.findIndex((s) => s.id === item.screenshotId);
        if (idx >= 0) setActiveScreen(idx);
      }
      const target = document.querySelector(item.target);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    frag.appendChild(btn);
  });
  container.appendChild(frag);
}

const sidebarSearch = document.getElementById('sidebar-search');
const sidebarResults = document.getElementById('sidebar-search-results');

sidebarSearch?.addEventListener('focus', () => {
  if (!sidebarResults) return;
  renderSearchMatches(sidebarResults, sidebarSearch.value, () => {
    sidebarResults.hidden = true;
    sidebarSearch.blur();
  });
  sidebarResults.hidden = false;
});
sidebarSearch?.addEventListener('input', () => {
  if (!sidebarResults) return;
  if (document.activeElement !== sidebarSearch && !sidebarSearch.value.trim()) {
    sidebarResults.hidden = true;
    return;
  }
  renderSearchMatches(sidebarResults, sidebarSearch.value, () => {
    sidebarResults.hidden = true;
    sidebarSearch.blur();
  });
  sidebarResults.hidden = false;
});
sidebarSearch?.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sidebarResults) {
    e.stopPropagation();
    sidebarResults.hidden = true;
    sidebarSearch.blur();
  }
});
document.addEventListener('click', (e) => {
  if (!sidebarSearch || !sidebarResults) return;
  if (!sidebarSearch.contains(e.target) && !sidebarResults.contains(e.target)) {
    sidebarResults.hidden = true;
  }
});

// Search Modal
const searchModal = document.getElementById('search-modal');
const modalSearchInput = document.getElementById('modal-search-input');
const modalSearchResults = document.getElementById('modal-search-results');

function openSearchModal() {
  if (!searchModal || !modalSearchInput || !modalSearchResults) return;
  searchModal.hidden = false;
  document.body.style.overflow = 'hidden';
  renderSearchMatches(modalSearchResults, modalSearchInput.value, closeSearchModal);
  modalSearchInput.focus();
}

function closeSearchModal() {
  if (!searchModal || searchModal.hidden) return;
  searchModal.hidden = true;
  document.body.style.overflow = '';
}

document.getElementById('open-search-btn')?.addEventListener('click', openSearchModal);
searchModal?.querySelectorAll('[data-close-search]').forEach((el) => {
  el.addEventListener('click', closeSearchModal);
});
modalSearchInput?.addEventListener('input', () => {
  if (modalSearchResults) {
    renderSearchMatches(modalSearchResults, modalSearchInput.value, closeSearchModal);
  }
});

// Global Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (window.innerWidth >= 1024 && sidebarSearch) {
      sidebarSearch.focus();
    } else {
      openSearchModal();
    }
    return;
  }

  if (e.key === 'Escape') {
    if (lightbox && !lightbox.hidden) closeLightbox();
    else if (collectionModal && !collectionModal.hidden) closeCollectionModal();
    else if (searchModal && !searchModal.hidden) closeSearchModal();
    else if (menuToggle?.getAttribute('aria-expanded') === 'true') setDrawerOpen(false);
    else if (sidebarResults && !sidebarResults.hidden) {
      sidebarResults.hidden = true;
      sidebarSearch?.blur();
    }
  }

  if (lightbox && !lightbox.hidden) {
    if (e.key === 'ArrowLeft') showLightboxSlide(activeLightboxIndex - 1);
    if (e.key === 'ArrowRight') showLightboxSlide(activeLightboxIndex + 1);
  }
});

// =========================================================================
// Copy SHA-256 Command
// =========================================================================
const copyBtn = document.getElementById('copy-hash-cmd');
const verifyCmdEl = document.getElementById('verify-cmd');

copyBtn?.addEventListener('click', async () => {
  const cmd = verifyCmdEl?.textContent?.trim();
  if (!cmd) return;
  try {
    await navigator.clipboard.writeText(cmd);
    copyBtn.textContent = 'Copied';
  } catch {
    copyBtn.textContent = 'Select';
  }
  window.setTimeout(() => {
    copyBtn.textContent = 'Copy';
  }, 1800);
});

// =========================================================================
// GitHub Releases Live Hydration
// =========================================================================
function setStatusDot(state) {
  document.querySelectorAll('[data-status-dot]').forEach((dot) => {
    dot.classList.remove('loading', 'live', 'fallback');
    dot.classList.add(state);
  });
}

function createReleaseActions(release) {
  const wrap = document.createElement('div');
  wrap.className = 'changelog-actions';

  if (release.apkAsset) {
    const dl = document.createElement('a');
    dl.className = 'btn btn-primary btn-xs';
    dl.href = release.apkAsset.downloadUrl;
    dl.textContent = `APK (${release.apkAsset.formattedSize})`;
    wrap.appendChild(dl);
  }

  if (release.checksumAsset) {
    const sha = document.createElement('a');
    sha.className = 'btn btn-secondary btn-xs';
    sha.href = release.checksumAsset.downloadUrl;
    sha.target = '_blank';
    sha.rel = 'noopener noreferrer';
    sha.textContent = 'SHA-256';
    wrap.appendChild(sha);
  }

  const gh = document.createElement('a');
  gh.className = 'btn btn-secondary btn-xs';
  gh.href = release.releaseUrl;
  gh.target = '_blank';
  gh.rel = 'noopener noreferrer';
  gh.textContent = 'GitHub';
  wrap.appendChild(gh);

  return wrap;
}

function renderChangelog(releases, latestTag) {
  const container = document.getElementById('changelog-container');
  if (!container) return;
  container.textContent = '';

  const [primary, ...older] = releases;
  if (!primary) return;

  const card = document.createElement('article');
  card.className = 'changelog-card';

  const header = document.createElement('div');
  header.className = 'changelog-card-header';

  const info = document.createElement('div');
  const titleRow = document.createElement('div');
  titleRow.className = 'changelog-title-row';

  const h3 = document.createElement('h3');
  h3.className = 'changelog-title';
  h3.textContent = primary.title;

  const badge = document.createElement('span');
  badge.className = 'tag-badge';
  badge.textContent = primary.tagName === latestTag ? 'Latest Stable' : primary.tagName;

  titleRow.append(h3, badge);

  const meta = document.createElement('p');
  meta.className = 'changelog-meta';
  const parts = [primary.tagName];
  if (primary.formattedDate && primary.formattedDate !== '—') parts.push(primary.formattedDate);
  if (primary.apkAsset) parts.push(primary.apkAsset.formattedSize);
  meta.textContent = parts.join(' · ');

  info.append(titleRow, meta);
  header.append(info, createReleaseActions(primary));

  const body = document.createElement('div');
  body.className = 'changelog-body';
  body.appendChild(renderReleaseMarkdown(primary.body));

  card.append(header, body);
  container.appendChild(card);

  older.forEach((rel) => {
    const details = document.createElement('details');
    details.className = 'older-release';

    const summary = document.createElement('summary');
    const left = document.createElement('div');
    left.className = 'changelog-title-row';

    const t = document.createElement('span');
    t.textContent = rel.title;

    const v = document.createElement('span');
    v.className = 'tag-badge tag-badge-muted';
    v.textContent = rel.tagName;

    left.append(t, v);

    const dateSpan = document.createElement('span');
    dateSpan.className = 'changelog-meta';
    dateSpan.style.margin = '0';
    dateSpan.textContent = rel.formattedDate;

    summary.append(left, dateSpan);

    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'older-release-body';
    bodyWrap.appendChild(renderReleaseMarkdown(rel.body));
    const actions = createReleaseActions(rel);
    actions.style.marginTop = '18px';
    bodyWrap.appendChild(actions);

    details.append(summary, bodyWrap);
    container.appendChild(details);
  });
}

function applyLatestRelease(result) {
  const { latest, all, source, error } = result;
  const apk = latest.apkAsset;
  const checksum = latest.checksumAsset;

  setStatusDot(source === 'live' ? 'live' : 'fallback');

  document.querySelectorAll('[data-release-status-label]').forEach((el) => {
    el.textContent =
      source === 'live'
        ? `Stable · ${latest.tagName}`
        : 'GitHub Releases (fallback)';
  });

  const badgeEl = document.getElementById('download-source-badge');
  if (badgeEl) {
    badgeEl.textContent = source === 'live' ? 'Live' : 'Fallback';
  }

  document.querySelectorAll('[data-meta-version]').forEach((el) => {
    el.textContent = latest.tagName;
  });
  document.querySelectorAll('[data-meta-date]').forEach((el) => {
    el.textContent = latest.formattedDate;
  });
  document.querySelectorAll('[data-meta-size]').forEach((el) => {
    el.textContent = apk ? apk.formattedSize : 'See GitHub';
  });
  document.querySelectorAll('[data-meta-asset-name]').forEach((el) => {
    el.textContent = apk ? apk.name : 'Open GitHub release assets';
  });

  const downloadHref = apk ? apk.downloadUrl : latest.releaseUrl || LATEST_RELEASE_PAGE_URL;
  document.querySelectorAll('[data-download-link]').forEach((link) => {
    link.href = downloadHref;
    link.setAttribute(
      'aria-label',
      apk
        ? `Download Saturn ${latest.tagName} universal APK (${apk.formattedSize})`
        : `Open Saturn latest stable release on GitHub`
    );
  });

  document.querySelectorAll('[data-download-label]').forEach((label) => {
    label.textContent = apk
      ? `Download SATURN ${latest.tagName}`
      : 'View Latest Release';
  });

  document.querySelectorAll('[data-download-label-short]').forEach((label) => {
    label.textContent = apk ? `Get ${latest.tagName}` : 'Releases';
  });

  document.querySelectorAll('[data-checksum-link]').forEach((link) => {
    if (checksum) {
      link.href = checksum.downloadUrl;
      link.hidden = false;
    } else if (source === 'live') {
      link.hidden = true;
    } else {
      link.href = LATEST_RELEASE_PAGE_URL;
      link.hidden = false;
    }
  });

  document.querySelectorAll('[data-release-page-link]').forEach((link) => {
    link.href = latest.releaseUrl || LATEST_RELEASE_PAGE_URL;
  });

  if (verifyCmdEl && apk) {
    verifyCmdEl.textContent = `Get-FileHash -Algorithm SHA256 .\\${apk.name}`;
  }

  const sourceNote = document.getElementById('source-status-note');
  if (sourceNote) {
    sourceNote.textContent =
      source === 'live'
        ? 'Live from GitHub Releases · Automatically updated for every stable build.'
        : `Couldn't reach GitHub API (${error || 'unavailable'}). Links point to the latest GitHub release page.`;
  }

  const notice = document.getElementById('changelog-notice');
  const noticeText = document.getElementById('changelog-notice-text');
  if (notice && noticeText) {
    if (source === 'fallback') {
      noticeText.textContent = `Live release notes unavailable (${error}).`;
      notice.hidden = false;
    } else if (result.stale && error) {
      noticeText.textContent = `Showing cached release notes (${error}).`;
      notice.hidden = false;
    } else {
      notice.hidden = true;
    }
  }

  renderChangelog(all, latest.tagName);
  renderDownloadStats(result);
}

// =========================================================================
// Public Live Download Statistics (#stats)
// =========================================================================
let lastFetchedAtMs = null;
let lastRenderedTotal = null;
let lastManualRefreshMs = 0;
let refreshCooldownTimer = null;
let isRefreshingStats = false;

const statsTotalEl = document.getElementById('stats-total-value');
const statsReleaseCountEl = document.getElementById('stats-release-count');
const statsLatestTagEl = document.getElementById('stats-latest-tag');
const statsLastUpdatedEl = document.getElementById('stats-last-updated');
const statsSourceLabelEl = document.getElementById('stats-source-label');
const statsListEl = document.getElementById('stats-list');
const statsNoticeEl = document.getElementById('stats-notice');
const statsNoticeTextEl = document.getElementById('stats-notice-text');
const statsRefreshBtn = document.getElementById('stats-refresh-btn');
const statsRefreshLabel = document.getElementById('stats-refresh-label');

function setStatsDot(state) {
  document.querySelectorAll('[data-stats-dot]').forEach((dot) => {
    dot.classList.remove('loading', 'live', 'fallback');
    dot.classList.add(state);
  });
}

function updateStatsTimestampLabel() {
  if (!statsLastUpdatedEl) return;
  if (!lastFetchedAtMs) {
    statsLastUpdatedEl.textContent = 'Unavailable';
    statsLastUpdatedEl.removeAttribute('title');
    return;
  }
  const rel = formatRelativeTime(lastFetchedAtMs);
  const exact = formatExactTimestamp(lastFetchedAtMs);
  statsLastUpdatedEl.textContent = exact ? `${rel} · ${exact}` : rel;
  if (exact) statsLastUpdatedEl.title = `Updated ${new Date(lastFetchedAtMs).toLocaleString()}`;
}

function animateTotalCount(target) {
  if (!statsTotalEl || !Number.isFinite(target)) return;
  const formatted = new Intl.NumberFormat('en-US').format(target);
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || lastRenderedTotal === target) {
    statsTotalEl.textContent = formatted;
    lastRenderedTotal = target;
    return;
  }

  const startVal = Number.isFinite(lastRenderedTotal) ? lastRenderedTotal : 0;
  const startTime = performance.now();
  const duration = 680;

  const step = (now) => {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(startVal + (target - startVal) * eased);
    statsTotalEl.textContent = new Intl.NumberFormat('en-US').format(current);
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      statsTotalEl.textContent = formatted;
      lastRenderedTotal = target;
    }
  };
  window.requestAnimationFrame(step);
}

function createExternalArrowIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '13');
  svg.setAttribute('height', '13');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', 'M5 11L11 5M6 5h5v5');
  svg.appendChild(p);
  return svg;
}

function renderStatsUnavailable(errorMessage) {
  setStatsDot('fallback');
  if (statsSourceLabelEl) statsSourceLabelEl.textContent = 'Unavailable';
  if (statsTotalEl) {
    statsTotalEl.textContent = '—';
    lastRenderedTotal = null;
  }
  if (statsReleaseCountEl) statsReleaseCountEl.textContent = '—';
  if (statsLatestTagEl) statsLatestTagEl.textContent = '—';
  lastFetchedAtMs = null;
  updateStatsTimestampLabel();

  if (statsNoticeEl && statsNoticeTextEl) {
    statsNoticeTextEl.textContent = `Could not load live GitHub download counts (${errorMessage || 'API unavailable'}).`;
    statsNoticeEl.hidden = false;
  }

  if (!statsListEl) return;
  statsListEl.textContent = '';

  const empty = document.createElement('div');
  empty.className = 'stats-empty';

  const title = document.createElement('p');
  title.className = 'stats-empty-title';
  title.textContent = 'Live download counts are temporarily unavailable.';

  const sub = document.createElement('p');
  sub.className = 'stats-empty-sub';
  sub.textContent =
    'No numbers are shown rather than displaying estimates. You can retry or verify release assets directly on GitHub.';

  const link = document.createElement('a');
  link.className = 'btn btn-secondary btn-xs';
  link.href = RELEASES_PAGE_URL;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Open GitHub Releases';

  empty.append(title, sub, link);
  statsListEl.appendChild(empty);
}

function renderDownloadStats(result) {
  const { stats, source, stale, cached, fetchedAt, error } = result;
  if (source !== 'live' || !stats || stats.versions.length === 0) {
    renderStatsUnavailable(error);
    return;
  }

  lastFetchedAtMs = fetchedAt || Date.now();
  updateStatsTimestampLabel();

  if (stale) {
    setStatsDot('fallback');
    if (statsSourceLabelEl) statsSourceLabelEl.textContent = 'Cached';
    if (statsNoticeEl && statsNoticeTextEl) {
      statsNoticeTextEl.textContent = `Showing last real GitHub snapshot (${error || 'refresh unavailable'}).`;
      statsNoticeEl.hidden = false;
    }
  } else {
    setStatsDot('live');
    if (statsSourceLabelEl) statsSourceLabelEl.textContent = cached ? 'Live · Cached' : 'Live';
    if (statsNoticeEl) statsNoticeEl.hidden = true;
  }

  animateTotalCount(stats.totalDownloads);
  if (statsReleaseCountEl) statsReleaseCountEl.textContent = String(stats.releaseCount);
  if (statsLatestTagEl) statsLatestTagEl.textContent = stats.latestTag || '—';

  if (!statsListEl) return;
  statsListEl.textContent = '';

  const isCompact = window.innerWidth <= 767;
  const frag = document.createDocumentFragment();
  const barFills = [];

  stats.versions.forEach((v) => {
    const row = document.createElement('div');
    row.className = 'stats-row';

    // Version + pills
    const verCell = document.createElement('div');
    verCell.className = 'stats-version-cell';

    const tag = document.createElement('span');
    tag.className = 'stats-version-tag';
    tag.textContent = v.tagName;
    verCell.appendChild(tag);

    if (v.isLatest) {
      const badge = document.createElement('span');
      badge.className = 'tag-badge';
      badge.textContent = 'Latest';
      verCell.appendChild(badge);
    }
    if (v.isPrerelease) {
      const pre = document.createElement('span');
      pre.className = 'tag-badge tag-badge-muted';
      pre.textContent = 'Prerelease';
      verCell.appendChild(pre);
    }
    if (v.apkCount > 1) {
      const multi = document.createElement('span');
      multi.className = 'tag-badge tag-badge-muted';
      multi.textContent = `${v.apkCount} APKs`;
      verCell.appendChild(multi);
    }

    // Date (on mobile also includes size cleanly)
    const dateCell = document.createElement('div');
    dateCell.className = 'stats-date-cell';
    dateCell.textContent = isCompact
      ? `${v.formattedDate} · ${v.formattedSize}`
      : v.formattedDate;
    dateCell.dataset.date = v.formattedDate;
    dateCell.dataset.size = v.formattedSize;

    // Size (desktop/tablet column)
    const sizeCell = document.createElement('div');
    sizeCell.className = 'stats-size-cell';
    sizeCell.textContent = v.formattedSize;

    // Share bar
    const barCell = document.createElement('div');
    barCell.className = 'stats-bar-cell';

    const track = document.createElement('div');
    track.className = 'stats-bar-track';
    track.setAttribute('aria-hidden', 'true');

    const fill = document.createElement('div');
    fill.className = 'stats-bar-fill';
    const pct = Math.max(0, Math.min(100, v.sharePercent));
    barFills.push({ el: fill, pct });
    track.appendChild(fill);

    const pctLabel = document.createElement('span');
    pctLabel.className = 'stats-bar-pct';
    pctLabel.textContent = `${pct.toFixed(pct >= 10 || pct === 0 ? 0 : 1)}%`;

    barCell.append(track, pctLabel);

    // Count + external link
    const countCell = document.createElement('div');
    countCell.className = 'stats-count-cell';

    const countVal = document.createElement('span');
    countVal.className = 'stats-count-value';
    countVal.textContent = new Intl.NumberFormat('en-US').format(v.downloadCount);

    const link = document.createElement('a');
    link.className = 'stats-count-link';
    link.href = v.releaseUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', `View ${v.tagName} release on GitHub`);
    link.title = `View ${v.tagName} on GitHub`;
    link.appendChild(createExternalArrowIcon());

    countCell.append(countVal, link);

    row.append(verCell, dateCell, sizeCell, barCell, countCell);
    frag.appendChild(row);
  });

  statsListEl.appendChild(frag);

  // Trigger smooth width fill on next frame
  window.requestAnimationFrame(() => {
    barFills.forEach(({ el, pct }) => {
      el.style.width = `${pct > 0 ? Math.max(2, pct) : 0}%`;
    });
  });
}

function syncMobileDateLabels() {
  const isCompact = window.innerWidth <= 767;
  document.querySelectorAll('.stats-date-cell[data-date]').forEach((el) => {
    el.textContent = isCompact
      ? `${el.dataset.date} · ${el.dataset.size}`
      : el.dataset.date;
  });
}
window.addEventListener('resize', syncMobileDateLabels, { passive: true });

function startRefreshCooldown() {
  if (!statsRefreshBtn || !statsRefreshLabel) return;
  if (refreshCooldownTimer) window.clearInterval(refreshCooldownTimer);
  const tick = () => {
    const remaining = Math.ceil((lastManualRefreshMs + MANUAL_REFRESH_COOLDOWN_MS - Date.now()) / 1000);
    if (remaining > 0) {
      statsRefreshBtn.disabled = true;
      statsRefreshLabel.textContent = `Wait ${remaining}s`;
    } else {
      statsRefreshBtn.disabled = false;
      statsRefreshLabel.textContent = 'Refresh';
      window.clearInterval(refreshCooldownTimer);
      refreshCooldownTimer = null;
    }
  };
  tick();
  refreshCooldownTimer = window.setInterval(tick, 1000);
}

async function loadReleases({ bypassCache = false, userTriggered = false } = {}) {
  if (isRefreshingStats) return;
  isRefreshingStats = true;
  setStatusDot('loading');
  setStatsDot('loading');
  if (statsRefreshBtn) {
    statsRefreshBtn.classList.add('is-refreshing');
    statsRefreshBtn.disabled = true;
  }
  if (statsRefreshLabel && userTriggered) {
    statsRefreshLabel.textContent = 'Syncing…';
  }
  try {
    const result = await fetchStableReleases({ bypassCache });
    applyLatestRelease(result);
  } finally {
    isRefreshingStats = false;
    statsRefreshBtn?.classList.remove('is-refreshing');
    if (userTriggered) {
      lastManualRefreshMs = Date.now();
      startRefreshCooldown();
    } else if (statsRefreshBtn && statsRefreshLabel && !refreshCooldownTimer) {
      statsRefreshBtn.disabled = false;
      statsRefreshLabel.textContent = 'Refresh';
    }
  }
}

document.getElementById('retry-releases-btn')?.addEventListener('click', () => {
  loadReleases({ bypassCache: true, userTriggered: true });
});

document.getElementById('stats-retry-btn')?.addEventListener('click', () => {
  loadReleases({ bypassCache: true, userTriggered: true });
});

statsRefreshBtn?.addEventListener('click', () => {
  if (Date.now() - lastManualRefreshMs < MANUAL_REFRESH_COOLDOWN_MS) return;
  loadReleases({ bypassCache: true, userTriggered: true });
});

// Keep "Last updated" relative label fresh & auto-refresh when stale
window.setInterval(updateStatsTimestampLabel, 30 * 1000);
window.setInterval(() => {
  if (document.visibilityState === 'visible') {
    loadReleases({ bypassCache: false });
  }
}, CACHE_TTL_MS);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && lastFetchedAtMs && Date.now() - lastFetchedAtMs >= CACHE_TTL_MS) {
    loadReleases({ bypassCache: false });
  }
});

// =========================================================================
// Boot
// =========================================================================
renderDiscover();
renderAppIntroAndFeatures();
initScreenshots();
setActiveScreen(0, { syncHero: true });
initSectionSpy();
initReveal();
loadReleases();
