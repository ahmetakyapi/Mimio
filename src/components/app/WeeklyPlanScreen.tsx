"use client";

/*
 * Haftalık Plan: yedi gün, yedi sütun. Bloğun açık tonu ve simgesi beceri
 * alanını söyler, dağılımın sayıları ızgaranın altında tek
 * satırdadır. Telefonda aynı veri gün gün alt alta akar.
 */

import { useMemo, useState } from "react";
import { ChevronRight, Copy, ListChecks, Plus, X } from "lucide-react";
import type { ClientProfile, DayKey, PlatformGameKey, RecentSessionEntry, WeeklyPlan, WeeklyPlanEntry } from "@/lib/platform-data";
import { GAME_TABS } from "@/lib/game-constants";
import { THERAPY_PROTOCOLS } from "@/lib/therapy-protocols";
import { DAY_KEYS, DAY_LABELS, domainBalance, blockTone, domainTone, gameTitle, isoDate, startOfWeek } from "@/lib/deniz-derive";
import { GameBadge } from "@/components/game/GameBadge";
import { Dialog, Menu, ScreenHeader } from "./primitives";

const DAY_LONG: Record<DayKey, string> = { mon: "Pazartesi", tue: "Salı", wed: "Çarşamba", thu: "Perşembe", fri: "Cuma", sat: "Cumartesi", sun: "Pazar" };

type Add = readonly { day: DayKey; entry: WeeklyPlanEntry }[];
interface Props {
  readonly now: Date;
  readonly clients: readonly ClientProfile[];
  readonly plans: readonly WeeklyPlan[];
  readonly weekCapacity: number;
  readonly onAddEntry: (clientId: string, day: DayKey, entry: WeeklyPlanEntry) => void;
  /** Çok bloklu eklemeler: tek yazım, tek istek. */
  readonly onAddEntries: (clientId: string, items: Add) => void;
  readonly onRemoveEntry: (clientId: string, day: DayKey, index: number) => void;
  readonly onStartSession: (clientId: string, gameKey: PlatformGameKey) => void;
}
interface Block { clientId: string; clientName: string; day: DayKey; index: number; entry: WeeklyPlanEntry }

export function WeeklyPlanScreen({ now, clients, plans, weekCapacity, onAddEntry, onAddEntries, onRemoveEntry, onStartSession }: Props) {
  const [who, setWho] = useState("all");
  const [composer, setComposer] = useState<DayKey | null>(null);
  const [protocols, setProtocols] = useState(false);

  const start = startOfWeek(now);
  const weekStart = isoDate(start);
  const today = DAY_KEYS[(now.getDay() + 6) % 7];
  const dates = DAY_KEYS.map((_, i) => { const d = new Date(start); d.setDate(d.getDate() + i); return d; });

  const all = useMemo(() => {
    const out: Record<DayKey, Block[]> = { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
    for (const plan of plans) {
      if (plan.weekStartDate.slice(0, 10) !== weekStart) continue;
      const clientName = clients.find((c) => c.id === plan.clientId)?.displayName ?? "Danışan";
      for (const day of DAY_KEYS) (plan.days?.[day] ?? []).forEach((entry, index) => out[day].push({ clientId: plan.clientId, clientName, day, index, entry }));
    }
    for (const day of DAY_KEYS) out[day].sort((a, b) => (a.entry.time ?? "99:99").localeCompare(b.entry.time ?? "99:99"));
    return out;
  }, [plans, weekStart, clients]);
  const shown = (day: DayKey) => (who === "all" ? all[day] : all[day].filter((b) => b.clientId === who));
  const flat = DAY_KEYS.flatMap((d) => all[d]);

  /* Boş hafta için şablon: bloğu olan en yakın önceki hafta. Saat, oyun ve
     hedef kopyalanır; tamamlandı işareti taşınmaz. */
  const template = useMemo(() => {
    const prior = plans.filter((p) => p.weekStartDate.slice(0, 10) < weekStart && clients.some((c) => c.id === p.clientId) && DAY_KEYS.some((d) => p.days?.[d]?.length));
    if (!prior.length) return null;
    const latest = prior.map((p) => p.weekStartDate.slice(0, 10)).sort().at(-1);
    const own = prior.filter((p) => p.weekStartDate.slice(0, 10) === latest);
    return { plans: own, count: own.reduce((n, p) => n + DAY_KEYS.reduce((k, d) => k + (p.days?.[d]?.length ?? 0), 0), 0) };
  }, [plans, weekStart, clients]);
  const copyTemplate = () => template?.plans.forEach((p) =>
    onAddEntries(p.clientId, DAY_KEYS.flatMap((day) => (p.days?.[day] ?? []).map((e) => ({ day, entry: { gameKey: e.gameKey, goal: e.goal, ...(e.time ? { time: e.time } : {}) } as WeeklyPlanEntry })))));

  const balance = domainBalance(flat.map((b) => ({ gameKey: b.entry.gameKey }) as RecentSessionEntry));
  const dm = (d: Date) => d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
  const range = dates[0].getMonth() === dates[6].getMonth() ? `${dates[0].getDate()} - ${dm(dates[6])}` : `${dm(dates[0])} - ${dm(dates[6])}`;

  return (
    <>
      <ScreenHeader
        title="Haftalık Plan"
        sub={<>{range}{flat.length > 0 && <>, <span className="num">{flat.length} / {weekCapacity}</span> yer dolu</>}</>}
        actions={
          <>
            {clients.length > 0 && <Menu items={[{ label: "Protokol Uygula", icon: <ListChecks size={15} />, onSelect: () => setProtocols(true) }]} />}
            <button type="button" className={`btn ${flat.length || !template ? "btn-primary" : "btn-quiet"}`} onClick={() => setComposer(today)} disabled={!clients.length}><Plus size={16} />Seans Planla</button>
          </>
        }
      />
            {clients.length > 1 && flat.length > 0 && (
        <div className="toolbar">
              <select className="select" value={who} onChange={(e) => setWho(e.target.value)} aria-label="Danışana göre süz">
                <option value="all">Tüm Danışanlar</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
              </select>
        </div>
      )}

      {flat.length === 0 && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 mb-7 p-5 rounded-[14px] bg-(--color-surface)">
          <p className="hint flex-1 min-w-[220px] text-[14px]">
            <span className="block strong text-[15px]">Bu Hafta Henüz Boş</span>
            {template ? `Son planladığın haftada ${template.count} seans vardı. Aynı düzeni bu haftaya taşıyabilirsin.` : "Bir güne dokunup ilk seansı ekle."}
          </p>
          {template && <button type="button" className="btn btn-primary" onClick={copyTemplate}><Copy size={15} />Düzeni Kopyala</button>}
        </div>
      )}

      <div className="week">
        {DAY_KEYS.map((day, i) => (
          <section key={day} className="day" data-today={day === today || undefined} data-empty={!shown(day).length || undefined} aria-label={DAY_LONG[day]}>
            <h2 className="day-head"><span className="max-lg:hidden">{DAY_LABELS[day]}</span><span className="lg:hidden">{DAY_LONG[day]}</span><b className="num">{dates[i].getDate()}</b></h2>
            <ul>
              {shown(day).map((b) => (
                <li key={`${b.clientId}-${b.index}`} className="slot" data-done={b.entry.completed || undefined} style={{ "--c": blockTone(b.entry.gameKey) } as React.CSSProperties}>
                  <button type="button" className="slot-main" onClick={() => onStartSession(b.clientId, b.entry.gameKey)} aria-label={`${b.clientName}, ${gameTitle(b.entry.gameKey)} seansını başlat`}>
                    <span className="slot-top"><GameBadge game={b.entry.gameKey} size={28} /><span className="num slot-time">{b.entry.time ?? "Saatsiz"}</span></span>
                    <span className="min-w-0"><strong>{b.clientName}</strong><small>{gameTitle(b.entry.gameKey)}</small></span>
                  </button>
                  <button type="button" className="slot-x" onClick={() => onRemoveEntry(b.clientId, b.day, b.index)} aria-label={`${b.clientName}, ${gameTitle(b.entry.gameKey)} seansını plandan kaldır`}><X size={14} /></button>
                </li>
              ))}
            </ul>
            <button type="button" className="day-add" onClick={() => setComposer(day)} disabled={!clients.length} aria-label={`${DAY_LONG[day]} gününe seans ekle`}><Plus size={16} /></button>
          </section>
        ))}
      </div>

      {flat.length > 0 && (
        <p className="hint flex flex-wrap gap-x-5 gap-y-1 mt-6">
          {balance.map((b) => <span key={b.key} className="inline-flex items-center gap-2"><i className="w-2 h-2 rounded-full" style={{ background: domainTone(b.key) }} aria-hidden="true" />{b.label}</span>)}
        </p>
      )}

      {protocols && <ProtocolDialog clients={clients} blocks={all} onClose={() => setProtocols(false)} onAddEntries={onAddEntries} />}
      {composer && <Composer day={composer} clients={clients} initialClient={who === "all" ? undefined : who} onClose={() => setComposer(null)} onSubmit={(id, day, entry) => { onAddEntry(id, day, entry); setComposer(null); }} />}
    </>
  );
}

/* ── Protokol ──
   Önce protokol, sonra danışan ve hafta seçilir. Var olan seansların üzerine
   yazılmaz: yalnız o danışanın boş günlerine eklenir. */
function ProtocolDialog({ clients, blocks, onClose, onAddEntries }: {
  readonly clients: readonly ClientProfile[];
  readonly blocks: Record<DayKey, Block[]>;
  readonly onClose: () => void;
  readonly onAddEntries: (clientId: string, items: Add) => void;
}) {
  const [id, setId] = useState<string | null>(null);
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [weekNo, setWeekNo] = useState(1);
  const protocol = THERAPY_PROTOCOLS.find((p) => p.id === id);

  if (!protocol) {
    return (
      <Dialog title="Protokol Uygula" onClose={onClose} width={520}>
        <ul className="rows">
          {THERAPY_PROTOCOLS.map((p) => (
            <li key={p.id}>
              <button type="button" className="row" onClick={() => { setId(p.id); setWeekNo(p.weeks[0]?.week ?? 1); }}>
                <span className="row-main"><strong>{p.name}</strong><small>{p.duration} hafta, {p.frequency.toLocaleLowerCase("tr-TR")}</small></span>
                <ChevronRight size={16} className="text-(--color-text-disabled)" />
              </button>
            </li>
          ))}
        </ul>
      </Dialog>
    );
  }

  const week = protocol.weeks.find((w) => w.week === weekNo) ?? protocol.weeks[0];
  const free = DAY_KEYS.filter((d) => !blocks[d].some((b) => b.clientId === clientId));
  const items = (week?.games ?? []).slice(0, free.length).map((g, i) => ({ day: free[i], entry: { gameKey: g as PlatformGameKey, goal: week.focus, time: `${String(9 + i).padStart(2, "0")}:30` } }));
  const left = (week?.games.length ?? 0) - items.length;

  return (
    <Dialog
      title={protocol.name}
      onClose={onClose}
      width={520}
      foot={
        <>
          <button type="button" className="btn btn-plain" onClick={() => setId(null)}>Geri</button>
          <button type="button" className="btn btn-primary" disabled={!items.length} onClick={() => { onAddEntries(clientId, items); onClose(); }}>{items.length ? `${items.length} Seansı Ekle` : "Boş Gün Yok"}</button>
        </>
      }
    >
      <p className="hint text-[14px] mb-5">{protocol.description}</p>
      <div className="grid sm:grid-cols-2 gap-4">
        <label><span className="label">Danışan</span>
          <select className="select w-full" value={clientId} onChange={(e) => setClientId(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}</select>
        </label>
        <label><span className="label">Protokol Haftası</span>
          <select className="select w-full" value={weekNo} onChange={(e) => setWeekNo(Number(e.target.value))}>{protocol.weeks.map((w) => <option key={w.week} value={w.week}>{w.week}. Hafta, {w.focus}</option>)}</select>
        </label>
      </div>
      <ul className="rows mt-4">
        {items.map((x) => (
          <li key={x.day} className="row"><span className="w-24 text-(--color-text-soft)">{DAY_LONG[x.day]}</span><strong>{gameTitle(x.entry.gameKey)}</strong></li>
        ))}
      </ul>
      {left > 0 && <p className="hint mt-2">Danışanın yeterli boş günü olmadığı için {left} oyun sığmadı.</p>}
    </Dialog>
  );
}

function Composer({ day, clients, initialClient, onClose, onSubmit }: {
  readonly day: DayKey;
  readonly clients: readonly ClientProfile[];
  readonly initialClient?: string;
  readonly onClose: () => void;
  readonly onSubmit: (clientId: string, day: DayKey, entry: WeeklyPlanEntry) => void;
}) {
  const [clientId, setClientId] = useState(initialClient ?? clients[0]?.id ?? "");
  const [on, setOn] = useState(day);
  const [gameKey, setGameKey] = useState(GAME_TABS[0].key as PlatformGameKey);
  const [time, setTime] = useState("09:30");
  const [goal, setGoal] = useState("");
  return (
    <Dialog
      title="Seans Planla"
      onClose={onClose}
      width={440}
      foot={
        <>
          <button type="button" className="btn btn-plain" onClick={onClose}>Vazgeç</button>
          <button type="button" className="btn btn-primary" disabled={!clientId} onClick={() => onSubmit(clientId, on, { gameKey, goal: goal.trim(), time: time || undefined })}>Plana Ekle</button>
        </>
      }
    >
      <div className="grid gap-4">
        <label><span className="label">Danışan</span><select className="select w-full" value={clientId} onChange={(e) => setClientId(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Gün</span><select className="select w-full" value={on} onChange={(e) => setOn(e.target.value as DayKey)}>{DAY_KEYS.map((d) => <option key={d} value={d}>{DAY_LONG[d]}</option>)}</select></label>
          <label><span className="label">Saat</span><input type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <label><span className="label">Oyun</span><select className="select w-full" value={gameKey} onChange={(e) => setGameKey(e.target.value as PlatformGameKey)}>{GAME_TABS.map((g) => <option key={g.key} value={g.key}>{g.title}, {g.kicker.toLocaleLowerCase("tr-TR")}</option>)}</select></label>
        <label><span className="label">Hedef <span className="text-(--color-text-muted) font-normal">(isteğe bağlı)</span></span><input className="input" value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Örneğin sıralı hatırlama" /></label>
      </div>
    </Dialog>
  );
}
