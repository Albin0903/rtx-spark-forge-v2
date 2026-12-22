export const formatNumber = (value: number, locale: string) => value.toLocaleString(locale);

export const formatChange = (ratio: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0, signDisplay: "exceptZero" }).format(ratio);

/** results.json writes its date in English ("22 December 2026"). */
export function formatDate(text: string, locale: string) {
  const date = new Date(`${text} 12:00`);
  return Number.isNaN(date.getTime()) ? text : new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);
}
