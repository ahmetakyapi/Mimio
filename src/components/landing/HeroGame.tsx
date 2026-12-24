"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useInView } from "framer-motion";
import type { GlyphName } from "@/components/game/glyphs";
import { useTheme } from "@/components/ThemeProvider";
import { useReducedMotionSafe } from "@/components/motion/Reveal";
import { BlockField, type FieldHandle } from "./BlockField";

type Phase = "show" | "input" | "right" | "wrong";

/* Renkler uygulamadaki tahtanın simge renkleri. */
const TILES: readonly { name: GlyphName; ink: string }[] = [
  { name: "Bulut", ink: "#4a86ff" }, { name: "Damla", ink: "#17b9dc" }, { name: "Şimşek", ink: "#ffb01f" },
  { name: "Halka", ink: "#8b63ff" }, { name: "Yıldız", ink: "#ff5f86" }, { name: "Dalga", ink: "#14bf8a" },
];
const N = TILES.length;
/** Notta gösterilen son dokunuş sayısı. */
const BARS = 14;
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
  const [log, setLog] = useState({ rounds: 0, right: 0, best: 0, taps: [] as { ms: number; ok: boolean }[] });
  const flash = useRef<number | undefined>(undefined);
  const since = useRef(0);
  const field = useRef<FieldHandle | null>(null);
  const still = useReducedMotionSafe();
  const { theme } = useTheme();

  useEffect(() => {
    if (!running) return;
    const ctl = new AbortController();
    void (async () => {
      try {
        setPhase("show");
        setEntered(0);
        setLit(null);
        await wait(1400, ctl.signal);
        for (const i of seq) {
          setLit(i);
          field.current?.ripple(i, 0.2);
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
      taps: [...l.taps, { ms, ok }].slice(-BARS),
    }));
    if (!ok) { field.current?.ripple(i, 0.3, "bad"); setPhase("wrong"); return; }
    setEntered(entered + 1);
    if (!done) { field.current?.ripple(i, 0.34); return; }
    /* Kutlama dalgası sıra uzadıkça büyür. */
    field.current?.ripple(i, Math.min(0.5 + seq.length * 0.06, 1), "good");
    setPhase("right");
  }, [seq, entered]);

  const [title, note] = CUE[phase](seq.length);
  const pace = log.taps.length ? (log.taps.reduce((sum, x) => sum + x.ms, 0) / log.taps.length / 1000).toFixed(1).replace(".", ",") : null;
  const slowest = Math.max(700, ...log.taps.map((x) => x.ms));
  const draft = log.rounds
    ? `Sıra Hafızası, kolay seviye. ${log.rounds} turun ${log.right} tanesi doğru.`
    : null;

  return (
    <div ref={ref} className="hero-stage">
      <BlockField ref={field} tiles={TILES} lit={lit} wrong={phase === "wrong"} locked={phase !== "input"} dark={theme !== "light"} play={play} active={visible} still={still} onPick={pick} />
      <div className="hero-cue" data-tone={phase} role="status">
        <strong key={title}>{title}</strong>
        <span>{note}</span>
        <span className="hero-steps" aria-hidden="true">
          {seq.map((_, i) => <i key={i} data-on={i < entered || undefined} />)}
        </span>
      </div>

      <div className="hero-paper">
        <h2>Seans Notu</h2>
        <div className="hero-bars" role="img" aria-label={log.taps.length ? `Son ${log.taps.length} dokunuşun tepki süresi` : "Tepki süreleri burada görünecek"}>
          {Array.from({ length: BARS }, (_, i) => {
            const tap = log.taps[i];
            return <i key={i}><b data-ok={tap?.ok} style={{ height: tap ? `${Math.max(14, (tap.ms / slowest) * 100)}%` : 0 }} /></i>;
          })}
        </div>
        <dl>
          <div><dd>{pace ? <Roll value={pace} /> : <b data-empty="">0,0</b>} sn</dd><dt>Ortalama Tepki</dt></div>
          <div><dd>{log.best ? <Roll value={String(log.best)} /> : <b data-empty="">0</b>} blok</dd><dt>En Uzun Sıra</dt></div>
        </dl>
        {draft ? (
          <p>{draft.split(" ").map((w, i) => <span key={`${i}${w}`} style={{ animationDelay: `${Math.min(i * 40, 600)}ms` }}>{w} </span>)}</p>
        ) : (
          <p data-empty="">Bloklara dokunun, notun taslağı burada yazılsın.</p>
        )}
      </div>
    </div>
  );
}
