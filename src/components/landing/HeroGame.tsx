"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useInView } from "framer-motion";
import { MemoryBoard } from "@/components/game/boards";
import { MEMORY_TILES } from "@/lib/game-constants";

type Phase = "show" | "input" | "right" | "wrong";

const START = 3;
const N = MEMORY_TILES.length;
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
  show: (n) => ["Sırayı izleyin", `${n} blok tek tek yanacak.`],
  input: () => ["Şimdi siz deneyin", "Bloklara aynı sırayla dokunun."],
  right: (n) => ["Doğru", `Sırada ${n + 1} blok var.`],
  wrong: () => ["Bu değildi", "Aynı sırayı bir kez daha gösterelim."],
};

/**
 * Kahramandaki oyun gerçek: uygulamadaki Sıra Hafızası tahtası, aynı bileşen.
 * Ekran dışındayken durur; ziyaretçi 9 saniye dokunmazsa sıra yeniden yanar.
 */
export function HeroGame({ play }: { readonly play: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const visible = useInView(ref, { amount: 0.35 });
  const running = play && visible;
  const [seq, setSeq] = useState<number[]>([1, 5, 0]);
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>("show");
  const [lit, setLit] = useState<number | null>(null);
  const [entered, setEntered] = useState(0);
  const [best, setBest] = useState(0);
  const flash = useRef<number | undefined>(undefined);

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
          await wait(200, ctl.signal);
        }
        setPhase("input");
      } catch { /* ekrandan çıkıldı ya da tur değişti */ }
    })();
    return () => { ctl.abort(); setLit(null); };
  }, [running, seq, round]);

  /* Dokunulmazsa sıra yeniden yanar. */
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
    }, 1200);
    return () => window.clearTimeout(id);
  }, [phase]);

  useEffect(() => () => window.clearTimeout(flash.current), []);

  const pick = useCallback((i: number) => {
    setLit(i);
    window.clearTimeout(flash.current);
    flash.current = window.setTimeout(() => setLit(null), 220);
    if (seq[entered] !== i) { setPhase("wrong"); return; }
    const next = entered + 1;
    setEntered(next);
    if (next === seq.length) { setBest((b) => Math.max(b, next)); setPhase("right"); }
  }, [seq, entered]);

  const [title, note] = CUE[phase](seq.length);

  return (
    <div ref={ref} className="arena lp-arena" style={{ "--arena-accent": "#ffb629" } as CSSProperties}>
      <div className="lp-arena-top">
        <strong>Sıra Hafızası</strong>
        <span>{best > 0 ? <>En uzun sıranız <b>{best}</b></> : <>Sıra uzunluğu <b>{Math.max(seq.length, START)}</b></>}</span>
      </div>
      <div className="lp-arena-cue" data-tone={phase} role="status">
        <strong>{title}</strong>
        <span>{note}</span>
      </div>
      <div className="lp-arena-board">
        <MemoryBoard lit={lit} locked={phase !== "input"} length={seq.length} entered={entered} onPick={pick} />
      </div>
    </div>
  );
}
