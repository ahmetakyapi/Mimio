"use client";

import { useEffect, useRef } from "react";
import { useInView } from "framer-motion";
import { useReducedMotionSafe } from "@/components/motion/Reveal";
import { useTheme } from "@/components/ThemeProvider";
import { createField } from "./engine";

/** Yalnız zemin: imlecin altında kabaran, arada bir kendi kendine dalgalanan blok alanı. */
export function BlockFloor({ className = "", unit = 84 }: { readonly className?: string; readonly unit?: number }) {
  const host = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const field = useRef<ReturnType<typeof createField>>(null);
  const active = useInView(host, { amount: 0.1 });
  const still = useReducedMotionSafe();
  const { theme } = useTheme();
  const live = useRef({ still, active, play: active, dark: theme !== "light" });
  live.current = { still, active, play: active, dark: theme !== "light" };

  useEffect(() => {
    if (!host.current || !canvas.current) return;
    const f = createField({
      host: host.current, canvas: canvas.current, cols: 1, rows: 1, fps: 30, glyphs: [], palette: [[132, 168, 252]],
      tileAt: () => -1, piece: () => ({}),
      area: (w, h) => ({ x: 0, y: 0, w, h }),
      unit,
      live: () => live.current,
    });
    if (!f) return;
    (field as { current: typeof f | null }).current = f;
    f.wake();
    return () => f.destroy();
  }, [unit]);
  useEffect(() => { field.current?.wake(); }, [active, still, theme]);
  useEffect(() => {
    if (!active || still) return;
    let side = 1;
    const id = window.setInterval(() => { side = -side; field.current?.ripple(side * 3, -side * 3, 0.3); }, 3600);
    return () => window.clearInterval(id);
  }, [active, still]);

  return <div ref={host} className={className} aria-hidden="true"><canvas ref={canvas} /></div>;
}
