"use client";

/*
 * Ayarlar: tek sütun, gruplanmış satırlar. Solda ne olduğu, sağda denetimi.
 */

import { Database, Download, LogOut, Pencil, Upload } from "lucide-react";
import type { DatabaseStatus, TherapistProfile } from "@/lib/platform-data";
import { ScreenHeader, SegmentedControl } from "./primitives";

export interface AppPrefs {
  /** Planlı seanstan 15 dk önce uygulama içinde uyarır */
  sessionReminder: boolean;
  /** Skor üç seans aynı kalırsa Bugün ekranında gösterir */
  plateauAlert: boolean;
  /** Raporlarda yalnızca baş harf göster */
  maskClientNames: boolean;
}

export const DEFAULT_PREFS: AppPrefs = { sessionReminder: true, plateauAlert: true, maskClientNames: false };

type Theme = "light" | "dark" | "high-contrast" | "system";
interface Props {
  readonly therapist: TherapistProfile | null;
  readonly theme: string;
  readonly preference: string;
  readonly onThemeChange: (t: Theme) => void;
  readonly prefs: AppPrefs;
  readonly onPrefsChange: (next: AppPrefs) => void;
  readonly onEditProfile: () => void;
  readonly onShowAchievements: () => void;
  readonly achievementCount: number;
  readonly databaseStatus: { configured: boolean; status: DatabaseStatus; provider: string; message: string };
  readonly onExportAll: () => void;
  readonly onImportCsv: () => void;
  readonly onLogout: () => void;
}

export function SettingsScreen({ therapist, theme, preference, onThemeChange, prefs, onPrefsChange, onEditProfile, onShowAchievements, achievementCount, databaseStatus, onExportAll, onImportCsv, onLogout }: Props) {
  const set = (k: keyof AppPrefs) => (v: boolean) => onPrefsChange({ ...prefs, [k]: v });
  const cloud = databaseStatus.configured;
  return (
    <div className="settings">
      <ScreenHeader title="Ayarlar" />

      <Group title="Hesap">
        <Line label={therapist?.displayName ?? "Terapist"} desc={[therapist?.specialty || "Ergoterapist", therapist?.clinicName].filter(Boolean).join(", ")}>
          <button type="button" className="btn btn-quiet" onClick={onEditProfile}><Pencil size={14} />Düzenle</button>
        </Line>
        <Line label="Başarımlar" desc={achievementCount ? `${achievementCount} başarım kazandın` : "Seans yaptıkça açılır"}>
          <button type="button" className="btn btn-quiet" onClick={onShowAchievements}>Gör</button>
        </Line>
      </Group>

      <Group title="Görünüm">
        <Line label="Tema" desc="Oyun tahtası da temaya uyar, simgeler aynı kalır">
          <SegmentedControl label="Tema" value={theme === "high-contrast" ? "" : preference === "system" ? "system" : theme} onChange={(v) => v && onThemeChange(v as Theme)} options={[{ value: "light", label: "Açık" }, { value: "dark", label: "Koyu" }, { value: "system", label: "Sistem" }]} />
        </Line>
        <Toggle label="Yüksek Kontrast" desc="Düz zeminler ve belirgin kenarlar" on={theme === "high-contrast"} onChange={(v) => onThemeChange(v ? "high-contrast" : "system")} />
      </Group>

      <Group title="Uyarılar">
        <Toggle label="Seans Hatırlatması" desc="Planlı seanstan 15 dakika önce uygulama içinde uyarır" on={prefs.sessionReminder} onChange={set("sessionReminder")} />
        <Toggle label="Durağan Skor" desc="Skor üç seans aynı kalırsa Bugün ekranında gösterir" on={prefs.plateauAlert} onChange={set("plateauAlert")} />
      </Group>

      <Group title="Veri ve Gizlilik">
        <Toggle label="Raporda Adı Gizle" desc="Raporda danışanın yalnız baş harfleri görünür" on={prefs.maskClientNames} onChange={set("maskClientNames")} />
        <Line label={<span className="inline-flex items-center gap-2"><Database size={14} style={{ color: cloud ? "var(--color-accent-green)" : "var(--color-text-muted)" }} />{cloud ? "Kayıtlar Hesabında" : "Kayıtlar Bu Cihazda"}</span>} desc={cloud ? "Danışanlar, seanslar ve notlar hesabına kaydediliyor" : "Bulut bağlantısı yok, veriler bu tarayıcıda duruyor"}>
          <span className="flex gap-1.5">
            <button type="button" className="btn btn-quiet" onClick={onImportCsv}><Upload size={14} />İçe Aktar</button>
            <button type="button" className="btn btn-quiet" onClick={onExportAll}><Download size={14} />İndir</button>
          </span>
        </Line>
      </Group>

      <button type="button" className="btn btn-danger -ml-2.5 mt-6" onClick={onLogout}><LogOut size={15} />Çıkış Yap</button>
    </div>
  );
}

function Group({ title, children }: { readonly title: string; readonly children: React.ReactNode }) {
  return <section className="set-group"><h2>{title}</h2><div>{children}</div></section>;
}

function Line({ label, desc, children }: { readonly label: React.ReactNode; readonly desc: string; readonly children: React.ReactNode }) {
  return <div className="set-line"><span className="row-main"><strong>{label}</strong><small>{desc}</small></span>{children}</div>;
}

function Toggle({ label, desc, on, onChange }: { readonly label: string; readonly desc: string; readonly on: boolean; readonly onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="set-line" onClick={() => onChange(!on)}>
      <span className="row-main"><strong>{label}</strong><small>{desc}</small></span>
      <span className="switch" aria-hidden="true"><i /></span>
    </button>
  );
}
