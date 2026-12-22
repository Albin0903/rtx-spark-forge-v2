import { DataTable } from "@/components/shared/data-table";
import type { Copy } from "@/content/types";
import { changeOf, type Chart } from "@/data/results";
import { formatChange, formatNumber } from "@/lib/format";

export function ResultTable({ chart, label, copy }: { chart: Chart; label: string; copy: Copy }) {
  const { bench, locale } = copy;

  return (
    <DataTable
      label={`${label} (${chart.unit})`}
      head={[bench.model, bench.before, bench.after, bench.change]}
      rows={chart.rows.map((row) => [
        row.model,
        formatNumber(row.before, locale),
        formatNumber(row.after, locale),
        formatChange(changeOf(row), locale),
      ])}
    />
  );
}
