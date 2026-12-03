"use client";
import { useState } from "react";
import { COPY } from "../config";
import { RollText } from "./RollText";
import s from "../hero.module.css";

export function Header({ onMenu, links = COPY.nav.map((n) => ({ label: n, href: `#${n.toLowerCase()}` })) }: { onMenu?: (open: boolean) => void; links?: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <header className={s.header}>
      <a href="/" className={s.logo} aria-label="unseen studio — home">
        <span className={s.mask}><span className={s.rise} style={{ ["--i" as string]: 0 }}><b>unseen</b><i>studio</i><sup>®</sup></span></span>
      </a>
      <nav className={s.nav} aria-label="Primary">
        {links.map((l, i) => (
          <a key={l.label} href={l.href} className={`${s.navLink} ${s.rollHost}`}>
            {/* video: a thin pill outline wipes in from the left while the label rolls to italic serif */}
            <span className={s.navOutline} aria-hidden />
            <span className={s.mask}><span className={s.rise} style={{ ["--i" as string]: i + 1 }}><RollText text={l.label} altClass={s.altSerif} /></span></span>
          </a>
        ))}
        <button type="button" className={`${s.round} ${s.menu}`} data-open={open} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}
          onClick={() => { setOpen(!open); onMenu?.(!open); }} style={{ ["--i" as string]: 4 }}>
          <i /><i />
        </button>
      </nav>
    </header>
  );
}
