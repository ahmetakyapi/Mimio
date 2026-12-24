"use client";

/*
 * Masaüstü kabuğu: gri zeminde tek yan menü. Arama ve hesap da burada durur;
 * üst çubuk yok, ekranın bütün yüksekliği içeriğe kalır.
 */

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  ChevronsUpDown,
  Contrast,
  Gamepad2,
  Home,
  LogOut,
  Moon,
  NotebookPen,
  Search,
  Settings,
  Sun,
  UserRound,
  Users,
} from "lucide-react";
import type { AppView } from "@/lib/platform-data";
import { BrandLockup } from "@/components/brand/BlockMark";
import { Avatar, SegmentedControl } from "./primitives";

type Item = { view: AppView; label: string; icon: typeof Home; match?: readonly AppView[] };

/* Üstte her gün açılanlar, altta seans sonrasının işleri. */
export const NAV_DAILY: readonly Item[] = [
  { view: "dashboard", label: "Bugün", icon: Home },
  { view: "clients", label: "Danışanlar", icon: Users, match: ["clients", "client-detail"] },
  { view: "weekly-plan", label: "Haftalık Plan", icon: CalendarDays },
  { view: "games", label: "Oyunlar", icon: Gamepad2 },
];
export const NAV_RECORDS: readonly Item[] = [
  { view: "notes", label: "Seans Notları", icon: NotebookPen },
  { view: "reports", label: "İlerleme Raporu", icon: BarChart3 },
  { view: "therapy-program", label: "Aktiviteler", icon: BookOpen },
  { view: "settings", label: "Ayarlar", icon: Settings },
];

export type ThemeChoice = "light" | "dark" | "high-contrast";

interface Props {
  readonly activeView: AppView;
  readonly onNavigate: (v: AppView) => void;
  readonly onSearch: () => void;
  readonly therapistName: string;
  readonly clinicName: string;
  readonly theme: string;
  readonly onThemeChange: (t: ThemeChoice) => void;
  readonly onEditProfile: () => void;
  readonly onShowAchievements: () => void;
  readonly onLogout: () => void;
}

export function Sidebar({ activeView, onNavigate, onSearch, therapistName, clinicName, theme, onThemeChange, onEditProfile, onShowAchievements, onLogout }: Props) {
  const row = ({ view, label, icon: Icon, match }: Item) => {
    const on = match ? match.includes(activeView) : activeView === view;
    return (
      <button key={view} type="button" className="side-row" aria-current={on ? "page" : undefined} onClick={() => onNavigate(view)}>
        {on && <motion.i layoutId="side-on" className="side-on" transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }} aria-hidden="true" />}
        <Icon size={16} strokeWidth={1.9} />
        <span>{label}</span>
      </button>
    );
  };
  return (
    <nav className="side" aria-label="Ana gezinme">
      <button type="button" className="side-brand" onClick={() => onNavigate("dashboard")} aria-label="Mimio, Bugün ekranına dön"><BrandLockup size={24} /></button>
      <div className="side-nav">
        <button type="button" className="side-row" onClick={onSearch} aria-keyshortcuts="Meta+K Control+K">
          <Search size={16} strokeWidth={1.9} /><span>Ara</span><kbd aria-hidden="true">⌘K</kbd>
        </button>
      </div>
      <div className="side-nav">{NAV_DAILY.map(row)}</div>
      <div className="side-nav">{NAV_RECORDS.map(row)}</div>
      <Account {...{ therapistName, clinicName, theme, onThemeChange, onEditProfile, onShowAchievements, onLogout }} />
    </nav>
  );
}

function Account({ therapistName, clinicName, theme, onThemeChange, onEditProfile, onShowAchievements, onLogout }: Omit<Props, "activeView" | "onNavigate" | "onSearch">) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  const run = (fn: () => void) => () => { setOpen(false); fn(); };
  return (
    <div className="side-foot" ref={box}>
      {open && (
        <div className="pop absolute left-0 right-0 bottom-full mb-1.5 z-40" style={{ "--from": "4px", transformOrigin: "bottom left" } as React.CSSProperties}>
          <div className="flex items-center justify-between gap-2 pl-2.5 pb-1">
            <span className="text-[13px] text-(--color-text-soft)">Tema</span>
            <SegmentedControl
              label="Tema"
              value={theme as ThemeChoice}
              onChange={onThemeChange}
              options={[
                { value: "light", name: "Açık", label: <Sun size={14} /> },
                { value: "dark", name: "Koyu", label: <Moon size={14} /> },
                { value: "high-contrast", name: "Yüksek Kontrast", label: <Contrast size={14} /> },
              ]}
            />
          </div>
          <button type="button" className="pop-item" onClick={run(onEditProfile)}><UserRound size={15} />Profili Düzenle</button>
          <button type="button" className="pop-item" onClick={run(onShowAchievements)}><Award size={15} />Başarımlar</button>
          <div className="pop-sep" />
          <button type="button" className="pop-item" data-danger onClick={run(onLogout)}><LogOut size={15} />Çıkış Yap</button>
        </div>
      )}
      <button type="button" className="side-row side-account" aria-expanded={open} aria-label={`${therapistName}, hesap menüsü`} onClick={() => setOpen((v) => !v)}>
        <Avatar name={therapistName} size={28} />
        <span className="flex-1"><strong>{therapistName}</strong><small>{clinicName}</small></span>
        <ChevronsUpDown size={14} />
      </button>
    </div>
  );
}
