"use client";

/*
 * Seans Notları: solda notların akışı, sağda seçili notun tam hâli. Telefonda
 * iki sütun bir geçişe döner: liste, not, geri.
 */

import { useMemo, useState } from "react";
import { ChevronLeft, Download, Plus, Trash2 } from "lucide-react";
import type { ClientProfile, RecentSessionEntry, SessionNote } from "@/lib/platform-data";
import { gameTitle, shortDate } from "@/lib/deniz-derive";
import { normalizeScore } from "@/lib/game-constants";
import { GameCover } from "@/components/game/GameCover";
import { Avatar, EmptyState, Menu, ScreenHeader } from "./primitives";

const SOAP = [["s", "Sübjektif"], ["o", "Objektif"], ["a", "Değerlendirme"], ["p", "Plan"]] as const;
const RANGES = [["30", "Son 30 Gün"], ["90", "Son 90 Gün"], ["all", "Tüm Zaman"]] as const;

interface Props {
  readonly notes: readonly SessionNote[];
  readonly clients: readonly ClientProfile[];
  readonly sessions: readonly RecentSessionEntry[];
  readonly onNewNote: () => void;
  readonly onExport: () => void;
  readonly onDeleteNote: (noteId: string) => void;
}

export function SessionNotesScreen({ notes, clients, sessions, onNewNote, onExport, onDeleteNote }: Props) {
  const [who, setWho] = useState("all");
  const [range, setRange] = useState<string>("90");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  const nameOf = (id: string) => clients.find((c) => c.id === id)?.displayName ?? "Danışan";
  /* Notun yazıldığı günün seansı: oyunu ve skoru buradan gelir. */
  const sessionOf = (n: SessionNote) => sessions.find((s) => s.clientId === n.clientId && s.playedAt.slice(0, 10) === n.date.slice(0, 10));

  const rows = useMemo(() => {
    const cut = range === "all" ? 0 : Date.now() - Number(range) * 86400000;
    return notes
      .filter((n) => (who === "all" || n.clientId === who) && new Date(n.createdAt).getTime() >= cut)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [notes, who, range]);
  const note = rows.find((n) => n.id === selectedId) ?? rows[0];
  const played = note && sessionOf(note);

  return (
    <>
      <div className={reading ? "max-lg:hidden" : ""}>
        <ScreenHeader
          title="Seans Notları"
          actions={
            <>
              {notes.length > 0 && <Menu items={[{ label: "CSV Olarak İndir", icon: <Download size={15} />, onSelect: onExport }]} />}
              <button type="button" className="btn btn-primary" onClick={onNewNote}><Plus size={16} />Yeni Not</button>
            </>
          }
        />
        {notes.length > 0 && (
          <div className="toolbar">
            <select className="select" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Danışan">
              <option value="all">Tüm Danışanlar</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
            </select>
            <select className="select" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Dönem">
              {RANGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
        )}
      </div>

      {!note ? (
        <EmptyState title={notes.length ? "Bu Aralıkta Not Yok" : "Henüz Not Yok"}>
          {notes.length ? "Dönemi genişletmeyi ya da başka bir danışan seçmeyi dene." : "Seans bitince yazdığın not burada birikir."}
        </EmptyState>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] items-start">
          <ul className={`rows ${reading ? "max-lg:hidden" : ""}`}>
            {rows.map((n) => (
              <li key={n.id}>
                <button type="button" className="row note-row" data-on={n.id === note.id || undefined} onClick={() => { setSelectedId(n.id); setReading(true); document.querySelector(".paper")?.scrollTo({ top: 0 }); }}>
                  <Avatar name={nameOf(n.clientId)} size={34} />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-baseline justify-between gap-3"><strong className="clip">{nameOf(n.clientId)}</strong><span className="num hint shrink-0">{shortDate(new Date(n.createdAt))}</span></span>
                    <span className="hint line-clamp-2 mt-0.5">{n.content || "Boş not"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <article className={`lg:sticky lg:top-10 min-w-0 ${reading ? "" : "max-lg:hidden"}`}>
            <button type="button" className="btn btn-plain -ml-2.5 mb-2 lg:hidden!" onClick={() => setReading(false)}><ChevronLeft size={16} />Notlar</button>
            <div key={note.id} className="swap">
            {played && <div className="note-art"><GameCover game={played.gameKey} /></div>}
            <header className="flex items-start gap-4 pb-6">
              <div className="flex-1 min-w-0">
                <h2 className="m-0 text-[22px] leading-tight text-(--color-text-strong)">{nameOf(note.clientId)}</h2>
                <p className="hint text-[14px] mt-1">
                  {new Date(note.createdAt).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" })}
                  {played && <>, {gameTitle(played.gameKey)} <span className="num strong">{Math.round(normalizeScore(played.gameKey, played.score) * 100)}</span></>}
                </p>
              </div>
              <button type="button" className="btn btn-icon" onClick={() => onDeleteNote(note.id)} aria-label="Notu sil"><Trash2 size={16} /></button>
            </header>
            {note.soapContent ? (
              <dl className="soap">
                {SOAP.map(([k, label]) => <div key={k}><dt>{label}</dt><dd data-empty={!note.soapContent?.[k] || undefined}>{note.soapContent?.[k] || "Yazılmadı"}</dd></div>)}
              </dl>
            ) : <p className="m-0 max-w-[38rem] text-[15px] leading-[1.65] text-(--color-text-strong) whitespace-pre-line">{note.content || "Boş not"}</p>}
            </div>
          </article>
        </div>
      )}
    </>
  );
}
