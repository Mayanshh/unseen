"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { COPY, TIMING } from "./config";
import { createHeroState, type HeroState } from "./state";
import { Preloader } from "./ui/Preloader";
import { Header } from "./ui/Header";
import { Footer } from "./ui/Footer";
import { Cta } from "./ui/Cta";
import { Cursor } from "./ui/Cursor";
import s from "./hero.module.css";

const Scene = dynamic(() => import("./scene/Scene"), { ssr: false });

export interface HeroProps {
  /** optional ambient loop, played when the visitor chooses "Enter" (with audio) */
  audioSrc?: string;
  /** skip the preloader (e.g. on return visits) */
  skipPreloader?: boolean;
  onEnter?: (withAudio: boolean) => void;
  onMenu?: (open: boolean) => void;
  links?: { label: string; href: string }[];
  ctaHref?: string;
  /** 0..1 scroll progress along the exported camera path (0 = hero shot) */
  progress?: number;
}

export function Hero({ audioSrc, skipPreloader = false, onEnter, onMenu, links, ctaHref, progress = 0 }: HeroProps) {
  const root = useRef<HTMLElement>(null);
  const preRef = useRef<HTMLDivElement>(null);
  const state = useMemo<HeroState>(() => createHeroState(), []);
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(skipPreloader);
  const [uiIn, setUiIn] = useState(false);
  const [gone, setGone] = useState(skipPreloader);
  const [sound, setSound] = useState(false);
  const [active, setActive] = useState(true);
  const audio = useRef<HTMLAudioElement | null>(null);
  const pending = useRef<boolean | null>(null);

  state.progress = progress;

  // pointer + velocity (+ gentle auto-drift on touch devices)
  useEffect(() => {
    state.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let lx = 0.5, ly = 0.5;
    const move = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth, y = e.clientY / window.innerHeight;
      state.velocity = Math.min(1, state.velocity + Math.hypot(x - lx, (y - ly) * 0.56) * 4);
      lx = x; ly = y; state.pointer.x = x; state.pointer.y = y;
    };
    const tick = (t: number) => {
      state.velocity *= 0.9;
      if (coarse) { state.pointer.x = 0.5 + Math.sin(t * 0.00028) * 0.2; state.pointer.y = 0.5 + Math.cos(t * 0.00021) * 0.12; }
    };
    window.addEventListener("pointermove", move, { passive: true });
    const loop = () => tick(performance.now());
    gsap.ticker.add(loop);
    return () => { window.removeEventListener("pointermove", move); gsap.ticker.remove(loop); };
  }, [state]);

  // pause rendering when off-screen / tab hidden
  useEffect(() => {
    const el = root.current; if (!el) return;
    let vis = true, inView = true;
    const apply = () => setActive(vis && inView);
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; apply(); }, { threshold: 0.01 });
    const onVis = () => { vis = document.visibilityState === "visible"; apply(); };
    io.observe(el); document.addEventListener("visibilitychange", onVis);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", onVis); };
  }, []);

  const play = useCallback((withAudio: boolean) => {
    const tl = gsap.timeline();
    tl.to(preRef.current, { opacity: 0, duration: TIMING.preloaderOut, ease: "power2.inOut", onComplete: () => setGone(true) }, 0)
      .to(preRef.current?.firstElementChild ?? null, { scale: 0.94, duration: TIMING.preloaderOut, ease: "power2.in" }, 0)
      .to(state, { intro: 1, duration: TIMING.cameraIntro, ease: "none" }, 0)
      .to(state, { reveal: 1, duration: TIMING.headlineReveal, ease: "power2.inOut" }, TIMING.headlineDelay)
      .add(() => setUiIn(true), 0.35);
    if (withAudio && audioSrc) {
      const a = (audio.current ??= Object.assign(new Audio(audioSrc), { loop: true, volume: 0 }));
      a.play().then(() => { setSound(true); gsap.to(a, { volume: 0.5, duration: 2.5 }); }).catch(() => undefined);
    }
    onEnter?.(withAudio);
  }, [audioSrc, onEnter, state]);

  // Enter pressed → wait for the 3D scene (shaders compiled) then run the intro
  const enter = useCallback((withAudio: boolean) => {
    if (entered) return;
    setEntered(true);
    pending.current = withAudio;
  }, [entered]);

  useEffect(() => {
    if (ready && pending.current !== null) { const a = pending.current; pending.current = null; play(a); }
  }, [ready, entered, play]);

  // skipPreloader: run the reveal as soon as the scene is ready
  useEffect(() => { if (skipPreloader && ready) { gsap.to(state, { intro: 1, duration: TIMING.cameraIntro, ease: "none" }); gsap.to(state, { reveal: 1, duration: TIMING.headlineReveal, ease: "power2.inOut", delay: TIMING.headlineDelay }); setUiIn(true); } }, [skipPreloader, ready, state]);

  const onReady = useCallback(() => setReady(true), []);
  const toggleSound = () => {
    const a = audio.current;
    if (!a) { setSound((v) => !v); return; }
    if (sound) { gsap.to(a, { volume: 0, duration: 0.5, onComplete: () => a.pause() }); setSound(false); }
    else { a.play().then(() => gsap.to(a, { volume: 0.5, duration: 1 })).catch(() => undefined); setSound(true); }
  };

  useEffect(() => () => { audio.current?.pause(); }, []);

  return (
    <section ref={root} className={s.hero} aria-label="Introduction">
      <h1 className={s.srOnly}>{COPY.eyebrow.toLowerCase()}: {COPY.line1} {COPY.line2}</h1>
      <Scene state={state} active={active} onReady={onReady} />
      <Cursor state={state} enabled={uiIn} />
      <div className={s.ui} data-in={uiIn}>
        <Header onMenu={onMenu} links={links} />
        <Cta href={ctaHref} />
        <Footer sound={sound} onToggleSound={toggleSound} />
      </div>
      {!gone && <Preloader ref={preRef} onEnter={enter} busy={entered} />}
    </section>
  );
}
