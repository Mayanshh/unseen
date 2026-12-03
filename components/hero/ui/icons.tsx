export const Arrow = ({ className }: { className?: string }) => (
  <svg className={className} width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
    <path d="M1.5 1.5l7 7M8.5 3v5.5H3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="square" />
  </svg>
);
export const Bars = () => (
  <svg width="18" height="16" viewBox="0 0 18 16" aria-hidden>
    {[0, 1, 2, 3, 4].map((i) => <rect key={i} className="bar" x={1 + i * 3.6} y="2" width="2" height="12" rx="1" fill="currentColor" style={{ ["--i" as string]: i, transformOrigin: "50% 100%", transformBox: "fill-box" }} />)}
  </svg>
);
export const Globe = () => (
  <svg width="26" height="18" viewBox="0 0 26 18" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden>
    <ellipse cx="13" cy="9" rx="11" ry="7.5" /><ellipse cx="13" cy="9" rx="5" ry="7.5" /><path d="M2 9h22M4 4.5h18M4 13.5h18" /><path d="M13 1.5v15" />
  </svg>
);
