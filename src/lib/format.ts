/**
 * Pul miqdorini bo'sh joylar bilan formatlaydi: 1 500 000 so'm
 */
export function formatSom(amount: number, withSuffix = true): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return withSuffix ? `${formatted} so'm` : formatted;
}

/**
 * Qisqartirilgan pul ko'rinishi KPI kartalar uchun: 42.8M
 */
export function formatCompactSom(amount: number): string {
  if (Math.abs(amount) >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;
  }
  return formatSom(amount, false);
}

/**
 * Pasport seriya va raqamini niqoblaydi: AA***4567
 */
export function maskPassport(serial: string | null | undefined): string {
  if (!serial) return "Kiritilmagan";
  if (serial.length < 6) return "***";
  return `${serial.slice(0, 2)}***${serial.slice(-4)}`;
}

/**
 * Qisqa o'zbekcha sana formati: 24 Noyabr 2026
 */
const UZ_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentyabr",
  "Oktyabr",
  "Noyabr",
  "Dekabr",
];

export function formatUzDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${d.getDate()} ${UZ_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortUzDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return `${d.getDate()} ${UZ_MONTHS[d.getMonth()].slice(0, 3)}`;
}
