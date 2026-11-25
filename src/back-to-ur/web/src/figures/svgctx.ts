// A small recording 2D context that turns the canvas calls the figure renderer makes into SVG
// paths, so a dialogue portrait is the map figure's own drawing as inline vector SVG (§1, §5.4).
// Supports the subset the Pen and figures use: paths (moveTo, lineTo, quadraticCurveTo, ellipse,
// closePath), fill, stroke, fillRect, save/restore, translate/scale/rotate/transform, clip and
// globalAlpha. Coordinates are transformed when recorded, so the output needs no transforms.

let clipSerial = 0;
type M = [number, number, number, number, number, number];
const mul = (a: M, b: M): M => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const f = (n: number) => (Math.round(n * 100) / 100).toString();

interface St { m: M; fillStyle: string; strokeStyle: string; lineWidth: number; globalAlpha: number; lineJoin: string; lineCap: string; clips: number }

export class SvgCtx {
  private parts: string[] = [];
  private defs: string[] = [];
  private d: string[] = [];
  private st: St = { m: [1, 0, 0, 1, 0, 0], fillStyle: "none", strokeStyle: "none", lineWidth: 1, globalAlpha: 1, lineJoin: "round", lineCap: "round", clips: 0 };
  private stack: St[] = [];
  imageSmoothingEnabled = true;
  globalCompositeOperation = "source-over";

  get fillStyle() { return this.st.fillStyle; }
  set fillStyle(v: string) { this.st.fillStyle = v; }
  get strokeStyle() { return this.st.strokeStyle; }
  set strokeStyle(v: string) { this.st.strokeStyle = v; }
  get lineWidth() { return this.st.lineWidth; }
  set lineWidth(v: number) { this.st.lineWidth = v; }
  get globalAlpha() { return this.st.globalAlpha; }
  set globalAlpha(v: number) { this.st.globalAlpha = v; }
  get lineJoin() { return this.st.lineJoin; }
  set lineJoin(v: string) { this.st.lineJoin = v; }
  get lineCap() { return this.st.lineCap; }
  set lineCap(v: string) { this.st.lineCap = v; }

  private pt(x: number, y: number): string {
    const m = this.st.m;
    return `${f(m[0] * x + m[2] * y + m[4])} ${f(m[1] * x + m[3] * y + m[5])}`;
  }
  private scaleOf() { const m = this.st.m; return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])); }

  save() { this.stack.push({ ...this.st, clips: 0 }); }
  restore() {
    for (let i = 0; i < this.st.clips; i++) this.parts.push("</g>");
    const s = this.stack.pop();
    if (s) this.st = s;
  }
  translate(x: number, y: number) { this.st.m = mul(this.st.m, [1, 0, 0, 1, x, y]); }
  scale(x: number, y: number) { this.st.m = mul(this.st.m, [x, 0, 0, y, 0, 0]); }
  rotate(a: number) { const c = Math.cos(a), s = Math.sin(a); this.st.m = mul(this.st.m, [c, s, -s, c, 0, 0]); }
  transform(a: number, b: number, c: number, d: number, e: number, g: number) { this.st.m = mul(this.st.m, [a, b, c, d, e, g]); }
  setTransform(a: number, b: number, c: number, d: number, e: number, g: number) { this.st.m = [a, b, c, d, e, g]; }

  beginPath() { this.d = []; }
  moveTo(x: number, y: number) { this.d.push(`M${this.pt(x, y)}`); }
  lineTo(x: number, y: number) { this.d.push(`L${this.pt(x, y)}`); }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number) { this.d.push(`Q${this.pt(cx, cy)} ${this.pt(x, y)}`); }
  closePath() { this.d.push("Z"); }
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, a0: number, a1: number) {
    const n = 40;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      const ex = rx * Math.cos(a), ey = ry * Math.sin(a);
      const x = cx + ex * cr - ey * sr, y = cy + ex * sr + ey * cr;
      this.d.push(`${i === 0 && this.d.length === 0 ? "M" : "L"}${this.pt(x, y)}`);
    }
  }
  arc(cx: number, cy: number, r: number, a0: number, a1: number) { this.ellipse(cx, cy, r, r, 0, a0, a1); }
  rect(x: number, y: number, w: number, h: number) { this.moveTo(x, y); this.lineTo(x + w, y); this.lineTo(x + w, y + h); this.lineTo(x, y + h); this.closePath(); }

  private op() { return this.st.globalAlpha < 1 ? ` opacity="${f(this.st.globalAlpha)}"` : ""; }
  fill() {
    if (!this.d.length) return;
    this.parts.push(`<path d="${this.d.join("")}" fill="${this.st.fillStyle}"${this.op()}/>`);
  }
  stroke() {
    if (!this.d.length) return;
    this.parts.push(`<path d="${this.d.join("")}" fill="none" stroke="${this.st.strokeStyle}" stroke-width="${f(this.st.lineWidth * this.scaleOf())}" stroke-linejoin="${this.st.lineJoin}" stroke-linecap="${this.st.lineCap}"${this.op()}/>`);
  }
  fillRect(x: number, y: number, w: number, h: number) {
    const keep = this.d;
    this.beginPath();
    this.rect(x, y, w, h);
    this.fill();
    this.d = keep;
  }
  clip() {
    const id = `svgclip${++clipSerial}`;
    this.defs.push(`<clipPath id="${id}"><path d="${this.d.join("")}"/></clipPath>`);
    this.parts.push(`<g clip-path="url(#${id})">`);
    this.st.clips++;
  }

  /** The recorded drawing as an <svg> string with the given viewBox. */
  svg(viewBox: string, attrs = "") {
    let open = 0;
    for (const p of this.parts) open += p.startsWith("<g") ? 1 : p === "</g>" ? -1 : 0;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" ${attrs}><defs>${this.defs.join("")}</defs>${this.parts.join("")}${"</g>".repeat(Math.max(0, open))}</svg>`;
  }
}
