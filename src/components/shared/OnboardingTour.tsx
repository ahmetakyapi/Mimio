"use client";

import { useEffect, useState } from "react";
import { GameCover } from "@/components/game/GameCover";
import { Dialog } from "@/components/app/primitives";

const KEY = "mimio-onboarding-completed-v1";

/** İlk girişte bir kez: uygulamanın üç adımı, tek pencerede. */
export function OnboardingTour() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    try { if (!localStorage.getItem(KEY)) setVisible(true); } catch { /* gizli pencere */ }
  }, []);
  if (!visible) return null;
  const close = () => {
    try { localStorage.setItem(KEY, new Date().toISOString()); } catch { /* gizli pencere */ }
    setVisible(false);
  };
  return (
    <Dialog title="Mimio'ya Hoş Geldin" onClose={close} width={440} foot={<button type="button" className="btn btn-primary" onClick={close}>Başlayalım</button>}>
      <div className="h-[170px] rounded-[12px] overflow-hidden mb-5"><GameCover game="memory" /></div>
      <ol className="list-decimal m-0 p-0 pl-5 grid gap-2.5 text-[15px] leading-[1.5] marker:text-(--color-text-muted)">
        <li>Danışanını ekle ve hedefini seç.</li>
        <li>Ona uyan oyunu birlikte oynayın.</li>
        <li>Seans bitince hazır taslaktan notunu tamamla.</li>
      </ol>
    </Dialog>
  );
}
