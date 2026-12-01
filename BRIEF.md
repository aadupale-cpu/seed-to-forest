# Seed to Forest: 3D Scroll Website Build Brief

A scroll-driven 3D portfolio piece. One continuous camera journey: **soil → seed → seedling → plant → more plants → forest.**
Built in Google Antigravity with a Gemini model. All assets are already made and processed, so the agent only wires them up.

---

## 1. What is in the zip

```
seed-to-forest/
  BRIEF.md                         this file
  AGENTS.md                        short project rules the agent reads automatically
  ASSET_LICENSES.md                licence notes (all assets are original)
  .agent/skills/scroll-3d-growth/SKILL.md   working rules (copy into your workspace)
  tools/generate_assets.py         regenerates everything; edit colours or counts here
  public/assets/
    models/    13 .glb files (about 230 KB total)
    textures/  9 image files
    data/      manifest.json, forest_layout.json, plants_layout.json
```

Why this lightens the agent's work: the models, textures, forest placement, camera path, light path and stage timings are done. The agent builds the engine and the polish, not the content.

## 2. Asset inventory

All models: metres, +Y up, pivot at the base, vertex colours (no textures needed), double-sided leaves.

| File | What | Height | Triangles | Used in stage |
|---|---|---|---|---|
| seed_half_a / seed_half_b | two seed halves with a pale inside, for the crack | 2.4 cm | 264 each | 2 |
| seed_whole | both halves joined | 2.4 cm | 528 | 1-2 |
| roots | tap root plus 7 laterals, hangs down from origin | 52 cm deep | 328 | 3-4 |
| seedling | stem, two seed leaves, first true leaves | 16 cm | 160 | 3 |
| plant | stylised young plant, alternate leaves | 77 cm | 560 | 4 |
| kangkong | fanning clump of 6 stems (water-spinach style) | 67 cm | 1,872 | 4-5 |
| grass_tuft | 11 blades | 19 cm | 176 | 5 |
| bush | four merged blobs | 82 cm | 1,280 | 6 |
| rock | low-poly rock | 14 cm | 80 | 5-6 |
| tree_young | sapling | 1.9 m | 1,016 | 6 |
| tree_broadleaf | trunk, branches, foliage clumps | 6.2 m | 2,500 | 6 |
| tree_pine | trunk and six cone tiers | 7.8 m | 264 | 6 |

Textures (`public/assets/textures/`):
- `soil_cross_section.jpg` 1024x2048, layered strata with pebbles and root fibres. Front face of the soil cutaway.
- `soil_albedo.jpg`, `soil_normal.png`, `soil_roughness.jpg`: tileable soil for the sides and top of the block.
- `bark_albedo.jpg`, `bark_normal.png`: optional upgrade for trunks (needs UVs, see section 7).
- `ground_grass_albedo.jpg`: tileable ground plane.
- `glow_particle.png`: soft warm glow sprite (seed glow, dust motes, god-ray particles).
- `soft_shadow.png`: black soft blob, put under plants as a fake contact shadow.

Data (`public/assets/data/`):
- `manifest.json`: units, model list, stage timings and titles, 7 camera keyframes, 5 light/fog keyframes, palette, placement notes.
- `plants_layout.json`: 172 instances for stage 5 (22 plants and kangkong clumps, 150 grass tufts).
- `forest_layout.json`: 254 instances for stage 6 (trees, bushes, rocks). Each has `x, z, scale, rotY, growStart, growEnd`. Trees near the centre grow first and the forest spreads outward as you scroll.

## 3. The design in one screen

- **Page**: 700 vh tall. A fixed full-screen canvas. HTML text overlays fade per stage.
- **Scroll**: Lenis for smooth scroll. `progress = scrollY / (scrollHeight - innerHeight)`, smoothed inside `useFrame` with `damp`.
- **Camera**: position and look-at follow Catmull-Rom curves through `manifest.camera_keyframes`.
- **Soil stage**: a cutaway. A box 8 m wide, 4 m deep, top at y=0. Its front face (z = -0.04) shows `soil_cross_section.jpg`. The seed sits at (0, -1.2, 0), just in front of the face, so it reads as a pocket in the soil. The void in front of the block takes the fog colour (dark brown at first).
- **Surface**: a single-sided ground disc (radius 40, faces up) at y=0 with `ground_grass_albedo.jpg`. Seen from below it is invisible, so the cutaway stays clean. When the camera rises through y=0 at stage 3, the world appears.
- **Light and fog**: sun intensity, colour, ambient and fog colour interpolate through `manifest.light_keyframes`. Dark underground, dawn gold at the surface, bright green daylight in the forest.
- **Growth**: scale eases 0 → target inside `[growStart, growEnd]`. Because pivots are at the base, things grow upward.

| Stage | Scroll | What the viewer sees | Headline |
|---|---|---|---|
| 1 Soil | 0 - 15% | Cross-section, drifting particles, pebbles | It starts underground. |
| 2 Seed | 15 - 30% | Push in on the seed; it glows, pulses, then cracks (two halves part) | One seed. Everything inside. |
| 3 Seedling | 30 - 45% | Roots reach down, sprout pushes up, camera rises through the surface into dawn light | It reaches for light. |
| 4 Plant | 45 - 60% | One full plant unfurls leaf by leaf | Roots hold. Leaves open. |
| 5 More plants | 60 - 80% | Plants and grass sprout in waves around it; camera lifts and pulls back | Then it spreads. |
| 6 Forest | 80 - 100% | Trees grow outward, fog, particles, camera rises over the forest | I grow things. Let's build yours. |

## 4. How to run it in Antigravity

1. Create a folder, unzip the package into it, open it as a workspace in Antigravity.
2. Make sure `.agent/skills/scroll-3d-growth/SKILL.md` and `AGENTS.md` are in the workspace root. If your build of Antigravity looks for skills or rules in a different folder, ask the agent: "Where do workspace skills and rules live in this version? Move SKILL.md there."
3. Pick your Gemini model. Use the faster one for the build prompts below. Switch to the strongest one only if a stage gets stuck (camera maths, shader bend, performance).
4. If your version has Planning and Fast modes: Planning for prompts 0 to 2, Fast for 3 to 9.
5. Paste one prompt at a time. Do not paste them all at once. Wait for the browser screenshot check at the end of each, then continue.

## 5. The prompts (paste in order)

### Prompt 0: Read and plan
```
Read BRIEF.md, AGENTS.md, .agent/skills/scroll-3d-growth/SKILL.md and public/assets/data/manifest.json.
Do not write code yet. Reply with: (1) your understanding of the 6 stages, (2) the file structure you will create, (3) any risks or questions. Keep it under 300 words.
```
Done when: the plan matches this brief. If it proposes new assets or a different stack, correct it.

### Prompt 1: Scaffold
```
Scaffold a Vite + React project in this workspace root (keep public/assets, tools, BRIEF.md, AGENTS.md, .agent untouched).
Install: three @react-three/fiber @react-three/drei lenis gsap.
Create:
- src/main.jsx, src/App.jsx
- src/scroll/useScrollProgress.js: Lenis setup; exposes a ref-based store { target, current } where target = scrollY/(scrollHeight-innerHeight); no React state updates per frame.
- src/data/loadManifest.js: fetches /assets/data/manifest.json, forest_layout.json, plants_layout.json.
- index.html + CSS: body height 700vh, fixed full-screen <canvas> container, minimal black-and-white typography overlay layer (system font stack, large light headlines, small caps labels).
Run the dev server. Open the browser and confirm a blank full-screen canvas and that scrolling updates a small debug readout of progress (0-1). Screenshot it.
```
Done when: debug readout moves smoothly 0 to 1.

### Prompt 2: Scene engine (camera, light, fog, growth helper)
```
In src/scene/ create:
- SceneRoot.jsx: R3F <Canvas dpr={[1,1.5]}> with a single useFrame that damps scroll current toward target (damp lambda 4).
- CameraRig.jsx: builds two THREE.CatmullRomCurve3 from manifest.camera_keyframes (positions, look-at targets), samples both by progress mapped to keyframe 'p' values, sets camera each frame.
- LightRig.jsx: ambient + one directional light + scene.fog/background color, all interpolated through manifest.light_keyframes (lerp numbers and colors).
- growth.js: export smootherstep, easeOutBack, growth(progress, start, end) -> 0..1.
- assets.js: useGLTF.preload for seed, seedling, plant, kangkong, roots, grass_tuft, rock, bush, tree_*; a helper mergeGeometry(gltfScene) that returns one BufferGeometry with vertex colours, and a shared MeshStandardMaterial({vertexColors:true, roughness:0.85, metalness:0, side:DoubleSide}).
Add a debug cube at the origin so camera motion is visible. Scroll through and verify the camera travels the 7 keyframes without jumps. Screenshots at 0, 25, 50, 75, 100%. Remove the cube afterwards.
```
Done when: camera path is smooth and fog/background colours change from near-black brown to pale green.

### Prompt 3: Soil stage
```
Create src/scene/SoilBlock.jsx per BRIEF.md section 3: box 8m x 4m x 4m, top at y=0, front face at z=-0.04 using textures/soil_cross_section.jpg (flip Y if upside down: topsoil must be at the top), other faces using soil_albedo/normal/roughness tiled.
Add src/scene/SoilParticles.jsx: ~300 tiny glow_particle.png points drifting slowly in front of the face between y=-3 and y=-0.2 (additive blending, very low opacity), fixed seed for random positions.
Add a few rock.glb instances (scale 0.3-0.8) half-buried along the face for depth.
Add the stage-1 HTML headline from manifest.stages[0] fading in at 0-10% and out by 15%.
Check at progress 0-15%: the face should read as layered earth with a seed-sized empty pocket near (0,-1.2). Screenshot at 0%, 8%, 15%.
```

### Prompt 4: Seed stage
```
Create src/scene/Seed.jsx at (0,-1.2,0). Use seed_half_a and seed_half_b as two meshes in one group.
Timeline from progress 0.15 to 0.30:
- 0.15-0.22: halves together, scale 1, a glow_particle.png sprite behind the seed breathes (scale 1 to 1.6, opacity 0.2 to 0.7).
- 0.22-0.28: halves rotate about the Y axis and move apart on Z by up to 0.012 m (half_a +z, half_b -z); glow peaks, then settles.
- Show the pale inside faces while apart.
Camera already pushes in via the keyframes. Add the stage-2 headline. Screenshot at 0.15, 0.22, 0.26, 0.30. The crack must be clearly visible at 0.26.
```

### Prompt 5: Seedling and roots
```
Create src/scene/Seedling.jsx (seedling.glb at (0,-1.2,0)) and src/scene/Roots.jsx (roots.glb at (0,-1.2,0)).
- Roots: scale Y and XZ from 0 to 1 over progress 0.28-0.40 (grow downward).
- Seedling: scale from 0 to 1 over progress 0.30-0.45 with easeOutBack; add a gentle sway (sin of time, tiny amplitude) once visible.
- Because the seedling is only 16 cm and the surface is at y=0, scale the seedling group up to 7.5x so it reaches the surface by 0.42 and emerges. (Keep root scale consistent.) Use a plain scale multiplier in code, not a model edit.
Add ground disc: single-sided (faces up) circle radius 40 at y=0 using ground_grass_albedo.jpg, repeat 30x30. Add a dawn-colored sun glow sprite near the horizon.
Add the stage-3 headline. Screenshot at 0.30, 0.36, 0.42, 0.46: the sprout must visibly break the surface and the world must appear as the camera rises.
```
Note: if 7.5x looks too chunky, lower it and raise the camera. It is a stylised metaphor, not a botany lesson.

### Prompt 6: The plant
```
Create src/scene/HeroPlant.jsx at (0,0,0) using plant.glb. At progress 0.45 the seedling group fades out as the plant begins; to keep it seamless, scale plant from 0 to 1 over 0.45-0.60 with easeOutBack, rotate it a few degrees as it grows. Use vertex shader bend via material.onBeforeCompile: add a tiny wind sway (sin(time + position.y*3) * 0.01 * position.y) to x.
Add soft_shadow.png as a decal plane under the plant (scale 0.6).
Add stage-4 headline. Screenshots at 0.45, 0.52, 0.60. The plant must look full at 0.60.
```

### Prompt 7: More plants
```
Create src/scene/Patch.jsx. Read plants_layout.json. For each asset type (plant, kangkong, grass_tuft) build one InstancedMesh from the merged GLB geometry and the shared material. Each frame, for every instance compute g = growth(progress, growStart, growEnd) and set the matrix (position x,0,z, rotY, scale * g). Skip updating instances whose g did not change.
Add the stage-5 headline. Camera follows keyframes (lifting and pulling back). Screenshots at 0.60, 0.68, 0.80: plants and grass should sprout in waves outward from the hero plant.
```

### Prompt 8: The forest
```
Create src/scene/Forest.jsx. Read forest_layout.json, same instancing approach as Patch.jsx for tree_broadleaf, tree_pine, tree_young, bush, rock (rock instances: g = 1 always).
Lazy-load: only mount Forest once progress > 0.5.
Add: fog density increases toward the end (scene.fog far distance shrinks with the light keyframes), 200 glow_particle.png motes drifting upward in the air (additive, warm), and a faint god-ray illusion (two large additive, very low opacity gradient planes angled from the sun).
Add the final headline and a CTA button ("View projects") that appears at 92% and links to #projects (placeholder).
Screenshots at 0.80, 0.88, 0.95, 1.0. At 1.0 the camera is above a dense, green, fog-softened forest.
```

### Prompt 9: Text, nav, and finish
```
Build the HTML overlay: a fixed minimal nav (name, "Work", "Contact"), a thin progress line on the left edge, stage labels "01 Soil" ... "06 Forest" that highlight with progress, and the six headlines from manifest.stages centered with fade in/out windows.
Style: minimal black and white UI over the 3D scene, large light-weight type, generous spacing. Make text legible over every stage (soft text shadow or a subtle scrim).
Add a short loading screen that waits for the GLBs and textures, with a thin progress bar.
Screenshot at 0%, 30%, 60%, 100% desktop and a 390x844 mobile viewport.
```

### Prompt 10: Performance and accessibility
```
Audit and fix:
- DPR 1.5 desktop / 1.25 mobile; <Canvas performance> regress on slow frames; no real-time shadows.
- Pause rendering with frameloop="demand" if the page is hidden.
- prefers-reduced-motion: no smooth scrolling, no particles, no sway; stages simply crossfade.
- All text is real HTML; the canvas is aria-hidden; add a visible skip link.
- Measure with the browser: report FPS at stage 6 on desktop and with 4x CPU throttling. If under 30 fps throttled, reduce forest instance counts by trimming forest_layout in code (keep the JSON untouched).
Report numbers, apply fixes, re-measure.
```

### Prompt 11: Build and deploy
```
Run a production build. Report bundle size and fix anything over 600 KB gzipped JS (code-split the forest). Write a README with run/build commands. Deploy-ready for static hosting (Netlify, Vercel, or GitHub Pages) with base path configurable. List any TODOs.
```

## 6. Tuning cheat sheet

| Problem | Fix |
|---|---|
| Soil texture upside down | flip `texture.flipY` or rotate the plane UVs 180° |
| Seedling looks too small or too big | change the scale multiplier in Prompt 5, adjust camera keyframe 0.45 |
| Camera jerks between stages | lower damp lambda (4 → 3), or add duplicate keyframes with the same pose around stage boundaries |
| Flat, plasticky look | add one rim light, slight vignette, bloom (very low) only on glow sprites |
| Forest feels empty | raise tree scale range in code to 1.1-1.6, or use more `bush` instances |
| Mobile stutter | drop grass_tuft instances to 60, trees to 90 |
| Leaves look missing from some angle | confirm `side: DoubleSide` on the shared material |

## 7. Upgrading assets later (optional)

I could not download from model sites inside my sandbox (network allow-list), so every asset here is generated. If you want a more realistic look, swap in CC0 packs:
- Quaternius nature packs, Kenney nature kit, Poly Pizza (CC0 or CC-BY, check each), Poly Haven (CC0 HDRIs and textures), ambientCG (CC0 PBR textures).
- Optimise before use: `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp`.
- Keep the same pivot (base at y=0), metres, and file names so the layouts and manifest keep working. Log each swap in `ASSET_LICENSES.md`.
- Bark textures need UVs. The generated trunks use vertex colours, so apply bark maps only on upgraded models.

## 8. Voice-mode briefing (read this out, about 60 seconds)

1. Unzip the package, open the folder in Antigravity.
2. Use the fast Gemini model for the build, the strongest one only when stuck.
3. Paste prompts 0 to 11 from BRIEF.md one at a time, in order.
4. After each prompt, make the agent screenshot the stage in the browser and check it before the next.
5. The camera path, lights, forest layout and all models are already in the package, so never let the agent regenerate or edit them.
6. If something looks off, use the tuning table in section 6 first.
7. Finish with performance, then the production build and deploy.
