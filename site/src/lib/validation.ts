/**
 * O'zbekiston telefon raqami maskasi: +998 (__) ___-__-__
 * Faqat 9 ta raqamni oladi, paste qilinsa ortiqchasini qirqadi.
 */
export function formatUzPhoneInput(raw: string): string {
  const trimmed = raw.trimStart();
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    if (digits.startsWith("998")) {
      digits = digits.slice(3);
    } else if (digits.length <= 2) {
      digits = "";
    }
  } else if (digits.startsWith("998") && digits.length > 9) {
    digits = digits.slice(3);
  }
  digits = digits.slice(0, 9);

  if (digits.length === 0) return "+998 ";
  let out = "+998 (";
  out += digits.slice(0, 2);
  if (digits.length >= 2) out += ") ";
  if (digits.length > 2) out += digits.slice(2, 5);
  if (digits.length > 5) out += `-${digits.slice(5, 7)}`;
  if (digits.length > 7) out += `-${digits.slice(7, 9)}`;
  return out;
}

export function isValidUzPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return /^998\d{9}$/.test(digits);
}

/**
 * Faqat musbat natural raqamlarni qabul qiladi (maksimal 12 ta raqam).
 * Manfiy sonlarni 0 ga qaytaradi va .xx kasr qismini yaxlitlamasdan ajratadi.
 */
export function sanitizePositiveAmount(raw: string, maxDigits = 12): number {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("-")) return 0;
  const withoutFraction = trimmed.replace(/[.,]\d{1,2}$/, "");
  const digits = withoutFraction.replace(/\D/g, "").slice(0, maxDigits);
  return digits ? Number(digits) : 0;
}

/**
 * Xona raqamini tozalash: maksimal 4 ta raqam/belgi.
 */
export function sanitizeRoomNumber(raw: string): string {
  return raw.replace(/[^0-9A-Za-z]/g, "").slice(0, 4).toUpperCase();
}

/**
 * Mehmon ismi: faqat harflar, bo'sh joy, apostrof va defis; max 50 belgi.
 */
export function sanitizeGuestName(raw: string): string {
  return raw
    .replace(/[^a-zA-Zа-яА-ЯёЁўқғҳЎҚҒҲ'\u2018\u2019\u02BB\u02BC`\-\s]/g, "")
    .slice(0, 50);
}

/**
 * Pasport seriya va raqami: AA1234567 (2 ta katta lotin harfi + 7 raqam).
 */
export function formatPassportInput(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const letters = clean.slice(0, 2).replace(/[^A-Z]/g, "");
  const numbers = clean.slice(2, 9).replace(/[^0-9]/g, "");
  return `${letters}${numbers}`.slice(0, 9);
}

export function isValidPassport(serial: string): boolean {
  return /^[A-Z]{2}[0-9]{7}$/.test(serial);
}

/**
 * Izoh/sabab matni: maksimal 300 belgi.
 */
export function limitNoteLength(raw: string, max = 300): string {
  return raw.slice(0, max);
}
