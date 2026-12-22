import { useState } from "react";
import type { Copy } from "@/content/types";
import { changeOf, type Chart, type Row } from "@/data/results";
import { formatChange, formatNumber } from "@/lib/format";

export function BarChart({ chart, copy }: { chart: Chart; copy: Copy }) {
  const { bench, locale } = copy;
  const [active, setActive] = useState<Row | null>(null);
  const max = Math.max(...chart.rows.flatMap((row) => [row.before, row.after]));
  const value = (n: number) => formatNumber(n, locale);

  const describe = (row: Row) => {
    const delta = row.after - row.before;
    const sign = delta > 0 ? "+" : "";
    return `${row.model}: ${value(row.before)} → ${value(row.after)} ${chart.unit}, ${sign}${value(Number(delta.toFixed(1)))} (${formatChange(changeOf(row), locale)})`;
  };

  return (
    <figure>
      <ul className="flex gap-5 text-sm text-muted-foreground">
        {[
          [bench.before, "bg-before"],
          [bench.after, "bg-brand"],
        ].map(([label, color]) => (
          <li key={label} className="flex items-center gap-2">
            <span aria-hidden="true" className={`size-3 ${color}`} />
            {label}
          </li>
        ))}
      </ul>
      <ul className="mt-4">
        {chart.rows.map((row) => (
          <li
            key={row.model}
            tabIndex={0}
            aria-label={describe(row)}
            onPointerEnter={() => setActive(row)}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(row)}
            onBlur={() => setActive(null)}
            className="grid gap-2 border-t py-4 hover:bg-muted/60 focus-visible:bg-muted/60 md:grid-cols-[14rem_1fr] md:items-center md:px-2"
          >
            <span className="flex justify-between gap-3 text-sm md:block">
              {row.model}
              <span className="font-mono text-brand-text md:mt-1 md:block">{formatChange(changeOf(row), locale)}</span>
            </span>
            <span className="space-y-0.5">
              <Bar amount={row.before} max={max} color="bg-before" label={value(row.before)} />
              <Bar amount={row.after} max={max} color="bg-brand" label={value(row.after)} />
            </span>
          </li>
        ))}
      </ul>
      <figcaption className="min-h-12 border-t pt-3 font-mono text-xs leading-5 text-muted-foreground">
        {active ? describe(active) : bench.hint}
      </figcaption>
    </figure>
  );
}

function Bar({ amount, max, color, label }: { amount: number; max: number; color: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      {/* The room left on the right holds the value of the longest bar. */}
      <span className="flex-1">
        <span
          className={`block h-3.5 rounded-r-sm transition-[width] duration-300 ${color}`}
          style={{ width: `${(amount / max) * 100}%` }}
        />
      </span>
      <span className="w-12 text-right font-mono text-xs tabular-nums">{label}</span>
    </span>
  );
}
