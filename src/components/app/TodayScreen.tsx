"use client";

/*
 * Bugün: "şimdi ne yapıyorum?" sorusunun ekranı.
 *
 * Tek büyük yüzey sıradaki seans, ekrandaki tek dolu düğme orada. Altında iki
 * sade liste: günün akışı ve yalnız istisnalar. Grafik ve toplamlar kendi
 * ekranlarında durur; burada tekrar edilmez.
 */

import { CalendarPlus, Check, ChevronRight, Play, Plus } from "lucide-react";
import { GameCover } from "@/components/game/GameCover";
import type { AppView, ClientProfile, PlatformGameKey, RecentSessionEntry, WeeklyPlan } from "@/lib/platform-data";
import {
  buildAgenda,
  buildInsights,
  DAY_KEYS,
  gameKicker,
  gameTitle,
  greeting,
  isoDate,
  splitEmphasis,
  startOfWeek,
  type AgendaItem,
} from "@/lib/deniz-derive";
import { GameBadge } from "@/components/game/GameBadge";
import { WeekBlocks } from "./WeekBlocks";
import { Avatar, ScreenHeader, Section } from "./primitives";

interface Props {
  readonly now: Date;
  readonly therapistFirstName: string;
  readonly clients: readonly ClientProfile[];
  readonly sessions: readonly RecentSessionEntry[];
  readonly plans: readonly WeeklyPlan[];
  /** Ayarlar'da "Plato Uyarısı" kapalıysa plato önerileri gösterilmez. */
  readonly plateauAlert: boolean;
  readonly onAddClient: () => void;
  readonly onNavigate: (v: AppView) => void;
  readonly onStartSession: (clientId: string, gameKey: PlatformGameKey) => void;
  readonly onOpenClient: (clientId: string) => void;
}

export function TodayScreen({ now, therapistFirstName, clients, sessions, plans, plateauAlert, onAddClient, onNavigate, onStartSession, onOpenClient }: Props) {
  const agenda = buildAgenda(now, plans, sessions, clients);
  const next = agenda.find((a) => a.status === "next");
  const alerts = buildInsights(clients, sessions).filter((i) => plateauAlert || i.label !== "Plato")
    /* Danışan başına bir satır: aynı ad listede iki kez geçmesin. */
    .filter((i, n, all) => all.findIndex((x) => x.text.split("**")[1] === i.text.split("**")[1]) === n)
    .slice(0, 3);

  const weekStart = startOfWeek(now);
  const weekIso = isoDate(weekStart);
  const planned = plans.filter((p) => p.weekStartDate.slice(0, 10) === weekIso).reduce((n, p) => n + DAY_KEYS.reduce((k, d) => k + (p.days[d]?.length ?? 0), 0), 0);
  const done = sessions.filter((s) => new Date(s.playedAt) >= weekStart).length;
  const date = now.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      <ScreenHeader
        title={`${greeting(now)}, ${therapistFirstName}`}
        sub={<>{date}{(done > 0 || planned > 0) && <>. Bu hafta <span className="num">{done}</span> seans yapıldı{planned > done && <>, <span className="num">{planned}</span> planlı</>}.</>}</>}
      />
      <Stage first={clients.length === 0} onAddClient={onAddClient} next={next} anyDone={agenda.some((a) => a.status === "done")} onStart={onStartSession} onOpenClient={onOpenClient} onNavigate={onNavigate} />

      {clients.length > 0 && <WeekBlocks now={now} plans={plans} sessions={sessions} clients={clients} onOpen={() => onNavigate("weekly-plan")} />}

      {clients.length > 0 && <div className="grid gap-x-14 gap-y-9 mt-9 lg:mt-11 lg:grid-cols-[1.35fr_1fr]">
        <Section
          title="Günün Akışı"
          action={<button type="button" className="btn btn-plain -mr-2.5" onClick={() => onNavigate("weekly-plan")}>Haftayı Gör</button>}
        >
          {agenda.length === 0 ? (
            <p className="hint">Bugüne planlanmış seans yok.</p>
          ) : (
            <ul className="rows">
              {agenda.map((a) => (
                <li key={a.key} className="row" data-click>
                  <button type="button" className="row-hit" onClick={() => onOpenClient(a.clientId)} aria-label={`${a.clientName} dosyasını aç`} />
                  <span className="num w-11 shrink-0 text-[13.5px]" style={{ color: a.status === "done" ? "var(--color-text-muted)" : "var(--color-text-strong)" }}>{a.time ?? "Saatsiz"}</span>
                  <GameBadge game={a.gameKey} />
                  <span className="row-main">
                    <strong>{a.clientName}</strong>
                    <small>{gameTitle(a.gameKey)}</small>
                  </span>
                  {a.status === "done" ? (
                    <span className="inline-flex items-center gap-2 text-(--color-text-soft)">
                      {a.score !== null && <span className="num">{a.score}</span>}
                      <Check size={16} strokeWidth={2.4} style={{ color: "var(--color-accent-green)" }} aria-label="Tamamlandı" />
                    </span>
                  ) : (
                    <button type="button" className="btn btn-icon row-act" onClick={() => onStartSession(a.clientId, a.gameKey)} aria-label={`${a.clientName} seansını başlat`}>
                      <Play size={15} fill="currentColor" strokeWidth={0} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Dikkat İsteyenler">
          {alerts.length === 0 ? (
            <p className="hint">Şimdilik dikkat çeken bir şey yok.</p>
          ) : (
            <ul className="rows">
              {alerts.map((a) => {
                const client = clients.find((c) => a.id.endsWith(c.id));
                return (
                  <li key={a.id}>
                    <button type="button" className="row" onClick={() => (client ? onOpenClient(client.id) : onNavigate("weekly-plan"))}>
                      {client && <Avatar name={client.displayName} size={34} />}
                      <span className="flex-1 min-w-0 leading-[1.5]">
                        {splitEmphasis(a.text).map((p, i) => (p.strong ? <strong key={i}>{p.text}</strong> : <span key={i}>{p.text}</span>))}
                      </span>
                      <ChevronRight size={16} className="shrink-0 text-(--color-text-disabled)" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
      </div>}
    </>
  );
}

/* ── Sıradaki seans ── oyunun sahnesi ve tek karar. */
function Stage({ first, onAddClient, next, anyDone, onStart, onOpenClient, onNavigate }: {
  readonly first: boolean;
  readonly onAddClient: () => void;
  readonly next: AgendaItem | undefined;
  readonly anyDone: boolean;
  readonly onStart: (clientId: string, gameKey: PlatformGameKey) => void;
  readonly onOpenClient: (clientId: string) => void;
  readonly onNavigate: (v: AppView) => void;
}) {
  return (
    <section className="grid sm:grid-cols-[1.1fr_1fr] rounded-[18px] overflow-hidden bg-(--color-surface)" aria-label="Sıradaki seans">
      <GameCover game={next?.gameKey ?? "memory"} className="max-sm:h-[200px] sm:min-h-[280px]" />
      <div className="flex flex-col justify-center px-6 py-7 lg:px-10">
        {next ? (
          <>
            <p className="hint">Sıradaki seans{next.time && <>, <span className="num">{next.time}</span></>}</p>
            <h2 className="m-0 mt-1.5 text-[28px] lg:text-[34px] leading-[1.1] text-(--color-text-strong)">{next.clientName}</h2>
            <p className="m-0 mt-2.5 text-[15px] leading-[1.5]">{gameTitle(next.gameKey)}, {(next.goal || gameKicker(next.gameKey)).toLocaleLowerCase("tr-TR")}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-6">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => onStart(next.clientId, next.gameKey)}><Play size={15} fill="currentColor" strokeWidth={0} />Seansı Başlat</button>
              <button type="button" className="btn btn-plain btn-lg" onClick={() => onOpenClient(next.clientId)}>Dosyayı Aç</button>
            </div>
          </>
        ) : first ? (
          <>
            <h2 className="m-0 text-[28px] lg:text-[34px] leading-[1.1] text-(--color-text-strong)">İlk Danışanını Ekle</h2>
            <p className="m-0 mt-2.5 text-[15px] leading-[1.5]">Adını ve hedefini yaz, ona uyan oyunlarla başlayalım.</p>
            <div className="mt-6"><button type="button" className="btn btn-primary btn-lg" onClick={onAddClient}><Plus size={16} />Danışan Ekle</button></div>
          </>
        ) : (
          <>
            <h2 className="m-0 text-[28px] lg:text-[34px] leading-[1.1] text-(--color-text-strong)">{anyDone ? "Bugünlük Bu Kadar" : "Bugün Boş"}</h2>
            <p className="m-0 mt-2.5 text-[15px] leading-[1.5]">{anyDone ? "Planlı seansların hepsi kaydedildi." : "Bir oyun seçip hemen başlayabilir ya da haftanı planlayabilirsin."}</p>
            <div className="flex flex-wrap items-center gap-1.5 mt-6">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => onNavigate("weekly-plan")}><CalendarPlus size={16} />Haftayı Planla</button>
              <button type="button" className="btn btn-plain btn-lg" onClick={() => onNavigate("games")}>Oyun Seç</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
