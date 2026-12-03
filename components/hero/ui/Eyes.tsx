"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { COLORS } from "../config";

const L = { cx: 48, cy: 57, rx: 28, ry: 38, rot: -8 };
const R = { cx: 105, cy: 54, rx: 32, ry: 43, rot: 5 };
const HEART = "M0 9 C-14 -2 -12 -13 -5.5 -13 C-2 -13 0 -10 0 -8 C0 -10 2 -13 5.5 -13 C12 -13 14 -2 0 9Z";

/**
 * Cartoon eyes: pupils track the pointer (clamped inside the eye), random blinks with pink lids,
 * and a springy swap to hearts while `love` is true.
 */
export function Eyes({ love }: { love: boolean }) {
  const root = useRef<SVGSVGElement>(null);
  const pupils = useRef<(SVGGElement | null)[]>([]);
  const hearts = useRef<(SVGGElement | null)[]>([]);
  const lidsT = useRef<(SVGGElement | null)[]>([]);
  const lidsB = useRef<(SVGGElement | null)[]>([]);
  const loving = useRef(false);

  // pointer tracking
  useEffect(() => {
    const eyes = [L, R];
    const setters = pupils.current.map((g) => g && { x: gsap.quickTo(g, "x", { duration: 0.35, ease: "power3.out" }), y: gsap.quickTo(g, "y", { duration: 0.35, ease: "power3.out" }) });
    const move = (e: PointerEvent) => {
      const svg = root.current; if (!svg) return;
      const r = svg.getBoundingClientRect();
      const k = r.width / 170; // px per viewBox unit
      eyes.forEach((eye, i) => {
        const ex = r.left + eye.cx * k, ey = r.top + eye.cy * k;
        let dx = (e.clientX - ex) / k, dy = (e.clientY - ey) / k;
        const max = 11, d = Math.hypot(dx / 1, dy / 1.15);
        const f = d > max ? max / d : 1;
        dx *= f; dy *= f * 1.15;
        setters[i]?.x(dx * 0.95); setters[i]?.y(dy * 0.95);
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);

  // blinking
  useEffect(() => {
    const H = 100;
    let call: gsap.core.Tween | null = null;
    const blink = () => {
      if (loving.current) { schedule(); return; }
      const tl = gsap.timeline({ onComplete: schedule });
      const to = (b: number, d: number, ease: string) => {
        tl.to(lidsT.current, { y: -H * (1 - b), duration: d, ease }, ">");
        tl.to(lidsB.current, { y: H * (1 - b), duration: d, ease }, "<");
      };
      to(0.5, 0.09, "power2.in");
      tl.to({}, { duration: Math.random() > 0.7 ? 0.35 : 0.05 });
      to(0, 0.16, "power2.out");
    };
    const schedule = () => { call = gsap.delayedCall(2 + Math.random() * 3.2, blink); };
    gsap.set(lidsT.current, { y: -H }); gsap.set(lidsB.current, { y: H });
    schedule();
    return () => { call?.kill(); gsap.killTweensOf([...lidsT.current, ...lidsB.current]); };
  }, []);

  // hearts (hidden until the first hover)
  useLayoutEffect(() => { gsap.set(hearts.current, { scale: 0, svgOrigin: "0 0" }); }, []);
  useEffect(() => {
    loving.current = love;
    gsap.to(pupils.current, { scale: love ? 0 : 1, duration: 0.18, ease: "power2.in", overwrite: "auto" });
    gsap.to(hearts.current, { scale: love ? 1 : 0, svgOrigin: "0 0", duration: love ? 0.6 : 0.15, ease: love ? "elastic.out(1,0.45)" : "power2.in", stagger: love ? 0.05 : 0, overwrite: "auto" });
    if (love) { gsap.to(lidsT.current, { y: -100, duration: 0.15, overwrite: "auto" }); gsap.to(lidsB.current, { y: 100, duration: 0.15, overwrite: "auto" }); }
  }, [love]);

  const eye = (e: typeof L, i: number) => {
    const id = `eye-clip-${i}`;
    const tf = `rotate(${e.rot} ${e.cx} ${e.cy})`;
    return (
      <g key={i} transform={tf}>
        <clipPath id={id}><ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} /></clipPath>
        <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill="#fff" />
        <g clipPath={`url(#${id})`}>
          <g ref={(r) => { pupils.current[i] = r; }} style={{ transformBox: "fill-box" }}>
            <ellipse cx={e.cx - 3} cy={e.cy + 1} rx={e.rx * 0.38} ry={e.ry * 0.38} fill="#000" />
            <circle cx={e.cx + e.rx * 0.2} cy={e.cy + e.ry * 0.17} r={e.rx * 0.11} fill="#fff" />
          </g>
          <g ref={(r) => { lidsT.current[i] = r; }}>
            <rect x={e.cx - e.rx - 2} y={e.cy - e.ry - 100} width={e.rx * 2 + 4} height={100 + e.ry} fill={COLORS.eyelid} />
            <rect x={e.cx - e.rx - 2} y={e.cy - 1.6} width={e.rx * 2 + 4} height={3} fill="#000" />
          </g>
          <g ref={(r) => { lidsB.current[i] = r; }}>
            <rect x={e.cx - e.rx - 2} y={e.cy + 0} width={e.rx * 2 + 4} height={100 + e.ry} fill={COLORS.eyelid} />
            <rect x={e.cx - e.rx - 2} y={e.cy - 1.6} width={e.rx * 2 + 4} height={3} fill="#000" />
          </g>
          <g transform={`translate(${e.cx} ${e.cy + 2}) scale(${e.rx / 22})`}>
            <g ref={(r) => { hearts.current[i] = r; }}><path d={HEART} fill={COLORS.heart} /></g>
          </g>
        </g>
        <ellipse cx={e.cx} cy={e.cy} rx={e.rx} ry={e.ry} fill="none" stroke="#000" strokeWidth={3.2} />
      </g>
    );
  };

  return (
    <svg ref={root} viewBox="0 0 170 110" width="100%" aria-hidden role="presentation" style={{ overflow: "visible", display: "block" }}>
      {eye(L, 0)}
      {eye(R, 1)}
    </svg>
  );
}
