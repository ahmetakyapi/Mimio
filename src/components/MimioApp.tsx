"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { GameArena, type ArenaFeedback, type ArenaStat } from "./game/GameArena";
import { DifferenceBoard, LogicBoard, MemoryBoard, PairsBoard, PulseBoard, RouteBoard, ScanBoard } from "./game/boards";
import { GameCover } from "./game/GameCover";
import {
  ARENA_KEYBOARD_HINT,
  differenceCue,
  feedbackCue,
  logicCue,
  memoryCue,
  pairsCue,
  pulseCue,
  routeCue,
  scanCue,
  type GameCue,
} from "@/lib/game-cues";
import { useTheme } from "./ThemeProvider";
import {
  EMPTY_PLATFORM_OVERVIEW,
  GAME_LABELS,
  type AppView,
  type ClientGoal,
  type ClientProfile,
  type DatabaseStatus,
  type DayKey,
  type NoteMode,
  type PlatformGameKey,
  type PlatformOverviewPayload,
  type RecentSessionEntry,
  type SessionNote,
  type SoapNoteContent,
  type TherapistProfile,
  type WeeklyPlan,
  type WeeklyPlanEntry,
} from "@/lib/platform-data";

import { type ProgressEntry } from "@/lib/therapy-program-data";

// ── Deniz ekranları ──
import { Sidebar } from "@/components/app/AppChrome";
import { CommandPalette } from "@/components/app/CommandPalette";
import { TodayScreen } from "@/components/app/TodayScreen";
import { ClientsScreen } from "@/components/app/ClientsScreen";
import { ClientDetailScreen } from "@/components/app/ClientDetailScreen";
import { WeeklyPlanScreen } from "@/components/app/WeeklyPlanScreen";
import { SettingsScreen } from "@/components/app/SettingsScreen";
import { GameLibraryScreen } from "@/components/app/GameLibraryScreen";
import { SessionReviewScreen } from "@/components/app/SessionReviewScreen";
import { SessionNotesScreen } from "@/components/app/SessionNotesScreen";
import { ProgressReportScreen } from "@/components/app/ProgressReportScreen";
import { NewClientFlow, type NewClientDraft } from "@/components/app/NewClientFlow";
import { DEFAULT_PREFS, type AppPrefs } from "@/components/app/SettingsScreen";
import { AuthScreen } from "@/components/app/AuthScreen";
import { ActivityLibraryScreen } from "@/components/app/ActivityLibraryScreen";
import { MobileTabBar, MobileMoreSheet } from "@/components/app/MobileChrome";
import { LiveSessionScreen, type SupportKind } from "@/components/app/LiveSessionScreen";
import { Dialog, SegmentedControl } from "@/components/app/primitives";
import { startOfWeek as denizWeekStart, isoDate as denizIso, INDEPENDENCE_STEPS, buildAgenda } from "@/lib/deniz-derive";

// ── Extracted modules ──
import type {
  GameKey,
  CommandKey,
  MemoryState,
  PairsState,
  PulseState,
  RouteState,
  DifferenceState,
  ScanState,
  LogicState,
  Scoreboard,
  SessionSetState,
} from "@/lib/game-types";
import {
  STORAGE_KEY,
  SESSION_CONTEXT_KEY,
  ACTIVE_THERAPIST_KEY,
  NOTES_KEY,
  WEEKLY_PLANS_KEY,
  MEMORY_TILES,
  PULSE_LABELS,
  ROUTE_COMMANDS,
  SESSION_SET_PRESETS,
  GAME_TABS,
  EMPTY_SCOREBOARD,
  DIFFICULTY_LABELS,
  GAME_DIFF_CONFIG,
  GAME_SCORE_SCALE,
  normalizeScore,
} from "@/lib/game-constants";
import {
  randomIndex,
  createMemorySequence,
  getDifficultyLevel,
  createPairsDeck,
  createRouteCommand,
  createDifferenceRound,
  createScanRound,
  mergeScoreboard,
  createLogicPuzzle,
  moveGridCursor,
} from "@/lib/game-logic";
import { formatPlayedAt, formatElapsed, getTodayString, getWeekStart, parseSessionNotes, parseWeeklyPlans } from "@/lib/format-utils";
import { GameResultOverlay } from "@/components/shared/GameResultOverlay";
import { SessionSetSummary } from "@/components/shared/SessionSetSummary";
import { ToastContainer, showToast } from "@/components/shared/ToastContainer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MilestoneContainer, checkAndShowMilestones } from "@/components/shared/MilestoneToast";
import { AchievementPanel, type AchievementStats, type EarnedAchievement } from "@/components/shared/AchievementBadge";
import { ClientComparison } from "@/components/shared/ClientComparison";
import { OnboardingTour } from "@/components/shared/OnboardingTour";



interface LiveGameModel {
  readonly idle: boolean;
  readonly cue: GameCue;
  readonly start: () => void;
  readonly stats: readonly ArenaStat[];
  readonly progress?: { readonly current: number; readonly total: number };
  readonly secondary?: { readonly label: string; readonly onClick: () => void; readonly disabled?: boolean };
  readonly result: { score: number; unit: string; stars: number } | null;
  readonly board: ReactNode;
}

interface MimioAppProps {
  initialAppView?: "login" | "register";
  onLogout?: () => void;
}

/* Mobil üst çubuktaki ekran adları — sidebar telefonda yok, başlık onun yerini alır. */

export function MimioApp({ initialAppView = "login", onLogout }: MimioAppProps = {}) {
  const { theme, preference, setTheme } = useTheme();
  // ── New multi-screen state ──
  const [activeAppView, setActiveAppView] = useState<AppView>(initialAppView);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [allNotes, setAllNotes] = useState<SessionNote[]>([]);
  const [allWeeklyPlans, setAllWeeklyPlans] = useState<WeeklyPlan[]>([]);
  /*
   * Planların senkron aynası.
   *
   * `mutateWeeklyPlan` planı closure'daki `allWeeklyPlans`ten okuyordu. Tek
   * çağrıda sorun çıkmıyor ama aynı tick içinde art arda iki çağrı (protokol
   * uygularken bir haftanın birkaç oyununu birden eklemek gibi) ikisi de aynı
   * eski diziyi görüyor, ikincisi birincisinin yazdığını eziyordu: "2 seans
   * eklendi" denip plana bir tanesi düşüyordu.
   *
   * Ref, state'i effect ile takip eder; `mutateWeeklyPlan` ayrıca kendi
   * sonucunu ref'e senkron yazar, böylece sıradaki çağrı güncel diziyi görür.
   */
  const weeklyPlansRef = useRef<WeeklyPlan[]>([]);
  useEffect(() => { weeklyPlansRef.current = allWeeklyPlans; }, [allWeeklyPlans]);
  const [noteForm, setNoteForm] = useState({ date: getTodayString(), content: "" });
  const [showNoteForm, setShowNoteForm] = useState(false);
  const [showAddClient, setShowAddClient] = useState(false);
  const [showCsvImport, setShowCsvImport] = useState(false);
  const [csvImportText, setCsvImportText] = useState("");
  const [csvImportError, setCsvImportError] = useState("");
  const [showShortcutGuide, setShowShortcutGuide] = useState(false);
  const [planWeekStart, setPlanWeekStart] = useState(getWeekStart());

  // ── Therapy Program state ──
  const THERAPY_PROGRESS_KEY = "mimio-therapy-progress-v1";
  const THERAPY_FAVORITES_KEY = "mimio-therapy-favorites-v1";
  const THERAPY_CUSTOM_NOTES_KEY = "mimio-therapy-custom-notes-v1";
  /* Plan girdileri — danışan profilinden türetilir, terapist elle değiştirebilir. */
  const [tpProgressEntries, setTpProgressEntries] = useState<ProgressEntry[]>([]);
  const [tpFavoriteActivities, setTpFavoriteActivities] = useState<string[]>([]);
  const [tpCustomNotes, setTpCustomNotes] = useState<Record<string, string>>({});

  // ── Existing state ──
  const [activeGame, setActiveGame] = useState<GameKey>("memory");
  const [scoreboard, setScoreboard] = useState<Scoreboard>(EMPTY_SCOREBOARD);
  const [platformOverview, setPlatformOverview] = useState<PlatformOverviewPayload>({ ...EMPTY_PLATFORM_OVERVIEW, database: { ...EMPTY_PLATFORM_OVERVIEW.database, message: "Bulut veri katmanı kontrol ediliyor." } });
  const [platformStatus, setPlatformStatus] = useState<DatabaseStatus | "loading">("loading");
  const [activeTherapistId, setActiveTherapistId] = useState("");
  const [activeClientId, setActiveClientId] = useState("");
  const [sessionNote, setSessionNote] = useState("");
  const [sessionStartedAt, setSessionStartedAt] = useState(() => Date.now());
  const [loginError, setLoginError] = useState("");
  const [profileFeedback, setProfileFeedback] = useState("Profiller ve seans verileri bulut veritabanından yükleniyor.");
  const [memoryCursor, setMemoryCursor] = useState(0);
  const [pairsCursor, setPairsCursor] = useState(0);
  const [pulseCursor, setPulseCursor] = useState(4);
  const [routeCursor, setRouteCursor] = useState(0);
  const [differenceCursor, setDifferenceCursor] = useState(0);
  const [scanCursor, setScanCursor] = useState(0);
  const [logicCursor, setLogicCursor] = useState(0);
  const [logicState, setLogicState] = useState<LogicState>({ puzzle: null, round: 0, score: 0, phase: "idle", message: "Matrisi analiz et ve eksik hücreyi bul.", selectedIdx: null, showResult: false });
  const [sessionSet, setSessionSet] = useState<SessionSetState | null>(null);
  const [showSessionSetPicker, setShowSessionSetPicker] = useState(false);

  /*
   * Oyun akışının aşaması. Tasarım dokümanı oyunu üç ekrana ayırıyor:
   * Kitaplık (1l/1m) → Canlı Seans (1j/1k) → Seans Sonu (1n). Uygulamada
   * üçü tek görünüme sıkışmıştı; kitaplık artık varsayılan, oyun alanı
   * yalnızca bir seans başlatıldığında açılıyor.
   */
  const [gameStage, setGameStage] = useState<"library" | "live" | "review">("library");
  const [moreOpen, setMoreOpen] = useState(false);

  /*
   * Seans sırasında kabuk gizlenir. Doküman canlı seansı ve seans sonunu
   * tam ekran veriyor: seans bir "yer" değil bir "an" — terapist o sırada
   * başka bölüme gitmiyor, çocuk ekrana bakıyor. Gezinme görünürse hem
   * dikkat dağıtıyor hem yanlışlıkla seansı terk etme riski doğuyor.
   */
  const sessionFullscreen = activeAppView === "games" && (gameStage === "live" || gameStage === "review");

  /* ── Canlı seans durumu (1j/1k) ── */
  const [sessionPaused, setSessionPaused] = useState(false);
  /* Zorluk seans içinde geçici olarak değiştirilebilir; danışan profilindeki
     varsayılanı kalıcı değiştirmiyor — terapist "bugün biraz kolaylaştıralım"
     diyebilmeli, bu bir profil kararı değil. */
  const [clientDiffOverride, setClientDiffOverride] = useState<1 | 2 | 3 | null>(null);
  const [supportCounts, setSupportCounts] = useState<Record<SupportKind, number>>({ verbal: 0, visual: 0, physical: 0 });
  /* Tur tur doğru/yanlış — sağ raydaki tepki izi bunu çiziyor. */
  const [sessionTrace, setSessionTrace] = useState<boolean[]>([]);
  /* Turlar arası gerçek tepki süreleri (ms). "Ort. tepki" ölçümünün kaynağı. */
  const [responseTimes, setResponseTimes] = useState<number[]>([]);
  const lastRoundAtRef = useRef<number | null>(null);
  const [memoryState, setMemoryState] = useState<MemoryState>({ sequence: [], input: [], flashIndex: null, score: 0, phase: "idle", message: "Oyunu başlat ve diziyi dikkatle izle." });
  const [pairsState, setPairsState] = useState<PairsState>({ tiles: [], moves: 0, pairsFound: 0, locked: false, phase: "idle", message: "Kartları aç ve eşleşen çiftleri bul." });
  const [pulseState, setPulseState] = useState<PulseState>({ activeIndex: null, round: 0, hits: 0, misses: 0, combo: 0, points: 0, phase: "idle", message: "Parmak, kalem veya ekran kalemiyle kontrollü hız denemesi yap." });
  const [routeState, setRouteState] = useState<RouteState>({ command: null, round: 0, score: 0, streak: 0, phase: "idle", history: [], message: "Gösterilen yön komutuna doğru oka bas." });
  const [differenceState, setDifferenceState] = useState<DifferenceState>({ tiles: [], oddId: null, round: 0, score: 0, phase: "idle", revealId: null, message: "Benzer kartları tara; farklı olanı seç." });
  const [scanState, setScanState] = useState<ScanState>({ tiles: [], targetLabel: "", targetId: null, round: 0, score: 0, phase: "idle", revealId: null, message: "Üstteki hedef simgeyi ızgara içinde bul." });
  const memoryTimersRef = useRef<number[]>([]);
  const pairTimersRef = useRef<number[]>([]);
  const [gameElapsed, setGameElapsed] = useState(0);
  /* Oynanan oyunun başlangıcı. Süre buradan ölçülür ve sonuç gelince durur;
     önceden sonuç ekranı açıkken de sayıyor, kayda danışanın seçildiği andan
     beri geçen süre yazılıyordu. */
  const runRef = useRef({ startedAt: 0, over: true });
  /* Seans sonu ekranının taslağı. Canlı seansta toplanan ham gözlem burada
     SOAP alanlarına dağıtılıyor; terapist boş sayfayla karşılaşmasın. */
  const [reviewSoap, setReviewSoap] = useState({ s: "", o: "", a: "", p: "" });
  const [reviewIndependence, setReviewIndependence] = useState(0);

  /* Uygulama tercihleri — cihaz başına, hidrasyondan sonra yazılır. */
  const PREFS_KEY = "mimio-prefs-v1";
  const OWNER_KEY = "mimio-device-owner-v1";
  const [prefs, setPrefs] = useState<AppPrefs>(DEFAULT_PREFS);
  const [gameTimerKey, setGameTimerKey] = useState(0);

  // ── New feature states ──
  const [difficultyPrompt, setDifficultyPrompt] = useState<{ clientId: string; clientName: string; suggestedLevel: string } | null>(null);
  const [sessionWarningDismissed, setSessionWarningDismissed] = useState(false);
  const [lastSessionId, setLastSessionId] = useState<string | null>(null);
  const [sessionWarnThreshold, setSessionWarnThreshold] = useState<number>(() => {
    try { return Number(localStorage.getItem("mimio-session-warn-min") ?? "45"); } catch { return 45; }
  });
  const [clientSearch, setClientSearch] = useState("");
  const [noteMode, setNoteMode] = useState<NoteMode>("free");
  const [soapDraft, setSoapDraft] = useState<SoapNoteContent>({ s: "", o: "", a: "", p: "" });
  const [clientGoals, setClientGoals] = useState<ClientGoal[]>([]);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [goalDraft, setGoalDraft] = useState({ title: "", description: "", targetValue: 100, deadline: "" });
  const [archiveTargetId, setArchiveTargetId] = useState<string | null>(null);
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);
  /* loadPlatformOverview'un bayat yanıt koruması — açıklama fonksiyonda. */
  const overviewSeqRef = useRef(0);
  const [showEditTherapist, setShowEditTherapist] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [savingTherapist, setSavingTherapist] = useState(false);
  const announcedAchievementsRef = useRef<Set<string>>(new Set());
  const [therapistEditDraft, setTherapistEditDraft] = useState({ displayName: "", clinicName: "", specialty: "" });
  const [isNotesLoading, setIsNotesLoading] = useState(false);

  // ── Achievement & new feature states ──
  const ACHIEVEMENTS_KEY = "mimio-achievements-v1";
  const PERFECT_GAMES_KEY = "mimio-perfect-games-v1";
  const [earnedAchievements, setEarnedAchievements] = useState<EarnedAchievement[]>([]);
  /* Tüm turları doğru tamamlanan seans sayısı — "Kusursuz Oyun" başarımının
     girdisi. Cihaz başına saklanır, skor tahtasıyla aynı ömürde. */
  const [perfectGameCount, setPerfectGameCount] = useState(0);
  const [showComparison, setShowComparison] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);

  // ── In-game feedback ──
  const [lastFeedback, setLastFeedback] = useState<ArenaFeedback | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  /* Bu turun iz kaydı (son 16 ile sınırlı `sessionTrace`ten ayrı) ve
     sonuç ekranının karşılaştırma verisi. */
  const [sessionTraceRun, setSessionTraceRun] = useState<boolean[]>([]);
  const [lastRun, setLastRun] = useState({ newBest: false, prevBest: 0, average: 0 });
  /* Kart Eşle: on kart geniş kapta 5×2 durur; dar kapta 4'lü sıralar ortalanır. */
  const [wideBoard, setWideBoard] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 700px)");
    const sync = () => setWideBoard(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const pairsCols = pairsState.tiles.length === 10 && wideBoard ? 5 : 4;

  function triggerFeedback(correct: boolean, combo = 0, points?: number) {
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    setLastFeedback({ correct, combo, timestamp: Date.now(), points: points && points > 0 ? points : undefined });
    setSessionTraceRun((t) => [...t, correct]);
    /* Tepki izi buradan besleniyor: her geri bildirim bir tur. Son 16 tur
       tutuluyor — sağ raydaki çubuk grafik o kadarını gösteriyor. */
    setSessionTrace((t) => [...t, correct].slice(-16));
    /*
     * Tepki süresi: bir önceki turdan bu yana geçen süre. Seans Sonu'ndaki
     * "Ort. tepki" alanı bugüne kadar sabit "—" gösteriyordu çünkü bu ölçüm
     * hiçbir yerde alınmıyordu. İlk tur atlanır (öncesi yok) ve 30 sn üstü
     * değerler dışarıda bırakılır: o aralık tepki değil, ara verme.
     */
    const now = Date.now();
    const since = lastRoundAtRef.current;
    lastRoundAtRef.current = now;
    if (since !== null) {
      const ms = now - since;
      if (ms > 0 && ms < 30000) setResponseTimes((r) => [...r, ms].slice(-40));
    }
    feedbackTimerRef.current = window.setTimeout(() => setLastFeedback(null), 700);
  }

  /* Tarayıcıdaki kopyayı okur; açılışta ve hesap değişince çalışır. */
  function restoreLocal() {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) setScoreboard(mergeScoreboard(JSON.parse(stored) as Partial<Scoreboard>));

      const storedContext = window.localStorage.getItem(SESSION_CONTEXT_KEY);
      if (storedContext) {
        const parsedContext = JSON.parse(storedContext) as Record<string, unknown>;
        setActiveTherapistId(typeof parsedContext.activeTherapistId === "string" ? parsedContext.activeTherapistId : "");
        setActiveClientId(typeof parsedContext.activeClientId === "string" ? parsedContext.activeClientId : "");
        setSessionNote(typeof parsedContext.sessionNote === "string" ? parsedContext.sessionNote : "");
        setSessionStartedAt(typeof parsedContext.sessionStartedAt === "number" && Number.isFinite(parsedContext.sessionStartedAt) ? parsedContext.sessionStartedAt : Date.now());
      }

      const storedActiveTherapist = window.localStorage.getItem(ACTIVE_THERAPIST_KEY);
      if (storedActiveTherapist) {
        const parsed = JSON.parse(storedActiveTherapist) as Record<string, unknown>;
        if (typeof parsed.therapistId === "string" && parsed.therapistId) {
          setActiveTherapistId(parsed.therapistId);
          setActiveAppView("dashboard");
        }
      }

      // Legacy migration: notes/plans are now DB-backed; keep localStorage as offline fallback
      const storedNotes = window.localStorage.getItem(NOTES_KEY);
      if (storedNotes) setAllNotes(parseSessionNotes(JSON.parse(storedNotes)));

      const storedPlans = window.localStorage.getItem(WEEKLY_PLANS_KEY);
      if (storedPlans) setAllWeeklyPlans(parseWeeklyPlans(JSON.parse(storedPlans)));

      const storedProgress = window.localStorage.getItem(THERAPY_PROGRESS_KEY);
      if (storedProgress) {
        const parsed = JSON.parse(storedProgress);
        if (Array.isArray(parsed)) setTpProgressEntries(parsed as ProgressEntry[]);
      }
      const storedFavs = window.localStorage.getItem(THERAPY_FAVORITES_KEY);
      if (storedFavs) { const p = JSON.parse(storedFavs); if (Array.isArray(p)) setTpFavoriteActivities(p); }
      const storedCNotes = window.localStorage.getItem(THERAPY_CUSTOM_NOTES_KEY);
      if (storedCNotes) { const p = JSON.parse(storedCNotes); if (p && typeof p === "object") setTpCustomNotes(p as Record<string, string>); }
      const storedPrefs = window.localStorage.getItem("mimio-prefs-v1");
      if (storedPrefs) { const pp = JSON.parse(storedPrefs); if (pp && typeof pp === "object") setPrefs({ ...DEFAULT_PREFS, ...pp }); }
      const storedAchievements = window.localStorage.getItem(ACHIEVEMENTS_KEY);
      if (storedAchievements) { const p = JSON.parse(storedAchievements); if (Array.isArray(p)) setEarnedAchievements(p); }
      const storedPerfect = window.localStorage.getItem(PERFECT_GAMES_KEY);
      if (storedPerfect) { const p = JSON.parse(storedPerfect); if (typeof p === "number" && Number.isFinite(p)) setPerfectGameCount(p); }
    } catch {
      setScoreboard(EMPTY_SCOREBOARD);
    }
  }
  useEffect(restoreLocal, []);

  /*
   * Aynı tarayıcıda hesap değişince önceki terapistin notu, planı ve skoru
   * yeni hesaba geçmez. Silinmez de: sunucuya gidememiş bir not olabilir,
   * sahibinin adıyla ayrılır ve o hesap yeniden girince geri gelir.
   */
  function claimDevice(therapistId: string) {
    try {
      const store = window.localStorage;
      const prev = store.getItem(OWNER_KEY);
      store.setItem(OWNER_KEY, therapistId);
      if (!prev || prev === therapistId) return;
      const keys = [STORAGE_KEY, SESSION_CONTEXT_KEY, NOTES_KEY, WEEKLY_PLANS_KEY, THERAPY_PROGRESS_KEY,
        THERAPY_FAVORITES_KEY, THERAPY_CUSTOM_NOTES_KEY, ACHIEVEMENTS_KEY, PERFECT_GAMES_KEY];
      for (const key of keys) {
        const mine = store.getItem(`${key}:${therapistId}`);
        const theirs = store.getItem(key);
        if (theirs) store.setItem(`${key}:${prev}`, theirs);
        if (mine) store.setItem(key, mine); else store.removeItem(key);
        store.removeItem(`${key}:${therapistId}`);
      }
    } catch { /* depolama kapalı */ }
    setScoreboard(EMPTY_SCOREBOARD);
    setActiveClientId("");
    setSelectedClientId(null);
    setSessionNote("");
    setAllNotes([]);
    setAllWeeklyPlans([]);
    setClientGoals([]);
    setTpProgressEntries([]);
    setTpFavoriteActivities([]);
    setTpCustomNotes({});
    setEarnedAchievements([]);
    setPerfectGameCount(0);
    setPlatformOverview((o) => ({ ...EMPTY_PLATFORM_OVERVIEW, database: o.database }));
    restoreLocal();
  }

  /*
   * Kalıcılık, hidrasyon tamamlanmadan yazmaz.
   *
   * Önceki hâlde her yazma efekti mount anında ilk (boş) durumla bir kez
   * çalışıyordu. Yukarıdaki okuma efekti localStorage'ı state'e taşısa bile
   * aynı mount'ta çalışan yazma efekti kapanışındaki eski boş değeri geri
   * yazıyor, StrictMode'un ikinci mount'unda okuma bu boşaltılmış değeri
   * görüyordu: notlar ve haftalık planlar sayfa yenilendiğinde siliniyordu.
   *
   * `hydrated` bayrağı yazmayı ilk okumadan sonraya erteler.
   */
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => { setHydrated(true); }, []);

  /* Bayrak `ref` değil `state`: ref mount sırasında zaten dolu olacağı için
     yazma efektlerinin ilk (boş) çalışmasını durduramazdı. State ise ikinci
     bir render tetikliyor; yazma o renderdaki gerçek değerlerle çalışıyor. */
  const persist = (key: string, value: unknown) => {
    if (!hydrated) return;
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* kota dolu */ }
  };

  useEffect(() => { persist(STORAGE_KEY, scoreboard); }, [scoreboard, hydrated]);
  useEffect(() => { persist(SESSION_CONTEXT_KEY, { activeTherapistId, activeClientId, sessionNote, sessionStartedAt }); }, [activeClientId, activeTherapistId, sessionNote, sessionStartedAt, hydrated]);
  useEffect(() => { if (hydrated && activeTherapistId) { try { window.localStorage.setItem(OWNER_KEY, activeTherapistId); } catch { /* depolama kapalı */ } } }, [activeTherapistId, hydrated]);
  useEffect(() => { persist(NOTES_KEY, allNotes); }, [allNotes, hydrated]);
  useEffect(() => { persist(WEEKLY_PLANS_KEY, allWeeklyPlans); }, [allWeeklyPlans, hydrated]);
  useEffect(() => { persist(THERAPY_PROGRESS_KEY, tpProgressEntries); }, [tpProgressEntries, hydrated]);
  useEffect(() => { persist(THERAPY_FAVORITES_KEY, tpFavoriteActivities); }, [tpFavoriteActivities, hydrated]);
  useEffect(() => { persist(THERAPY_CUSTOM_NOTES_KEY, tpCustomNotes); }, [tpCustomNotes, hydrated]);
  useEffect(() => { persist(ACHIEVEMENTS_KEY, earnedAchievements); }, [earnedAchievements, hydrated]);
  useEffect(() => { persist(PERFECT_GAMES_KEY, perfectGameCount); }, [perfectGameCount, hydrated]);
  useEffect(() => { persist(PREFS_KEY, prefs); }, [prefs, hydrated]);

  useEffect(() => {
    if (!activeTherapistId && !activeClientId) return;
    setSessionStartedAt(Date.now());
  }, [activeClientId, activeTherapistId]);

  // ── Game timer: starts only when a game begins ──
  useEffect(() => {
    if (gameTimerKey === 0) return;
    setGameElapsed(0);
    const startedAt = Date.now();
    runRef.current = { startedAt, over: false };
    const id = window.setInterval(() => {
      if (!runRef.current.over) setGameElapsed(Math.floor((Date.now() - startedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [gameTimerKey]);

  // ── Reset timer and close details when switching games ──
  useEffect(() => {
    setGameTimerKey(0);
    setGameElapsed(0);
  }, [activeGame]);

  useEffect(() => { void loadPlatformOverview(); }, []);


  useEffect(() => { return () => { clearMemoryTimers(); clearPairTimers(); }; }, []);

  // ── New handlers ──
  const [authBusy, setAuthBusy] = useState(false);

  /* Giriş ve kayıt tek yerde — iki ayrı form bloğu aynı çağrıyı iki kez
     yazıyordu, hata mesajları da birbirinden ayrı düşüyordu. */
  async function submitLogin(username: string, password: string) {
    if (!username) { setLoginError("Kullanıcı adı zorunludur."); return; }
    if (!password) { setLoginError("Şifre zorunludur."); return; }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/platform/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "login", username, password }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; profile?: { id: string } };
      if (!res.ok || !data.profile) { setLoginError(data.message ?? "Giriş yapılamadı."); return; }
      setLoginError("");
      handleLogin(data.profile.id);
    } catch {
      setLoginError("Sunucuya ulaşılamadı.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function submitRegister(v: { username: string; password: string; displayName: string; clinicName: string }) {
    if (!v.username) { setLoginError("Kullanıcı adı zorunludur."); return; }
    if (!v.password || v.password.length < 4) { setLoginError("Şifre en az 4 karakter olmalıdır."); return; }
    if (!v.displayName) { setLoginError("Ad soyad zorunludur."); return; }
    setAuthBusy(true);
    try {
      const res = await fetch("/api/platform/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "therapist", username: v.username, password: v.password, displayName: v.displayName, clinicName: v.clinicName }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; profile?: { id: string } };
      if (!res.ok || !data.profile) { setLoginError(data.message ?? "Kayıt oluşturulamadı."); return; }
      setLoginError("");
      handleLogin(data.profile.id);
    } catch {
      setLoginError("Sunucuya ulaşılamadı.");
    } finally {
      setAuthBusy(false);
    }
  }

  function handleLogin(therapistId: string) {
    claimDevice(therapistId);
    try { window.localStorage.setItem(ACTIVE_THERAPIST_KEY, JSON.stringify({ therapistId })); } catch { /* ignore */ }
    setActiveTherapistId(therapistId);
    setActiveAppView("dashboard");
    /*
     * Genel bakış yalnızca mount'ta çekiliyordu; o an oturum cookie'si henüz
     * yoktu ve sunucu boş yük dönüyordu. Giriş yapan kullanıcı, sayfayı elle
     * yenileyene kadar panelde sıfır görüyordu. Oturum kurulduktan sonra
     * yeniden çekmek şart.
     */
    void loadPlatformOverview();
  }

  function handleLogout() {
    try { window.localStorage.removeItem(ACTIVE_THERAPIST_KEY); } catch { /* ignore */ }
    // Sunucudaki oturum cookie'sini temizle (sonucu beklemeye gerek yok)
    void fetch("/api/platform/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "logout" }),
    }).catch(() => { /* çevrimdışı olabilir */ });
    if (onLogout) {
      onLogout();
    } else {
      setActiveAppView("login");
    }
  }

  // ── DB-backed note handlers ──
  async function handleAddNoteDB() {
    if (!selectedClientId) return;
    const content = noteMode === "soap"
      ? `[S] ${soapDraft.s}\n[O] ${soapDraft.o}\n[A] ${soapDraft.a}\n[P] ${soapDraft.p}`
      : noteForm.content.trim();
    if (!content.trim()) return;
    setIsNotesLoading(true);
    try {
      const res = await fetch("/api/platform/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          date: noteForm.date || getTodayString(),
          content,
          noteMode,
          soapContent: noteMode === "soap" ? soapDraft : undefined,
        }),
      });
      if (res.ok) {
        const { note } = (await res.json()) as { note: SessionNote };
        setAllNotes((c) => [note, ...c.filter((n) => n.id !== note.id)]);
        showToast("Not eklendi", "success");
      } else {
        // Fallback: add locally
        const note: SessionNote = {
          id: `note-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
          clientId: selectedClientId,
          therapistId: activeTherapistId,
          date: noteForm.date || getTodayString(),
          content,
          noteMode,
          soapContent: noteMode === "soap" ? soapDraft : undefined,
          createdAt: new Date().toISOString(),
        };
        setAllNotes((c) => [note, ...c]);
        showToast("Not yerel olarak eklendi", "info");
      }
    } catch {
      const note: SessionNote = {
        id: `note-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
        clientId: selectedClientId, therapistId: activeTherapistId,
        date: noteForm.date || getTodayString(), content, noteMode,
        soapContent: noteMode === "soap" ? soapDraft : undefined,
        createdAt: new Date().toISOString(),
      };
      setAllNotes((c) => [note, ...c]);
    }
    setNoteForm({ date: getTodayString(), content: "" });
    setSoapDraft({ s: "", o: "", a: "", p: "" });
    setNoteMode("free");
    setShowNoteForm(false);
    setIsNotesLoading(false);
  }

  async function handleDeleteNoteDB(noteId: string) {
    setAllNotes((c) => c.filter((n) => n.id !== noteId));
    try { await fetch(`/api/platform/notes?noteId=${noteId}`, { method: "DELETE" }); } catch { /* local already removed */ }
  }

  /*
   * Haftalık Plan ekranının tek yazma yolu: haftaya *herhangi* bir danışan
   * için tek blok ekler ya da çıkarır; hangi danışanın planı değişiyorsa
   * yalnızca o yazılır.
   */
  async function mutateWeeklyPlan(
    clientId: string,
    mutate: (days: Record<DayKey, WeeklyPlanEntry[]>) => Record<DayKey, WeeklyPlanEntry[]>,
  ) {
    const weekStartDate = denizIso(denizWeekStart(new Date()));
    const source = weeklyPlansRef.current;
    const existing = source.find((p) => p.clientId === clientId && p.weekStartDate.slice(0, 10) === weekStartDate);
    const base: Record<DayKey, WeeklyPlanEntry[]> =
      existing?.days ?? { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
    const days = mutate(base);

    const plan: WeeklyPlan = {
      id: existing?.id ?? `plan-${clientId}-${weekStartDate}`,
      clientId,
      therapistId: activeTherapistId,
      weekStartDate,
      days,
      updatedAt: new Date().toISOString(),
    };

    const idx = source.findIndex((p) => p.clientId === clientId && p.weekStartDate.slice(0, 10) === weekStartDate);
    const next = idx >= 0 ? source.map((p, i) => (i === idx ? plan : p)) : [...source, plan];
    weeklyPlansRef.current = next;
    setAllWeeklyPlans(next);

    try {
      await fetch("/api/platform/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, weekStartDate, days }),
      });
    } catch { /* yerelde kaydedildi, çevrimdışı çalışmaya devam */ }
  }

  /*
   * Seans sonu SOAP taslağını nota çevirir. Dört alan tek metinde
   * birleştirilmiyor; `soapContent` alanı zaten yapılandırılmış saklıyor.
   */
  /* Sonuç ekranındaki kısa not. Metin doğrudan gönderilir: önceki hâl formu
     doldurup aynı anda okuyor, bir önceki (boş) içeriği kaydediyordu; üstelik
     oynayan danışana değil, en son açılan dosyaya yazıyordu. */
  async function saveGameNote(text: string) {
    if (!activeClient) return;
    const content = `[${GAME_LABELS[activeGame]}] ${text}`;
    const note: SessionNote = {
      id: `note-${Date.now()}`, clientId: activeClient.id, therapistId: activeTherapistId,
      date: getTodayString(), content, createdAt: new Date().toISOString(), noteMode: "free",
    };
    setAllNotes((c) => [note, ...c]);
    try {
      const res = await fetch("/api/platform/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: note.clientId, date: note.date, content, noteMode: "free" }),
      });
      if (!res.ok) throw new Error();
      const saved = ((await res.json()) as { note: SessionNote }).note;
      setAllNotes((c) => c.map((n) => (n.id === note.id ? saved : n)));
    } catch { showToast("Not bu cihazda duruyor, sunucuya ulaşılamadı.", "warning"); }
  }

  async function handleAddNoteFromReview(clientId: string, soap: { s: string; o: string; a: string; p: string }) {
    const filled = [soap.s, soap.o, soap.a, soap.p].some((x) => x.trim());
    if (!filled) return;
    const note: SessionNote = {
      id: `note-${Date.now()}`,
      clientId,
      therapistId: activeTherapistId,
      date: new Date().toISOString().slice(0, 10),
      content: [soap.s, soap.o, soap.a, soap.p].filter(Boolean).join(" "),
      createdAt: new Date().toISOString(),
      noteMode: "soap",
      soapContent: { s: soap.s, o: soap.o, a: soap.a, p: soap.p },
    };
    setAllNotes((c) => [note, ...c]);
    showToast("Seans notu kaydedildi", "success");
    try {
      await fetch("/api/platform/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId, date: note.date, content: note.content, noteMode: "soap", soapContent: note.soapContent }),
      });
    } catch { /* yerelde kaydedildi */ }
    setReviewSoap({ s: "", o: "", a: "", p: "" });
  }

  /* Değerlendirmeye geçerken nesnel satır ölçümlerden yazılır; terapist
     boş sayfayla değil, düzeltilecek bir taslakla karşılaşır. Yargı alanları
     (S, A, P) boş bırakılır. */
  function openReview() {
    const ok = sessionTrace.filter(Boolean).length;
    const avg = responseTimes.length ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length / 1000 : null;
    const hints = ([["sözel ipucu", supportCounts.verbal], ["görsel ipucu", supportCounts.visual], ["fiziksel yardım", supportCounts.physical]] as const).filter(([, n]) => n > 0);
    const parts = sessionTrace.length === 0 ? [] : [
      `${GAME_LABELS[activeGame]}, ${DIFFICULTY_LABELS[clientDiffLevel]}. ${sessionTrace.length} turun ${ok} tanesi doğru.`,
      avg !== null ? `Ortalama tepki ${avg.toFixed(1).replace(".", ",")} sn.` : "",
      hints.length ? `Verilen destek: ${hints.map(([l, n]) => `${n} ${l}`).join(", ")}.` : "Destek verilmedi.",
      sessionNote.trim(),
    ];
    setReviewSoap({ s: "", o: parts.filter(Boolean).join(" "), a: "", p: "" });
    setReviewIndependence(0);
    setGameStage("review");
  }

  function handlePlanAddEntry(clientId: string, day: DayKey, entry: WeeklyPlanEntry) {
    void mutateWeeklyPlan(clientId, (days) => ({ ...days, [day]: [...(days[day] ?? []), entry] }));
    showToast("Seans plana eklendi", "success");
  }

  /*
   * Birden çok bloğu tek yazımda ekler.
   *
   * `handlePlanAddEntry`i döngüde çağırmak yetmiyordu: her çağrı kendi
   * POST'unu atıyor, üç istek sunucuya sırasız varıyor ve en son varan
   * diğerlerini eziyordu. Ekranda üç blok görünüyor, yenileyince bir tanesi
   * kalıyordu. Protokol uygulaması tek bir mutasyon, dolayısıyla tek istek.
   */
  function handlePlanAddEntries(
    clientId: string,
    items: readonly { day: DayKey; entry: WeeklyPlanEntry }[],
  ) {
    if (items.length === 0) return;
    void mutateWeeklyPlan(clientId, (days) => {
      const next = { ...days };
      for (const { day, entry } of items) next[day] = [...(next[day] ?? []), entry];
      return next;
    });
    showToast(`${items.length} seans plana eklendi`, "success");
  }

  function handlePlanRemoveEntry(clientId: string, day: DayKey, index: number) {
    void mutateWeeklyPlan(clientId, (days) => ({
      ...days,
      [day]: (days[day] ?? []).filter((_, i) => i !== index),
    }));
    showToast("Blok kaldırıldı", "info");
  }

  /*
   * Bir danışanı seçip oyuna geçen tek yol — Bugün, Danışanlar, Danışan
   * Detayı ve Haftalık Plan bunu kullanır.
   *
   * "Seansı Başlat" derken düğme kitaplığa değil doğrudan canlı seansa
   * açılmalı — oyun belliyse ara ekran yalnızca bir tıklama vergisiydi.
   * Oyun belirtilmemişse (profil kartındaki genel düğme) kitaplık açılır,
   * seçim orada yapılır. Her iki durumda önceki seansın ölçüm izleri
   * (tepki izi, ipucu sayaçları, duraklatma) temizlenir; taşınsalardı
   * yeni seansın kaydı yanlış olurdu.
   */
  function handleStartSessionFor(clientId: string, gameKey?: PlatformGameKey) {
    setActiveClientId(clientId);
    setSessionTrace([]); setResponseTimes([]); lastRoundAtRef.current = null; setSessionWarningDismissed(false);
    setSupportCounts({ verbal: 0, visual: 0, physical: 0 });
    setClientDiffOverride(null);
    setSessionPaused(false);
    if (gameKey) {
      setActiveGame(gameKey as GameKey);
      setGameStage("live");
    } else {
      setGameStage("library");
    }
    setActiveAppView("games");
  }

  function handleOpenClient(clientId: string) {
    setSelectedClientId(clientId);
    setActiveAppView("client-detail");
    void loadClientNotesFromDB(clientId);
    void loadClientGoals(clientId);
  }

  // ── Load notes from DB when client selected ──
  async function loadClientNotesFromDB(clientId: string) {
    try {
      const res = await fetch(`/api/platform/notes?clientId=${clientId}`);
      if (res.ok) {
        const payload = (await res.json()) as { notes?: SessionNote[] } | null;
        /* Beklenmedik gövde ekranı çökertmemeli: `notes` yoksa dizi olarak
           okumak `undefined.map` ile tüm görünümü hata sınırına düşürüyordu. */
        const notes = Array.isArray(payload?.notes) ? payload.notes : [];
        setAllNotes((c) => {
          const ids = new Set(notes.map((n) => n.id));
          const local = c.filter((n) => n.clientId !== clientId || !ids.has(n.id));
          return [...notes, ...local].sort((a, b) => b.date.localeCompare(a.date));
        });
      }
    } catch { /* keep local */ }
  }

  // ── Load plan from DB when client/week changes ──
  async function loadWeeklyPlanFromDB(clientId: string, weekStartDate: string) {
    try {
      const res = await fetch(`/api/platform/plans?clientId=${clientId}&weekStartDate=${weekStartDate}`);
      if (res.ok) {
        const payload = (await res.json()) as { plan?: WeeklyPlan | null } | null;
        const plan = payload?.plan;
        if (plan?.days) {
          setAllWeeklyPlans((c) => {
            const idx = c.findIndex((p) => p.clientId === clientId && p.weekStartDate === weekStartDate);
            if (idx >= 0) return c.map((p, i) => i === idx ? plan : p);
            return [...c, plan];
          });
        }
      }
    } catch { /* keep local */ }
  }

  // ── Goals handlers ──
  async function loadClientGoals(clientId: string) {
    try {
      const res = await fetch(`/api/platform/goals?clientId=${clientId}`);
      if (res.ok) {
        const payload = (await res.json()) as { goals?: ClientGoal[] } | null;
        setClientGoals(Array.isArray(payload?.goals) ? payload.goals : []);
      }
    } catch { setClientGoals([]); }
  }

  async function handleAddGoal() {
    if (!selectedClientId || !goalDraft.title.trim()) return;
    try {
      const res = await fetch("/api/platform/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: selectedClientId,
          title: goalDraft.title.trim(),
          description: goalDraft.description.trim() || undefined,
          targetValue: goalDraft.targetValue,
          deadline: goalDraft.deadline || undefined,
        }),
      });
      if (res.ok) {
        const { goal } = (await res.json()) as { goal: ClientGoal };
        setClientGoals((c) => [...c, goal]);
        setGoalDraft({ title: "", description: "", targetValue: 100, deadline: "" });
        setShowGoalForm(false);
        showToast("Hedef eklendi", "success");
      }
    } catch { showToast("Hedef eklenemedi", "warning"); }
  }

  async function handleUpdateGoalProgress(goalId: string, currentValue: number) {
    try {
      const res = await fetch("/api/platform/goals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId, currentValue }),
      });
      if (res.ok) {
        const { goal } = (await res.json()) as { goal: ClientGoal };
        setClientGoals((c) => c.map((g) => g.id === goalId ? goal : g));
        showToast(`İlerleme %${currentValue} oldu.`, "success");
      }
    } catch { /* ignore */ }
  }

  async function handleDeleteGoal(goalId: string) {
    setClientGoals((c) => c.filter((g) => g.id !== goalId));
    try { await fetch(`/api/platform/goals?goalId=${goalId}`, { method: "DELETE" }); } catch { /* local removed */ }
  }

  // ── Archive client ──
  async function handleArchiveClient(clientId: string) {
    setArchiveTargetId(null);
    try {
      await fetch("/api/platform/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "archive-client", clientId }),
      });
      await loadPlatformOverview();
      showToast("Danışan arşivlendi", "info");
    } catch { showToast("Arşivleme başarısız", "warning"); }
  }

  // ── Update therapist profile ──
  async function handleUpdateTherapist() {
    /*
     * Önceki sürüm oturum yoksa sessizce return ediyor, hatalı yanıtta da
     * hiçbir şey söylemiyordu: düğmeye basınca "hiçbir işlem olmuyor" gibi
     * görünmesinin sebebi buydu. Artık her yol bir geri bildirim üretir.
     */
    const name = therapistEditDraft.displayName.trim();
    if (!activeTherapistId) {
      showToast("Oturum bilgisi okunamadı. Çıkış yapıp tekrar girin.", "warning");
      return;
    }
    if (!name) {
      showToast("Ad soyad boş bırakılamaz.", "warning");
      return;
    }
    setSavingTherapist(true);
    try {
      const res = await fetch("/api/platform/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "update-therapist",
          therapistId: activeTherapistId,
          displayName: name,
          clinicName: therapistEditDraft.clinicName,
          specialty: therapistEditDraft.specialty,
        }),
      });
      const payload = (await res.json().catch(() => null)) as { profile?: TherapistProfile; message?: string } | null;
      if (!res.ok) {
        showToast(payload?.message ?? "Profil güncellenemedi.", "warning");
        return;
      }
      await loadPlatformOverview();
      setShowEditTherapist(false);
      showToast("Profil güncellendi.", "success");
    } catch {
      showToast("Sunucuya ulaşılamadı, profil güncellenemedi.", "warning");
    } finally {
      setSavingTherapist(false);
    }
  }

  /*
   * Üç adımlı sihirbazın çıktısı. Eski tek-form akışı yalnızca dört alan
   * topluyordu; sihirbaz doğum tarihi, uygulama alanı (etiket), sıklık ve
   * bağımsızlık düzeyini de getiriyor.
   */
  async function handleCreateClientFromFlow(draft: NewClientDraft) {
    const displayName = draft.displayName.trim();
    if (!displayName) return;

    const created = await createProfileInBackend(
      {
        kind: "client",
        displayName,
        ageGroup: draft.ageGroup,
        primaryGoal: draft.primaryGoal,
        supportLevel: INDEPENDENCE_STEPS[draft.independence - 1] ?? "Sözel İpucu",
      },
      "Danışan kaydedilemedi.",
    );

    if (created) {
      /*
       * Sihirbazın topladığı ama create uç noktasının almadığı alanlar:
       * doğum tarihi, uygulama alanı (etiket) ve zorluk. Daha önce burada
       * sessizce çöpe gidiyordu — üç adımlık formu dolduran terapist,
       * profili açınca alanların yarısını boş buluyordu.
       */
      try {
        await fetch("/api/platform/profiles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: "update-client",
            clientId: created.id,
            tags: draft.area ? [draft.area] : [],
            birthDate: draft.birthDate || null,
            difficultyLevel: draft.difficultyLevel,
          }),
        });
      } catch { /* profil oluştu; kalan alanlar detaydan tamamlanabilir */ }
      await loadPlatformOverview();
      showToast(`${displayName} eklendi`, "success");
    }
    setShowAddClient(false);
  }

  // ── Export all sessions as CSV ──
  function handleExportSessionsCSV() {
    const headers = ["Tarih", "Saat", "Terapist", "Danışan", "Oyun", "Skor", "Süre (sn)", "Not"];
    const rows = platformOverview.recentSessions.map(s => {
      const d = new Date(s.playedAt);
      const date = d.toLocaleDateString("tr-TR");
      const time = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
      return [
        date, time,
        s.therapistName,
        s.clientName,
        s.gameLabel,
        s.score,
        s.durationSeconds ?? "",
        (s.sessionNote ?? "").replace(/"/g, '""'),
      ].map(v => `"${v}"`).join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mimio-seanslar-${getTodayString()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${rows.length} seans CSV olarak indirildi`, "success");
  }

  // ── Save satisfaction rating ──
  async function handleSaveSatisfaction(rating: number) {
    if (!lastSessionId) return;
    try {
      await fetch("/api/platform/sessions", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: lastSessionId, satisfactionRating: rating }),
      });
    } catch { /* ignore */ }
  }

  // ── Update client difficulty ──
  async function handleUpdateClientDifficulty(clientId: string, difficultyLevel: string) {
    try {
      await fetch("/api/platform/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "update-client", clientId, difficultyLevel }),
      });
      await loadPlatformOverview();
      showToast(`Zorluk düzeyi "${difficultyLevel}" olarak güncellendi`, "success");
    } catch { /* ignore */ }
    setDifficultyPrompt(null);
  }

  // ── CSV export ──
  function handleExportClientsCsv() {
    const headers = ["Ad", "Yaş Grubu", "Birincil Hedef", "Destek Düzeyi", "Zorluk Düzeyi", "Seans Sayısı", "Son Aktif"];
    const rows = clientOptions.map(c => {
      const sessions = platformOverview.recentSessions.filter(s => s.clientId === c.id);
      return [
        `"${c.displayName}"`,
        `"${c.ageGroup ?? ""}"`,
        `"${c.primaryGoal ?? ""}"`,
        `"${c.supportLevel ?? ""}"`,
        `"${c.difficultyLevel ?? ""}"`,
        sessions.length,
        `"${c.lastActiveAt?.slice(0, 10) ?? ""}"`,
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `mimio-danisanlar-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("CSV dışa aktarıldı", "success");
  }

  /*
   * Seans Notları ekranının dışa aktarımı. Ekran daha önce "PDF Olarak İndir"
   * deyip danışan listesinin CSV'sini indiriyordu — etiket de içerik de
   * yanlıştı. Notların kendisi SOAP alanlarıyla birlikte iner.
   */
  function handleExportNotesCsv() {
    const headers = ["Tarih", "Danışan", "Biçim", "Sübjektif", "Objektif", "Değerlendirme", "Plan", "Not"];
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = allNotes.filter((n) => n.therapistId === activeTherapistId || clientOptions.some((c) => c.id === n.clientId)).map((n) => {
      const clientName = clientOptions.find((c) => c.id === n.clientId)?.displayName ?? "";
      return [
        n.date.slice(0, 10),
        clientName,
        n.noteMode === "soap" ? "SOAP" : "Serbest",
        n.soapContent?.s ?? "",
        n.soapContent?.o ?? "",
        n.soapContent?.a ?? "",
        n.soapContent?.p ?? "",
        n.soapContent ? "" : n.content,
      ].map(esc).join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `mimio-notlar-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${rows.length} not CSV olarak indirildi`, "success");
  }

  // ── CSV import ──
  async function handleImportCsv() {
    setCsvImportError("");
    const lines = csvImportText.trim().split("\n").map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) { setCsvImportError("En az bir veri satırı gerekli (başlık + 1 danışan)."); return; }
    const dataLines = lines.slice(1); // skip header
    let importedCount = 0;
    for (const line of dataLines) {
      const cols = line.split(",").map(c => c.replace(/^"|"$/g, "").trim());
      const [displayName, ageGroup, primaryGoal, supportLevel] = cols;
      if (!displayName) continue;
      await createProfileInBackend(
        { kind: "client", displayName, ageGroup: ageGroup ?? "", primaryGoal: primaryGoal ?? "", supportLevel: supportLevel ?? "" },
        ""
      );
      importedCount++;
    }
    if (importedCount > 0) {
      await loadPlatformOverview();
      showToast(`${importedCount} danışan içe aktarıldı`, "success");
      setShowCsvImport(false);
      setCsvImportText("");
    } else {
      setCsvImportError("Hiç geçerli danışan satırı bulunamadı.");
    }
  }

  // ── Therapy Program handlers ──







  // ── Load notes & goals from DB when client changes ──
  useEffect(() => {
    if (!selectedClientId) return;
    void loadClientNotesFromDB(selectedClientId);
    void loadClientGoals(selectedClientId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClientId]);

  // ── Danışan/hafta değişince planı tazele (DB → allWeeklyPlans) ──
  useEffect(() => {
    if (!selectedClientId) return;
    void loadWeeklyPlanFromDB(selectedClientId, planWeekStart);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClientId, planWeekStart]);

  // ── Existing helpers ──
  function clearMemoryTimers() { memoryTimersRef.current.forEach((timer) => window.clearTimeout(timer)); memoryTimersRef.current = []; }
  function clearPairTimers() { pairTimersRef.current.forEach((timer) => window.clearTimeout(timer)); pairTimersRef.current = []; }

  /*
   * Bu haftanın TÜM planları. Daha önce plan yalnızca bir danışanın
   * detayına girildiğinde (`loadWeeklyPlanFromDB`) tek tek geliyordu;
   * Bugün'ün çizelgesi, Danışanlar'daki "Sıradaki" sütunu ve Haftalık
   * Plan ızgarası girişte boş kalıyordu.
   */
  async function loadWeekPlansFromDB() {
    const weekStartDate = denizIso(denizWeekStart(new Date()));
    try {
      const res = await fetch(`/api/platform/plans?weekStartDate=${weekStartDate}`);
      if (!res.ok) return;
      const payload = (await res.json()) as { plans?: WeeklyPlan[] } | null;
      const plans = Array.isArray(payload?.plans) ? payload.plans : [];
      if (plans.length === 0) return;
      setAllWeeklyPlans((current) => {
        const merged = [...current];
        for (const p of plans) {
          const idx = merged.findIndex(
            (x) => x.clientId === p.clientId && x.weekStartDate.slice(0, 10) === p.weekStartDate.slice(0, 10),
          );
          if (idx >= 0) merged[idx] = p;
          else merged.push(p);
        }
        return merged;
      });
    } catch { /* çevrimdışı — yerel plan durumu geçerli kalır */ }
  }

  /* Tüm danışanların notları — Seans Notları akışı zaman bazlı okur; yalnızca
     detayı açılmış danışanın notlarıyla akış eksik kalıyordu. */
  async function loadAllNotesFromDB() {
    try {
      const res = await fetch("/api/platform/notes");
      if (!res.ok) return;
      const payload = (await res.json()) as { notes?: SessionNote[] } | null;
      const notes = Array.isArray(payload?.notes) ? payload.notes : [];
      if (notes.length === 0) return;
      setAllNotes((current) => {
        const ids = new Set(notes.map((n) => n.id));
        const local = current.filter((n) => !ids.has(n.id));
        return [...notes, ...local].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      });
    } catch { /* çevrimdışı — yereldekiler geçerli */ }
  }

  async function loadPlatformOverview() {
    /*
     * Bayat yanıt koruması. Mount'taki oturumsuz istek (Neon soğuksa) saniyeler
     * sürebiliyor; kullanıcı bu arada giriş yaptıysa geç gelen "authenticated:
     * false" yanıtı taze oturumu görüp login ekranına geri fırlatıyordu —
     * giriş bazen tutuyor, bazen sessizce geri sekiyordu. Yalnızca en son
     * başlatılan isteğin yanıtı state'e işlenir.
     */
    const seq = ++overviewSeqRef.current;
    try {
      const response = await fetch("/api/platform/overview", { cache: "no-store" });
      if (!response.ok) throw new Error("Platform overview alınamadı.");
      const payload = (await response.json()) as PlatformOverviewPayload;
      if (seq !== overviewSeqRef.current) return payload;
      setPlatformOverview(payload);
      setPlatformStatus(payload.database.status);
      if (payload.authenticated !== false) {
        void loadWeekPlansFromDB();
        void loadAllNotesFromDB();
      }
      // Yerelde oturum görünüyor ama sunucu cookie'si geçersizse (süre dolmuş
      // veya eski sürümden kalma) kullanıcıyı girişe yönlendir.
      if (payload.authenticated === false) {
        let hasLocalSession = false;
        try { hasLocalSession = Boolean(window.localStorage.getItem(ACTIVE_THERAPIST_KEY)); } catch { /* ignore */ }
        if (hasLocalSession) {
          try { window.localStorage.removeItem(ACTIVE_THERAPIST_KEY); } catch { /* ignore */ }
          setActiveTherapistId("");
          setActiveAppView("login");
        }
      }
      return payload;
    } catch {
      if (seq !== overviewSeqRef.current) return null;
      setPlatformStatus("error");
      setPlatformOverview({ ...EMPTY_PLATFORM_OVERVIEW, database: { configured: false, status: "error", provider: "PostgreSQL / Neon", message: "Sunucu durumu okunamadı. Lütfen sayfayı yenileyin." } });
      return null;
    }
  }

  async function resolvePlatformStatus() {
    if (platformStatus !== "loading") return platformStatus;
    const payload = await loadPlatformOverview();
    return payload?.database.status ?? "error";
  }


  async function createProfileInBackend(body: Record<string, string>, fallbackMessage: string): Promise<TherapistProfile | ClientProfile | null> {
    const nextPlatformStatus = await resolvePlatformStatus();
    if (nextPlatformStatus !== "online") { setProfileFeedback(fallbackMessage); return null; }
    try {
      const response = await fetch("/api/platform/profiles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        const nextStatus = response.status === 409 ? "schema_missing" : response.status === 503 ? "not_configured" : "error";
        setPlatformStatus(nextStatus);
        setPlatformOverview((current) => ({ ...current, database: { configured: nextStatus !== "not_configured", status: nextStatus, provider: "PostgreSQL / Neon", message: payload?.message ?? "Profil kaydı sırasında bir hata oluştu." } }));
        setProfileFeedback(payload?.message ?? fallbackMessage);
        return null;
      }
      const payload = (await response.json()) as { profile: TherapistProfile | ClientProfile };
      await loadPlatformOverview();
      return payload.profile;
    } catch {
      setPlatformStatus("error");
      setProfileFeedback(fallbackMessage);
      return null;
    }
  }


  async function syncScoreToBackend(game: GameKey, nextScore: number, metadata: Record<string, unknown>, sessionEntry: RecentSessionEntry) {
    const nextPlatformStatus = await resolvePlatformStatus();
    if (nextPlatformStatus !== "online") return;
    try {
      const response = await fetch("/api/platform/sessions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ therapistName: sessionEntry.therapistName, clientId: sessionEntry.clientId ?? undefined, clientName: sessionEntry.clientName, gameKey: game, score: nextScore, source: "web-app", playedAt: sessionEntry.playedAt, sessionNote: sessionEntry.sessionNote ?? undefined, durationSeconds: sessionEntry.durationSeconds ?? undefined, metadata }) });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string } | null;
        const nextStatus = response.status === 409 ? "schema_missing" : response.status === 503 ? "not_configured" : "error";
        setPlatformStatus(nextStatus);
        setPlatformOverview((current) => ({ ...current, database: { configured: nextStatus !== "not_configured", status: nextStatus, provider: "PostgreSQL / Neon", message: payload?.message ?? "Bulut kaydı sırasında bir hata oluştu." } }));
        return;
      }
      const data = (await response.json().catch(() => null)) as { id?: string } | null;
      if (data?.id) setLastSessionId(data.id);
      await loadPlatformOverview();
    } catch {
      setPlatformStatus("error");
    }
  }

  // Approximate high-score thresholds per game (≥ this = strong performance)
  function commitScore(game: GameKey, nextScore: number, metadata: Record<string, unknown> = {}) {
    const playedAt = new Date().toISOString();
    const durationSeconds = Math.max(1, Math.round((Date.now() - (runRef.current.startedAt || sessionStartedAt)) / 1000));
    runRef.current.over = true;
    const sessionEntry: RecentSessionEntry = {
      id: `session-${playedAt}-${game}-${Math.random().toString(16).slice(2, 8)}`,
      therapistId: activeTherapist?.id ?? null,
      therapistName: activeTherapist?.displayName ?? "Terapist",
      clientId: activeClient?.id ?? null,
      clientName: activeClient?.displayName ?? "Danışan",
      gameKey: game, gameLabel: GAME_LABELS[game], score: nextScore, source: "web-app", playedAt,
      sessionNote: sessionNote.trim() || null, durationSeconds,
    };
    /*
     * Kusursuz oyun: seansın tüm turları doğru. `perfectGames` sayacı daha
     * önce sabit 0 yazılıyordu — "Kusursuz Oyun" başarımı hiç kazanılamıyordu.
     * Gerçek tur izinden hesaplanıyor; en az üç tur şartı, tek turluk bir
     * seansın kusursuz sayılmasını engelliyor.
     */
    const perfectRun = sessionTrace.length >= 3 && sessionTrace.every(Boolean);
    if (perfectRun) setPerfectGameCount((n) => n + 1);

    /* Karşılaştırma verisi bu kayıttan önceki hâlden alınır; sonradan
       okununca her sonuç kendisiyle kıyaslanıp "yeni rekor" görünüyordu. */
    const past = platformOverview.recentSessions.filter((x) => x.gameKey === game && x.clientId === activeClient?.id);
    /* Rekor danışana aittir, cihaza değil: skor tablosu bütün danışanların
       skorunu birlikte tutar. */
    const prevBest = past.length ? Math.max(...past.map((x) => x.score)) : 0;
    setLastRun({
      prevBest,
      newBest: past.length > 0 && nextScore > prevBest,
      average: past.length ? Math.round(past.reduce((sum, x) => sum + x.score, 0) / past.length) : 0,
    });
    setScoreboard((current) => {
      const entry = current[game];
      return { ...current, [game]: { ...entry, best: Math.max(entry.best, nextScore), last: nextScore, plays: entry.plays + 1 } };
    });

    /*
     * Kilometre taşı bildirimleri. `checkAndShowMilestones` yazılmış ama
     * hiçbir yerden çağrılmıyordu; 10./25./50. seans, seri ve yeni rekor
     * kutlamalarının hiçbiri görünmüyordu. Seans sayısı bu kaydı da
     * içermeli, o yüzden +1.
     */
    if (nextScore > 0) {
      checkAndShowMilestones({
        totalSessions: effectiveSessionCount + 1,
        sessionStreak,
        completedAllGames: (() => {
          const played = new Set(platformOverview.recentSessions.map((x) => x.gameKey));
          return !played.has(game) && played.size === GAME_TABS.length - 1;
        })(),
      });
    }
    // ── Adaptive difficulty suggestion ──
    if (activeClient && nextScore > 0) {
      /* Oyunların puan ölçekleri farklı; eşik 0-1 arasındaki ortak ölçekte aranır. */
      const high = (score: number) => normalizeScore(game, score) >= 0.8;
      const recentForGame = platformOverview.recentSessions
        .filter((s) => s.clientId === activeClient.id && s.gameKey === game)
        .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
        .slice(0, 2);
      const allHigh = recentForGame.length >= 2 && recentForGame.every((s) => high(s.score)) && high(nextScore);
      if (allHigh) {
        const currentLevel = getDifficultyLevel(activeClient.difficultyLevel);
        if (currentLevel < 3) {
          const nextLabel = DIFFICULTY_LABELS[(currentLevel + 1) as 1 | 2 | 3];
          setTimeout(() => setDifficultyPrompt({ clientId: activeClient.id, clientName: activeClient.displayName, suggestedLevel: nextLabel }), 2200);
        }
      }
    }
    void syncScoreToBackend(game, nextScore, metadata, sessionEntry);
    // ── Session Set tracking ──
    setSessionSet(cur => {
      if (!cur || cur.phase === "finished") return cur;
      if (cur.games[cur.currentIndex] !== game) return cur;
      const newEntry = { gameKey: game, score: nextScore, label: GAME_LABELS[game] };
      const newEntries = [...cur.entries, newEntry];
      const isLast = cur.currentIndex >= cur.games.length - 1;
      if (isLast) return { ...cur, entries: newEntries, phase: "finished" };
      return { ...cur, entries: newEntries };
    });
  }

  function startSessionSet(preset: typeof SESSION_SET_PRESETS[number]) {
    setShowSessionSetPicker(false);
    setSessionSet({ presetLabel: preset.label, games: preset.games as GameKey[], currentIndex: 0, entries: [], phase: "running" });
    setActiveGame(preset.games[0] as GameKey);
  }

  function startCustomSessionSet(label: string, games: GameKey[]) {
    setSessionSet({ presetLabel: label, games, currentIndex: 0, entries: [], phase: "running" });
    setActiveGame(games[0]);
  }

  function advanceSessionSet() {
    if (!sessionSet) return;
    const nextIndex = sessionSet.currentIndex + 1;
    if (nextIndex >= sessionSet.games.length) return;
    const nextGame = sessionSet.games[nextIndex];
    setSessionSet(cur => cur ? { ...cur, currentIndex: nextIndex } : null);
    setActiveGame(nextGame);
    setTimeout(() => {
      if (nextGame === "memory") startMemoryGame();
      else if (nextGame === "pairs") startPairsGame();
      else if (nextGame === "pulse") startPulseGame();
      else if (nextGame === "route") startRouteGame();
      else if (nextGame === "difference") startDifferenceGame();
      else if (nextGame === "scan") startScanGame();
      else if (nextGame === "logic") startLogicGame();
    }, 350);
  }

  function playMemorySequence(nextSequence: number[], carriedScore = 0) {
    clearMemoryTimers();
    setMemoryState({ sequence: nextSequence, input: [], flashIndex: null, score: carriedScore, phase: "showing", message: "Deseni izle. Işıklar birazdan sende olacak." });
    nextSequence.forEach((item, index) => {
      const showDelay = 320 + index * 720;
      const hideDelay = showDelay + 360;
      memoryTimersRef.current.push(window.setTimeout(() => setMemoryState((current) => ({ ...current, flashIndex: item })), showDelay));
      memoryTimersRef.current.push(window.setTimeout(() => setMemoryState((current) => ({ ...current, flashIndex: null })), hideDelay));
    });
    memoryTimersRef.current.push(window.setTimeout(() => setMemoryState((current) => ({ ...current, flashIndex: null, phase: "ready", message: "Sırayı tekrar et. Yanlış seçimde tur kapanır." })), 360 + nextSequence.length * 720));
  }

  /** Her oyun temiz başlar: doğruluk, tepki süresi ve not taslağı yalnız bu oyunu anlatır. */
  function beginRun() {
    setGameTimerKey((k) => k + 1);
    setSessionTraceRun([]);
    setSessionTrace([]);
    setResponseTimes([]);
    lastRoundAtRef.current = null;
  }

  function startMemoryGame() { beginRun(); setMemoryCursor(0); playMemorySequence(createMemorySequence(GAME_DIFF_CONFIG.memory.startLength[clientDiffLevel - 1]), 0); }
  function replayMemorySequence() { if (memoryState.sequence.length === 0) return; playMemorySequence(memoryState.sequence, memoryState.score); }

  function handleMemoryPick(index: number) {
    if (memoryState.phase !== "ready") return;
    const expected = memoryState.sequence[memoryState.input.length];
    const nextInput = [...memoryState.input, index];
    if (index !== expected) {
      triggerFeedback(false);
      commitScore("memory", memoryState.score, { phase: "finished", sequenceLength: memoryState.sequence.length, inputLength: nextInput.length });
      setMemoryState((current) => ({ ...current, input: nextInput, flashIndex: expected, phase: "finished", message: `Tur bitti. Kaydedilen skor ${current.score}. Doğru düğme parlıyordu.` }));
      return;
    }
    triggerFeedback(true);
    if (nextInput.length === memoryState.sequence.length) {
      const nextScore = memoryState.sequence.length;
      const expandedSequence = [...memoryState.sequence, randomIndex(MEMORY_TILES.length, memoryState.sequence.at(-1))];
      setMemoryState((current) => ({ ...current, input: nextInput, flashIndex: index, score: nextScore, phase: "success", message: `Harika. Seri ${nextScore} oldu; bir sonraki katman hazırlanıyor.` }));
      memoryTimersRef.current.push(window.setTimeout(() => playMemorySequence(expandedSequence, nextScore), 760));
      return;
    }
    setMemoryState((current) => ({ ...current, input: nextInput, flashIndex: index, message: `${nextInput.length}/${current.sequence.length} adım doğru. Devam et.` }));
    memoryTimersRef.current.push(window.setTimeout(() => setMemoryState((current) => ({ ...current, flashIndex: null })), 220));
  }

  function startPairsGame() {
    const cfg = GAME_DIFF_CONFIG.pairs;
    const pairCount = cfg.pairCount[clientDiffLevel - 1];
    beginRun(); clearPairTimers(); setPairsCursor(0);
    setPairsState({ tiles: createPairsDeck(pairCount), moves: 0, pairsFound: 0, locked: false, phase: "playing", message: "Kartları aç ve aynı simgeleri eşleştir." });
  }

  function hideMismatchedPairs() { setPairsState((current) => ({ ...current, locked: false, tiles: current.tiles.map((tile) => (tile.matched ? tile : { ...tile, revealed: false })), message: "Kartlar kapandı. Şimdi doğru çifti bul." })); }

  function handlePairsPick(index: number) {
    if (pairsState.phase !== "playing" || pairsState.locked) return;
    const clickedTile = pairsState.tiles[index];
    if (!clickedTile || clickedTile.matched || clickedTile.revealed) return;
    const nextTiles = pairsState.tiles.map((tile, tileIndex) => tileIndex === index ? { ...tile, revealed: true } : tile);
    const openTiles = nextTiles.filter((tile) => tile.revealed && !tile.matched);
    if (openTiles.length < 2) { setPairsState((current) => ({ ...current, tiles: nextTiles, message: "Bir kart daha aç ve eşini bul." })); return; }
    const nextMoves = pairsState.moves + 1;
    const isMatch = openTiles[0].label === openTiles[1].label;
    /* Ölçüm rayı ve tepki izi bu oyunda boş kalıyordu: hamle de bir turdur. */
    triggerFeedback(isMatch);
    if (isMatch) {
      const matchedTiles = nextTiles.map((tile) => tile.revealed && !tile.matched ? { ...tile, matched: true } : tile);
      const nextPairsFound = pairsState.pairsFound + 1;
      const totalPairs = pairsState.tiles.length / 2;
      if (nextPairsFound >= totalPairs) {
        const finalScore = Math.max(50, 280 - nextMoves * 7);
        commitScore("pairs", finalScore, { phase: "finished", moves: nextMoves, pairsFound: nextPairsFound });
        setPairsState({ tiles: matchedTiles, moves: nextMoves, pairsFound: nextPairsFound, locked: false, phase: "finished", message: `Tüm çiftler bulundu. Final skor ${finalScore}.` });
        return;
      }
      setPairsState({ tiles: matchedTiles, moves: nextMoves, pairsFound: nextPairsFound, locked: false, phase: "playing", message: `Doğru çift bulundu. ${nextPairsFound}/${totalPairs} tamamlandı.` });
      return;
    }
    setPairsState({ tiles: nextTiles, moves: nextMoves, pairsFound: pairsState.pairsFound, locked: true, phase: "playing", message: "Eşleşme olmadı. Kartlar birazdan kapanacak." });
    pairTimersRef.current.push(window.setTimeout(() => hideMismatchedPairs(), GAME_DIFF_CONFIG.pairs.hideMs[clientDiffLevel - 1]));
  }

  function startPulseGame() {
    beginRun(); setPulseCursor(4);
    setPulseState({ activeIndex: randomIndex(PULSE_LABELS.length), round: 1, hits: 0, misses: 0, combo: 0, points: 0, phase: "playing", message: "Işıklanan hedefe ritmi bozmadan dokun." });
  }

  function handlePulsePick(index: number) {
    if (pulseState.phase !== "playing" || pulseState.activeIndex === null) return;
    const isHit = index === pulseState.activeIndex;
    const nextRound = pulseState.round + 1;
    const nextHits = pulseState.hits + (isHit ? 1 : 0);
    const nextMisses = pulseState.misses + (isHit ? 0 : 1);
    const nextCombo = isHit ? pulseState.combo + 1 : 0;
    const nextPoints = Math.max(0, pulseState.points + (isHit ? 12 + pulseState.combo * 2 : -4));
    triggerFeedback(isHit, nextCombo, isHit ? 12 + pulseState.combo * 2 : -4);
    const pulseRounds = GAME_DIFF_CONFIG.pulse.rounds[clientDiffLevel - 1];
    if (nextRound > pulseRounds) {
      commitScore("pulse", nextPoints, { phase: "finished", round: pulseRounds, hits: nextHits, misses: nextMisses });
      setPulseState({ activeIndex: pulseState.activeIndex, round: pulseRounds, hits: nextHits, misses: nextMisses, combo: nextCombo, points: nextPoints, phase: "finished", message: `Set tamamlandı. ${nextHits} doğru hedef ve ${nextPoints} puan toplandı.` });
      return;
    }
    setPulseState({ activeIndex: randomIndex(PULSE_LABELS.length, pulseState.activeIndex), round: nextRound, hits: nextHits, misses: nextMisses, combo: nextCombo, points: nextPoints, phase: "playing", message: isHit ? `Temiz vuruş. Seri ${nextCombo}, puan ${nextPoints}.` : `Hedef değişti. Hata sayısı ${nextMisses}, puan ${nextPoints}.` });
  }

  function startRouteGame() { beginRun(); setRouteCursor(0); setRouteState({ command: createRouteCommand(), round: 1, score: 0, streak: 0, phase: "playing", history: [], message: "Ortadaki komutu oku ve doğru yön düğmesine bas." }); }

  function handleRoutePick(command: CommandKey) {
    if (routeState.phase !== "playing" || !routeState.command) return;
    const isCorrect = command === routeState.command;
    const nextRound = routeState.round + 1;
    const nextStreak = isCorrect ? routeState.streak + 1 : 0;
    const nextScore = Math.max(0, routeState.score + (isCorrect ? 14 + routeState.streak * 3 : -5));
    const nextHistory = [...routeState.history, routeState.command];
    triggerFeedback(isCorrect, nextStreak, isCorrect ? 14 + routeState.streak * 3 : -5);
    const routeRounds = GAME_DIFF_CONFIG.route.rounds[clientDiffLevel - 1];
    if (nextRound > routeRounds) {
      commitScore("route", nextScore, { phase: "finished", round: routeRounds, streak: nextStreak, historyLength: nextHistory.length });
      setRouteState({ command: routeState.command, round: routeRounds, score: nextScore, streak: nextStreak, phase: "finished", history: nextHistory, message: `Komut seti tamamlandı. Final skor ${nextScore}.` });
      return;
    }
    setRouteState({ command: createRouteCommand(routeState.command), round: nextRound, score: nextScore, streak: nextStreak, phase: "playing", history: nextHistory, message: isCorrect ? `Doğru yön. Seri ${nextStreak}, puan ${nextScore}.` : `Yanlış yön. Seri sıfırlandı, puan ${nextScore}.` });
  }

  function startDifferenceGame() {
    beginRun();
    const round = createDifferenceRound(1);
    setDifferenceCursor(0);
    setDifferenceState({ ...round, round: 1, score: 0, phase: "playing", revealId: null, message: "Altı kartı tara; farklı olanı seç." });
  }

  function handleDifferencePick(tileId: string) {
    if (differenceState.phase !== "playing") return;
    const isCorrect = tileId === differenceState.oddId;
    triggerFeedback(isCorrect, 0, isCorrect ? 1 : 0);
    if (!isCorrect) {
      commitScore("difference", differenceState.score, { phase: "finished", round: differenceState.round, revealId: differenceState.oddId });
      setDifferenceState((current) => ({ ...current, phase: "finished", revealId: current.oddId, message: `Tur bitti. Kaydedilen skor ${current.score}. İşaretlenen kart doğru değildi.` }));
      return;
    }
    const diffRounds = GAME_DIFF_CONFIG.difference.rounds[clientDiffLevel - 1];
    if (differenceState.round >= diffRounds) {
      const finalScore = differenceState.score + 1;
      commitScore("difference", finalScore, { phase: "finished", round: diffRounds, revealId: differenceState.oddId });
      setDifferenceState((current) => ({ ...current, score: finalScore, phase: "finished", revealId: current.oddId, message: `Tüm turları geçtin. Final skor ${finalScore}.` }));
      return;
    }
    const nextRoundNumber = differenceState.round + 1;
    const nextRound = createDifferenceRound(nextRoundNumber);
    setDifferenceState({ ...nextRound, round: nextRoundNumber, score: differenceState.score + 1, phase: "playing", revealId: null, message: `Doğru seçim. ${nextRoundNumber}. tura geçildi.` });
  }

  function startScanGame() {
    beginRun();
    const tileCount = GAME_DIFF_CONFIG.scan.tileCount[clientDiffLevel - 1];
    const round = createScanRound(1, tileCount);
    setScanCursor(0);
    setScanState({ ...round, round: 1, score: 0, phase: "playing", revealId: null, message: "Üstteki hedef simgeyi ızgara içinde bul." });
  }

  function handleScanPick(tileId: string) {
    if (scanState.phase !== "playing") return;
    const isCorrect = tileId === scanState.targetId;
    triggerFeedback(isCorrect, 0, isCorrect ? 1 : 0);
    const scanRounds = GAME_DIFF_CONFIG.scan.rounds[clientDiffLevel - 1];
    const tileCount = GAME_DIFF_CONFIG.scan.tileCount[clientDiffLevel - 1];
    if (!isCorrect) {
      commitScore("scan", scanState.score, { phase: "finished", round: scanState.round, targetLabel: scanState.targetLabel });
      setScanState((current) => ({ ...current, phase: "finished", revealId: current.targetId, message: `Tur bitti. Kaydedilen skor ${current.score}. Doğru hedef işaretlenemedi.` }));
      return;
    }
    if (scanState.round >= scanRounds) {
      const finalScore = scanState.score + 1;
      commitScore("scan", finalScore, { phase: "finished", round: scanRounds, targetLabel: scanState.targetLabel });
      setScanState((current) => ({ ...current, score: finalScore, phase: "finished", revealId: current.targetId, message: `Tüm hedefler bulundu. Final skor ${finalScore}.` }));
      return;
    }
    const nextRoundNumber = scanState.round + 1;
    const nextRound = createScanRound(nextRoundNumber, tileCount);
    setScanState({ ...nextRound, round: nextRoundNumber, score: scanState.score + 1, phase: "playing", revealId: null, message: `Doğru hedef bulundu. ${nextRoundNumber}. tura geçildi.` });
  }

  function startLogicGame() {
    beginRun();
    setLogicCursor(0);
    const puzzle = createLogicPuzzle();
    setLogicState({ puzzle, round: 1, score: 0, phase: "playing", message: "Matrisi analiz et, eksik hücreyi seç.", selectedIdx: null, showResult: false });
  }

  function handleLogicPick(optionIdx: number) {
    if (logicState.phase !== "playing" || !logicState.puzzle || logicState.showResult) return;
    const isCorrect = optionIdx === logicState.puzzle.answerIdx;
    const nextScore = logicState.score + (isCorrect ? 10 : 0);
    triggerFeedback(isCorrect, 0);
    const logicRounds = GAME_DIFF_CONFIG.logic.rounds[clientDiffLevel - 1];
    setLogicState(cur => ({ ...cur, selectedIdx: optionIdx, showResult: true, score: nextScore, message: isCorrect ? "Doğru! Sonraki bulmaca geliyor..." : "Yanlış seçim. Devam ediliyor..." }));
    setTimeout(() => {
      if (logicState.round >= logicRounds) {
        commitScore("logic", nextScore, { phase: "finished", round: logicRounds, correct: isCorrect ? 1 : 0 });
        setLogicState(cur => ({ ...cur, phase: "finished", showResult: false, message: `Tüm turlar tamamlandı. Final skor ${nextScore}.` }));
        return;
      }
      const nextPuzzle = createLogicPuzzle();
      setLogicState({ puzzle: nextPuzzle, round: logicState.round + 1, score: nextScore, phase: "playing", message: "Yeni bulmaca! Matrisi analiz et.", selectedIdx: null, showResult: false });
      setLogicCursor(0);
    }, 900);
  }

  useEffect(() => {
    function moveCursor(key: string) {
      if (activeAppView !== "games") return;
      if (activeGame === "pulse") { setPulseCursor((current) => moveGridCursor(current, key, 3, PULSE_LABELS.length)); return; }
      if (activeGame === "route") { setRouteCursor((current) => moveGridCursor(current, key, 2, ROUTE_COMMANDS.length)); return; }
      if (activeGame === "pairs") { setPairsCursor((current) => moveGridCursor(current, key, pairsCols, pairsState.tiles.length || 1)); return; }
      if (activeGame === "scan") { setScanCursor((current) => moveGridCursor(current, key, scanState.tiles.length > 9 ? 4 : 3, scanState.tiles.length || 9)); return; }
      if (activeGame === "difference") { setDifferenceCursor((current) => moveGridCursor(current, key, 3, 6)); return; }
      if (activeGame === "logic") { setLogicCursor((current) => moveGridCursor(current, key, 2, 4)); return; }
      setMemoryCursor((current) => moveGridCursor(current, key, 3, 6));
    }
    function activateCurrentSelection() {
      if (activeAppView !== "games") return;
      if (activeGame === "memory") { if (memoryState.phase === "idle" || memoryState.phase === "finished") { startMemoryGame(); return; } if (memoryState.phase === "ready") { handleMemoryPick(memoryCursor); return; } if (memoryState.phase === "showing") replayMemorySequence(); return; }
      if (activeGame === "pairs") { if (pairsState.phase !== "playing") { startPairsGame(); return; } handlePairsPick(pairsCursor); return; }
      if (activeGame === "pulse") { if (pulseState.phase !== "playing") { startPulseGame(); return; } handlePulsePick(pulseCursor); return; }
      if (activeGame === "route") { if (routeState.phase !== "playing") { startRouteGame(); return; } const command = ROUTE_COMMANDS[routeCursor]; if (command) handleRoutePick(command.key); return; }
      if (activeGame === "difference") { if (differenceState.phase !== "playing") { startDifferenceGame(); return; } const activeTile = differenceState.tiles[differenceCursor]; if (activeTile) handleDifferencePick(activeTile.id); return; }
      if (activeGame === "logic") { if (logicState.phase !== "playing") { startLogicGame(); return; } handleLogicPick(logicCursor); return; }
      if (scanState.phase !== "playing") { startScanGame(); return; }
      const activeTile = scanState.tiles[scanCursor];
      if (activeTile) handleScanPick(activeTile.id);
    }
    function onKeyDown(event: KeyboardEvent) {
      /* Yazı alanındaki tuş oyuna gitmez: seans notuna "a" yazmak oyunu
         değiştiriyor, boşluk tuşu tahtaya basıyordu. Odaktaki düğme de
         Enter/Boşluk'u kendisi işler. */
      const el = event.target as HTMLElement | null;
      if (el?.closest?.("input, textarea, select, [contenteditable]")) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.key === "Enter" || event.key === " ") && el?.closest?.("button, a, summary")) return;
      if (event.key === "?" && !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement)?.tagName ?? "")) {
        event.preventDefault();
        setShowShortcutGuide(v => !v);
        return;
      }
      if (event.key === "Escape") { setShowShortcutGuide(false); }
      if (activeAppView !== "games") return;
      const normalizedKey = event.key.toLowerCase();
      // Logic game: 1-4 keys to pick option directly
      if (activeGame === "logic" && logicState.phase === "playing") {
        if (["1","2","3","4"].includes(event.key)) { event.preventDefault(); handleLogicPick(Number(event.key) - 1); return; }
      }
      if (gameStage !== "live" || sessionPaused) return;
      if (activeGame === "route" && routeState.phase === "playing") {
        const dir = ({ ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", ArrowLeft: "left" } as const)[event.key as "ArrowUp"];
        if (dir) { event.preventDefault(); if (!event.repeat) handleRoutePick(dir); return; }
      }
      const currentIndex = GAME_TABS.findIndex((tab) => tab.key === activeGame);
      if (normalizedKey === "a") { event.preventDefault(); const nextIndex = currentIndex === 0 ? GAME_TABS.length - 1 : currentIndex - 1; setActiveGame(GAME_TABS[nextIndex].key); return; }
      if (normalizedKey === "b") { event.preventDefault(); const nextIndex = currentIndex === GAME_TABS.length - 1 ? 0 : currentIndex + 1; setActiveGame(GAME_TABS[nextIndex].key); return; }
      if (event.key === "ArrowUp" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); moveCursor(event.key); return; }
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); activateCurrentSelection(); }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeGame, activeAppView, gameStage, sessionPaused, pairsCols, differenceCursor, differenceState, logicCursor, logicState, memoryCursor, memoryState, pairsCursor, pairsState, pulseCursor, pulseState, routeCursor, routeState, scanCursor, scanState]);

  // ── Achievement handler ──
  /*
   * Bildirim, tekrar koruması olan state güncellemesinin dışındaydı:
   * StrictMode'da efekt iki kez koştuğunda aynı başarım için iki toast
   * düşüyordu. Duyuru artık ref ile bir kez yapılır.
   */
  function handleEarnAchievement(achievementId: string) {
    if (announcedAchievementsRef.current.has(achievementId)) return;
    announcedAchievementsRef.current.add(achievementId);
    setEarnedAchievements(prev => {
      if (prev.some(e => e.id === achievementId)) return prev;
      return [...prev, { id: achievementId, earnedAt: new Date().toISOString() }];
    });
  }

  // ── Derived values ──
  const activeTab = GAME_TABS.find((tab) => tab.key === activeGame) ?? GAME_TABS[0];
  const therapistOptions = platformOverview.therapists;
  const clientOptions = platformOverview.clients;
  /* Arşivlenen danışanın planı ve notu kayıtta kalır ama ekranda adsız
     "Danışan" satırı olarak görünmez; dışa aktarma tam listeyi kullanır. */
  const activeIds = new Set(clientOptions.map((c) => c.id));
  const visiblePlans = allWeeklyPlans.filter((p) => activeIds.has(p.clientId));
  const visibleNotes = allNotes.filter((n) => activeIds.has(n.clientId));
  const activeTherapist = therapistOptions.find((profile) => profile.id === activeTherapistId) ?? therapistOptions[0] ?? null;
  const activeClient = clientOptions.find((profile) => profile.id === activeClientId) ?? clientOptions[0] ?? null;
  // ── Adaptive difficulty derived from active client ──
  const clientDiffLevel = clientDiffOverride ?? getDifficultyLevel(activeClient?.difficultyLevel);
  // Compute nextInSet for the current game's result overlay
  const sessionSetNextInSet = sessionSet?.phase === "running" && sessionSet.currentIndex < sessionSet.games.length - 1
    ? { gameName: GAME_LABELS[sessionSet.games[sessionSet.currentIndex + 1]], onNext: advanceSessionSet }
    : null;
  /* Sunucu haritayı eksik döndürürse (yeni bir oyun anahtarı eklenmiş, eski
     sürüm cevap veriyor) `.best` okuması tüm Oyunlar ekranını hata sınırına
     düşürüyordu. Boş bir özet, çöken bir ekrandan iyidir. */
  const effectiveSessionCount = platformOverview.totals.sessionCount;
  const selectedClient = clientOptions.find((c) => c.id === selectedClientId) ?? null;

  /* Takvim haftası (Pazartesi'den bu yana), son 7 gün değil: kenar
     çubuğundaki "Bu Hafta" ile Haftalık Plan ve Bugün ekranı aynı haftayı
     sayar. Kayan pencere geçen haftanın seanslarını da topluyor, plan
     "0 seans" derken kenar çubuğu "5 / 25" gösteriyordu. */
  const thisWeekStart = denizWeekStart(new Date()).getTime();
  const thisWeekCount = platformOverview.recentSessions.filter(
    (s) => new Date(s.playedAt).getTime() >= thisWeekStart,
  ).length;

  const sessionStreak = (() => {
    const days = new Set(
      platformOverview.recentSessions.map(s => new Date(s.playedAt).toISOString().slice(0, 10))
    );
    let streak = 0;
    const d = new Date();
    // start from today; if today has no session, start from yesterday
    const todayStr = d.toISOString().slice(0, 10);
    if (!days.has(todayStr)) { d.setDate(d.getDate() - 1); }
    while (days.has(d.toISOString().slice(0, 10))) {
      streak++;
      d.setDate(d.getDate() - 1);
    }
    return streak;
  })();

  /* ⌘K arama paletini açar; canlı seansta danışan ekrana bakarken açılmaz. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k" || sessionFullscreen || activeAppView === "login" || activeAppView === "register") return;
      e.preventDefault();
      setPaletteOpen((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // ── Achievement stats (computed) ──
  const achievementStats: AchievementStats = {
    totalSessions: effectiveSessionCount,
    totalScore: platformOverview.totals.totalScore,
    bestScore: Math.max(...Object.values(scoreboard).map(s => s.best), 0),
    uniqueGamesPlayed: new Set(platformOverview.recentSessions.map(s => s.gameKey)).size,
    sessionStreak,
    perfectGames: perfectGameCount,
    thisWeekSessions: thisWeekCount,
    totalClients: clientOptions.length,
    notesWritten: allNotes.length,
    goalsCompleted: clientGoals.filter(g => g.currentValue >= g.targetValue).length,
  };

  useEffect(() => {
    if (!activeTherapist && therapistOptions.length > 0) setActiveTherapistId(therapistOptions[0].id);
  }, [activeTherapist, therapistOptions]);

  useEffect(() => {
    if (!activeClient && clientOptions.length > 0) setActiveClientId(clientOptions[0].id);
  }, [activeClient, clientOptions]);

  /*
   * Ayarlar → "Seans Hatırlatması". Anahtar daha önce hiçbir yerde
   * okunmuyordu — kapatınca da açınca da hiçbir şey değişmiyordu. Artık
   * planlı seanstan 15 dk önce uygulama içi uyarı düşer; aynı blok için
   * bir kez (ref) hatırlatılır.
   */
  /*
   * Uzun seans uyarısı. Eşik (`sessionWarnThreshold`) ve "kapatıldı" bayrağı
   * yazılmış ama hiçbir yerde okunmuyordu — uyarı hiç görünmüyordu. Çocuk
   * yorulduğunda ölçüm bozulur; süre klinik bir değişkendir, sessizce
   * geçilmemeli. Seans başına bir kez uyarır.
   */
  useEffect(() => {
    if (gameStage !== "live" || sessionPaused || sessionWarningDismissed) return;
    if (gameElapsed < sessionWarnThreshold * 60) return;
    setSessionWarningDismissed(true);
    showToast(`Seans ${sessionWarnThreshold} dakikayı geçti. Yorgunluk ölçümü etkileyebilir.`, "warning");
  }, [gameElapsed, gameStage, sessionPaused, sessionWarnThreshold, sessionWarningDismissed]);

  const remindedSlotsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    /* Canlı seansta hatırlatma çıkmaz: danışan ekrana bakıyor ve bildirim
       telefonda "Oyunu Başlat"ın üstüne biniyordu. Seans bitince gösterilir. */
    if (!prefs.sessionReminder || sessionFullscreen || clientOptions.length === 0) return;
    const check = () => {
      const nowDate = new Date();
      const agenda = buildAgenda(nowDate, allWeeklyPlans.filter((p) => clientOptions.some((c) => c.id === p.clientId)), platformOverview.recentSessions, clientOptions);
      for (const item of agenda) {
        if (item.status === "done" || !item.time) continue;
        const [h, m] = item.time.split(":").map(Number);
        if (!Number.isFinite(h) || !Number.isFinite(m)) continue;
        const slot = new Date(nowDate);
        slot.setHours(h, m, 0, 0);
        const minutesLeft = (slot.getTime() - nowDate.getTime()) / 60000;
        if (minutesLeft > 0 && minutesLeft <= 15 && !remindedSlotsRef.current.has(item.key)) {
          remindedSlotsRef.current.add(item.key);
          showToast(`${item.clientName} seansına ${Math.max(1, Math.round(minutesLeft))} dakika kaldı`, "info");
        }
      }
    };
    check();
    const id = window.setInterval(check, 60000);
    return () => window.clearInterval(id);
  }, [prefs.sessionReminder, sessionFullscreen, allWeeklyPlans, platformOverview.recentSessions, clientOptions]);

  // ── Shared auth layout wrapper ──

  // ── Register view ──
  if (activeAppView === "login" || activeAppView === "register") {
    const mode = activeAppView === "login" ? "login" : "register";
    return (
      <AuthScreen
        mode={mode}
        onModeChange={(m) => { setLoginError(""); setActiveAppView(m); }}
        error={loginError}
        busy={authBusy}
        dbOnline={platformOverview.database.configured}
        onLogin={(username, password) => { void submitLogin(username, password); }}
        onRegister={(v) => { void submitRegister(v); }}
        onDemo={() => { void submitLogin("demo", "demo1234"); }}
        onHome={() => { if (onLogout) onLogout(); }}
      />
    );
  }

  // ── App shell (sidebar + content) ──
  /*
   * Canlı ölçümler. Skor tahtası ve son geri bildirimden türetiliyor —
   * seans sırasında gerçekten değişen dört değer. Elde olmayanı boş
   * bırakıyoruz; "0" yazmak ölçüm alınmış izlenimi verirdi.
   */
  const liveTrace = sessionTrace;
  /* Seri izden sayılır: geri bildirim 0,7 sn sonra silinince sayaç sıfıra düşüyordu. */
  const liveAccuracy = liveTrace.length
    ? Math.round((liveTrace.filter(Boolean).length / liveTrace.length) * 100)
    : null;
  const liveAvgResponse = responseTimes.length
    ? (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length) / 1000
    : null;
  /* Tur, puan ve süre tahtanın üstünde; rayda yalnız terapistin yorumlayacağı ikisi. */
  const liveMetrics = liveAccuracy === null ? [] : [
    { label: "Doğruluk", value: `%${liveAccuracy}`, unit: "" },
    ...(liveAvgResponse === null ? [] : [{ label: "Ortalama Tepki", value: liveAvgResponse.toFixed(1).replace(".", ","), unit: "sn" }]),
  ];

  /*
   * Canlı oyunun ekrana dönük özeti. Yedi oyun aynı arenayı, aynı sonuç
   * ekranını ve aynı geri bildirimi kullanır; oyundan oyuna değişen yalnızca
   * buradaki alanlardır.
   */
  const liveGame: LiveGameModel = (() => {
    const d = clientDiffLevel - 1;
    const cueOr = (base: GameCue): GameCue => (lastFeedback ? feedbackCue(lastFeedback.correct, lastFeedback.combo) : base);
    const rate = (score: number, three: number, two: number, one = 1) => (score >= three ? 3 : score >= two ? 2 : score >= one ? 1 : 0);

    switch (activeGame) {
      case "memory": {
        const m = memoryState;
        const locked = m.phase !== "ready";
        return {
          idle: m.phase === "idle",
          cue: cueOr(memoryCue(m.phase, m.sequence.length)),
          start: startMemoryGame,
          stats: [
            { label: "En Uzun", value: m.score, tone: "accent" },
            { label: "Bu Sıra", value: m.sequence.length },
          ],
          secondary: { label: "Sırayı Tekrar Göster", onClick: replayMemorySequence, disabled: m.phase !== "ready" },
          result: m.phase !== "finished" ? null : {
            score: m.score, unit: "blokluk sıra", stars: rate(m.score, 6, 3),
          },
          board: <MemoryBoard lit={m.flashIndex} locked={locked} cursor={memoryCursor} length={m.sequence.length} entered={m.input.length} onPick={handleMemoryPick} />,
        };
      }
      case "pairs": {
        const p = pairsState;
        const total = p.tiles.length / 2 || GAME_DIFF_CONFIG.pairs.pairCount[d];
        const score = Math.max(50, 280 - p.moves * 7);
        return {
          idle: p.phase === "idle",
          cue: pairsCue(p.phase, p.tiles.filter((t) => t.revealed && !t.matched).length, total, p.pairsFound),
          start: startPairsGame,
          progress: { current: p.pairsFound + 1, total },
          stats: [
            { label: "Hamle", value: p.moves },
          ],
          result: p.phase !== "finished" ? null : {
            score, unit: "puan", stars: p.moves <= total * 1.5 ? 3 : p.moves <= total * 2.25 ? 2 : 1,
          },
          board: <PairsBoard tiles={p.tiles} cols={pairsCols} cursor={pairsCursor} onPick={handlePairsPick} />,
        };
      }
      case "pulse": {
        const p = pulseState;
        const total = GAME_DIFF_CONFIG.pulse.rounds[d];
        const tries = p.hits + p.misses;
        return {
          idle: p.phase === "idle",
          cue: cueOr(pulseCue(p.phase, p.activeIndex !== null)),
          start: startPulseGame,
          progress: { current: p.round, total },
          stats: [
            { label: "Puan", value: p.points, tone: "accent" },
          ],
          result: p.phase !== "finished" ? null : {
            score: p.points, unit: "puan", stars: rate(p.hits / Math.max(tries, 1), 0.95, 0.75, 0.4),
          },
          board: <PulseBoard active={p.phase === "playing" ? p.activeIndex : null} cursor={pulseCursor} onPick={handlePulsePick} />,
        };
      }
      case "route": {
        const r = routeState;
        const total = GAME_DIFF_CONFIG.route.rounds[d];
        const hits = sessionTraceRun.filter(Boolean).length;
        return {
          idle: r.phase === "idle",
          cue: cueOr(routeCue(r.phase, ROUTE_COMMANDS.find((c) => c.key === r.command)?.label ?? null)),
          start: startRouteGame,
          progress: { current: r.round, total },
          stats: [
            { label: "Puan", value: r.score, tone: "accent" },
          ],
          result: r.phase !== "finished" ? null : {
            score: r.score, unit: "puan", stars: rate(hits / total, 0.95, 0.75, 0.4),
          },
          board: <RouteBoard command={r.command} history={r.history} onPick={handleRoutePick} />,
        };
      }
      case "difference": {
        const x = differenceState;
        const total = GAME_DIFF_CONFIG.difference.rounds[d];
        return {
          idle: x.phase === "idle",
          cue: cueOr(differenceCue(x.phase)),
          start: startDifferenceGame,
          progress: { current: x.round, total },
          stats: [
            { label: "Doğru", value: x.score, tone: "accent" },
          ],
          result: x.phase !== "finished" ? null : {
            score: x.score, unit: "doğru tur", stars: rate(x.score / total, 0.95, 0.5, 0.1),
          },
          board: <DifferenceBoard tiles={x.tiles} revealId={x.phase === "finished" ? x.revealId : null} cursor={differenceCursor} onPick={handleDifferencePick} />,
        };
      }
      case "scan": {
        const x = scanState;
        const total = GAME_DIFF_CONFIG.scan.rounds[d];
        return {
          idle: x.phase === "idle",
          cue: cueOr(scanCue(x.phase, x.targetLabel)),
          start: startScanGame,
          progress: { current: x.round, total },
          stats: [
            { label: "Doğru", value: x.score, tone: "accent" },
          ],
          result: x.phase !== "finished" ? null : {
            score: x.score, unit: "doğru tur", stars: rate(x.score / total, 0.95, 0.5, 0.1),
          },
          board: <ScanBoard tiles={x.tiles} targetLabel={x.targetLabel} revealId={x.phase === "finished" ? x.revealId : null} cursor={scanCursor} onPick={handleScanPick} />,
        };
      }
      default: {
        const x = logicState;
        const total = GAME_DIFF_CONFIG.logic.rounds[d];
        return {
          idle: x.phase === "idle",
          cue: cueOr(logicCue(x.phase, x.puzzle?.ruleHint ?? null)),
          start: startLogicGame,
          progress: { current: x.round, total },
          stats: [
            { label: "Puan", value: x.score, tone: "accent" },
          ],
          result: x.phase !== "finished" ? null : {
            score: x.score, unit: "puan", stars: rate(x.score / (total * 10), 0.9, 0.6, 0.25),
          },
          board: x.puzzle ? <LogicBoard key={x.round} puzzle={x.puzzle} selected={x.selectedIdx} showResult={x.showResult} cursor={logicCursor} onPick={handleLogicPick} /> : null,
        };
      }
    }
  })();

  const earnedAchievementCount = earnedAchievements.length;

  /* Kendi iç kaydırıcısını yöneten görünümler — dış sarmalayıcı bunlarda kaymaz. */

  /*
   * Deniz kabuğu tek bir "şimdi"yi paylaşır. Her ekran kendi `new Date()`ini
   * kurarsa gece yarısını geçen bir seansta çizelge ile başlık farklı güne
   * bakabiliyor; tarih burada bir kez üretilip aşağı iniyor.
   */
  const now = new Date();
  const weekCapacity = 25;

  const openProfileEditor = () => {
    setTherapistEditDraft({
      displayName: activeTherapist?.displayName ?? "",
      clinicName: activeTherapist?.clinicName ?? "",
      specialty: activeTherapist?.specialty ?? "",
    });
    setShowEditTherapist(true);
  };
  const openGame = (key: GameKey) => {
    /* Yeni seans temiz ölçümle başlar; önceki seansın izi ve ipucu sayaçları
       taşınırsa kayıt yanlış olur. */
    setSessionTrace([]); setResponseTimes([]); lastRoundAtRef.current = null; setSessionWarningDismissed(false);
    setSupportCounts({ verbal: 0, visual: 0, physical: 0 });
    setClientDiffOverride(null);
    setSessionPaused(false);
    setActiveGame(key);
    setActiveAppView("games");
    setGameStage("live");
  };

  return (
    <main id="main-content" className="app" data-full={sessionFullscreen || undefined}>
      {!sessionFullscreen && (
        <Sidebar
          activeView={activeAppView}
          onNavigate={setActiveAppView}
          onSearch={() => setPaletteOpen(true)}
          therapistName={activeTherapist?.displayName ?? "Terapist"}
          clinicName={activeTherapist?.clinicName || "Bağımsız terapist"}
          theme={theme}
          onThemeChange={setTheme}
          onEditProfile={openProfileEditor}
          onShowAchievements={() => setShowAchievements(true)}
          onLogout={handleLogout}
        />
      )}
      {paletteOpen && (
        <CommandPalette
          clients={clientOptions}
          onClose={() => setPaletteOpen(false)}
          onNavigate={setActiveAppView}
          onOpenClient={handleOpenClient}
          onOpenGame={(k) => openGame(k as GameKey)}
        />
      )}

      <div className="paper">
      {/* Görünüm değişince kap yeniden kurulur (`key`): kaydırma başa döner
          ve içerik `.view-enter` ile yükselerek gelir. Ekranlar zaten koşullu
          basıldığı için yeniden kurulumun ek bir maliyeti yok. */}
      <div
        key={`${activeAppView}:${activeAppView === "games" ? gameStage : ""}`}
        className={`view-enter flex-1 min-h-0 ${sessionFullscreen ? "overflow-hidden flex flex-col" : "app-scroll overflow-y-auto"}`}
      >

        {/* ── Dashboard ── */}
        {activeAppView === "dashboard" && (
          <div className="page">
            <TodayScreen
              now={now}
              therapistFirstName={(activeTherapist?.displayName ?? "Terapist").split(" ")[0]}
              clients={clientOptions}
              sessions={platformOverview.recentSessions}
              plans={visiblePlans}
              plateauAlert={prefs.plateauAlert}
              onAddClient={() => setShowAddClient(true)}
              onNavigate={setActiveAppView}
              onStartSession={handleStartSessionFor}
              onOpenClient={handleOpenClient}
            />
          </div>
        )}



        {/* ── Clients List ── */}
        {activeAppView === "clients" && (
          <div className="page">
            <ClientsScreen
              now={now}
              clients={clientOptions}
              sessions={platformOverview.recentSessions}
              plans={visiblePlans}
              search={clientSearch}
              onSearchChange={setClientSearch}
              onOpenClient={handleOpenClient}
              onStartSession={handleStartSessionFor}
              onAddClient={() => setShowAddClient(true)}
              onExport={handleExportClientsCsv}
              onCompare={() => setShowComparison(true)}
            />
          </div>
        )}
        {/* ── Client Detail ── */}
        {activeAppView === "client-detail" && selectedClient && (
          <div className="page">
            <ClientDetailScreen
              client={selectedClient}
              sessions={platformOverview.recentSessions}
              notes={visibleNotes}
              goals={clientGoals}
              onBack={() => setActiveAppView("clients")}
              onNavigate={setActiveAppView}
              onStartSession={handleStartSessionFor}
              onCreateReport={() => setActiveAppView("reports")}
              /* SOAP varsayılan: ekranın kendi alt başlığı "SOAP formatı" diyor,
                 seed ve seans sonu da bu formatta yazıyor. */
              onAddNote={() => { setNoteMode("soap"); setShowNoteForm(true); }}
              onDeleteNote={(id) => setDeleteNoteId(id)}
              onAddGoal={() => setShowGoalForm(true)}
              onUpdateGoal={(goalId, value) => void handleUpdateGoalProgress(goalId, value)}
              onDeleteGoal={(goalId) => void handleDeleteGoal(goalId)}
              onArchive={() => setArchiveTargetId(selectedClient.id)}
            />
          </div>
        )}

        {/* ── Haftalık Plan ── */}
        {activeAppView === "weekly-plan" && (
          <div className="page">
            <WeeklyPlanScreen
              now={now}
              clients={clientOptions}
              plans={visiblePlans}
              weekCapacity={weekCapacity}
              onAddEntry={handlePlanAddEntry}
              onAddEntries={handlePlanAddEntries}
              onRemoveEntry={handlePlanRemoveEntry}
              onStartSession={handleStartSessionFor}
            />
          </div>
        )}

        {/* ── İlerleme Raporu (1r/1s) ── */}
        {activeAppView === "reports" && (
          <div className="page">
            <ProgressReportScreen
              client={selectedClient ?? activeClient}
              clients={clientOptions}
              onSelectClient={(id) => { setSelectedClientId(id); void loadClientGoals(id); }}
              sessions={platformOverview.recentSessions}
              goals={clientGoals}
              clinicName={activeTherapist?.clinicName || "Mimio Klinik"}
              onExportCsv={handleExportClientsCsv}
              onExportPdf={() => window.print()}
              maskNames={prefs.maskClientNames}
            />
          </div>
        )}

        {/* ── Seans Notları (1p/1q) ── */}
        {activeAppView === "notes" && (
          <div className="page">
            <SessionNotesScreen
              notes={visibleNotes}
              clients={clientOptions}
              sessions={platformOverview.recentSessions}
              onNewNote={() => { if (selectedClient) { setNoteMode("soap"); setShowNoteForm(true); setActiveAppView("client-detail"); } else { showToast("Önce bir danışan seç", "info"); setActiveAppView("clients"); } }}
              onExport={handleExportNotesCsv}
              onDeleteNote={(id) => setDeleteNoteId(id)}
            />
          </div>
        )}

        {/* ── Ayarlar ──
            Gezinmedeki yedinci bölüm. Tercihlerin çoğu hesap menüsünde
            yaşıyor; burası onların tam etiketli, aranabilir hâli. */}
        {activeAppView === "settings" && (
          <div className="page">
            <SettingsScreen
              therapist={activeTherapist}
              theme={theme}
              preference={preference}
              onThemeChange={setTheme}
              prefs={prefs}
              onPrefsChange={setPrefs}
              onExportAll={handleExportSessionsCSV}
              onEditProfile={openProfileEditor}
              onShowAchievements={() => setShowAchievements(true)}
              achievementCount={earnedAchievementCount}
              databaseStatus={platformOverview.database}
              onImportCsv={() => setShowCsvImport(true)}
              onLogout={handleLogout}
            />
          </div>
        )}

        {/* ── Games View ── */}
        {activeAppView === "games" && gameStage === "library" && (
          <div className="page">
            <GameLibraryScreen
              clients={clientOptions}
              activeClient={activeClient}
              onSelectClient={setActiveClientId}
              sessions={platformOverview.recentSessions}
              onStart={(key) => openGame(key as GameKey)}
              onStartSequence={(keys) => {
                /* Sıra başlatmak da tek oyun başlatmakla aynı temizliği ister.
                   Sıra bir "oyun seti" olarak kurulur: önceki hâl yalnızca ilk
                   oyunu açıyor, "sıra" hiçbir zaman ikinci oyuna geçmiyordu. */
                setSessionTrace([]); setResponseTimes([]); lastRoundAtRef.current = null; setSessionWarningDismissed(false);
                setSupportCounts({ verbal: 0, visual: 0, physical: 0 });
                setClientDiffOverride(null);
                setSessionPaused(false);
                startCustomSessionSet("Önerilen Sıra", keys as GameKey[]);
                setGameStage("live");
              }}
              onOpenSetPicker={() => setShowSessionSetPicker(true)}
            />
          </div>
        )}

        {/* ── Seans sonu değerlendirme (1n/1o) ── */}
        {activeAppView === "games" && gameStage === "review" && (() => {
          /* Yalnız bu oyunun geçmişi: farklı oyunların skorları birbirine
             göre "kazanım" sayılmaz. Oyun yarıda bırakıldıysa eski seansın
             skoru bu seansınmış gibi gösterilmez. */
          const history = platformOverview.recentSessions
            .filter((x) => x.clientId === (activeClient?.id ?? null) && x.gameKey === activeGame)
            .map((x) => ({ ...x, pct: Math.round(normalizeScore(activeGame, x.score) * 100) }));
          const last = history.length && runRef.current.over && runRef.current.startedAt > 0 && new Date(history[0].playedAt).getTime() >= runRef.current.startedAt ? history[0] : null;
          const past = last ? history.slice(1) : history;
          const delta = last && past.length ? last.pct - past[0].pct : null;
          const isBest = Boolean(last && past.length && last.pct > Math.max(...past.map((x) => x.pct)));
          const rounds = sessionTrace;
          const okCount = rounds.filter(Boolean).length;
          const avgResponse = responseTimes.length
            ? (responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length) / 1000
            : null;

          return (
            <SessionReviewScreen
              client={activeClient}
              gameTitle={GAME_LABELS[activeGame]}
              whenLabel={formatPlayedAt(last?.playedAt ?? new Date().toISOString())}
              difficulty={DIFFICULTY_LABELS[clientDiffLevel]}
              score={last ? last.pct : null}
              headline={
                !last ? "Oyun Yarım Kaldı"
                  : isBest ? "Bu Oyundaki En İyi Sonuç"
                    : delta === null ? "Bu Oyundaki İlk Sonuç"
                      : delta > 0 ? `Önceki Sonuçtan ${delta} Puan Yüksek`
                        : delta === 0 ? "Önceki Sonuçla Aynı"
                          : `Önceki Sonuçtan ${-delta} Puan Düşük`
              }
              lead={
                !last ? "Skor kaydedilmedi, notunu yine de yazabilirsin."
                  : last.pct >= 85 ? "Hedefin üzerinde. Bir sonraki seansta zorluğu artırabilirsin."
                    : `Hedef 85. ${DIFFICULTY_LABELS[clientDiffLevel]} seviyesinde bir seans daha uygun görünüyor.`
              }
              metrics={[
                { label: "Oyun Skoru", value: last ? String(last.score) : "", unit: GAME_SCORE_SCALE[activeGame]?.unit ?? "puan" },
                { label: "Doğru Tur", value: rounds.length ? `${okCount}/${rounds.length}` : "", unit: "" },
                { label: "Ort. Tepki", value: avgResponse === null ? "" : avgResponse.toFixed(1).replace(".", ","), unit: "sn" },
                { label: "Süre", value: formatElapsed(last?.durationSeconds ?? gameElapsed), unit: "" },
              ]}
              history={history.slice(0, 8).reverse().map((x, i, all) => ({ id: x.id, pct: x.pct, current: Boolean(last) && i === all.length - 1, date: new Date(x.playedAt).toLocaleDateString("tr-TR", { day: "numeric", month: "short" }) }))}
              rounds={rounds}
              soap={reviewSoap}
              onSoapChange={setReviewSoap}
              independence={reviewIndependence}
              onIndependenceChange={setReviewIndependence}
              onSave={() => {
                if (activeClient) {
                  const level = reviewIndependence ? `Bağımsızlık düzeyi: ${INDEPENDENCE_STEPS[reviewIndependence - 1]}.` : "";
                  void handleAddNoteFromReview(activeClient.id, { ...reviewSoap, a: [reviewSoap.a.trim(), level].filter(Boolean).join(" ") });
                }
                setGameStage("library");
              }}
              onReplay={() => setGameStage("live")}
              onAddToReport={() => setActiveAppView("reports")}
            />
          );
        })()}

        {activeAppView === "games" && gameStage === "live" && (
          <div className="flex flex-col flex-1 min-h-0">

            {/* ── Session Set Summary Overlay ── */}
            {sessionSet?.phase === "finished" && (
              <SessionSetSummary
                sessionSet={sessionSet}
                onClose={() => setSessionSet(null)}
                onNewSet={() => { setSessionSet(null); setShowSessionSetPicker(true); }}
              />
            )}

            {/*
              Canlı Seans kabuğu (1j/1k). Oyun alanı `board` olarak içeri
              veriliyor; `variant="bare"` çünkü GameArena kendi başlığını,
              yönergesini ve ipucu satırını zaten üretiyor — dokümandaki tur
              çipi + yönerge satırını da basmak ikisini üst üste koyardı.
            */}
            <LiveSessionScreen
              client={activeClient}
              gameTitle={activeTab.title}
              elapsed={formatElapsed(gameElapsed)}
              paused={sessionPaused}
              onTogglePause={() => setSessionPaused((v) => !v)}
              difficulty={DIFFICULTY_LABELS[clientDiffLevel]}
              difficultyOptions={[DIFFICULTY_LABELS[1], DIFFICULTY_LABELS[2], DIFFICULTY_LABELS[3]]}
              onDifficultyChange={(d) => {
                const idx = [DIFFICULTY_LABELS[1], DIFFICULTY_LABELS[2], DIFFICULTY_LABELS[3]].indexOf(d);
                if (idx >= 0) setClientDiffOverride((idx + 1) as 1 | 2 | 3);
              }}
              onExit={() => setGameStage("library")}
              onFinish={openReview}
              started={!liveGame.idle}
              metrics={liveMetrics}
              supports={supportCounts}
              onAddSupport={(k) => setSupportCounts((c) => ({ ...c, [k]: c[k] + 1 }))}
              note={sessionNote}
              onNoteChange={setSessionNote}
              board={
              <section className="relative flex-1 min-h-0 flex flex-col overflow-hidden p-2 lg:p-4">

                {(() => {
                  const g = liveGame;
                  return (
                    <GameArena
                      key={activeGame}
                      game={activeGame}
                      name={activeTab.title}
                      accent={activeTab.accent}
                      blurb={activeTab.blurb}
                      idle={g.idle}
                      stats={g.stats}
                      progress={g.progress}
                      cue={g.cue.title}
                      cueNote={g.cue.note}
                      cueState={g.cue.state}
                      feedback={lastFeedback}
                      onStart={g.start}
                      restartLabel={activeGame === "pairs" ? "Yeni Deste" : "Yeniden Başlat"}
                      secondaryAction={g.secondary}
                      hint={activeGame === "logic" ? "Klavyede 1-4 seçenekleri seçer" : activeGame === "route" ? "Klavyede yön tuşlarıyla da oynanır" : ARENA_KEYBOARD_HINT}
                      overlay={g.result ? (
                        <GameResultOverlay
                          gameName={activeTab.title}
                          score={g.result.score}
                          unit={g.result.unit}
                          stars={g.result.stars}
                          prevBest={lastRun.prevBest}
                          isNewBest={lastRun.newBest}
                          sessionAvg={lastRun.average}
                          clientName={activeClient?.displayName.split(" ")[0] ?? null}
                          onReplay={g.start}
                          onBack={() => setGameStage("library")}
                          onFinish={openReview}
                          onSaveNote={(note) => { void saveGameNote(note); }}
                          onSatisfaction={handleSaveSatisfaction}
                          nextInSet={sessionSetNextInSet}
                        />
                      ) : null}
                    >
                      {g.board}
                    </GameArena>
                  );
                })()}
                {sessionPaused && !liveGame.idle && (
                  <div className="arena-paused">
                    <p>Seans Duraklatıldı</p>
                    <button type="button" className="arena-btn arena-btn-primary" onClick={() => setSessionPaused(false)}>Devam Et</button>
                  </div>
                )}
              </section>
              }
            />
          </div>
        )}

        {/* ── Reports & Analytics ── */}
        {/* Eski Raporlar görünümü kaldırıldı — yerini dokümandaki
            İlerleme Raporu (1r/1s) aldı, yukarıda. */}

        {/* ── Therapy Program ── */}
        {activeAppView === "therapy-program" && (
          <div className="page">
            <ActivityLibraryScreen
              onAddToPlan={(a) => {
                /* Aktivite planı doğrudan değiştirmiyor; terapisti haftalık
                   plana taşıyor ki hangi güne düşeceğine orada karar versin. */
                showToast(`${a.label}, gününü seç`, "info");
                setActiveAppView("weekly-plan");
              }}
            />
          </div>
        )}

      </div>
      </div>

      {/* ── Mobil kabuk (2a–2v) ── */}
      {!sessionFullscreen && (
      <MobileTabBar
        activeView={activeAppView}
        onNavigate={setActiveAppView}
        onMore={() => setMoreOpen(true)}
      />
      )}
      {moreOpen && (
        <MobileMoreSheet
          activeView={activeAppView}
          onNavigate={setActiveAppView}
          onSearch={() => setPaletteOpen(true)}
          onClose={() => setMoreOpen(false)}
        />
      )}
      <ToastContainer />
      <MilestoneContainer />
      <OnboardingTour />

      {showAchievements && (
        <Dialog title="Başarımlar" onClose={() => setShowAchievements(false)} width={520}>
          <AchievementPanel stats={achievementStats} earned={earnedAchievements} onEarn={handleEarnAchievement} />
        </Dialog>
      )}

      {showComparison && (
        <ClientComparison
          clients={clientOptions}
          sessions={platformOverview.recentSessions}
          onClose={() => setShowComparison(false)}
        />
      )}

      {difficultyPrompt && (
        <Dialog
          center
          width={400}
          title="Zorluğu Artıralım mı?"
          onClose={() => setDifficultyPrompt(null)}
          foot={
            <>
              <button type="button" className="btn btn-plain" onClick={() => setDifficultyPrompt(null)}>Şimdi Değil</button>
              <button type="button" className="btn btn-primary" onClick={() => void handleUpdateClientDifficulty(difficultyPrompt.clientId, difficultyPrompt.suggestedLevel)}>{difficultyPrompt.suggestedLevel} Yap</button>
            </>
          }
        >
          <p className="m-0 text-[14.5px] leading-[1.6]"><strong className="strong">{difficultyPrompt.clientName}</strong> son üç seansta yüksek skor aldı. Oyunlar bundan sonra {difficultyPrompt.suggestedLevel.toLocaleLowerCase("tr-TR")} zorlukta açılır.</p>
        </Dialog>
      )}

      {showShortcutGuide && (
        <Dialog title="Klavye Kısayolları" onClose={() => setShowShortcutGuide(false)} width={420}>
          <dl className="keys">
            {([
              ["⌘ K", "Ara"],
              ["?", "Bu pencereyi aç"],
              ["A / B", "Önceki ve sonraki oyun"],
              ["Yön Tuşları", "Oyunda seçimi taşı"],
              ["Enter", "Seç ya da oyunu başlat"],
            ] as const).map(([k, d]) => <div key={k}><dt>{d}</dt><dd><kbd>{k}</kbd></dd></div>)}
          </dl>
        </Dialog>
      )}

      {/* Profil düzenleme her görünümden açılabildiği için burada durur. */}
      {showEditTherapist && (
        <Dialog
          title="Profili Düzenle"
          width={420}
          onClose={() => setShowEditTherapist(false)}
          foot={
            <>
              <button type="button" className="btn btn-plain" onClick={() => setShowEditTherapist(false)}>Vazgeç</button>
              <button type="button" className="btn btn-primary" disabled={!activeTherapistId || !therapistEditDraft.displayName.trim() || savingTherapist} onClick={() => void handleUpdateTherapist()}>{savingTherapist ? "Kaydediliyor" : "Kaydet"}</button>
            </>
          }
        >
          <div className="grid gap-4">
            {!activeTherapistId && <p className="hint">Oturum bilgisi okunamadığı için kayıt yapılamıyor. Çıkış yapıp yeniden giriş yaptıktan sonra dene.</p>}
            <label><span className="label">Ad Soyad</span><input className="input" value={therapistEditDraft.displayName} onChange={(e) => setTherapistEditDraft((d) => ({ ...d, displayName: e.target.value }))} /></label>
            <label><span className="label">Klinik ya da Kurum</span><input className="input" value={therapistEditDraft.clinicName} onChange={(e) => setTherapistEditDraft((d) => ({ ...d, clinicName: e.target.value }))} placeholder="İsteğe bağlı" /></label>
            <label><span className="label">Uzmanlık Alanı</span><input className="input" value={therapistEditDraft.specialty} onChange={(e) => setTherapistEditDraft((d) => ({ ...d, specialty: e.target.value }))} placeholder="İsteğe bağlı" /></label>
          </div>
        </Dialog>
      )}

      {showAddClient && (
        <NewClientFlow onClose={() => setShowAddClient(false)} onSubmit={(d) => { void handleCreateClientFromFlow(d); }} />
      )}

      <ConfirmDialog
        open={Boolean(archiveTargetId)}
        title={`${clientOptions.find((c) => c.id === archiveTargetId)?.displayName ?? "Danışan"} Arşivlensin mi?`}
        description="Listeden kalkar. Seans geçmişi ve notları silinmez, arşivden geri alınabilir."
        confirmLabel="Arşivle"
        onConfirm={() => {
          const id = archiveTargetId;
          if (id) {
            void handleArchiveClient(id);
            if (selectedClientId === id) { setSelectedClientId(null); setActiveAppView("clients"); }
          }
        }}
        onCancel={() => setArchiveTargetId(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteNoteId)}
        title="Not Silinsin mi?"
        description="Not kalıcı olarak silinir, geri alınamaz."
        confirmLabel="Notu Sil"
        onConfirm={() => {
          if (deleteNoteId) void handleDeleteNoteDB(deleteNoteId);
          setDeleteNoteId(null);
        }}
        onCancel={() => setDeleteNoteId(null)}
      />

      {showGoalForm && selectedClient && (
        <Dialog
          title="Yeni Hedef"
          width={420}
          onClose={() => setShowGoalForm(false)}
          foot={
            <>
              <button type="button" className="btn btn-plain" onClick={() => setShowGoalForm(false)}>Vazgeç</button>
              <button type="button" className="btn btn-primary" disabled={!goalDraft.title.trim()} onClick={() => void handleAddGoal()}>Hedefi Ekle</button>
            </>
          }
        >
          <div className="grid gap-4">
            <label><span className="label">{selectedClient.displayName} Neyi Başarsın?</span><input className="input" value={goalDraft.title} onChange={(e) => setGoalDraft((d) => ({ ...d, title: e.target.value }))} placeholder="Altı blokluk sırayı hatırlamak" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label><span className="label">Hedef Değer</span><input type="number" min={1} className="input" value={goalDraft.targetValue} onChange={(e) => setGoalDraft((d) => ({ ...d, targetValue: Math.max(1, Number(e.target.value) || 1) }))} /></label>
              <label><span className="label">Son Tarih</span><input type="date" className="input" value={goalDraft.deadline} onChange={(e) => setGoalDraft((d) => ({ ...d, deadline: e.target.value }))} /></label>
            </div>
            <label><span className="label">Açıklama</span><input className="input" value={goalDraft.description} onChange={(e) => setGoalDraft((d) => ({ ...d, description: e.target.value }))} placeholder="Neyi, hangi koşulda ölçüyorsun?" /></label>
          </div>
        </Dialog>
      )}

      {showSessionSetPicker && (
        <Dialog title="Oyun Seti" onClose={() => setShowSessionSetPicker(false)} width={460}>
          <p className="hint text-[14px] mb-3">Oyunlar arka arkaya açılır, sonunda tek özet görürsün.</p>
          <ul className="rows">
            {SESSION_SET_PRESETS.map((preset) => (
              <li key={preset.id}>
                <button
                  type="button"
                  className="row"
                  onClick={() => {
                    setSessionTrace([]); setResponseTimes([]); lastRoundAtRef.current = null; setSessionWarningDismissed(false);
                    setSupportCounts({ verbal: 0, visual: 0, physical: 0 });
                    setSessionPaused(false);
                    startSessionSet(preset);
                    setGameStage("live");
                    setActiveAppView("games");
                  }}
                >
                  <span className="shrink-0 overflow-hidden rounded-[9px] w-16 h-11"><GameCover game={preset.games[0]} /></span>
                  <span className="row-main"><strong>{preset.label}</strong><small>{preset.games.length} oyun, {preset.description.toLocaleLowerCase("tr")}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </Dialog>
      )}

      {showCsvImport && (
        <Dialog
          title="CSV ile Danışan Ekle"
          onClose={() => { setShowCsvImport(false); setCsvImportError(""); }}
          foot={
            <>
              <button type="button" className="btn btn-plain" onClick={() => { setShowCsvImport(false); setCsvImportError(""); }}>Vazgeç</button>
              <button type="button" className="btn btn-primary" disabled={!csvImportText.trim()} onClick={() => void handleImportCsv()}>İçe Aktar</button>
            </>
          }
        >
          <label><span className="label">İlk satır başlık, sonraki her satır bir danışan</span>
            <textarea className="textarea" rows={7} value={csvImportText} onChange={(e) => setCsvImportText(e.target.value)} placeholder={"Ad,Yaş Grubu,Birincil Hedef,Destek Düzeyi\nAli Kaya,6-8,Çalışma belleği,Sözel ipucu"} />
          </label>
          {csvImportError && <p role="alert" className="m-0 mt-2 text-[13px] text-(--color-accent-red)">{csvImportError}</p>}
        </Dialog>
      )}

      {showNoteForm && selectedClient && (
        <Dialog
          title={`${selectedClient.displayName} İçin Not`}
          onClose={() => setShowNoteForm(false)}
          foot={
            <>
              <button type="button" className="btn btn-plain" onClick={() => setShowNoteForm(false)}>Vazgeç</button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isNotesLoading || (noteMode === "soap" ? ![soapDraft.s, soapDraft.o, soapDraft.a, soapDraft.p].some((x) => x.trim()) : !noteForm.content.trim())}
                onClick={() => void handleAddNoteDB()}
              >
                {isNotesLoading ? "Kaydediliyor" : "Notu Kaydet"}
              </button>
            </>
          }
        >
          <div className="flex items-center justify-between gap-3 mb-4">
            <SegmentedControl label="Not biçimi" value={noteMode} onChange={setNoteMode} options={[{ value: "soap" as NoteMode, label: "SOAP" }, { value: "free" as NoteMode, label: "Serbest" }]} />
            <input type="date" className="input w-auto!" value={noteForm.date} onChange={(e) => setNoteForm((f) => ({ ...f, date: e.target.value }))} aria-label="Not tarihi" />
          </div>
          {noteMode === "soap" ? (
            <div className="grid gap-4">
              {([
                ["s", "Sübjektif", "Danışan ya da ailesi ne söyledi?"],
                ["o", "Objektif", "Ne gözledin?"],
                ["a", "Değerlendirme", "Bu ne anlama geliyor?"],
                ["p", "Plan", "Bir sonraki seansta ne yapacaksın?"],
              ] as const).map(([k, label, hint]) => (
                <label key={k}><span className="label">{label}</span><textarea className="textarea" rows={2} value={soapDraft[k]} placeholder={hint} onChange={(e) => setSoapDraft((d) => ({ ...d, [k]: e.target.value }))} /></label>
              ))}
            </div>
          ) : (
            <textarea className="textarea" rows={7} value={noteForm.content} onChange={(e) => setNoteForm((f) => ({ ...f, content: e.target.value }))} placeholder="Gözlemini yaz" aria-label="Not" />
          )}
        </Dialog>
      )}
    </main>
  );
}

