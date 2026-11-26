"use client";

/*
 * Danışan detayı — üç sütun (1f/1g).
 *
 *   sol (262px)  · değişmeyen bilgi: profil, bağımsızlık ölçeği, aile notu
 *   orta (esnek) · zaman içindeki değişim: gelişim eğrisi, seans geçmişi
 *   sağ (268px)  · karar: hedef halkaları ve öneri motoru
 *
 * Sıralama soldan sağa "ne biliyoruz → ne değişti → ne yapacağız" okunur.
 * Öneri Motoru kartı her iki temada da koyu: ekrandaki tek karar bloğu ve
 * çevresindeki açık yüzeylerden ayrılması isteniyor.
 *
 * Telefonda sütun sırası değişir (`order`): sekmelerin yönettiği orta sütun
 * başa geçer. Doküman sırasıyla dizilince "Notlar" sekmesine basan kişi
 * profil, bağımsızlık ölçeği ve son notu geçip üç ekran aşağı kaydırmadan
 * notlara ulaşamıyordu — sekme bastığı yerde hiçbir şey değişmiyor gibi
 * görünüyordu. Karar bloğu (hedefler + öneri) ikinci, değişmeyen künye
 * bilgisi (profil) sona gider.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Sparkles, FileText, Plus, Minus, Archive, Trash2 } from "lucide-react";
import type { AppView, ClientProfile, RecentSessionEntry, SessionNote, ClientGoal, PlatformGameKey } from "@/lib/platform-data";
import { NOTE_MODE_LABELS } from "@/lib/platform-data";
import {
  metricsFor,
  gameTitle,
  gameKicker,
  domainColor,
  shortDate,
  INDEPENDENCE_STEPS,
  titleTR,
} from "@/lib/deniz-derive";
import { normalizeScore, GAME_SCORE_SCALE } from "@/lib/game-constants";
import { SessionTrendChart } from "@/components/shared/SessionTrendChart";
import { GrowthCurve } from "@/components/shared/GrowthCurve";
import { Avatar, Card, CardTitle, ScoreRing, ScreenHeader, SegmentedControl, Tag, btnGhost } from "./primitives";

const TARGET_SCORE = 85;

type TabKey = "overview" | "sessions" | "notes";

interface Props {
  readonly client: ClientProfile;
  readonly sessions: readonly RecentSessionEntry[];
  readonly notes: readonly SessionNote[];
  readonly goals: readonly ClientGoal[];
  readonly therapistName: string;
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

export function ClientDetailScreen({
  client,
  sessions,
  notes,
  goals,
  therapistName,
  onBack,
  onNavigate,
  onStartSession,
  onCreateReport,
  onAddNote,
  onDeleteNote,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onArchive,
}: Props) {
  const [tab, setTab] = useState<TabKey>("overview");
  const [range, setRange] = useState<"10" | "90" | "all">("10");

  const m = useMemo(() => metricsFor(client, sessions), [client, sessions]);
  const clientNotes = useMemo(() => notes.filter((n) => n.clientId === client.id), [notes, client.id]);
  const clientGoals = useMemo(() => goals.filter((g) => g.clientId === client.id), [goals, client.id]);

  const curve = useMemo(() => {
    if (range === "10") return m.sessions.slice(-10);
    if (range === "90") {
      const cut = Date.now() - 90 * 86400000;
      return m.sessions.filter((s) => new Date(s.playedAt).getTime() >= cut);
    }
    return m.sessions;
  }, [m.sessions, range]);

  /* Etiket şeridi iki yerde basılıyor: masaüstünde ad sütununun altında,
     telefonda kendi tam satırında. Telefonda ad sütunu ~150px'e düşüyor ve
     "Görsel tarama ve dikkat sürdürme becerisi" gibi tek etiket üç satıra
     sarıyordu. */
  const tagRow = (
    <>
      {client.ageGroup && <Tag tone="primary">{client.ageGroup} Yaş</Tag>}
      {(client.tags ?? []).slice(0, 1).map((t) => (
        <Tag key={t} tone="primary">{titleTR(t)}</Tag>
      ))}
      {client.primaryGoal && <Tag tone="green">{titleTR(client.primaryGoal)}</Tag>}
      <Tag tone="amber">{titleTR(m.independenceLabel)} · {m.independence}/5</Tag>
      <Tag tone="violet">{m.sessionCount} Seans</Tag>
    </>
  );

  return (
    <div className="flex flex-col gap-4 max-lg:gap-3 h-full min-h-0">
      {/* Kırıntı yolu */}
      <nav className="flex items-center gap-2 text-[12px] font-medium text-(--color-text-soft)" aria-label="Konum">
        {/* Geri bağlantısı 17px yüksekliğindeydi; parmakla vurulamıyordu.
            Telefonda satır 44px'e çıkar, görsel ağırlık aynı kalır. */}
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center bg-transparent border-none p-0 max-lg:min-h-11 cursor-pointer hover:text-(--color-primary) transition-colors"
        >
          Danışanlar
        </button>
        <ChevronRight size={12} className="shrink-0" />
        <span className="font-semibold text-(--color-text-strong) truncate">{client.displayName}</span>
      </nav>

      {/* Başlık */}
      <div className="flex items-start gap-5 flex-wrap max-lg:items-center max-lg:gap-x-3.5 max-lg:gap-y-3">
        {/* Avatar telefonda 54px: 74px, 320px'lik ekranda ad sütununu üç
            satıra düşürüyordu. İki ayrı örnek — boyut inline style'dan
            geliyor, sınıfla ezilemiyor. */}
        <Avatar name={client.displayName} id={client.id} size={74} radius={22} className="max-lg:hidden font-display" />
        <Avatar name={client.displayName} id={client.id} size={54} radius={17} className="lg:hidden font-display" />
        <div className="flex-1 min-w-0">
          <h1 className="m-0 mb-2 max-lg:mb-0 text-[clamp(1.3125rem,2.1vw,1.8125rem)] leading-none max-lg:leading-[1.2] text-(--color-text-strong)">
            {client.displayName}
          </h1>
          <div className="flex flex-wrap gap-[7px] max-lg:hidden">{tagRow}</div>
        </div>
        <div className="hidden max-lg:flex flex-wrap gap-[7px] w-full">{tagRow}</div>
        {/* Telefonda iki eylem satırı paylaşır ve tam genişliğe yayılır;
            `shrink-0` masaüstünde başlığı ezmemesi için duruyor. */}
        <div className="flex items-center gap-2.5 shrink-0 max-lg:w-full max-lg:gap-2">
          {/* Yan boşluk telefonda 17→10px: 320px'te iki düğme satırı paylaşınca
              "Rapor Oluştur" iki satıra kırılıp düğmeyi 100px yükseltiyordu. */}
          <button type="button" className={`${btnGhost} max-lg:flex-1 max-lg:px-2.5`} onClick={onCreateReport}>
            <span className="inline-flex items-center justify-center gap-2 whitespace-nowrap"><FileText size={14} className="shrink-0" /> Rapor Oluştur</span>
          </button>
          <button
            type="button"
            className="btn-signature px-[19px] py-[11px] rounded-xl text-[12.5px] font-semibold cursor-pointer whitespace-nowrap max-lg:flex-1 max-lg:px-2.5"
            onClick={() => onStartSession(client.id)}
          >
            Seansı Başlat
          </button>
        </div>
      </div>

      {/* Sekmeler — alt çizgi, kutu değil: içerik yüzeyiyle aynı düzlemde kalsın.
          Telefonda dört etiket 320px'e sığmayıp iki satıra sarıyor, alt çizgi
          hizası dağılıyordu. Şerit artık yatay kayar; etiketler kırılmaz. */}
      <div
        className="flex items-center gap-[22px] max-lg:gap-4 max-lg:overflow-x-auto max-lg:[scrollbar-width:none] max-lg:[&::-webkit-scrollbar]:hidden"
        style={{ borderBottom: "1px solid var(--color-line)" }}
        role="tablist"
      >
        {([
          { key: "overview" as const, label: "Genel Bakış" },
          { key: "sessions" as const, label: "Seanslar" },
          { key: "notes" as const, label: `Notlar${clientNotes.length ? ` · ${clientNotes.length}` : ""}` },
        ]).map((t) => {
          const on = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className={`relative shrink-0 whitespace-nowrap bg-transparent border-none cursor-pointer text-[13px] py-[9px] px-0 transition-colors ${on ? "font-semibold text-(--color-primary)" : "font-medium text-(--color-text-soft) hover:text-(--color-text-body)"}`}
            >
              {t.label}
              {on && (
                <span
                  className="absolute left-0 right-0"
                  style={{ bottom: -1, height: 2, borderRadius: 2, background: "var(--gradient-bar)" }}
                />
              )}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onNavigate("weekly-plan")}
          /* `ml-auto` masaüstünde bağlantıyı şeridin sağ ucuna yaslar.
             Telefonda şerit yatay kaydığı için aynı kural onu görünür alanın
             60px dışına itiyordu: bağlantı hiç görünmüyor, kaydırılabilir
             olduğuna dair bir ipucu da kalmıyordu. Küçük ekranda sekmelerin
             hemen ardına gelir; yarısı görünüp şeridin kaydığını haber verir. */
          className="lg:ml-auto max-lg:pl-1 shrink-0 whitespace-nowrap text-[12px] font-semibold text-(--color-text-soft) hover:text-(--color-primary) bg-transparent border-none cursor-pointer transition-colors"
        >
          Haftalık Plan →
        </button>
      </div>

      <div className="grid gap-4 max-lg:gap-3 flex-1 min-h-0 deniz-split" style={{ ["--split" as string]: "272px minmax(0,1fr) 320px" }}>
        {/* ── Sol: sabit bilgi (telefonda en sona iner) ── */}
        <div className="flex flex-col gap-3.5 max-lg:gap-3 min-h-0 overflow-y-auto max-lg:order-3">
          <Card pad="p-[18px_20px]" className="shrink-0">
            <CardTitle className="block mb-1.5">Profil</CardTitle>
            <Row label="Doğum" value={client.birthDate ? new Date(client.birthDate).toLocaleDateString("tr-TR") : "—"} />
            <Row label="Yaş Grubu" value={client.ageGroup || "—"} />
            <Row label="Destek" value={client.supportLevel ? titleTR(client.supportLevel) : "—"} />
            <Row label="Zorluk" value={client.difficultyLevel ? titleTR(client.difficultyLevel) : "—"} />
            <Row label="Terapist" value={therapistName} last />
            {/* Arşiv — yıkıcı eylem köşede ve sessiz durur; onay MimioApp'teki
                ConfirmDialog'dan geçer. Daha önce arşivleme hiçbir ekrandan
                erişilemiyordu. */}
            <button
              type="button"
              onClick={onArchive}
              className="mt-2 max-lg:mt-1 flex items-center gap-1.5 text-[12px] font-medium bg-transparent border-none p-0 max-lg:min-h-11 cursor-pointer text-(--color-text-muted) hover:text-(--color-accent-red) transition-colors"
            >
              <Archive size={12} className="shrink-0" /> Danışanı Arşivle
            </button>
          </Card>

          <Card pad="p-[18px_20px]" className="shrink-0">
            <CardTitle className="block mb-2.5">Bağımsızlık Ölçeği</CardTitle>
            {INDEPENDENCE_STEPS.map((label, i) => {
              const step = i + 1;
              const reached = step <= m.independence;
              const current = step === m.independence;
              return (
                <div key={label} className="flex items-center gap-[9px]" style={{ padding: "6px 0" }}>
                  <span
                    className="numeral text-[12px] font-semibold shrink-0"
                    style={{ width: 18, color: current ? "var(--color-primary)" : "var(--color-text-muted)" }}
                  >
                    {step}
                  </span>
                  {/* Basamak: her kademe bir öncekinden uzun — ölçek bir
                      merdiven gibi okunur, danışanın durduğu basamak parlar. */}
                  <span className="flex-1 flex items-center" style={{ height: 8 }}>
                    <span
                      className="rounded-full"
                      style={{
                        height: current ? 8 : 6,
                        width: `${20 + step * 16}%`,
                        background: current
                          ? "var(--gradient-bar)"
                          : reached
                            ? "color-mix(in srgb, var(--color-primary) 55%, transparent)"
                            : "var(--color-line-strong)",
                        boxShadow: current ? "0 0 0 3px color-mix(in srgb, var(--color-primary) 14%, transparent)" : undefined,
                      }}
                    />
                  </span>
                  <span
                    className="text-[12px] shrink-0"
                    style={{
                      width: 104,
                      fontWeight: current ? 700 : 400,
                      color: current ? "var(--color-text-strong)" : "var(--color-text-soft)",
                    }}
                  >
                    {titleTR(label)}
                  </span>
                </div>
              );
            })}
          </Card>

          {/* Son notlar — önceden tek notun ilk 180 harfi, altında sütunun
              geri kalanını boş dolduran bir degrade alan vardı. Şimdi son üç
              not, tarih ve tür etiketiyle; kart kalan yüksekliği gerçek
              içerikle doldurur, fazlası kendi içinde kayar. */}
          <div
            className="rounded-[18px] lg:flex-1 lg:min-h-[180px] flex flex-col"
            style={{
              padding: "16px 18px",
              background: "var(--gradient-signature-soft)",
              border: "1px solid var(--color-line-strong)",
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <CardTitle className="!text-(--color-primary-ink)">Son Notlar</CardTitle>
              {clientNotes.length > 0 ? (
                <button type="button" onClick={() => setTab("notes")} className="text-[12px] font-semibold text-(--color-primary) bg-transparent border-none p-0 cursor-pointer hover:underline">
                  Tümü · {clientNotes.length}
                </button>
              ) : null}
            </div>
            {clientNotes.length === 0 ? (
              <p className="m-0 text-[12px] leading-[1.55] text-(--color-text-soft)">
                Bu danışan için henüz not yok.{" "}
                <button type="button" onClick={onAddNote} className="font-semibold text-(--color-primary) bg-transparent border-none p-0 cursor-pointer hover:underline">
                  Not Ekle
                </button>
              </p>
            ) : (
              <div className="flex flex-col gap-2 lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
                {clientNotes.slice(0, 3).map((n) => (
                  <div key={n.id} className="rounded-[12px] p-[10px_12px] bg-(--color-surface-strong)">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="numeral text-[12px] font-semibold text-(--color-text-strong)">{shortDate(new Date(n.createdAt))}</span>
                      {n.noteMode && <span className="text-[11.5px] font-semibold text-(--color-primary-ink)">{NOTE_MODE_LABELS[n.noteMode]}</span>}
                    </div>
                    <p className="m-0 text-[12px] leading-[1.5] text-(--color-text-body) line-clamp-4">{n.content || "—"}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Orta: değişim (telefonda başa geçer — sekmeler burayı yönetiyor) ── */}
        <div className="flex flex-col gap-3.5 max-lg:gap-3 min-h-0 max-lg:order-1">
          {tab === "overview" && (
            <>
              <Card pad="p-[18px_20px] max-lg:p-[16px_14px]" className="shrink-0">
                {/* Başlık ve aralık seçici telefonda yan yana sığmıyor: seçici
                    başlığı iki satıra kırıyordu. Dar ekranda alt alta, seçici
                    tam genişlikte üç eşit segment. */}
                <div className="flex items-start justify-between mb-3.5 gap-3 max-lg:flex-col max-lg:items-stretch max-lg:gap-2.5">
                  <div className="min-w-0">
                    <CardTitle>Gelişim Eğrisi</CardTitle>
                    <div className="text-[12px] text-(--color-text-soft) mt-0.5">
                      {curve.length} Seans · Normalize Skor
                    </div>
                  </div>
                  <div className="max-lg:[&>div]:w-full max-lg:[&_button]:flex-1">
                    <SegmentedControl
                      label="Eğri dönemi"
                      size="sm"
                      value={range}
                      onChange={setRange}
                      options={[
                        { value: "10", label: "10 Seans" },
                        { value: "90", label: "3 Ay" },
                        { value: "all", label: "Tümü" },
                      ]}
                    />
                  </div>
                </div>
                <GrowthCurve sessions={curve} target={TARGET_SCORE} />
              </Card>

              <SessionHistory sessions={m.sessions.slice().reverse()} total={m.sessionCount} onAll={() => setTab("sessions")} />
            </>
          )}

          {tab === "sessions" && (
            <>
              {/* Alan renkli, normalize eğilim grafiği. Bileşen yazılmıştı ama
                  hiçbir ekranda render edilmiyordu; yeri burası: "Seanslar"
                  sekmesi zaman içindeki dağılımı soruyor. */}
              {m.sessions.length >= 3 && (
                <Card pad="p-[18px_20px] max-lg:p-[16px_14px]" className="shrink-0">
                  <SessionTrendChart sessions={m.sessions} />
                </Card>
              )}
              <SessionHistory sessions={m.sessions.slice().reverse()} total={m.sessionCount} fill />
            </>
          )}

          {tab === "notes" && (
            <Card className="flex-1 flex flex-col min-h-0" pad="p-[18px_20px] max-lg:p-[16px_14px]">
              <div className="flex items-center justify-between gap-3 mb-3">
                <CardTitle>Notlar</CardTitle>
                <button
                  type="button"
                  onClick={onAddNote}
                  className="btn-signature flex shrink-0 items-center justify-center gap-1.5 text-[12px] font-semibold cursor-pointer px-3 py-[7px] rounded-[9px]"
                >
                  <Plus size={13} className="shrink-0" /> Not Ekle
                </button>
              </div>
              {clientNotes.length === 0 ? (
                <div className="flex-1 grid place-items-center">
                  <p className="m-0 text-[12.5px] text-(--color-text-soft)">Bu danışan için henüz not yok.</p>
                </div>
              ) : (
                <div className="flex-1 flex flex-col gap-2 overflow-y-auto min-h-0">
                  {clientNotes.map((n) => (
                    <div key={n.id} className="group" style={{ padding: "12px 14px", borderRadius: 13, background: "var(--color-surface-strong)", border: "1px solid var(--color-line)" }}>
                      <div className="flex items-center justify-between mb-1.5 gap-2">
                        <span className="numeral text-[12px] text-(--color-text-soft)">
                          {shortDate(new Date(n.createdAt))}
                        </span>
                        <span className="flex items-center gap-2">
                          {n.noteMode && <Tag tone="teal">{NOTE_MODE_LABELS[n.noteMode]}</Tag>}
                          {/* Dokunmatikte "hover" diye bir durum yok: silme
                              düğmesi telefonda hiç görünmüyordu. */}
                          <button
                            type="button"
                            aria-label="Notu sil"
                            onClick={() => onDeleteNote(n.id)}
                            className="grid place-items-center cursor-pointer border-none bg-transparent text-(--color-text-muted) hover:text-(--color-accent-red) opacity-0 max-lg:opacity-100 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                            style={{ width: 22, height: 22, borderRadius: 7 }}
                          >
                            <Trash2 size={12} strokeWidth={2} />
                          </button>
                        </span>
                      </div>
                      <p className="m-0 text-[12.5px] leading-[1.55] text-(--color-text-body)">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>

        {/* ── Sağ: karar (telefonda orta sütunun hemen altında) ── */}
        <div className="flex flex-col gap-3.5 max-lg:gap-3 min-h-0 overflow-y-auto max-lg:order-2">
          <Card pad="p-[18px_20px] max-lg:p-[16px_14px]" className="shrink-0">
            <div className="flex items-center justify-between gap-3 mb-3.5">
              <CardTitle>Hedefler</CardTitle>
              {/* Hedefler daha önce yalnızca seed'den gelebiliyordu: ekleme
                  formu ve ilerleme güncelleme hiçbir yerden açılmıyordu. */}
              <button
                type="button"
                onClick={onAddGoal}
                className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-(--color-primary) bg-transparent border-none p-0 max-lg:min-h-11 cursor-pointer hover:underline"
              >
                <Plus size={12} strokeWidth={2.4} className="shrink-0" /> Hedef Ekle
              </button>
            </div>
            {clientGoals.length === 0 ? (
              <p className="m-0 text-[12px] text-(--color-text-soft)">
                Tanımlı hedef yok. Hedef eklendiğinde ilerleme halkası burada görünür.
              </p>
            ) : (
              /* Telefonda iç kaydırıcı yok: 300px'lik kutu, sayfa zaten
                 kayarken ikinci bir kaydırma alanı açıyordu. */
              <div className="flex flex-col gap-3.5 max-lg:gap-4 max-h-none lg:max-h-[300px] overflow-y-auto">
                {clientGoals.map((g) => {
                  const pct = g.targetValue > 0 ? Math.round((g.currentValue / g.targetValue) * 100) : 0;
                  return (
                    <div key={g.id} className="flex items-center gap-3 group max-lg:flex-wrap max-lg:gap-y-1.5">
                      <ScoreRing value={pct} size={50} />
                      <div className="min-w-0 flex-1">
                        {/* Telefonda tek satır hedef adını "G…"ye indiriyordu; iki satır hakkı var. */}
                        {/* Başlık iki satır hakkıyla: 268px'lik sütunda tek satır
                            "Blok Açıkl…" diye kesiliyordu. */}
                        <div className="text-[12.5px] font-semibold leading-snug text-(--color-text-strong) line-clamp-2" title={g.title}>
                          {titleTR(g.title)}
                        </div>
                        <div className="numeral text-[12px] text-(--color-text-soft) mt-0.5">
                          {g.currentValue} / {g.targetValue}
                        </div>
                      </div>
                      {/* İlerleme tek dokunuşla işlenir — seans arasında form açtırmak fazla tören.
                          Telefonda üç düğme 44px'e büyüyor ve halka + başlıkla aynı satıra
                          sığmıyor: hedef adı "G…"ye kadar kırpılıyordu. Kendi satırına iner.
                          Görünürlük de hover'a bağlıydı; dokunmatikte hiç açılmıyordu. */}
                      <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity max-lg:opacity-100 max-lg:w-full max-lg:justify-end max-lg:gap-1.5">
                        <button
                          type="button"
                          aria-label={`${g.title} ilerlemesini azalt`}
                          disabled={g.currentValue <= 0}
                          onClick={() => onUpdateGoal(g.id, Math.max(0, g.currentValue - 1))}
                          className="grid place-items-center cursor-pointer border-none text-(--color-text-soft) hover:text-(--color-primary) disabled:opacity-30 disabled:cursor-not-allowed"
                          style={{ width: 22, height: 22, borderRadius: 7, background: "var(--color-primary-light)" }}
                        >
                          <Minus size={11} strokeWidth={2.4} />
                        </button>
                        <button
                          type="button"
                          aria-label={`${g.title} ilerlemesini artır`}
                          onClick={() => onUpdateGoal(g.id, g.currentValue + 1)}
                          className="grid place-items-center cursor-pointer border-none text-(--color-text-soft) hover:text-(--color-primary)"
                          style={{ width: 22, height: 22, borderRadius: 7, background: "var(--color-primary-light)" }}
                        >
                          <Plus size={11} strokeWidth={2.4} />
                        </button>
                        <button
                          type="button"
                          aria-label={`${g.title} hedefini sil`}
                          onClick={() => onDeleteGoal(g.id)}
                          className="grid place-items-center cursor-pointer border-none bg-transparent text-(--color-text-muted) hover:text-(--color-accent-red)"
                          style={{ width: 22, height: 22, borderRadius: 7 }}
                        >
                          <Trash2 size={11} strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/*
            Öneri Motoru — her iki temada koyu. Ekrandaki tek "karar" bloğu;
            açık yüzeylerin arasında koyu bir ada olarak duruyor ki göz onu
            veri kartlarından ayırsın.
          */}
          <div
            className="rounded-[18px] relative overflow-hidden shrink-0 p-[18px_20px] max-lg:p-[16px_14px]"
            style={{ background: "#0a1524" }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(320px 180px at 100% 0%, rgba(77,125,255,.35), transparent 65%), radial-gradient(280px 160px at 0% 100%, rgba(42,214,239,.22), transparent 65%)",
              }}
            />
            <div className="relative">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles size={15} strokeWidth={1.9} style={{ color: "#4d7dff" }} />
                <span className="font-display font-bold text-[13px] tracking-[-0.02em]" style={{ color: "#eaf2ff" }}>
                  Öneri Motoru
                </span>
              </div>
              <p className="m-0 mb-3 text-[12px] leading-[1.6]" style={{ color: "#b9cade" }}>
                {engineSummary(m.series, m.averageScore)}
              </p>
              <div className="flex flex-col gap-[7px]">
                {engineActions(m.series, m.sessions).map((a) => (
                  <div
                    key={a.text}
                    className="flex items-center gap-[9px]"
                    style={{ padding: "9px 11px", borderRadius: 11, background: "rgba(255,255,255,0.06)" }}
                  >
                    <span style={{ width: 6, height: 6, borderRadius: "50%", background: a.dot }} />
                    <span className="text-[12px] font-semibold" style={{ color: "#eaf2ff" }}>{a.text}</span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onNavigate("weekly-plan")}
                className="w-full mt-3 text-[12px] font-semibold cursor-pointer border-none text-white transition-transform hover:-translate-y-px"
                /* Sabit parlak degrade beyaz metinle 1.76:1 veriyordu; üstünde
                   yazı olan her imza yüzeyi gibi bu da mürekkep hâlini kullanır. */
                style={{ padding: 10, borderRadius: 11, background: "var(--gradient-signature-ink)" }}
              >
                Planı Güncelle
              </button>
            </div>
          </div>

          <GamePerformance sessions={m.sessions} />
        </div>
      </div>
    </div>
  );
}

/**
 * Oyun bazında performans — sağ sütunun kalan yüksekliğini dolduran, her
 * oyunun seans sayısını ve normalize ortalamasını alan rengiyle gösteren
 * liste. Terapistin "hangi alanda güçlü, hangisi geride" sorusunun cevabı.
 */
function GamePerformance({ sessions }: { readonly sessions: readonly RecentSessionEntry[] }) {
  const rows = useMemo(() => {
    const by = new Map<string, number[]>();
    for (const s of sessions) {
      const arr = by.get(s.gameKey) ?? [];
      arr.push(Math.round(normalizeScore(s.gameKey as never, s.score) * 100));
      by.set(s.gameKey, arr);
    }
    return Array.from(by.entries())
      .map(([k, xs]) => ({ k, count: xs.length, avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) }))
      .sort((a, b) => b.count - a.count);
  }, [sessions]);

  return (
    <Card className="lg:flex-1 flex flex-col lg:min-h-[160px]" pad="p-[18px_20px] max-lg:p-[16px_14px]">
      <div className="flex items-center justify-between gap-2 mb-3">
        <CardTitle>Oyun Bazında</CardTitle>
        <span className="text-[12px] font-semibold text-(--color-text-soft)">Ort. Skor</span>
      </div>
      {rows.length === 0 ? (
        <p className="m-0 text-[12px] text-(--color-text-soft)">Henüz seans kaydı yok.</p>
      ) : (
        <ul className="list-none m-0 p-0 flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto">
          {rows.map((r) => (
            <li key={r.k} className="min-w-0">
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <span className="text-[12.5px] font-semibold text-(--color-text-strong) truncate">{gameTitle(r.k as never)}</span>
                <span className="shrink-0 text-[12px] text-(--color-text-soft)">
                  {r.count} Seans · <span className="numeral font-semibold text-(--color-text-strong)">{r.avg}</span>
                </span>
              </div>
              <span className="block h-1.5 rounded-full bg-(--color-line) overflow-hidden">
                <span
                  className="block h-full rounded-full origin-left"
                  style={{ transform: `scaleX(${r.avg / 100})`, background: domainColor(r.k as never) }}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ── Parçalar ──────────────────────────────────────────────────────────── */

/**
 * Anahtar/değer satırı. Masaüstünde etiket solda, değer sağa yaslı.
 *
 * Telefonda aynı satır çalışmıyordu: kart ~250px'e inince "Destek ·
 * Kademeli sözel ipucu" gibi çiftlerde değer kabın sağ kenarına yapışıyor,
 * `truncate` yüzünden de kesiliyordu. Dar ekranda etiket üste, değer altına
 * geçer ve sararak tamamı okunur.
 */
function Row({ label, value, last = false }: { readonly label: string; readonly value: string; readonly last?: boolean }) {
  return (
    <div
      className="flex items-center justify-between gap-3 py-[9px] max-lg:flex-col max-lg:items-start max-lg:gap-0.5 max-lg:py-2.5"
      style={{ borderBottom: last ? "none" : "1px solid var(--color-line-soft)" }}
    >
      <span className="text-[12px] text-(--color-text-soft) shrink-0">{label}</span>
      <span className="text-[12px] font-semibold text-(--color-text-strong) truncate text-right max-lg:text-left max-lg:whitespace-normal max-lg:overflow-visible max-lg:max-w-full">
        {value}
      </span>
    </div>
  );
}

function SessionHistory({
  sessions,
  total,
  onAll,
  fill = false,
}: {
  readonly sessions: readonly RecentSessionEntry[];
  readonly total: number;
  readonly onAll?: () => void;
  readonly fill?: boolean;
}) {
  return (
    <Card className={`flex flex-col min-h-0 ${fill ? "flex-1" : "flex-1"}`} pad="p-[18px_20px] max-lg:p-[16px_14px]">
      <div className="flex items-center justify-between gap-3 mb-3">
        <CardTitle>Seans Geçmişi</CardTitle>
        {onAll ? (
          <button
            type="button"
            onClick={onAll}
            className="shrink-0 inline-flex items-center text-[12px] font-semibold text-(--color-primary) bg-transparent border-none p-0 max-lg:min-h-11 cursor-pointer hover:underline"
          >
            Tümü · {total}
          </button>
        ) : (
          <span className="shrink-0 text-[12px] font-semibold text-(--color-text-soft)">{total} Seans</span>
        )}
      </div>
      {sessions.length === 0 ? (
        <div className="flex-1 grid place-items-center">
          <p className="m-0 text-[12.5px] text-(--color-text-soft)">Henüz seans kaydı yok.</p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col gap-1.5 overflow-y-auto min-h-0">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex items-center gap-3 max-lg:gap-2.5 px-[13px] py-2.5 max-lg:px-2.5"
              style={{ borderRadius: 13, background: "var(--color-surface-strong)", border: "1px solid var(--color-line-soft)" }}
            >
              {/* Tarih masaüstünde kendi sütununda; telefonda 62px'lik bu sütun
                  oyun adına 100px bırakıyor, başlık "H…"ye kadar kırpılıyordu.
                  Dar ekranda tarih alt satıra, açıklamanın önüne geçer. */}
              <span className="numeral shrink-0 w-[62px] max-lg:hidden text-[12px] font-medium text-(--color-text-soft)">
                {shortDate(new Date(s.playedAt))}
              </span>
              {/* Alan rengi — hangi beceriye çalışıldığı listede renkten okunur */}
              <span className="shrink-0" style={{ width: 3, height: 26, borderRadius: 2, background: domainColor(s.gameKey) }} />
              <div className="flex-1 min-w-0">
                <div className="text-[12.5px] font-bold text-(--color-text-strong) truncate">{gameTitle(s.gameKey)}</div>
                <div className="text-[12px] text-(--color-text-soft) truncate">
                  <span className="numeral lg:hidden">{shortDate(new Date(s.playedAt))} · </span>
                  {titleTR(gameKicker(s.gameKey))}
                </div>
              </div>
              {/* Listede ham puan kendi biriminde, altında normalize karşılığı:
                  "184 puan" tek başına oyunlar arası kıyaslanamıyor, "%66"
                  ise hedefe uzaklığı söylüyor. */}
              {(() => {
                const pct = Math.round(normalizeScore(s.gameKey as never, s.score) * 100);
                return (
                  <span className="shrink-0 text-right">
                    <span
                      className="numeral block text-[15px] font-semibold leading-none"
                      style={{ color: pct >= TARGET_SCORE ? "var(--color-accent-green)" : "var(--color-primary)" }}
                    >
                      {s.score}
                    </span>
                    {/* Birim adı ("dizi uzunluğu", "doğru tur") telefonda skor
                        sütununu 130px'e çıkarıp oyun adını kırpıyordu. Dar
                        ekranda yalnızca normalize yüzde kalır — hedefe uzaklığı
                        söyleyen kısım o. */}
                    <span className="block text-[12px] text-(--color-text-soft) mt-1 whitespace-nowrap">
                      <span className="max-md:hidden">
                        {titleTR(GAME_SCORE_SCALE[s.gameKey as keyof typeof GAME_SCORE_SCALE]?.unit ?? "puan")} ·{" "}
                      </span>
                      %{pct}
                    </span>
                  </span>
                );
              })()}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/* ── Öneri Motoru kuralları ────────────────────────────────────────────── */

function engineSummary(series: readonly number[], avg: number | null): string {
  if (series.length < 3) return "Öneri için en az üç seans gerekiyor. Motor eğilim arıyor, tek ölçüm değil.";
  const last3 = series.slice(-3);
  const spread = Math.max(...last3) - Math.min(...last3);
  if (spread <= 3) return `Skor 3 seanstır ${Math.round(last3[2])} civarında sabit. Zorluk artışı ve dönüşümlü çalışma öneriliyor.`;
  if (last3[2] > last3[0]) return `Son üç seansta ${last3[2] - last3[0]} puanlık yükseliş var. Mevcut zorluk korunabilir.`;
  if (avg !== null && avg < 60) return "Skorlar hedefin belirgin altında. Zorluğu düşürüp başarı deneyimi kurmayı dene.";
  return "Skorlarda dalgalanma var. Seans süresi ve günün saati değişkenlerini kontrol et.";
}

function engineActions(series: readonly number[], sessions: readonly RecentSessionEntry[]) {
  const out: Array<{ dot: string; text: string }> = [];
  const played = new Set(sessions.map((s) => s.gameKey));
  const last3 = series.slice(-3);
  const stable = last3.length === 3 && Math.max(...last3) - Math.min(...last3) <= 3;
  const lastGame = sessions.length ? sessions[sessions.length - 1].gameKey : null;

  if (lastGame) {
    out.push({ dot: "#19d19b", text: `${gameTitle(lastGame)} → ${stable ? "Zor" : "Mevcut Seviye"}` });
  }
  const unplayed = (["logic", "scan", "route", "difference"] as const).find((k) => !played.has(k));
  if (unplayed) out.push({ dot: "#4d7dff", text: `${gameTitle(unplayed)} Ekle` });
  out.push({ dot: "#f5c26b", text: "Ev Programına 1 Aktivite" });

  return out.slice(0, 3);
}
