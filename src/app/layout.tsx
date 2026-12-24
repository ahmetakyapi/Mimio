import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import "./ui.css";
import "./game.css";
import "./landing.css";
import { ThemeProvider } from "@/components/ThemeProvider";

/*
 * İki aile: Schibsted Grotesk ekran başlığı ve büyük sayı için, Plus Jakarta
 * Sans geri kalan her şey için. Sayılar aynı aileden, sabit genişlikte dizilir;
 * üçüncü bir aile hem yük hem gürültüydü.
 */
const sans = Plus_Jakarta_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-body-face",
  display: "swap",
});

const display = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display-face",
  display: "swap",
});

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://mimio.app'
const DESCRIPTION = "Ergoterapistler için motor beceri, hafıza ve görsel ayrım oyunlarını tek merkezde buluşturan etkileşimli platform."

export const metadata: Metadata = {
  title: "Mimio",
  description: DESCRIPTION,
  metadataBase: new URL(APP_URL),
  openGraph: {
    title: "Mimio",
    description: DESCRIPTION,
    url: APP_URL,
    siteName: "Mimio",
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: "Mimio — Ergoterapistler için Yeni Nesil Platform",
      },
    ],
    locale: "tr_TR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mimio",
    description: DESCRIPTION,
    images: ["/api/og"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0f12" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { readonly children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: aşağıdaki inline script, React hidrasyondan
    // önce data-theme'i yazar; bu kasıtlı sunucu/istemci farkıdır.
    <html lang="tr" suppressHydrationWarning className={`${sans.variable} ${display.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem('mimio-theme');var v=(t==='dark'||t==='high-contrast')?t:(t==='system'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):'light');document.documentElement.setAttribute('data-theme',v);}catch(e){document.documentElement.setAttribute('data-theme','light');}try{if(sessionStorage.getItem('mimio-intro-seen')||localStorage.getItem('mimio-active-therapist-v2'))document.documentElement.setAttribute('data-intro','skip');}catch(e){}` }} />
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        {/* iOS ana ekranda uygulama adı: bu olmadan `<title>` kullanılıyor ve
            "Mimio | Ergoterapi Oyun Platformu" ikonun altında kırpılıyor. */}
        <meta name="apple-mobile-web-app-title" content="Mimio" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
