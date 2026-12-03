import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { Color, HalfFloatType, Mesh, PerspectiveCamera, Texture, Vector2, Vector3, Vector4 } from "three";
import { HeroEffect, TRAIL_N, WORDS_N } from "./HeroEffect";
import { COLORS, QUALITY, SCENE, TEXT_PARALLAX } from "../config";
import type { HeroState } from "../state";
import type { HeadlineAssets } from "./useHeadlineTexture";

const v = new Vector3();
const TRAIL_SPAN = 0.95;        // seconds of cursor history the wake remembers
const WORD_PERIOD = 2.5;        // seconds per eyebrow-word flip slot
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One fused post pass: dispersion + leak + grain + vignette + headline compositor (reveal, wake, word flips). */
export function Post({ state, headline, sphereRef }: { state: HeroState; headline: HeadlineAssets | null; sphereRef: React.RefObject<Mesh> }) {
  const effect = useMemo(() => new HeroEffect(), []);
  const size = useThree((s) => s.size);
  const presence = useRef(0);
  const hist = useRef<{ x: number; y: number; t: number }[]>([]);
  const doneAt = useRef<number | null>(null);
  const ctaEl = useRef<HTMLElement | null>(null);
  const lastT = useRef({ x: 1e9, y: 1e9 });

  useEffect(() => {
    effect.u<Texture | null>("uText").value = headline?.tex ?? null;
    effect.u<Texture | null>("uAlt").value = headline?.alt ?? null;
    effect.u("uTextOn").value = headline ? 1 : 0;
    if (headline) {
      effect.u<Vector4>("uRect").value.copy(headline.rect);
      effect.u<Vector2>("uEyeV").value.copy(headline.eyeV);
      const arr = effect.u<Vector2[]>("uWords").value;
      for (let i = 0; i < WORDS_N; i++) arr[i].copy(headline.words[i] ?? headline.words[0]);
    }
  }, [effect, headline]);
  useEffect(() => { effect.u<Color>("uInk").value.set(COLORS.headline); }, [effect]);

  useFrame(({ clock, camera }, dt) => {
    const q = QUALITY[state.quality];
    const time = clock.elapsedTime;
    effect.u("uTime").value = time;
    effect.u("uAspect").value = size.width / size.height;
    effect.u("uReveal").value = state.reducedMotion ? Math.min(1, state.reveal * 4) : state.reveal;
    effect.u("uVel").value = state.velocity;
    const ie = state.intro * state.intro * (3 - 2 * state.intro);
    effect.u("uLeak").value = state.reducedMotion ? 0.15 : 1 - 0.82 * ie;          // prismatic edge settles after the intro
    // headline + CTA drift in the same direction as the scene but at ~half its rate
    const ox = -state.smooth.x * TEXT_PARALLAX.x, oy = -state.smooth.y * TEXT_PARALLAX.y;
    effect.u<Vector2>("uOff").value.set(ox, oy);
    // CTA follows the headline: write to that ONE element, and only when it moved ≥0.05px (no document-wide style recalcs)
    const cta = (ctaEl.current ??= document.querySelector<HTMLElement>("[data-hero-cta]"));
    const tx = ox * size.width, ty = -oy * size.height;
    if (cta && (Math.abs(tx - lastT.current.x) > 0.05 || Math.abs(ty - lastT.current.y) > 0.05)) {
      lastT.current.x = tx; lastT.current.y = ty;
      cta.style.translate = `calc(-50% + ${tx.toFixed(2)}px) calc(-50% + ${ty.toFixed(2)}px)`;
    }
    effect.u("uWake").value = presence.current;
    effect.u("uCA").value = q.ca ? 1 : 0.35;
    effect.u("uTrailR").value = (state.ringPx * 0.5 * 1.6) / size.height;   // wake radius ≈ 1.6 × ring radius, in viewport-height units

    // ---- cursor wake: remember the lagged ring's recent path, strongest where the cursor is now
    const lx = state.cursorActive ? state.lens.x : state.pointer.x;
    const ly = state.cursorActive ? state.lens.y : state.pointer.y;
    const rect = headline?.rect;
    const overText = !!rect && state.reveal > 0.9 &&
      ly > rect.y - 0.02 && ly < rect.w + 0.02 && lx > rect.x - 0.02 && lx < rect.z + 0.02;
    presence.current += ((overText ? 1 : 0) - presence.current) * (1 - Math.exp(-(overText ? 10 : 3.2) * dt));

    const h = hist.current;
    h.push({ x: lx, y: 1 - ly, t: time });
    while (h.length > 2 && time - h[0].t > TRAIL_SPAN + 0.1) h.shift();
    const tr = effect.u<Vector3[]>("uTrail").value;
    let j = h.length - 1;
    for (let i = 0; i < TRAIL_N; i++) {
      const age = (i / (TRAIL_N - 1)) * TRAIL_SPAN;
      while (j > 0 && time - h[j].t < age) j--;
      const s = h[j];
      tr[i].set(s.x, s.y, Math.pow(1 - i / TRAIL_N, 1.5) * presence.current);
    }

    // ---- eyebrow words flip to italic serif one after another once the reveal has landed
    if (state.reveal >= 0.999 && doneAt.current === null) doneAt.current = time;
    let idx = 0, mix = 0;
    if (doneAt.current !== null && !state.reducedMotion) {
      const tt = Math.max(0, time - doneAt.current - 1.2);
      const slot = Math.floor(tt / WORD_PERIOD) % (WORDS_N + 2), ph = (tt % WORD_PERIOD) / WORD_PERIOD;
      if (slot < WORDS_N) { idx = slot; mix = smooth(0, 0.16, ph) * (1 - smooth(0.62, 0.84, ph)); }
    }
    effect.u("uWordIdx").value = idx;
    effect.u("uWordMix").value = mix;

    // ---- project the pearl so the shader can refract text through it
    const s = sphereRef.current;
    if (s) {
      const cam = camera as PerspectiveCamera;
      s.getWorldPosition(v);
      const dist = v.distanceTo(cam.position);
      v.project(cam);
      const rUv = (SCENE.sphereRadius / (dist * Math.tan((cam.fov * Math.PI) / 360))) * 0.5;
      effect.u<Vector3>("uSphere").value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, rUv);
    }
  });

  return (
    <EffectComposer multisampling={QUALITY[state.quality].msaa} frameBufferType={HalfFloatType} depthBuffer>
      <primitive object={effect} dispose={null} />
    </EffectComposer>
  );
}
