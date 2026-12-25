"use client";

/*
 * Danışan dosyası: solda değişen (gelişim, seanslar, notlar), sağda
 * değişmeyen (profil, hedefler). Üstte tek dolu düğme: seansı başlat.
 */

import { useMemo, useState } from "react";
import { Archive, CalendarDays, ChevronLeft, FileText, Minus, NotebookPen, Play, Plus, Trash2 } from "lucide-react";
import type { AppView, ClientGoal, ClientProfile, PlatformGameKey, RecentSessionEntry, SessionNote } from "@/lib/platform-data";
import { gameTitle, INDEPENDENCE_STEPS, metricsFor, shortDate, titleTR } from "@/lib/deniz-derive";
import { GAME_SCORE_SCALE, normalizeScore } from "@/lib/game-constants";
import { GrowthCurve } from "@/components/shared/GrowthCurve";
import { GameBadge } from "@/components/game/GameBadge";
import { Avatar, EmptyState, Menu, MeterBar, ScreenHeader, Section, SegmentedControl, Tabs } from "./primitives";

const TARGET = 85;
const pctOf = (s: RecentSessionEntry) => Math.round(normalizeScore(s.gameKey, s.score) * 100);

interface Props {
  readonly client: ClientProfile;
  readonly sessions: readonly RecentSessionEntry[];
  readonly notes: readonly SessionNote[];
  readonly goals: readonly ClientGoal[];
  readonly onBack: () => void;
  readonly onNavigate: (v: AppView) => void;
  readonly onStartSession: (clientId: string, gameKey?: PlatformGameKey) => void;
  readonly onCreateReport: () => void;
  readonly onAddNote: () => void;
  readonly onDeleteNote: (noteId: string) => void;
  readonly onAddGoal: () => void;
  readonly onUpdateGoal: (goalId: string, currentValue: number) => void;
  readonly onDeleteGoal: (goalId: string) => void;
  readonly onArchive: () => void;
}

export function ClientDetailScreen({ client, sessions, notes, goals, onBack, onNavigate, onStartSession, onCreateReport, onAddNote, onDeleteNote, onAddGoal, onUpdateGoal, onDeleteGoal, onArchive }: Props) {
  const [tab, setTab] = useState<"overview" | "sessions" | "notes">("overview");
  const [range, setRange] = useState<"10" | "90" | "all">("10");
  const m = useMemo(() => metricsFor(client, sessions), [client, sessions]);
  const recent = useMemo(() => m.sessions.slice().reverse(), [m.sessions]);
  const myNotes = notes.filter((n) => n.clientId === client.id);
  const myGoals = goals.filter((g) => g.clientId === client.id);
  const curve = useMemo(() => {
    if (range === "10") return m.sessions.slice(-10);
    if (range === "all") return m.sessions;
    const cut = Date.now() - 90 * 86400000;
    return m.sessions.filter((s) => new Date(s.playedAt).getTime() >= cut);
  }, [m.sessions, range]);

  const facts = [client.ageGroup && `${client.ageGroup} yaş`, client.primaryGoal?.toLocaleLowerCase("tr-TR"), m.sessionCount ? `${m.sessionCount} seans` : "henüz seans yok"].filter(Boolean).join(", ");

  return (
    <>
      <button type="button" className="btn btn-plain -ml-2.5 -mt-2 mb-2 text-(--color-text-soft)" onClick={onBack}><ChevronLeft size={16} />Danışanlar</button>
      <ScreenHeader
        title={<span className="flex items-center gap-3.5"><Avatar name={client.displayName} size={44} className="max-sm:hidden!" />{client.displayName}</span>}
        sub={facts.charAt(0).toLocaleUpperCase("tr-TR") + facts.slice(1)}
        actions={
          <>
            <Menu items={[
              { label: "Not Ekle", icon: <NotebookPen size={15} />, onSelect: onAddNote },
              { label: "Rapor Oluştur", icon: <FileText size={15} />, onSelect: onCreateReport },
              { label: "Haftalık Plana Git", icon: <CalendarDays size={15} />, onSelect: () => onNavigate("weekly-plan") },
              { label: "Danışanı Arşivle", icon: <Archive size={15} />, onSelect: onArchive, danger: true },
            ]} />
            <button type="button" className="btn btn-primary" onClick={() => onStartSession(client.id)}><Play size={14} fill="currentColor" strokeWidth={0} />Seansı Başlat</button>
          </>
        }
      />
      <Tabs
        label="Danışan dosyası"
        value={tab}
        onChange={setTab}
        options={[{ value: "overview", label: "Genel Bakış" }, { value: "sessions", label: "Seanslar" }, { value: "notes", label: "Notlar" }]}
      />

      <div className="grid gap-x-14 gap-y-10 mt-8 lg:grid-cols-[minmax(0,1fr)_272px]">
        <div className="grid gap-10 content-start min-w-0">
          {tab === "overview" && (
            <>
              <Section
                title="Gelişim"
                action={m.sessions.length > 3 && <SegmentedControl label="Dönem" value={range} onChange={setRange} options={[{ value: "10", label: "10 Seans" }, { value: "90", label: "3 Ay" }, { value: "all", label: "Tümü" }]} />}
              >
                <p className="hint mb-4 max-w-[34rem]">{nextStep(m.series, m.averageScore)}</p>
                <GrowthCurve sessions={curve} target={TARGET} height={240} />
              </Section>
              <Section title="Son Seanslar" action={recent.length > 5 && <button type="button" className="btn btn-plain -mr-2.5" onClick={() => setTab("sessions")}>Tümünü Gör</button>}>
                <SessionRows sessions={recent.slice(0, 5)} />
              </Section>
            </>
          )}
          {tab === "sessions" && (
            <>
              {recent.length > 0 && <Section title="Oyunlara Göre"><ByGame sessions={recent} /></Section>}
              <Section title="Bütün Seanslar"><SessionRows sessions={recent} /></Section>
            </>
          )}
          {tab === "notes" && (
            <Section title="Notlar" action={<button type="button" className="btn btn-quiet" onClick={onAddNote}><Plus size={15} />Not Ekle</button>}>
              {myNotes.length === 0 ? (
                <EmptyState title="Henüz Not Yok">Seans sonunda yazdığın notlar burada birikir.</EmptyState>
              ) : (
                <ul className="list-none m-0 p-0 divide-y divide-(--color-line)">
                  {myNotes.map((n) => (
                    <li key={n.id} className="group flex items-start gap-3 py-4">
                      <div className="flex-1 min-w-0">
                        <time className="hint" dateTime={n.createdAt}>{shortDate(new Date(n.createdAt))}</time>
                        <p className="m-0 mt-1 text-[14px] leading-[1.6] whitespace-pre-line">{n.content}</p>
                      </div>
                      <button type="button" className="btn btn-icon lg:opacity-0 group-hover:opacity-100 focus-visible:opacity-100" onClick={() => onDeleteNote(n.id)} aria-label="Notu sil"><Trash2 size={15} /></button>
                    </li>
                  ))}
                </ul>
              )}
            </Section>
          )}
        </div>

        <aside className="grid gap-9 content-start">
          <Section title="Hedefler" action={<button type="button" className="btn btn-icon -mr-2" onClick={onAddGoal} aria-label="Hedef ekle"><Plus size={17} /></button>}>
            {myGoals.length === 0 ? <p className="hint">Hedef ekleyince ilerlemesi burada görünür.</p> : (
              <ul className="list-none m-0 p-0 grid gap-5">
                {myGoals.map((g) => (
                  <li key={g.id} className="goal">
                    <div className="flex items-baseline justify-between gap-3 text-[13.5px]"><span className="strong">{g.title}</span><span className="num hint shrink-0">{g.currentValue} / {g.targetValue}</span></div>
                    <div className="mt-2"><MeterBar pct={g.targetValue ? (g.currentValue / g.targetValue) * 100 : 0} /></div>
                    <div className="goal-act">
                      <button type="button" className="btn btn-icon" disabled={g.currentValue <= 0} onClick={() => onUpdateGoal(g.id, Math.max(0, g.currentValue - 1))} aria-label={`${g.title} ilerlemesini azalt`}><Minus size={14} /></button>
                      <button type="button" className="btn btn-icon" onClick={() => onUpdateGoal(g.id, g.currentValue + 1)} aria-label={`${g.title} ilerlemesini artır`}><Plus size={14} /></button>
                      <button type="button" className="btn btn-icon" onClick={() => onDeleteGoal(g.id)} aria-label={`${g.title} hedefini sil`}><Trash2 size={14} /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Profil">
            <dl className="props">
              {client.birthDate && <div><dt>Doğum</dt><dd className="num">{new Date(client.birthDate).toLocaleDateString("tr-TR")}</dd></div>}
              <div><dt>Bağımsızlık</dt><dd>{m.independence}. basamak, {INDEPENDENCE_STEPS[m.independence - 1].toLocaleLowerCase("tr-TR")}</dd></div>
              <div><dt>Zorluk</dt><dd>{client.difficultyLevel ? titleTR(client.difficultyLevel) : "Oyuna göre"}</dd></div>
              {Boolean(client.tags?.length) && <div><dt>Etiket</dt><dd>{client.tags!.map(titleTR).join(", ")}</dd></div>}
            </dl>
          </Section>
        </aside>
      </div>
    </>
  );
}

function SessionRows({ sessions }: { readonly sessions: readonly RecentSessionEntry[] }) {
  if (!sessions.length) return <p className="hint">Henüz seans kaydı yok.</p>;
  return (
    <ul className="rows">
      {sessions.map((s) => {
        const pct = pctOf(s);
        return (
          <li key={s.id} className="row">
            <GameBadge game={s.gameKey} />
            <span className="row-main"><strong>{gameTitle(s.gameKey)}</strong><small className="num">{shortDate(new Date(s.playedAt))}</small></span>
            <span className="num hint max-sm:hidden">{s.score} {(GAME_SCORE_SCALE[s.gameKey]?.unit ?? "puan").toLocaleLowerCase("tr-TR")}</span>
            <span className="num strong w-9 text-right" style={pct >= TARGET ? { color: "var(--color-accent-green)" } : undefined} title="100 üzerinden skor">{pct}</span>
          </li>
        );
      })}
    </ul>
  );
}

function ByGame({ sessions }: { readonly sessions: readonly RecentSessionEntry[] }) {
  const by = new Map<PlatformGameKey, number[]>();
  for (const s of sessions) by.set(s.gameKey, [...(by.get(s.gameKey) ?? []), pctOf(s)]);
  const rows = Array.from(by, ([key, xs]) => ({ key, n: xs.length, avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) })).sort((a, b) => b.avg - a.avg);
  return (
    <ul className="list-none m-0 p-0 grid gap-1">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[34px_minmax(100px,140px)_1fr_30px] items-center gap-3 min-h-12 text-[14px]">
          <GameBadge game={r.key} />
          <span className="strong clip" title={`${r.n} seans`}>{gameTitle(r.key)}</span>
          <MeterBar pct={r.avg} height={8} />
          <span className="num text-right strong">{r.avg}</span>
        </li>
      ))}
    </ul>
  );
}

/* Tek cümlelik öneri; her kuralı terapist eğriden kendisi doğrulayabilir. */
function nextStep(series: readonly number[], avg: number | null): string {
  if (series.length < 3) return "Öneri için en az üç seans gerekiyor.";
  const last = series.slice(-3);
  if (Math.max(...last) - Math.min(...last) <= 3) return `Skor üç seanstır ${last[2]} civarında. Zorluğu bir kademe artırabilirsin.`;
  if (last[2] > last[0]) return `Son üç seansta ${last[2] - last[0]} puan yükseldi. Aynı zorlukta devam edebilirsin.`;
  if (avg !== null && avg < 60) return "Skorlar hedefin belirgin altında. Zorluğu düşürüp önce başarı hissi vermeyi dene.";
  return "Skorlar dalgalı. Seansın süresi ya da günün saati etkiliyor olabilir.";
}
