# Arayüz Dili

Tokenların kaynağı `src/app/globals.css`; bu belge değerleri değil kuralları
anlatır. Ekranların tek tek amacı: `docs/SCREENS.md`.

## İlke

Terapistin dikkati danışanda. Ekran bir şey sorar, bir şey önerir, gerisi
susar. Aralık 2026'da cam kart, aurora zemini, imza degradesi ve rozetler
bu yüzden kaldırıldı.

- **İki ton.** Gri kabuk (`--color-page-bg`), üstünde tek kâğıt (`--color-paper`).
  Kâğıdın içinde kart yok; bölümler başlık, satır ve boşlukla ayrılır.
- **Ekranda tek dolu düğme.** İkincil eylem çizgili ya da düz, az kullanılanlar
  başlıktaki "…" menüsünde. Çıkış ve silme kırmızı yazı.
- **Renk üç yerde.** Dolu düğme, durum bildiren küçük işaret, oyun çizimleri.
- **Bilgi bir kez.** Aynı sayı iki yerde yazmaz, elde olmayan ölçüm satırı
  hiç görünmez.

## Tema

`data-theme="light | dark | high-contrast"` (html), `localStorage.mimio-theme`.
Varsayılan açık. `@theme` bloğu koyu değerleri taşır, açık ve yüksek kontrast
ezer. `dark:` sınıfı ve sabit renk kullanılmaz; istisna oyun sahnesi, oyun
çizimleri ve kapanış panelidir, onlar her temada aynıdır.

Zemin tint'i üstündeki küçük metin `--color-primary-ink` alır; beceri alanı
renkleri (`--color-domain-*`) yalnız haftalık plandaki ince çizgide durur.

## Tipografi

| Rol | Aile |
|---|---|
| h1, h2, büyük sayı | Schibsted Grotesk |
| Geri kalan her şey | Plus Jakarta Sans |

Sayılar gövde ailesinde, eşit genişlikte (`.num`). 12px altında metin,
büyük harfli etiket ve başlık üstü küçük yazı yok. Başlık, düğme ve etiket
Title Case; cümle cümle düzeninde.

## Dosyalar

| Dosya | İçerik |
|---|---|
| `globals.css` | Token, taban, açılış ve geçiş perdesi |
| `ui.css` | Uygulama: kabuk, başlık, düğme, alan, satır, pencere, yazdırma |
| `game.css` | Oyun sahnesi, bloklar, sonuç, oyun çizimi |
| `landing.css` | Tanıtım sayfası |

Bu kurallar katmansızdır ve Tailwind yardımcılarını ezer; ezilmesi gereken
yerde yardımcıya `!` eklenir (`lg:hidden!`).

React karşılıkları `src/components/app/primitives.tsx` içinde: başlık, menü,
sekme, pencere, boş durum. Yeni ekran önce bunları kullanır.

## Hareket

| Parça | Dosya | Ne yapar |
|-------|-------|---------|
| Açılış, "Bloklar" | `Intro.tsx` | Sayaç yok. Sıra Hafızası'nın yumuşak blokları M'nin çizgisini izleyerek düşer, kenetlenip monogramı kurar; kelime markası yükselir, altında seans eğrisi çizilir; ardından ekranı örten blok ızgarası merkezden dışa blok blok küçülüp kahramanı açar (~2,2 sn). Kurulum saf CSS (transform/opacity/clip-path), zemin temayı izler. Oturum başına bir kez (`sessionStorage: mimio-intro-seen` → boyamadan önce `html[data-intro=skip]`); hareket azaltmada yok; betik çalışmazsa CSS 4,2 sn'de perdeyi kaldırır. |
| Geçiş perdesi | `PageTransition.tsx` | Beş sütun alttan kapanır, görünüm değişir, yukarı doğru açılır. `usePageTransition().run(swap, etiket)` |
| Yumuşak kaydırma | `SmoothScroll.tsx` | Lenis, yalnızca tanıtımda, yalnızca tekerlek. Programatik kaydırma `smoothScrollTo()` üzerinden. |
| Metin / sayı | `Reveal.tsx` | `MaskLines` (satır maskesi), `Rise` (blok yükselişi) |

Uygulamada basış `scale(.975)`, renk 150 ms, pencere ve menü 200-280 ms;
eğri `cubic-bezier(.22, 1, .36, 1)`. Yalnız `transform` ve `opacity` oynar.
`prefers-reduced-motion` altında hepsi kapanır.
