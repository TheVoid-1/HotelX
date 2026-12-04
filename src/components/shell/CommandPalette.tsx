"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  BedDouble,
  BookOpenCheck,
  CornerDownLeft,
  History,
  LayoutGrid,
  Plus,
  Search,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { canAccessPmsPath } from "@/lib/pmsAccess";
import {
  highlightParts,
  looksLikePhone,
  normalizeText,
  parseScopedQuery,
  phoneDigits,
  scoreMatch,
} from "@/lib/searchUtils";
import { useActiveRole } from "./RoleContext";

type GroupKey = "recent" | "action" | "xona" | "mehmon" | "bron" | "sahifa";

interface ResultItem {
  key: string;
  group: GroupKey;
  title: string;
  sub?: string;
  badge?: string;
  href: string;
  icon: LucideIcon;
}

interface PRoom {
  id: string;
  room_number: string;
  floor: number;
  category: string;
  is_vip: boolean;
  operational_status: string;
}
interface PGuest {
  id: string;
  full_name: string;
  phone: string;
  is_vip: boolean;
}
interface PBooking {
  id: string;
  booking_code: string;
  status: string;
  check_in_date: string;
  check_out_date: string;
  guest: { full_name: string; phone: string } | null;
  room: { room_number: string } | null;
}
interface PaletteData {
  rooms: PRoom[];
  guests: PGuest[];
  bookings: PBooking[];
  at: number;
}

const GROUP_LABELS: Record<GroupKey, string> = {
  recent: "Oxirgi qidiruvlar",
  action: "Tezkor amallar",
  xona: "Xonalar",
  mehmon: "Mehmonlar",
  bron: "Bronlar",
  sahifa: "Sahifalar",
};
const GROUP_ORDER: GroupKey[] = ["recent", "action", "xona", "mehmon", "bron", "sahifa"];

const BOOKING_STATUS_LABELS: Record<string, string> = {
  tasdiqlash_kutilmoqda: "Tasdiq kutilmoqda",
  kutilmoqda: "Kutilmoqda",
  joylashgan: "Joylashgan",
  chiqgan: "Chiqqan",
  bekor_qilingan: "Bekor qilingan",
};
const ROOM_STATUS_LABELS: Record<string, string> = {
  faol: "Faol",
  tamirda: "Ta'mirda",
  yopilgan: "Yopilgan",
};

const PAGES: ReadonlyArray<{ href: string; label: string; keywords: string }> = [
  { href: "/pms", label: "Boshqaruv Markazi", keywords: "dashboard bosh sahifa" },
  { href: "/taqvim", label: "Xonalar Taqvimi", keywords: "kalendar taqvim" },
  { href: "/bronlar", label: "Bronlar Ro'yxati", keywords: "bron buyurtma" },
  { href: "/xonalar", label: "Xonalar Fondi", keywords: "xona nomer" },
  { href: "/mehmonlar", label: "Mehmonlar Bazasi", keywords: "mehmon mijoz klient" },
  { href: "/tozalash", label: "Tozalash Xizmati", keywords: "tozalash uborka" },
  { href: "/kassa", label: "Kassa va Hisob-kitob", keywords: "kassa to'lov pul hisob" },
  { href: "/xizmatlar", label: "Xizmatlar va Vazifalar", keywords: "xizmat vazifa" },
  { href: "/maoshlar", label: "Davomat va Maoshlar", keywords: "davomat maosh oylik" },
  { href: "/bildirishnomalar", label: "Bildirishnomalar", keywords: "xabar" },
  { href: "/tarix", label: "Tarix", keywords: "log amallar" },
  { href: "/hisobotlar", label: "Hisobotlar", keywords: "hisobot statistika" },
  { href: "/arxiv", label: "Arxiv", keywords: "arxiv" },
  { href: "/sozlamalar", label: "Sozlamalar", keywords: "sozlama" },
];

const GROUP_ICONS: Record<GroupKey, LucideIcon> = {
  recent: History,
  action: Plus,
  xona: BedDouble,
  mehmon: Users,
  bron: BookOpenCheck,
  sahifa: LayoutGrid,
};

const RECENT_KEY = "hotelx.palette.recent";
const RECENT_MAX = 5;
const DATA_TTL_MS = 30_000;
const DEBOUNCE_MS = 150;
const PER_GROUP = 5;
const PER_GROUP_SCOPED = 8;

let dataCache: PaletteData | null = null;

async function loadPaletteData(): Promise<PaletteData> {
  const [roomsRes, guestsRes, bookingsRes] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, room_number, floor, category, is_vip, operational_status")
      .order("room_number", { ascending: true }),
    supabase
      .from("guests")
      .select("id, full_name, phone, is_vip")
      .order("full_name", { ascending: true })
      .limit(3000),
    supabase
      .from("bookings")
      .select(
        "id, booking_code, status, check_in_date, check_out_date, guest:guests(full_name, phone), room:rooms(room_number)"
      )
      .order("created_at", { ascending: false })
      .limit(1500),
  ]);
  if (roomsRes.error) throw new Error(roomsRes.error.message);
  if (guestsRes.error) throw new Error(guestsRes.error.message);
  if (bookingsRes.error) throw new Error(bookingsRes.error.message);
  const data: PaletteData = {
    rooms: (roomsRes.data ?? []) as unknown as PRoom[],
    guests: (guestsRes.data ?? []) as unknown as PGuest[],
    bookings: (bookingsRes.data ?? []) as unknown as PBooking[],
    at: Date.now(),
  };
  dataCache = data;
  return data;
}

function readRecents(): ResultItem[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<
      Pick<ResultItem, "key" | "group" | "title" | "sub" | "href">
    >;
    return parsed
      .filter((r) => r && typeof r.href === "string" && r.group !== "recent")
      .slice(0, RECENT_MAX)
      .map((r) => ({
        ...r,
        group: "recent" as const,
        icon: GROUP_ICONS[r.group] ?? History,
      }));
  } catch {
    return [];
  }
}

function writeRecent(item: ResultItem) {
  try {
    const current = readRecents().filter((r) => r.key !== item.key);
    const next = [
      { key: item.key, group: item.group, title: item.title, sub: item.sub, href: item.href },
      ...current.map((r) => ({
        key: r.key,
        group: r.group,
        title: r.title,
        sub: r.sub,
        href: r.href,
      })),
    ].slice(0, RECENT_MAX);
    window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* localStorage mavjud emas - e'tiborsiz */
  }
}

function Highlight({ text, query }: { text: string; query: string }) {
  const parts = useMemo(() => highlightParts(text, query), [text, query]);
  return (
    <>
      {parts.map((p, i) =>
        p.match ? (
          <span key={i} style={{ color: "var(--primary-text)", fontWeight: 700 }}>
            {p.text}
          </span>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        )
      )}
    </>
  );
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (value: string) => void;
}

export function CommandPalette({ open, onClose, query, onQueryChange }: CommandPaletteProps) {
  const router = useRouter();
  const { user } = useActiveRole();
  const dataEnabled = user.role === "administrator" || user.role === "resepsionist";

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<PaletteData | null>(dataCache);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [recents, setRecents] = useState<ResultItem[]>([]);
  const [debounced, setDebounced] = useState(query);
  const [active, setActive] = useState(0);

  // Debounce
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  // Ochilganda: fokus, oxirgi qidiruvlar, ma'lumot (kesh eskirgan bo'lsa yangilanadi)
  useEffect(() => {
    if (!open) return;
    setDebounced(query);
    setActive(0);
    setRecents(readRecents());
    const t = setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 10);

    let cancelled = false;
    if (dataEnabled && (!dataCache || Date.now() - dataCache.at > DATA_TTL_MS)) {
      if (!dataCache) setLoading(true);
      setLoadError(false);
      loadPaletteData()
        .then((d) => {
          if (!cancelled) setData(d);
        })
        .catch(() => {
          if (!cancelled) setLoadError(true);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else if (dataCache) {
      setData(dataCache);
    }
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // query ataylab dependency emas: faqat ochilganda ishlaydi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dataEnabled]);

  const accessiblePages = useMemo(
    () => PAGES.filter((p) => canAccessPmsPath(user.role, p.href)),
    [user.role]
  );

  const { scope, query: q } = useMemo(() => parseScopedQuery(debounced), [debounced]);

  const items = useMemo<ResultItem[]>(() => {
    const out: ResultItem[] = [];
    const limit = scope ? PER_GROUP_SCOPED : PER_GROUP;
    const canCreate = dataEnabled;

    if (!q && !scope) {
      out.push(...recents);
      if (canCreate) {
        out.push({
          key: "action:new-booking",
          group: "action",
          title: "Yangi bron",
          sub: "Bron yaratish oynasini ochish",
          href: "/bronlar?yangi=1",
          icon: Plus,
        });
      }
      for (const p of accessiblePages.slice(0, 6)) {
        out.push({
          key: `page:${p.href}`,
          group: "sahifa",
          title: p.label,
          href: p.href,
          icon: GROUP_ICONS.sahifa,
        });
      }
      return out;
    }

    const phoneMode = looksLikePhone(q) || scope === "tel";
    const qDigits = phoneDigits(q);

    if (data && q) {
      if (!scope || scope === "xona") {
        const scored: Array<[number, ResultItem]> = [];
        for (const r of data.rooms) {
          const s = scoreMatch(q, [
            r.room_number,
            r.category,
            `${r.floor} qavat`,
            r.is_vip ? "vip" : "",
          ]);
          if (s > 0) {
            scored.push([
              s,
              {
                key: `xona:${r.id}`,
                group: "xona",
                title: `Xona ${r.room_number}`,
                sub: `${r.category} - ${r.floor}-qavat`,
                badge: r.is_vip ? "VIP" : ROOM_STATUS_LABELS[r.operational_status],
                href: `/xonalar?xona=${encodeURIComponent(r.room_number)}`,
                icon: GROUP_ICONS.xona,
              },
            ]);
          }
        }
        scored.sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title, "uz"));
        out.push(...scored.slice(0, limit).map((x) => x[1]));
      }

      if (!scope || scope === "mehmon" || scope === "tel") {
        const scored: Array<[number, ResultItem]> = [];
        for (const g of data.guests) {
          let s = 0;
          const gDigits = phoneDigits(g.phone);
          if (phoneMode && qDigits.length >= 3) {
            if (gDigits.startsWith(qDigits)) s = 100;
            else if (gDigits.includes(qDigits)) s = 70;
          } else if (scope !== "tel") {
            s = scoreMatch(q, [g.full_name]);
          }
          if (s > 0) {
            scored.push([
              s,
              {
                key: `mehmon:${g.id}`,
                group: "mehmon",
                title: g.full_name,
                sub: g.phone,
                badge: g.is_vip ? "VIP" : undefined,
                href: `/mehmonlar?mehmon=${encodeURIComponent(g.id)}`,
                icon: GROUP_ICONS.mehmon,
              },
            ]);
          }
        }
        scored.sort((a, b) => b[0] - a[0] || a[1].title.localeCompare(b[1].title, "uz"));
        out.push(...scored.slice(0, limit).map((x) => x[1]));
      }

      if (!scope || scope === "bron" || scope === "tel") {
        const scored: Array<[number, ResultItem]> = [];
        for (const b of data.bookings) {
          let s = 0;
          if (phoneMode && qDigits.length >= 3) {
            const d = phoneDigits(b.guest?.phone ?? "");
            if (d.startsWith(qDigits)) s = 90;
            else if (d.includes(qDigits)) s = 60;
          }
          if (scope !== "tel") {
            s = Math.max(
              s,
              scoreMatch(q, [b.booking_code, b.guest?.full_name ?? "", b.room?.room_number ?? ""])
            );
          }
          if (s > 0) {
            scored.push([
              s,
              {
                key: `bron:${b.id}`,
                group: "bron",
                title: b.booking_code,
                sub: `${b.guest?.full_name ?? "Mehmon"} - xona ${b.room?.room_number ?? "?"} - ${b.check_in_date}`,
                badge: BOOKING_STATUS_LABELS[b.status],
                href: `/bronlar?kod=${encodeURIComponent(b.booking_code)}`,
                icon: GROUP_ICONS.bron,
              },
            ]);
          }
        }
        scored.sort((a, b) => b[0] - a[0] || b[1].sub!.localeCompare(a[1].sub!, "uz"));
        out.push(...scored.slice(0, limit).map((x) => x[1]));
      }
    }

    if (!scope && q) {
      const nq = normalizeText(q);
      const pageScored: Array<[number, ResultItem]> = [];
      for (const p of accessiblePages) {
        const s = scoreMatch(nq, [p.label, p.keywords]);
        if (s > 0) {
          pageScored.push([
            s,
            {
              key: `page:${p.href}`,
              group: "sahifa",
              title: p.label,
              href: p.href,
              icon: GROUP_ICONS.sahifa,
            },
          ]);
        }
      }
      pageScored.sort((a, b) => b[0] - a[0]);
      out.push(...pageScored.slice(0, 4).map((x) => x[1]));

      if (canCreate && normalizeText("yangi bron").includes(nq) && nq.length >= 2) {
        out.unshift({
          key: "action:new-booking",
          group: "action",
          title: "Yangi bron",
          sub: "Bron yaratish oynasini ochish",
          href: "/bronlar?yangi=1",
          icon: Plus,
        });
      }
    }

    // Guruh tartibida joylashtirish (klaviatura va ko'rinish tartibi bir xil bo'lishi uchun)
    return GROUP_ORDER.flatMap((g) => out.filter((i) => i.group === g));
  }, [q, scope, data, recents, accessiblePages, dataEnabled]);

  // Faol indeksni natijalar o'zgarganda tiklash
  useEffect(() => {
    setActive(0);
  }, [items.length, debounced]);

  // Faol elementni ko'rinadigan joyga o'tkazish
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = useCallback(
    (item: ResultItem) => {
      if (item.group !== "action" && item.group !== "sahifa") writeRecent(item);
      onClose();
      router.push(item.href);
    },
    [onClose, router]
  );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (items.length) setActive((a) => (a + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length) setActive((a) => (a - 1 + items.length) % items.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = items[active];
      if (item) choose(item);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  if (!open || typeof document === "undefined") return null;

  const hasQuery = Boolean(q || scope);
  const showSkeleton = loading && !data && hasQuery && dataEnabled;
  const isEmpty = hasQuery && !showSkeleton && items.length === 0;

  let lastGroup: GroupKey | null = null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center px-3 pt-[10vh] sm:pt-[12vh]"
      style={{ background: "rgba(2, 6, 14, 0.55)", backdropFilter: "blur(2px)" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Qidiruv"
    >
      <div
        className="w-full max-w-[640px] rounded-[14px] border overflow-hidden flex flex-col"
        style={{
          background: "var(--bg-surface)",
          borderColor: "var(--border-1)",
          boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
          maxHeight: "min(560px, 76vh)",
        }}
        onKeyDown={onKeyDown}
      >
        <div
          className="flex items-center gap-2.5 px-4 h-12 border-b shrink-0"
          style={{ borderColor: "var(--border-1)" }}
        >
          <Search size={16} strokeWidth={1.7} style={{ color: "var(--text-3)" }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Xona, mehmon, telefon, bron kodi..."
            autoComplete="off"
            spellCheck={false}
            className="flex-1 min-w-0 bg-transparent border-none outline-none text-[14px] placeholder:text-[var(--text-3)]"
            style={{ color: "var(--text-0)" }}
            aria-label="Qidiruv"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange("");
                inputRef.current?.focus();
              }}
              className="pms-icon-btn w-6 h-6 flex items-center justify-center rounded-[6px] cursor-pointer"
              aria-label="Tozalash"
            >
              <X size={13} />
            </button>
          )}
          <kbd
            className="hidden sm:inline-flex text-[10px] px-1.5 py-0.5 rounded-[5px] border"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-3)",
            }}
          >
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="overflow-y-auto py-1.5 flex-1 min-h-[120px]">
          {showSkeleton && (
            <div className="px-3 py-1 flex flex-col gap-1.5" aria-busy="true">
              {[0, 1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-11 rounded-[9px] animate-pulse"
                  style={{ background: "var(--bg-control)", opacity: 1 - i * 0.15 }}
                />
              ))}
            </div>
          )}

          {!showSkeleton &&
            items.map((item, idx) => {
              const header = item.group !== lastGroup;
              lastGroup = item.group;
              const Icon = item.icon;
              const isActive = idx === active;
              return (
                <React.Fragment key={item.key}>
                  {header && (
                    <div
                      className="px-4 pt-2 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em]"
                      style={{ color: "var(--text-3)" }}
                    >
                      {GROUP_LABELS[item.group]}
                    </div>
                  )}
                  <button
                    type="button"
                    data-index={idx}
                    onMouseMove={() => setActive(idx)}
                    onClick={() => choose(item)}
                    className="w-full flex items-center gap-3 px-3 mx-1.5 h-11 rounded-[9px] text-left cursor-pointer"
                    style={{
                      width: "calc(100% - 12px)",
                      background: isActive ? "var(--primary-subtle)" : "transparent",
                      outline: isActive ? "1px solid var(--primary-border)" : "none",
                    }}
                  >
                    <span
                      className="w-7 h-7 rounded-[8px] flex items-center justify-center shrink-0"
                      style={{
                        background: "var(--bg-control)",
                        color: isActive ? "var(--primary-text)" : "var(--text-2)",
                      }}
                    >
                      <Icon size={14} strokeWidth={1.8} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span
                        className="block text-[13px] font-medium truncate"
                        style={{ color: "var(--text-0)" }}
                      >
                        <Highlight text={item.title} query={q} />
                      </span>
                      {item.sub && (
                        <span
                          className="block text-[11.5px] truncate"
                          style={{ color: "var(--text-3)" }}
                        >
                          <Highlight text={item.sub} query={q} />
                        </span>
                      )}
                    </span>
                    {item.badge && (
                      <span
                        className="text-[10.5px] font-medium px-1.5 py-0.5 rounded-[5px] border shrink-0"
                        style={{
                          background: "var(--bg-control)",
                          borderColor: "var(--border-1)",
                          color: "var(--text-2)",
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                    {isActive && (
                      <CornerDownLeft
                        size={13}
                        className="shrink-0"
                        style={{ color: "var(--text-3)" }}
                      />
                    )}
                  </button>
                </React.Fragment>
              );
            })}

          {isEmpty && (
            <div className="px-6 py-8 text-center">
              <p className="text-[13.5px] font-semibold" style={{ color: "var(--text-0)" }}>
                Hech narsa topilmadi
              </p>
              <p className="text-[12px] mt-1" style={{ color: "var(--text-3)" }}>
                {loadError
                  ? "Ma'lumotlarni yuklab bo'lmadi. Internetni tekshirib qayta urinib ko'ring."
                  : `"${q || debounced}" bo'yicha natija yo'q. Yozilishini tekshiring yoki telefonning bir qismini kiriting.`}
              </p>
              {dataEnabled && (
                <div className="flex flex-wrap justify-center gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() =>
                      choose({
                        key: "action:new-booking",
                        group: "action",
                        title: "Yangi bron",
                        href: "/bronlar?yangi=1",
                        icon: Plus,
                      })
                    }
                    className="btn-primary-gradient px-3 py-1.5 rounded-[8px] text-[12px] font-semibold cursor-pointer"
                  >
                    Yangi bron
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      choose({
                        key: "action:guests",
                        group: "action",
                        title: "Mehmonlar bazasi",
                        href: "/mehmonlar",
                        icon: Users,
                      })
                    }
                    className="px-3 py-1.5 rounded-[8px] border text-[12px] font-medium cursor-pointer"
                    style={{
                      background: "var(--bg-control)",
                      borderColor: "var(--border-1)",
                      color: "var(--text-1)",
                    }}
                  >
                    Mehmonlar bazasi
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div
          className="hidden sm:flex items-center justify-between gap-3 px-4 h-9 border-t shrink-0 text-[11px]"
          style={{ borderColor: "var(--border-1)", color: "var(--text-3)" }}
        >
          <span>
            <b className="font-semibold">↑ ↓</b> tanlash &nbsp;
            <b className="font-semibold">Enter</b> ochish &nbsp;
            <b className="font-semibold">Esc</b> yopish
          </span>
          {dataEnabled && <span>xona: &nbsp; mehmon: &nbsp; bron: &nbsp; tel:</span>}
        </div>
      </div>
    </div>,
    document.body
  );
}
