import { useEffect, useState } from "react";
import { CanvasTexture, LinearFilter, NoColorSpace, Vector2, Vector4 } from "three";
import { COPY, HEADLINE } from "../config";

export const EYEBROW_WORDS = COPY.eyebrow.split(" ");

/**
 * Everything the post shader needs to composite the headline.
 *  tex : OPAQUE canvas. R = glyph coverage, G = per-glyph reveal order (0..1, constant inside each glyph box)
 *        (the old RGBA version lost the order on antialiased edges to premultiplied alpha → speckled letters)
 *  alt : the eyebrow words set in italic serif (the words flip to it in turn)
 *  rect: canvas rectangle in viewport fractions (x0, y0, x1, y1; y measured from the top)
 *  words: x-range (viewport uv) of each eyebrow word; eyeV: canvas-v band of the eyebrow
 * The canvas only covers the text block (not the whole screen) so it stays cheap to upload.
 */
export interface HeadlineAssets { tex: CanvasTexture; alt: CanvasTexture; rect: Vector4; words: Vector2[]; eyeV: Vector2 }

function seeded(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function useHeadlineTexture(enabled: boolean) {
  const [assets, setAssets] = useState<HeadlineAssets | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let raf = 0, dead = false;
    const rect = new Vector4(), eyeV = new Vector2();
    const words = EYEBROW_WORDS.map(() => new Vector2());
    let cur: HeadlineAssets | null = null;

    const mkTex = (c: HTMLCanvasElement) => {
      const t = new CanvasTexture(c);
      t.minFilter = LinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = NoColorSpace; // R is data
      return t;
    };

    const draw = () => {
      const W = window.innerWidth, H = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cs = getComputedStyle(document.documentElement);
      const sans = cs.getPropertyValue("--font-sans").trim() || "Inter Tight, sans-serif";
      const serif = cs.getPropertyValue("--font-display").trim() || "Bodoni Moda, serif";

      const mc = document.createElement("canvas").getContext("2d")!;
      const ls = (c: CanvasRenderingContext2D, v: string) => { if ("letterSpacing" in c) (c as unknown as { letterSpacing: string }).letterSpacing = v; };
      ls(mc, "0px"); mc.font = `${HEADLINE.weight.line2} 100px ${sans}`;
      const fs = (100 * (W * HEADLINE.widthFrac(W))) / mc.measureText(COPY.line2).width;
      const es = Math.max(11, fs * 0.17);
      const cx = W / 2;
      const yEye = H * HEADLINE.eyebrowY, y1 = H * HEADLINE.line1Y + fs * 0.3, y2 = H * HEADLINE.line2Y + fs * 0.34;

      // canvas rect around the whole block (generous margins for italics overshoot + descenders)
      const rw = Math.min(W, W * HEADLINE.widthFrac(W) * 1.45 + es * 4);
      const rx0 = cx - rw / 2, ry0 = yEye - es * 2.4, ry1 = y2 + fs * 0.5, rh = ry1 - ry0;
      rect.set(rx0 / W, ry0 / H, (rx0 + rw) / W, ry1 / H);

      const make = () => { const c = document.createElement("canvas"); c.width = Math.round(rw * dpr); c.height = Math.round(rh * dpr); const x = c.getContext("2d")!; x.setTransform(dpr, 0, 0, dpr, -rx0 * dpr, -ry0 * dpr); x.textBaseline = "alphabetic"; x.textAlign = "left"; x.fillStyle = "#000"; x.fillRect(rx0, ry0, rw, rh); return { c, x }; };
      const main = make(), alt = make();

      // reveal order per glyph: scattered, but eyebrow tends to come first and "unexpected" last
      const rnd = seeded(7);
      const glyphs = (ctx: CanvasRenderingContext2D, text: string, baseline: number, font: string, spacing: number, lo: number, hi: number, paint: (ch: string, x: number, o: number) => void) => {
        ctx.font = font; ls(ctx, `${spacing}px`);
        const total = ctx.measureText(text).width; let x = cx - total / 2;
        const chars = Array.from(text);
        chars.forEach((ch, i) => {
          const upto = ctx.measureText(chars.slice(0, i + 1).join("")).width, self = ctx.measureText(ch).width;
          const gx = cx - total / 2 + upto - self;
          if (ch !== " ") paint(ch, gx, lo + rnd() * (hi - lo));
          x = gx;
        });
        void x; void baseline;
      };
      // pass 1 paints a solid reveal-order box behind every glyph (G), pass 2 adds the glyph coverage (R, additive)
      const items: { ch: string; x: number; y: number; o: number; font: string; size: number; w: number }[] = [];
      const collect = (y: number, font: string, size: number) => (ch: string, x: number, o: number) => {
        main.x.font = font; items.push({ ch, x, y, o, font, size, w: main.x.measureText(ch).width });
      };
      const f2 = `${HEADLINE.weight.line2} ${fs}px ${sans}`, f1 = `italic ${HEADLINE.weight.line1} ${fs * 1.02}px ${serif}`, fe = `${HEADLINE.weight.eyebrow} ${es}px ${sans}`;
      glyphs(main.x, COPY.line2, y2, f2, -0.045 * fs, 0.3, 1.0, collect(y2, f2, fs));
      glyphs(main.x, COPY.line1, y1, f1, -0.02 * fs, 0.1, 0.7, collect(y1, f1, fs * 1.02));
      glyphs(main.x, COPY.eyebrow, yEye, fe, -0.01 * es, 0.0, 0.35, collect(yEye, fe, es));
      main.x.globalCompositeOperation = "source-over";
      for (const it of items) { main.x.fillStyle = `rgb(0,${Math.round(it.o * 255)},0)`; main.x.fillRect(it.x - it.size * 0.14, it.y - it.size * 1.0, it.w + it.size * 0.3, it.size * 1.45); }
      main.x.globalCompositeOperation = "lighter"; main.x.fillStyle = "#f00";
      for (const it of items) { main.x.font = it.font; ls(main.x, "0px"); main.x.fillText(it.ch, it.x, it.y); }
      main.x.globalCompositeOperation = "source-over";

      // eyebrow word ranges (+ italic alternates, centred on each word and clamped to its width)
      main.x.font = fe; ls(main.x, `${-0.01 * es}px`);
      const totalE = main.x.measureText(COPY.eyebrow).width, startE = cx - totalE / 2, sp = main.x.measureText(" ").width;
      let acc = "";
      EYEBROW_WORDS.forEach((w, i) => {
        const x0 = startE + main.x.measureText(acc).width; const wd = main.x.measureText(w).width;
        words[i].set((x0 - sp * 0.45) / W, (x0 + wd + sp * 0.45) / W);
        alt.x.font = `italic 400 ${es * 1.2}px ${serif}`; ls(alt.x, "0px");
        const aw = alt.x.measureText(w).width; const k = Math.min(1, (wd + sp * 0.8) / aw);
        alt.x.save(); alt.x.translate(x0 + wd / 2, yEye); alt.x.scale(k, 1); alt.x.fillStyle = "#fff"; alt.x.fillText(w, -aw / 2, 0); alt.x.restore();
        acc += w + " ";
      });
      const cTop = (yEye - es * 1.15 - ry0) / rh, cBot = (yEye + es * 0.4 - ry0) / rh;
      eyeV.set(1 - cBot, 1 - cTop);

      const next: HeadlineAssets = { tex: mkTex(main.c), alt: mkTex(alt.c), rect, words, eyeV };
      const prev = cur; cur = next; setAssets(next);
      if (prev) { prev.tex.dispose(); prev.alt.dispose(); }
    };

    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
    const cs0 = getComputedStyle(document.documentElement);
    const fSans = cs0.getPropertyValue("--font-sans").trim() || "sans-serif";
    const fSerif = cs0.getPropertyValue("--font-display").trim() || "serif";
    Promise.all([
      document.fonts.load(`${HEADLINE.weight.line2} 100px ${fSans}`, COPY.line2),
      document.fonts.load(`500 20px ${fSans}`, COPY.eyebrow),
      document.fonts.load(`italic 400 100px ${fSerif}`, COPY.line1 + COPY.eyebrow),
    ]).catch(() => undefined).finally(() => { if (!dead) draw(); });
    window.addEventListener("resize", schedule);
    return () => { dead = true; cancelAnimationFrame(raf); window.removeEventListener("resize", schedule); cur?.tex.dispose(); cur?.alt.dispose(); };
  }, [enabled]);

  return assets;
}
