"use client";

import { useState } from "react";
import type { ClientProfile, RecentSessionEntry } from "@/lib/platform-data";
import { DOMAIN_META, DOMAIN_ORDER, gameDomain, metricsFor, relativeDay, titleTR } from "@/lib/deniz-derive";
import { normalizeScore } from "@/lib/game-constants";
import { Dialog } from "@/components/app/primitives";

/** İki danışanın ölçümleri yan yana, aynı satırda. Skorlar 100 üzerinden. */
export function ClientComparison({ clients, sessions, onClose }: {
  readonly clients: readonly ClientProfile[];
  readonly sessions: readonly RecentSessionEntry[];
  readonly onClose: () => void;
}) {
  const [ids, setIds] = useState([clients[0]?.id ?? "", clients[1]?.id ?? ""]);
  const pair = ids.map((id) => clients.find((c) => c.id === id) ?? clients[0]);
  if (!pair[0] || !pair[1]) return null;
  const m = pair.map((c) => metricsFor(c, sessions));
  const domain = (i: number, key: string) => {
    const xs = m[i].sessions.filter((s) => gameDomain(s.gameKey) === key).map((s) => normalizeScore(s.gameKey, s.score) * 100);
    return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  };
  const rows: ReadonlyArray<readonly [string, React.ReactNode, React.ReactNode]> = [
    ["Seans", m[0].sessionCount, m[1].sessionCount],
    ["Son Seans", titleTR(relativeDay(m[0].lastPlayedAt)), titleTR(relativeDay(m[1].lastPlayedAt))],
    ["Bağımsızlık", `${m[0].independence} / 5`, `${m[1].independence} / 5`],
    ["Ortalama Skor", m[0].averageScore, m[1].averageScore],
    ...DOMAIN_ORDER.map((k) => [DOMAIN_META[k].label, domain(0, k), domain(1, k)] as const),
  ];
  return (
    <Dialog title="Karşılaştır" onClose={onClose} width={560}>
      <table className="compare">
        <thead>
          <tr>
            <td />
            {pair.map((c, i) => (
              <th key={i} scope="col">
                <select className="select w-full" value={c.id} onChange={(e) => setIds((v) => v.map((x, j) => (j === i ? e.target.value : x)))} aria-label={`${i + 1}. danışan`}>
                  {clients.map((x) => <option key={x.id} value={x.id} disabled={x.id === ids[1 - i]}>{x.displayName}</option>)}
                </select>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, a, b]) => {
            const lead = typeof a === "number" && typeof b === "number" && label !== "Seans" ? Math.sign(a - b) : 0;
            return (
              <tr key={label}><th scope="row">{label}</th>
                <td className="num" data-lead={lead > 0 || undefined}>{a ?? <span className="hint">Yok</span>}</td>
                <td className="num" data-lead={lead < 0 || undefined}>{b ?? <span className="hint">Yok</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Dialog>
  );
}
