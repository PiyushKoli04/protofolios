# Architecture Overview (Phase 0 Baseline)

This document describes the baseline Cozy Studio 3D prototype prior to refactoring into the Lobby multi-room house architecture.

## Stack & Bundling
- **Runtime:** Vanilla ES Modules + Three.js (`0.174.0`, pinned).
- **Build & Dev Server:** Vite (`vite.config.js`), currently configured with `vite-plugin-singlefile` for zero-dependency static single-file delivery (`dist/index.html`).
- **Quality & Verification Tooling:** `pnpm`, ESLint (`eslint.config.js`), Prettier (`.prettierrc`), Vitest (`vitest.config.js`), and TypeScript JSDoc checking (`tsconfig.json` with `checkJs: true` and `// @ts-check`).

## File Map

| File | Responsibility | Key Exports / Entrypoints |
|---|---|---|
| `index.html` | App mount `#app`, `<canvas id="scene-canvas">`, HUD pills (moods, lamps toggle, camera presets), toast banner | DOM mount & `/src/main.js` script |
| `src/styles.css` | Glassmorphism floating HUD, responsive pill groups, warm studio CSS radial backdrop fallback | Global CSS rules |
| `src/main.js` | Initializes `WebGLRenderer`, `PMREMGenerator` (`RoomEnvironment`), `PerspectiveCamera`, `OrbitControls`, `EffectComposer` (`RenderPass`, `UnrealBloomPass`, `OutputPass`), scene assembly, pointer raycasting, HUD listeners, and RAF loop | Application entrypoint |
| `src/textures.js` | Procedural 2D Canvas PBR textures & dynamic displays | `createWoodFloorTextures`, `createWalnutWoodTexture`, `createFlutedWoodTexture`, `createBrickTextures`, `createRugTextures`, `createMeshFabricTexture`, `createMonitorDisplayTexture`, `createMiniClockTexture`, `createCubeBotFaceTexture`, `createRadialGlowTexture`, `createLinearWashTexture`, `createStudioBackdropTexture` |
| `src/materials.js` | Shared calibrated PBR `MeshStandardMaterial` and `MeshBasicMaterial` palette | `createMaterialPalette` |
| `src/room/helpers.js` | Reusable procedural geometry builders and shadow propagation helper | `enableShadows`, `seededRng`, `createBook`, `createBookRow`, `createBookStack`, `createLatheVessel`, `createBroadLeafPlant`, `createSucculentPlant` |
| `src/room/shell.js` | Cutaway room shell: slab, oak floor, left wall with recessed shelf niche, right wall with 3×3 window cutout & sky plane, corner terracotta brick pillar + cap, area rug | `buildRoomShell` |
| `src/room/deskArea.js` | White 5-drawer desk, LED strips + wall-wash halos, two walnut floating shelves, trailing pothos, succulent, curved ultrawide monitor + stand, keyboard, mouse, cylinder desk lamp, pen cup, mini clock, mug, desk plant | `buildDeskArea` |
| `src/room/chair.js` | Ergonomic mesh office chair with 5-star chrome caster base, contoured seat, armrests, curved backrest, and headrest | `buildErgonomicChair` |
| `src/room/shelvesAndDecor.js` | Left recessed tall bookcase (fluted doors, 8 cubbies, candle, vases, books), floor plant; right low walnut bookcase (8 cubbies, books, cube-bot, sculpture, amphora, pompom flowers, mushroom lamp, corner plant) | `buildShelvesAndDecor` |
| `src/room/atmosphere.js` | Directional sun with 2048×2048 soft shadow map, hemisphere & rim fill lights, window bounce light, volumetric sunbeam cone, drifting dust motes, studio ground shadow/reflection streaks, `scene.background` backdrop, and mood switching (`golden`, `sunset`, `night`) | `buildAtmosphere` |

## Scene Assembly & Coordinate System
- **Units & Bounds:** `1 unit ≈ 1 meter`. Interior floor spans `X ∈ [-2.5, +2.5]` and `Z ∈ [-2.5, +2.5]` at `Y = 0`. Cutaway walls rise to `Y = 3.45` with wall thickness `0.22` extending outward (`X = -2.72`, `Z = -2.72`).
- **Camera Framing:** Default `isometric` camera sits at `(7.8, 6.35, 7.8)` (`fov = 27°`) targeting `(-0.1, 1.32, -0.1)` so the corner brick pillar sits at top-center, the desk wall extends down-left (`+Z`), and the window wall extends down-right (`+X`).
- **Lighting & Post-Processing:**
  1. Primary `DirectionalLight` at `(0.75, 6.6, -7.5)` targets `(0, 1.2, 0)`, shining through the real 3×3 window cutout on `Z = -2.5` to cast window-grid shadows onto the oatmeal rug (`Y = 0.012`).
  2. Emissive fixtures (`windowSky`, `ledStrip`, `deskLampGlow`, `mushroomLampGlow`, `candleGlow`) exceed `UnrealBloomPass` threshold (`0.86`) to produce selective warm bloom before `OutputPass` applies `ACESFilmicToneMapping` and sRGB transfer.
  3. `scene.background` uses an updatable 512×512 radial gradient `CanvasTexture` so `UnrealBloomPass` never paints opaque black over a transparent canvas.
- **Interactivity:** `pointerup` raycasting checks meshes prefixed with `interactive-` (`interactive-monitor`, `interactive-desk-lamp`, `interactive-mushroom-lamp`, `interactive-candle`). Camera preset buttons smoothly lerp `camera.position` and `controls.target` with cubic ease-out.
