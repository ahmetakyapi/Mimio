"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { Glyph, type GlyphName } from "@/components/game/glyphs";

/**
 * Kahramanın zemini: bütün sahneyi dolduran izometrik blok alanı.
 *
 * Ortadaki altı porselen blok oyunun kendisi, çevresi aynı bloktan zemin.
 * Zemin imlecin altında yükselir, dokunulan bloktan dalga yayılır. Çizim tek
 * tuvalde (yaklaşık 70 blok, arkadan öne); erişim ve dokunma, tam üstlerine
 * oturan altı gerçek düğmeden. Ekran dışında döngü durur, hareket azaltmada
 * yalnız durum değişince tek kare çizilir.
 */

export interface FieldHandle {
  /** Bir bloktan (ya da -1: ortadan) dalga yayar. */
  ripple: (from: number, power: number, tint?: "good" | "bad") => void;
}

interface Props {
  readonly tiles: readonly { readonly name: GlyphName; readonly ink: string }[];
  readonly dark: boolean;
  readonly lit: number | null;
  readonly wrong: boolean;
  readonly locked: boolean;
  readonly play: boolean;
  readonly active: boolean;
  readonly still: boolean;
  readonly onPick: (i: number) => void;
}

type RGB = readonly [number, number, number];
interface Cell { x: number; y: number; tile: number; h: number; v: number; d: number }
interface Ripple { x: number; y: number; at: number; power: number; tint?: "good" | "bad" }

const CX = Math.cos(Math.PI / 6);
const CY = 0.5;
const SIZE = 0.87;
const REST = 0.42;
const SPEED = 7.5;
const LENGTH = 0.55;

/* Zemin temayla birlikte susar; renk simgelerden ve kutlamadan gelir. */
const FLOOR: Record<"light" | "dark", { hi: RGB; lo: RGB; crest: RGB; side: RGB; edge: string }> = {
  light: { hi: [221, 231, 255], lo: [196, 212, 254], crest: [84, 134, 255], side: [38, 70, 168], edge: "rgba(255,255,255,.6)" },
  dark: { hi: [30, 41, 72], lo: [22, 30, 55], crest: [72, 118, 255], side: [4, 8, 22], edge: "rgba(255,255,255,.07)" },
};
const PORCELAIN: RGB = [249, 251, 255];
const RED: RGB = [229, 56, 95];
const NIGHT: RGB = [16, 38, 104];

const rgb = (hex: string): RGB => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

export const BlockField = forwardRef<FieldHandle, Props>(function BlockField(props, handle) {
  const box = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const slot = useRef<HTMLDivElement | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const live = useRef(props);
  live.current = props;
  const ripples = useRef<Ripple[]>([]);
  const wake = useRef<() => void>(() => undefined);

  useImperativeHandle(handle, () => ({
    ripple(from, power, tint) {
      if (live.current.still) return;
      ripples.current.push({ x: from < 0 ? 1 : from % 3, y: from < 0 ? 0.5 : Math.floor(from / 3), at: performance.now() / 1000, power, tint });
      if (ripples.current.length > 8) ripples.current.shift();
    },
  }), []);

  useEffect(() => {
    const host = box.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!host || !cv || !ctx) return;

    /* Simgeler düğmelerin içindeki SVG'den okunur, yollar iki yerde durmaz. */
    const glyphs = buttons.current.map((b) => Array.from(b?.querySelectorAll("path") ?? []).map((el) => {
      const m = el.transform.baseVal.consolidate()?.matrix;
      const path = new Path2D();
      path.addPath(new Path2D(el.getAttribute("d") ?? ""), m ? new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]) : undefined);
      const line = (el.parentElement as Element | null)?.getAttribute("stroke-width");
      return { path, line: line ? Number(line) : 0, rule: (el.getAttribute("fill-rule") ?? "nonzero") as CanvasFillRule };
    }));

    const inks = live.current.tiles.map((x) => rgb(x.ink));
    let W = 0, H = 0, U = 100, ox = 0, oy = 0;
    let cells: Cell[] = [];
    let raf = 0;
    let last = 0;
    let born = 0;
    const cursor = { x: 0, y: 0, on: 0, want: 0, hover: -1, focus: -1 };

    const sx = (x: number, y: number) => ox + (x - y) * CX * U;
    const sy = (x: number, y: number, z: number) => oy + (x + y) * CY * U - z * U;

    const layout = () => {
      const area = slot.current;
      if (!area) return;
      const r = host.getBoundingClientRect();
      W = r.width; H = r.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const a = area.getBoundingClientRect();
      U = Math.min(a.width / 4.4, a.height / 3.35);
      /* 3x2 tahtanın ortası yuvanın ortasına gelir. */
      ox = a.left - r.left + a.width / 2 - (0.5 * CX * U);
      oy = a.top - r.top + a.height / 2 - 1.25 * U + REST * U * 0.7;

      const old = new Map(cells.map((c) => [`${c.x},${c.y}`, c]));
      cells = [];
      for (let y = -16; y < 18; y += 1) for (let x = -16; x < 19; x += 1) {
        const X = sx(x + 0.5, y + 0.5), Y = sy(x + 0.5, y + 0.5, 0);
        if (X < -U || X > W + U || Y < -U || Y > H + U * 1.4) continue;
        const tile = x >= 0 && x < 3 && y >= 0 && y < 2 ? y * 3 + x : -1;
        const was = old.get(`${x},${y}`);
        cells.push({ x, y, tile, h: was?.h ?? (live.current.still ? (tile < 0 ? 0 : REST) : -1.6), v: was?.v ?? 0, d: Math.hypot(x - 1, y - 0.5) });
      }
      cells.sort((p, q) => p.x + p.y - (q.x + q.y));

      buttons.current.forEach((b, i) => {
        if (!b) return;
        const x = i % 3, y = Math.floor(i / 3);
        const w = 2 * SIZE * CX * U, top = SIZE * U, side = REST * U;
        b.style.cssText = `left:${sx(x, y) - w / 2}px;top:${sy(x, y, REST)}px;width:${w}px;height:${top + side}px;`
          + `clip-path:polygon(50% 0,100% ${top / 2}px,100% ${top / 2 + side}px,50% 100%,0 ${top / 2 + side}px,0 ${top / 2}px)`;
      });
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
      const p = live.current;
      const dt = Math.min((now - last) / 1000 || 0.016, 0.034);
      last = now;
      const t = now / 1000;
      if (p.play && !born) born = t;
      cursor.on += (cursor.want - cursor.on) * Math.min(1, dt * 7);
      ripples.current = ripples.current.filter((r) => t - r.at < 3);

      const F = FLOOR[p.dark ? "dark" : "light"];
      ctx.fillStyle = css(mix(F.lo, F.side, 0.22));
      ctx.fillRect(0, 0, W, H);
      ctx.lineJoin = "round"; ctx.lineCap = "round";

      for (const c of cells) {
        const isTile = c.tile >= 0;
        const lit = isTile && p.lit === c.tile;
        const mx = c.x + SIZE / 2, my = c.y + SIZE / 2;

        /* Hedef yükseklik: taban + imleç + dalga */
        let goal = isTile ? REST : 0;
        let good = 0, bad = 0;
        if (lit) goal += 0.4;
        if (isTile && cursor.hover === c.tile && !p.locked && !lit) goal += 0.1;
        if (!p.still) {
          if (!isTile) {
            const d2 = (mx - cursor.x) ** 2 + (my - cursor.y) ** 2;
            goal += cursor.on * 0.5 * Math.exp(-d2 / 2.4);
            goal += 0.05 * Math.sin(t * 0.9 - (c.x * 0.7 + c.y * 0.45));
          }
          for (const r of ripples.current) {
            const d = Math.hypot(c.x - r.x, c.y - r.y);
            const age = t - r.at - d / SPEED;
            if (age <= 0 || age >= LENGTH) continue;
            const k = Math.sin((Math.PI * age) / LENGTH) * Math.exp(-d * 0.1);
            goal += r.power * k * (isTile ? 0.35 : 1);
            if (r.tint === "good") good = Math.max(good, k);
            if (r.tint === "bad") bad = Math.max(bad, k);
          }
          if (!born || t - born < 0.3 + c.d * 0.11) goal = -1.6;
          c.v += ((goal - c.h) * 210 - c.v * 19) * dt;
          c.h += c.v * dt;
        } else c.h = goal;

        const z = c.h;
        const Y = sy(mx, my, 0);
        let top: RGB;
        if (isTile) top = lit ? (p.wrong ? RED : inks[c.tile]) : PORCELAIN;
        else {
          top = mix(F.hi, F.lo, Math.max(0, Math.min(1, Y / H)));
          top = mix(top, F.crest, Math.max(0, Math.min(0.9, z * 1.5)));
          /* Kutlama: her blok bir an oyunun renklerinden birini alır. */
          if (good) top = mix(top, inks[(((c.x * 5 + c.y * 3) % 6) + 6) % 6], Math.min(1, good * 1.8));
          if (bad) top = mix(top, RED, bad * 0.55);
        }
        const sh = isTile ? NIGHT : F.side;
        const x1 = c.x, y1 = c.y, x2 = c.x + SIZE, y2 = c.y + SIZE;
        const low = z - 1.1;
        ctx.lineWidth = U * 0.11;
        const ax = sx(x1, y2), ay = sy(x1, y2, z), bx = sx(x2, y2), by = sy(x2, y2, z), dx = sx(x2, y1), dy = sy(x2, y1, z), ex = sx(x1, y1), ey = sy(x1, y1, z);
        const drop = (z - low) * U;
        poly([ax, ay, bx, by, bx, by + drop, ax, ay + drop], css(mix(top, sh, isTile ? 0.16 : 0.2)));
        poly([dx, dy, bx, by, bx, by + drop, dx, dy + drop], css(mix(top, sh, isTile ? 0.32 : 0.36)));
        poly([ex, ey, dx, dy, bx, by, ax, ay], css(top));

        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.lineTo(dx, dy);
        const ring = isTile && cursor.focus === c.tile;
        ctx.lineWidth = ring ? U * 0.075 : U * 0.03;
        ctx.strokeStyle = ring ? "#143a9e" : isTile ? "rgba(255,255,255,.75)" : F.edge;
        if (ring) { ctx.lineTo(bx, by); ctx.closePath(); }
        ctx.stroke();

        if (isTile) {
          const k = (SIZE * U * 0.7) / 48;
          ctx.save();
          ctx.transform(CX * k, CY * k, -CX * k, CY * k, sx(mx, my), sy(mx, my, z) - 48 * CY * k);
          ctx.fillStyle = ctx.strokeStyle = lit ? "#fff" : live.current.tiles[c.tile].ink;
          for (const g of glyphs[c.tile]) {
            if (g.line) { ctx.lineWidth = g.line; ctx.stroke(g.path); } else ctx.fill(g.path, g.rule);
          }
          ctx.restore();
        }
      }
    };

    const loop = (now: number) => { draw(now); raf = requestAnimationFrame(loop); };
    wake.current = () => {
      cancelAnimationFrame(raf);
      if (live.current.still || !live.current.active) { draw(performance.now()); return; }
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };

    const toCell = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      const a = (e.clientX - r.left - ox) / (CX * U), b = (e.clientY - r.top - oy) / (CY * U);
      return [(a + b) / 2, (b - a) / 2] as const;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const [x, y] = toCell(e);
      cursor.x = x; cursor.y = y; cursor.want = 1;
      cursor.hover = buttons.current.findIndex((b) => b === e.target);
    };
    const leave = () => { cursor.want = 0; cursor.hover = -1; };
    /* Boş zemine dokununca da dalga çıkar. */
    const down = (e: PointerEvent) => {
      if (live.current.still || buttons.current.some((b) => b === e.target)) return;
      const [x, y] = toCell(e);
      ripples.current.push({ x, y, at: performance.now() / 1000, power: 0.42 });
    };
    const focus = () => {
      cursor.focus = buttons.current.findIndex((b) => b !== null && b === document.activeElement && b.matches(":focus-visible"));
      if (live.current.still) wake.current();
    };

    const size = new ResizeObserver(() => { layout(); wake.current(); });
    size.observe(host);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("pointerdown", down);
    host.addEventListener("focusin", focus);
    host.addEventListener("focusout", focus);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("focusin", focus);
      host.removeEventListener("focusout", focus);
    };
  }, []);

  useEffect(() => { wake.current(); }, [props.active, props.still, props.dark]);
  useEffect(() => { if (props.still) wake.current(); }, [props.still, props.lit, props.wrong]);

  return (
    <div ref={box} className="hero-field" data-locked={props.locked || undefined}>
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={slot} className="hero-slot" aria-hidden="true" />
      <div role="group" aria-label="Sıra Hafızası tahtası">
        {props.tiles.map(({ name }, i) => (
          <button
            key={name} type="button" ref={(el) => { buttons.current[i] = el; }}
            aria-label={name} aria-disabled={props.locked || undefined}
            onPointerDown={() => { if (!props.locked) props.onPick(i); }}
            onKeyDown={(e) => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (!props.locked) props.onPick(i); } }}
          >
            <Glyph name={name} />
          </button>
        ))}
      </div>
    </div>
  );
});
