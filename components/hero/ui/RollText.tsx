import s from "../hero.module.css";

/**
 * Per-letter "roll" label. Two stacked layers inside a clipping mask: the base label slides up and out
 * while the alt layer (different colour / typeface via `altClass`) slides up in, staggered by letter.
 * Triggered by hovering/focusing any ancestor that carries the `rollHost` class. Pure CSS, zero JS at runtime.
 */
export function RollText({ text, altClass = "" }: { text: string; altClass?: string }) {
  const chars = Array.from(text);
  const layer = (cls: string) => (
    <span className={cls} aria-hidden>
      {chars.map((ch, i) => (
        <span key={i} className={s.rc} style={{ ["--c" as string]: i }}>{ch === " " ? "\u00A0" : ch}</span>
      ))}
    </span>
  );
  return (
    <span className={s.roll}>
      <span className={s.srOnly}>{text}</span>
      {layer(s.rollA)}
      {layer(`${s.rollB} ${altClass}`)}
    </span>
  );
}
