"use client";

/* ⌘K: danışan, oyun ya da ekran adını yaz, Enter ile git. */

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { AppView, ClientProfile, PlatformGameKey } from "@/lib/platform-data";
import { GAME_TABS } from "@/lib/game-constants";
import { useScrollLock } from "@/hooks/useScrollLock";
import { Portal } from "@/components/ui/Portal";
import { NAV_DAILY, NAV_RECORDS } from "./AppChrome";
import { Avatar } from "./primitives";

interface Hit { readonly id: string; readonly group: string; readonly label: string; readonly note?: string; readonly icon: React.ReactNode; readonly run: () => void }

/* "isik" yazan "Işık"ı da bulsun. */
const fold = (s: string) => s.toLocaleLowerCase("tr-TR").replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function CommandPalette({ clients, onClose, onNavigate, onOpenClient, onOpenGame }: {
  readonly clients: readonly ClientProfile[];
  readonly onClose: () => void;
  readonly onNavigate: (v: AppView) => void;
  readonly onOpenClient: (id: string) => void;
  readonly onOpenGame: (key: PlatformGameKey) => void;
}) {
  useScrollLock(true);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  const hits = useMemo<Hit[]>(() => {
    const needle = fold(q.trim());
    const ok = (s: string) => fold(s).split(/\s+/).some((w) => w.startsWith(needle)) || fold(s).includes(needle);
    const people = clients.filter((c) => ok(c.displayName)).slice(0, needle ? 6 : 4).map((c): Hit => ({
      id: `c-${c.id}`, group: "Danışanlar", label: c.displayName, note: c.ageGroup ?? undefined, icon: <Avatar name={c.displayName} size={24} />, run: () => onOpenClient(c.id),
    }));
    const screens = [...NAV_DAILY, ...NAV_RECORDS].filter((n) => ok(n.label)).map(({ view, label, icon: Icon }): Hit => ({
      id: `s-${view}`, group: "Ekranlar", label, icon: <Icon size={16} />, run: () => onNavigate(view),
    }));
    const games = needle ? GAME_TABS.filter((g) => ok(g.title) || ok(g.kicker)).map((g): Hit => ({
      id: `g-${g.key}`, group: "Oyunlar", label: g.title, note: g.kicker, icon: <i className="block w-2.5 h-2.5 rounded-[3px]" style={{ background: g.accent }} />, run: () => onOpenGame(g.key as PlatformGameKey),
    })) : [];
    return [...people, ...games, ...screens];
  }, [q, clients, onNavigate, onOpenClient, onOpenGame]);

  useEffect(() => setAt(0), [q]);
  useEffect(() => { list.current?.querySelector('[data-on="true"]')?.scrollIntoView({ block: "nearest" }); }, [at]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    return () => before?.focus?.({ preventScroll: true });
  }, []);

  const go = (h?: Hit) => { if (!h) return; onClose(); h.run(); };

  return (
    <Portal>
      <div className="veil" data-center style={{ placeItems: "start center", paddingTop: "min(16vh, 140px)" }} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className="dialog" role="dialog" aria-modal="true" aria-label="Ara" style={{ maxWidth: 560 }}>
          <div className="flex items-center gap-3 px-5 h-[54px] shrink-0" style={{ borderBottom: "1px solid var(--color-line)" }}>
            <Search size={17} className="shrink-0 text-(--color-text-muted)" aria-hidden="true" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Danışan, oyun ya da ekran ara"
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-list"
              aria-activedescendant={hits[at] ? `hit-${hits[at].id}` : undefined}
              aria-label="Ara"
              autoComplete="off"
              className="flex-1 min-w-0 h-full border-none bg-transparent outline-none text-[15px] text-(--color-text-strong) placeholder:text-(--color-text-muted)"
              onKeyDown={(e) => {
                if (e.key === "Escape") onClose();
                else if (e.key === "Tab") e.preventDefault();
                else if (e.key === "Enter") { e.preventDefault(); go(hits[at]); }
                else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  if (hits.length) setAt((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
                }
              }}
            />
          </div>
          <div ref={list} id="palette-list" role="listbox" aria-label="Sonuçlar" className="p-2 overflow-y-auto" style={{ maxHeight: "min(420px, 52vh)" }}>
            {hits.length === 0 && <p className="hint px-3 py-6 text-center">“{q.trim()}” için sonuç yok.</p>}
            {hits.map((h, i) => (
              <div key={h.id}>
                {h.group !== hits[i - 1]?.group && <div className="px-2.5 pt-2.5 pb-1 text-[12.5px] text-(--color-text-muted)">{h.group}</div>}
                <button type="button" id={`hit-${h.id}`} role="option" aria-selected={i === at} tabIndex={-1} data-on={i === at || undefined} className="pop-item" style={{ minHeight: 40 }} onPointerMove={() => setAt(i)} onClick={() => go(h)}>
                  <span className="grid place-items-center w-6 shrink-0 text-(--color-text-muted)">{h.icon}</span>
                  <span className="flex-1 clip">{h.label}</span>
                  {h.note && <span className="hint shrink-0">{h.note}</span>}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Portal>
  );
}
