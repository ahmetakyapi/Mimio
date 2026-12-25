"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { createField, readGlyph, REST, rgb, SIZE, CX } from "@/components/blocks/engine";
import { Glyph, type GlyphName } from "@/components/game/glyphs";

/**
 * Kahramanın zemini: bütün sahneyi dolduran blok alanı. Ortadaki altı porselen
 * blok oyunun kendisi; dokunma ve klavye, tam üstlerine oturan gerçek
 * düğmelerden gelir. Çizim ortak motorda (`blocks/engine.ts`).
 */

export interface FieldHandle {
  /** Bir oyun taşından dalga yayar. */
  ripple: (from: number, power: number, tint?: "good" | "bad") => void;
}

interface Props {
  readonly tiles: readonly { readonly name: GlyphName; readonly ink: string }[];
  readonly dark: boolean;
  readonly lit: number | null;
  readonly wrong: boolean;
  readonly locked: boolean;
  readonly play: boolean;
  readonly active: boolean;
  readonly still: boolean;
  readonly onPick: (i: number) => void;
}

const WRONG = rgb("#e05874");

export const BlockField = forwardRef<FieldHandle, Props>(function BlockField(props, handle) {
  const box = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const slot = useRef<HTMLDivElement | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const field = useRef<ReturnType<typeof createField>>(null);
  const live = useRef(props);
  live.current = props;

  useImperativeHandle(handle, () => ({
    ripple: (from, power, tint) => field.current?.ripple(from % 3, Math.floor(from / 3), power, tint),
  }), []);

  useEffect(() => {
    const host = box.current;
    const area = slot.current;
    if (!host || !canvas.current || !area) return;
    const inks = live.current.tiles.map((x) => rgb(x.ink));
    const at = { hover: -1, focus: -1 };
    const f = createField({
      host, canvas: canvas.current, cols: 3, rows: 2,
      tileAt: (x, y) => (x >= 0 && x < 3 && y >= 0 && y < 2 ? y * 3 + x : -1),
      piece: (i) => {
        const p = live.current;
        const lit = p.lit === i;
        return {
          up: lit ? 0.4 : at.hover === i && !p.locked ? 0.1 : 0,
          on: lit ? 1 : 0, color: p.wrong ? WRONG : inks[i], ink: inks[i], glyph: i, ring: at.focus === i,
        };
      },
      glyphs: buttons.current.map(readGlyph),
      palette: inks,
      area: () => ({ x: area.offsetLeft, y: area.offsetTop, w: area.offsetWidth, h: area.offsetHeight }),
      live: () => live.current,
      onLayout: ({ U, sx, sy }) => buttons.current.forEach((b, i) => {
        if (!b) return;
        const x = i % 3, y = Math.floor(i / 3);
        const w = 2 * SIZE * CX * U, top = SIZE * U, side = REST * U;
        b.style.cssText = `left:${sx(x, y) - w / 2}px;top:${sy(x, y, REST)}px;width:${w}px;height:${top + side}px;`
          + `clip-path:polygon(50% 0,100% ${top / 2}px,100% ${top / 2 + side}px,50% 100%,0 ${top / 2 + side}px,0 ${top / 2}px)`;
      }),
    });
    if (!f) return;
    (field as { current: typeof f | null }).current = f;
    const index = (el: EventTarget | null) => buttons.current.findIndex((b) => b !== null && b === el);
    const over = (e: PointerEvent) => { at.hover = e.pointerType === "touch" ? -1 : index(e.target); };
    const out = () => { at.hover = -1; };
    const focus = () => {
      const i = index(document.activeElement);
      at.focus = i >= 0 && buttons.current[i]?.matches(":focus-visible") ? i : -1;
      if (live.current.still) f.wake();
    };
    host.addEventListener("pointermove", over);
    host.addEventListener("pointerleave", out);
    host.addEventListener("focusin", focus);
    host.addEventListener("focusout", focus);
    return () => {
      f.destroy();
      host.removeEventListener("pointermove", over);
      host.removeEventListener("pointerleave", out);
      host.removeEventListener("focusin", focus);
      host.removeEventListener("focusout", focus);
    };
  }, []);

  useEffect(() => { field.current?.wake(); }, [props.active, props.still, props.dark]);
  useEffect(() => { if (props.still) field.current?.wake(); }, [props.still, props.lit, props.wrong]);

  return (
    <div ref={box} className="hero-field" data-locked={props.locked || undefined}>
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={slot} className="hero-slot" aria-hidden="true" />
      <div role="group" aria-label="Sıra Hafızası tahtası">
        {props.tiles.map(({ name }, i) => (
          <button
            key={name} type="button" data-tile ref={(el) => { buttons.current[i] = el; }}
            aria-label={name} aria-disabled={props.locked || undefined}
            onPointerDown={() => { if (!props.locked) props.onPick(i); }}
            onKeyDown={(e) => { if (!e.repeat && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (!props.locked) props.onPick(i); } }}
          >
            <Glyph name={name} />
          </button>
        ))}
      </div>
    </div>
  );
});
