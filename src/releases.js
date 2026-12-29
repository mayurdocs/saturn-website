export const REPO_OWNER = 'mayurdocs';
export const REPO_NAME = 'Saturn';
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const RELEASES_PAGE_URL = `${REPO_URL}/releases`;
export const LATEST_RELEASE_PAGE_URL = `${RELEASES_PAGE_URL}/latest`;
export const RELEASES_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=20`;
export const LATEST_RELEASE_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
export const ALLOWED_DOWNLOAD_ORIGIN = 'https://github.com/mayurdocs/Saturn/';

const CACHE_KEY = 'saturn_releases_cache_v2';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const FETCH_TIMEOUT_MS = 8500;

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
  const apkAsset = selectUniversalApk(raw.assets);
  const checksumAsset = selectChecksumAsset(raw.assets, apkAsset);
  const releaseUrl = isSafeRepoUrl(raw.html_url) ? raw.html_url : LATEST_RELEASE_PAGE_URL;

  return {
    tagName: raw.tag_name || 'Latest',
    title: raw.name || raw.tag_name || 'Saturn Release',
    publishedAt: raw.published_at || '',
    formattedDate: formatReleaseDate(raw.published_at),
    releaseUrl,
    body: typeof raw.body === 'string' ? raw.body : '',
    apkAsset: apkAsset
      ? {
          name: apkAsset.name,
          size: apkAsset.size,
          formattedSize: formatBytes(apkAsset.size),
          downloadUrl: apkAsset.browser_download_url,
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

function readCache() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.releases) || Date.now() - parsed.ts > CACHE_TTL_MS) {
      return null;
    }
    return parsed.releases;
  } catch {
    return null;
  }
}

function writeCache(releases) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), releases }));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

async function fetchJsonWithTimeout(url) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      const reason =
        response.status === 403 || response.status === 429
          ? 'GitHub API rate limit reached'
          : `GitHub API returned ${response.status}`;
      throw new Error(reason);
    }
    return await response.json();
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Fetches stable, non-draft, non-prerelease GitHub Releases from mayurdocs/Saturn.
 * Always resolves (never throws) with either live data or a safe /releases/latest fallback.
 */
export async function fetchStableReleases({ bypassCache = false } = {}) {
  if (!bypassCache) {
    const cached = readCache();
    if (cached && cached.length > 0) {
      const normalized = cached.map(normalizeRelease);
      const latestWithApk = normalized.find((r) => r.apkAsset) || normalized[0];
      return {
        source: 'live',
        cached: true,
        error: null,
        latest: latestWithApk,
        all: normalized,
      };
    }
  }

  try {
    const payload = await fetchJsonWithTimeout(RELEASES_API_URL);
    if (!Array.isArray(payload)) {
      throw new Error('Unexpected response from GitHub API');
    }

    const stable = payload
      .filter((r) => r && !r.draft && !r.prerelease)
      .sort(compareReleases);

    if (stable.length === 0) {
      // Secondary check against /releases/latest
      const single = await fetchJsonWithTimeout(LATEST_RELEASE_API_URL);
      if (single && !single.draft && !single.prerelease) {
        stable.push(single);
      } else {
        throw new Error('No stable releases found');
      }
    }

    writeCache(stable);
    const normalized = stable.map(normalizeRelease);
    const latestWithApk = normalized.find((r) => r.apkAsset) || normalized[0];

    return {
      source: 'live',
      cached: false,
      error: latestWithApk.apkAsset ? null : 'Latest release is missing a direct APK asset.',
      latest: latestWithApk,
      all: normalized,
    };
  } catch (err) {
    const fallback = normalizeRelease(FALLBACK_RELEASE);
    const message =
      err?.name === 'AbortError'
        ? 'GitHub took too long to respond'
        : err?.message || 'Unable to reach GitHub API';

    return {
      source: 'fallback',
      cached: false,
      error: message,
      latest: fallback,
      all: [fallback],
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
