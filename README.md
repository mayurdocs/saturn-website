# Saturn Website

Official static website for **Saturn** — a minimal, AMOLED black and white music player for Android.

- Android app repository: https://github.com/mayurdocs/Saturn
- Latest stable release: https://github.com/mayurdocs/Saturn/releases/latest

## Features

- Apple Music–inspired AMOLED black (`#000000`) & white monochrome theme matching the app's `Color.kt` tokens and bundled `Poppins` typeface.
- Automatic latest stable APK detection via the GitHub Releases API (`mayurdocs/Saturn`), filtering out drafts and prereleases, preferring the universal APK asset, displaying live version, release date, and size, with SHA-256 checksum link and PowerShell verification command.
- Graceful loading, error, and missing-asset handling with an official `v1.0.0` fallback.
- Genuine app screenshots optimized to WebP with an accessible keyboard-navigable lightbox.
- Live Changelog rendered safely from GitHub release notes (strict DOM renderer, no raw `innerHTML`).
- Ready for zero-config static deployment on **Vercel Hobby**.

## Development

```bash
npm install
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Deployment (Vercel)

Configured via `vercel.json` (`framework: "vite"`, `outputDirectory: "dist"`). Connect this repository to a Vercel project on the Hobby plan for automatic production deployments on pushes to `main`.
