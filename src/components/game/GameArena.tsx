"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { PlatformGameKey } from "@/lib/platform-data";
import { GameCover } from "./GameCover";

export type ArenaCueState = "idle" | "watch" | "act" | "correct" | "wrong" | "done";

export interface ArenaStat {
  /** Kısa etiket, Title Case yazılır: "Seri", "Tur", "En İyi" */
  readonly label: string;
  readonly value: string | number;
  /** Vurgulu gösterim (oyunun ana metriği) */
  readonly tone?: "default" | "accent";
}

export interface ArenaFeedback {
  readonly correct: boolean;
  readonly combo: number;
  readonly timestamp: number;
  readonly points?: number;
}

export interface GameArenaProps {
  readonly game: PlatformGameKey;
  readonly name: string;
  readonly accent: string;
  readonly blurb: string;
  /** Tur başlamadı: tahta yerine oyunu anlatan giriş gösterilir. */
  readonly idle: boolean;
  readonly stats: readonly ArenaStat[];
  readonly progress?: { readonly current: number; readonly total: number };
  /** Ekrandaki en büyük metin: "şimdi ne yapmalıyım?" */
  readonly cue: string;
  readonly cueNote?: string;
  readonly cueState?: ArenaCueState;
  readonly feedback?: ArenaFeedback | null;
  readonly children: ReactNode;
  readonly onStart: () => void;
  readonly restartLabel?: string;
  readonly secondaryAction?: { readonly label: string; readonly onClick: () => void; readonly disabled?: boolean };
  readonly hint?: string;
  /** Sonuç ekranı */
  readonly overlay?: ReactNode;
}

export function GameArena({
  game, name, accent, blurb, idle, stats, progress, cue, cueNote, cueState = "idle",
  feedback, children, onStart, restartLabel = "Yeniden Başlat", secondaryAction, hint, overlay,
}: GameArenaProps) {
  /* Kutlama, dokunulan bloğun üstünde patlar: göz zaten oradadır. */
  const tap = useRef<{ x: number; y: number } | null>(null);
  const [burst, setBurst] = useState<{ id: number; x: number; y: number; points?: number } | null>(null);
  const stamp = feedback?.timestamp;
  /* Seçim halkası klavye içindir; dokunan danışana görünmesi ipucu olur. */
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key.startsWith("Arrow")) setKeyboard(true); };
    const point = () => setKeyboard(false);
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", point);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", point); };
  }, []);

  useEffect(() => {
    if (!feedback?.correct || !tap.current) return;
    setBurst({ id: feedback.timestamp, ...tap.current, points: feedback.points });
    const t = window.setTimeout(() => setBurst(null), 720);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp]);

  return (
    <section className="arena" data-keyboard={keyboard ? "true" : undefined} style={{ "--arena-accent": accent } as CSSProperties} aria-label={`${name} oyun alanı`}>
      {overlay}

      {idle ? (
        <div className="arena-intro">
          <div className="arena-intro-art"><GameCover game={game} /></div>
          <div>
            <h2>{name}</h2>
            <p className="arena-intro-lead">{blurb}</p>
            <div className="arena-intro-foot">
              <button type="button" className="arena-btn arena-btn-primary" onClick={onStart}>Oyunu Başlat</button>
              {hint && <span>{hint}</span>}
            </div>
          </div>
        </div>
      ) : (
        <>
          <header className="arena-rail">
            {/* İlerlemeyi bant söyler, yanında tek sayı durur. */}
            {progress && progress.total > 0 && (
              <div
                className="arena-progress"
                role="progressbar"
                aria-valuenow={progress.current}
                aria-valuemin={0}
                aria-valuemax={progress.total}
                aria-label={`${progress.current} / ${progress.total}`}
              >
                {Array.from({ length: progress.total }, (_, i) => (
                  <span key={i} data-on={i < progress.current - 1 ? "true" : i === progress.current - 1 ? "now" : undefined} />
                ))}
              </div>
            )}
            <div className="arena-stats">
              {stats.map((s) => (
                <div key={s.label} className="arena-stat" data-tone={s.tone ?? "default"}>
                  <span className="arena-stat-label">{s.label}</span>
                  <span className="arena-stat-value">{s.value}</span>
                </div>
              ))}
            </div>
          </header>

          <div className="arena-cue" data-state={cueState}>
            <p className="arena-cue-title" aria-live="polite">{cue}</p>
            {/* Not satırı boşken de yer tutar: metin değişince tahta zıplamaz. */}
            <p className="arena-cue-note">{cueNote ?? "\u00a0"}</p>
          </div>

          <div
            className="arena-board"
            data-shake={feedback && !feedback.correct ? "true" : undefined}
            onPointerDownCapture={(e) => { tap.current = { x: e.clientX, y: e.clientY }; }}
          >
            <div className="arena-board-inner">{children}</div>
          </div>

          <footer className="arena-actions">
            <button type="button" className="arena-btn arena-btn-ghost" onClick={onStart}>{restartLabel}</button>
            {secondaryAction && (
              <button type="button" className="arena-btn arena-btn-ghost" onClick={secondaryAction.onClick} disabled={secondaryAction.disabled}>
                {secondaryAction.label}
              </button>
            )}
            {hint && <span className="arena-hint">{hint}</span>}
          </footer>
        </>
      )}

      {burst && <Burst key={burst.id} x={burst.x} y={burst.y} points={burst.points} accent={accent} />}
    </section>
  );
}

const BURST_COLORS = ["#4f84f0", "#f0b450", "#ec7d98", "#3bb592", "#8a76ea"];

/** Dokunulan noktadan saçılan küçük bloklar ve kazanılan puan. */
export function Burst({ x, y, points, accent }: { readonly x: number; readonly y: number; readonly points?: number; readonly accent: string }) {
  return (
    <div className="burst" style={{ left: x, top: y }} aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + 0.3;
        const r = 74 + (i % 3) * 22;
        return (
          <i
            key={i}
            style={{
              "--dx": `${Math.round(Math.cos(a) * r)}px`,
              "--dy": `${Math.round(Math.sin(a) * r)}px`,
              "--r": `${i % 2 ? 160 : -160}deg`,
              "--b": i % 2 ? accent : BURST_COLORS[(i / 2) % BURST_COLORS.length],
            } as CSSProperties}
          />
        );
      })}
      {points ? <b>+{points}</b> : null}
    </div>
  );
}
