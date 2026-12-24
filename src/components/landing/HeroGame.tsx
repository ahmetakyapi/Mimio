"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useInView } from "framer-motion";
import { CX, CY, U, pt, px, py } from "@/components/game/GameCover";
import { GLYPHS, type GlyphName } from "@/components/game/glyphs";

type Phase = "show" | "input" | "right" | "wrong";

const TILES: readonly GlyphName[] = ["Bulut", "Damla", "Şimşek", "Halka", "Yıldız", "Dalga"];
const N = TILES.length;
const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const id = window.setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { window.clearTimeout(id); reject(new Error("abort")); }, { once: true });
  });

function sequence(length: number): number[] {
  const out: number[] = [];
  while (out.length < length) {
    const n = Math.floor(Math.random() * N);
    if (n !== out[out.length - 1]) out.push(n);
  }
  return out;
}

const CUE: Record<Phase, (n: number) => [string, string]> = {
  show: (n) => ["Sırayı İzleyin", `${n} blok tek tek yükselecek.`],
  input: () => ["Şimdi Siz Deneyin", "Bloklara aynı sırayla dokunun."],
  right: (n) => ["Doğru", `Sırada ${n + 1} blok var.`],
  wrong: () => ["Bu Değildi", "Aynı sırayı bir kez daha gösterelim."],
};

/* ── Tahta: kapaklardaki izometrik blok, bu kez dokunulabilir ── */
const SIZE = 0.86;
const HEIGHT = 0.42;
const face = { strokeWidth: 7, strokeLinejoin: "round" as const };
const quad = (points: ReadonlyArray<[number, number, number]>) => points.map((p) => pt(...p)).join(" ");

function Tile({ i, lit, tone, locked, onPick }: {
  readonly i: number; readonly lit: boolean; readonly tone?: "wrong"; readonly locked: boolean; readonly onPick: (i: number) => void;
}) {
  const x = i % 3;
  const y = Math.floor(i / 3);
  const [x2, y2, top] = [x + SIZE, y + SIZE, HEIGHT];
  const k = (SIZE * U * 0.7) / 48;
  const [mx, my] = [x + SIZE / 2, y + SIZE / 2];
  const press = () => { if (!locked) onPick(i); };
  return (
    <>
      <polygon className="iso-hole" points={quad([[x, y, 0], [x2, y, 0], [x2, y2, 0], [x, y2, 0]])} strokeWidth="7" strokeLinejoin="round" />
      <g
        className="iso-tile" data-lit={lit || undefined} data-tone={tone}
        role="button" tabIndex={0} aria-disabled={locked || undefined} aria-label={TILES[i]}
        onPointerDown={press}
        onKeyDown={(e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); press(); } }}
      >
        <polygon className="iso-left" points={quad([[x, y2, top], [x2, y2, top], [x2, y2, 0], [x, y2, 0]])} {...face} />
        <polygon className="iso-right" points={quad([[x2, y, top], [x2, y2, top], [x2, y2, 0], [x2, y, 0]])} {...face} />
        <polygon className="iso-top" points={quad([[x, y, top], [x2, y, top], [x2, y2, top], [x, y2, top]])} {...face} />
        <polyline className="iso-edge" points={quad([[x, y2, top], [x, y, top], [x2, y, top]])} />
        <g className="iso-glyph" fill="currentColor" transform={`matrix(${CX * k} ${CY * k} ${-CX * k} ${CY * k} ${px(mx, my)} ${py(mx, my, top) - 48 * CY * k})`}>
          {GLYPHS[TILES[i]]}
        </g>
      </g>
    </>
  );
}

/** Yalnız değişen rakam yuvarlanır; ekran okuyucu son değeri bir kez okur. */
function Roll({ value }: { readonly value: string }) {
  return (
    <b className="num">
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{value.split("").map((ch, i) => <i key={`${value.length - i}${ch}`}>{ch}</i>)}</span>
    </b>
  );
}

/**
 * Kahramandaki oyun gerçek: Sıra Hafızası'nın kuralı, gerçek ölçüm. Ziyaretçi
 * oynadıkça yandaki kâğıt, ölçümü ve not taslağını yazar.
 * Ekran dışındayken durur; 9 saniye dokunulmazsa sıra yeniden gösterilir.
 */
export function HeroGame({ play }: { readonly play: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const visible = useInView(ref, { amount: 0.3 });
  const running = play && visible;
  const [seq, setSeq] = useState<number[]>([1, 5, 0]);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>("show");
  const [lit, setLit] = useState<number | null>(null);
  const [entered, setEntered] = useState(0);
  const [log, setLog] = useState({ rounds: 0, right: 0, best: 0, taps: 0, ms: 0 });
  const flash = useRef<number | undefined>(undefined);
  const since = useRef(0);

  useEffect(() => {
    if (!running) return;
    const ctl = new AbortController();
    void (async () => {
      try {
        setPhase("show");
        setEntered(0);
        setLit(null);
        await wait(900, ctl.signal);
        for (const i of seq) {
          setLit(i);
          await wait(560, ctl.signal);
          setLit(null);
          await wait(220, ctl.signal);
        }
        since.current = performance.now();
        setPhase("input");
      } catch { /* ekrandan çıkıldı ya da tur değişti */ }
    })();
    return () => { ctl.abort(); setLit(null); };
  }, [running, seq, round]);

  useEffect(() => {
    if (!running || phase !== "input" || entered > 0) return;
    const id = window.setTimeout(() => setRound((r) => r + 1), 9000);
    return () => window.clearTimeout(id);
  }, [running, phase, entered]);

  useEffect(() => {
    if (phase !== "right" && phase !== "wrong") return;
    const id = window.setTimeout(() => {
      if (phase === "right") setSeq((s) => sequence(Math.min(s.length + 1, 9)));
      else setRound((r) => r + 1);
    }, 1300);
    return () => window.clearTimeout(id);
  }, [phase]);

  useEffect(() => () => window.clearTimeout(flash.current), []);

  const pick = useCallback((i: number) => {
    const now = performance.now();
    const ms = now - since.current;
    since.current = now;
    setLit(i);
    window.clearTimeout(flash.current);
    flash.current = window.setTimeout(() => setLit(null), 240);
    const ok = seq[entered] === i;
    const done = ok && entered + 1 === seq.length;
    setLog((l) => ({
      rounds: l.rounds + (done || !ok ? 1 : 0),
      right: l.right + (done ? 1 : 0),
      best: done ? Math.max(l.best, seq.length) : l.best,
      taps: l.taps + 1,
      ms: l.ms + ms,
    }));
    if (!ok) { setPhase("wrong"); return; }
    setEntered(entered + 1);
    if (done) setPhase("right");
  }, [seq, entered]);

  const [title, note] = CUE[phase](seq.length);
  const pace = log.taps ? (log.ms / log.taps / 1000).toFixed(1).replace(".", ",") : null;
  const draft = log.rounds
    ? `Sıra Hafızası, kolay seviye. ${log.rounds} turun ${log.right} tanesi doğru.`
    : null;

  return (
    <div ref={ref} className="hero-stage">
      <div className="hero-field">
        <div className="hero-cue" data-tone={phase} role="status">
          <strong key={title}>{title}</strong>
          <span>{note}</span>
          <span className="hero-steps" aria-hidden="true">
            {seq.map((_, i) => <i key={i} data-on={i < entered || undefined} />)}
          </span>
        </div>
        <svg className="hero-board" viewBox="-118 -52 284 206" role="group" aria-label="Sıra Hafızası tahtası" data-locked={phase !== "input" || undefined}>
          <polygon className="iso-shade" points={quad([[-0.12, -0.12, -0.2], [2.98, -0.12, -0.2], [2.98, 1.98, -0.2], [-0.12, 1.98, -0.2]])} strokeWidth="22" strokeLinejoin="round" transform="translate(0 14)" />
          <polygon className="iso-tray-side" points={quad([[-0.1, 1.96, 0], [2.96, 1.96, 0], [2.96, -0.1, 0], [2.96, -0.1, -0.16], [2.96, 1.96, -0.16], [-0.1, 1.96, -0.16]])} strokeWidth="12" strokeLinejoin="round" />
          <polygon className="iso-tray" points={quad([[-0.1, -0.1, 0], [2.96, -0.1, 0], [2.96, 1.96, 0], [-0.1, 1.96, 0]])} strokeWidth="12" strokeLinejoin="round" />
          {/* Arkadan öne: x+y sırası */}
          {[0, 1, 3, 2, 4, 5].map((i) => (
            <Tile key={i} i={i} lit={lit === i} tone={phase === "wrong" ? "wrong" : undefined} locked={phase !== "input"} onPick={pick} />
          ))}
        </svg>
      </div>

      <div className="hero-paper">
        <h2>Seans Notu</h2>
        <dl>
          <div><dt>En Uzun Sıra</dt><dd>{log.best ? <><Roll value={String(log.best)} /> blok</> : "Henüz yok"}</dd></div>
          <div><dt>Ortalama Tepki</dt><dd>{pace ? <><Roll value={pace} /> sn</> : "Henüz yok"}</dd></div>
        </dl>
        {draft ? (
          <p>{draft.split(" ").map((w, i) => <span key={`${i}${w}`} style={{ animationDelay: `${Math.min(i * 40, 600)}ms` }}>{w} </span>)}</p>
        ) : (
          <p data-empty="">Siz oynadıkça not burada kendiliğinden yazılır.</p>
        )}
      </div>
    </div>
  );
}
