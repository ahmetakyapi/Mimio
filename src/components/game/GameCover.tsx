/**
 * Oyun kapakları: her oyunun tahtası, izometrik blok sahnesi olarak.
 *
 * Mimio'nun imzası Corsi bloğu; kapaklar da aynı bloktan kurulur. Sahne
 * oyunun kuralını tek bakışta anlatır: yanan blok (sıra), açılmış çift
 * (eşleme), dalga veren düğme (hedef)… Ekran görüntüsü yerine çizim, çünkü
 * görüntü küçülünce okunmuyor, tema ve çözünürlük değişince eskiyordu.
 *
 * Tamamı satır içi SVG'dir: istek yok, her boyda keskin. Renkler temadan
 * bağımsızdır (kapak bir illüstrasyon, yüzey değil).
 */

import { Fragment, type ReactNode } from "react";
import type { PlatformGameKey } from "@/lib/platform-data";
import { GLYPHS, type GlyphName } from "./glyphs";

export const U = 58;
export const CX = Math.cos(Math.PI / 6);
export const CY = 0.5;

export const px = (x: number, y: number) => (x - y) * CX * U;
export const py = (x: number, y: number, z: number) => (x + y) * CY * U - z * U;
export const pt = (x: number, y: number, z: number) => `${px(x, y).toFixed(1)},${py(x, y, z).toFixed(1)}`;

/** #rrggbb rengini siyaha (k<0) ya da beyaza (k>0) yaklaştırır. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const target = k < 0 ? [6, 18, 48] : [255, 255, 255];
  const t = Math.abs(k);
  const mix = [n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.round(c + (target[i] - c) * t));
  return `rgb(${mix.join(",")})`;
}

interface BlockProps {
  readonly x: number;
  readonly y: number;
  readonly z?: number;
  readonly s?: number;
  readonly h?: number;
  readonly c?: string;
  readonly glyph?: GlyphName;
  readonly ink?: string;
  readonly lift?: boolean;
}

const PORCELAIN = "#eef3fd";

/** Tek blok. Yüzler kendi renginde kalın birleşimle çizilir; köşe yumuşar. */
function Block({ x, y, z = 0, s = 0.82, h = 0.42, c = PORCELAIN, glyph, ink, lift }: BlockProps) {
  const k = (s * U * 0.7) / 48;
  const mx = x + s / 2;
  const my = y + s / 2;
  const top = z + h;
  const g = 24 * k;
  const left = shade(c, -0.2);
  const right = shade(c, -0.38);
  const face = { strokeWidth: 7, strokeLinejoin: "round" as const };
  return (
    <g className={lift ? "cover-lift" : undefined}>
      <polygon points={[pt(x, y + s, top), pt(x + s, y + s, top), pt(x + s, y + s, z), pt(x, y + s, z)].join(" ")} fill={left} stroke={left} {...face} />
      <polygon points={[pt(x + s, y, top), pt(x + s, y + s, top), pt(x + s, y + s, z), pt(x + s, y, z)].join(" ")} fill={right} stroke={right} {...face} />
      <polygon points={[pt(x, y, top), pt(x + s, y, top), pt(x + s, y + s, top), pt(x, y + s, top)].join(" ")} fill={c} stroke={c} {...face} />
      <polyline points={[pt(x, y + s, top), pt(x, y, top), pt(x + s, y, top)].join(" ")} fill="none" stroke={shade(c, 0.55)} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".7" />
      {glyph && (
        <g
          transform={`matrix(${CX * k} ${CY * k} ${-CX * k} ${CY * k} ${px(mx, my)} ${py(mx, my, top) - 2 * CY * g})`}
          color={ink ?? (c === PORCELAIN ? "#9db1d6" : "#ffffff")}
          fill="currentColor"
        >
          {GLYPHS[glyph]}
        </g>
      )}
    </g>
  );
}

/** Zemine düşen yumuşak gölge. */
function Shadow({ x, y, w, d }: { readonly x: number; readonly y: number; readonly w: number; readonly d: number }) {
  return (
    <polygon
      points={[pt(x, y, 0), pt(x + w, y, 0), pt(x + w, y + d, 0), pt(x, y + d, 0)].join(" ")}
      fill="#061230" stroke="#061230" strokeWidth="26" strokeLinejoin="round" opacity=".16" transform="translate(0 20)"
    />
  );
}

/** Silindir düğme (Mavi Nabız). */
function Puck({ x, y, h = 0.26, c = PORCELAIN, lift }: { readonly x: number; readonly y: number; readonly h?: number; readonly c?: string; readonly lift?: boolean }) {
  const rx = 0.42 * U * 1.22;
  const ry = rx * 0.58;
  const cx = px(x + 0.41, y + 0.41);
  const base = py(x + 0.41, y + 0.41, 0);
  const top = base - h * U;
  return (
    <g className={lift ? "cover-lift" : undefined}>
      <path d={`M${cx - rx} ${top}v${h * U}a${rx} ${ry} 0 0 0 ${rx * 2} 0v${-h * U}Z`} fill={shade(c, -0.32)} />
      <ellipse cx={cx} cy={top} rx={rx} ry={ry} fill={c} />
      <ellipse cx={cx} cy={top} rx={rx * 0.66} ry={ry * 0.66} fill={shade(c, c === PORCELAIN ? -0.07 : 0.28)} />
    </g>
  );
}

/** (x+y) sırasıyla çizer; arkadaki blok öndekinin üstüne binmez. */
function scene(cells: ReadonlyArray<{ x: number; y: number; node: ReactNode }>) {
  return [...cells].sort((a, b) => a.x + a.y - (b.x + b.y)).map((c) => <Fragment key={`${c.x}-${c.y}`}>{c.node}</Fragment>);
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

const SCENES: Record<PlatformGameKey, { from: string; to: string; art: ReactNode; dy?: number; scale?: number }> = {
  memory: {
    from: "#ffc65c", to: "#ff9a3d", dy: 4,
    art: (
      <>
        <Shadow x={0} y={0} w={2.85} d={1.85} />
        {scene((["Bulut", "Damla", "Şimşek", "Halka", "Yıldız", "Dalga"] as const).map((glyph, i) => {
          const x = i % 3;
          const y = Math.floor(i / 3);
          const lit = i === 3 ? "#2b62f5" : i === 1 ? "#5d8bff" : undefined;
          return { x, y, node: <Block x={x} y={y} h={i === 3 ? 0.78 : i === 1 ? 0.56 : 0.42} c={lit} glyph={glyph} lift={i === 3} /> };
        }))}
      </>
    ),
  },
  pairs: {
    from: "#ffbe55", to: "#f9853f", dy: 6,
    art: (
      <>
        <Shadow x={0} y={0} w={3.85} d={1.85} />
        {scene(range(8).map((i) => {
          const x = i % 4;
          const y = Math.floor(i / 4);
          const open = i === 1 || i === 6;
          return { x, y, node: open
            ? <Block x={x} y={y} z={0.34} h={0.14} c="#ff5f86" glyph="Yıldız" lift />
            : <Block x={x} y={y} h={0.14} glyph="mark" /> };
        }))}
      </>
    ),
    scale: 0.8,
  },
  pulse: {
    from: "#2fd9ab", to: "#0ea583", dy: 0,
    art: (
      <>
        <Shadow x={0} y={0} w={2.85} d={2.85} />
        {[1, 1.6, 2.2].map((k, i) => (
          <ellipse key={k} cx={px(1.41, 1.41)} cy={py(1.41, 1.41, 0.05)} rx={34 * k} ry={34 * k * 0.58} fill="none" stroke="#fff" strokeWidth={5 - i} opacity={0.6 - i * 0.17} />
        ))}
        {scene(range(9).map((i) => {
          const x = i % 3;
          const y = Math.floor(i / 3);
          return { x, y, node: i === 4 ? <Puck x={x} y={y} h={0.62} c="#2b62f5" lift /> : <Puck x={x} y={y} /> };
        }))}
      </>
    ),
    scale: 0.92,
  },
  route: {
    from: "#24d3b0", to: "#0b93a0", dy: 0,
    art: (
      <>
        <Shadow x={0.9} y={0} w={0.95} d={2.85} />
        <Shadow x={0} y={0.9} w={2.85} d={0.95} />
        {scene([
          { x: 1, y: 0, node: <Block x={1} y={0} glyph="up" ink="#1c4fd8" /> },
          { x: 0, y: 1, node: <Block x={0} y={1} glyph="left" ink="#1c4fd8" /> },
          { x: 1, y: 1, node: <Block x={1} y={1} h={0.24} c="#0a6f7c" /> },
          { x: 2, y: 1, node: <Block x={2} y={1} h={0.74} c="#2b62f5" glyph="right" lift /> },
          { x: 1, y: 2, node: <Block x={1} y={2} glyph="down" ink="#1c4fd8" /> },
        ])}
      </>
    ),
  },
  difference: {
    from: "#b39cff", to: "#7a57f2", dy: 4,
    art: (
      <>
        <Shadow x={0} y={0} w={2.85} d={1.85} />
        {scene(range(6).map((i) => {
          const x = i % 3;
          const y = Math.floor(i / 3);
          return { x, y, node: i === 4 ? <Block x={x} y={y} h={0.66} c="#ffb629" glyph="Şimşek" lift /> : <Block x={x} y={y} glyph="Ay" ink="#7a57f2" /> };
        }))}
      </>
    ),
  },
  scan: {
    from: "#a08bff", to: "#5a49e0", dy: 0,
    art: (
      <>
        <Shadow x={0} y={0} w={3.85} d={2.85} />
        {scene(range(12).map((i) => {
          const x = i % 4;
          const y = Math.floor(i / 4);
          const hit = i === 6;
          const other = (["Dalga", "Kare", "Ay"] as const)[i % 3];
          return { x, y, node: hit ? <Block x={x} y={y} h={0.46} c="#ff5f86" glyph="Yıldız" /> : <Block x={x} y={y} h={0.24} glyph={other} ink="#a79be8" /> };
        }))}
        <g className="cover-lift" transform={`translate(${px(2.41, 1.41)} ${py(2.41, 1.41, 0.52)})`}>
          <path d="M42 34 78 66" stroke="#0f1f52" strokeWidth="15" strokeLinecap="round" />
          <circle r="52" fill="#ffffff" opacity=".16" />
          <circle r="52" fill="none" stroke="#0f1f52" strokeWidth="11" />
          <path d="M-33-19A38 38 0 0 1-9-37" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".9" />
        </g>
      </>
    ),
    scale: 0.74,
  },
  logic: {
    from: "#7ea8ff", to: "#2b62f5", dy: 10,
    art: (
      <>
        <Shadow x={0} y={0} w={2.85} d={2.85} />
        {scene(range(9).map((i) => {
          const x = i % 3;
          const y = Math.floor(i / 3);
          const shape = (["circle", "square", "triangle"] as const)[y];
          const ink = ["#17b8dc", "#ffa51f", "#f0587c"][x];
          return { x, y, node: i === 8
            ? <><Block x={x} y={y} h={0.06} c="#1b45b8" /><Block x={x} y={y} z={0.75} h={0.34} c="#ffffff" glyph={shape} ink={ink} lift /></>
            : <Block x={x} y={y} h={0.34} glyph={shape} ink={ink} /> };
        }))}
      </>
    ),
    scale: 0.9,
  },
};

/* Sahnenin görsel merkezi (kutucuk sayısından) — hepsi kadraja ortalanır. */
const CENTER: Record<PlatformGameKey, [number, number]> = {
  memory: [1.42, 0.92], pairs: [1.92, 0.92], pulse: [1.42, 1.42], route: [1.42, 1.42],
  difference: [1.42, 0.92], scan: [1.92, 1.42], logic: [1.42, 1.42],
};

export function GameCover({ game, className = "", title }: { readonly game: PlatformGameKey; readonly className?: string; readonly title?: string }) {
  const s = SCENES[game];
  const [mx, my] = CENTER[game];
  const k = s.scale ?? 1;
  return (
    <div
      className={`game-cover ${className}`}
      style={{ background: `radial-gradient(90% 90% at 25% 0%, rgba(255,255,255,.34), transparent 60%), linear-gradient(160deg, ${s.from}, ${s.to})` }}
    >
      <svg viewBox="-140 -88 280 176" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true} preserveAspectRatio="xMidYMid meet">
        <g transform={`translate(${-px(mx, my) * k} ${(-py(mx, my, 0.2) + (s.dy ?? 0)) * k}) scale(${k})`}>{s.art}</g>
      </svg>
    </div>
  );
}
