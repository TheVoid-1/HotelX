"use client";

import { Avatar } from "@/components/ui/Avatar";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  User as UserIcon,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { CommandPalette } from "./CommandPalette";
import { parseScopedQuery } from "@/lib/searchUtils";
import { useTheme } from "./ThemeProvider";
import { useActiveRole } from "./RoleContext";
import { useSound } from "./SoundProvider";
import { supabase } from "@/lib/supabase/client";
import { ROLE_LABELS, type NotificationItem } from "@/types/pms";

interface TopbarProps {
  title: string;
  searchPlaceholder?: string;
  onSearchChange?: (val: string) => void;
  onOpenMobileMenu?: () => void;
}

let cachedNotifications: NotificationItem[] | null = null;
let cachedNotificationsAt = 0;
const NOTIF_CACHE_TTL_MS = 20_000;

export function Topbar({
  title,
  searchPlaceholder = "Qidirish...",
  onSearchChange,
  onOpenMobileMenu,
}: TopbarProps) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { user, logout } = useActiveRole();
  const { enabled: soundEnabled, toggleSound, playSwitch, playModal } =
    useSound();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [todayLabel, setTodayLabel] = useState("");

  useEffect(() => {
    const months = [
      "yanvar",
      "fevral",
      "mart",
      "aprel",
      "may",
      "iyun",
      "iyul",
      "avgust",
      "sentabr",
      "oktabr",
      "noyabr",
      "dekabr",
    ];
    const now = new Date();
    setTodayLabel(
      `${now.getDate()}-${months[now.getMonth()]}, ${now.getFullYear()}`
    );
  }, []);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setMobileSearchOpen(true);
          setTimeout(() => mobileSearchInputRef.current?.focus(), 20);
        } else {
          setPaletteOpen((prev) => !prev);
        }
      } else if (e.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
        setMobileSearchOpen(false);
      }
    };
    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const now = Date.now();
    if (
      cachedNotifications &&
      now - cachedNotificationsAt < NOTIF_CACHE_TTL_MS
    ) {
      setNotifications(cachedNotifications);
      return () => {
        active = false;
      };
    }

    supabase
      .from("notifications")
      .select(
        "id, title, message, category, target_role, priority, action_url, is_read, is_resolved, resolved_at, resolved_by, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(25)
      .then(({ data }) => {
        if (active && data) {
          const items = data as NotificationItem[];
          cachedNotifications = items;
          cachedNotificationsAt = Date.now();
          setNotifications(items);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleNotifications = useMemo(() => {
    return notifications
      .filter(
        (n) =>
          n.target_role === "all" ||
          n.target_role === user.role ||
          user.role === "administrator"
      )
      .slice(0, 8);
  }, [notifications, user.role]);

  const unreadCount = visibleNotifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    const unreadIds = visibleNotifications
      .filter((n) => !n.is_read)
      .map((n) => n.id);
    if (unreadIds.length === 0) return;

    setNotifications((prev) => {
      const next = prev.map((n) =>
        unreadIds.includes(n.id) ? { ...n, is_read: true } : n
      );
      cachedNotifications = next;
      cachedNotificationsAt = Date.now();
      return next;
    });
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .in("id", unreadIds);
  };

  const canDeleteNotif =
    user.role === "administrator" || user.role === "resepsionist";

  const deleteNotification = async (id: string) => {
    let removed: NotificationItem[] = [];
    setNotifications((prev) => {
      removed = prev;
      const next = prev.filter((n) => n.id !== id);
      cachedNotifications = next;
      cachedNotificationsAt = Date.now();
      return next;
    });
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) {
      cachedNotifications = removed;
      setNotifications(removed);
    }
  };

  const handleNotificationClick = async (n: NotificationItem) => {
    if (!n.is_read) {
      setNotifications((prev) => {
        const next = prev.map((item) =>
          item.id === n.id ? { ...item, is_read: true } : item
        );
        cachedNotifications = next;
        cachedNotificationsAt = Date.now();
        return next;
      });
      void supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", n.id);
    }
    if (n.action_url) {
      setNotifOpen(false);
      router.push(n.action_url);
    }
  };

  const handleSearchInput = (val: string) => {
    setSearchValue(val);
    // "xona:301" kabi prefiks faqat palette uchun; sahifa filtriga toza matn beriladi
    onSearchChange?.(parseScopedQuery(val).query);
  };

  return (
    <header
      className="border-b shrink-0 relative z-20"
      style={{
        background: "var(--bg-topbar)",
        borderColor: "var(--border-chrome)",
      }}
    >
      <div className="h-14 sm:h-16 px-2.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Mobile menu + Single-line Title */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="pms-icon-btn lg:hidden w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-[9px] sm:rounded-[10px] cursor-pointer shrink-0"
              aria-label="Menyuni ochish"
            >
              <Menu size={16} />
            </button>
          )}
          <h1
            className="text-[14px] sm:text-[17px] leading-tight font-semibold tracking-[-0.02em] whitespace-nowrap truncate min-w-0 flex-1 sm:flex-initial"
            style={{
              color: "var(--text-0)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {title}
          </h1>
          {todayLabel && (
            <span
              className="hidden sm:inline-flex items-center gap-1.5 text-[11.5px] font-normal whitespace-nowrap shrink-0"
              style={{ color: "var(--text-3)" }}
            >
              <span
                className="w-[5px] h-[5px] rounded-full shrink-0"
                style={{ background: "var(--success)" }}
              />
              {todayLabel}
            </span>
          )}
        </div>

        {/* Right: 4 clean controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* 1. Search */}
          <div
            className="hidden md:flex items-center justify-between w-[220px] lg:w-[270px] xl:w-[300px] h-9 px-3 rounded-[10px] border border-[var(--border-1)] hover:border-[var(--border-2,var(--border-1))] transition-[border-color,box-shadow] duration-150 focus-within:border-[var(--border-focus)] focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--border-focus)_18%,transparent)]"
            style={{ background: "var(--bg-control)" }}
          >
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <Search
                size={14}
                strokeWidth={1.5}
                className="shrink-0"
                style={{ color: "var(--text-3)" }}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchValue}
                placeholder={searchPlaceholder}
                onChange={(e) => handleSearchInput(e.target.value)}
                onFocus={(e) => {
                  e.currentTarget.blur();
                  setPaletteOpen(true);
                }}
                className="bg-transparent border-none outline-none focus-visible:outline-none text-[12.5px] w-full min-w-0 placeholder:text-[var(--text-3)] cursor-pointer"
                style={{ color: "var(--text-0)" }}
              />
            </div>
            <kbd
              className="hidden xl:inline-flex items-center text-[10px] font-normal px-1.5 py-0.5 rounded-[5px] border ml-1.5 shrink-0"
              style={{
                background: "var(--bg-surface)",
                borderColor: "var(--border-1)",
                color: "var(--text-3)",
              }}
            >
              Ctrl K
            </kbd>
          </div>

          {onSearchChange && (
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    setTimeout(() => mobileSearchInputRef.current?.focus(), 20);
                  }
                  return next;
                });
              }}
              data-active={mobileSearchOpen ? "true" : "false"}
              className="pms-icon-btn md:hidden w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-[9px] sm:rounded-[10px] cursor-pointer shrink-0"
              aria-label="Qidirish"
            >
              {mobileSearchOpen ? <X size={15} /> : <Search size={15} />}
            </button>
          )}

          {/* 2. Kun/Tun rejimi */}
          <button
            type="button"
            onClick={() => {
              const next = theme === "dark" ? "light" : "dark";
              playSwitch(next === "light");
              setTheme(next);
            }}
            className="pms-icon-btn w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-[9px] sm:rounded-[10px] cursor-pointer shrink-0"
            aria-label={
              theme === "dark" ? "Kun rejimiga o'tish" : "Tun rejimiga o'tish"
            }
            title={
              theme === "dark" ? "Kun rejimiga o'tish" : "Tun rejimiga o'tish"
            }
          >
            {theme === "dark" ? (
              <Sun size={15} strokeWidth={1.6} />
            ) : (
              <Moon size={15} strokeWidth={1.6} />
            )}
          </button>

          {/* 3. Notifications Bell */}
          <div ref={notifRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                playModal(!notifOpen);
                setNotifOpen((prev) => !prev);
                setProfileOpen(false);
              }}
              data-active={notifOpen ? "true" : "false"}
              className="pms-icon-btn relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-[9px] sm:rounded-[10px] cursor-pointer"
              aria-label="Bildirishnomalar"
            >
              <Bell size={15} strokeWidth={1.6} />
              {unreadCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-semibold flex items-center justify-center border-2 tabular-nums"
                  style={{
                    background: "var(--btn-primary-bg)",
                    color: "var(--btn-primary-text)",
                    borderColor: "var(--bg-topbar)",
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div
                className="pms-popover-in fixed sm:absolute right-3 sm:right-0 top-16 sm:top-auto sm:mt-2 w-[calc(100vw-24px)] sm:w-[320px] rounded-[14px] border p-3.5 z-50"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-2)",
                  boxShadow: "var(--shadow-popover)",
                }}
              >
                <div
                  className="flex items-center justify-between pb-2.5 mb-2.5 border-b gap-2"
                  style={{ borderColor: "var(--border-1)" }}
                >
                  <span
                    className="text-[12.5px] font-medium"
                    style={{ color: "var(--text-0)" }}
                  >
                    Bildirishnomalar ({unreadCount})
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[11px] cursor-pointer text-right transition-opacity hover:opacity-80"
                      style={{ color: "var(--primary)" }}
                    >
                      Barchasini o&apos;qish
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto">
                  {visibleNotifications.length === 0 ? (
                    <div
                      className="text-[11.5px] py-5 text-center"
                      style={{ color: "var(--text-3)" }}
                    >
                      Bildirishnomalar yo&apos;q
                    </div>
                  ) : (
                    visibleNotifications.map((n) => {
                      const cat = (n.category || "").toLowerCase();
                      const catColor =
                        cat === "payment" || cat === "moliya" || cat === "kassa"
                          ? "var(--success)"
                          : cat === "booking" ||
                              cat === "veb_bron" ||
                              cat === "bron" ||
                              cat === "booking_request"
                            ? "var(--info)"
                            : cat === "cleaning" ||
                                cat === "tozalash" ||
                                cat === "xizmat"
                              ? "var(--warning)"
                              : cat === "damage" ||
                                  cat === "zarar" ||
                                  cat === "xavfsizlik" ||
                                  cat === "maosh"
                                ? "var(--danger)"
                                : "var(--text-3)";

                      const created = new Date(n.created_at);
                      const diffMs = Date.now() - created.getTime();
                      const diffMin = Math.floor(diffMs / 60000);
                      const timeAgo =
                        diffMin < 1
                          ? "Hozirgina"
                          : diffMin < 60
                            ? `${diffMin} daqiqa oldin`
                            : diffMin < 1440
                              ? `${Math.floor(diffMin / 60)} soat oldin`
                              : `${Math.floor(diffMin / 1440)} kun oldin`;

                      return (
                      <div
                        key={n.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => void handleNotificationClick(n)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            void handleNotificationClick(n);
                          }
                        }}
                        data-read={n.is_read ? "true" : "false"}
                        className="pms-notif-row group w-full text-left p-2.5 rounded-[10px] border text-[11.5px] cursor-pointer flex gap-2.5"
                      >
                        <span
                          className="w-[3px] rounded-full shrink-0 self-stretch"
                          style={{ background: catColor }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="font-medium truncate"
                              style={{ color: "var(--text-0)" }}
                            >
                              {n.title}
                            </span>
                            <span className="flex items-center gap-1.5 shrink-0">
                              {!n.is_read && (
                                <span
                                  className="w-[5px] h-[5px] rounded-full shrink-0"
                                  style={{ background: "var(--primary)" }}
                                />
                              )}
                              {canDeleteNotif && (
                                <button
                                  type="button"
                                  aria-label="Bildirishnomani o'chirish"
                                  title="O'chirish"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void deleteNotification(n.id);
                                  }}
                                  className="w-5 h-5 rounded-[5px] flex items-center justify-center opacity-60 hover:opacity-100 hover:bg-[var(--danger-tint)] cursor-pointer"
                                  style={{ color: "var(--text-3)" }}
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </span>
                          </div>
                          <div
                            className="text-[11px] mt-0.5 line-clamp-2"
                            style={{ color: "var(--text-2)" }}
                          >
                            {n.message}
                          </div>
                          <div
                            className="text-[10px] mt-1"
                            style={{ color: "var(--text-3)" }}
                          >
                            {timeAgo}
                          </div>
                        </div>
                      </div>
                      );
                    })
                  )}
                </div>
                <div
                  className="pt-2.5 mt-2.5 border-t"
                  style={{ borderColor: "var(--border-1)" }}
                >
                  <Link
                    href="/bildirishnomalar"
                    onClick={() => setNotifOpen(false)}
                    className="pms-icon-btn w-full h-8 rounded-[8px] text-[11.5px] font-medium flex items-center justify-center"
                    style={{ color: "var(--text-0)" }}
                  >
                    Barcha bildirishnomalar
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* 3. Profile Dropdown (contains Theme, Sound, Shift & Logout) */}
          <div ref={profileRef} className="relative hidden sm:block shrink-0">
            <button
              type="button"
              onClick={() => {
                playModal(!profileOpen);
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              data-active={profileOpen ? "true" : "false"}
              className="pms-icon-btn h-9 flex items-center gap-2 pl-1.5 pr-2.5 rounded-[10px] cursor-pointer"
              aria-expanded={profileOpen}
            >
              <Avatar src={user.avatarUrl} initials={user.initials} size={24} fontSize={10} />
              <span
                className="hidden md:inline text-[12px] font-medium whitespace-nowrap"
                style={{ color: "var(--text-0)" }}
              >
                {user.fullName}
              </span>
              <ChevronDown
                size={13}
                className="transition-transform duration-200"
                style={{
                  color: "var(--text-3)",
                  transform: profileOpen ? "rotate(180deg)" : "rotate(0deg)",
                }}
              />
            </button>

            {profileOpen && (
              <div
                className="pms-popover-in absolute right-0 mt-2 w-[256px] rounded-[14px] border p-2 z-50 flex flex-col gap-1.5"
                style={{
                  background: "var(--bg-surface)",
                  borderColor: "var(--border-2)",
                  boxShadow: "var(--shadow-popover)",
                }}
              >
                {/* User Identity */}
                <div
                  className="px-2.5 py-2 rounded-[10px] border"
                  style={{
                    background: "var(--bg-card-inner)",
                    borderColor: "var(--border-1)",
                  }}
                >
                  <div
                    className="text-[12.5px] font-medium truncate"
                    style={{ color: "var(--text-0)" }}
                  >
                    {user.fullName}
                  </div>
                  <div
                    className="text-[11px] mt-0.5 truncate"
                    style={{ color: "var(--text-2)" }}
                  >
                    {ROLE_LABELS[user.role]}
                  </div>
                  <div
                    className="flex items-center gap-1.5 text-[10.5px] mt-1.5 pt-1.5 border-t"
                    style={{
                      borderColor: "var(--border-1)",
                      color: "var(--text-3)",
                    }}
                  >
                    <span
                      className="w-[5px] h-[5px] rounded-full shrink-0"
                      style={{ background: "var(--success)" }}
                    />
                    <span className="truncate">@{user.login}</span>
                  </div>
                </div>

                {/* Profile Link */}
                <Link
                  href="/profil"
                  onClick={() => setProfileOpen(false)}
                  className="w-full px-2.5 py-2 rounded-[10px] text-[12px] font-medium flex items-center gap-2 transition-colors duration-150 hover:bg-[var(--bg-hover)]"
                  style={{ color: "var(--text-0)" }}
                >
                  <UserIcon size={14} />
                  <span>Mening profilim</span>
                </Link>

                {/* Sound Toggle inside Profile Menu */}
                <button
                  type="button"
                  onClick={toggleSound}
                  className="w-full px-2.5 py-2 rounded-[10px] text-[12px] flex items-center justify-between cursor-pointer transition-colors duration-150 hover:bg-[var(--bg-hover)]"
                  style={{ color: "var(--text-2)" }}
                >
                  <span className="flex items-center gap-2">
                    {soundEnabled ? (
                      <Volume2 size={14} />
                    ) : (
                      <VolumeX size={14} />
                    )}
                    <span>Ovoz effektlari</span>
                  </span>
                  <span
                    className="text-[11px] font-medium"
                    style={{
                      color: soundEnabled
                        ? "var(--success-text)"
                        : "var(--text-3)",
                    }}
                  >
                    {soundEnabled ? "Yoqilgan" : "O'chirilgan"}
                  </span>
                </button>

                <div
                  className="h-px my-0.5"
                  style={{ background: "var(--border-1)" }}
                />

                {/* Logout */}
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    void logout();
                  }}
                  className="w-full px-2.5 py-2 rounded-[10px] text-[12px] font-medium flex items-center gap-2 cursor-pointer transition-colors duration-150 hover:bg-[var(--bg-hover)]"
                  style={{ color: "var(--danger-text)" }}
                >
                  <LogOut size={14} />
                  <span>Tizimdan chiqish</span>
                </button>
              </div>
            )}
          </div>

          {/* 4. Primary CTA */}
          {(user.role === "administrator" || user.role === "resepsionist") && (
            <Link
              href="/bronlar?yangi=1"
              aria-label="Yangi bron"
              className="btn-primary-gradient h-8 px-2.5 sm:h-9 sm:px-3.5 rounded-[9px] sm:rounded-[10px] text-[12px] font-medium flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus size={14} strokeWidth={2.2} />
              <span className="hidden sm:inline">Yangi bron</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile expandable search bar */}
      {mobileSearchOpen && onSearchChange && (
        <div
          className="md:hidden px-3 pb-2.5 pt-1 border-t flex items-center gap-2"
          style={{ borderColor: "var(--border-1)" }}
        >
          <div
            className="flex items-center gap-2 flex-1 h-9 px-3 rounded-[10px] border"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
            }}
          >
            <Search size={14} style={{ color: "var(--text-3)" }} />
            <input
              ref={mobileSearchInputRef}
              type="text"
              value={searchValue}
              placeholder={searchPlaceholder}
              onChange={(e) => handleSearchInput(e.target.value)}
              className="bg-transparent border-none outline-none focus-visible:outline-none text-[12.5px] w-full min-w-0 placeholder:text-[var(--text-3)]"
              style={{ color: "var(--text-0)" }}
            />
            {searchValue && (
              <button
                type="button"
                onClick={() => handleSearchInput("")}
                className="flex items-center justify-center w-5 h-5 rounded-[5px] shrink-0 cursor-pointer transition-colors duration-150 hover:bg-[var(--bg-hover)]"
                style={{ color: "var(--text-2)" }}
                aria-label="Tozalash"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      )}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        query={searchValue}
        onQueryChange={handleSearchInput}
      />
    </header>
  );
}
