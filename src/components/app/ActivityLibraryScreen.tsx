"use client";

/*
 * Aktiviteler: solda sade bir liste, sağda seçilenin nasıl uygulandığı.
 * Kaynak, malzeme ve eşleşen oyunlar yalnız ayrıntıda durur. Telefonda
 * ayrıntı bir panelde açılır.
 */

import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { GAME_THERAPY_MAPPINGS, THERAPY_DOMAINS, type TherapyActivity, type TherapyDomainKey } from "@/lib/therapy-program-data";
import { gameTitle, titleTR } from "@/lib/deniz-derive";
import type { PlatformGameKey } from "@/lib/platform-data";
import { GameCover } from "@/components/game/GameCover";
import { GameBadge } from "@/components/game/GameBadge";
import { Dialog, EmptyState, ScreenHeader, SearchField } from "./primitives";

const gamesOf = (domain: TherapyDomainKey) => GAME_THERAPY_MAPPINGS.filter((g) => g.suitableDomains.includes(domain)).slice(0, 3).map((g) => g.gameKey as PlatformGameKey);
/* Aynı alandaki satırlar tek kapağa yığılmasın: aktivite, alanın oyunlarından birini alır. */
const faceOf = (a: Row) => { const g = gamesOf(a.domainKey); return g[Array.from(a.id).reduce((n, ch) => n + ch.charCodeAt(0), 0) % Math.max(1, g.length)] ?? "memory"; };
type Row = TherapyActivity & { readonly domainKey: TherapyDomainKey };
const ALL: readonly Row[] = THERAPY_DOMAINS.flatMap((d) => d.activities.map((a) => ({ ...a, domainKey: d.key })));

export function ActivityLibraryScreen({ onAddToPlan }: { readonly onAddToPlan: (activity: TherapyActivity) => void }) {
  const [q, setQ] = useState("");
  const [domain, setDomain] = useState("all");
  const [need, setNeed] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheet, setSheet] = useState(false);

  const rows = useMemo(() => {
    const s = q.trim().toLocaleLowerCase("tr-TR");
    return ALL.filter((a) =>
      (domain === "all" || a.domainKey === domain) &&
      (need === "all" || (need === "home" ? a.homeExercise : a.materials.length === 0)) &&
      (!s || `${a.label} ${a.subSkill}`.toLocaleLowerCase("tr-TR").includes(s)));
  }, [q, domain, need]);
  const selected = rows.find((a) => a.id === selectedId) ?? rows[0];

  return (
    <>
      <ScreenHeader title="Aktiviteler" sub="Oyun dışında, seansta ve evde uygulanacak çalışmalar." />
      <div className="toolbar">
        <SearchField value={q} onChange={setQ} placeholder="Aktivite ya da beceri ara" label="Aktivite ara" />
        <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Uygulama alanı">
          <option value="all">Tüm Alanlar</option>
          {THERAPY_DOMAINS.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
        </select>
        <select className="select" value={need} onChange={(e) => setNeed(e.target.value)} aria-label="Koşul">
          <option value="all">Her Ortam</option>
          <option value="home">Evde Uygulanabilir</option>
          <option value="free">Malzemesiz</option>
        </select>
      </div>

      {!selected ? (
        <EmptyState title="Eşleşen Aktivite Yok" action={<button type="button" className="btn btn-quiet" onClick={() => { setQ(""); setDomain("all"); setNeed("all"); }}>Süzgeci Temizle</button>} />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-14 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          <ul className="rows">
            {rows.map((a) => (
              <li key={a.id}>
                <button type="button" className="row" data-on={a.id === selected.id || undefined} onClick={() => { setSelectedId(a.id); if (window.innerWidth < 1024) setSheet(true); }}>
                  <GameBadge game={faceOf(a)} />
                  <span className="row-main"><strong>{titleTR(a.label)}</strong><small>{a.subSkill}</small></span>
                  <span className="num hint">{a.sessionMinutes} dk</span>
                </button>
              </li>
            ))}
          </ul>
          <aside key={selected.id} className="max-lg:hidden sticky top-10 swap">
            <div className="note-art"><GameCover game={faceOf(selected)} /></div>
            <h2 className="m-0 mb-3 text-[20px] leading-tight text-(--color-text-strong)">{titleTR(selected.label)}</h2>
            <Detail a={selected} />
            <button type="button" className="btn btn-primary mt-6" onClick={() => onAddToPlan(selected)}><Plus size={16} />Plana Ekle</button>
          </aside>
        </div>
      )}
      {sheet && selected && (
        <Dialog title={titleTR(selected.label)} onClose={() => setSheet(false)} foot={<button type="button" className="btn btn-primary" onClick={() => { setSheet(false); onAddToPlan(selected); }}><Plus size={16} />Plana Ekle</button>}>
          <Detail a={selected} />
        </Dialog>
      )}
    </>
  );
}

function Detail({ a }: { readonly a: Row }) {
  const games = gamesOf(a.domainKey).map(gameTitle);
  return (
    <>
      <p className="m-0 text-[14.5px] leading-[1.6]">{a.description}</p>
      {Boolean(a.therapistTips?.length) && (
        <ol className="list-decimal m-0 mt-5 p-0 pl-5 grid gap-2 text-[14px] leading-[1.55] marker:text-(--color-text-muted)">{a.therapistTips!.map((t) => <li key={t}>{t}</li>)}</ol>
      )}
      <dl className="props mt-5">
        <div><dt>Süre</dt><dd>{a.sessionMinutes} dakika{a.homeExercise ? ", evde de olur" : ""}</dd></div>
        <div><dt>Malzeme</dt><dd>{a.materials.length ? a.materials.join(", ") : "Gerekmiyor"}</dd></div>
        {games.length > 0 && <div><dt>Eşlik Eden Oyun</dt><dd>{games.join(", ")}</dd></div>}
        {a.evidenceBase && <div><dt>Kaynak</dt><dd>{a.evidenceBase}</dd></div>}
      </dl>
    </>
  );
}
