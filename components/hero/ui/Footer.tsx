"use client";
import { COPY } from "../config";
import { Bars, Globe } from "./icons";
import { RollText } from "./RollText";
import s from "../hero.module.css";

export function Footer({ sound, onToggleSound, onLang }: { sound: boolean; onToggleSound: () => void; onLang?: () => void }) {
  return (
    <footer className={s.footer}>
      <div className={s.footLeft}>
        <button type="button" className={`${s.round} ${s.sound}`} data-on={sound} aria-pressed={sound} aria-label={sound ? "Mute sound" : "Unmute sound"} onClick={onToggleSound} style={{ ["--i" as string]: 0 }}><Bars /></button>
        {/* video: border sweeps white → ink from top-centre both ways while the label rolls up */}
        <a href="#wrapped" className={`${s.pill} ${s.rollHost}`} style={{ ["--i" as string]: 1 }}>
          <RollText text={COPY.wrapped} altClass={s.altInk} />
        </a>
      </div>
      {/* video: ink dot grows inside the white disc, then UNSEEN / WORLD slide out from behind it */}
      <div className={s.lang}>
        <span className={`${s.langLabel} ${s.langL}`} aria-hidden>{COPY.lang[0]}</span>
        <button type="button" className={`${s.round} ${s.globe}`} aria-label="Change language" onClick={onLang} style={{ ["--i" as string]: 2 }}><Globe /></button>
        <span className={`${s.langLabel} ${s.langR}`} aria-hidden>{COPY.lang[1]}</span>
      </div>
      <span className={s.year}><span className={s.mask}><span className={s.rise} style={{ ["--i" as string]: 3 }}>{COPY.year}</span></span></span>
    </footer>
  );
}
