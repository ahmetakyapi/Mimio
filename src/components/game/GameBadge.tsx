import type { CSSProperties } from "react";
import type { PlatformGameKey } from "@/lib/platform-data";
import { blockTone } from "@/lib/deniz-derive";
import { Glyph, type GlyphName } from "./glyphs";

const FACE: Record<PlatformGameKey, GlyphName> = { memory: "Bulut", pairs: "Yıldız", pulse: "Halka", route: "right", difference: "Ay", scan: "Damla", logic: "triangle" };

/** Oyunun küçük bloğu: listelerde, planda ve raporda oyunu yazıdan önce tanıtır.
 *  Rengi becerinin rengidir; plan ızgarasındaki açıklamayla aynı dört renk. */
export function GameBadge({ game, size = 34 }: { readonly game: PlatformGameKey; readonly size?: number }) {
  return (
    <span className="badge" style={{ "--c": blockTone(game), width: size, height: size } as CSSProperties} aria-hidden="true">
      <Glyph name={FACE[game]} />
    </span>
  );
}
