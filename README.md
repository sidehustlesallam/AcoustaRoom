# AcoustaRoom

Mobile-first, local-first room acoustics planner. Draw a room, calculate modes and RT60, look at the 3D room, and get a treatment list with the reason for each item.

Use **Simplify** in the header for plain-English labels. Leave it off for the technical names and formulas.

## Scripts

```bash
npm install
npm test
npm run dev
npm run build
```

## Deploy

`vite.config.ts` uses `base: './'`. The GitHub Pages workflow in `.github/workflows/deploy.yml` builds and publishes `dist` from `main`.

GitHub Pages must be enabled for the repository, with the source set to **GitHub Actions**. Until that setting is on, the deploy job fails with a 404 even when the build succeeds.
