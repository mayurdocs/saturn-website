export const REPO_OWNER = 'mayurdocs';
export const REPO_NAME = 'Saturn';
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const RELEASES_PAGE_URL = `${REPO_URL}/releases`;
export const LATEST_RELEASE_PAGE_URL = `${RELEASES_PAGE_URL}/latest`;
export const RELEASES_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=100`;
export const LATEST_RELEASE_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
export const ALLOWED_DOWNLOAD_ORIGIN = 'https://github.com/mayurdocs/Saturn/';

const CACHE_KEY = 'saturn_releases_cache_v3';
export const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const MANUAL_REFRESH_COOLDOWN_MS = 15 * 1000; // 15 seconds
const FETCH_TIMEOUT_MS = 8500;
const MAX_RELEASE_PAGES = 10;

/**
 * Safe offline fallback when the GitHub API is unreachable or rate-limited.
 * Uses the evergreen /releases/latest redirect so links never point to a stale APK.
 */
export const FALLBACK_RELEASE = Object.freeze({
  id: 0,
  tag_name: 'Latest',
  name: 'SATURN — Latest Stable Release',
  draft: false,
  prerelease: false,
  published_at: '',
  html_url: LATEST_RELEASE_PAGE_URL,
  assets: [],
  body: `Unable to load live release notes from GitHub right now.

## Download Latest Stable Build
- Open the [latest stable release on GitHub](${LATEST_RELEASE_PAGE_URL}) to download the newest universal APK and matching \`SHA256SUMS.txt\` checksum file.
- Every stable release uses the same \`com.music.saturn\` package ID and signing certificate for seamless in-place upgrades.

## Built-In Updates
- Once installed, open **Settings → About → Updates** inside Saturn to check, verify SHA-256 checksums, and install future stable releases directly.

## Compatibility
- **Minimum Android:** Android 8.0 (API \`26\`)
- **Application ID:** \`com.music.saturn\`
- **License:** GNU General Public License v3.0 (\`GPL-3.0-only\`)`,
});

function isSafeRepoUrl(url) {
  return typeof url === 'string' && url.startsWith(ALLOWED_DOWNLOAD_ORIGIN);
}

function isSafeExternalUrl(url) {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const decimals = unitIndex >= 2 ? 1 : 0;
  return `${value.toFixed(decimals)} ${units[unitIndex]}`;
}

export function formatReleaseDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function parseSemver(tag) {
  const clean = String(tag || '').trim().replace(/^v/i, '');
  const match = clean.match(/^(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareReleases(a, b) {
  const timeA = Date.parse(a.published_at || '') || 0;
  const timeB = Date.parse(b.published_at || '') || 0;
  const verA = parseSemver(a.tag_name);
  const verB = parseSemver(b.tag_name);

  if (verA && verB) {
    for (let i = 0; i < 3; i += 1) {
      if (verB[i] !== verA[i]) return verB[i] - verA[i];
    }
  }
  return timeB - timeA;
}

export function selectUniversalApk(assets) {
  if (!Array.isArray(assets)) return null;
  const apkAssets = assets.filter(
    (asset) =>
      asset &&
      typeof asset.name === 'string' &&
      asset.name.toLowerCase().endsWith('.apk') &&
      isSafeRepoUrl(asset.browser_download_url)
  );
  if (apkAssets.length === 0) return null;

  const universal = apkAssets.find((a) => a.name.toLowerCase().includes('universal'));
  if (universal) return universal;

  const archSpecificPattern = /(arm64|armeabi|x86_64|x86|v7a|v8a)/i;
  const generic = apkAssets.find((a) => !archSpecificPattern.test(a.name));
  if (generic) return generic;

  const arm64 = apkAssets.find((a) => /arm64/i.test(a.name));
  if (arm64) return arm64;

  return apkAssets[0];
}

export function selectChecksumAsset(assets, apkAsset) {
  if (!Array.isArray(assets)) return null;
  const validAssets = assets.filter(
    (asset) =>
      asset &&
      typeof asset.name === 'string' &&
      isSafeRepoUrl(asset.browser_download_url)
  );

  if (apkAsset) {
    const exactMatch = validAssets.find(
      (a) => a.name.toLowerCase() === `${apkAsset.name.toLowerCase()}.sha256`
    );
    if (exactMatch) return exactMatch;
  }

  const sumsFile = validAssets.find((a) => /^sha256sums(\.txt)?$/i.test(a.name));
  if (sumsFile) return sumsFile;

  const anySha256 = validAssets.find((a) => a.name.toLowerCase().endsWith('.sha256'));
  return anySha256 || null;
}

export function normalizeRelease(raw) {
  const apkAssets = Array.isArray(raw.assets)
    ? raw.assets.filter(
        (asset) =>
          asset &&
          typeof asset.name === 'string' &&
          asset.name.toLowerCase().endsWith('.apk') &&
          isSafeRepoUrl(asset.browser_download_url)
      )
    : [];
  const apkAsset = selectUniversalApk(raw.assets);
  const checksumAsset = selectChecksumAsset(raw.assets, apkAsset);
  const releaseUrl = isSafeRepoUrl(raw.html_url) ? raw.html_url : LATEST_RELEASE_PAGE_URL;
  const apkDownloads = apkAssets.reduce((sum, asset) => {
    const count = Number(asset.download_count);
    return Number.isFinite(count) && count >= 0 ? sum + Math.floor(count) : sum;
  }, 0);
  const hasRealDownloadCount = apkAssets.some((asset) =>
    Number.isFinite(Number(asset.download_count)) && Number(asset.download_count) >= 0
  );

  return {
    tagName: raw.tag_name || 'Latest',
    title: raw.name || raw.tag_name || 'Saturn Release',
    publishedAt: raw.published_at || '',
    formattedDate: formatReleaseDate(raw.published_at),
    isPrerelease: Boolean(raw.prerelease),
    releaseUrl,
    body: typeof raw.body === 'string' ? raw.body : '',
    apkCount: apkAssets.length,
    apkDownloads: hasRealDownloadCount ? apkDownloads : null,
    apkAsset: apkAsset
      ? {
          name: apkAsset.name,
          size: apkAsset.size,
          formattedSize: formatBytes(apkAsset.size),
          downloadUrl: apkAsset.browser_download_url,
          downloadCount:
            Number.isFinite(Number(apkAsset.download_count)) && Number(apkAsset.download_count) >= 0
              ? Math.floor(Number(apkAsset.download_count))
              : null,
        }
      : null,
    checksumAsset: checksumAsset
      ? {
          name: checksumAsset.name,
          downloadUrl: checksumAsset.browser_download_url,
        }
      : null,
  };
}

/**
 * Computes exact total and version-wise APK download counts from normalized releases.
 * Never fabricates or estimates missing counts.
 */
export function computeDownloadStats(releases) {
  if (!Array.isArray(releases) || releases.length === 0) {
    return {
      totalDownloads: 0,
      releaseCount: 0,
      latestTag: null,
      versions: [],
    };
  }

  const latestStable = releases.find((r) => !r.isPrerelease && r.apkAsset) ||
    releases.find((r) => !r.isPrerelease) ||
    releases[0];

  const tracked = releases.filter((r) => r.apkCount > 0 || r.apkDownloads !== null);
  const totalDownloads = tracked.reduce(
    (sum, r) => sum + (Number.isFinite(r.apkDownloads) ? r.apkDownloads : 0),
    0
  );

  const versions = tracked.map((r) => {
    const count = Number.isFinite(r.apkDownloads) ? r.apkDownloads : 0;
    const sharePercent = totalDownloads > 0 ? (count / totalDownloads) * 100 : 0;
    return {
      tagName: r.tagName,
      title: r.title,
      publishedAt: r.publishedAt,
      formattedDate: r.formattedDate,
      isLatest: latestStable ? r.tagName === latestStable.tagName : false,
      isPrerelease: r.isPrerelease,
      apkCount: r.apkCount,
      formattedSize: r.apkAsset ? r.apkAsset.formattedSize : '—',
      downloadCount: count,
      sharePercent,
      releaseUrl: r.releaseUrl,
    };
  });

  return {
    totalDownloads,
    releaseCount: tracked.length,
    latestTag: latestStable ? latestStable.tagName : null,
    versions,
  };
}

export function formatRelativeTime(timestampMs, nowMs = Date.now()) {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '—';
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatExactTimestamp(timestampMs) {
  if (!Number.isFinite(timestampMs) || timestampMs <= 0) return '';
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(timestampMs));
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.releases) || parsed.releases.length === 0) {
      return null;
    }
    const ts = Number(parsed.ts) || 0;
    return {
      ts,
      etag: typeof parsed.etag === 'string' ? parsed.etag : null,
      releases: parsed.releases,
      fresh: ts > 0 && Date.now() - ts < CACHE_TTL_MS,
    };
  } catch {
    return null;
  }
}

function writeCache(releases, etag = null) {
  const ts = Date.now();
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts, etag, releases }));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
  return ts;
}

function parseNextLink(linkHeader) {
  if (!linkHeader) return null;
  const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/i);
  if (!match) return null;
  try {
    const parsed = new URL(match[1]);
    return parsed.origin === 'https://api.github.com' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

async function fetchJsonWithTimeout(url, { etag = null } = {}) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const headers = { Accept: 'application/vnd.github+json' };
    if (etag) headers['If-None-Match'] = etag;
    const response = await fetch(url, {
      headers,
      signal: controller.signal,
    });
    if (response.status === 304) {
      return { notModified: true, data: null, etag, nextUrl: null };
    }
    if (!response.ok) {
      const resetEpochSec = Number(response.headers.get('X-RateLimit-Reset'));
      const rateLimited = response.status === 403 || response.status === 429;
      let reason = `GitHub API returned ${response.status}`;
      if (rateLimited) {
        if (Number.isFinite(resetEpochSec) && resetEpochSec > 0) {
          const waitMin = Math.max(1, Math.ceil((resetEpochSec * 1000 - Date.now()) / 60000));
          reason = `GitHub rate limit reached — resets in ~${waitMin} min`;
        } else {
          reason = 'GitHub API rate limit reached';
        }
      }
      const err = new Error(reason);
      err.rateLimited = rateLimited;
      err.resetAt = Number.isFinite(resetEpochSec) && resetEpochSec > 0 ? resetEpochSec * 1000 : null;
      throw err;
    }
    const data = await response.json();
    return {
      notModified: false,
      data,
      etag: response.headers.get('ETag') || null,
      nextUrl: parseNextLink(response.headers.get('Link')),
    };
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchAllPublishedReleases({ etag = null } = {}) {
  const first = await fetchJsonWithTimeout(RELEASES_API_URL, { etag });
  if (first.notModified) {
    return { notModified: true, releases: null, etag: first.etag };
  }
  if (!Array.isArray(first.data)) {
    throw new Error('Unexpected response from GitHub API');
  }

  const combined = [...first.data];
  let nextUrl = first.nextUrl;
  let pages = 1;
  while (nextUrl && pages < MAX_RELEASE_PAGES) {
    const page = await fetchJsonWithTimeout(nextUrl);
    if (Array.isArray(page.data)) {
      combined.push(...page.data);
    }
    nextUrl = page.nextUrl;
    pages += 1;
  }

  return {
    notModified: false,
    releases: combined,
    etag: first.etag,
  };
}

function buildLiveResult(rawReleases, { cached, stale = false, fetchedAt, error = null }) {
  const allPublished = rawReleases
    .filter((r) => r && !r.draft)
    .sort(compareReleases)
    .map(normalizeRelease);
  const stable = allPublished.filter((r) => !r.isPrerelease);
  const latestPool = stable.length > 0 ? stable : allPublished;
  const latestWithApk = latestPool.find((r) => r.apkAsset) || latestPool[0];
  const stats = computeDownloadStats(allPublished);

  return {
    source: 'live',
    cached,
    stale,
    fetchedAt,
    error: error || (latestWithApk && !latestWithApk.apkAsset ? 'Latest release is missing a direct APK asset.' : null),
    latest: latestWithApk,
    all: latestPool,
    allPublished,
    stats,
  };
}

/**
 * Fetches published GitHub Releases from mayurdocs/Saturn.
 * Uses a persistent 10-minute localStorage cache + ETag conditional requests (304)
 * so normal browsing avoids hitting GitHub's 60 req/hr unauthenticated rate limit.
 * Never fabricates or estimates download counts.
 */
export async function fetchStableReleases({ bypassCache = false } = {}) {
  const cachedEntry = readCache();

  if (!bypassCache && cachedEntry && cachedEntry.fresh) {
    return buildLiveResult(cachedEntry.releases, {
      cached: true,
      stale: false,
      fetchedAt: cachedEntry.ts,
    });
  }

  try {
    const fetched = await fetchAllPublishedReleases({
      etag: cachedEntry?.etag || null,
    });

    if (fetched.notModified && cachedEntry) {
      const ts = writeCache(cachedEntry.releases, cachedEntry.etag);
      return buildLiveResult(cachedEntry.releases, {
        cached: false,
        stale: false,
        fetchedAt: ts,
      });
    }

    const published = (fetched.releases || []).filter((r) => r && !r.draft);
    if (published.length === 0) {
      const single = await fetchJsonWithTimeout(LATEST_RELEASE_API_URL);
      if (single.data && !single.data.draft) {
        published.push(single.data);
      } else {
        throw new Error('No published releases found');
      }
    }

    const sorted = published.sort(compareReleases);
    const ts = writeCache(sorted, fetched.etag);
    return buildLiveResult(sorted, {
      cached: false,
      stale: false,
      fetchedAt: ts,
    });
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'GitHub took too long to respond'
        : err?.message || 'Unable to reach GitHub API';

    // If we have a real cached snapshot from an earlier successful fetch, preserve it transparently
    if (cachedEntry && cachedEntry.releases.length > 0) {
      return buildLiveResult(cachedEntry.releases, {
        cached: true,
        stale: true,
        fetchedAt: cachedEntry.ts,
        error: message,
      });
    }

    const fallback = normalizeRelease(FALLBACK_RELEASE);
    return {
      source: 'fallback',
      cached: false,
      stale: true,
      fetchedAt: null,
      error: message,
      latest: fallback,
      all: [fallback],
      allPublished: [],
      stats: null,
    };
  }
}

/**
 * Strict XSS-safe inline Markdown renderer using DOM APIs (no innerHTML).
 * Supports **bold**, *italic*, `code`, and [label](https://...).
 */
function appendInlineMarkdown(parent, text, depth = 0) {
  if (depth > 4) {
    parent.appendChild(document.createTextNode(text));
    return;
  }

  const tokenPattern = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      const strong = document.createElement('strong');
      appendInlineMarkdown(strong, token.slice(2, -2), depth + 1);
      parent.appendChild(strong);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const em = document.createElement('em');
      appendInlineMarkdown(em, token.slice(1, -1), depth + 1);
      parent.appendChild(em);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.appendChild(code);
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (linkMatch && isSafeExternalUrl(linkMatch[2])) {
        const a = document.createElement('a');
        a.href = linkMatch[2];
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        appendInlineMarkdown(a, linkMatch[1], depth + 1);
        parent.appendChild(a);
      } else {
        parent.appendChild(document.createTextNode(token));
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

/**
 * Converts GitHub release Markdown into clean, safe DOM nodes.
 */
export function renderReleaseMarkdown(markdown) {
  const fragment = document.createDocumentFragment();
  if (!markdown || !markdown.trim()) {
    const empty = document.createElement('p');
    empty.className = 'md-empty';
    empty.textContent = 'No release notes were provided for this version.';
    fragment.appendChild(empty);
    return fragment;
  }

  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      const pre = document.createElement('pre');
      pre.className = 'md-code-block';
      const code = document.createElement('code');
      code.textContent = codeLines.join('\n');
      pre.appendChild(code);
      fragment.appendChild(pre);
      continue;
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      if (level > 1) {
        const h = document.createElement(level === 2 ? 'h4' : 'h5');
        h.className = `md-heading md-h${level}`;
        appendInlineMarkdown(h, headingMatch[2]);
        fragment.appendChild(h);
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      const bq = document.createElement('blockquote');
      bq.className = 'md-quote';
      appendInlineMarkdown(bq, quoteLines.join(' '));
      fragment.appendChild(bq);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const ul = document.createElement('ul');
      ul.className = 'md-list';
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        appendInlineMarkdown(li, lines[i].trim().replace(/^[-*]\s+/, ''));
        ul.appendChild(li);
        i += 1;
      }
      fragment.appendChild(ul);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const ol = document.createElement('ol');
      ol.className = 'md-list md-ordered';
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const li = document.createElement('li');
        appendInlineMarkdown(li, lines[i].trim().replace(/^\d+\.\s+/, ''));
        ol.appendChild(li);
        i += 1;
      }
      fragment.appendChild(ol);
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
      const hr = document.createElement('hr');
      hr.className = 'md-hr';
      fragment.appendChild(hr);
      i += 1;
      continue;
    }

    // Paragraph
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s+|```|>|[-*]\s+|\d+\.\s+|-{3,}$)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    const p = document.createElement('p');
    p.className = 'md-para';
    appendInlineMarkdown(p, paraLines.join(' '));
    fragment.appendChild(p);
  }

  return fragment;
}
