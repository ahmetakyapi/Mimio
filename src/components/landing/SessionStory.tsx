"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "../ThemeProvider";

const STEPS = [
  { img: "games", title: "Danışana Uygun Oyunu Seçin", body: "Kitaplık, danışanın her oyundaki geçmişini ve hangi zorlukla başlamanın uygun olacağını gösterir." },
  { img: "play", title: "Danışan Oynasın, Siz Gözleyin", body: "Oyun ekranında yalnız tahta ve kısa bir yönerge var. Doğruluk, tepki süresi ve verdiğiniz ipuçları yan panelde birikir." },
  { img: "outcome", title: "Sonucu Birlikte Okuyun", body: "Yıldızlar danışana, sayılar size. Danışan seansın nasıl geçtiğini beş yüzden birini seçerek söyler." },
  { img: "summary", title: "Gelişimi Raporlayın", body: "Seanslar danışan dosyasında birikir. Dönem raporunu yazdırabilir ya da aileyle paylaşabilirsiniz." },
] as const;

function Shot({ name, title }: { readonly name: string; readonly title: string }) {
  const { theme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  /* Tema istemcide okunana kadar yer tutucu durur, iki görüntü birden inmez. */
  if (!mounted) return <i className="lp-frame" data-shot={name} />;
  return (
    <i className="lp-frame" data-shot={name}>
      <Image src={`/app/${name}-${theme === "light" ? "light" : "dark"}.webp`} alt={`Mimio ekranı: ${title}`} width={1280} height={820} sizes="(max-width: 1023px) 200vw, 1200px" className="lp-shot" />
    </i>
  );
}

/** Bir seansın dört adımı. Masaüstünde ekran sabit durur, metin ilerledikçe
 *  değişir; telefonda her adım kendi görüntüsünü taşır. */
export function SessionStory() {
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    for (const el of items.current) if (el) obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div className="lp-story">
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.img} data-i={i} data-on={active === i || undefined} ref={(el) => { items.current[i] = el; }}>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
            <div className="lp-story-inline"><Shot name={s.img} title={s.title} /></div>
          </li>
        ))}
      </ol>
      <div className="lp-story-stage" aria-hidden="true">
        <div>
          {STEPS.map((s, i) => (
            <span key={s.img} data-on={active === i || undefined}><Shot name={s.img} title={s.title} /></span>
          ))}
        </div>
      </div>
    </div>
  );
}
