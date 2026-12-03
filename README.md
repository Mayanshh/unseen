# unseen studio hero — Next.js + TypeScript

```bash
npm i && npm run dev
```

Drop `components/hero`, `public/models`, `public/draco` into your app, load the two fonts (see `app/fonts.ts`), then:

```tsx
"use client";
import { Hero } from "@/components/hero";
<Hero audioSrc="/audio/ambient.mp3" progress={scrollProgress} onMenu={...} links={[...]} />
```

## Architecture
| file | role |
|---|---|
| `config.ts` | **every tunable**: copy, palette, camera, light, quality tiers, headline layout, timings |
| `Hero.tsx` | orchestrator: pointer/velocity, GSAP intro timeline, pause-when-hidden, audio |
| `ui/*` | DOM only: Preloader+Eyes (SVG), Header (scribble hover), Footer, CTA |
| `scene/World.tsx` | assembles props using transforms read from `objectsData.glb` |
| `scene/CameraRig.tsx` | follows the `cam`/`tgt` curves from `objectsData.glb` (+ intro dolly, parallax, breathing) |
| `scene/HeroEffect.ts` | ONE post pass: spectral dispersion, left-edge prism leak, grain, vignette, headline compositor (cursor lens ring, pearl refraction, band-glitch reveal) |
| `scene/Grass.tsx` | single InstancedMesh scattered over `land-group` triangles, GPU wind |

## Performance
Draco decoder is self-hosted; shadows are baked once (static sun); grass is one draw call and tier-scaled by `count`;
`PerformanceMonitor` steps quality high → medium → low (DPR, grass count, reflection res, CA);
rendering pauses when off-screen / tab hidden; no per-frame React renders (all shared state is a mutable ref).

## Scroll
`progress` (0–1) moves the camera along the exported path toward the chair/table/pillows set. Hero = 0.

## Textures (KTX2 / Basis)
`public/textures/*.ktx2` are the baked atlases; `public/basis/` is the transcoder (self-hosted). Room, props and arch are **unlit**
(lighting is baked), the pearl is a **matcap**, particles sample `particles.ktx2` (B channel = mask, 8x2 grid).
`arch-dc.glb` has no UVs, so UVs are generated from `ARCH_UV` in `config.ts`.
`ao.ktx2` (top-down shoreline map) is **off** until you set its world rect in `SHORELINE` (config.ts) and `enabled: true`.

## Known approximations (please read)
Geometry + baked atlases are yours; the rest was reconstructed from the video:
water, sky, grass/land colours and FOV (`CAMERA.fov`) are tuned by eye in `config.ts`.
`floor-dc.glb` placement is a guess (`SCENE.floorScale/floorY`); it sits under the water.
Fonts are look-alikes (Inter Tight + Bodoni Moda) — swap for the originals.

## v3 changes (this revision)
- **Black glitch blocks fixed**: `land-group.glb` has no normals; the lit material produced NaN. Land is now unlit; the post shader also NaN/Inf-guards every sample.
- **Sharpness**: KTX2 atlases (single mip) are transcoded to RGBA8 with a full mip chain + 16× anisotropy (`scene/ktx.ts`), 4× MSAA in the composer, dispersion is radial/edge-only (centre is sharp), `uLeak` now actually settles after the intro, reflection target never drops below 768px.
- **Water**: analytic smooth ripples (no value-noise blocks), swirl-warped mirror, rock ripple rings, pale glint sheets, darker mauve base, level `SCENE.waterY = -0.002` (tune against the reference).
- **Headline**: opaque canvas (R = coverage, G = reveal order) – no more speckled letters; weights in `HEADLINE.weight`; headline + CTA drift at half the scene parallax (`TEXT_PARALLAX`).
- **Butterflies** (`scene/Butterflies.tsx`): instanced, shader-flapped, procedural wings; count grows with `state.progress`. Tune in `BUTTERFLIES`.
- Camera re-fitted to the reference at neutral pointer (`HERO_VIEW`).

## v4 changes
- **Butterflies now spawn from the cursor** (`scene/CursorButterflies.tsx`, tune via `SWARM` in config): hidden + zero-cost until the pointer moves, ring-buffer pool per quality tier, all flight/flap/fade on the GPU, soft glow + depth-of-field blur.
- **Particles are real dust motes** (`scene/Particles.tsx`): fixed shape/size, slow smooth drift, no flipbook/twinkle flicker.
- **Water**: level corrected to `SCENE.waterY = 0.0025` (the lilac slab was the mirror seeing under the stairs), much stronger visible ripples, lit ripple facets.
- **Performance**: reflection target no MSAA + grass drawn at 35% in the reflection pass; dpr/MSAA/grass tiers lowered; post shader 5 dispersion taps, 4 glow taps, headline + wake work only inside the text rect and only while the wake is active; CTA parallax writes a single element (no document-wide style recalcs).
