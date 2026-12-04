/**
 * Qidiruv yordamchilari: lotin/kirill va apostrof variantlarini birxillashtirish,
 * telefon normallashtirish, xatoga chidamli (fuzzy) moslash va belgilash.
 */

const CYR_TO_LAT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "s", ч: "ch", ш: "sh", щ: "sh",
  ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o", қ: "q", ғ: "g",
  ҳ: "h",
};

const APOSTROPHES = new Set(["'", "`", "’", "ʻ", "ʼ", "‘"]);

export interface NormalizedText {
  text: string;
  /** text[i] qaysi asl belgi indeksidan kelgani */
  map: number[];
}

/** Kichik harf, kirill -> lotin, apostrof va diakritiklarsiz; asl indeks xaritasi bilan. */
export function normalizeWithMap(input: string): NormalizedText {
  let text = "";
  const map: number[] = [];
  const src = input.normalize("NFC");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i].toLowerCase();
    if (APOSTROPHES.has(ch)) continue;
    const mapped = CYR_TO_LAT[ch] ?? ch;
    for (const c of mapped) {
      if (/[̀-ͯ]/.test(c)) continue;
      text += c;
      map.push(i);
    }
  }
  return { text, map };
}

export function normalizeText(input: string): string {
  return normalizeWithMap(input).text;
}

/** Faqat raqamlar; 998 davlat kodi olib tashlanadi (12 xonali bo'lsa). */
export function phoneDigits(input: string): string {
  const d = input.replace(/\D/g, "");
  return d.length >= 12 && d.startsWith("998") ? d.slice(3) : d;
}

/** So'rov telefon raqamiga o'xshaydimi (kamida 3 ta raqam, harf yo'q). */
export function looksLikePhone(query: string): boolean {
  return /^[+\d\s()-]+$/.test(query.trim()) && phoneDigits(query).length >= 3;
}

function editDistanceWithin(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  const prev: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur: number[] = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return false;
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length] <= max;
}

/** Bitta token so'zlardan birini qanchalik yaxshi moslashtiradi (0 = mos emas). */
function scoreToken(token: string, words: string[], haystack: string): number {
  let best = 0;
  for (const w of words) {
    if (w === token) return 100;
    if (w.startsWith(token)) best = Math.max(best, 80);
  }
  if (best) return best;
  if (haystack.includes(token)) return 50;
  if (token.length >= 4) {
    const max = token.length >= 7 ? 2 : 1;
    for (const w of words) {
      const head = w.slice(0, token.length);
      if (
        editDistanceWithin(token, head, max) ||
        editDistanceWithin(token, w, max)
      ) {
        best = Math.max(best, 25);
      }
    }
  }
  return best;
}

/**
 * Barcha token mos kelsa ball qaytaradi, aks holda 0.
 * `fields` - ahamiyati bo'yicha tartiblangan matnlar (birinchisi asosiy).
 */
export function scoreMatch(query: string, fields: string[]): number {
  const tokens = normalizeText(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return 0;
  const norm = fields.map(normalizeText);
  const words = norm.map((f) => f.split(/[^a-z0-9]+/).filter(Boolean));
  let total = 0;
  for (const t of tokens) {
    let bestForToken = 0;
    norm.forEach((f, idx) => {
      const s = scoreToken(t, words[idx], f);
      // Asosiy maydon ustunligi
      bestForToken = Math.max(bestForToken, s - idx * 5);
    });
    if (bestForToken <= 0) return 0;
    total += bestForToken;
  }
  return total;
}

export interface HighlightPart {
  text: string;
  match: boolean;
}

/** Asl matnda so'rov bo'laklarini (aniq qism-mosliklarni) belgilash uchun bo'laklarga ajratadi. */
export function highlightParts(original: string, query: string): HighlightPart[] {
  const tokens = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!original || tokens.length === 0) return [{ text: original, match: false }];
  const { text, map } = normalizeWithMap(original);
  const marked = new Array<boolean>(original.length).fill(false);
  for (const t of tokens) {
    let from = 0;
    for (;;) {
      const idx = text.indexOf(t, from);
      if (idx === -1) break;
      for (let k = idx; k < idx + t.length; k++) marked[map[k]] = true;
      from = idx + t.length;
    }
  }
  const parts: HighlightPart[] = [];
  for (let i = 0; i < original.length; i++) {
    const last = parts[parts.length - 1];
    if (last && last.match === marked[i]) last.text += original[i];
    else parts.push({ text: original[i], match: marked[i] });
  }
  return parts;
}

export type SearchScope = "xona" | "mehmon" | "bron" | "tel" | null;

const PREFIX_RE = /^\s*(xona|mehmon|bron|tel)\s*:\s*/i;

/** `xona:301`, `tel:90`, `bron:BR-29`, `mehmon:ali` kabi prefiksni ajratadi. */
export function parseScopedQuery(raw: string): { scope: SearchScope; query: string } {
  const m = raw.match(PREFIX_RE);
  if (!m) return { scope: null, query: raw.trim() };
  return {
    scope: m[1].toLowerCase() as SearchScope,
    query: raw.slice(m[0].length).trim(),
  };
}
