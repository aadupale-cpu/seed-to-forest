# Seed to Forest

A scroll-driven 3D portfolio experience built with **Vite + React + React Three Fiber + Three.js + Lenis**.

One continuous camera journey across six stages: **Soil → Seed → Seedling → Plant → More Plants → Forest.**

---

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

## Production Build & Preview

```bash
npm run build
npm run preview
```

Output is written to `dist/` as a static site (no backend required).

---

## Deploying to Static Hosting

The Vite `base` path defaults to `./` and can be overridden with `VITE_BASE` for subpath deployments:

- **Netlify / Vercel (root domain):**
  - Build command: `npm run build`
  - Publish directory: `dist`
- **GitHub Pages (project subpath, e.g. `/seed-to-forest/`):**
  ```bash
  VITE_BASE=/seed-to-forest/ npm run build
  ```
  All model, texture, and JSON paths resolve via `import.meta.env.BASE_URL`, so assets work on both root and subpath hosts.

---

## Architecture

- **`src/scroll/useScrollProgress.js`** — Single mutable scroll store (`{ target, current }`) driven by Lenis (automatically disabled under `prefers-reduced-motion`). No per-frame React state updates.
- **`src/scene/SceneRoot.jsx`** — R3F `<Canvas>` with clamped DPR (`1.5` desktop / `1.25` mobile), `PerformanceMonitor` regression, `frameloop="demand"` when the tab is hidden, and `React.lazy` code-splitting for `Forest.jsx` (mounted only after `progress > 0.5`).
- **`src/scene/CameraRig.jsx` & `LightRig.jsx`** — Catmull-Rom spline camera trajectory and piecewise-linear light/fog interpolation driven directly by `public/assets/data/manifest.json`.
- **`src/scene/SoilBlock.jsx`, `SoilParticles.jsx`, `Seed.jsx`, `Roots.jsx`, `Seedling.jsx`, `GroundAndDawn.jsx`, `HeroPlant.jsx`, `Patch.jsx`, `Forest.jsx`** — Six-stage 3D world using merged GLB geometry, shared double-sided vertex-color material, dirty-checked `InstancedMesh` growth updates, and custom vertex-shader wind sway on the hero plant.
- **`src/ui/Overlay.jsx` & `LoadingScreen.jsx`** — Minimal monochrome editorial UI, left-edge clickable stage rail, skip link, accessible Projects/Contact sheet, and asset progress loader.

---

## TODOs / Optional Next Steps

- Visually inspect each stage (`0%, 15%, 26%, 42%, 60%, 80%, 100%`) in a desktop & mobile browser and tune camera keyframes or seedling scale multiplier if desired (see `BRIEF.md` section 6).
- Optionally swap procedural `.glb` assets with CC0 packs per `BRIEF.md` section 7 and log swaps in `ASSET_LICENSES.md`.
