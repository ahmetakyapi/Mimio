"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence, useMotionValueEvent, useScroll } from "framer-motion";
import { Menu, Moon, Plus, Sun, X } from "lucide-react";
import { useTheme } from "./ThemeProvider";
import { HeroGame } from "./landing/HeroGame";
import { SessionStory } from "./landing/SessionStory";
import { CtaBlocks } from "./landing/CtaBlocks";
import { BrandLockup } from "./brand/BlockMark";
import { GameCover } from "./game/GameCover";
import { GAME_TABS } from "@/lib/game-constants";
import type { PlatformGameKey } from "@/lib/platform-data";
import { MaskLines, Rise, useReducedMotionSafe } from "./motion/Reveal";
import { setScrollLocked, smoothScrollTo } from "./motion/SmoothScroll";
import { useIntroDone } from "./motion/Intro";

/*
 * Tanıtım sayfası.
 *
 * Tek iddia: seans oyunla yürür, ölçüm kendiliğinden tutulur. Kahraman bunu
 * anlatmaz, oynatır; sahnedeki bloklar Sıra Hafızası'nın kuralıyla çalışır, yanındaki not gerçek ölçümden yazılır.
 * Sonrası sırayla: oyunlar, bir seansın akışı, günlük ekran, oyunların
 * dayandığı görevler, sorular. Her bölüm tek şey anlatır. Sayı ve iddialar üründen gelir.
 */

interface Props {
  readonly onLogin: () => void;
  readonly onRegister: () => void;
}

const NAV_LINKS = [
  { label: "Oyunlar", id: "games" },
  { label: "Bir Seans", id: "session" },
  { label: "Dayanaklar", id: "evidence" },
  { label: "Sorular", id: "faq" },
] as const;

/* "i"nin noktası minik bir oyun bloğu. */
const HEADLINE = <span aria-hidden="true">Seansı Oyuna Çev<i className="lp-dot">ı</i>r<i className="lp-dot">ı</i>n</span>;

const GAME_LINES: Record<string, string> = {
  memory: "Blokların yanma sırasını akılda tutma. Sıra her doğru turda bir blok uzar.",
  pairs: "Kapalı kartların yerini hatırlayıp eş simgeleri bulma.",
  pulse: "Yanan düğmeye sönmeden dokunma. Hız ve isabet birlikte ölçülür.",
  route: "Ortadaki oku okuyup elini doğru yöne götürme.",
  difference: "Altı bloğun içinden farklı olanı ayırt etme.",
  scan: "Aranan simgeyi kalabalığın içinde bulma.",
  logic: "Satır ve sütunun kuralını bulup boş kareyi tamamlama.",
};

/* Kahraman Sıra Hafızası'nı oynatıyor; listenin büyük karesi başka oyunun. */
const GAMES = [...GAME_TABS].sort((a, b) => Number(b.key === "scan") - Number(a.key === "scan"));

const EVIDENCE = [
  { game: "memory", title: "Corsi Blok Görevi", source: "Corsi, 1972", body: "Kişinin sırasıyla hatırlayabildiği en uzun blok dizisi, görsel ve uzamsal kısa süreli belleği gösterir. Sıra Hafızası bu uzunluğu kaydeder." },
  { game: "pulse", title: "Fitts Yasası", source: "Fitts, 1954", body: "Bir hedefe ulaşma süresi, hedefin uzaklığına ve büyüklüğüne bağlıdır. Mavi Nabız dokunma süresini ve isabeti birlikte tutar." },
  { game: "scan", title: "Görsel Arama", source: "Treisman ve Gelade, 1980", body: "Benzer ögelerin arasında tek bir hedefi aramak dikkati adım adım çalıştırır. Hedef Tarama kalabalığı zorlukla birlikte artırır." },
  { game: "logic", title: "Matris Tamamlama", source: "Raven, 1938", body: "Eksik kareyi bulmak için satır ve sütundaki kuralı çıkarmak gerekir. Dizi Mantık aynı düzeni renk ve şekille kurar." },
] as const;

const FAQ = [
  { q: "Mimio ücretli mi?", a: "Hayır. Mimio şu anda ücretsiz ve danışan sayısında sınır yok. İleride ücretli bir özellik gelirse önceden haber veririz." },
  { q: "Hangi yaşlar için uygun?", a: "Oyunlar okul öncesi ve okul çağındaki çocuklar düşünülerek tasarlandı. Kolay, Orta ve Zor seviyeleriyle yetişkin danışanlarla da kullanabilirsiniz." },
  { q: "Hangi cihazda çalışır?", a: "Tarayıcısı olan her bilgisayar, tablet ve telefonda. Kurulum gerekmez. Dokunarak, fareyle ya da klavyeyle oynanır." },
  { q: "Danışan bilgileri nasıl korunuyor?", a: "Kayıtlar şifreli bağlantıyla taşınır ve yalnız sizin hesabınızla açılır. Parolanız okunabilir hâlde saklanmaz. Raporlarda danışan adını baş harflere indirebilirsiniz." },
  { q: "Skorlar tanı için kullanılabilir mi?", a: "Hayır. Skorlar, aynı danışanın zaman içindeki değişimini izlemeniz içindir. Standart testlerin ve klinik değerlendirmenin yerini tutmaz." },
  { q: "Raporu aileyle nasıl paylaşırım?", a: "Rapor ekranından dönemi seçip PDF olarak kaydedebilir ya da yazdırabilirsiniz. Seans verisini CSV olarak da indirebilirsiniz." },
] as const;

function Heading({ title, children }: { readonly title: string; readonly children?: ReactNode }) {
  return (
    <div className="lp-heading">
      <h2><MaskLines lines={[title]} /></h2>
      {children && <p>{children}</p>}
    </div>
  );
}

export default function LandingPage({ onLogin, onRegister }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const reducedMotion = useReducedMotionSafe();
  const introDone = useIntroDone();
  const { theme, toggle: toggleTheme } = useTheme();
  /* Ürün görüntüsü temaya göre değişir; tema istemcide okunana kadar
     yer tutucu durur ki iki görüntü birden inmesin. */
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 16));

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

  /* Önce menü kapanır, sonra kaydırılır: kilit takılıyken verilen kaydırma
     emrini tarayıcı yutuyor. */
  const scrollTo = (id: string) => {
    setMenuOpen(false);
    requestAnimationFrame(() => requestAnimationFrame(() => smoothScrollTo(id)));
  };

  const themeLabel = theme === "dark" ? "Açık Tema" : "Koyu Tema";
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <div id="top" className="lp">
      <header className="lp-nav" data-scrolled={scrolled || undefined}>
        <div className="lp-shell">
          <button type="button" onClick={() => scrollTo("top")} className="lp-brand" aria-label="Mimio, sayfanın başına dön">
            <BrandLockup size={30} />
          </button>
          <nav aria-label="Sayfa bölümleri">
            {NAV_LINKS.map((l) => (
              <button type="button" key={l.id} onClick={() => scrollTo(l.id)}>{l.label}</button>
            ))}
          </nav>
          <div className="lp-nav-actions">
            <button type="button" onClick={toggleTheme} className="lp-icon" aria-label={themeLabel}><ThemeIcon size={17} /></button>
            <button type="button" onClick={onLogin} className="lp-link">Giriş Yap</button>
            <button type="button" onClick={onRegister} className="btn-signature lp-btn lp-btn-sm">Ücretsiz Başlayın</button>
          </div>
          <button type="button" className="lp-icon lp-menu-open" onClick={() => setMenuOpen(true)} aria-label="Menüyü aç" aria-expanded={menuOpen}>
            <Menu size={20} />
          </button>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <motion.div
            ref={menuRef}
            role="dialog"
            aria-modal="true"
            aria-label="Gezinme menüsü"
            initial={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reducedMotion ? 0 : -8, transition: { duration: 0.14 } }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            data-lenis-prevent
            className="lp-menu"
          >
            <div className="lp-menu-top">
              <BrandLockup size={30} />
              <button type="button" onClick={() => setMenuOpen(false)} className="lp-icon" aria-label="Menüyü kapat"><X size={20} /></button>
            </div>
            <div className="lp-menu-links">
              {NAV_LINKS.map((l) => (
                <button type="button" key={l.id} onClick={() => scrollTo(l.id)}>{l.label}</button>
              ))}
            </div>
            <div className="lp-menu-bottom">
              <button type="button" onClick={toggleTheme} className="lp-menu-theme"><ThemeIcon size={18} /> {themeLabel}</button>
              <button type="button" onClick={() => { setMenuOpen(false); onLogin(); }} className="lp-btn lp-btn-quiet">Giriş Yap</button>
              <button type="button" onClick={() => { setMenuOpen(false); onRegister(); }} className="btn-signature lp-btn">Ücretsiz Başlayın</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main id="main-content">
        {/* ── Kahraman: sayfanın kendisi oyun ── */}
        <section className="lp-hero">
          <div className="lp-shell">
            <h1 aria-label="Seansı Oyuna Çevirin"><MaskLines play={introDone} delay={0.05} lines={[HEADLINE]} /></h1>
            <Rise play={introDone} delay={0.2} className="lp-hero-lead">
              <p>Ergoterapistler için yedi terapi oyunu. Danışan oynar, Mimio ölçer ve seans notunuzun taslağını yazar.</p>
              <div className="lp-actions">
                <button type="button" onClick={onRegister} className="btn-signature lp-btn">Ücretsiz Başlayın</button>
                <button type="button" onClick={() => scrollTo("games")} className="lp-btn lp-btn-quiet">Oyunları Görün</button>
              </div>
            </Rise>
            <Rise play={introDone} delay={0.3} y={48}>
              <HeroGame play={introDone} />
            </Rise>
          </div>
        </section>

        {/* ── Oyunlar ── */}
        <section id="games" className="lp-section">
          <div className="lp-shell">
            <Heading title="Yedi Oyun, Yedi Beceri">
              Her oyun tek bir beceriye odaklanır, üç zorlukta oynanır ve bir cümleyle anlatılır.
            </Heading>
            <ul className="lp-games">
              {GAMES.map((g) => (
                <li key={g.key} className="cover-host">
                  <GameCover game={g.key as PlatformGameKey} className="lp-cover" />
                  <h3>{g.title}</h3>
                  <p>{GAME_LINES[g.key]}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Bir seans ── */}
        <section id="session" className="lp-section lp-tint">
          <div className="lp-shell">
            <Heading title="Bir Seans Nasıl Geçer?">Oyunu seçmekten raporu paylaşmaya kadar dört adım, hepsi aynı ekranda.</Heading>
            <SessionStory />
          </div>
        </section>

        {/* ── Seans dışında ── */}
        <section id="work" className="lp-section">
          <div className="lp-shell">
            <Heading title="Güne Tek Ekrandan Başlayın">Sıradaki seans, günün akışı ve ilgilenmeniz gereken danışanlar. Plan, not ve rapor aynı dosyaya bağlı.</Heading>
            {mounted ? (
              <div className="lp-devices">
                <Image src={`/app/today-${theme === "light" ? "light" : "dark"}.webp`} alt="Mimio Bugün ekranı: sıradaki seans ve günün akışı" width={1440} height={900} sizes="(max-width: 1280px) 94vw, 1120px" className="lp-shot" />
                <Image src={`/app/phone-${theme === "light" ? "light" : "dark"}.webp`} alt="Aynı ekranın telefondaki hâli" width={390} height={844} sizes="280px" className="lp-shot" />
              </div>
            ) : <div style={{ aspectRatio: "1440 / 900" }} />}
          </div>
        </section>

        {/* ── Dayanaklar ── */}
        <section id="evidence" className="lp-section lp-tint">
          <div className="lp-shell lp-split">
            <Heading title="Araştırmadan Oyuna">Oyunlar, psikolojide uzun süredir kullanılan görevlerden esinlenir. Mimio tanı koymaz ve standart testlerin yerine geçmez.</Heading>
            <ul className="lp-evidence">
              {EVIDENCE.map((e) => (
                <li key={e.title} className="cover-host">
                  <GameCover game={e.game} className="lp-thumb" />
                  <div>
                    <h3>{e.title}</h3>
                    <cite>{e.source}</cite>
                    <p>{e.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Sorular ── */}
        <section id="faq" className="lp-section">
          <div className="lp-shell lp-split lp-faq">
            <Heading title="Sık Sorulanlar" />
            <div>
              {FAQ.map((f) => (
                <details key={f.q} name="faq">
                  <summary>{f.q}<Plus size={20} aria-hidden="true" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Kapanış ── */}
        <section id="cta" className="lp-cta">
          <CtaBlocks />
          <div className="lp-shell">
            <h2><MaskLines lines={["İlk Seansınızı", "Bugün Kurun"]} /></h2>
            <p>Hesabınızı açın, bir danışan ekleyin ve oyunu başlatın.</p>
            <div className="lp-actions">
              <button type="button" onClick={onRegister} className="lp-btn lp-btn-light">Ücretsiz Başlayın</button>
              <button type="button" onClick={onLogin} className="lp-btn lp-btn-line">Giriş Yap</button>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-shell">
          <BrandLockup size={28} />
          <nav aria-label="Alt bilgi">
            {NAV_LINKS.map((l) => <button type="button" key={l.id} onClick={() => scrollTo(l.id)}>{l.label}</button>)}
          </nav>
          <p>
            © {new Date().getFullYear()} Mimio
            <a href="https://github.com/ahmetakyapi" target="_blank" rel="noopener noreferrer" aria-label="ahmetakyapi GitHub profili">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" /></svg>
              ahmetakyapi
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
