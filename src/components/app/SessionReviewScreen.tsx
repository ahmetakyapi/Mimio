"use client";

/*
 * Seans Sonu: işi skor göstermek değil, seansı kayda geçirmek. Solda kısa
 * sonuç, sağda ölçümlerden ön doldurulmuş not. Tek dolu düğme notu kaydeder.
 */

import { useState } from "react";
import { FileText, RotateCcw } from "lucide-react";
import { INDEPENDENCE_STEPS } from "@/lib/deniz-derive";
import { Menu } from "./primitives";
import type { ClientProfile } from "@/lib/platform-data";

export interface ReviewMetric { label: string; value: string; unit: string }
export interface ReviewHistoryPoint { id: string; pct: number; date: string; current: boolean }
export interface SoapDraft { s: string; o: string; a: string; p: string }

const FIELDS: ReadonlyArray<{ key: keyof SoapDraft; label: string; hint: string }> = [
  { key: "s", label: "Sübjektif", hint: "Danışan ya da ailesi ne söyledi?" },
  { key: "o", label: "Objektif", hint: "Ne gözledin?" },
  { key: "a", label: "Değerlendirme", hint: "Bu sonuç ne anlama geliyor?" },
  { key: "p", label: "Plan", hint: "Bir sonraki seansta ne yapacaksın?" },
];

interface Props {
  readonly client: ClientProfile | null;
  readonly gameTitle: string;
  readonly whenLabel: string;
  readonly difficulty: string;
  /** 100 üzerinden skor; oyun bitmediyse null */
  readonly score: number | null;
  readonly headline: string;
  readonly lead: string;
  readonly metrics: readonly ReviewMetric[];
  /** Danışanın bu oyundaki son sonuçları, eskiden yeniye */
  readonly history: readonly ReviewHistoryPoint[];
  /** Tur tur doğru/yanlış */
  readonly rounds: readonly boolean[];
  readonly soap: SoapDraft;
  readonly onSoapChange: (next: SoapDraft) => void;
  readonly independence: number;
  readonly onIndependenceChange: (v: number) => void;
  readonly onSave: () => void;
  readonly onReplay: () => void;
  readonly onAddToReport: () => void;
}

export function SessionReviewScreen({ client, gameTitle, whenLabel, difficulty, score, headline, lead, metrics, history, rounds, soap, onSoapChange, independence, onIndependenceChange, onSave, onReplay, onAddToReport }: Props) {
  const [saved, setSaved] = useState(false);
  const correct = rounds.filter(Boolean).length;
  return (
    <div className="review">
      <header className="live-bar">
        <p className="live-who"><strong>{client?.displayName ?? "Danışansız Oyun"}</strong><span>{gameTitle}, {difficulty.toLocaleLowerCase("tr-TR")}, {whenLabel}</span></p>
        <Menu items={[
          { label: "Tekrar Oyna", icon: <RotateCcw size={15} />, onSelect: onReplay },
          { label: "Raporu Aç", icon: <FileText size={15} />, onSelect: onAddToReport },
        ]} />
        <button type="button" className="btn btn-primary" disabled={saved} onClick={() => { setSaved(true); onSave(); }}>{saved ? "Kaydedildi" : "Notu Kaydet"}</button>
      </header>

      <div className="review-body">
        <div className="review-result">
          {score !== null && <p className="review-score num">{score}<small>/ 100</small></p>}
          <h1>{headline}</h1>
          <p className="review-lead">{lead}</p>

          <dl className="props mt-7">
            {metrics.filter((m) => m.value).map((m) => <div key={m.label}><dt>{m.label}</dt><dd className="num">{m.value}{m.unit && ` ${m.unit}`}</dd></div>)}
          </dl>

          {rounds.length > 0 && (
            <section>
              <h2>Turlar <span>{correct} doğru, {rounds.length - correct} yanlış</span></h2>
              <ol className="review-rounds">{rounds.map((ok, i) => <li key={i} data-ok={ok} aria-label={`${i + 1}. tur ${ok ? "doğru" : "yanlış"}`} />)}</ol>
            </section>
          )}
          {history.length > 2 && (
            <section>
              <h2>Bu Oyundaki Sonuçlar</h2>
              <ol className="review-history">
                {history.map((h) => (
                  <li key={h.id} data-current={h.current || undefined}><b className="num">{h.pct}</b><i style={{ height: `${Math.max(3, h.pct)}%` }} /><span>{h.current ? "Bugün" : h.date}</span></li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <section className="review-note" aria-label="Seans notu">
          <h2>Seans Notu</h2>
          <p className="hint mb-5">Objektif alanı ölçümlerden dolduruldu, düzeltebilirsin.</p>
          <div className="grid gap-4">
            {FIELDS.map(({ key, label, hint }) => (
              <label key={key}><span className="label">{label}</span>
                <textarea className="textarea" placeholder={hint} value={soap[key]} rows={key === "o" ? 4 : 2} onChange={(e) => onSoapChange({ ...soap, [key]: e.target.value })} />
              </label>
            ))}
            {/* Skordan türetilmez: terapist kendi gözlemiyle işaretler. */}
            <label><span className="label">Bağımsızlık Düzeyi</span>
              <select className="select" value={independence} onChange={(e) => onIndependenceChange(Number(e.target.value))}>
                <option value={0}>İşaretlenmedi</option>
                {INDEPENDENCE_STEPS.map((s, i) => <option key={s} value={i + 1}>{i + 1}. {s}</option>)}
              </select>
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}
