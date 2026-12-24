"use client";

/*
 * Telefon kabuğu: yalnız alt sekme çubuğu. Dört günlük ekran ve "Daha";
 * arama, kayıtlar ve ayarlar "Daha"nın içinde. Üst çubuk yok, ekranın adı
 * sayfanın kendi başlığında yazar.
 */

import { MoreHorizontal, Search } from "lucide-react";
import type { AppView } from "@/lib/platform-data";
import { NAV_DAILY, NAV_RECORDS } from "./AppChrome";
import { Dialog } from "./primitives";

const SHORT: Partial<Record<AppView, string>> = { clients: "Danışan", "weekly-plan": "Plan" };

export function MobileTabBar({ activeView, onNavigate, onMore }: {
  readonly activeView: AppView;
  readonly onNavigate: (v: AppView) => void;
  readonly onMore: () => void;
}) {
  const more = NAV_RECORDS.some((m) => m.view === activeView);
  return (
    <>
      <div className="notch lg:hidden" aria-hidden="true" />
      <nav className="tabbar" aria-label="Mobil gezinme">
        {NAV_DAILY.map(({ view, label, icon: Icon, match }) => {
          const on = match ? match.includes(activeView) : activeView === view;
          return (
            <button key={view} type="button" aria-current={on ? "page" : undefined} onClick={() => onNavigate(view)}>
              <Icon size={21} strokeWidth={on ? 2.1 : 1.8} />
              {SHORT[view] ?? label}
            </button>
          );
        })}
        <button type="button" aria-current={more ? "page" : undefined} aria-haspopup="dialog" onClick={onMore}>
          <MoreHorizontal size={21} strokeWidth={more ? 2.1 : 1.8} />
          Daha
        </button>
      </nav>
    </>
  );
}

export function MobileMoreSheet({ onNavigate, onSearch, onClose, activeView }: {
  readonly onNavigate: (v: AppView) => void;
  readonly onSearch: () => void;
  readonly onClose: () => void;
  readonly activeView: AppView;
}) {
  return (
    <Dialog title="Daha" onClose={onClose}>
      <ul className="rows">
        <li><button type="button" className="row" onClick={() => { onClose(); onSearch(); }}><Search size={19} className="text-(--color-text-muted)" /><span className="strong">Ara</span></button></li>
        {NAV_RECORDS.map(({ view, label, icon: Icon }) => (
          <li key={view}>
            <button type="button" className="row" data-on={activeView === view || undefined} onClick={() => { onNavigate(view); onClose(); }}>
              <Icon size={19} className="text-(--color-text-muted)" /><span className="strong">{label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
