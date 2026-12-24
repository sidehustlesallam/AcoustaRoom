# AcoustaRoom

Mobile-first, local-first room acoustics planner. Draw a room, calculate modes and RT60, and get a treatment list with the reason for each item.

## Pass 1

This branch contains the physics engine, 2D planner, purpose presets, and reports. The 3D viewer is scheduled for Pass 2.

## Scripts

```bash
npm install
npm test
npm run dev
npm run build
```

## Deploy

`vite.config.ts` uses `base: './'`. The GitHub Pages workflow in `.github/workflows/deploy.yml` builds and publishes `dist` from `main`.
