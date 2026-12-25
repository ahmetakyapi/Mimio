"use client";

/*
 * İlerleme Raporu: ekranın konusu belgenin kendisi. Dönem ve danışan üstte
 * iki seçim, bölümler bir panelde; aileye giden kâğıtla ekrandaki aynıdır.
 * Belgenin iç kırılması 560px'te: A4 genişliğinde masaüstü düzeni korunur.
 */

import { useMemo, useState } from "react";
import { FileText, ListChecks, Download } from "lucide-react";
import { BlockMark } from "@/components/brand/BlockMark";
import { GrowthCurve } from "@/components/shared/GrowthCurve";
import type { ClientGoal, ClientProfile, PlatformGameKey, RecentSessionEntry } from "@/lib/platform-data";
import { gameTitle, INDEPENDENCE_STEPS, metricsFor } from "@/lib/deniz-derive";
import { normalizeScore } from "@/lib/game-constants";
import { GameBadge } from "@/components/game/GameBadge";
import { Dialog, EmptyState, Menu, MeterBar, ScreenHeader } from "./primitives";

type SectionKey = "summary" | "curve" | "games" | "goals" | "family" | "raw";
const SECTIONS: ReadonlyArray<{ key: SectionKey; label: string }> = [
  { key: "summary", label: "Özet" },
  { key: "curve", label: "Gelişim Eğrisi" },
  { key: "games", label: "Oyunlara Göre" },
  { key: "goals", label: "Hedefler" },
  { key: "family", label: "Aile Önerileri" },
  { key: "raw", label: "Seans Dökümü" },
];
const PERIODS = [["30", "Son 30 Gün"], ["90", "Son 90 Gün"], ["all", "Tüm Zaman"]] as const;
const FAMILY = [
  "Ev programındaki aktiviteyi haftada üç kez, onar dakika uygulayın.",
  "Seanstan sonra çocuğa nasıl geçtiğini sorun.",
  "Yorgunluk belirtisinde süreyi kısaltın, sıklığı koruyun.",
];

interface Props {
  readonly client: ClientProfile | null;
  readonly clients: readonly ClientProfile[];
  readonly onSelectClient: (id: string) => void;
  readonly sessions: readonly RecentSessionEntry[];
  readonly goals: readonly ClientGoal[];
  readonly clinicName: string;
  readonly onExportCsv: () => void;
  readonly onExportPdf: () => void;
  /** Ayarlar'daki "danışan adlarını maskele" tercihi */
  readonly maskNames: boolean;
}

const pct = (s: RecentSessionEntry) => Math.round(normalizeScore(s.gameKey, s.score) * 100);
const long = (d: Date) => d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });

export function ProgressReportScreen({ client, clients, onSelectClient, sessions, goals, clinicName, onExportCsv, onExportPdf, maskNames }: Props) {
  const [period, setPeriod] = useState("90");
  const [enabled, setEnabled] = useState<readonly SectionKey[]>(["summary", "curve", "games", "goals", "family"]);
  const [picking, setPicking] = useState(false);
  const on = (k: SectionKey) => enabled.includes(k);

  const scoped = useMemo(() => {
    const cut = period === "all" ? 0 : Date.now() - Number(period) * 86400000;
    return sessions.filter((s) => s.clientId === client?.id && new Date(s.playedAt).getTime() >= cut).sort((a, b) => a.playedAt.localeCompare(b.playedAt));
  }, [sessions, client, period]);
  const m = client ? metricsFor(client, scoped) : null;
  const first = scoped[0];
  const last = scoped[scoped.length - 1];
  const change = first && last && scoped.length > 1 ? pct(last) - pct(first) : null;

  const perGame = useMemo(() => {
    const by = new Map<PlatformGameKey, number[]>();
    for (const s of scoped) by.set(s.gameKey, [...(by.get(s.gameKey) ?? []), pct(s)]);
    return Array.from(by, ([key, xs]) => {
      const d = xs[xs.length - 1] - xs[0];
      return { key, n: xs.length, avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), trend: xs.length < 3 ? "Yeni" : d > 4 ? "Yükseliyor" : d < -4 ? "Düşüyor" : "Sabit" };
    }).sort((a, b) => b.n - a.n);
  }, [scoped]);

  const name = client ? (maskNames ? client.displayName.trim().split(/\s+/).map((w) => `${w[0]?.toLocaleUpperCase("tr-TR") ?? ""}.`).join(" ") : client.displayName) : "";

  return (
    <>
      <div className="print-hide">
        <ScreenHeader
          title="İlerleme Raporu"
          actions={client && (
            <>
              <Menu items={[
                { label: "Bölümleri Seç", icon: <ListChecks size={15} />, onSelect: () => setPicking(true) },
                { label: "CSV Olarak İndir", icon: <FileText size={15} />, onSelect: onExportCsv },
              ]} />
              <button type="button" className="btn btn-primary" onClick={onExportPdf}><Download size={15} />PDF Kaydet</button>
            </>
          )}
        />
        {clients.length > 0 && (
          <div className="toolbar">
            <select className="select" value={client?.id ?? ""} onChange={(e) => onSelectClient(e.target.value)} aria-label="Danışan">
              {!client && <option value="">Danışan Seç</option>}
              {clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
            <select className="select" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Dönem">
              {PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        )}
      </div>

      {!client || !m ? (
        <EmptyState title="Danışan Seçilmedi">Raporu hazırlamak için önce bir danışan seç.</EmptyState>
      ) : (
        <article className="sheet">
          <header className="sheet-head">
            <div>
              <h2>{name}</h2>
              <p>{first && last ? `${long(new Date(first.playedAt))} - ${long(new Date(last.playedAt))}` : "Bu dönemde seans yok"}</p>
            </div>
            <p className="sheet-clinic"><BlockMark size={18} />{clinicName}</p>
          </header>

          {scoped.length === 0 ? <p className="hint text-[15px]">Seçilen dönemde kayıtlı seans bulunmuyor. Daha uzun bir dönem seçebilirsin.</p> : (
            <>
              {on("summary") && (
                <section>
                  <p className="sheet-lead">
                    Bu dönemde <strong>{scoped.length} seans</strong> yapıldı{m.averageScore !== null && <>, ortalama skor 100 üzerinden <strong>{m.averageScore}</strong></>}.
                    {change !== null && (change === 0 ? " İlk ve son seansın skoru aynı." : <> Son seans, ilk seanstan <strong>{Math.abs(change)} puan {change > 0 ? "yüksek" : "düşük"}</strong>.</>)}
                    {client.supportLevel && <> Bağımsızlık düzeyi <strong>{INDEPENDENCE_STEPS[m.independence - 1].toLocaleLowerCase("tr-TR")}</strong> olarak kaydedildi.</>}
                  </p>
                </section>
              )}
              {on("curve") && scoped.length >= 3 && <section><h3>Gelişim Eğrisi</h3><GrowthCurve sessions={scoped} /></section>}
              {on("games") && (
                <section>
                  <h3>Oyunlara Göre</h3>
                  <table>
                    <thead><tr><th>Oyun</th><th>Seans</th><th>Ortalama</th><th>Eğilim</th></tr></thead>
                    <tbody>{perGame.map((g) => <tr key={g.key}><td><span className="flex items-center gap-3"><GameBadge game={g.key} size={30} />{gameTitle(g.key)}</span></td><td className="num">{g.n}</td><td className="num"><span className="inline-flex items-center gap-2.5"><span className="block w-14 max-sm:hidden"><MeterBar pct={g.avg} /></span>{g.avg}</span></td><td>{g.trend}</td></tr>)}</tbody>
                  </table>
                </section>
              )}
              {on("goals") && goals.length > 0 && (
                <section>
                  <h3>Hedefler</h3>
                  <ul className="list-none m-0 p-0 grid gap-4">
                    {goals.map((g) => (
                      <li key={g.id}>
                        <div className="flex justify-between gap-4 mb-2 text-[14px]"><span>{g.title}</span><span className="num strong">{g.currentValue} / {g.targetValue}</span></div>
                        <MeterBar pct={g.targetValue ? (g.currentValue / g.targetValue) * 100 : 0} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {on("family") && <section><h3>Aileye Öneriler</h3><ul className="sheet-list">{FAMILY.map((t) => <li key={t}>{t}</li>)}</ul></section>}
              {on("raw") && (
                <section>
                  <h3>Seans Dökümü</h3>
                  <table>
                    <thead><tr><th>Oyun</th><th>Tarih</th><th>Ham Puan</th><th>Skor</th></tr></thead>
                    <tbody>{scoped.slice().reverse().slice(0, 30).map((s) => <tr key={s.id}><td>{gameTitle(s.gameKey)}</td><td className="num">{new Date(s.playedAt).toLocaleDateString("tr-TR")}</td><td className="num">{s.score}</td><td className="num">{pct(s)}</td></tr>)}</tbody>
                  </table>
                </section>
              )}
            </>
          )}
          <footer>Hazırlandığı gün: {long(new Date())}</footer>
        </article>
      )}

      {picking && (
        <Dialog title="Rapordaki Bölümler" onClose={() => setPicking(false)} width={380} foot={<button type="button" className="btn btn-primary" onClick={() => setPicking(false)}>Rapora Dön</button>}>
          {SECTIONS.map((s) => (
            <label key={s.key} className="check">
              <input type="checkbox" checked={on(s.key)} onChange={() => setEnabled((cur) => (cur.includes(s.key) ? cur.filter((x) => x !== s.key) : [...cur, s.key]))} />
              {s.label}
            </label>
          ))}
        </Dialog>
      )}
    </>
  );
}
