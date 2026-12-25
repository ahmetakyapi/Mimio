/**
 * Game-related constants for Mimio platform.
 * Extracted from MimioApp.tsx for maintainability.
 */

import { GAME_LABELS } from "@/lib/platform-data";
import type { GameKey, GameTab, GameCategory, GameCategoryKey, Scoreboard, SessionSetPreset, SymbolVariant } from "@/lib/game-types";

// ── Storage Keys ──
export const STORAGE_KEY = "mimio-scoreboard-v2";
export const SESSION_CONTEXT_KEY = "mimio-session-context-v1";
export const ACTIVE_THERAPIST_KEY = "mimio-active-therapist-v2";
export const NOTES_KEY = "mimio-notes-v1";
export const WEEKLY_PLANS_KEY = "mimio-weekly-plans-v1";

// ── Game Config ──
export const MEMORY_START_LENGTH = 3;

export const MEMORY_TILES = ["Bulut", "Damla", "Şimşek", "Halka", "Yıldız", "Dalga"];

export const PULSE_LABELS = [
  "Sol Üst", "Üst", "Sağ Üst",
  "Sol", "Merkez", "Sağ",
  "Sol Alt", "Alt", "Sağ Alt",
];

export const ROUTE_COMMANDS = [
  { key: "up" as const, label: "Yukarı" },
  { key: "right" as const, label: "Sağ" },
  { key: "down" as const, label: "Aşağı" },
  { key: "left" as const, label: "Sol", icon: "←" },
];

/**
 * Oyun simgeleri.
 *
 * Hafıza, eşleme ve tarama oyunlarının tek görevi simgeleri birbirinden
 * ayırt etmek; bu yüzden sekizinin de adı, biçimi ve rengi tek başına
 * tanınır. Eski sette iki halka (Halka, Çember) ve iki dalga (Kırık Çizgi,
 * Dalga) birbirine karışıyor, adlar çocuğa bir şey söylemiyordu.
 *
 * `accent` bloğun gövde rengidir; çizimler `components/game/glyphs.tsx`te,
 * simge adıyla eşleşir.
 */
export const SYMBOL_LIBRARY: readonly SymbolVariant[] = [
  { label: "Bulut",  accent: "#4f84f0" },
  { label: "Damla",  accent: "#3aaed0" },
  { label: "Şimşek", accent: "#f0b450" },
  { label: "Halka",  accent: "#8a76ea" },
  { label: "Yıldız", accent: "#ec7d98" },
  { label: "Dalga",  accent: "#3bb592" },
  { label: "Ay",     accent: "#6577cf" },
  { label: "Kare",   accent: "#ee9663" },
];

// ── Session Set Presets ──
export const SESSION_SET_PRESETS: readonly SessionSetPreset[] = [
  { id: "daily", label: "Günlük Rutin", games: ["memory", "pulse", "scan"] as GameKey[], description: "Üç oyunla dengeli bir ısınma" },
  { id: "memory", label: "Hafıza Seti", games: ["memory", "pairs"] as GameKey[], description: "Sıra ve konum hatırlama" },
  { id: "motor", label: "Motor Seti", games: ["pulse", "route"] as GameKey[], description: "El-göz koordinasyonu ve yön" },
  { id: "visual", label: "Görsel Set", games: ["difference", "scan"] as GameKey[], description: "Ayrım yapma ve hedef arama" },
  { id: "full", label: "Tam Set", games: ["memory", "pairs", "pulse", "route", "difference", "scan", "logic"] as GameKey[], description: "Dört alanın hepsi, uzun seans" },
];

// ── Game Tabs ──
export const GAME_TABS: readonly GameTab[] = [
  { key: "memory", category: "memorySkills", title: "Sıra Hafızası", kicker: "Çalışma belleği", blurb: "Bloklar sırayla yanar, danışan aynı sırayı dokunarak tekrarlar. Her doğru turda sıra bir blok uzar.", goals: ["Sıralı hatırlama", "Odak sürdürme", "Görsel izleme"], teaser: "Kısa süreli hatırlama için katmanlı sekans oyunu.", accent: "#f0b450", preview: ["Blokların yanma sırasını izle", "Aynı sırayla dokun", "Her turda bir blok fazlasını hatırla"] },
  { key: "pairs", category: "memorySkills", title: "Kart Eşle", kicker: "Görsel hatırlama", blurb: "Kapalı kartlar ikişer ikişer açılır, eş simgeler toplanır. Açılan kartın yerini akılda tutmak hamle sayısını düşürür.", goals: ["Kısa süreli hatırlama", "Konum belleği", "Planlı seçim"], teaser: "Kapalı kartlar arasında eş çift bulmaya odaklanan hafıza görevi.", accent: "#f0b450", preview: ["İki kart aç", "Simgelerin yerini aklında tut", "Bütün çiftleri topla"] },
  { key: "pulse", category: "motorSkills", title: "Mavi Nabız", kicker: "Hedefe dokunma", blurb: "Dokuz düğmeden biri yanar, danışan ona dokunur. Art arda isabet puanı artırır, yanlış dokunuş seriyi sıfırlar.", goals: ["El-göz koordinasyonu", "Hedefleme", "Tepki kalitesi"], teaser: "Ritim ve doğruluğu bir arada tutan dinamik hedef oyunu.", accent: "#1fd3a2", preview: ["Yanan düğmeyi bul", "Sönmeden dokun", "Art arda isabetle seriyi büyüt"] },
  { key: "route", category: "motorSkills", title: "Komut Rotası", kicker: "Motor yanıt", blurb: "Ortadaki blok bir yön gösterir, danışan o yöndeki oka basar. Komut her turda değişir.", goals: ["Motor planlama", "Yön komutu takibi", "Hızlı karar"], teaser: "Dört yönlü pad ile çalışan kontrollü komut oyunu.", accent: "#1fd3a2", preview: ["Ortadaki oka bak", "Aynı yöndeki düğmeye bas", "Rota tamamlanana kadar sürdür"] },
  { key: "difference", category: "visualSkills", title: "Fark Avcısı", kicker: "Görsel ayrım", blurb: "Altı bloktan beşi aynıdır. Danışan farklı olanı bulup dokunur.", goals: ["Görsel ayrım", "Figür-zemin farkı", "Düzenli tarama"], teaser: "Benzer kartlar arasında tek farkı bulmaya odaklanan görev.", accent: "#a78bff", preview: ["Altı bloğa göz gezdir", "Diğerlerine benzemeyeni bul", "Ona dokun ve sonraki tura geç"] },
  { key: "scan", category: "visualSkills", title: "Hedef Tarama", kicker: "Seçici dikkat", blurb: "Üstte bir hedef simge durur. Danışan aynısını kalabalığın içinde arar, her turda hedef değişir.", goals: ["Seçici dikkat", "Tarama hızı", "Hedef bulma"], teaser: "Belirli simgeyi ızgara içinde aratan dikkat oyunu.", accent: "#a78bff", preview: ["Üstteki hedef simgeye bak", "Aynısını blokların arasında ara", "Bulunca dokun"] },
  { key: "logic", category: "cognitiveSkills", title: "Dizi Mantık", kicker: "Örüntü tamamlama", blurb: "Üçe üçlük tabloda şekiller ve renkler bir kurala uyar. Danışan boş kareyi dört seçenekten tamamlar.", goals: ["Tümevarımsal akıl yürütme", "Örüntü tanıma", "Çalışma belleği"], teaser: "Şekil ve renk kurallarını çözerek eksik hücreyi tamamlayan mantık oyunu.", accent: "#6f9bff", preview: ["Satırlara ve sütunlara bak", "Tekrar eden kuralı bul", "Boş kareyi dört seçenekten tamamla"] },
];

// ── Game Categories ──
export const GAME_CATEGORIES: readonly GameCategory[] = [
  { key: "memorySkills", title: "Hafıza Oyunları", kicker: "Bellek alanı", icon: "◎", description: "Sekans, eşleme ve kısa süreli hatırlama görevleri aynı modül altında toplanır." },
  { key: "motorSkills", title: "Motor Beceri Oyunları", kicker: "Motor alanı", icon: "✦", description: "Hedefleme, yön takibi ve ritim odaklı yanıtlar daha kontrollü bir çalışma akışı sunar." },
  { key: "visualSkills", title: "Görsel Algı Oyunları", kicker: "Algı alanı", icon: "◌", description: "Görsel ayrım, tarama ve seçici dikkat görevleri aynı görsel sistem içinde ilerler." },
  { key: "cognitiveSkills", title: "Bilişsel Beceri Oyunları", kicker: "Mantık alanı", icon: "◈", description: "Tümevarım, örüntü çözme ve soyut akıl yürütme görevleri problem çözme kapasitesini artırır." },
];

/**
 * Beceri alanı vurgu renkleri — tek kaynak.
 *
 * Kategori kartı, panel seans akışı, oyun dağılımı çubuğu ve rapor
 * grafikleri aynı beceri alanını gösteriyorsa aynı rengi taşımalı. Bu
 * eşleme daha önce dört ayrı dosyada elle yazılıyordu ve birbirini
 * tutmuyordu (ör. "pairs" bir yerde turkuaz, başka yerde maviydi).
 */
export const CATEGORY_ACCENTS: Record<GameCategoryKey, string> = {
  memorySkills: "var(--color-domain-memory)",
  motorSkills: "var(--color-domain-motor)",
  visualSkills: "var(--color-domain-visual)",
  cognitiveSkills: "var(--color-domain-cognitive)",
};

/** Bir oyunun beceri alanı rengi. Bilinmeyen anahtarda marka mürekkebi. */
export function gameAccent(gameKey: string): string {
  const tab = GAME_TABS.find((g) => g.key === gameKey);
  return tab ? CATEGORY_ACCENTS[tab.category] : "var(--color-primary)";
}

// ── Empty / Default Scoreboard ──
export const EMPTY_SCOREBOARD: Scoreboard = {
  memory: { label: GAME_LABELS.memory, best: 0, last: 0, plays: 0 },
  pairs: { label: GAME_LABELS.pairs, best: 0, last: 0, plays: 0 },
  pulse: { label: GAME_LABELS.pulse, best: 0, last: 0, plays: 0 },
  route: { label: GAME_LABELS.route, best: 0, last: 0, plays: 0 },
  difference: { label: GAME_LABELS.difference, best: 0, last: 0, plays: 0 },
  scan: { label: GAME_LABELS.scan, best: 0, last: 0, plays: 0 },
  logic: { label: GAME_LABELS.logic, best: 0, last: 0, plays: 0 },
};

// ── Phase Labels ──
export const PHASE_LABELS: Record<string, string> = {
  idle: "Hazır", showing: "Gösterim", ready: "Yanıt", success: "Başarılı tur",
  playing: "Oynanıyor", finished: "Tamamlandı",
};

// ── Day Keys / Labels ──
export const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export const DAY_LABELS: Record<typeof DAY_KEYS[number], string> = {
  mon: "Pzt", tue: "Sal", wed: "Çar", thu: "Per", fri: "Cum", sat: "Cmt", sun: "Paz",
};

// ── Difficulty Config ──
export const DIFFICULTY_LABELS: Record<1 | 2 | 3, string> = { 1: "Kolay", 2: "Orta", 3: "Zor" };
export const DIFFICULTY_COLORS: Record<1 | 2 | 3, string> = { 1: "#12b886", 2: "#f59e0b", 3: "#d63d63" };

export const GAME_DIFF_CONFIG = {
  memory:     { startLength: [2, 3, 4] as const },
  pairs:      { pairCount:   [5, 8, 8] as const, hideMs: [1000, 700, 450] as const },
  pulse:      { rounds:      [14, 20, 26] as const },
  route:      { rounds:      [12, 18, 24] as const },
  difference: { rounds:      [8,  12, 16] as const },
  scan:       { tileCount:   [9,  9,  16] as const, rounds: [10, 15, 20] as const },
  logic:      { rounds:      [8,  12, 16] as const },
} as const;

/**
 * Her oyunun skor ölçeği.
 *
 * Oyunların puanlaması aynı birimde değil: "Sıra Hafızası" ulaşılan dizi
 * uzunluğunu (≈3-12) verirken "Kart Eşle" hamle cezasından türeyen bir puan
 * (50-280) üretir. Bu yüzden iki oyunun skoru doğrudan karşılaştırılamaz ve
 * "3 puan arttı" ifadesi oyundan oyuna farklı anlam taşır.
 *
 * `typicalMax`, skorları 0–1 aralığına indirmek için kullanılır; böylece
 * eğilim analizi ve alanlar arası karşılaştırma tek bir ölçekte yapılır.
 * Değerler oyun mantığındaki puanlama formüllerinden ve üç yıldız
 * eşiklerinden türetilmiştir.
 */
export const GAME_SCORE_SCALE: Record<GameKey, { typicalMax: number; unit: string }> = {
  memory:     { typicalMax: 12,  unit: "dizi uzunluğu" },
  pairs:      { typicalMax: 280, unit: "puan" },
  pulse:      { typicalMax: 200, unit: "puan" },
  route:      { typicalMax: 200, unit: "puan" },
  difference: { typicalMax: 16,  unit: "doğru tur" },
  scan:       { typicalMax: 20,  unit: "doğru tur" },
  logic:      { typicalMax: 128, unit: "puan" },
};

/** Skoru 0–1 aralığına indirger; oyunlar arası karşılaştırmayı mümkün kılar. */
export function normalizeScore(gameKey: GameKey, score: number): number {
  const scale = GAME_SCORE_SCALE[gameKey];
  if (!scale || scale.typicalMax <= 0) return 0;
  return Math.max(0, Math.min(1, score / scale.typicalMax));
}

// ── Logic Game Constants ──
export const LOGIC_SHAPES: readonly ("circle" | "square" | "triangle" | "diamond")[] = ["circle", "square", "triangle", "diamond"];
export const LOGIC_COLORS = ["#2fa6ca", "#3bb592", "#eaa93f", "#5f7fe0", "#ec7d98"];
