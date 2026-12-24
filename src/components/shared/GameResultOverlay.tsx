"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Glyph, MoodFace } from "@/components/game/glyphs";

export interface GameResultOverlayProps {
  readonly gameName: string;
  readonly score: number;
  /** Skorun birimi: "blokluk sıra", "puan", "doğru tur" */
  readonly unit: string;
  /** Bu oyundan önceki en iyi sonuç; ilk oyunda 0 */
  readonly prevBest: number;
  readonly isNewBest: boolean;
  /** 0-3 */
  readonly stars: number;
  readonly onReplay: () => void;
  readonly onBack: () => void;
  readonly onFinish: () => void;
  readonly onSaveNote?: (note: string) => void;
  readonly onSatisfaction?: (rating: number) => void;
  readonly clientName?: string | null;
  /** Danışanın bu oyundaki geçmiş ortalaması; kayıt yoksa 0 */
  readonly sessionAvg: number;
  readonly nextInSet?: { gameName: string; onNext: () => void } | null;
}

const MOODS = ["Çok Zor", "Zor", "Normal", "İyi", "Harika"] as const;
const HEADLINE = ["Bu Tur Isınmaydı", "Güzel Başlangıç", "Çok İyi Gitti", "Kusursuza Yakın"] as const;

/** Sayaç: sonuç bir kez, yarım saniyede sayılır. Hareketi azalt açıkken anında. */
function useCountUp(target: number): number {
  const [n, setN] = useState(target);
  useEffect(() => {
    if (target <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setN(target); return; }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 650);
      setN(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    setN(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return n;
}

export function GameResultOverlay({
  gameName, score, unit, prevBest, isNewBest, stars, onReplay, onBack, onFinish,
  onSaveNote, onSatisfaction, clientName, sessionAvg, nextInSet,
}: GameResultOverlayProps) {
  const [note, setNote] = useState("");
  const [writing, setWriting] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [mood, setMood] = useState<number | null>(null);
  const shown = useCountUp(score);
  const diff = sessionAvg > 0 ? score - sessionAvg : null;

  const compare = isNewBest && prevBest > 0
    ? `Yeni rekor, önceki en iyi ${prevBest} idi.`
    : diff !== null && diff > 0
      ? `Kendi ortalamasının ${diff} üstünde.`
      : prevBest > 0
        ? `Bu oyundaki en iyi sonuç ${prevBest}.`
        : "Bu oyundaki ilk sonuç kaydedildi.";

  function saveNote() {
    if (!note.trim() || !onSaveNote) return;
    onSaveNote(note.trim());
    setNoteSaved(true);
    setWriting(false);
  }

  return (
    <div className="result" role="dialog" aria-label={`${gameName} sonucu`}>
      <div className="result-inner">
        <div className="stars" role="img" aria-label={`3 yıldızdan ${stars} yıldız`}>
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="blk"
              data-static="true"
              data-off={i < stars ? undefined : "true"}
              style={{ "--i": i, ...(i < stars ? { "--c": "#ffb629" } : {}) } as CSSProperties}
            >
              <Glyph name="Yıldız" />
            </span>
          ))}
        </div>
        <strong className="result-score" aria-label={`${score} ${unit}`}>{shown}</strong>
        <p>{unit}</p>
        <h2>{HEADLINE[stars] ?? HEADLINE[0]}</h2>
        <p>{compare}</p>

        {clientName && (
          <section className="result-mood">
            <h3>{clientName} için nasıl geçti?</h3>
            <div className="moods" role="radiogroup" aria-label="Danışanın değerlendirmesi">
              {MOODS.map((label, i) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={mood === i + 1}
                  onClick={() => { setMood(i + 1); onSatisfaction?.(i + 1); }}
                >
                  <MoodFace level={(i + 1) as 1 | 2 | 3 | 4 | 5} size={36} />
                  {label}
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="result-actions">
          <button type="button" className="arena-btn arena-btn-primary" onClick={nextInSet ? nextInSet.onNext : onFinish}>
            {nextInSet ? `Sıradaki Oyun: ${nextInSet.gameName}` : "Seansı Değerlendir"}
          </button>
          <button type="button" className="arena-btn arena-btn-ghost" onClick={onReplay}>Tekrar Oyna</button>
        </div>
        {writing ? (
          <div className="result-note">
            <input
              autoFocus
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") saveNote(); }}
              placeholder="Dikkatini çeken bir şey oldu mu?"
              aria-label="Kısa not"
              autoComplete="off"
            />
            <button type="button" className="arena-btn arena-btn-ghost" onClick={saveNote} disabled={!note.trim()}>Ekle</button>
          </div>
        ) : (
          <div className="result-links">
            {/* Set sürerken değerlendirme ekranı açılmaz; not yalnız o zaman burada yazılır. */}
            {nextInSet && clientName && onSaveNote && (noteSaved
              ? <p role="status">Not dosyaya eklendi.</p>
              : <button type="button" onClick={() => setWriting(true)}>Not Ekle</button>)}
            <button type="button" onClick={onBack}>Oyunlara Dön</button>
          </div>
        )}
      </div>
    </div>
  );
}
