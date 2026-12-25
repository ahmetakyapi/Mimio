/**
 * Blok motoru: Mimio'nun her sahnesi aynı izometrik zeminden kurulur.
 *
 * Kahraman tahtası, oyun kapakları ve küçük görseller bu motoru paylaşır;
 * renk, ışık, yay ve imleç davranışı tek yerde durur. Çizim tek tuvalde,
 * arkadan öne. Ekran dışında döngü durur, hareket azaltmada tek kare çizilir.
 */

export type RGB = readonly [number, number, number];
export interface Shape { readonly path: Path2D; readonly line: number; readonly rule: CanvasFillRule }
export interface PieceState {
  /** Tabana eklenen yükseklik (blok birimi). */
  readonly up?: number;
  /** 0 porselen, 1 bütünüyle renkli. */
  readonly on?: number;
  readonly color?: RGB;
  readonly glyph?: number;
  readonly ink?: RGB;
  readonly ring?: boolean;
  /** Parça henüz yok: göz zemin gibi davranır. */
  readonly bare?: boolean;
}
interface Cell { x: number; y: number; tile: number; h: number; v: number; d: number }
interface Ripple { x: number; y: number; at: number; power: number; tint?: "good" | "bad" }

export interface FieldOptions {
  readonly host: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly cols: number;
  readonly rows: number;
  /** Bu gözde duran parçanın sırası; -1 zemin. */
  readonly tileAt: (x: number, y: number) => number;
  readonly piece: (tile: number, t: number) => PieceState;
  readonly glyphs: readonly (readonly Shape[])[];
  /** Kutlama dalgasının renkleri. */
  readonly palette: readonly RGB[];
  /** Tahtanın sığacağı alan, tuvale göre piksel. */
  readonly area: (w: number, h: number) => { x: number; y: number; w: number; h: number };
  readonly live: () => { still: boolean; active: boolean; dark: boolean; play: boolean };
  /** Blok boyu; verilmezse tahta alana sığdırılır. */
  readonly unit?: number;
  readonly onLayout?: (g: { U: number; sx: (x: number, y: number) => number; sy: (x: number, y: number, z: number) => number }) => void;
  /** Saniyede kare; imleç üstündeyken tam hız. */
  readonly fps?: number;
}

export const CX = Math.cos(Math.PI / 6);
export const CY = 0.5;
export const SIZE = 0.87;
export const REST = 0.42;
const SPEED = 7.5;
const LENGTH = 0.55;

/* Zemin temayla birlikte susar; renk simgelerden gelir. */
const FLOOR: Record<"light" | "dark", { hi: RGB; lo: RGB; crest: RGB; side: RGB; edge: string }> = {
  light: { hi: [226, 234, 254], lo: [205, 218, 252], crest: [132, 168, 252], side: [52, 82, 172], edge: "rgba(255,255,255,.5)" },
  dark: { hi: [30, 40, 68], lo: [23, 31, 54], crest: [70, 104, 202], side: [4, 8, 22], edge: "rgba(255,255,255,.06)" },
};
const PORCELAIN: RGB = [249, 251, 255];
const WHITE: RGB = [255, 255, 255];
const RED: RGB = [224, 88, 116];
const NIGHT: RGB = [24, 46, 112];

export const rgb = (hex: string): RGB => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

/** Simgeyi sayfadaki SVG'den okur; çizim yolları iki yerde durmaz. */
export function readGlyph(svg: Element | null | undefined): Shape[] {
  return Array.from(svg?.querySelectorAll<SVGGraphicsElement>("path, circle, rect") ?? []).map((el) => {
    const raw = new Path2D();
    const n = (k: string) => Number(el.getAttribute(k) ?? 0);
    if (el.tagName === "circle") raw.arc(n("cx"), n("cy"), n("r"), 0, Math.PI * 2);
    else if (el.tagName === "rect") raw.roundRect(n("x"), n("y"), n("width"), n("height"), n("rx"));
    else raw.addPath(new Path2D(el.getAttribute("d") ?? ""));
    let m = new DOMMatrix();
    let line = 0;
    for (let up: Element | null = el; up && up !== svg; up = up.parentElement) {
      const own = (up as SVGGraphicsElement).transform?.baseVal.consolidate()?.matrix;
      if (own) m = new DOMMatrix([own.a, own.b, own.c, own.d, own.e, own.f]).multiply(m);
      line = line || Number(up.getAttribute("stroke-width") ?? 0);
    }
    const path = new Path2D();
    path.addPath(raw, m);
    return { path, line, rule: (el.getAttribute("fill-rule") ?? "nonzero") as CanvasFillRule };
  });
}

export function createField(o: FieldOptions) {
  const ctx = o.canvas.getContext("2d");
  if (!ctx) return null;
  let W = 0, H = 0, U = 100, ox = 0, oy = 0;
  let cells: Cell[] = [];
  let ripples: Ripple[] = [];
  let raf = 0, last = 0, born = 0;
  const cursor = { x: 0, y: 0, on: 0, want: 0 };

  const sx = (x: number, y: number) => ox + (x - y) * CX * U;
  const sy = (x: number, y: number, z: number) => oy + (x + y) * CY * U - z * U;

  const layout = () => {
    W = o.host.clientWidth; H = o.host.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    o.canvas.width = Math.round(W * dpr); o.canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const a = o.area(W, H);
    const span = o.cols + o.rows;
    U = o.unit ?? Math.min(a.w / (span * CX), a.h / (span * CY + REST + 0.3));
    ox = a.x + a.w / 2 - ((o.cols - o.rows) / 2) * CX * U;
    oy = a.y + a.h / 2 - (span / 2) * CY * U + REST * U * 0.7;

    const old = new Map(cells.map((c) => [`${c.x},${c.y}`, c]));
    const reach = Math.ceil((W + H) / U) + 4;
    const still = o.live().still;
    cells = [];
    for (let y = -reach; y < reach; y += 1) for (let x = -reach; x < reach; x += 1) {
      const X = sx(x + 0.5, y + 0.5), Y = sy(x + 0.5, y + 0.5, 0);
      if (X < -U || X > W + U || Y < -U || Y > H + U * 1.4) continue;
      const tile = o.tileAt(x, y);
      const was = old.get(`${x},${y}`);
      cells.push({ x, y, tile, h: was?.h ?? (still ? (tile < 0 ? 0 : REST) : -1.6), v: was?.v ?? 0, d: Math.hypot(x + 0.5 - o.cols / 2, y + 0.5 - o.rows / 2) });
    }
    cells.sort((p, q) => p.x + p.y - (q.x + q.y));
    o.onLayout?.({ U, sx, sy });
  };

  const poly = (pts: readonly number[], fill: string) => {
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill; ctx.strokeStyle = fill;
    ctx.fill(); ctx.stroke();
  };

  const draw = (now: number) => {
    const { still, dark, play } = o.live();
    const F = FLOOR[dark ? "dark" : "light"];
    const dt = Math.min((now - last) / 1000 || 0.016, 0.034);
    last = now;
    const t = now / 1000;
    if (play && !born) born = t;
    cursor.on += (cursor.want - cursor.on) * Math.min(1, dt * 7);
    ripples = ripples.filter((r) => t - r.at < 3);

    ctx.fillStyle = css(mix(F.lo, F.side, 0.22));
    ctx.fillRect(0, 0, W, H);
    ctx.lineJoin = "round"; ctx.lineCap = "round";

    for (const c of cells) {
      const held = c.tile >= 0 ? o.piece(c.tile, still ? -1 : Math.max(0, t - born)) : undefined;
      const s = held?.bare ? undefined : held;
      const isTile = s !== undefined;
      const mx = c.x + SIZE / 2, my = c.y + SIZE / 2;
      let goal = isTile ? REST + (s?.up ?? 0) : 0;
      let good = 0, bad = 0;
      if (!still) {
        const near = cursor.on * Math.exp(-((mx - cursor.x) ** 2 + (my - cursor.y) ** 2) / 2.4);
        goal += near * (isTile ? 0.1 : 0.42);
        if (!isTile) goal += 0.04 * Math.sin(t * 0.9 - (c.x * 0.7 + c.y * 0.45));
        for (const r of ripples) {
          const d = Math.hypot(c.x - r.x, c.y - r.y);
          const age = t - r.at - d / SPEED;
          if (age <= 0 || age >= LENGTH) continue;
          const k = Math.sin((Math.PI * age) / LENGTH) * Math.exp(-d * 0.1);
          goal += r.power * k * (isTile ? 0.35 : 1);
          if (r.tint === "good") good = Math.max(good, k);
          if (r.tint === "bad") bad = Math.max(bad, k);
        }
        if (!born || t - born < 0.1 + Math.min(0.7, c.d * 0.08)) goal = -1.6;
        c.v += ((goal - c.h) * 210 - c.v * 19) * dt;
        c.h += c.v * dt;
      } else c.h = goal;

      const z = c.h;
      let top: RGB;
      if (isTile) top = mix(PORCELAIN, s?.color ?? PORCELAIN, s?.on ?? 0);
      else {
        top = mix(F.hi, F.lo, Math.max(0, Math.min(1, sy(mx, my, 0) / H)));
        top = mix(top, F.crest, Math.max(0, Math.min(0.8, z * 1.4)));
        /* Kutlama: her blok bir an oyunun renklerinden birine yaklaşır. */
        if (good) top = mix(top, o.palette[(((c.x * 5 + c.y * 3) % 6) + 6) % o.palette.length], Math.min(0.6, good * 1.1));
        if (bad) top = mix(top, RED, bad * 0.45);
      }
      const shadow = isTile ? NIGHT : F.side;
      const x2 = c.x + SIZE, y2 = c.y + SIZE;
      const drop = 1.1 * U;
      const ax = sx(c.x, y2), ay = sy(c.x, y2, z), bx = sx(x2, y2), by = sy(x2, y2, z), dx = sx(x2, c.y), dy = sy(x2, c.y, z), ex = sx(c.x, c.y), ey = sy(c.x, c.y, z);
      ctx.lineWidth = U * 0.11;
      poly([ax, ay, bx, by, bx, by + drop, ax, ay + drop], css(mix(top, shadow, isTile ? 0.15 : 0.18)));
      poly([dx, dy, bx, by, bx, by + drop, dx, dy + drop], css(mix(top, shadow, isTile ? 0.29 : 0.32)));
      poly([ex, ey, dx, dy, bx, by, ax, ay], css(top));

      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.lineTo(dx, dy);
      ctx.lineWidth = s?.ring ? U * 0.075 : U * 0.03;
      ctx.strokeStyle = s?.ring ? "#143a9e" : isTile ? "rgba(255,255,255,.75)" : F.edge;
      if (s?.ring) { ctx.lineTo(bx, by); ctx.closePath(); }
      ctx.stroke();

      if (s && s.glyph !== undefined && s.glyph >= 0) {
        const k = (SIZE * U * 0.7) / 48;
        ctx.save();
        ctx.transform(CX * k, CY * k, -CX * k, CY * k, sx(mx, my), sy(mx, my, z) - 48 * CY * k);
        ctx.fillStyle = ctx.strokeStyle = css(mix(s.ink ?? NIGHT, WHITE, s.on ?? 0));
        for (const g of o.glyphs[s.glyph]) {
          if (g.line) { ctx.lineWidth = g.line; ctx.stroke(g.path); } else ctx.fill(g.path, g.rule);
        }
        ctx.restore();
      }
    }
  };

  const gap = o.fps ? 1000 / o.fps - 3 : 0;
  const loop = (now: number) => {
    if (now - last >= (cursor.on > 0.02 ? 0 : gap)) draw(now);
    raf = requestAnimationFrame(loop);
  };
  const wake = () => {
    cancelAnimationFrame(raf);
    if (!W) return;
    const l = o.live();
    if (l.still) { draw(performance.now()); return; }
    if (!l.active) return;
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };
  const ripple = (x: number, y: number, power: number, tint?: "good" | "bad") => {
    if (o.live().still) return;
    ripples.push({ x, y, at: performance.now() / 1000, power, tint });
    if (ripples.length > 8) ripples.shift();
  };
  const toCell = (e: PointerEvent) => {
    const r = o.canvas.getBoundingClientRect();
    const a = (e.clientX - r.left - ox) / (CX * U), b = (e.clientY - r.top - oy) / (CY * U);
    return [(a + b) / 2, (b - a) / 2] as const;
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    [cursor.x, cursor.y] = toCell(e);
    cursor.want = 1;
  };
  const leave = () => { cursor.want = 0; };
  const down = (e: PointerEvent) => {
    /* Oyun taşının dalgasını oyun kendisi verir. */
    if ((e.target as Element).closest("[data-tile]")) return;
    const [x, y] = toCell(e);
    ripple(x, y, 0.36);
  };

  const size = new ResizeObserver(() => { layout(); wake(); });
  size.observe(o.host);
  o.host.addEventListener("pointermove", move);
  o.host.addEventListener("pointerleave", leave);
  o.host.addEventListener("pointerdown", down);
  return {
    wake,
    ripple,
    destroy() {
      cancelAnimationFrame(raf);
      size.disconnect();
      o.host.removeEventListener("pointermove", move);
      o.host.removeEventListener("pointerleave", leave);
      o.host.removeEventListener("pointerdown", down);
    },
  };
}
