"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";

/**
 * Kaydırmaya bağlı metin ve sayı hareketleri.
 *
 * Bölüm başlıkları önceden bütün blok olarak yukarı kayıp beliriyordu
 * (`fadeUp`). Okur başlığı tek parça görüyor ama satırların kendi
 * ritmi kayboluyordu. `MaskLines` başlığı satır satır açar, `Rise` bloğu
 * yükseltir.
 */

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/**
 * `useReducedMotion`, ama ilk boyamada her zaman `false`.
 *
 * Sunucu tercihi bilemez (`null` döner), istemci ilk render'da `true`
 * okuyabilir. Bu değer `initial` ya da `style`a girince sunucunun bastığı
 * stil ile istemcinin ilk stili ayrışıyor, React hidrasyonu atıp ağacı
 * baştan kuruyordu. Tercih ancak bileşen yerleştikten sonra devreye girer;
 * hareket azaltma kullanıcısı için içerik o an süresiz (0 sn) açılır.
 */
/*
 * Dikkat: bu kanca ilk karede `false` döner (hidrasyon güvenliği), hareket
 * azaltma tercihi bir sonraki karede gelir. O arada Framer kaydırma
 * değerlerini öğeye satır içi stil olarak yazmış oluyor; `style` sonra
 * `undefined` yapılınca Framer o stili SİLMİYOR. Azaltılmış dalda bu yüzden
 * nötr değerler açıkça verilir (`{ opacity: 1, y: 0 }`);
 * aksi hâlde metin yarı saydam kalır.
 */
export function useReducedMotionSafe(): boolean {
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted && !!reduced;
}
const VIEW = { once: true, margin: "-12% 0px -12% 0px" } as const;

/* ───────────────────────── Satır maskesi ───────────────────────── */

/**
 * Her satır kendi maskesinin altından yükselir.
 *
 * `lines` düz metin ya da öğe olabilir (vurgu satırı `accent-line` taşır).
 * `play` verilirse görünürlük yerine o değeri bekler — kahraman başlığı
 * açılış perdesinin kalkmasını bekliyor.
 */
export function MaskLines({
  lines,
  delay = 0,
  stagger = 0.09,
  play,
  className,
  lineClassName,
}: {
  readonly lines: readonly ReactNode[];
  readonly delay?: number;
  readonly stagger?: number;
  readonly play?: boolean;
  readonly className?: string;
  readonly lineClassName?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, VIEW);
  const reduced = useReducedMotionSafe();
  const show = reduced || (play ?? inView);

  return (
    <span ref={ref} className={className}>
      {lines.map((line, i) => (
        <span key={i} className={`mask-line block ${lineClassName ?? ""}`}>
          <motion.span
            className="block"
            initial={{ y: "108%", rotate: 2.5 }}
            animate={show ? { y: "0%", rotate: 0 } : undefined}
            transition={reduced ? { duration: 0 } : { duration: 1, delay: delay + i * stagger, ease: EASE_OUT }}
            style={{ transformOrigin: "0% 100%" }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/* ───────────────────────── Görünüme girişte yüksel ───────────────────────── */

export function Rise({
  children,
  delay = 0,
  y = 28,
  className,
  play,
}: {
  readonly children: ReactNode;
  readonly delay?: number;
  readonly y?: number;
  readonly className?: string;
  readonly play?: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, VIEW);
  const reduced = useReducedMotionSafe();
  const show = reduced || (play ?? inView);
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, y }}
      animate={show ? { opacity: 1, y: 0 } : undefined}
      transition={reduced ? { duration: 0 } : { duration: 1, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/* ───────────────────────── Manifesto: kelime kelime aydınlanan metin ───────────────────────── */
