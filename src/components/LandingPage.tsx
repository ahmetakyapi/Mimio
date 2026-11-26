"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
  useSpring as useSpringFM,
  useTransform,
} from "framer-motion";
import {
  Users,
  Gamepad2,
  CalendarDays,
  FileText,
  TrendingUp,
  ShieldCheck,
  ArrowRight,
  Menu,
  X,
  Brain,
  CheckCircle2,
  Sun,
  Moon,
  Sparkles,
  Play,
  Heart,
  Shield,
  Clock,
  Stethoscope,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { HeroStage } from "./landing/HeroStage";
import { CtaBlocks } from "./landing/CtaBlocks";
import { WeekRhythmPanel } from "./landing/WeekRhythmPanel";
import { ClientStackDemo, CorsiDemo, NoteTypingDemo, PrivacyMaskDemo, ProgressReadDemo, WeekPlanDemo } from "./landing/FeatureDemos";
import { BlockMark, BrandLockup } from "./brand/BlockMark";
import { HERO_STATS, PLATFORM_STATS } from "@/lib/platform-stats";
import {
  ComparisonSection,
  FAQSection,
  FloatingCTA,
  GamesCarousel,
  Magnetic,
  PaperBackdrop,
  SectionDots,
  StickyWalkthrough,
  TiltCard,
  TrustMarquee,
} from "./landing/LandingExtras";
import { CountUp, EASE_APPLE, MaskLines, Rise, ScrollPerspective, ScrollRail, ScrubWords, SectionStage, useReducedMotionSafe } from "./motion/Reveal";
import { setScrollLocked, smoothScrollTo } from "./motion/SmoothScroll";
import { useIntroDone } from "./motion/Intro";

/*
 * Kaydırmaya bağlı her hareket aynı yayı kullanır. Tek bir katsayı seti,
 * sayfanın her yerinde aynı ağırlık hissini verir; farklı bölümlerin
 * birbirinden bağımsız hızlarda "yüzmesini" engeller.
 */
const SCROLL_SPRING = { stiffness: 90, damping: 26, mass: 0.35, restDelta: 0.0005 } as const;

/* ── Scroll Progress Bar ── */
function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpringFM(scrollYProgress, SCROLL_SPRING);
  return (
    <motion.div
      style={{ scaleX, background: "var(--gradient-bar)" }}
      className="fixed top-0 left-0 right-0 z-[200] h-[3px] origin-left pointer-events-none"
      aria-hidden
    />
  );
}

interface Props {
  readonly onLogin: () => void;
  readonly onRegister: () => void;
}

/* ── Data ── */

const FEATURES = [
  {
    icon: Users,
    title: "Danışan Yönetimi",
    body: "Tüm hastalarınızın bilgilerini, seans geçmişlerini ve kişisel notlarınızı güvenle saklayın.",
    color: "var(--color-primary)",
    size: "large" as const,
    demo: ClientStackDemo,
  },
  {
    icon: Gamepad2,
    title: "İnteraktif Oyunlar",
    body: `${PLATFORM_STATS.gameCount} bilişsel ve motor beceri oyunuyla çocukların seanslara katılımını artırın.`,
    color: "var(--color-primary-ink)",
    size: "small" as const,
    demo: CorsiDemo,
  },
  {
    icon: CalendarDays,
    title: "Haftalık Plan",
    body: "Her danışan için kişiselleştirilmiş terapi programları oluşturun.",
    color: "var(--color-accent-violet)",
    size: "small" as const,
    demo: WeekPlanDemo,
  },
  {
    icon: TrendingUp,
    title: "İlerleme Analizi",
    body: "Oyun skorları ve seans verileriyle danışan gelişimini grafikler üzerinden takip edin.",
    color: "var(--color-accent-amber)",
    size: "large" as const,
    demo: ProgressReadDemo,
  },
  {
    icon: FileText,
    title: "Seans Notları",
    body: "Her seansın detaylı gözlemlerini kolayca kaydedin ve geçmişe dönük inceleyin.",
    color: "var(--color-accent-green)",
    size: "small" as const,
    demo: NoteTypingDemo,
  },
  {
    icon: ShieldCheck,
    title: "Güvenli & Gizli",
    body: "Klinik standartlara uygun veri güvenliği ile danışan bilgileriniz koruma altında.",
    color: "var(--color-accent-red)",
    size: "small" as const,
    demo: PrivacyMaskDemo,
  },
];

const STEPS = [
  {
    num: "01",
    title: "Hesap Oluşturun",
    body: "Klinik veya bireysel profilinizi saniyeler içinde oluşturun.",
    icon: Sparkles,
    color: "var(--color-primary)",
  },
  {
    num: "02",
    title: "Danışan Ekleyin",
    body: "Hizmet verdiğiniz kişilerin bilgilerini ve terapi hedeflerini girin.",
    icon: Users,
    color: "var(--color-accent-violet)",
  },
  {
    num: "03",
    title: "Oynayın & Takip Edin",
    body: "Seanslarda oyunları açın, sonuçları otomatik kaydedin.",
    icon: Play,
    color: "var(--color-accent-green)",
  },
];

const PERSONAS = [
  {
    role: "Pediatrik Ergoterapist",
    text: "Seanslarda çocuğun ilgisini oyunla canlı tutun; skorlar ve seans süreleri kendiliğinden kaydedilsin.",
    module: "Oyun Alanı",
    icon: Stethoscope,
    accent: "var(--color-primary)",
  },
  {
    role: "Nörolojik Rehabilitasyon Uzmanı",
    text: "El-göz koordinasyonu ve işlem hızı oyunlarıyla motor hedefleri çalışın, gelişimi grafiklerle izleyin.",
    module: "Raporlar",
    icon: Brain,
    accent: "var(--color-accent-teal)",
  },
  {
    role: "Çocuk Gelişim Uzmanı",
    text: `Her danışan için haftalık program oluşturun; ${PLATFORM_STATS.activityCount} hazır aktiviteden ${PLATFORM_STATS.homeExerciseCount} tanesi ev programına uygun.`,
    module: "Haftalık Plan",
    icon: Heart,
    accent: "var(--color-accent-green)",
  },
  {
    role: "Özel Eğitim Uzmanı",
    text: "Kanıta dayalı protokolleri takip edin, SOAP formatında not tutun ve hedef bazlı ilerleme kaydedin.",
    module: "Terapi Programı",
    icon: Users,
    accent: "var(--color-accent-amber)",
  },
];

const NAV_LINKS = [
  { label: "Özellikler", id: "features" },
  { label: "Nasıl Çalışır?", id: "how-it-works" },
  { label: "Oyunlar", id: "games" },
  { label: "Karşılaştır", id: "comparison" },
  { label: "SSS", id: "faq" },
];

const SECTION_DOTS = [
  { id: "top", label: "Ana Sayfa" },
  { id: "features", label: "Özellikler" },
  { id: "walkthrough", label: "Platform Turu" },
  { id: "how-it-works", label: "Nasıl Çalışır?" },
  { id: "games", label: "Oyunlar" },
  { id: "comparison", label: "Karşılaştır" },
  { id: "testimonials", label: "Kimler İçin" },
  { id: "faq", label: "SSS" },
  { id: "cta", label: "Başla" },
] as const;

/* ── Animations ── */

const ease = [0.22, 1, 0.36, 1] as const;

/*
 * Tek bir görünüm eşiği. Önceden bölümler -60px ve -80px arasında
 * gidip geliyordu; art arda gelen iki bölüm birbirinden farklı anlarda
 * açılınca kaydırma düzensiz hissettiriyordu. `amount` eklendi ki tetik
 * bölümün yüksekliğinden bağımsız olsun.
 */
const REVEAL_VIEWPORT = { once: true, margin: "-72px", amount: 0.15 } as const;

/** "Kimler İçin" sekmelerinin kendiliğinden geçiş aralığı. */
const PERSONA_DURATION_MS = 5200;
/** Kullanıcı sekmeye dokunduktan sonra zamanlayıcının susacağı süre. */
const PERSONA_GRACE_MS = 9000;

/*
 * Bölüm girişleri tek bir dil konuşur: aynı mesafe, aynı süre, aynı uzun
 * iniş eğrisi. Bulanıklık (`filter: blur`) kaldırıldı — her karede yeniden
 * boyama gerektiriyor, kaydırma sırasında kare düşürüyordu.
 */
const fadeUp = {
  hidden: { opacity: 0, y: 36 },
  visible: { opacity: 1, y: 0, transition: { duration: 1, ease: EASE_APPLE } },
};

const scaleIn = {
  hidden: { opacity: 0, y: 44, scale: 0.96 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 1.1, ease: EASE_APPLE } },
};

const stagger = {
  visible: { transition: { staggerChildren: 0.09 } },
};

/* ══════════════════════════════════════════════════════════════ */
/*  MAIN COMPONENT                                               */
/* ══════════════════════════════════════════════════════════════ */

export default function LandingPage({ onLogin, onRegister }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  /* Hem kahraman paralaksı hem sekme/tur zamanlayıcıları okuyor; tek yerde. */
  const reducedMotion = useReducedMotionSafe();
  const [persona, setPersona] = useState(0);
  /*
   * Sekmeler kendiliğinden ilerler. Dört uzmanlık alanı var ve okur yalnızca
   * kendisininkine bakıyordu; diğer üçü hiç görünmüyordu. Bölüm ekrandayken
   * dönüyor, kullanıcı bir sekmeye dokunduğunda susuyor — seçimini okumaya
   * vakti olsun; kendi seçtiği sekme altından kaymasın.
   */
  const personaRef = useRef<HTMLElement | null>(null);
  const [personaInView, setPersonaInView] = useState(false);
  const personaTouchedAt = useRef(0);

  const selectPersona = (i: number) => {
    personaTouchedAt.current = Date.now();
    setPersona(i);
  };

  useEffect(() => {
    const el = personaRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setPersonaInView(e.isIntersecting), { threshold: 0.35 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion || !personaInView) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - personaTouchedAt.current < PERSONA_GRACE_MS) return;
      setPersona((prev) => (prev + 1) % PERSONAS.length);
    }, PERSONA_DURATION_MS);
    return () => window.clearInterval(id);
  }, [reducedMotion, personaInView]);
  /*
   * Ürün önizlemesi temaya göre iki ayrı görüntü taşıyor. `theme` ilk
   * render'da sunucudaki varsayılana ("light") eşit; localStorage ancak
   * effect'te okunuyor. Koruma olmadan koyu temadaki ziyaretçi önce açık
   * görüntüyü indirip sonra koyusuna geçerdi. Bölüm katlamanın çok
   * altında olduğu için bu bekleme görünmez.
   */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  /*
   * Aurora sürüklenmesini kahraman bölümüne bağla.
   *
   * Katman sabit konumlu, yani animasyon sayfanın her yerinde çalışıyor ve
   * compositor hiç boşa çıkmıyordu. Kahraman ekrandan çıkınca duraklatılır;
   * geri dönüldüğünde kaldığı yerden devam eder.
   */
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const root = document.documentElement;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) root.removeAttribute("data-aurora");
        else root.setAttribute("data-aurora", "paused");
      },
      { threshold: 0 },
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      root.removeAttribute("data-aurora");
    };
  }, []);
  const { theme, toggle: toggleTheme } = useTheme();
  const [scrolled, setScrolled] = useState(false);

  /*
   * Kahraman paralaksı.
   *
   * Önceki kurgu üç dönüşümü birlikte uyguluyordu: y, scale ve opacity.
   * Ölçek değişimi kaydırma sırasında büyük başlığı bulanıklaştırıyor,
   * 0.35'e inen opaklık ise içerik hâlâ ekrandayken metni okunmaz hâle
   * getiriyordu. Kalan iki dönüşüm de yaya sarıldı: `useScroll` ham değeri
   * kaydırma olaylarıyla birlikte sıçrar, yay bunu sürekli hâle getirir.
   */
  const heroRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const heroEased = useSpringFM(heroProgress, SCROLL_SPRING);
  /*
   * Çıkış iki katmanlı: metin öne, hızla yukarı süzülüp söner; sahne
   * (seans kartı) daha yavaş kalır ve hafifçe geri çekilir. Göz önce
   * metni bırakır, kart bir an daha ekranda kalır — ardından gelen
   * bölüm kartın üstünden geçer gibi okunur. Başlık ölçeklenmez
   * (büyük yazıda ölçek titreşimi bulanıklık yapıyordu).
   */
  const heroTextY = useTransform(heroEased, [0, 1], [0, reducedMotion ? 0 : -150]);
  const heroTextOpacity = useTransform(heroEased, [0, 0.6], [1, reducedMotion ? 1 : 0]);
  const parallaxMockY = useTransform(heroEased, [0, 1], [0, reducedMotion ? 0 : 70]);
  const heroStageScale = useTransform(heroEased, [0, 1], [1, reducedMotion ? 1 : 0.9]);
  const heroStageOpacity = useTransform(heroEased, [0.35, 1], [1, reducedMotion ? 1 : 0.25]);

  /*
   * Üst çubuğun durumu `scroll` olayıyla değil Motion'ın kendi değeriyle
   * okunur. Olay dinleyicisi her kaydırma karesinde React'i uyandırıyordu;
   * `useMotionValueEvent` değeri render döngüsünün dışında izler ve durum
   * yalnızca eşik geçildiğinde değişir.
   */
  const { scrollY } = useScroll();
  /*
   * Üst çubuk aşağı kaydırırken çekilir, yukarı kaydırınca geri gelir.
   * Okurken ekranın tepesindeki 64px içeriğe kalır; geri dönmek isteyen
   * okurun ilk hareketi (yukarı kaydırma) çubuğu zaten çağırır. Menü
   * açıkken ya da sayfanın ilk ekranındayken çubuk her zaman görünür.
   */
  const [navHidden, setNavHidden] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    const next = y > 20;
    setScrolled((prev) => (prev === next ? prev : next));
    const prev = scrollY.getPrevious() ?? 0;
    const hide = y > 640 && y > prev + 2;
    const show = y < prev - 2 || y <= 640;
    if (hide) setNavHidden(true);
    else if (show) setNavHidden(false);
  });

  /* Açılış perdesi kalktı mı — kahraman girişi buna bağlı. */
  const introDone = useIntroDone();

  /*
   * Kahraman ışığı imleci izler. Konum motion değerinde tutulur, React'e
   * hiç dokunmaz; yay ışığa ağırlık verir, imlecin hemen arkasından
   * süzülür. Dokunmatik cihazda ışık sabit bir köşede durur.
   */
  const glowX = useMotionValue(0);
  const glowY = useMotionValue(0);
  const glowSX = useSpringFM(glowX, { stiffness: 60, damping: 20, mass: 0.8 });
  const glowSY = useSpringFM(glowY, { stiffness: 60, damping: 20, mass: 0.8 });
  /* Kart imlece doğru eğilir — en fazla 6°. */
  const tiltX = useMotionValue(0);
  const tiltY = useMotionValue(0);
  const cardRX = useSpringFM(tiltY, { stiffness: 120, damping: 18 });
  const cardRY = useSpringFM(tiltX, { stiffness: 120, damping: 18 });
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    glowX.set(r.width * 0.72);
    glowY.set(r.height * 0.32);
  }, [glowX, glowY]);
  const onHeroPointer = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || reducedMotion) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    glowX.set(px);
    glowY.set(py);
    tiltX.set(((px / r.width) - 0.5) * 12);
    tiltY.set(((py / r.height) - 0.5) * -12);
  };
  const onHeroLeave = () => {
    tiltX.set(0);
    tiltY.set(0);
  };

  // Mobil menü açıkken: scroll kilidi, Esc ile kapatma, odak tuzağı
  const menuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    /*
     * Kilit yalnızca `body` üzerindeydi; telefonda kaydırma kabı çoğu zaman
     * `documentElement` olduğu için menü açıkken arkadaki sayfa kayabiliyor,
     * menü kapandığında kullanıcı bambaşka bir yerde uyanıyordu. İki öge de
     * kilitleniyor; panelin kendi kaydırması `overscroll-contain` ile
     * zincirlenmiyor.
     */
    document.documentElement.style.overflow = menuOpen ? "hidden" : "";
    document.body.style.overflow = menuOpen ? "hidden" : "";
    setScrollLocked(menuOpen);
    if (!menuOpen) {
      return () => {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        setScrollLocked(false);
      };
    }

    const menuEl = menuRef.current;
    const focusables = () =>
      Array.from(
        menuEl?.querySelectorAll<HTMLElement>("button, a[href]") ?? []
      );
    focusables()[0]?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      setScrollLocked(false);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  /*
   * Önce menü kapanır, sonra kaydırılır. Ters sırada kaydırma emri kilit
   * hâlâ takılıyken veriliyordu; tarayıcı emri yutunca menüdeki bağlantı
   * hiçbir yere gitmiyordu. İki kare bekleniyor: biri React'in kilidi
   * kaldırması, diğeri düzenin oturması için.
   */
  const scrollTo = (id: string) => {
    setMenuOpen(false);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        smoothScrollTo(id);
      });
    });
  };

  return (
    <div id="top" className="min-h-[100dvh] font-(--font-sans) relative">
      <ScrollProgress />
      <SectionDots sections={SECTION_DOTS} />
      <FloatingCTA onRegister={onRegister} />

      {/* ── Navbar ── */}
      <motion.header
        initial={{ y: -80, opacity: 0 }}
        animate={
          introDone
            ? { y: navHidden && !menuOpen ? -80 : 0, opacity: 1 }
            : { y: -80, opacity: 0 }
        }
        transition={{ duration: navHidden ? 0.45 : 0.7, delay: introDone && !scrolled ? 0.55 : 0, ease: [0.22, 1, 0.36, 1] }}
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled
            ? "backdrop-blur-md border-b border-(--color-line) shadow-lg"
            : "backdrop-blur-sm"
        }`}
        style={{
          background: scrolled ? "var(--color-chrome-nav)" : "transparent",
        }}
      >
        {/* Telefonda yatay pay `--gutter` ile aynı: marka, altındaki kahraman
            metniyle aynı çizgiden başlasın. 24px'lik sabit pay 4px'lik bir
            kayma bırakıyor, üst çubuk içerikten kopuk duruyordu. */}
        <div className="max-w-7xl mx-auto px-(--gutter) sm:px-6 h-16 flex items-center justify-between">
          {/* Marka aynı zamanda "başa dön" düğmesi; 30px'lik kilit tek başına
              parmak hedefi olarak kısa kalıyordu. Dikey pay negatif kenar
              boşluğuyla dengelenir, çubuğun yüksekliği değişmez. */}
          <button
            type="button"
            onClick={() => scrollTo("top")}
            className="flex items-center gap-2.5 py-2 -my-2 pr-2 -mr-2"
          >
            <BrandLockup size={30} />
          </button>
          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((l) => (
              <button
                type="button"
                key={l.id}
                onClick={() => scrollTo(l.id)}
                className="text-sm text-(--color-text-soft) hover:text-(--color-text-strong) font-medium transition-colors px-4 py-2 rounded-lg"
              >
                <span className="roll">
                  <span>{l.label}</span>
                  <span aria-hidden="true">{l.label}</span>
                </span>
              </button>
            ))}
          </nav>
          <div className="hidden md:flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-(--color-text-muted) hover:text-(--color-primary) hover:bg-(--color-primary-light) bg-transparent border border-(--color-line) cursor-pointer transition-all duration-200"
              aria-label="Tema değiştir"
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              onClick={onLogin}
              className="text-sm font-semibold text-(--color-text-body) hover:text-(--color-text-strong) transition-colors px-4 py-2.5 rounded-xl hover:bg-(--color-surface)"
            >
              Giriş Yap
            </button>
            <Magnetic strength={10}>
              <button
                type="button"
                onClick={onRegister}
                className="btn-signature text-sm font-semibold px-5 py-2.5 rounded-xl"
              >
                <span className="roll">
                  <span>Hemen Başla</span>
                  <span aria-hidden="true">Hemen Başla</span>
                </span>
              </button>
            </Magnetic>
          </div>
          <div className="md:hidden flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-(--color-text-muted) hover:text-(--color-primary) bg-transparent border border-(--color-line) cursor-pointer"
              aria-label="Tema değiştir"
            >
              {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button
              type="button"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-(--color-text-body) border border-(--color-line)"
              onClick={() => setMenuOpen(true)}
              aria-label="Menüyü aç"
            >
              <Menu size={18} />
            </button>
          </div>
        </div>
      </motion.header>

      {/* ── Mobile Menu ──
          Panel üç parçaya ayrıldı: sabit başlık, kayan bağlantı listesi, sabit
          eylem şeridi. Önceden hepsi tek bir esnek sütundu; içerik ekrandan
          uzun olduğunda satırlar büzülüp 24px'e iniyor (parmakla vurulamaz
          hâle geliyor), en alttaki "Hemen Başla" ekranın dışında kalıyordu.
          Artık yalnızca liste kayar; eylemler her boyda görünür kalır. */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            ref={menuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Gezinme menüsü"
            /* Menü, açan düğmenin olduğu köşeden büyüyen bir daire olarak
               açılır; kapanırken aynı noktaya geri çekilir. Kullanıcı
               menünün nereden geldiğini ve nereye gittiğini görür. */
            initial={reducedMotion ? { opacity: 0 } : { clipPath: "circle(0% at calc(100% - 2.6rem) 2rem)" }}
            animate={reducedMotion ? { opacity: 1 } : { clipPath: "circle(150% at calc(100% - 2.6rem) 2rem)" }}
            exit={reducedMotion ? { opacity: 0 } : { clipPath: "circle(0% at calc(100% - 2.6rem) 2rem)" }}
            transition={{ duration: reducedMotion ? 0.15 : 0.75, ease: [0.76, 0, 0.24, 1] }}
            data-lenis-prevent
            className="fixed inset-0 z-[60] flex flex-col px-(--gutter) pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
            style={{ background: "var(--color-page-bg)" }}
          >
            <div className="flex items-center justify-between shrink-0 mb-4">
              <div className="flex items-center gap-2.5">
                <BrandLockup size={30} />
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="w-11 h-11 rounded-xl flex items-center justify-center text-(--color-text-soft) border border-(--color-line)"
                aria-label="Menüyü kapat"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-1 -mx-2 px-2">
              {NAV_LINKS.map((l, i) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => scrollTo(l.id)}
                  className="shrink-0 flex items-baseline gap-4 text-left text-(--color-text-strong) py-2.5 px-2 rounded-xl"
                >
                  <span className="numeral text-xs text-(--color-text-muted) w-6">0{i + 1}</span>
                  <span className="mask-line">
                    <motion.span
                      className="menu-link inline-block"
                      initial={reducedMotion ? false : { y: "110%" }}
                      animate={{ y: "0%" }}
                      exit={reducedMotion ? undefined : { y: "-110%" }}
                      transition={{ duration: 0.7, delay: 0.25 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {l.label}
                    </motion.span>
                  </span>
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2.5 shrink-0 pt-4 mt-2 border-t border-(--color-line)">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLogin();
                }}
                className="w-full py-3.5 text-center font-semibold border border-(--color-line) rounded-xl text-(--color-text-body) hover:bg-(--color-surface) transition-colors"
              >
                Giriş Yap
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onRegister();
                }}
                className="btn-signature w-full py-3.5 text-center font-semibold rounded-xl"
              >
                Hemen Başla
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ══════════════════════ HERO ══════════════════════ */}
      {/*
        Kahraman bölümü, iki sütunu eşit ağırlıkta tutar: solda tez, sağda
        ürünün ürettiği asıl şey — bir seans kaydı. Önceki kurguda kart
        `max-w-[26rem]` ile sağ sütunun içinde küçücük kalıyor, aradaki
        ~220px'lik boşluk kompozisyonu ikiye bölüyordu. Artık kart kendi
        sütununu doldurur ve iki sütun aynı tabana oturur.
      */}
      <section
        ref={heroRef}
        onPointerMove={onHeroPointer}
        onPointerLeave={onHeroLeave}
        className="pt-[5.25rem] sm:pt-24 md:pt-28 pb-10 sm:pb-12 md:pb-16 relative overflow-hidden lg:min-h-[100dvh] lg:flex lg:flex-col lg:justify-center"
      >
        <PaperBackdrop />
        {/* İmleci izleyen ışık — kâğıdın üstünde, içeriğin altında. */}
        <motion.span
          aria-hidden="true"
          className="hero-glow"
          style={{ x: glowSX, y: glowSY }}
          initial={{ opacity: 0 }}
          animate={{ opacity: introDone ? 1 : 0 }}
          transition={{ duration: 1.6, delay: 0.3 }}
        />

        <div className="shell shell-wide relative">
          <div className="grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-y-2 sm:gap-y-6 lg:gap-x-6 xl:gap-x-10 items-center">
            {/* Sol — tez */}
            <motion.div
              style={{ y: heroTextY, opacity: heroTextOpacity }}
              className="flex flex-col items-start gap-4 sm:gap-6"
            >
              {/*
                Başlık satır satır, kendi maskesinin altından yükselir. Önceki
                kurguda başlık tek blok olarak kayıyordu; satırların ağırlık
                merkezi ("Oyuna") okurun gözüne ancak blok durduktan sonra
                çarpıyordu. Şimdi her satır kendi anında gelir, vurgu satırı
                en son oturur.

                Taban 44px'ti: 320px'lik ekranda başlık dört satıra bölünüp
                kahraman bölümünü tek başına dolduruyor, birincil eylem
                katlamanın altına düşüyordu. Dar ekranda ölçek viewport'la
                akar, 640px'ten itibaren eski ölçek aynen devam eder.
              */}
              <h1 className="text-[clamp(2rem,9vw,2.75rem)] sm:text-6xl lg:text-[clamp(3.4rem,4.1vw,4.6rem)] text-(--color-text-strong) leading-[1.02] sm:leading-[0.98] m-0 tracking-[-0.045em]">
                <MaskLines
                  play={introDone}
                  delay={0.1}
                  stagger={0.11}
                  lines={[
                    "Terapi Seanslarını",
                    <>
                      {/* Vurgu tek kelimede: asıl iddia dönüşümün nereye olduğu. */}
                      <span className="accent-line">Oyuna</span> Dönüştür
                    </>,
                  ]}
                />
              </h1>

              <Rise play={introDone} delay={0.4}>
                <p className="text-[0.9375rem] sm:text-lg md:text-xl text-(--color-text-soft) leading-relaxed max-w-[34rem] m-0">
                  Çocukların bilişsel ve motor becerilerini geliştirirken
                  eğlenmelerini sağlayın. İlerlemeyi dijital olarak takip edin,
                  seansları kişiselleştirin.
                </p>
              </Rise>

              {/* `.magnetic` sarmalayıcısı `inline-flex`: içindeki `w-full`
                  sarmalayıcının içerik genişliğini ölçü alıyordu, birincil
                  eylem telefonda ikincil eylemden dar çıkıp zayıf görünüyordu.
                  Genişlik sarmalayıcıya da veriliyor. */}
              <Rise play={introDone} delay={0.52} className="w-full sm:w-auto">
                <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap w-full sm:w-auto">
                  <Magnetic strength={14} className="w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={onRegister}
                      className="btn-signature group flex items-center justify-center gap-2.5 font-semibold px-7 py-3.5 rounded-xl text-sm w-full sm:w-auto"
                    >
                      <span className="roll">
                        <span>Hemen Başla</span>
                        <span aria-hidden="true">Hemen Başla</span>
                      </span>
                      <ArrowRight
                        size={16}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </button>
                  </Magnetic>
                  <button
                    type="button"
                    onClick={() => scrollTo("games")}
                    className="flex items-center justify-center gap-2.5 font-semibold px-7 py-3.5 rounded-xl text-sm w-full sm:w-auto transition-colors duration-200 hover:bg-(--color-surface-elevated)"
                    style={{
                      background: "var(--color-surface)",
                      color: "var(--color-text-body)",
                      border: "1px solid var(--color-line-strong)",
                    }}
                  >
                    <Play size={14} />
                    <span className="roll">
                      <span>Oyunları İncele</span>
                      <span aria-hidden="true">Oyunları İncele</span>
                    </span>
                  </button>
                </div>
              </Rise>
              {/* Oyunların dayandığı paradigmalar: iddia değil, kaynak. Her
                  biri oyunun beceri alanının rengini taşır. */}
              <Rise play={introDone} delay={0.66}>
                <p className="hero-proof m-0 mt-1 sm:mt-3">
                  <span className="font-semibold text-(--color-text-body)">Kanıta dayalı:</span>
                  {[
                    { t: "Corsi blok testi", c: "var(--color-domain-memory)" },
                    { t: "Fitts yasası", c: "var(--color-domain-motor)" },
                    { t: "Treisman & Gelade", c: "var(--color-domain-visual)" },
                    { t: "Matris akıl yürütme", c: "var(--color-domain-cognitive)" },
                  ].map((x) => (
                    <span key={x.t} className="hero-proof-item" style={{ ["--c" as string]: x.c }}>
                      <i aria-hidden="true" />
                      {x.t}
                    </span>
                  ))}
                </p>
              </Rise>
            </motion.div>

            {/*
              Sağ — tek bir ölçümün büyütülmüş hâli.

              Kahramanın işi bilgi vermek değil, tek bir şeyi güzel söylemek —
              bilgi zaten sayfanın geri kalanında var. Bkz. HeroPulse.

              Kart imlece doğru hafifçe eğilir (perspektif sarmalayıcıda) ve
              kaydırmayla kendi hızında aşağı süzülür: kahramanın iki katmanı
              farklı derinlikte okunur.
            */}
            <motion.div
              initial={{ opacity: 0, y: 60, scale: 0.94 }}
              animate={introDone ? { opacity: 1, y: 0, scale: 1 } : undefined}
              transition={{ duration: 1.2, delay: 0.25, ease }}
              style={{ y: parallaxMockY }}
              className="relative lg:-mr-4 xl:-mr-8 max-lg:-mx-2"
            >
              <motion.div style={{ scale: heroStageScale, opacity: heroStageOpacity, transformOrigin: "50% 30%" }}>
                <HeroStage progress={heroEased} tiltX={cardRY} tiltY={cardRX} play={introDone} />
              </motion.div>
            </motion.div>
          </div>
        </div>

        {/* Kaydırma ipucu — yalnızca kahraman tam ekranken (lg); metinle birlikte söner. */}
        <motion.div style={{ opacity: heroTextOpacity }} className="hidden lg:block">
        <motion.button
          type="button"
          onClick={() => scrollTo("manifesto")}
          initial={{ opacity: 0 }}
          animate={{ opacity: introDone ? 1 : 0 }}
          transition={{ duration: 0.8, delay: 1.1 }}
          className="hidden lg:flex absolute bottom-8 left-1/2 -translate-x-1/2 flex-col items-center gap-3 text-(--color-text-muted) hover:text-(--color-text-strong) transition-colors"
          aria-label="Aşağı kaydır"
        >
          <span className="text-[12px]">Kaydır</span>
          <span className="scroll-cue" aria-hidden="true" />
        </motion.button>
        </motion.div>
      </section>

      {/* ══════════════════════ RAKAMLARLA MİMİO ══════════════════════
          Şerit kahraman bölümünün içindeyken onu beş metin ögesine
          çıkarıyor ve birincil eylemi katlamanın altına itiyordu. Kendi
          bölümüne alındı: kahraman tek bir iddiada bulunur, sayılar hemen
          altında onu doğrular. */}
      <section className="section-tight relative">
        <div className="shell shell-wide">
        {/* Rakamlarla Mimio — her değer platform verisinden türetilir,
            elle yazılmış sayı yoktur (bkz. lib/platform-stats.ts).
            Kutulanmış ızgara yerine editoryal ölçek: üstte tek bir
            kılcal çizgi, sütunlar arasında dikey ayraç. */}
        {/* Dikey ayraç ve sol pay sıraya (i > 0) bağlıydı. Telefonda ızgara
            iki sütuna indiğinde üçüncü kutu satır başına düşüyor, ayracı
            ekranın sol kenarına yapışıyor, metni içeri kaçıyordu. Ayraç
            artık yalnızca dört sütunlu düzende (lg) çizilir; telefonda
            sütunları boşluk ayırır. */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={REVEAL_VIEWPORT}
          variants={stagger}
          className="pt-5 sm:pt-7 grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4 lg:gap-0"
          style={{ borderTop: "1px solid var(--color-line-strong)" }}
        >
          {HERO_STATS.map((stat) => (
            <motion.div
              key={stat.label}
              variants={fadeUp}
              className="flex flex-col gap-1.5 py-2 min-w-0 lg:px-6 lg:border-l lg:border-(--color-line) lg:first:pl-0 lg:first:border-l-0 lg:last:pr-0"
            >
              <p className="figure text-[2rem] sm:text-[3.5rem] text-(--color-text-strong) leading-none m-0">
                <CountUp value={stat.value} />
              </p>
              <p className="text-[0.8125rem] sm:text-sm font-semibold text-(--color-text-body) m-0">
                {stat.label}
              </p>
              <p className="text-xs text-(--color-text-muted) leading-snug m-0">
                {stat.hint}
              </p>
            </motion.div>
          ))}
        </motion.div>
        </div>
      </section>

      {/* ══════════════════════ MANİFESTO ══════════════════════
          Sayfanın tezi tek bir paragrafta. Okur kaydırdıkça kelimeler
          soluk tondan tam tona geçer: paragraf okurun hızında yazılır.
          Kahramanın vaadi ("oyuna dönüştür") ile ürünün geri kalanı
          (ölçüm, plan, rapor) arasındaki köprü burası. */}
      <section id="manifesto" className="section relative">
        <div className="shell shell-wide">
          <div className="max-w-[68rem]">
            <ScrubWords
              className="m-0 font-display text-[clamp(1.5rem,4.4vw,3.6rem)] leading-[1.12] tracking-[-0.035em] text-(--color-text-strong) font-semibold"
              accent={["oyunda", "ölçümdür", "planına"]}
              text="Bir çocuğun oyunda geçirdiği her saniye, terapist için bir ölçümdür. Mimio o saniyeleri kaydeder, önceki seanslarla karşılaştırır ve gelecek haftanın planına geri yazar — siz yalnızca çocuğa bakın."
            />
          </div>
        </div>
      </section>

      {/* ══════════════════════ BECERİ ŞERİDİ ══════════════════════ */}
      <TrustMarquee />

      {/* ══════════════════════ FEATURES — BENTO GRID w/ TILT ══════════════════════
          Telefonda bölüm payı 48px: on bir bölümlük bir tanıtım sayfasında
          yalnızca bölüm araları bir ekran boyundan fazla yer tutuyordu. Dar
          ekranda pay 40px'e iner (`!` şart: `.section` katmansız yazılmış,
          katmanlı yardımcıyı bastırıyor). 640px'ten itibaren ritim aynı. */}
      <section id="features" className="section max-sm:py-10! relative">
        <SectionStage className="shell shell-wide">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            variants={stagger}
            className="text-center mb-10 sm:mb-16"
          >
            {/* Bölüm başlıkları telefonda 36px basıyordu: iki satırlık başlık
                üç satıra taşıp ekranın yarısını yiyordu. Ölçek 640px'in
                altında viewport'la akar, üstünde eski değerinde kalır. */}
            <h2 className="text-[clamp(1.875rem,8vw,2.5rem)] md:text-6xl text-(--color-text-strong) mb-3 sm:mb-5">
              <MaskLines lines={["İhtiyacınız Olan", <span key="a" className="accent-line">Her Şey Tek Yerde</span>]} />
            </h2>
            <motion.p
              variants={fadeUp}
              className="text-(--color-text-soft) text-[0.9375rem] sm:text-lg max-w-xl mx-auto"
            >
              Mimio, ergoterapistlerin klinik süreçlerini kolaylaştırmak için
              tasarlandı.
            </motion.p>
          </motion.div>

          {/* Izgara imleç konumunu her karta yazar; kartın kenarı imlece
              yakın tarafında aydınlanır (bkz. `.spotlight-card`). */}
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            variants={stagger}
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse") return;
              const cards = e.currentTarget.querySelectorAll<HTMLElement>(".spotlight-card");
              cards.forEach((c) => {
                const r = c.getBoundingClientRect();
                c.style.setProperty("--sx", `${e.clientX - r.left}px`);
                c.style.setProperty("--sy", `${e.clientY - r.top}px`);
              });
            }}
            className="spotlight-grid grid sm:grid-cols-2 md:grid-cols-4 gap-4"
          >
            {FEATURES.map((f, fi) => {
              const Icon = f.icon;
              const isLarge = f.size === "large";
              const Demo = f.demo;
              return (
                <motion.div
                  key={f.title}
                  variants={scaleIn}
                  className={
                    isLarge ? "sm:col-span-2 md:col-span-2" : "md:col-span-1"
                  }
                >
                  <TiltCard max={5} className="h-full">
                    {/*
                      Kart üstte işini oynayan bir görsel, altta başlık ve tek
                      cümle taşır (bkz. FeatureDemos). İkon artık başlığın
                      yanında küçük bir işaret: kartı tanıtan şey görsel.
                      Geniş hücrelerin kalıcı tonu korunur — ızgaranın çapası.
                    */}
                    <div
                      className="spotlight-card glass rounded-2xl sm:rounded-3xl p-2.5 sm:p-3 relative overflow-hidden group cursor-default transition-[border-color,box-shadow] duration-300 h-full flex flex-col"
                      style={
                        isLarge
                          ? {
                              backgroundImage: `radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, ${f.color} 9%, transparent), transparent 62%)`,
                            }
                          : undefined
                      }
                    >
                      <div className="tilt-layer-1">
                        <Demo offset={fi * 420} />
                      </div>
                      <div className="px-2 pt-4 pb-2 sm:px-3 sm:pt-5 sm:pb-3 flex-1 flex flex-col">
                        <h3 className="tilt-layer-2 font-bold text-(--color-text-strong) mb-1.5 text-[1.0625rem] sm:text-lg flex items-center gap-2 m-0">
                          <Icon size={17} aria-hidden="true" style={{ color: f.color }} strokeWidth={2.25} />
                          {f.title}
                        </h3>
                        <p className="text-[0.8125rem] sm:text-sm text-(--color-text-soft) leading-relaxed m-0">
                          {f.body}
                        </p>
                      </div>
                    </div>
                  </TiltCard>
                </motion.div>
              );
            })}
          </motion.div>
        </SectionStage>
      </section>

      {/* ══════════════════════ ÜRÜN ÖNİZLEMESİ ══════════════════════
          Kahraman haftanın planını çiziyor; burası o planın içinde geçen günü
          gösteriyor — ve burası gerçek bir ekran görüntüsü.

          Görüntü `capture-app-shots.mjs` ile demo hesabına gerçekten girilerek
          çekiliyor, ekrandaki her sayı seed verisinden geliyor. Pencere
          çerçevesi bilerek yok: çerçeve ekran görüntüsünün gerçek olduğunu
          değil, öyle görünmeye çalıştığını söylüyordu.

          Ekran görüntüsü burada, kahramanda değil: tam genişlikte basıldığı
          için okunuyor. Kahramanın dar sütununda küçülüp kenar bar ve yarım
          kalmış kartlardan ibaret bir gürültüye dönüşüyordu. */}
      <section className="section max-sm:py-10! relative overflow-hidden">
        <SectionStage className="shell shell-wide">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            variants={stagger}
            className="max-w-2xl mb-8 sm:mb-12"
          >
            <h2 className="text-[clamp(1.875rem,8vw,2.5rem)] md:text-6xl text-(--color-text-strong) mb-3 sm:mb-4">
              <MaskLines lines={["Seansın Sabahı", <span key="a" className="accent-line">Tek Ekranda</span>]} />
            </h2>
            <motion.p
              variants={fadeUp}
              className="text-(--color-text-soft) text-[0.9375rem] sm:text-lg m-0"
            >
              Günün akışı, sıradaki danışan, ortalama skorun eğilimi ve plana
              dokunması gereken uyarılar.
            </motion.p>
          </motion.div>

          <ScrollPerspective>
          <figure className="m-0">
            <div
              className="rounded-2xl md:rounded-3xl overflow-hidden border border-(--color-line-strong)"
              style={{ boxShadow: "var(--shadow-lg)" }}
            >
              {mounted ? (
                <Image
                  src={theme === "dark" ? "/app/dashboard-dark.webp" : "/app/dashboard-light.webp"}
                  alt="Mimio panelinde bir günün akışı: zaman çizelgesi, sıradaki seans ve gelişim uyarıları"
                  width={2200}
                  height={1375}
                  sizes="(max-width: 767px) 100vw, (max-width: 1279px) 90vw, 1200px"
                  className="w-full h-auto block"
                />
              ) : (
                /* Tema çözülene kadar aynı orana sahip sessiz bir yüzey:
                   görüntü yerine oturduğunda düzen kaymaz (CLS). */
                <div className="w-full aspect-[2200/1375] bg-(--color-surface)" />
              )}
            </div>
            <figcaption className="mt-3 text-xs text-(--color-text-muted)">
              Demo hesabındaki gerçek ekran. Danışan adları kurgusaldır.
            </figcaption>
          </figure>
          </ScrollPerspective>
        </SectionStage>
      </section>

      {/* ══════════════════════ STICKY WALKTHROUGH ══════════════════════ */}
      <StickyWalkthrough />

      {/* ══════════════════════ HAFTANIN RİTMİ ══════════════════════
          Kahraman tek bir ölçümü büyütüyor; burası o ölçümün içinde durduğu
          haftayı gösteriyor, aşağıdaki bölüm de o haftanın içindeki günü.
          Üçü aynı veriyi üç ölçekte anlatıyor: seans, hafta, gün.

          Yüzey burada, kahramanda değil: yedi sütunlu bir takvim ancak tam
          genişlikte okunuyor. Dar bir kolonda danışan adları kırpılıyor ve
          panelin tek işi ("kim, ne zaman, hangi oyun") kayboluyor. */}
      <section className="section max-sm:py-10! relative overflow-hidden">
        <SectionStage className="shell shell-wide">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            variants={stagger}
            className="max-w-2xl mb-8 sm:mb-12"
          >
            <h2 className="text-[clamp(1.875rem,8vw,2.5rem)] md:text-6xl text-(--color-text-strong) mb-3 sm:mb-4">
              {/* İki satır, ikincisi vurgulu — "Kurun" tek başına son satıra düşüyordu. */}
              <MaskLines lines={["Haftanın Planı", <span key="a" className="accent-line">Bir Bakışta</span>]} />
            </h2>
            <motion.p
              variants={fadeUp}
              className="text-(--color-text-soft) text-[0.9375rem] sm:text-lg m-0"
            >
              Yedi günün tamamı, alan renkleriyle bloklar ve planın hangi
              beceriye ne kadar yer ayırdığını söyleyen denge.
            </motion.p>
          </motion.div>

          <Rise y={60}>
            <WeekRhythmPanel />
          </Rise>
        </SectionStage>
      </section>

      {/* ══════════════════════ HOW IT WORKS ══════════════════════
          Numaralandırma burada gerçek bir sıra bildiriyor: hesap açmadan
          danışan eklenemez, danışan olmadan seans oynanamaz. Bu yüzden
          adımlar yatay bir akış olarak, aralarında ok ile gösteriliyor. */}
      <section id="how-it-works" className="section-tight relative">
        <SectionStage className="shell" style={{ maxWidth: "68rem" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            variants={stagger}
            className="section-head section-head-center"
          >
            <h2 className="section-title">
              <MaskLines lines={["Üç Adımda Başlayın"]} />
            </h2>
            <motion.p variants={fadeUp} className="section-sub">
              Kurulum gerekmez; hesabı açtığınız gün ilk seansı oynatabilirsiniz.
            </motion.p>
          </motion.div>
          {/*
            Üç eş kart yerine tek sütunlu dikey akış. Kartlar burada bir
            hiyerarşi bildirmiyordu: üç adım eşit ağırlıkta ve sırayla
            okunuyor. Sol ray sırayı taşır, `01/02/03` etiketine gerek
            bırakmaz — `<ol>` sırayı zaten hem anlamsal hem görsel olarak
            veriyor. Ray son adımın ikonunda biter, boşluğa uzamaz.
          */}
          <motion.ol
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            variants={stagger}
            className="relative mx-auto max-w-2xl lg:max-w-none list-none p-0 m-0 flex flex-col gap-7 sm:gap-9 lg:grid lg:grid-cols-3 lg:gap-12"
          >
            <ScrollRail className="absolute left-[1.375rem] top-6 bottom-6 w-px overflow-hidden lg:hidden" />
            {/* Geniş ekranda adımlar yan yana; aradaki hat kaydırmayla
                soldan sağa çizilir ve son adımın ikonunda biter. */}
            <span aria-hidden="true" className="steps-rail-x hidden lg:block absolute top-[1.375rem] left-[1.375rem] right-[calc((100%-6rem)/3-1.375rem)] h-px" />
            {STEPS.map((step) => {
              const StepIcon = step.icon;
              return (
                <motion.li
                  key={step.num}
                  variants={fadeUp}
                  className="relative flex items-start gap-4 sm:gap-5 lg:flex-col lg:gap-6"
                >
                  <div
                    className="relative z-[1] w-11 h-11 shrink-0 rounded-xl flex items-center justify-center"
                    style={{
                      background: "var(--color-surface-strong)",
                      border: `1px solid color-mix(in srgb, ${step.color} 24%, transparent)`,
                    }}
                  >
                    <StepIcon size={20} style={{ color: step.color }} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 pt-1.5 lg:pt-0">
                    <span aria-hidden="true" className="hidden lg:block numeral text-[3.25rem] leading-none tracking-[-0.04em] text-(--color-line-strong) mb-4">
                      {step.num}
                    </span>
                    <h3 className="font-bold text-(--color-text-strong) text-base lg:text-xl m-0 mb-1 lg:mb-2">
                      {step.title}
                    </h3>
                    <p className="text-[0.8125rem] sm:text-sm lg:text-[0.9375rem] text-(--color-text-soft) leading-relaxed m-0">
                      {step.body}
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </motion.ol>
        </SectionStage>
      </section>

      {/* ══════════════════════ GAMES — HORIZONTAL CAROUSEL ══════════════════════ */}
      <GamesCarousel onLogin={onLogin} />

      {/* ══════════════════════ COMPARISON ══════════════════════ */}
      <ComparisonSection />

      {/* ══════════════════════ PERSONAS — KİMLER İÇİN ══════════════════════ */}
      {/*
        Dört uzmanlık alanı, dört eş kart olarak `md:grid-cols-4` içinde
        sıkışıyordu: Türkçe rol adları ("Nörolojik Rehabilitasyon Uzmanı")
        üç satıra bölünüyor, gövde metni kartın içinde nefes alamıyordu.
        Ayrıca eş kart ızgarası sayfada zaten Özellikler bölümünün dili.
        Burada okur dört rolden yalnızca kendisininkini arıyor: seçim işi
        sekmeye devrediliyor, seçilen rol tam genişlikte anlatılıyor.
      */}
      <section ref={personaRef} id="testimonials" className="section max-sm:py-10! relative overflow-hidden">
        <SectionStage className="shell" style={{ maxWidth: "68rem" }}>
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={REVEAL_VIEWPORT}
            variants={stagger}
            className="max-w-2xl mb-8 sm:mb-10"
          >
            <h2 className="text-[clamp(1.875rem,8vw,2.5rem)] md:text-6xl text-(--color-text-strong) mb-3 sm:mb-4">
              <MaskLines lines={["Hangi Uzmanlar", "İçin Tasarlandı?"]} />
            </h2>
            <motion.p
              variants={fadeUp}
              className="text-(--color-text-soft) text-[0.9375rem] sm:text-lg m-0"
            >
              Mimio, farklı uzmanlık alanlarının klinik iş akışına uyum sağlar.
            </motion.p>
          </motion.div>

          {/* Sekme şeridi telefonda yatay kayar; ok tuşları listeyi dolaşır. */}
          <div
            role="tablist"
            aria-label="Uzmanlık alanları"
            onKeyDown={(e) => {
              if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
              e.preventDefault();
              const step = e.key === "ArrowRight" ? 1 : -1;
              personaTouchedAt.current = Date.now();
              setPersona((i) => (i + step + PERSONAS.length) % PERSONAS.length);
            }}
            className="flex gap-2 overflow-x-auto no-scrollbar -mx-(--gutter) px-(--gutter) sm:mx-0 sm:px-0 pb-1"
          >
            {PERSONAS.map((p, i) => {
              const selected = persona === i;
              return (
                <button
                  type="button"
                  key={p.role}
                  role="tab"
                  id={`persona-tab-${i}`}
                  aria-selected={selected}
                  aria-controls="persona-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => selectPersona(i)}
                  className={`shrink-0 whitespace-nowrap text-[0.8125rem] sm:text-sm font-semibold px-4 py-2.5 rounded-xl transition-colors ${
                    selected
                      ? "text-(--color-primary-ink)"
                      : "text-(--color-text-soft) hover:text-(--color-text-strong)"
                  }`}
                  style={{
                    background: selected ? "var(--color-primary-light)" : "transparent",
                    border: `1px solid ${selected ? "var(--color-line-strong)" : "var(--color-line-soft)"}`,
                  }}
                >
                  {p.role}
                </button>
              );
            })}
          </div>

          <div
            id="persona-panel"
            role="tabpanel"
            aria-labelledby={`persona-tab-${persona}`}
            className="glass rounded-2xl sm:rounded-3xl mt-4 p-5 sm:p-8"
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={PERSONAS[persona].role}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.28, ease }}
                className="grid gap-5 sm:gap-8 md:grid-cols-[auto_1fr] items-start"
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                  style={{
                    background: `color-mix(in srgb, ${PERSONAS[persona].accent} 12%, transparent)`,
                    border: `1px solid color-mix(in srgb, ${PERSONAS[persona].accent} 26%, transparent)`,
                  }}
                >
                  {(() => {
                    const PersonaIcon = PERSONAS[persona].icon;
                    return (
                      <PersonaIcon
                        size={22}
                        aria-hidden="true"
                        style={{ color: PERSONAS[persona].accent }}
                      />
                    );
                  })()}
                </div>
                <div className="min-w-0">
                  <p className="text-[0.9375rem] sm:text-lg text-(--color-text-body) leading-relaxed m-0 max-w-[58ch]">
                    {PERSONAS[persona].text}
                  </p>
                  <p className="text-xs text-(--color-text-muted) m-0 mt-4 sm:mt-5">
                    Çalıştığı ekran: {PERSONAS[persona].module}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </SectionStage>
      </section>
      {/* ══════════════════════ FAQ ══════════════════════ */}
      <FAQSection />

      {/* ══════════════════════ CTA ══════════════════════ */}
      {/* Kapanış bölümünde milimetrik kâğıt bilinçli olarak yok: ızgara
          kahraman bölümünün imzası, sayfanın ortasında tekrar edince hem
          etkisini yitiriyor hem de bölüm sınırında sert bir kenar bırakıyor. */}
      {/* Bu bölümün tek çocuğu `shell` taşımıyordu: telefonda düğmeler
          ekranın kenarına yapışıyor, metin kenar boşluksuz okunuyordu.
          Yatay pay yalnızca dar ekranda ekleniyor — masaüstünde blok zaten
          ortalanmış ve genişliği sınırlı. */}
      <ClosingCTA onLogin={onLogin} onRegister={onRegister} />

      {/* ══════════════════════ FOOTER ══════════════════════ */}
      <footer
        className="border-t border-(--color-line) px-(--gutter) sm:px-6 relative overflow-hidden"
        style={{ background: "var(--color-surface)" }}
      >
        <div className="max-w-7xl mx-auto pt-10 sm:pt-16 pb-8">
          <div className="grid gap-8 sm:gap-10 md:grid-cols-[1.4fr_1fr_1fr] mb-8 sm:mb-14">
            {/* Marka */}
            <div className="flex flex-col gap-4 max-w-sm">
              <div className="flex items-center gap-2.5">
                <BrandLockup size={30} />
              </div>
              <p className="text-sm text-(--color-text-soft) leading-relaxed">
                Ergoterapistler için oyun temelli seans yönetimi: danışan
                takibi, haftalık plan, ilerleme raporları ve kanıta dayalı
                terapi oyunları, tek platformda.
              </p>
            </div>

            {/* Keşfet — dokunma hedefleri zaten 44px'e yükseltiliyor; araya
                ayrıca 12px koyunca liste telefonda gereksiz uzuyordu. */}
            <div className="flex flex-col gap-1 sm:gap-3">
              <p className="text-xs font-semibold text-(--color-text-soft)">
                Keşfet
              </p>
              {NAV_LINKS.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  onClick={() => scrollTo(l.id)}
                  /* Dokunma payı global kuraldan (`pointer: coarse` → 44px)
                     değil, düğmenin kendisinden gelsin: dokunmatik dizüstü
                     gibi kuralın eşleşmediği cihazlarda alt bilgi bağlantıları
                     14px'lik bir metin şeridine iniyordu. */
                  className="w-fit text-sm text-(--color-text-soft) hover:text-(--color-text-strong) transition-colors text-left py-2.5 -my-1"
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Başlayın */}
            <div className="flex flex-col gap-3">
              <p className="text-xs font-semibold text-(--color-text-soft)">
                Başlayın
              </p>
              <p className="text-sm text-(--color-text-soft) leading-relaxed">
                Kurulum gerektirmez; ilk seansınızı dakikalar içinde
                başlatın.
              </p>
              <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 mt-1">
                <button
                  type="button"
                  onClick={onRegister}
                  className="btn-signature text-sm font-semibold px-5 py-2.5 rounded-xl text-center"
                >
                  Hemen Başla
                </button>
                <button
                  type="button"
                  onClick={onLogin}
                  className="text-sm font-semibold text-(--color-text-body) hover:text-(--color-text-strong) px-5 py-2.5 rounded-xl border border-(--color-line) hover:border-(--color-primary)/30 transition-all text-center"
                >
                  Giriş Yap
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-(--color-line-soft)">
            <p className="text-xs text-(--color-text-muted)">
              © {new Date().getFullYear()} Mimio. Tüm hakları saklıdır.
            </p>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-3">
              <p className="text-xs text-(--color-text-muted) m-0">
                Çocuklar için tasarlandı, terapistler için geliştirildi.
              </p>
              {/* Geliştiricinin GitHub profili — alt bilginin en sağ alt köşesi. */}
              <a
                href="https://github.com/ahmetakyapi"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ahmetakyapi GitHub profili"
                title="github.com/ahmetakyapi"
                className="group inline-flex items-center gap-2 shrink-0 rounded-full border border-(--color-line) px-3 py-1.5 text-xs font-medium text-(--color-text-soft) hover:text-(--color-text-strong) hover:border-(--color-line-strong) transition-colors"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true" className="transition-transform duration-300 group-hover:rotate-[-8deg] group-hover:scale-110">
                  <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                </svg>
                <span>ahmetakyapi</span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════ */
/*  KAPANIŞ                                                       */
/* ══════════════════════════════════════════════════════════════ */

/**
 * Kapanış paneli kaydırmayla açılır.
 *
 * Panel sayfaya kenarlarından içeri çekilmiş, köşeleri yuvarlak bir kart
 * olarak girer; okur yaklaştıkça kenarlarına doğru genişleyip ekranı
 * kaplar. Sayfanın açık zemininden koyu bir "son sahneye" geçiş, perdenin
 * kendisi gibi okunur. Koyu zemin temadan bağımsızdır: kapanış her iki
 * temada da aynı ağırlıkta.
 */
function ClosingCTA({ onLogin, onRegister }: Props) {
  const ref = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotionSafe();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.15"] });
  const p = useSpringFM(scrollYProgress, SCROLL_SPRING);
  const inset = useTransform(p, [0, 1], [7, 0]);
  const radius = useTransform(p, [0, 1], [44, 0]);
  const clipPath = useTransform(
    [inset, radius],
    ([i, r]: number[]) => `inset(${i * 0.6}% ${i}% 0% ${i}% round ${r}px)`,
  );

  return (
    <section id="cta" ref={ref} className="relative">
      <motion.div
        className="cta-panel py-[clamp(5rem,14vw,11rem)]"
        style={reduced ? { clipPath: "none" } : { clipPath }}
      >
        <CtaBlocks />
        <div className="relative z-[1] max-w-5xl mx-auto text-center px-(--gutter) flex flex-col items-center gap-6 sm:gap-9">
          <h2 className="text-[clamp(2.25rem,9vw,6.5rem)] leading-[0.98] tracking-[-0.05em] m-0" style={{ color: "#ffffff" }}>
            <MaskLines
              lines={[
                "Klinik Süreçlerinizi",
                <span key="a" className="cta-accent">Bugün Dijitalleştirin</span>,
              ]}
            />
          </h2>
          <Rise delay={0.2}>
            <p className="text-[0.9375rem] sm:text-lg md:text-xl max-w-lg m-0" style={{ color: "rgba(234,242,255,0.72)" }}>
              Mimio ile terapi seanslarınızı daha ölçülebilir, daha eğlenceli ve
              daha verimli hale getirin.
            </p>
          </Rise>
          <Rise delay={0.3} className="w-full sm:w-auto">
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 w-full sm:w-auto">
              <Magnetic strength={22} className="w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onRegister}
                  className="btn-light group flex items-center justify-center gap-2.5 font-semibold px-7 sm:px-11 py-4 sm:py-5 rounded-2xl text-[0.9375rem] sm:text-base w-full sm:w-auto"
                >
                  <span className="roll">
                    <span>Hemen Başla</span>
                    <span aria-hidden="true">Hemen Başla</span>
                  </span>
                  <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                </button>
              </Magnetic>
              <button
                type="button"
                onClick={onLogin}
                className="text-sm font-semibold px-7 py-4 sm:py-5 rounded-2xl transition-colors w-full sm:w-auto text-center hover:bg-white/10"
                style={{ color: "#eaf2ff", border: "1px solid rgba(234,242,255,0.22)" }}
              >
                <span className="roll">
                  <span>Giriş Yap</span>
                  <span aria-hidden="true">Giriş Yap</span>
                </span>
              </button>
            </div>
          </Rise>
          <Rise delay={0.4}>
            <div
              className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 sm:gap-8 mt-1 sm:mt-2 text-[0.8125rem] sm:text-sm"
              style={{ color: "rgba(234,242,255,0.72)" }}
            >
              {[
                { icon: CheckCircle2, text: "Tarayıcıda çalışır" },
                { icon: Clock, text: "Kurulum gerektirmez" },
                { icon: Shield, text: "Güvenli veri" },
              ].map((t) => (
                <span key={t.text} className="flex items-center gap-2">
                  <t.icon size={15} style={{ color: "#4fe3b5" }} />
                  {t.text}
                </span>
              ))}
            </div>
          </Rise>
        </div>
      </motion.div>
    </section>
  );
}
