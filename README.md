# AcoustaRoom

Mobile-first, local-first room acoustics planner. Draw a room, calculate modes and RT60, look at the 3D room, and get a treatment list with the reason for each item.

Use **Simple view** in the header for plain-English labels. Leave it off for the technical names and formulas.

## Scripts

```bash
npm install
npm test
npm run lint
npm run dev
npm run build
npm run test:e2e
```

`npm run test:e2e` expects a production build and uses Playwright against the preview server.

## Deploy

`vite.config.ts` uses `base: './'`. The GitHub Pages workflow in `.github/workflows/deploy.yml` builds and publishes `dist` from `main`. Pull requests run the check workflow in `.github/workflows/ci.yml`.

The live site is published at the repository's GitHub Pages URL after a successful deploy from `main`.

## Reversing a release

See `VERSION_TRACKING.md` for the previous commit, the changes in the current version, and the commands that restore the previous version.
