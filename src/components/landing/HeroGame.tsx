"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useInView } from "framer-motion";
import type { GlyphName } from "@/components/game/glyphs";
import { SYMBOL_LIBRARY } from "@/lib/game-constants";
import { useTheme } from "@/components/ThemeProvider";
import { useReducedMotionSafe } from "@/components/motion/Reveal";
import { BlockField, TOWERS, type FieldHandle } from "./BlockField";

type Phase = "show" | "input" | "right" | "wrong";

/* Renkler uygulamadaki tahtanın simge renkleri. */
const TILES = SYMBOL_LIBRARY.slice(0, 6).map((s) => ({ name: s.label as GlyphName, ink: s.accent }));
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

/* Örnek oyun: ürünün üç adımı, biri dokunana kadar kendi kendine döner. */
const TOUR: Record<Phase, [string, string]> = {
  show: ["Mimio Gösterir", "Bloklar sırayla yükselir."],
  input: ["Danışan Oynar", "Her dokunuşun süresi ölçülür."],
  right: ["Not Yazılır", "Taslak seans biterken hazırdır."],
  wrong: ["Mimio Gösterir", "Bloklar sırayla yükselir."],
};
const SAMPLE = { rounds: 2, right: 2, best: 3, taps: [980, 760, 840, 610].map((ms) => ({ ms, ok: true })) };
const EMPTY = { rounds: 0, right: 0, best: 0, taps: [] as { ms: number; ok: boolean }[] };
const secs = (ms: number) => (ms / 1000).toFixed(1).replace(".", ",");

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
 * oynadıkça her dokunuş tahtanın yanında bir kule olur, kâğıt notu yazar.
 * Kimse dokunmadıysa sahne örnek bir oyunu kendisi oynar; ilk dokunuş devralır.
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
  const [log, setLog] = useState(SAMPLE);
  const [auto, setAuto] = useState(true);
  const [ghost, setGhost] = useState<number | null>(null);
  const flash = useRef<number | undefined>(undefined);
  const since = useRef(0);
  const field = useRef<FieldHandle | null>(null);
  const still = useReducedMotionSafe();
  const { theme } = useTheme();

  const sample = auto && still;
  useEffect(() => {
    if (!running || sample) return;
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
  }, [running, seq, round, sample]);

  useEffect(() => {
    if (!running || auto || phase !== "input" || entered > 0) return;
    const id = window.setTimeout(() => setRound((r) => r + 1), 9000);
    return () => window.clearTimeout(id);
  }, [running, auto, phase, entered]);

  useEffect(() => {
    if (phase !== "right" && phase !== "wrong") return;
    const id = window.setTimeout(() => {
      if (phase === "right") setSeq((s) => sequence(auto ? (s.length > 3 ? 3 : 4) : Math.min(s.length + 1, 9)));
      else setRound((r) => r + 1);
    }, auto ? 2400 : 1300);
    return () => window.clearTimeout(id);
  }, [phase, auto]);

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

  /* Örnek oyunun parmağı: taşa gider, dokunur, sıradakine geçer. */
  useEffect(() => {
    if (!running || !auto || still || phase !== "input") { setGhost(null); return; }
    const next = seq[entered];
    const go = window.setTimeout(() => setGhost(next), 80);
    const tap = window.setTimeout(() => pick(next), 640 + ((next * 197 + entered * 131) % 420));
    return () => { window.clearTimeout(go); window.clearTimeout(tap); };
  }, [running, auto, still, phase, entered, seq, pick]);

  const takeOver = () => {
    setAuto(false);
    setGhost(null);
    setLog(EMPTY);
    setSeq(sequence(3));
  };
  const onPick = (i: number) => {
    if (!auto) { pick(i); return; }
    field.current?.ripple(i, 0.5);
    takeOver();
  };

  const [title, note] = auto ? TOUR[phase] : CUE[phase](seq.length);
  const towers = useMemo(() => {
    const taps = log.taps.slice(-TOWERS);
    const top = Math.max(900, ...taps.map((x) => x.ms));
    const low = Math.min(400, ...taps.map((x) => x.ms));
    return taps.map((x) => ({ level: 0.18 + 0.82 * ((x.ms - low) / (top - low)), ok: x.ok, label: `${secs(x.ms)} sn` }));
  }, [log.taps]);
  const pace = log.taps.length ? secs(log.taps.reduce((sum, x) => sum + x.ms, 0) / log.taps.length) : null;
  const slowest = Math.max(700, ...log.taps.map((x) => x.ms));
  const draft = log.rounds
    ? `Sıra Hafızası, kolay seviye. ${log.rounds} turun ${log.right} tanesi doğru.`
    : null;

  return (
    <div ref={ref} className="hero-stage">
      <BlockField ref={field} tiles={TILES} lit={lit} wrong={phase === "wrong"} locked={!auto && phase !== "input"} towers={towers} ghost={ghost} dark={theme !== "light"} play={play} active={visible} still={still} onPick={onPick} />
      <div className="hero-cue" data-tone={phase} role={auto ? undefined : "status"}>
        <strong key={title}>{title}</strong>
        <span>{note}</span>
        <span className="hero-steps" aria-hidden="true">
          {seq.map((_, i) => <i key={i} data-on={i < entered || undefined} />)}
        </span>
        {auto && <button type="button" className="lp-btn hero-take" onClick={takeOver}>Siz Oynayın</button>}
      </div>

      <div className="hero-paper">
        <h2>Seans Notu{auto && <span>Örnek</span>}</h2>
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
