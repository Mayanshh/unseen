import type { QualityTier } from "./config";

/** Mutable, non-reactive state shared by DOM + WebGL (never triggers React renders). */
export interface HeroState {
  /** raw pointer in 0..1 (y down) */
  pointer: { x: number; y: number };
  /** smoothed pointer in -1..1 (y up) used for parallax */
  smooth: { x: number; y: number };
  /** pointer speed (0..1), used for lens/chroma response */
  velocity: number;
  /** lagged ring-cursor position in 0..1 (y down); the headline lens follows this so ring + lens coincide */
  lens: { x: number; y: number };
  /** true once the DOM ring cursor is driving `lens` (fine pointers only) */
  cursorActive: boolean;
  /** ring diameter in CSS px (lens radius derives from it) */
  ringPx: number;
  /** 0 → 1 tweened by the intro timeline */
  intro: number;
  reveal: number;
  /** scroll progress along the camera path (0 = hero) */
  progress: number;
  quality: QualityTier;
  reducedMotion: boolean;
}

export const createHeroState = (): HeroState => ({
  pointer: { x: 0.5, y: 0.5 },
  smooth: { x: 0, y: 0 },
  velocity: 0,
  lens: { x: 0.5, y: 0.5 },
  cursorActive: false,
  ringPx: 40,
  intro: 0,
  reveal: 0,
  progress: 0,
  quality: "high",
  reducedMotion: false,
});
