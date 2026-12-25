"use client";

/**
 * Oyun kapakları: her kapak kendi oyununu sakince oynar.
 *
 * Sahne oyunun kuralını tek bakışta anlatır (yanan sıra, açılan çift, dalga
 * veren düğme…). Hepsi ortak blok motorunda ve aynı sakin zeminde; oyunları
 * birbirinden kapağın rengi değil, tahtası ve hareketi ayırır. Kapaklar
 * sırayla hareket eder, ızgarada aynı anda her yer oynamaz.
 */

import { useEffect, useRef } from "react";
import { useInView } from "framer-motion";
import type { PlatformGameKey } from "@/lib/platform-data";
import { createField, readGlyph, rgb, type PieceState } from "@/components/blocks/engine";
import { useReducedMotionSafe } from "@/components/motion/Reveal";
import { useTheme } from "@/components/ThemeProvider";
import { SYMBOL_LIBRARY } from "@/lib/game-constants";
import { Glyph, type GlyphName } from "./glyphs";

const INK = Object.fromEntries(SYMBOL_LIBRARY.map((s) => [s.label, s.accent])) as Record<string, string>;
const PALE = "#aebddd";
const BLUE = "#4f84f0";
const PALETTE = SYMBOL_LIBRARY.slice(0, 6).map((s) => rgb(s.accent));

interface Tile { readonly glyph: GlyphName | null; readonly ink?: string; readonly glow?: string }
interface Step { readonly on?: number; readonly up?: number; readonly glyph?: GlyphName | null }
interface Scene {
  readonly cols: number;
  readonly rows: number;
  readonly period: number;
  readonly tiles: readonly (Tile | null)[];
  readonly step: (i: number, t: number) => Step;
  /** Bu anlarda taştan zemine dalga yayılır: [saniye, taş]. */
  readonly waves?: readonly (readonly [number, number])[];
}

const ramp = (t: number, a: number, d = 0.22) => Math.max(0, Math.min(1, (t - a) / d));
/** a'da açılır, b'de kapanır. */
const span = (t: number, a: number, b: number) => ramp(t, a) - ramp(t, b, 0.34);
const all = (n: number, f: (i: number) => Tile | null) => Array.from({ length: n }, (_, i) => f(i));

const ORDER = [3, 1, 5];
const SHAPES = ["circle", "square", "triangle"] as const;
const WAYS = [[5, "right"], [1, "up"], [3, "left"], [7, "down"]] as const;
const CROWD = ["Dalga", "Kare", "Ay"] as const;

/** Kapakların yanında, seans akışını anlatan üç sahne. */
export type SceneKey = PlatformGameKey | "pick" | "stars" | "growth";
const PICKS = [4, 1, 6];

const SCENES: Record<SceneKey, Scene> = {
  pick: {
    cols: 4, rows: 2, period: 6,
    tiles: (["Dalga", "Yıldız", "Ay", "Damla", "Bulut", "Kare", "Halka", "Şimşek"] as const).map((g) => ({ glyph: g, ink: INK[g] })),
    step: (i, t) => { const k = PICKS.indexOf(i); const on = k < 0 ? 0 : span(t, 0.6 + k * 1.2, (k === 2 ? 5 : 1.4) + (k === 2 ? 0 : k * 1.2)); return { on: k === 2 ? on : on * 0.25, up: on * (k === 2 ? 0.45 : 0.18) }; },
  },
  stars: {
    cols: 5, rows: 1, period: 6,
    tiles: [null, 0, 1, 2, null].map((x) => (x === null ? null : { glyph: "Yıldız", ink: "#d9b978", glow: INK["Şimşek"] })),
    step: (i, t) => { const on = span(t, 0.4 + i * 0.45, 5); return { on, up: on * (i === 2 ? 0.5 : 0.28) }; },
    waves: [[1.5, 2]],
  },
  growth: {
    cols: 5, rows: 1, period: 7,
    tiles: all(5, () => ({ glyph: null, glow: BLUE })),
    step: (i, t) => { const on = span(t, 0.3 + i * 0.28, 6); return { on: on * (0.3 + i * 0.16), up: on * [0.15, 0.45, 0.4, 0.85, 1.3][i] }; },
  },
  memory: {
    cols: 3, rows: 2, period: 6.4,
    tiles: (["Bulut", "Damla", "Şimşek", "Halka", "Yıldız", "Dalga"] as const).map((g) => ({ glyph: g, ink: INK[g] })),
    step: (i, t) => { const k = ORDER.indexOf(i); const on = k < 0 ? 0 : span(t, 0.8 + k * 0.95, 1.4 + k * 0.95); return { on, up: on * 0.36 }; },
  },
  pairs: {
    cols: 4, rows: 2, period: 7,
    tiles: all(8, (i) => ({ glyph: "mark", ink: PALE, glow: i === 1 || i === 6 ? INK["Yıldız"] : INK["Damla"] })),
    step: (i, t) => {
      const on = i === 1 ? span(t, 0.8, 4.4) : i === 6 ? span(t, 1.9, 4.4) : 0;
      return { on, up: on * 0.22, glyph: on > 0.5 ? "Yıldız" : "mark" };
    },
    waves: [[2.2, 6]],
  },
  pulse: {
    cols: 3, rows: 3, period: 6.3,
    tiles: all(9, () => ({ glyph: "circle", ink: "#c6d2ec", glow: BLUE })),
    step: (i, t) => { const k = [4, 0, 5].indexOf(i); const on = k < 0 ? 0 : span(t, 0.6 + k * 1.7, 1.5 + k * 1.7); return { on, up: on * 0.26 }; },
    waves: [[1.5, 4], [3.2, 0], [4.9, 5]],
  },
  route: {
    cols: 3, rows: 3, period: 7.2,
    tiles: [null, { glyph: "up" }, null, { glyph: "left" }, { glyph: "right", glow: INK["Şimşek"] }, { glyph: "right" }, null, { glyph: "down" }, null]
      .map((x) => x && ({ ink: BLUE, glow: BLUE, ...x }) as Tile),
    step: (i, t) => {
      const k = Math.min(3, Math.floor(t / 1.8));
      const [target, way] = WAYS[k];
      const at = t - k * 1.8;
      if (i === 4) return { on: span(at, 0.1, 1.3), up: -0.14, glyph: way };
      const on = i === target ? span(at, 0.6, 1.3) : 0;
      return { on, up: on * 0.32 };
    },
  },
  difference: {
    cols: 3, rows: 3, period: 6,
    tiles: all(9, (i) => (i === 5 ? { glyph: "Şimşek", ink: INK["Şimşek"] } : { glyph: "Ay", ink: INK["Ay"] })),
    step: (i, t) => { if (i !== 5) return {}; const on = span(t, 1.4, 3.8); return { on, up: on * 0.34 }; },
    waves: [[1.5, 5]],
  },
  scan: {
    cols: 4, rows: 3, period: 6.6,
    tiles: all(12, (i) => (i === 6 || i === 8 ? { glyph: "Yıldız", ink: INK["Yıldız"] } : { glyph: CROWD[i % 3], ink: "#9fb0d8" })),
    step: (i, t) => {
      /* Bakış satırların üstünden geçer, hedefler geride yanık kalır. */
      const pass = 0.7 + ((i % 4) + Math.floor(i / 4)) * 0.28;
      const look = span(t, pass, pass + 0.2) * 0.12;
      const on = i === 6 || i === 8 ? span(t, pass + 0.15, 4.6) : 0;
      return { on, up: look + on * 0.24 };
    },
  },
  logic: {
    cols: 3, rows: 3, period: 6.4,
    tiles: all(9, (i) => ({ glyph: SHAPES[Math.floor(i / 3)], ink: [INK["Damla"], INK["Şimşek"], INK["Yıldız"]][i % 3] })),
    step: (i, t) => {
      if (i !== 8) return {};
      /* Boş göz: doğru parça yerine yükselir. */
      const inn = span(t, 1.5, 5.6);
      return { up: -0.62 + inn * 0.62, on: span(t, 1.8, 2.7), glyph: inn > 0.3 ? "triangle" : null };
    },
    waves: [[1.9, 8]],
  },
};
const SHIFT: Record<SceneKey, number> = { pick: 0, stars: 0, growth: 0, memory: 0, pairs: 1.6, pulse: 3.1, route: 0.8, difference: 2.4, scan: 3.9, logic: 1.9 };

export function GameCover({ game, className = "", title }: { readonly game: SceneKey; readonly className?: string; readonly title?: string }) {
  const host = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const field = useRef<ReturnType<typeof createField>>(null);
  const active = useInView(host, { amount: 0.05 });
  const still = useReducedMotionSafe();
  const { theme } = useTheme();
  const live = useRef({ still, active, play: active, dark: theme !== "light" });
  live.current = { still, active, play: active, dark: theme !== "light" };

  const scene = SCENES[game];
  const names = Array.from(new Set<GlyphName>([...scene.tiles.flatMap((x) => (x?.glyph ? [x.glyph] : [])), ...(game === "pairs" ? ["Yıldız" as const] : [])]));

  useEffect(() => {
    const el = host.current;
    if (!el || !canvas.current) return;
    const tiles = scene.tiles.map((x) => x && { ...x, ink: rgb(x.ink ?? BLUE), glow: rgb(x.glow ?? x.ink ?? BLUE) });
    let wave = -1;
    const f = createField({
      host: el, canvas: canvas.current, cols: scene.cols, rows: scene.rows, fps: 30,
      tileAt: (x, y) => (x >= 0 && x < scene.cols && y >= 0 && y < scene.rows && scene.tiles[y * scene.cols + x] ? y * scene.cols + x : -1),
      piece: (i, now): PieceState => {
        const tile = tiles[i];
        if (!tile) return {};
        /* Durağan karede sahne en anlatan anında durur. */
        const clock = now < 0 ? 2.2 : (now + SHIFT[game]) % scene.period;
        if (now >= 0 && scene.waves) {
          const k = scene.waves.findIndex(([at]) => clock >= at && clock < at + 0.1);
          if (k >= 0 && k !== wave) { const n = scene.waves[k][1]; f?.ripple(n % scene.cols, Math.floor(n / scene.cols), 0.3); }
          if (k !== wave && (k >= 0 || clock > (scene.waves[wave]?.[0] ?? 0) + 0.3 || clock < 0.3)) wave = k;
        }
        const s = scene.step(i, clock);
        const g = s.glyph === undefined ? tile.glyph : s.glyph;
        return { up: s.up, on: s.on, color: tile.glow, ink: tile.ink, glyph: g ? names.indexOf(g) : -1 };
      },
      glyphs: Array.from(el.querySelectorAll("svg")).map(readGlyph),
      palette: PALETTE,
      area: (w, h) => ({ x: w * 0.09, y: h * 0.08, w: w * 0.82, h: h * 0.84 }),
      live: () => live.current,
    });
    if (!f) return;
    (field as { current: typeof f | null }).current = f;
    f.wake();
    return () => f.destroy();
    // Sahne yalnız oyun değişince yeniden kurulur; `names` oyundan türer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game]);

  useEffect(() => { field.current?.wake(); }, [active, still, theme]);

  return (
    <div ref={host} className={`game-cover ${className}`} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <canvas ref={canvas} />
      <span hidden>{names.map((n) => <Glyph key={n} name={n} />)}</span>
    </div>
  );
}
