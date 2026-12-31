export const TOP_PICKS = [
  {
    id: 'pick-spatial',
    eyebrow: 'Audio Architecture',
    title: 'Headphone Spatial Audio',
    subtitle: 'Real-time stereo-to-binaural DSP with instant mid-song toggle and bit-clean bypass.',
    meta: 'PCM Processor · Zero Latency Toggle',
    image: '/images/artwork/art-spatial.jpg',
    targetSection: '#features',
    screenshotId: 'player',
  },
  {
    id: 'pick-lyrics',
    eyebrow: 'Immersive Listening',
    title: 'Late-Night Synced Lyrics',
    subtitle: 'Word and letter-level synced lines with tap-to-seek, translation, and romanization built right in.',
    meta: 'LyricsPlus · Multi-Script Support',
    image: '/images/artwork/art-late-night.jpg',
    targetSection: '#screenshots',
    screenshotId: 'lyrics',
  },
];

export const EDITORIAL_COLLECTIONS = [
  {
    id: 'col-piano',
    title: 'AMOLED & Dynamic',
    subtitle: 'True black, clean light & artwork-reactive themes',
    tag: 'Appearance',
    image: '/images/artwork/art-midnight.jpg',
    screenshotId: 'home',
    detail: 'Switch freely between Light, true AMOLED Dark, and artwork-reactive Dynamic mode — plus opt-in Liquid Glass frosted controls.',
  },
  {
    id: 'col-vinyl',
    title: 'Dual-Deck Crossfade',
    subtitle: 'Equal-power transitions from 2s to 10s',
    tag: 'Playback Engine',
    image: '/images/artwork/art-vinyl.jpg',
    screenshotId: 'queue',
    detail: 'Zero-restart dual-deck crossfade blends tracks smoothly with synced artwork transitions on natural endings and manual Next taps.',
  },
  {
    id: 'col-spatial',
    title: 'Reference Audio',
    subtitle: 'Opus / AAC adaptive streaming & cache',
    tag: 'Media3 Pipeline',
    image: '/images/artwork/art-spatial.jpg',
    screenshotId: 'player',
    detail: '1 MB ranged chunk disk caching (250 MB–2 GB LRU), retry backoff, and up to 8 MB lookahead buffering inside a foreground MediaSessionService.',
  },
  {
    id: 'col-rain',
    title: 'Lyrics & Translation',
    subtitle: 'Word-synced focus for every track',
    tag: 'Lyrics Engine',
    image: '/images/artwork/art-late-night.jpg',
    screenshotId: 'lyrics',
    detail: 'Follow every syllable with smooth letter-synced animations, inline translation, romanization, and tap-any-line seeking.',
  },
  {
    id: 'col-hall',
    title: 'Your Replay',
    subtitle: 'Private local listening analytics',
    tag: 'Insights',
    image: '/images/artwork/art-acoustics.jpg',
    screenshotId: 'replay',
    detail: 'Track completion rate, daily rhythm, peak listening hours, and top artists locally — never uploaded or locked behind a subscription.',
  },
  {
    id: 'col-studio',
    title: 'Local Songs & Library',
    subtitle: 'MP3, M4A, FLAC & YouTube Music sync',
    tag: 'Library',
    image: '/images/artwork/art-studio.jpg',
    screenshotId: 'library',
    detail: 'Automatic MediaStore scanning for offline device audio sits beside your Favorites, custom Playlists, Albums, Artists, and optional Google account.',
  },
];

export const APP_HIGHLIGHTS = [
  {
    title: 'Dynamic Theme & Opt-in Liquid Glass',
    detail: 'Artwork-reactive deep surfaces, monochrome hairline cards, and optional frosted floating controls.',
  },
  {
    title: 'Local Songs Offline Scanning',
    detail: 'Automatic MediaStore detection for MP3, M4A, and FLAC with instant Play, Shuffle, and Rescan.',
  },
  {
    title: 'Full Player Song Info Sheet',
    detail: 'Live codec badges (Opus / AAC), bitrate, sample rate, channels, cache state, and Spatial Audio status.',
  },
  {
    title: 'Built-In GitHub Updater',
    detail: 'Styled Markdown release notes, live download progress, SHA-256 verification, and in-place upgrades.',
  },
];

export const FEATURES = [
  {
    id: 'streaming',
    index: '01',
    span: 'wide',
    icon: 'zap',
    title: 'Adaptive Streaming & Deep Buffering',
    description:
      'Media3 / ExoPlayer foreground MediaSessionService with Opus/AAC selection, 1 MB ranged chunk disk caching (250 MB–2 GB LRU), retry backoff, and up to 8 MB lookahead buffering.',
    meta: 'Media3 · 8 MB Lookahead',
  },
  {
    id: 'crossfade',
    index: '02',
    span: 'normal',
    icon: 'wave',
    title: 'Zero-Restart Crossfade',
    description:
      'Equal-power dual-deck crossfade (Off, 2s, 4s, 6s, 8s, 10s) with synced artwork transitions on natural endings and manual Next taps.',
    meta: 'Dual-Deck Engine',
  },
  {
    id: 'spatial',
    index: '03',
    span: 'normal',
    icon: 'headphones',
    title: 'Headphone Spatial Audio',
    description:
      'Single ON/OFF binaural DSP toggle with live mid-song switching and clean bypass when disabled. Tuned for stereo headphones.',
    meta: 'Binaural PCM DSP',
  },
  {
    id: 'theme',
    index: '04',
    span: 'normal',
    icon: 'layers',
    title: 'Dynamic Theme & Liquid Glass',
    description:
      'Switch between Light, true AMOLED Dark, and artwork-reactive Dynamic mode. Enable frosted floating controls and Square or Full artwork.',
    meta: 'Jetpack Compose',
  },
  {
    id: 'lyrics',
    index: '05',
    span: 'normal',
    icon: 'lyrics',
    title: 'Synced Lyrics & Translation',
    description:
      'Word and letter-synced lines with tap-to-seek, inline translation, and romanization inside the full-screen player.',
    meta: 'LyricsPlus',
  },
  {
    id: 'local',
    index: '06',
    span: 'normal',
    icon: 'folder',
    title: 'Local Songs & Library',
    description:
      'Automatic MediaStore scanning for MP3, M4A, and FLAC alongside Favorite Songs, custom Playlists, Albums, Artists, and History.',
    meta: 'Cloud + Offline',
  },
  {
    id: 'replay',
    index: '07',
    span: 'normal',
    icon: 'chart',
    title: 'Your Replay Insights',
    description:
      'Private on-device listening analytics featuring completion ring, daily rhythm chart, peak listening period, and Top Mix playback.',
    meta: 'On-Device Only',
  },
  {
    id: 'updater',
    index: '08',
    span: 'normal',
    icon: 'download',
    title: 'Built-In GitHub Updater',
    description:
      'Automatic stable release detection with styled Markdown notes, SHA-256 checksum verification, and safe in-place upgrades.',
    meta: 'SHA-256 Verified',
  },
  {
    id: 'controls',
    index: '09',
    span: 'wide',
    icon: 'sliders',
    title: 'Everyday Controls & Account Polish',
    description:
      'Variable speed (0.75×–1.5×), Apple Music–style sleep timer with live countdown pill, volume normalization, Wi-Fi-only streaming, optional music video mode, manual-only Home refresh, and deduplicated YouTube Music account switching.',
    meta: 'Room · Coil 3 · GPL-3.0',
  },
];

export const TECH_STACK = [
  'Kotlin',
  'Jetpack Compose',
  'Material 3',
  'Media3 / ExoPlayer',
  'Opus & AAC',
  'Room',
  'Coil 3',
  'GPL-3.0-only',
];

export const SEARCH_INDEX = [
  { type: 'Section', title: 'Home', subtitle: 'Editorial overview & latest stable download', target: '#home' },
  { type: 'Section', title: 'Discover', subtitle: 'Curated audio pillars & visual showcases', target: '#discover' },
  { type: 'Section', title: 'Meet Saturn', subtitle: 'App architecture, highlights & live preview', target: '#app' },
  { type: 'Section', title: 'Features', subtitle: 'Streaming engine, crossfade, lyrics, spatial audio', target: '#features' },
  { type: 'Section', title: 'Screenshots', subtitle: 'Real Android app screens with fullscreen viewer', target: '#screenshots' },
  { type: 'Section', title: 'Changelog', subtitle: 'Live stable release notes from GitHub', target: '#changelog' },
  { type: 'Section', title: 'Download Statistics', subtitle: 'Live GitHub APK download counts by version', target: '#stats' },
  { type: 'Section', title: 'Download & Install', subtitle: 'Universal APK, SHA-256 verification & guide', target: '#download' },
  ...FEATURES.map((f) => ({
    type: 'Feature',
    title: f.title,
    subtitle: f.meta,
    target: '#features',
  })),
  { type: 'Screen', title: 'Full Player', subtitle: 'Edge-to-edge or square artwork player', target: '#screenshots', screenshotId: 'player' },
  { type: 'Screen', title: 'Listen Now', subtitle: 'Instant persisted Home feed', target: '#screenshots', screenshotId: 'home' },
  { type: 'Screen', title: 'Synced Lyrics', subtitle: 'Word-synced lyrics with translation', target: '#screenshots', screenshotId: 'lyrics' },
  { type: 'Screen', title: 'Queue', subtitle: 'Drag-to-reorder playback queue', target: '#screenshots', screenshotId: 'queue' },
  { type: 'Screen', title: 'Search', subtitle: 'Browse categories & instant search', target: '#screenshots', screenshotId: 'search' },
  { type: 'Screen', title: 'Library', subtitle: 'Favorites, playlists & local audio', target: '#screenshots', screenshotId: 'library' },
  { type: 'Screen', title: 'Your Replay', subtitle: 'Completion ring & daily rhythm charts', target: '#screenshots', screenshotId: 'replay' },
  { type: 'Screen', title: 'Updates & Info', subtitle: 'Built-in GitHub Releases updater', target: '#screenshots', screenshotId: 'about' },
];
