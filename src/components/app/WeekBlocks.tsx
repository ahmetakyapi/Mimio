"use client";

/*
 * Haftanın blokları: her seans bir blok, her gün bir kule. Dolu blok yapılmış,
 * soluk blok planlı seanstır. Yükseklik günün yoğunluğunu yazısız anlatır;
 * güne dokunmak haftalık planı açar.
 */

import { useMemo, type CSSProperties } from "react";
import type { ClientProfile, RecentSessionEntry, WeeklyPlan } from "@/lib/platform-data";
import { buildAgenda, DAY_KEYS, DAY_LABELS, blockTone, startOfWeek } from "@/lib/deniz-derive";

export function WeekBlocks({ now, plans, sessions, clients, onOpen }: {
  readonly now: Date;
  readonly plans: readonly WeeklyPlan[];
  readonly sessions: readonly RecentSessionEntry[];
  readonly clients: readonly ClientProfile[];
  readonly onOpen: () => void;
}) {
  const days = useMemo(() => {
    const start = startOfWeek(now);
    return DAY_KEYS.map((key, i) => {
      const date = new Date(start);
      date.setDate(date.getDate() + i);
      const items = buildAgenda(date, plans, sessions, clients);
      /* Yapılanlar kulenin altında durur. */
      return { key, date, items: [...items].sort((a, b) => Number(b.status === "done") - Number(a.status === "done")), today: date.toDateString() === now.toDateString() };
    });
  }, [now, plans, sessions, clients]);
  if (days.every((d) => !d.items.length)) return null;

  return (
    <section className="wk" aria-label="Haftanın blokları">
      {days.map((d, i) => {
        const done = d.items.filter((x) => x.status === "done").length;
        return (
          <button key={d.key} type="button" className="wk-day" data-today={d.today || undefined} onClick={onOpen} style={{ "--d": i } as CSSProperties}
            aria-label={`${d.date.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long" })}: ${done} seans yapıldı, ${d.items.length - done} planlı`}>
            <span className="wk-stack">
              {d.items.slice(0, 6).map((x, n) => <i key={x.key} data-done={x.status === "done" || undefined} style={{ "--c": blockTone(x.gameKey), "--i": n } as CSSProperties} />)}
            </span>
            <span className="wk-label">{DAY_LABELS[d.key]}<b className="num">{d.date.getDate()}</b></span>
          </button>
        );
      })}
    </section>
  );
}
