"use client";
import { forwardRef, useState } from "react";
import { COPY } from "../config";
import { Eyes } from "./Eyes";
import { Arrow } from "./icons";
import { RollText } from "./RollText";
import s from "../hero.module.css";

export const Preloader = forwardRef<HTMLDivElement, { onEnter: (audio: boolean) => void; busy: boolean }>(function Preloader({ onEnter, busy }, ref) {
  const [love, setLove] = useState(false);
  const P = COPY.preloader;
  return (
    <div ref={ref} className={s.preloader} role="dialog" aria-label="Welcome">
      <div className={s.preInner}>
        <div className={s.eyes}><Eyes love={love} /></div>
        <p className={s.preTitle}>{P.title}</p>
        <p className={s.preBody}>{P.body}</p>
        <button
          type="button" className={`${s.enter} ${s.rollHost}`} disabled={busy}
          onPointerEnter={() => setLove(true)} onPointerLeave={() => setLove(false)}
          onFocus={() => setLove(true)} onBlur={() => setLove(false)}
          onClick={() => onEnter(true)}
        >
          <RollText text={P.enter} altClass={s.altLight} /><Arrow className={s.enterArrow} />
        </button>
      </div>
      <button type="button" className={s.mute} disabled={busy} onClick={() => onEnter(false)}>{P.mute}</button>
    </div>
  );
});
