"use client";

/*
 * Canlı Seans: oyunun etrafındaki sessiz kabuk. Üstte tek satır (çıkış,
 * danışan, süre, bitir), sağda yalnız terapistin dokunduğu şeyler: verilen
 * destek ve not. Ölçümler iki satırda durur, tahtayla yarışmaz.
 */

import { useState, type ReactNode } from "react";
import { Pause, Play, Plus, X } from "lucide-react";
import type { ClientProfile } from "@/lib/platform-data";
import { SegmentedControl } from "./primitives";

export type SupportKind = "verbal" | "visual" | "physical";
const SUPPORTS: ReadonlyArray<{ key: SupportKind; label: string }> = [
  { key: "verbal", label: "Sözel İpucu" },
  { key: "visual", label: "Görsel İpucu" },
  { key: "physical", label: "Fiziksel Yardım" },
];
/* Seansta en sık düşülen gözlemler: yazmak yerine dokunmak için. */
const QUICK = ["Dikkati Dağıldı", "Yoruldu", "İş Birliği İyi", "Zorlandı"] as const;

export interface LiveMetric { label: string; value: string; unit: string }

interface Props {
  readonly client: ClientProfile | null;
  readonly gameTitle: string;
  readonly elapsed: string;
  readonly paused: boolean;
  readonly onTogglePause: () => void;
  readonly difficulty: string;
  readonly difficultyOptions: readonly string[];
  readonly onDifficultyChange: (d: string) => void;
  readonly onExit: () => void;
  readonly onFinish: () => void;
  readonly board: ReactNode;
  /** Oyun başladı: telefonda zorluk seçimi kapanır, yer tahtaya kalır. */
  readonly started: boolean;
  readonly metrics: readonly LiveMetric[];
  readonly supports: Record<SupportKind, number>;
  readonly onAddSupport: (k: SupportKind) => void;
  readonly note: string;
  readonly onNoteChange: (v: string) => void;
}

export function LiveSessionScreen({ client, gameTitle, elapsed, paused, onTogglePause, difficulty, difficultyOptions, onDifficultyChange, onExit, onFinish, board, started, metrics, supports, onAddSupport, note, onNoteChange }: Props) {
  const [used, setUsed] = useState<readonly string[]>([]);
  const addTag = (t: string) => { setUsed((c) => [...c, t]); onNoteChange(note ? `${note.trimEnd()} ${t}.` : `${t}.`); };

  return (
    <div className="live">
      <header className="live-bar">
        <button type="button" className="btn btn-icon" onClick={onExit} aria-label="Seanstan çık"><X size={19} /></button>
        <p className="live-who"><strong>{client?.displayName ?? "Danışansız Oyun"}</strong><span>{gameTitle}</span></p>
        <div className={`live-level ${started ? "max-lg:hidden!" : ""}`}>
          <SegmentedControl label="Zorluk" value={difficulty} onChange={onDifficultyChange} options={difficultyOptions.map((d) => ({ value: d, label: d }))} />
        </div>
        <button type="button" className="btn btn-plain live-time" onClick={onTogglePause} aria-label={paused ? "Devam et" : "Duraklat"}>
          <span className="num">{elapsed}</span>{paused ? <Play size={15} fill="currentColor" strokeWidth={0} /> : <Pause size={15} fill="currentColor" strokeWidth={0} />}
        </button>
        <button type="button" className="btn btn-quiet live-end" onClick={onFinish}>Seansı Bitir</button>
      </header>

      <div className="flex flex-1 min-h-0">
        <div className="flex-1 flex flex-col min-w-0 min-h-0">{board}</div>
        <aside className="live-rail" aria-label="Seans kaydı">
          {metrics.length > 0 && <dl className="props">
            {metrics.map((m) => <div key={m.label}><dt>{m.label}</dt><dd className="num">{m.value}{m.unit && ` ${m.unit}`}</dd></div>)}
          </dl>}
          <section>
            <h2>Verilen Destek</h2>
            {SUPPORTS.map(({ key, label }) => (
              <button key={key} type="button" className="support" onClick={() => onAddSupport(key)} aria-label={`${label} ekle, şu an ${supports[key]}`}>
                <span>{label}</span>{supports[key] > 0 && <b key={supports[key]} className="num">{supports[key]}</b>}<Plus size={16} />
              </button>
            ))}
          </section>
          <section className="flex flex-col">
            <h2>Not</h2>
            <textarea className="textarea" rows={5} value={note} onChange={(e) => onNoteChange(e.target.value)} placeholder="Gözlemini yaz" aria-label="Seans notu" />
            <div className="flex flex-wrap gap-x-1 mt-1.5 -ml-2">
              {QUICK.map((t) => <button key={t} type="button" className="btn btn-plain quick" onClick={() => addTag(t)} disabled={used.includes(t)}>{t}</button>)}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
