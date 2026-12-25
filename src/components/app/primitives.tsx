"use client";

/*
 * Uygulama ekranlarının ortak parçaları. Görünüm `src/app/ui.css`te yaşar;
 * burada yalnız yapı ve davranış var. Yeni bir ekran bu parçalarla kurulur:
 * başlık, bölüm, satır, tek dolu düğme.
 */

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { MoreHorizontal, Search, X } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { Portal } from "@/components/ui/Portal";

const SLIDE = { duration: 0.42, ease: [0.22, 1, 0.36, 1] } as const;

/* ── Ekran başlığı ── */
export function ScreenHeader({ title, sub, actions }: {
  readonly title: ReactNode;
  readonly sub?: ReactNode;
  readonly actions?: ReactNode;
}) {
  return (
    <header className="head">
      <div className="min-w-0">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {actions && <div className="head-actions print-hide">{actions}</div>}
    </header>
  );
}

/* ── Bölüm ── */
export function Section({ title, action, children, className = "" }: {
  readonly title?: ReactNode;
  readonly action?: ReactNode;
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return (
    <section className={`sec ${className}`}>
      {(title || action) && (
        <div className="sec-head">
          {title && <h2 className="sec-title">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/* ── Avatar ── danışanın kendi bloğu: baş harfi ve adından türeyen sakin bir ton. */
const TONES = ["#4f84f0", "#2f9dbd", "#3a9f82", "#8a76ea", "#d1708a", "#c58a3a"];
const toneOf = (name: string) => TONES[Array.from(name).reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7) % TONES.length];
export function Avatar({ name, size = 32, className = "" }: {
  readonly name: string;
  readonly size?: number;
  readonly className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`badge ${className}`}
      style={{ "--c": toneOf(name), width: size, height: size, fontSize: Math.max(12, size * 0.42) } as CSSProperties}
    >
      {(name.trim()[0] ?? "?").toLocaleUpperCase("tr-TR")}
    </span>
  );
}

/* ── Arama alanı ── */
export function SearchField({ value, onChange, placeholder, label }: {
  readonly value: string;
  readonly onChange: (v: string) => void;
  readonly placeholder: string;
  readonly label: string;
}) {
  return (
    <div className="search">
      <Search size={15} aria-hidden="true" />
      <input type="search" className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
    </div>
  );
}

/* ── Segment ── kayan beyaz başparmak; seçim renkle değil yerle anlatılır. */
export function SegmentedControl<T extends string>({ options, value, onChange, label }: {
  readonly options: ReadonlyArray<{ value: T; label: ReactNode; name?: string }>;
  readonly value: T;
  readonly onChange: (v: T) => void;
  readonly label: string;
}) {
  const id = useId();
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} aria-label={o.name} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.i layoutId={`seg-${id}`} className="seg-on" transition={SLIDE} aria-hidden="true" />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ── Sekmeler ── */
export function Tabs<T extends string>({ options, value, onChange, label }: {
  readonly options: ReadonlyArray<{ value: T; label: string }>;
  readonly value: T;
  readonly onChange: (v: T) => void;
  readonly label: string;
}) {
  const id = useId();
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
          {o.value === value && <motion.i layoutId={`tab-${id}`} className="tab-on" transition={SLIDE} aria-hidden="true" />}
        </button>
      ))}
    </div>
  );
}

/* ── Açılır menü ──
   Seyrek kullanılan eylemler başlıkta yer tutmaz, burada durur. Pencere
   gövdeye taşınır; kaydırılan kap menüyü kesemez. */
export interface MenuItem {
  readonly label: string;
  readonly icon?: ReactNode;
  readonly onSelect: () => void;
  readonly danger?: boolean;
  readonly disabled?: boolean;
}
export function Menu({ items, label = "Diğer İşlemler", trigger }: {
  readonly items: ReadonlyArray<MenuItem>;
  readonly label?: string;
  /** Verilmezse üç nokta düğmesi. */
  readonly trigger?: ReactNode;
}) {
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const close = (focus = true) => { setAt(null); if (focus) btn.current?.focus(); };
  useEffect(() => {
    if (!at) return;
    pop.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    const away = (e: Event) => { if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setAt(null); };
    const gone = () => setAt(null);
    document.addEventListener("pointerdown", away);
    window.addEventListener("resize", gone);
    document.addEventListener("scroll", gone, true);
    return () => { document.removeEventListener("pointerdown", away); window.removeEventListener("resize", gone); document.removeEventListener("scroll", gone, true); };
  }, [at]);
  return (
    <>
      <button
        ref={btn}
        type="button"
        className={trigger ? "btn btn-quiet" : "btn btn-icon"}
        aria-label={trigger ? undefined : label}
        aria-haspopup="menu"
        aria-expanded={Boolean(at)}
        onClick={() => {
          if (at) { close(); return; }
          const r = btn.current?.getBoundingClientRect();
          if (r) setAt({ top: r.bottom + 6, right: Math.max(12, document.documentElement.clientWidth - r.right) });
        }}
      >
        {trigger ?? <MoreHorizontal size={18} />}
      </button>
      {at && createPortal(
        <div
          ref={pop}
          role="menu"
          aria-label={label}
          className="pop"
          style={{ position: "fixed", zIndex: 70, top: at.top, right: at.right, minWidth: 196, maxWidth: "calc(100vw - 24px)", transformOrigin: "top right" }}
          onKeyDown={(e) => {
            if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); close(); return; }
            if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
            e.preventDefault();
            const all = Array.from(pop.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
            const i = all.indexOf(document.activeElement as HTMLButtonElement);
            all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
          }}
        >
          {items.map((it) => (
            <button key={it.label} type="button" role="menuitem" className="pop-item" data-danger={it.danger || undefined} disabled={it.disabled} onClick={() => { close(); it.onSelect(); }}>
              {it.icon}{it.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

/* ── Pencere ── odak içeride kalır, Esc ve dışına dokunma kapatır. */
export function Dialog({ title, onClose, children, foot, width = 460, center }: {
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly foot?: ReactNode;
  readonly width?: number;
  /** Telefonda alttan değil ortadan açılır. */
  readonly center?: boolean;
}) {
  useScrollLock(true);
  const id = useId();
  const box = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  /* Portal gövdeye bir kare sonra basılır; odak kutu bağlanınca verilir. */
  const attach = (el: HTMLDivElement | null) => {
    if (el && box.current !== el && !el.contains(document.activeElement)) {
      (el.querySelector<HTMLElement>("[autofocus], .dialog-body :is(input, textarea, select)") ?? el).focus({ preventScroll: true });
    }
    box.current = el;
  };
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { closeRef.current(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const all = Array.from(box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input, textarea, select, a[href]"));
      if (!all.length) return;
      const first = all[0]; const last = all[all.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); before?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <Portal>
      <div className="veil" data-center={center || undefined} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={attach} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className="dialog outline-none" style={{ maxWidth: width }}>
          <div className="dialog-head">
            <h2 id={id}>{title}</h2>
            <button type="button" className="btn btn-icon" onClick={onClose} aria-label="Kapat"><X size={18} /></button>
          </div>
          <div className="dialog-body">{children}</div>
          {foot && <div className="dialog-foot">{foot}</div>}
        </div>
      </div>
    </Portal>
  );
}

/* ── Ölçüm ── */
export function MeterBar({ pct, height = 4 }: { readonly pct: number; readonly height?: number }) {
  return (
    <span className="block rounded-full overflow-hidden" style={{ height, background: "var(--color-surface-elevated)" }}>
      <span className="meter-fill block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: "var(--color-primary)", transition: "width 0.6s var(--ease-out)" }} />
    </span>
  );
}

/** Eğilim çizgisi. En az üç nokta ve değişim yoksa hiçbir şey çizmez. */
export function Sparkline({ series, width = 72, height = 22 }: {
  readonly series: readonly number[];
  readonly width?: number;
  readonly height?: number;
}) {
  if (series.length < 3) return null;
  const max = Math.max(...series);
  const min = Math.min(...series);
  if (max === min) return null;
  const line = () => series.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" L");
  const x = (i: number) => (i * (width - 6)) / (series.length - 1) + 1;
  const y = (v: number) => height - 4 - ((v - min) / (max - min)) * (height - 8);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className="block shrink-0" aria-hidden="true">
      <path d={`M${line()} L${x(series.length - 1)} ${height} L1 ${height} Z`} fill="var(--color-primary)" opacity={0.08} />
      <path className="spark" pathLength={1} d={`M${line()}`} fill="none" stroke="var(--color-primary)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(series.length - 1)} cy={y(series[series.length - 1])} r={2.5} fill="var(--color-primary)" />
    </svg>
  );
}

export function EmptyState({ title, children, action }: { readonly title: string; readonly children?: ReactNode; readonly action?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
