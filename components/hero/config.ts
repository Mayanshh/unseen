/**
 * Single source of truth for every tunable in the hero.
 * Values marked (video) were measured from the reference recording / screenshot.
 */
import { Vector3 } from "three";

export const COPY = {
  brand: "unseen studio",
  eyebrow: "A BRAND, DIGITAL & MOTION STUDIO",
  line1: "Creating the",
  line2: "unexpected",
  cta: "View our work",
  nav: ["Index", "Projects", "Contact"],
  wrapped: "Our 2025 Wrapped",
  year: "©2026",
  lang: ["UNSEEN", "WORLD"],
  preloader: {
    title: "UNSEEN STUDIO®",
    body: "A brand, digital and motion studio creating refreshingly unexpected ideas and striking visuals that help bold brands cut through the noise.",
    enter: "Enter",
    mute: "ENTER WITHOUT AUDIO",
  },
} as const;

/** (video) palette sampled from the frames */
export const COLORS = {
  preloaderBg: "#ecdcd8",
  ink: "#26201f",
  wall: "#e6c4bd",
  wallShadow: "#d5b0a9",
  water: "#8f80a0",
  skyTop: "#b7caf4",
  skyMid: "#f7ecfb",
  skyHorizon: "#f1d3e2",
  fog: "#e3c6d3",
  grassBase: "#a77bb0",
  grassTip: "#e3a6c4",
  rock: "#ecd3c8",
  eyelid: "#f5d4d8",
  heart: "#f03c1c",
  headline: "#241f26",
} as const;

export const FONTS = {
  display: "var(--font-display), 'Bodoni Moda', serif",
  sans: "var(--font-sans), 'Inter Tight', 'Helvetica Neue', Arial, sans-serif",
} as const;

export const MODELS = {
  layout: "/models/objectsData.glb",
  room1: "/models/room-1.glb",
  room2: "/models/room-2.glb",
  arch: "/models/arch-dc.glb",
  floor: "/models/floor-dc.glb",
  rocks: "/models/rocks.glb",
  land: "/models/land-group.glb",
  grass: "/models/grass-simple.glb",
  chair: "/models/chair.glb",
  table: "/models/table-3.glb",
  pillows: "/models/pillows.glb",
  butterfly: "/models/butterfly.glb",
} as const;
export const DRACO_PATH = "/draco/gltf/";
export const BASIS_PATH = "/basis/";

/** Baked-lighting atlases (Basis Universal / KTX2). */
export const TEXTURES = {
  room1: "/textures/room-1.ktx2",
  room2: "/textures/room-2.ktx2",
  arch: "/textures/arch.ktx2",
  rocks: "/textures/rocks.ktx2",
  chair: "/textures/chair.ktx2",
  table: "/textures/table.ktx2",
  pillows: "/textures/pillows.ktx2",
  pearl: "/textures/pearl-matcap.ktx2",
  particles: "/textures/particles.ktx2",
  ao: "/textures/ao.ktx2",
} as const;

/** arch.ktx2 holds the wall's front projection (the "paddle") at this UV rect. */
export const ARCH_UV = { u0: 0.29, u1: 0.712, v0: 0, v1: 1, edge: [0.78, 0.7] as const };

/**
 * ao.ktx2 is a top-down shoreline/contact map. Its world alignment isn't encoded in the file,
 * so it is OFF until you set the world rect it covers (x0,z0 → x1,z1) and flip `enabled`.
 */
export const SHORELINE = { enabled: false, x0: -0.5, z0: -0.45, x1: 0.25, z1: 0.3, strength: 0.35 };

/**
 * Hero pose, fitted against the reference recording by rendering the real GLBs and maximising
 * edge correlation (level camera, pitch 0). yaw is measured from -Z toward -X.
 */
export const HERO_VIEW = {
  pos: [-0.03722, 0.02788, 0.04922] as const,
  look: [-0.21739, 0.02788, -0.41718] as const,
  fov: 35.57,
};

export const CAMERA = {
  fov: 35.57,
  near: 0.002,
  far: 6,
  /** how far the dolly-in travels during the intro (world units) */
  introPush: 0.03,
  introLift: 0.006,
  introFov: 7,
  /** (video) parallax: camera slides and look-target swings with the pointer */
  parallaxPos: 0.0035,
  parallaxLook: 0.012,
  parallaxLift: 0.0012,
  damping: 2.6,
  breathe: 0.0007,
};

export const SCENE = {
  /** solved from the reference frame (screen 0.648,0.455 · radius 0.104H) with the fitted camera */
  spherePos: [-0.0667, 0.0328, -0.1267] as const,
  sphereRadius: 0.0118,
  sphereFloat: 0.0011,
  waterY: 0.0025,
  /** world xz centre + radius of the hero rock: concentric ripple rings radiate from it */
  rockRing: [-0.0292, -0.0709, 0.02] as const,
  waterSize: 3,
  /** arch/floor GLBs are authored ~52x larger than the layout units */
  floorScale: 0.0193,
  floorY: -0.0012,
  sunDir: new Vector3(0.55, 0.62, -0.42),
  sunColor: "#fff1ea",
  sunIntensity: 3.1,
  hemiSky: "#d8d2ff",
  hemiGround: "#e8b7b2",
  hemiIntensity: 0.85,
};

/** The reflection target never drops below 768 wide: a blocky mirror was the worst regression. */
export const QUALITY = {
  high: { dpr: 1.6, grass: 32000, reflect: 1024, ca: true, msaa: 2, rgba: true, swarm: 22 },
  medium: { dpr: 1.3, grass: 20000, reflect: 896, ca: true, msaa: 0, rgba: true, swarm: 14 },
  low: { dpr: 1, grass: 8000, reflect: 640, ca: false, msaa: 0, rgba: false, swarm: 8 },
} as const;
export type QualityTier = keyof typeof QUALITY;

/** headline layout, as fractions of viewport (video) */
export const HEADLINE = {
  eyebrowY: 0.312,
  line1Y: 0.405,
  line2Y: 0.532,
  /** width of "unexpected" as a fraction of viewport width, per breakpoint */
  weight: { line2: 500, eyebrow: 500, line1: 400 },
  widthFrac: (w: number) => (w > 1100 ? 0.335 : w > 700 ? 0.52 : 0.82),
  ctaY: 0.663,
};

/** headline + CTA drift at ~half the rate of the 3D scene (measured on the reference); header/footer stay fixed */
export const TEXT_PARALLAX = { x: 0.006, y: 0.010 };

/**
 * Cursor-born butterflies. Nothing flies until the pointer moves; fast strokes release a few butterflies at the cursor,
 * they flutter near where they were born, then glide away and fade. Pool size per quality tier is QUALITY[tier].swarm.
 */
export const SWARM = {
  minSpeed: 0.35,          // pointer speed (viewport widths / s) needed to spawn
  perSecond: 5.5,          // max spawn rate at full speed
  cooldown: 0.11,          // s between spawns
  life: [5.5, 8.5] as const,
  depth: [0.13, 0.30] as const,   // metres from the camera along the cursor ray
  size: [0.0017, 0.0027] as const,
  glow: 0.55,              // halo strength
  focus: 0.2, focusRange: 0.16,   // depth-of-field: softer wings away from this distance
};

export const TIMING = {
  preloaderOut: 1.25,
  cameraIntro: 3.2,
  headlineReveal: 1.7,
  headlineDelay: 0.45,
  uiStagger: 0.07,
};
