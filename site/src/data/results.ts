// The figures come from the repository file, so the page and the README cannot disagree.
import raw from "../../../docs/results.json";

export interface Row {
  model: string;
  before: number;
  after: number;
}

export interface Chart {
  title: string;
  unit: string;
  lowerIsBetter: boolean;
  rows: Row[];
}

export const measuredOn: string = raw.measured;

export const charts: Chart[] = raw.charts.map((chart) => ({
  title: chart.title,
  unit: chart.unit,
  lowerIsBetter: chart.unit === "s",
  rows: chart.rows.map((row) => ({
    model: String(row[0]),
    before: Number(row[1]),
    after: Number(row[2]),
  })),
}));

export const changeOf = (row: Row) => (row.after - row.before) / row.before;

export const bestRow = (chart: Chart) =>
  chart.rows.reduce((best, row) =>
    (chart.lowerIsBetter ? row.after < best.after : row.after > best.after) ? row : best,
  );
