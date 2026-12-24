"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { RecentSessionEntry } from "@/lib/platform-data";
import { normalizeScore } from "@/lib/game-constants";
import { gameTitle, shortDate } from "@/lib/deniz-derive";
import { useReducedMotionSafe } from "@/components/motion/Reveal";

/*
 * Gelişim Eğrisi — danışan detayı ve ilerleme raporu aynı grafiği çizer.
 *
 * Hedef çizgisi kesikli: ölçülen değer değil, hedeflenen. Bu ayrım olmadan
 * grafik "ulaşıldı mı?" sorusunu cevaplamıyor.
 *
 * Okuyucu: grafiğin üstünde gezinen imleç en yakın seansı yakalar; dikey
 * kılavuz, büyüyen nokta ve tarih · oyun · skor ipucu belirir. Klavyeyle
 * ←/→ seanslar arasında gezer. Terapist "bu tepe hangi gündü?" sorusunu
 * tabloya inmeden cevaplar.
 *
 * Eğri ilk görünüşte soldan sağa bir kez çizilir; veri değişince yeniden
 * çizilmez (ölçülmüş veri her seferinde sıfırdan sayılmaz). Hareket
 * azaltmada çizim yok.
 *
 * viewBox kabın piksel genişliğine eşitlenir: ölçek hep 1, yazı hep 12px.
 */

const CURVE_H = 200;
const EASE = [0.22, 1, 0.36, 1] as const;

/** Grafik kabının gerçek piksel genişliği. 0 = henüz ölçülmedi. */
function useBoxWidth() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setWidth(Math.round(rect.width));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/* Catmull-Rom → bezier. Kontrol noktaları komşu iki okumadan türer; tepe ve
   dip değerleri yerinde kalır, ölçüm bozulmaz. */
function smooth(pts: readonly (readonly [number, number])[]) {
  if (pts.length < 3) return `M${pts.map((p) => p.join(" ")).join(" L")}`;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    /* Kontrol noktası iki okumanın arasında kalır; eğri 100'ün üstüne
       taşıp hiç ölçülmemiş bir tepe çizmesin. */
    const lo = Math.min(p1[1], p2[1]);
    const hi = Math.max(p1[1], p2[1]);
    const clamp = (v: number) => Math.min(hi, Math.max(lo, v));
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, clamp(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, clamp(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

export function GrowthCurve({
  sessions,
  target = 85,
  height = CURVE_H,
}: {
  readonly sessions: readonly RecentSessionEntry[];
  readonly target?: number;
  readonly height?: number;
}) {
  const [boxRef, boxW] = useBoxWidth();
  const uid = useId().replace(/:/g, "");
  const reduced = useReducedMotionSafe();
  const [hover, setHover] = useState<number | null>(null);

  const measured = boxW > 0;
  const W = measured ? boxW : 560;
  const H = height;
  const pad = { l: 32, r: 22, t: 14, b: 28 };
  const axisFs = 12;
  const targetFs = 12;

  if (sessions.length < 2) {
    return (
      <div className="grid place-items-center text-[12px] text-(--color-text-soft)" style={{ height: H }}>
        Eğri için en az iki seans gerekiyor.
      </div>
    );
  }

  const xs = sessions.map((_, i) => pad.l + (i * (W - pad.l - pad.r)) / (sessions.length - 1));
  const y = (v: number) => pad.t + (1 - v / 100) * (H - pad.t - pad.b);
  const norm = (s: RecentSessionEntry) => Math.round(normalizeScore(s.gameKey as never, s.score) * 100);
  const values = sessions.map(norm);
  const pts = values.map((v, i) => [xs[i], y(v)] as const);
  const line = smooth(pts);
  const area = `${line} L${xs[xs.length - 1]} ${H - pad.b} L${xs[0]} ${H - pad.b} Z`;
  const lastI = sessions.length - 1;

  /* Hedef etiketi, eğrinin hedefe daha uzak durduğu uca yazılır. */
  const targetLeft = Math.abs(values[0] - target) >= Math.abs(values[lastI] - target);

  const gapPerPoint = (W - pad.l - pad.r) / (sessions.length - 1);
  const labelEvery = Math.max(1, Math.ceil(60 / gapPerPoint));
  const labelPhase = lastI % labelEvery;

  const pick = (clientX: number, rect: DOMRect) => {
    const ux = ((clientX - rect.left) / rect.width) * W;
    let bi = 0;
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - ux) < Math.abs(xs[bi] - ux)) bi = i;
    setHover(bi);
  };

  const hi = hover ?? null;
  const tip = hi !== null ? sessions[hi] : null;
  const tipLeft = hi !== null ? (xs[hi] / W) * 100 : 0;

  return (
    <div ref={boxRef} className="growth-curve relative w-full">
      {!measured ? (
        <div style={{ height: H }} />
      ) : (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            style={{ width: "100%", height: H }}
            className="block outline-none"
            role="img"
            aria-label={`Gelişim eğrisi: ${sessions.length} seans, son skor ${values[lastI]}`}
            tabIndex={0}
            onPointerMove={(e) => pick(e.clientX, e.currentTarget.getBoundingClientRect())}
            onPointerLeave={() => setHover(null)}
            onBlur={() => setHover(null)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              e.preventDefault();
              setHover((h) => {
                const cur = h ?? lastI;
                return Math.min(lastI, Math.max(0, cur + (e.key === "ArrowRight" ? 1 : -1)));
              });
            }}
          >
            <defs>
              <clipPath id={`gc-draw-${uid}`}>
                <motion.rect
                  x="0"
                  y="0"
                  height={H}
                  width={W}
                  style={{ originX: 0 }}
                  initial={reduced ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 0.7, ease: EASE }}
                />
              </clipPath>
            </defs>

            {[0, 50, 100].map((v) => (
              <g key={v}>
                <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="var(--color-line-soft)" strokeWidth={1} />
                <text x={pad.l - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" className="numeral" style={{ fontSize: axisFs, fill: "var(--color-text-muted)" }}>
                  {v}
                </text>
              </g>
            ))}

            <line x1={pad.l} x2={W - pad.r} y1={y(target)} y2={y(target)} stroke="var(--color-text-muted)" strokeWidth={1} strokeDasharray="3 4" />
            <text
              x={targetLeft ? pad.l + 4 : W - pad.r}
              y={y(target) - 6}
              textAnchor={targetLeft ? "start" : "end"}
              className="numeral"
              /* Hale: eğri etiketin üstünden geçtiğinde yazı okunur kalsın. */
              style={{ fontSize: targetFs, fontWeight: 500, fill: "var(--color-text-soft)", paintOrder: "stroke", stroke: "var(--color-paper)", strokeWidth: 3, strokeLinejoin: "round" }}
            >
              Hedef {target}
            </text>

            <g clipPath={`url(#gc-draw-${uid})`}>
              <path d={area} fill="var(--color-primary)" opacity={0.07} />
              <path d={line} fill="none" stroke="var(--color-primary)" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
              {sessions.map((s, i) => (
                <circle
                  key={s.id}
                  cx={xs[i]}
                  cy={pts[i][1]}
                  r={i === hi ? 5 : i === lastI ? 4 : 0}
                  fill="var(--color-paper)"
                  stroke="var(--color-primary)"
                  strokeWidth={2.2}
                  style={{ transition: "r 0.2s" }}
                />
              ))}
            </g>

            {hi === null && (
              <text x={xs[lastI]} y={pts[lastI][1] < 34 ? pts[lastI][1] + 22 : pts[lastI][1] - 12} textAnchor="end" style={{ fontSize: 14, fontWeight: 600, fill: "var(--color-text-strong)", paintOrder: "stroke", stroke: "var(--color-paper)", strokeWidth: 4, strokeLinejoin: "round" }}>{values[lastI]}</text>
            )}

            {hi !== null && (
              <line x1={xs[hi]} x2={xs[hi]} y1={pad.t - 4} y2={H - pad.b} stroke="var(--color-primary)" strokeOpacity={0.35} strokeDasharray="3 3" />
            )}

            {sessions.map((s, i) =>
              i % labelEvery === labelPhase ? (
                <text
                  key={`l-${s.id}`}
                  x={xs[i]}
                  y={H - 6}
                  textAnchor="middle"
                  className="numeral"
                  style={{ fontSize: axisFs, fill: i === hi ? "var(--color-primary)" : "var(--color-text-muted)", fontWeight: i === hi ? 700 : 400 }}
                >
                  {shortDate(new Date(s.playedAt))}
                </text>
              ) : null,
            )}
          </svg>

          {tip && hi !== null && (
            <div
              className="growth-tip"
              style={{
                left: `${Math.min(86, Math.max(14, tipLeft))}%`,
                top: Math.max(0, pts[hi][1] - 66),
              }}
              aria-hidden="true"
            >
              <span className="growth-tip-score numeral">{values[hi]}</span>
              <span className="growth-tip-meta">
                <span className="growth-tip-game">{gameTitle(tip.gameKey as never)}</span>
                <span className="growth-tip-date">{shortDate(new Date(tip.playedAt))}</span>
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
