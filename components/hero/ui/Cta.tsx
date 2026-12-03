"use client";
import { COPY } from "../config";
import { Arrow } from "./icons";
import { RollText } from "./RollText";
import s from "../hero.module.css";

export function Cta({ href = "#work" }: { href?: string }) {
  return (
    <a href={href} data-hero-cta className={`${s.cta} ${s.rollHost}`}>
      <RollText text={COPY.cta} altClass={s.altLight} />
      <Arrow className={s.ctaArrow} />
    </a>
  );
}
