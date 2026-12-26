import { fetchStableReleases, renderReleaseMarkdown } from './releases.js';
import { SCREENSHOTS } from './screenshots.js';

const FALLBACK_CHECKSUM_FALLBACK_URL =
  'https://github.com/mayurdocs/Saturn/releases/download/v1.0.0/SHA256SUMS.txt';

// Year
const yearEl = document.getElementById('year');
if (yearEl) {
  yearEl.textContent = String(new Date().getFullYear());
}

// Header scroll state
const header = document.getElementById('site-header');
function updateHeaderScroll() {
  if (!header) return;
  header.classList.toggle('scrolled', window.scrollY > 12);
}
window.addEventListener('scroll', updateHeaderScroll, { passive: true });
updateHeaderScroll();

// Mobile menu
const menuToggle = document.getElementById('menu-toggle');
const mobileMenu = document.getElementById('mobile-menu');

function setMobileMenuOpen(isOpen) {
  if (!menuToggle || !mobileMenu) return;
  menuToggle.setAttribute('aria-expanded', String(isOpen));
  menuToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
  mobileMenu.hidden = !isOpen;
}

if (menuToggle && mobileMenu) {
  menuToggle.addEventListener('click', () => {
    const isExpanded = menuToggle.getAttribute('aria-expanded') === 'true';
    setMobileMenuOpen(!isExpanded);
  });

  mobileMenu.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setMobileMenuOpen(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
      setMobileMenuOpen(false);
    }
  });
}

// Subtle scroll reveal
function initReveal() {
  const elements = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    elements.forEach((el) => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
  );

  elements.forEach((el) => observer.observe(el));
}

// Screenshots carousel + lightbox
let activeScreenshotIndex = 0;
let lastFocusedBeforeLightbox = null;

function renderScreenshots() {
  const track = document.getElementById('screenshots-track');
  if (!track) return;

  const fragment = document.createDocumentFragment();
  SCREENSHOTS.forEach((shot, index) => {
    const item = document.createElement('figure');
    item.className = 'screenshot-item';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'screenshot-trigger';
    btn.setAttribute('aria-label', `Inspect ${shot.label} screenshot`);
    btn.addEventListener('click', () => openLightbox(index));

    const img = document.createElement('img');
    img.src = shot.src;
    img.alt = shot.alt;
    img.width = 666;
    img.height = 1280;
    img.loading = 'lazy';
    img.decoding = 'async';

    btn.appendChild(img);

    const caption = document.createElement('figcaption');
    const title = document.createElement('p');
    title.className = 'screenshot-label';
    title.textContent = shot.label;

    const desc = document.createElement('p');
    desc.className = 'screenshot-desc';
    desc.textContent = shot.caption;

    caption.appendChild(title);
    caption.appendChild(desc);

    item.appendChild(btn);
    item.appendChild(caption);
    fragment.appendChild(item);
  });

  track.appendChild(fragment);

  const prevBtn = document.getElementById('scroll-prev');
  const nextBtn = document.getElementById('scroll-next');

  function updateScrollButtons() {
    if (!prevBtn || !nextBtn) return;
    prevBtn.disabled = track.scrollLeft <= 4;
    nextBtn.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
  }

  prevBtn?.addEventListener('click', () => {
    track.scrollBy({ left: -320, behavior: 'smooth' });
  });
  nextBtn?.addEventListener('click', () => {
    track.scrollBy({ left: 320, behavior: 'smooth' });
  });

  track.addEventListener('scroll', updateScrollButtons, { passive: true });
  window.addEventListener('resize', updateScrollButtons, { passive: true });
  updateScrollButtons();
}

const lightbox = document.getElementById('lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxCounter = document.getElementById('lightbox-counter');

function showLightboxSlide(index) {
  activeScreenshotIndex = (index + SCREENSHOTS.length) % SCREENSHOTS.length;
  const shot = SCREENSHOTS[activeScreenshotIndex];
  if (lightboxImg) {
    lightboxImg.src = shot.src;
    lightboxImg.alt = shot.alt;
  }
  if (lightboxTitle) lightboxTitle.textContent = shot.label;
  if (lightboxCaption) lightboxCaption.textContent = shot.caption;
  if (lightboxCounter) {
    lightboxCounter.textContent = `${activeScreenshotIndex + 1} / ${SCREENSHOTS.length}`;
  }
}

function openLightbox(index) {
  if (!lightbox) return;
  lastFocusedBeforeLightbox = document.activeElement;
  showLightboxSlide(index);
  lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
  lightbox.querySelector('.lightbox-close')?.focus();
}

function closeLightbox() {
  if (!lightbox || lightbox.hidden) return;
  lightbox.hidden = true;
  document.body.style.overflow = '';
  if (lastFocusedBeforeLightbox && typeof lastFocusedBeforeLightbox.focus === 'function') {
    lastFocusedBeforeLightbox.focus();
  }
}

lightbox?.querySelectorAll('[data-close-lightbox]').forEach((el) => {
  el.addEventListener('click', closeLightbox);
});
document.getElementById('lightbox-prev')?.addEventListener('click', () => {
  showLightboxSlide(activeScreenshotIndex - 1);
});
document.getElementById('lightbox-next')?.addEventListener('click', () => {
  showLightboxSlide(activeScreenshotIndex + 1);
});
document.addEventListener('keydown', (e) => {
  if (!lightbox || lightbox.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  if (e.key === 'ArrowLeft') showLightboxSlide(activeScreenshotIndex - 1);
  if (e.key === 'ArrowRight') showLightboxSlide(activeScreenshotIndex + 1);
});

// Copy PowerShell verification command
const copyBtn = document.getElementById('copy-hash-cmd');
const verifyCmdEl = document.getElementById('verify-cmd');

copyBtn?.addEventListener('click', async () => {
  const cmd = verifyCmdEl?.textContent?.trim();
  if (!cmd) return;
  try {
    await navigator.clipboard.writeText(cmd);
    copyBtn.textContent = 'Copied';
  } catch {
    copyBtn.textContent = 'Select text';
  }
  window.setTimeout(() => {
    copyBtn.textContent = 'Copy';
  }, 1800);
});

// Hydrate GitHub Releases data
function setStatusDot(state) {
  document.querySelectorAll('[data-status-dot]').forEach((dot) => {
    dot.classList.remove('loading', 'live', 'fallback');
    dot.classList.add(state);
  });
}

function applyLatestRelease(result) {
  const { latest, all, source, error } = result;
  const apk = latest.apkAsset;
  const checksum = latest.checksumAsset;

  // Status badge & dot
  setStatusDot(source === 'live' ? 'live' : 'fallback');
  document.querySelectorAll('[data-release-status-label]').forEach((el) => {
    el.textContent =
      source === 'live'
        ? `Latest Stable · ${latest.tagName}`
        : `Stable Release · ${latest.tagName} (fallback)`;
  });

  // Update metadata labels
  document.querySelectorAll('[data-meta-version]').forEach((el) => {
    el.textContent = latest.tagName;
    el.classList.remove('skeleton-text');
  });
  document.querySelectorAll('[data-meta-date]').forEach((el) => {
    el.textContent = latest.formattedDate;
    el.classList.remove('skeleton-text');
  });
  document.querySelectorAll('[data-meta-size]').forEach((el) => {
    el.textContent = apk ? apk.formattedSize : 'Unavailable';
    el.classList.remove('skeleton-text');
  });
  document.querySelectorAll('[data-meta-asset-name]').forEach((el) => {
    el.textContent = apk ? apk.name : 'See GitHub release assets';
  });

  // Download links
  const downloadHref = apk ? apk.downloadUrl : latest.releaseUrl;
  document.querySelectorAll('[data-download-link]').forEach((link) => {
    link.href = downloadHref;
    if (apk) {
      link.setAttribute('aria-label', `Download Saturn ${latest.tagName} (${apk.formattedSize})`);
    } else {
      link.setAttribute('aria-label', `Open Saturn ${latest.tagName} release on GitHub`);
    }
  });

  document.querySelectorAll('[data-download-label]').forEach((label) => {
    label.textContent = apk
      ? `Download SATURN ${latest.tagName}`
      : `View ${latest.tagName} Release`;
  });

  // Checksum links
  const checksumHref = checksum ? checksum.downloadUrl : FALLBACK_CHECKSUM_FALLBACK_URL;
  document.querySelectorAll('[data-checksum-link]').forEach((link) => {
    if (checksum) {
      link.href = checksumHref;
      link.removeAttribute('aria-disabled');
      link.hidden = false;
    } else if (source === 'live') {
      link.hidden = true;
    } else {
      link.href = checksumHref;
      link.hidden = false;
    }
  });

  // Release page links
  document.querySelectorAll('[data-release-page-link]').forEach((link) => {
    link.href = latest.releaseUrl;
  });

  // Dynamic PowerShell checksum verification command
  if (verifyCmdEl && apk) {
    verifyCmdEl.textContent = `Get-FileHash -Algorithm SHA256 .\\${apk.name}`;
  }

  // Status note under Download card
  const statusNote = document.getElementById('source-status-note');
  if (statusNote) {
    statusNote.textContent =
      source === 'live'
        ? `Live from GitHub Releases · Updated automatically for every stable release.`
        : `Showing official ${latest.tagName} fallback (${error || 'GitHub API unavailable'}).`;
  }

  // Notice banner in Changelog when using fallback
  const notice = document.getElementById('changelog-notice');
  const noticeText = document.getElementById('changelog-notice-text');
  if (notice && noticeText) {
    if (source === 'fallback') {
      noticeText.textContent = `Couldn't fetch live releases (${error}). Showing the official ${latest.tagName} release notes.`;
      notice.hidden = false;
    } else {
      notice.hidden = true;
    }
  }

  // Render changelog cards
  renderChangelog(all, latest.tagName);
}

function createReleaseActions(release) {
  const actions = document.createElement('div');
  actions.className = 'changelog-actions';

  if (release.apkAsset) {
    const dl = document.createElement('a');
    dl.className = 'btn btn-primary btn-sm';
    dl.href = release.apkAsset.downloadUrl;
    dl.textContent = `APK (${release.apkAsset.formattedSize})`;
    actions.appendChild(dl);
  }

  if (release.checksumAsset) {
    const sha = document.createElement('a');
    sha.className = 'btn btn-secondary btn-sm';
    sha.href = release.checksumAsset.downloadUrl;
    sha.target = '_blank';
    sha.rel = 'noopener noreferrer';
    sha.textContent = 'SHA-256';
    actions.appendChild(sha);
  }

  const gh = document.createElement('a');
  gh.className = 'btn btn-secondary btn-sm';
  gh.href = release.releaseUrl;
  gh.target = '_blank';
  gh.rel = 'noopener noreferrer';
  gh.textContent = 'GitHub';
  actions.appendChild(gh);

  return actions;
}

function renderChangelog(releases, latestTag) {
  const container = document.getElementById('changelog-container');
  if (!container) return;
  container.textContent = '';

  const [primary, ...older] = releases;
  if (!primary) return;

  // Latest release expanded card
  const card = document.createElement('article');
  card.className = 'changelog-card';

  const headerEl = document.createElement('div');
  headerEl.className = 'changelog-card-header';

  const info = document.createElement('div');
  const titleRow = document.createElement('div');
  titleRow.className = 'changelog-title-row';

  const h3 = document.createElement('h3');
  h3.className = 'changelog-title';
  h3.textContent = primary.title;

  const badge = document.createElement('span');
  badge.className = 'tag-badge';
  badge.textContent = primary.tagName === latestTag ? 'Latest' : primary.tagName;

  titleRow.appendChild(h3);
  titleRow.appendChild(badge);

  const meta = document.createElement('p');
  meta.className = 'changelog-meta';
  const parts = [primary.tagName, primary.formattedDate];
  if (primary.apkAsset) parts.push(primary.apkAsset.formattedSize);
  meta.textContent = parts.join(' · ');

  info.appendChild(titleRow);
  info.appendChild(meta);

  headerEl.appendChild(info);
  headerEl.appendChild(createReleaseActions(primary));

  const body = document.createElement('div');
  body.className = 'changelog-body';
  body.appendChild(renderReleaseMarkdown(primary.body));

  card.appendChild(headerEl);
  card.appendChild(body);
  container.appendChild(card);

  // Older stable releases as accordions
  older.forEach((rel) => {
    const details = document.createElement('details');
    details.className = 'older-release';

    const summary = document.createElement('summary');
    const sumLeft = document.createElement('div');
    sumLeft.className = 'changelog-title-row';

    const title = document.createElement('span');
    title.textContent = rel.title;

    const ver = document.createElement('span');
    ver.className = 'tag-badge tag-badge-muted';
    ver.textContent = rel.tagName;

    sumLeft.appendChild(title);
    sumLeft.appendChild(ver);

    const dateSpan = document.createElement('span');
    dateSpan.className = 'changelog-meta';
    dateSpan.style.margin = '0';
    dateSpan.textContent = rel.formattedDate;

    summary.appendChild(sumLeft);
    summary.appendChild(dateSpan);

    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'older-release-body';
    bodyWrap.appendChild(renderReleaseMarkdown(rel.body));
    const actions = createReleaseActions(rel);
    actions.style.marginTop = '18px';
    bodyWrap.appendChild(actions);

    details.appendChild(summary);
    details.appendChild(bodyWrap);
    container.appendChild(details);
  });
}

async function loadReleases({ bypassCache = false } = {}) {
  setStatusDot('loading');
  const result = await fetchStableReleases({ bypassCache });
  applyLatestRelease(result);
}

document.getElementById('retry-releases-btn')?.addEventListener('click', () => {
  loadReleases({ bypassCache: true });
});

// Boot
renderScreenshots();
initReveal();
loadReleases();
