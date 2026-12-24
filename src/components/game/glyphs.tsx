/**
 * Mimio simge takımı.
 *
 * Oyunların sekiz simgesi, dört yön oku ve dört mantık şekli tek kalınlıkta,
 * dolu gövdeli çizilir: blok malzemesinin üstüne kabartma gibi oturur ve kol
 * mesafesinden okunur. Unicode karakterler (☁ ◔ 〰) her cihazda başka fonttan
 * geliyor, bir kısmı incecik çizgi kalıyordu; danışandan ayırt etmesi istenen
 * şey cihazın fontuna bırakılamaz.
 *
 * Çizimler 48 birimlik kareye oturur ve `currentColor` ile boyanır; aynı yol
 * hem oyun tahtasında hem kapak sahnelerinde (GameCover) kullanılır.
 */

import type { ReactNode, SVGProps } from "react";
import { MARK_PATH } from "@/lib/brand-mark";

export type GlyphName =
  | "Bulut" | "Damla" | "Şimşek" | "Halka" | "Yıldız" | "Dalga" | "Ay" | "Kare"
  | "up" | "right" | "down" | "left"
  | "circle" | "square" | "triangle" | "diamond"
  | "mark";

const ARROW = (
  <path d="M24 7.5c1 0 1.9.4 2.6 1.1l12 12.3c2.3 2.3.7 6.3-2.6 6.3h-4.6v9.6c0 2-1.6 3.7-3.7 3.7h-7.4a3.7 3.7 0 0 1-3.7-3.7v-9.6H12c-3.3 0-4.9-4-2.6-6.3l12-12.3c.7-.7 1.6-1.1 2.6-1.1Z" />
);

export const GLYPHS: Record<GlyphName, ReactNode> = {
  Bulut: <path d="M14.6 37.5C9.3 37.5 5 33.3 5 28.2c0-4.6 3.4-8.4 7.9-9.2C14.6 13.7 19.6 10 25.4 10c6.6 0 12 4.8 12.9 11 .3 0 .6-.1.9-.1 4.5 0 8.1 3.7 8.1 8.3s-3.6 8.3-8.1 8.3H14.6Z" transform="translate(-2.2 .4)" />,
  Damla: <path d="M24 5.5c.8 0 1.5.4 2 1C31.6 13.5 37 20.9 37 28.2 37 35.9 31.2 42 24 42s-13-6.1-13-13.8c0-7.3 5.4-14.7 11-21.7.5-.6 1.2-1 2-1Z" />,
  Şimşek: <path d="M28.7 5.7 11.4 25.5c-1.3 1.5-.2 3.8 1.7 3.8h8.3l-3.2 11.6c-.6 2.3 2.3 3.8 3.8 2l15.8-19.3c1.3-1.5.2-3.9-1.8-3.9h-7.3l3.9-12c.7-2.3-2.3-3.9-3.9-2Z" />,
  Halka: <path fillRule="evenodd" d="M24 6.5a17.5 17.5 0 1 1 0 35 17.5 17.5 0 0 1 0-35Zm0 7.2a10.3 10.3 0 1 0 0 20.6 10.3 10.3 0 0 0 0-20.6Zm0 5.3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z" />,
  Yıldız: <path d="M21.7 7.2c1-2 3.7-2 4.7 0l4 8.2 9 1.3c2.2.3 3 3 1.5 4.5l-6.6 6.4 1.6 9c.4 2.2-1.9 3.8-3.8 2.8l-8.1-4.2-8 4.2c-2 1-4.2-.6-3.9-2.8l1.6-9-6.6-6.4c-1.6-1.5-.7-4.2 1.5-4.5l9-1.3 4.1-8.2Z" />,
  Dalga: (
    <g fill="none" stroke="currentColor" strokeWidth="6.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 17.5c4.3-5.6 8.5-5.6 12.7 0s8.5 5.6 12.7 0c2.8-3.7 5.7-4.9 8.6-3.7" />
      <path d="M7 32c4.3-5.6 8.5-5.6 12.7 0s8.5 5.6 12.7 0c2.8-3.7 5.7-4.9 8.6-3.7" />
    </g>
  ),
  Ay: <path d="M22.3 7.2c1.7-.4 2.9 1.5 1.9 2.9a12.3 12.3 0 0 0 13.7 18.7c1.6-.5 3.1 1.1 2.4 2.7A17.7 17.7 0 1 1 22.3 7.2Z" />,
  Kare: <path fillRule="evenodd" d="M14.5 7.5h19a7 7 0 0 1 7 7v19a7 7 0 0 1-7 7h-19a7 7 0 0 1-7-7v-19a7 7 0 0 1 7-7Zm3 8a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2h13a2 2 0 0 0 2-2v-13a2 2 0 0 0-2-2h-13Z" />,
  up: ARROW,
  right: <g transform="rotate(90 24 24)">{ARROW}</g>,
  down: <g transform="rotate(180 24 24)">{ARROW}</g>,
  left: <g transform="rotate(-90 24 24)">{ARROW}</g>,
  circle: <circle cx="24" cy="24" r="16.5" />,
  square: <rect x="8.5" y="8.5" width="31" height="31" rx="6" />,
  triangle: <path d="M20.7 8.9c1.5-2.5 5.1-2.5 6.6 0l14 23.8c1.5 2.5-.3 5.8-3.3 5.8H10c-3 0-4.8-3.3-3.3-5.8l14-23.8Z" />,
  diamond: <path d="M21 6.7c1.7-1.7 4.3-1.7 6 0L41.3 21c1.7 1.7 1.7 4.3 0 6L27 41.3c-1.7 1.7-4.3 1.7-6 0L6.7 27c-1.7-1.7-1.7-4.3 0-6L21 6.7Z" />,
  mark: <path d={MARK_PATH} transform="translate(4 4) scale(1.25)" />,
};

export function Glyph({ name, ...rest }: { readonly name: GlyphName } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" focusable="false" {...rest}>
      {GLYPHS[name]}
    </svg>
  );
}

/** Üç kademeli yüz: danışanın "nasıl geçti" cevabı. 1 (zor) … 5 (harika). */
export function MoodFace({ level, size = 28 }: { readonly level: 1 | 2 | 3 | 4 | 5; readonly size?: number }) {
  const mouth = {
    1: "M15.5 33.5c2.3-4.3 5.2-6 8.5-6s6.2 1.7 8.5 6",
    2: "M16.5 32c2.2-2.3 4.7-3.3 7.5-3.3s5.3 1 7.5 3.3",
    3: "M16.5 30.5h15",
    4: "M16.5 28.5c2.2 2.6 4.7 3.7 7.5 3.7s5.3-1.1 7.5-3.7",
    5: "M15 27.2h18c0 5.2-3.9 8.6-9 8.6s-9-3.4-9-8.6Z",
  }[level];
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="currentColor" />
      <g className="mood-ink">
        <circle cx="17" cy="20" r="2.7" />
        <circle cx="31" cy="20" r="2.7" />
        <path d={mouth} fill={level === 5 ? undefined : "none"} strokeWidth={level === 5 ? 0 : 3} strokeLinecap="round" />
      </g>
    </svg>
  );
}
