"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import type { HeroState } from "../state";
import s from "../hero.module.css";

const INTERACTIVE = "a,button,[role='button'],input,textarea,select,[data-cursor='hide']";

/**
 * Thin ring that trails the native cursor (video: lags ~0.25s, stretches along its velocity,
 * collapses while the pointer is over a link/button). Its lagged position also drives the
 * headline lens in the post pass, so the ring and the magnified glyphs always coincide.
 * Fine pointers only; the native cursor is left untouched.
 */
export function Cursor({ state, enabled }: { state: HeroState; enabled: boolean }) {
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ring.current;
    if (!el || !enabled) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const reduce = state.reducedMotion;
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const cur = { x: target.x, y: target.y };
    let seen = false, hidden = false, vis = 0;

    const measure = () => { state.ringPx = el.offsetWidth || 40; };
    measure();

    const move = (e: PointerEvent) => {
      target.x = e.clientX; target.y = e.clientY;
      if (!seen) { seen = true; cur.x = target.x; cur.y = target.y; }
      hidden = !!(e.target as Element | null)?.closest?.(INTERACTIVE);
    };
    const leave = () => { seen = false; };
    const tick = (_t: number, dtMs: number) => {
      const dt = Math.min(0.05, dtMs / 1000);
      const k = reduce ? 1 : 1 - Math.exp(-10 * dt);
      const vx = target.x - cur.x, vy = target.y - cur.y;
      cur.x += vx * k; cur.y += vy * k;
      const want = seen && !hidden ? 1 : 0;
      vis += (want - vis) * (1 - Math.exp(-(want ? 14 : 18) * dt));
      const speed = Math.hypot(vx, vy);
      const stretch = reduce ? 0 : Math.min(0.38, speed / 150);
      const ang = Math.atan2(vy, vx);
      el.style.opacity = String(Math.min(1, vis * 1.4));
      el.style.transform = `translate3d(${cur.x}px,${cur.y}px,0) rotate(${ang}rad) scale(${(1 + stretch) * vis},${(1 - stretch * 0.5) * vis})`;
      state.lens.x = cur.x / window.innerWidth;
      state.lens.y = cur.y / window.innerHeight;
    };

    state.cursorActive = true;
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    window.addEventListener("resize", measure);
    gsap.ticker.add(tick);
    return () => {
      state.cursorActive = false;
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      window.removeEventListener("resize", measure);
      gsap.ticker.remove(tick);
    };
  }, [enabled, state]);

  return <div ref={ring} className={s.ring} aria-hidden />;
}
