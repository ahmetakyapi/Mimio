"use client";

/*
 * Danışanlar: karşılaştırmak için hizalı satırlar. Satırın tamamı danışanı
 * açar; seansı başlatan düğme üzerine gelince (telefonda hep) görünür.
 */

import { useMemo, useState } from "react";
import { Download, GitCompareArrows, Play, Plus } from "lucide-react";
import type { ClientProfile, PlatformGameKey, RecentSessionEntry, WeeklyPlan } from "@/lib/platform-data";
import { DAY_KEYS, DAY_LABELS, dayKeyOf, isoDate, metricsFor, relativeDay, startOfWeek, titleTR } from "@/lib/deniz-derive";
import { Avatar, EmptyState, Menu, ScreenHeader, SearchField, Sparkline } from "./primitives";

type SortKey = "recent" | "name" | "score";
const SORTS: ReadonlyArray<{ key: SortKey; label: string }> = [
  { key: "recent", label: "Son Seansa Göre" },
  { key: "name", label: "Ada Göre" },
  { key: "score", label: "Skora Göre" },
];

interface Props {
  readonly now: Date;
  readonly clients: readonly ClientProfile[];
  readonly sessions: readonly RecentSessionEntry[];
  readonly plans: readonly WeeklyPlan[];
  readonly search: string;
  readonly onSearchChange: (v: string) => void;
  readonly onOpenClient: (clientId: string) => void;
  readonly onStartSession: (clientId: string, gameKey?: PlatformGameKey) => void;
  readonly onAddClient: () => void;
  readonly onExport: () => void;
  readonly onCompare: () => void;
}

export function ClientsScreen({ now, clients, sessions, plans, search, onSearchChange, onOpenClient, onStartSession, onAddClient, onExport, onCompare }: Props) {
  const [tag, setTag] = useState("all");
  const [sort, setSort] = useState<SortKey>("recent");

  const metrics = useMemo(() => clients.map((c) => metricsFor(c, sessions)), [clients, sessions]);
  /* Filtre, profillerde gerçekten geçen etiketlerden doğar. */
  const tags = useMemo(() => Array.from(new Set(clients.flatMap((c) => c.tags ?? []))).sort((a, b) => a.localeCompare(b, "tr")), [clients]);

  const rows = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr-TR");
    return metrics
      .filter((m) => (tag === "all" || (m.client.tags ?? []).includes(tag)) && (!q || `${m.client.displayName} ${m.client.primaryGoal ?? ""}`.toLocaleLowerCase("tr-TR").includes(q)))
      .sort((a, b) =>
        sort === "name" ? a.client.displayName.localeCompare(b.client.displayName, "tr")
          : sort === "score" ? (b.averageScore ?? -1) - (a.averageScore ?? -1)
            : (b.lastPlayedAt?.getTime() ?? 0) - (a.lastPlayedAt?.getTime() ?? 0));
  }, [metrics, tag, sort, search]);

  /* Bu haftanın planından her danışanın sıradaki seansı. */
  const upcoming = useMemo(() => {
    const week = isoDate(startOfWeek(now));
    const today = DAY_KEYS.indexOf(dayKeyOf(now));
    const clock = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
    const map = new Map<string, string>();
    for (const p of plans) {
      if (p.weekStartDate.slice(0, 10) !== week) continue;
      for (let i = today; i < 7 && !map.has(p.clientId); i += 1) {
        const e = (p.days?.[DAY_KEYS[i]] ?? []).find((x) => !x.completed && (i > today || !x.time || x.time >= clock));
        if (e) map.set(p.clientId, `${i === today ? "Bugün" : i === today + 1 ? "Yarın" : DAY_LABELS[DAY_KEYS[i]]}${e.time ? ` ${e.time}` : ""}`);
      }
    }
    return map;
  }, [plans, now]);

  return (
    <>
      <ScreenHeader
        title="Danışanlar"
        actions={
          <>
            {clients.length > 0 && (
              <Menu items={[
                { label: "Karşılaştır", icon: <GitCompareArrows size={15} />, onSelect: onCompare, disabled: clients.length < 2 },
                { label: "CSV Olarak İndir", icon: <Download size={15} />, onSelect: onExport },
              ]} />
            )}
            <button type="button" className="btn btn-primary" onClick={onAddClient}><Plus size={16} />Yeni Danışan</button>
          </>
        }
      />

      {clients.length === 0 ? (
        <EmptyState title="Henüz Danışan Yok">İlk danışanını ekle, ardından oyunla değerlendirmeye başla.</EmptyState>
      ) : (
        <>
          <div className="toolbar">
            <SearchField value={search} onChange={onSearchChange} placeholder="Ad ya da hedef ara" label="Danışan ara" />
            {tags.length > 1 && (
              <select className="select" value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Etikete göre süz">
                <option value="all">Tüm Etiketler</option>
                {tags.map((t) => <option key={t} value={t}>{titleTR(t)}</option>)}
              </select>
            )}
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sıralama">
              {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>

          <div className="cols cols-head" aria-hidden="true">
            <span>Danışan</span><span>Hedef</span><span>Son Seans</span><span>Ortalama</span><span>Sıradaki</span><span />
          </div>
          <ul className="rows">
            {rows.map((m) => {
              const c = m.client;
              return (
                <li key={c.id} className="row cols" data-click>
                  <button type="button" className="row-hit" onClick={() => onOpenClient(c.id)} aria-label={`${c.displayName} dosyasını aç`} />
                  <span className="flex items-center gap-3 min-w-0">
                    <Avatar name={c.displayName} size={34} />
                    <span className="row-main"><strong>{c.displayName}</strong><small>{c.ageGroup ? `${c.ageGroup} yaş` : "Yaş girilmedi"}<span className="lg:hidden">, {upcoming.get(c.id)?.toLocaleLowerCase("tr-TR") ?? relativeDay(m.lastPlayedAt)}</span></small></span>
                  </span>
                  <span className="clip max-lg:hidden">{c.primaryGoal || "Belirlenmedi"}</span>
                  <span className="clip max-lg:hidden text-(--color-text-soft)">{titleTR(relativeDay(m.lastPlayedAt))}</span>
                  <span className="flex items-center gap-3">
                    <span className="num strong w-6 max-lg:text-right">{m.averageScore ?? ""}</span>
                    <span className="max-lg:hidden"><Sparkline series={m.series} /></span>
                  </span>
                  <span className="num max-lg:hidden">{upcoming.get(c.id) ?? <span className="text-(--color-text-muted)">Plan yok</span>}</span>
                  <button type="button" className="btn btn-icon row-act" onClick={() => onStartSession(c.id)} aria-label={`${c.displayName} için seans başlat`}><Play size={15} fill="currentColor" strokeWidth={0} /></button>
                </li>
              );
            })}
          </ul>
          {rows.length === 0 && (
            <EmptyState title="Eşleşen Danışan Yok" action={<button type="button" className="btn btn-quiet" onClick={() => { onSearchChange(""); setTag("all"); }}>Süzgeci Temizle</button>} />
          )}
        </>
      )}
    </>
  );
}
