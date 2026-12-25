"use client";

/*
 * Oyunlar: bu danışana hangisi uygun? Kartın tamamı oyunu açar. Yedi kart
 * eşittir, ikinci satır ortalanır. Alttaki çubuk danışanın ortalamasıdır.
 */

import { useMemo } from "react";
import { Layers, Play } from "lucide-react";
import type { ClientProfile, PlatformGameKey, RecentSessionEntry } from "@/lib/platform-data";
import { GAME_TABS, normalizeScore } from "@/lib/game-constants";
import { firstName } from "@/lib/deniz-derive";
import { GameCover } from "@/components/game/GameCover";
import { MeterBar, Menu, ScreenHeader } from "./primitives";

interface Props {
  readonly clients: readonly ClientProfile[];
  readonly activeClient: ClientProfile | null;
  readonly onSelectClient: (id: string) => void;
  readonly sessions: readonly RecentSessionEntry[];
  readonly onStart: (gameKey: PlatformGameKey) => void;
  readonly onStartSequence: (keys: readonly PlatformGameKey[]) => void;
  readonly onOpenSetPicker: () => void;
}

export function GameLibraryScreen({ clients, activeClient, onSelectClient, sessions, onStart, onStartSequence, onOpenSetPicker }: Props) {
  /* Oyun başına ortalama, normalize skordan: oyunların ham puan birimleri farklı. */
  const averages = useMemo(() => {
    const by = new Map<string, number[]>();
    for (const s of sessions) {
      if (!activeClient || s.clientId !== activeClient.id) continue;
      by.set(s.gameKey, [...(by.get(s.gameKey) ?? []), normalizeScore(s.gameKey, s.score) * 100]);
    }
    return new Map(Array.from(by, ([k, xs]) => [k, Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)]));
  }, [sessions, activeClient]);

  /* Öneri: danışanın en düşük iki ortalaması. Üç seanstan az veride öneri yok. */
  const suggestion = useMemo(() => {
    if (!activeClient || sessions.filter((s) => s.clientId === activeClient.id).length < 3) return null;
    const two = Array.from(averages).sort((a, b) => a[1] - b[1]).slice(0, 2).map(([k]) => GAME_TABS.find((g) => g.key === k)).filter((g) => g !== undefined);
    return two.length === 2 ? two : null;
  }, [activeClient, averages, sessions]);

  return (
    <>
      <ScreenHeader
        title="Oyunlar"
        sub={activeClient && suggestion
          ? <>{firstName(activeClient.displayName)} için öneri: <span className="strong">{suggestion[0].title}</span>, ardından <span className="strong">{suggestion[1].title}</span>.</>
          : "Danışanı seç, bir oyuna dokun."}
        actions={
          <>
            {clients.length > 0 && (
              <select className="select max-w-[180px]" value={activeClient?.id ?? ""} onChange={(e) => onSelectClient(e.target.value)} aria-label="Danışan">
                {!activeClient && <option value="">Danışan Seç</option>}
                {clients.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
              </select>
            )}
            <span className="sm:hidden">
              <Menu items={[
                { label: "Oyun Seti", icon: <Layers size={15} />, onSelect: onOpenSetPicker },
                ...(suggestion ? [{ label: "Öneriyi Başlat", icon: <Play size={15} />, onSelect: () => onStartSequence(suggestion.map((g) => g.key as PlatformGameKey)) }] : []),
              ]} />
            </span>
            <button type="button" className="btn btn-quiet max-sm:hidden!" onClick={onOpenSetPicker}>Oyun Seti</button>
            {suggestion && <button type="button" className="btn btn-primary max-sm:hidden!" onClick={() => onStartSequence(suggestion.map((g) => g.key as PlatformGameKey))}>Öneriyi Başlat</button>}
          </>
        }
      />
      <ul className="games">
        {GAME_TABS.map((g) => (
          <li key={g.key}>
            <button type="button" className="game-tile" onClick={() => onStart(g.key as PlatformGameKey)}>
              <span className="game-tile-art"><GameCover game={g.key as PlatformGameKey} /></span>
              <span className="game-tile-text">
                <span className="min-w-0"><strong>{g.title}</strong><small>{g.kicker}</small></span>
                {averages.has(g.key) && <span className="num" title="Bu danışanın ortalaması">{averages.get(g.key)}</span>}
              </span>
              {averages.has(g.key) && <span className="block mt-2.5 mx-0.5"><MeterBar pct={averages.get(g.key) ?? 0} /></span>}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
