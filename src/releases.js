export const REPO_OWNER = 'mayurdocs';
export const REPO_NAME = 'Saturn';
export const REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
export const RELEASES_PAGE_URL = `${REPO_URL}/releases`;
export const RELEASES_API_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases?per_page=20`;
export const ALLOWED_DOWNLOAD_ORIGIN = 'https://github.com/mayurdocs/Saturn/';

const CACHE_KEY = 'saturn_releases_cache_v1';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const FETCH_TIMEOUT_MS = 8500;

export const FALLBACK_RELEASE = Object.freeze({
  id: 0,
  tag_name: 'v1.0.0',
  name: 'SATURN v1.0.0 — Stable Release',
  draft: false,
  prerelease: false,
  published_at: '2026-12-26T11:04:56Z',
  html_url: 'https://github.com/mayurdocs/Saturn/releases/tag/v1.0.0',
  assets: [
    {
      name: 'Saturn-v1.0.0-universal.apk',
      size: 14589577,
      browser_download_url:
        'https://github.com/mayurdocs/Saturn/releases/download/v1.0.0/Saturn-v1.0.0-universal.apk',
    },
    {
      name: 'Saturn-v1.0.0-universal.apk.sha256',
      size: 94,
      browser_download_url:
        'https://github.com/mayurdocs/Saturn/releases/download/v1.0.0/Saturn-v1.0.0-universal.apk.sha256',
    },
    {
      name: 'SHA256SUMS.txt',
      size: 94,
      browser_download_url:
        'https://github.com/mayurdocs/Saturn/releases/download/v1.0.0/SHA256SUMS.txt',
    },
  ],
  body: `# Saturn v1.0.0

Welcome to the first official stable release of **Saturn** — a minimal, fast, Apple Music–inspired music streaming app for Android.

## Highlights
- **Fast Adaptive Streaming & Deep Buffering:** Media3/ExoPlayer engine with Opus/AAC selection, \`1 MB\` ranged chunk caching, retry backoff, and smart preloading.
- **Zero-Restart Crossfade & Gapless Playback:** Equal-power dual-deck crossfade (\`Off / 2s / 4s / 6s / 8s / 10s\`) with synced artwork crossfade — works on natural song endings and manual **Next** taps.
- **Headphone Spatial Audio:** Single ON/OFF binaural DSP toggle with live mid-song switching and clean bypass when OFF.
- **Synced Lyrics & Translation:** Smooth word/letter-synced animations with inline translation and romanization.
- **Instant Home Launch:** Persisted local Home snapshot paints immediately on launch and refreshes silently in the background.
- **Playlists, Search Categories & Your Replay:** Create/edit playlists with smart related-song suggestions, browse gradient category pages, and explore listening insights in the dedicated Replay activity.
- **Built-In GitHub Releases Updater:** Check, download, SHA-256 verify, and install future stable updates safely from **Settings → About → Updates**.

## Installation
1. Download \`Saturn-v1.0.0-universal.apk\` from the release assets below.
2. Verify its SHA-256 checksum against \`SHA256SUMS.txt\`.
3. Install the APK on any device running **Android 8.0 (API 26)** or newer.

> Future updates use the same \`applicationId\` (\`com.music.saturn\`) and release signing key so upgrades install smoothly in place without losing your library, playlists, or settings.

## Integrity Verification
\`\`\`powershell
Get-FileHash -Algorithm SHA256 .\\Saturn-v1.0.0-universal.apk
\`\`\`
Compare the output against the attached \`SHA256SUMS.txt\` file.

## Notes & Compatibility
- **Minimum Android:** Android 8.0 (API \`26\`)
- **Application ID:** \`com.music.saturn\`
- **Version:** \`1.0.0\` (\`versionCode 1\`)
- Spatial Audio is tuned for stereo headphones/earbuds and is not Dolby Atmos.
- Licensed under **GNU General Public License v3.0 (\`GPL-3.0-only\`)** — see \`LICENSE\` and \`THIRD_PARTY_NOTICES.md\` for full license terms and upstream attributions (\`BitChord\`, \`InnerTubeX\`, \`NewPipeExtractor\`).`,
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
  const releaseUrl = isSafeRepoUrl(raw.html_url) ? raw.html_url : RELEASES_PAGE_URL;

  return {
    tagName: raw.tag_name || 'v1.0.0',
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

/**
 * Fetches stable, non-draft, non-prerelease GitHub Releases from mayurdocs/Saturn.
 * Always resolves (never throws) with either live data or the official v1.0.0 fallback.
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

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(RELEASES_API_URL, {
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

    const payload = await response.json();
    if (!Array.isArray(payload)) {
      throw new Error('Unexpected response from GitHub API');
    }

    const stable = payload
      .filter((r) => r && !r.draft && !r.prerelease)
      .sort(compareReleases);

    if (stable.length === 0) {
      throw new Error('No stable releases found');
    }

    writeCache(stable);
    const normalized = stable.map(normalizeRelease);
    const latestWithApk = normalized.find((r) => r.apkAsset) || null;

    if (!latestWithApk) {
      const fallback = normalizeRelease(FALLBACK_RELEASE);
      return {
        source: 'fallback',
        cached: false,
        error: 'Latest release is missing an APK asset. Falling back to v1.0.0.',
        latest: fallback,
        all: normalized.length ? normalized : [fallback],
      };
    }

    return {
      source: 'live',
      cached: false,
      error: null,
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
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Strict XSS-safe inline Markdown renderer using DOM APIs (no innerHTML).
 * Supports **bold**, `code`, and [label](https://...).
 */
function appendInlineMarkdown(parent, text) {
  const tokenPattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      parent.appendChild(strong);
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
        a.textContent = linkMatch[1];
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
    const line = lines[i];
    const trimmed = line.trim();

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
      i += 1; // skip closing fence
      const pre = document.createElement('pre');
      pre.className = 'md-code-block';
      const code = document.createElement('code');
      code.textContent = codeLines.join('\n');
      pre.appendChild(code);
      fragment.appendChild(pre);
      continue;
    }

    // Headings (skip redundant H1 title since card header already shows it)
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
