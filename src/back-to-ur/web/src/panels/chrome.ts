// Shared panel chrome (§5.1): the woven texture (1 px threads at 6 % contrast) and the band of
// madder chevrons, built as SVG data URIs from palette tokens and set as CSS custom properties, so
// the stylesheet holds no colours of its own.

import { alpha, tok } from "../palette.ts";

const svgUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

export function weaveSvg() {
  const thread = alpha(tok("wool-brown"), 0.06).css();
  const weft = alpha(tok("wool-brown"), 0.045).css();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="6" height="6"><path d="M0 .5H6M0 3.5H6" stroke="${thread}" stroke-width="1"/><path d="M.5 0V6M3.5 0V6" stroke="${weft}" stroke-width="1"/></svg>`;
}

export function chevronSvg() {
  const m = tok("madder").css();
  const light = alpha(tok("madder"), 0.35).css();
  return `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="10"><path d="M0 2L4 6L8 2L12 6L16 2" fill="none" stroke="${m}" stroke-width="1.6"/><path d="M0 6L4 10M12 10L16 6M4 10L8 6L12 10" fill="none" stroke="${light}" stroke-width="1"/></svg>`;
}

export function installChrome(root: HTMLElement = document.documentElement) {
  root.style.setProperty("--weave", svgUri(weaveSvg()));
  root.style.setProperty("--chevrons", svgUri(chevronSvg()));
}
