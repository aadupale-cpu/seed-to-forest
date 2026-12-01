---
name: scroll-3d-growth
description: Rules for building the scroll-driven "Seed to Forest" 3D site with React Three Fiber. Use for any task touching the 3D scene, scroll, assets, or performance in this project.
---

# Scroll 3D Growth: working rules

1. ONE source of truth: `scrollProgress` (0-1). Raw value from Lenis/scroll position, smoothed in `useFrame` with `THREE.MathUtils.damp(current, target, 4, delta)`. Everything (camera, light, fog, growth, text) reads this value. Never store it in React state; keep it in a ref or a tiny store and read it inside `useFrame`.
2. Assets live in `public/assets/`. Do NOT regenerate or edit them. Metadata (sizes, stage ranges, camera keyframes, light keyframes, placements) lives in `public/assets/data/manifest.json`; layouts in `forest_layout.json` and `plants_layout.json`. Read them, do not hard-code copies.
3. Models use vertex colours and no textures. Material: `MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: DoubleSide })`.
4. Repeated objects use `InstancedMesh`, one per asset type. Merge a GLB's child geometries into one geometry first. Update instance matrices only for instances whose growth window is active or just ended.
5. Growth = scale eased from 0 to target inside `[growStart, growEnd]` using smootherstep. Pivot is the model base, so scaling grows upward from the ground. Seedling and plant may use a slight overshoot (easeOutBack).
6. Units are metres. Ground surface is y = 0. Soil is below. Seed centre is (0, -1.2, 0).
7. Camera: Catmull-Rom curves for position and look-at, from `manifest.camera_keyframes`, sampled at the smoothed progress.
8. Performance budget: DPR clamped to 1.5 (1.25 on mobile), no shadows on instanced forest, shadows only for stages 4-5 on a small area if at all, fog for distance culling, lazy-load forest assets after the first 3 stages are ready. Target 60 fps desktop, 30+ fps mid phones.
9. Accessibility: honour `prefers-reduced-motion` (jump between stage poses, no parallax), real HTML text for all copy, keyboard scroll works, canvas has `aria-hidden` and a text equivalent.
10. After every stage: open the browser, scroll to the stage midpoint, take a screenshot, check the console for errors, fix, then continue. Do not start the next stage with a broken previous one.
