"use client";

import type { CSSProperties } from "react";
import type { SessionSetState } from "@/lib/game-types";
import { normalizeScore } from "@/lib/game-constants";
import { useScrollLock } from "@/hooks/useScrollLock";
import { Portal } from "@/components/ui/Portal";
import { Glyph } from "@/components/game/glyphs";
import { GameCover } from "@/components/game/GameCover";

interface SessionSetSummaryProps {
  readonly sessionSet: SessionSetState;
  readonly onClose: () => void;
  readonly onNewSet: () => void;
}

/**
 * Oyun seti bitince görünen özet. Oyunlar farklı birimde puanladığı için ham
 * puanlar toplanmaz; yıldızlar normalize ortalamadan, satırlar kendi
 * puanından okunur.
 */
export function SessionSetSummary({ sessionSet, onClose, onNewSet }: SessionSetSummaryProps) {
  useScrollLock(true);
  const { entries, games, presetLabel } = sessionSet;
  const avg = entries.length
    ? entries.reduce((n, e) => n + normalizeScore(e.gameKey as never, e.score), 0) / entries.length
    : 0;
  const stars = avg >= 0.8 ? 3 : avg >= 0.5 ? 2 : avg > 0 ? 1 : 0;

  return (
    <Portal>
      <div className="set-summary" role="dialog" aria-modal="true" aria-label="Set özeti">
        <div className="set-summary-card">
          <div className="stars" role="img" aria-label={`3 yıldızdan ${stars} yıldız`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className="blk" data-static="true" data-off={i < stars ? undefined : "true"}
                style={{ "--i": i, ...(i < stars ? { "--c": "#ffb629" } : {}) } as CSSProperties}>
                <Glyph name="Yıldız" />
              </span>
            ))}
          </div>
          <h2>{presetLabel} Tamamlandı</h2>
          <p>
            {entries.length === games.length
              ? `${games.length} oyunun hepsi oynandı.`
              : `${games.length} oyundan ${entries.length} tanesi oynandı.`}
          </p>
          <ul>
            {entries.map((e, i) => (
              <li key={`${e.gameKey}-${i}`}>
                <GameCover game={e.gameKey as never} className="set-summary-cover" />
                <span>{e.label}</span>
                <strong>{e.score}</strong>
              </li>
            ))}
          </ul>
          <div className="set-summary-actions">
            <button type="button" className="arena-btn arena-btn-primary" onClick={onClose}>Oyunlara Dön</button>
            <button type="button" className="arena-btn arena-btn-ghost" onClick={onNewSet}>Yeni Set Seç</button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
