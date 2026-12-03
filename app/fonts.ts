import localFont from "next/font/local";

/**
 * Self-hosted (no Google Fonts request at dev/build time).
 * Swap the two files for the studio's licensed faces if you have them
 * (a Helvetica-style grotesk + a high-contrast didone italic).
 */
export const sans = localFont({
  src: "./fonts/inter-tight-latin-wght-normal.woff2",
  variable: "--font-sans", display: "swap", weight: "100 900", style: "normal",
});
export const display = localFont({
  src: "./fonts/bodoni-moda-latin-wght-italic.woff2",
  variable: "--font-display", display: "swap", weight: "400 900", style: "italic",
});
