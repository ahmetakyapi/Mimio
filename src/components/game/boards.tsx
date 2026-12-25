/**
 * Yedi oyunun tahtaları.
 *
 * Hepsi yalnızca çizer: durum ve kurallar MimioApp'te kalır, tahta seçimi
 * `onPick` ile bildirir. Böylece aynı tahta tanıtım sayfasındaki oynanabilir
 * gösterimde de kullanılır.
 */

import type { CSSProperties } from "react";
import type { CommandKey, DifferenceTile, LogicCell, LogicPuzzle, PairsTile, ScanTile } from "@/lib/game-types";
import { MEMORY_TILES, PULSE_LABELS, ROUTE_COMMANDS, SYMBOL_LIBRARY } from "@/lib/game-constants";
import { Glyph, type GlyphName } from "./glyphs";

type Vars = CSSProperties & Record<`--${string}`, string | number>;
const vars = (v: Record<`--${string}`, string | number>): Vars => v as Vars;
const flag = (on: boolean) => (on ? "true" : undefined);

/* Porselen blok: simge kendi renginde durur, blok yanınca gövde renge döner. */
const MEMORY_SYMBOLS = MEMORY_TILES.map((l) => SYMBOL_LIBRARY.find((s) => s.label === l) ?? SYMBOL_LIBRARY[0]);

export function MemoryBoard({ lit, locked, cursor, length, entered, onPick }: {
  readonly lit: number | null;
  readonly locked: boolean;
  readonly cursor?: number;
  readonly length: number;
  readonly entered: number;
  readonly onPick: (index: number) => void;
}) {
  return (
    <>
      <div className="seq" aria-hidden="true">
        {Array.from({ length }, (_, i) => <span key={i} data-on={flag(i < entered)} />)}
      </div>
      <div className="bgrid" style={vars({ "--cols": 3, "--rows": 2, "--reserve": "34px", "--max": "172px" })}>
        {MEMORY_SYMBOLS.map((s, i) => (
          <button
            key={s.label}
            type="button"
            className="blk"
            data-lit={flag(lit === i)}
            data-cursor={flag(!locked && cursor === i)}
            /* `disabled` yerine aria: gösterim bitince blok aynı karede açılır,
               klavye odağı da kaybolmaz. */
            data-static={flag(locked)}
            aria-disabled={locked}
            onClick={() => { if (!locked) onPick(i); }}
            style={lit === i ? vars({ "--c": s.accent }) : vars({ "--ink": s.accent })}
            aria-label={`${s.label} bloğu${lit === i ? ", yanıyor" : ""}`}
          >
            <Glyph name={s.label} />
          </button>
        ))}
      </div>
    </>
  );
}

export function PairsBoard({ tiles, cols, cursor, onPick }: {
  readonly tiles: readonly PairsTile[];
  readonly cols: number;
  readonly cursor?: number;
  readonly onPick: (index: number) => void;
}) {
  return (
    <div className="bgrid" style={vars({ "--cols": cols, "--rows": Math.ceil(tiles.length / cols), "--max": "138px" })}>
      {tiles.map((t, i) => {
        const open = t.revealed || t.matched;
        return (
          <button
            key={t.id}
            type="button"
            className="pcard blk-in"
            data-open={flag(open)}
            data-matched={flag(t.matched)}
            data-cursor={flag(cursor === i)}
            style={vars({ "--i": i })}
            aria-label={open ? `${t.label} kartı${t.matched ? ", eşleşti" : ""}` : `Kapalı kart ${i + 1}`}
            onClick={() => onPick(i)}
          >
            <span className="pcard-in">
              <span className="blk pcard-back"><Glyph name="mark" /></span>
              {/* Yüz yalnızca açıkken çizilir: kapalı kartın simgesi sayfa
                  kaynağında ya da arka yüzden okunamaz. */}
              <span className="blk" style={vars({ "--c": t.accent })}>{open && <Glyph name={t.label} />}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function PulseBoard({ active, cursor, onPick }: {
  readonly active: number | null;
  readonly cursor?: number;
  readonly onPick: (index: number) => void;
}) {
  return (
    <div className="bgrid" style={vars({ "--cols": 3, "--rows": 3, "--max": "136px" })}>
      {PULSE_LABELS.map((label, i) => {
        const on = active === i;
        return (
          <button
            key={label}
            type="button"
            className="blk"
            data-round="true"
            data-lit={flag(on)}
            data-ripple={flag(on)}
            data-cursor={flag(cursor === i)}
            style={vars({ "--c": on ? "#4f84f0" : "var(--a-idle)" })}
            aria-label={`${label} düğmesi${on ? ", hedef" : ""}`}
            onClick={() => onPick(i)}
          >
            {on && <Glyph name="circle" />}
          </button>
        );
      })}
    </div>
  );
}

const DIR_GLYPH: Record<CommandKey, GlyphName> = { up: "up", right: "right", down: "down", left: "left" };

export function RouteBoard({ command, history, cursor, onPick }: {
  readonly command: CommandKey | null;
  readonly history: readonly CommandKey[];
  readonly cursor?: CommandKey | null;
  readonly onPick: (command: CommandKey) => void;
}) {
  return (
    <>
      <div className="dpad">
        {ROUTE_COMMANDS.map((c) => (
          <button
            key={c.key}
            type="button"
            className="blk"
            data-dir={c.key}
            data-cursor={flag(cursor === c.key)}
            style={vars({ "--ink": "#2456d8" })}
            aria-label={`${c.label} yönü`}
            onClick={() => onPick(c.key)}
          >
            <Glyph name={DIR_GLYPH[c.key]} />
          </button>
        ))}
        <div className="blk dpad-core" data-static="true" style={vars({ "--c": "#12b98c" })} aria-hidden="true">
          {command && <Glyph key={`${history.length}-${command}`} name={DIR_GLYPH[command]} />}
        </div>
      </div>
      <div className="trail" aria-hidden="true">
        {history.slice(-8).map((h, i) => <span key={history.length - i}><Glyph name={DIR_GLYPH[h]} /></span>)}
      </div>
    </>
  );
}

export function DifferenceBoard({ tiles, revealId, cursor, onPick }: {
  readonly tiles: readonly DifferenceTile[];
  readonly revealId: string | null;
  readonly cursor?: number;
  readonly onPick: (id: string) => void;
}) {
  return (
    <div className="bgrid" style={vars({ "--cols": 3, "--rows": 2, "--max": "172px" })}>
      {tiles.map((t, i) => (
        <button
          key={t.id}
          type="button"
          className="blk blk-in"
          data-reveal={flag(revealId === t.id)}
          data-dim={flag(revealId !== null && revealId !== t.id)}
          data-cursor={flag(cursor === i)}
          style={vars({ "--c": t.accent, "--i": i })}
          aria-label={`${i + 1}. blok, ${t.label}`}
          onClick={() => onPick(t.id)}
        >
          <Glyph name={t.label} />
        </button>
      ))}
    </div>
  );
}

export function ScanBoard({ tiles, targetLabel, revealId, cursor, onPick }: {
  readonly tiles: readonly ScanTile[];
  readonly targetLabel: string;
  readonly revealId: string | null;
  readonly cursor?: number;
  readonly onPick: (id: string) => void;
}) {
  const cols = tiles.length > 9 ? 4 : 3;
  const target = SYMBOL_LIBRARY.find((s) => s.label === targetLabel);
  return (
    <>
      {target && (
        <div className="target">
          <span>Aranan</span>
          <div key={tiles[0]?.id} className="blk blk-in" data-static="true" style={vars({ "--c": target.accent })}><Glyph name={target.label} /></div>
          <strong>{target.label}</strong>
        </div>
      )}
      <div className="bgrid" style={vars({ "--cols": cols, "--rows": Math.ceil(tiles.length / cols), "--reserve": "84px", "--max": "128px" })}>
        {tiles.map((t, i) => (
          <button
            key={t.id}
            type="button"
            className="blk blk-in"
            data-reveal={flag(revealId === t.id)}
            data-dim={flag(revealId !== null && revealId !== t.id)}
            data-cursor={flag(cursor === i)}
            style={vars({ "--ink": t.accent, "--i": i })}
            aria-label={`${i + 1}. blok, ${t.label}`}
            onClick={() => onPick(t.id)}
          >
            <Glyph name={t.label} />
          </button>
        ))}
      </div>
    </>
  );
}

function LogicFace({ cell }: { readonly cell: LogicCell }) {
  return <Glyph name={cell.shape} style={{ color: cell.color }} />;
}

export const SHAPE_NAMES: Record<LogicCell["shape"], string> = { circle: "Daire", square: "Kare", triangle: "Üçgen", diamond: "Baklava" };

export function LogicBoard({ puzzle, selected, showResult, cursor, onPick }: {
  readonly puzzle: LogicPuzzle;
  readonly selected: number | null;
  readonly showResult: boolean;
  readonly cursor?: number;
  readonly onPick: (index: number) => void;
}) {
  const answer = puzzle.options[puzzle.answerIdx];
  return (
    <div className="logic">
      <div className="bgrid" data-part="matrix" style={vars({ "--cols": 3, "--rows": 3 })}>
        {puzzle.grid.map((cell, i) => (
          <div key={i} className="blk" data-static="true" role="img" aria-label={`${Math.floor(i / 3) + 1}. satır ${(i % 3) + 1}. sütun: ${SHAPE_NAMES[cell.shape]}`}>
            <LogicFace cell={cell} />
          </div>
        ))}
        {showResult
          ? <div className="blk blk-in" data-static="true" data-verdict="right"><LogicFace cell={answer} /></div>
          : <div className="well" role="img" aria-label="Boş kare"><b aria-hidden="true">?</b></div>}
      </div>
      <div className="logic-opts">
        <div className="bgrid" data-part="options" data-bare="true" style={vars({ "--cols": 2, "--rows": 2 })}>
          {puzzle.options.map((opt, i) => (
            <button
              key={i}
              type="button"
              className="blk"
              data-cursor={flag(!showResult && cursor === i)}
              data-verdict={showResult ? (i === puzzle.answerIdx ? "right" : selected === i ? "wrong" : undefined) : undefined}
              data-dim={flag(showResult && i !== puzzle.answerIdx && selected !== i)}
              aria-label={`${i + 1}. seçenek: ${SHAPE_NAMES[opt.shape]}`}
              disabled={showResult}
              onClick={() => onPick(i)}
            >
              <span className="blk-num" aria-hidden="true">{i + 1}</span>
              <LogicFace cell={opt} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
