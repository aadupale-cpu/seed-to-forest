# Asset Licences

All 3D models, textures, and layouts in `public/assets/` are original procedural works created for Seed to Forest (no third-party copyrighted assets):

- Base procedural generator: `tools/generate_assets.py` (original work)
- HD Low-Poly GLB upgrades (`seed_*`, `roots`, `seedling`, `plant`, `kangkong`, `grass_tuft`, `rock`, `bush`, `tree_young`, `tree_broadleaf`, `tree_pine`): generated via `tools/upgrade_assets_hd.mjs` (original procedural geometry, metric units, vertex colors, +Y up, base pivot at y=0)
- HD textures (`soil_cross_section.jpg` 1536×3072, `ground_grass_albedo.jpg` 2048×2048, `glow_particle.png` 512×512): generated via `tools/upgrade_textures_hd.py` (original procedural textures)
- Procedural low-poly animals (`src/scene/Animals.jsx`) and forest village + villagers (`src/scene/Village.jsx`): original Three.js procedural geometry
