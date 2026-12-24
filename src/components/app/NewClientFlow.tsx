"use client";

/*
 * Yeni Danışan: iki kısa adım. Önce kim olduğu, sonra neyle başlanacağı.
 * Yalnız ad zorunludur; hedef seçilince ona uyan oyunlar yanında görünür.
 */

import { useState } from "react";
import type { PlatformGameKey } from "@/lib/platform-data";
import { gameTitle, INDEPENDENCE_STEPS } from "@/lib/deniz-derive";
import { GameCover } from "@/components/game/GameCover";
import { Dialog } from "./primitives";

const AREAS = ["Pediatrik", "Nörolojik", "Nöroçeşitlilik & Otizm", "Geriatrik", "İş & Okul"] as const;
const GOALS: ReadonlyArray<{ title: string; games: readonly PlatformGameKey[] }> = [
  { title: "Çalışma Belleği", games: ["memory", "pairs", "logic"] },
  { title: "Seçici Dikkat", games: ["scan", "difference"] },
  { title: "İnce Motor", games: ["route", "pulse"] },
  { title: "Oyun Katılımı", games: ["difference", "pulse"] },
];
const AGE_BANDS = ["0-3", "4-5", "6-8", "9-11", "12-14", "15-18", "18+"] as const;

export interface NewClientDraft {
  displayName: string;
  birthDate: string;
  ageGroup: string;
  area: string;
  primaryGoal: string;
  frequency: string;
  targetDate: string;
  independence: number;
  difficultyLevel: string;
}
const EMPTY: NewClientDraft = { displayName: "", birthDate: "", ageGroup: "6-8", area: "Pediatrik", primaryGoal: "", frequency: "Haftada 2", targetDate: "", independence: 3, difficultyLevel: "Orta" };

export function NewClientFlow({ onClose, onSubmit }: { readonly onClose: () => void; readonly onSubmit: (draft: NewClientDraft) => void }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [d, setD] = useState(EMPTY);
  const set = <K extends keyof NewClientDraft>(k: K, v: NewClientDraft[K]) => setD((c) => ({ ...c, [k]: v }));
  const named = d.displayName.trim().length > 1;
  const goal = GOALS.find((g) => g.title === d.primaryGoal);

  return (
    <Dialog
      title={step === 1 ? "Yeni Danışan" : `${d.displayName.trim()} Neyle Başlasın?`}
      onClose={onClose}
      width={480}
      foot={step === 1 ? (
        <>
          <button type="button" className="btn btn-plain" onClick={onClose}>Vazgeç</button>
          <button type="button" className="btn btn-primary" disabled={!named} onClick={() => setStep(2)}>Oyun Seç</button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-plain" onClick={() => setStep(1)}>Geri</button>
          <button type="button" className="btn btn-primary" disabled={!goal} onClick={() => onSubmit({ ...d, displayName: d.displayName.trim() })}>Danışanı Ekle</button>
        </>
      )}
    >
      {step === 1 ? (
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (named) setStep(2); }}>
          <label><span className="label">Ad Soyad</span><input autoFocus className="input" value={d.displayName} onChange={(e) => set("displayName", e.target.value)} placeholder="Poyraz Aydın" autoComplete="off" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="label">Yaş Grubu</span><select className="select" value={d.ageGroup} onChange={(e) => set("ageGroup", e.target.value)}>{AGE_BANDS.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
            <label><span className="label">Doğum Tarihi</span><input type="date" className="input" value={d.birthDate} onChange={(e) => set("birthDate", e.target.value)} /></label>
          </div>
          <label><span className="label">Uygulama Alanı</span><select className="select" value={d.area} onChange={(e) => set("area", e.target.value)}>{AREAS.map((a) => <option key={a} value={a}>{a}</option>)}</select></label>
          <button type="submit" hidden />
        </form>
      ) : (
        <div className="grid gap-5">
          <div role="radiogroup" aria-label="Birincil hedef" className="picks">
            {GOALS.map((g) => (
              <button key={g.title} type="button" role="radio" aria-checked={g === goal} onClick={() => set("primaryGoal", g.title)}>
                <span className="picks-art">{g.games.slice(0, 1).map((k) => <GameCover key={k} game={k} />)}</span>
                <span><strong>{g.title}</strong><small>{g.games.map((k) => gameTitle(k)).join(", ")}</small></span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="label">Bağımsızlık</span><select className="select" value={d.independence} onChange={(e) => set("independence", Number(e.target.value))}>{INDEPENDENCE_STEPS.map((s, i) => <option key={s} value={i + 1}>{i + 1}. {s}</option>)}</select></label>
            <label><span className="label">Başlangıç Zorluğu</span><select className="select" value={d.difficultyLevel} onChange={(e) => set("difficultyLevel", e.target.value)}>{["Kolay", "Orta", "Zor"].map((x) => <option key={x}>{x}</option>)}</select></label>
          </div>
        </div>
      )}
    </Dialog>
  );
}
