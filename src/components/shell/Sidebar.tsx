"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  BarChart3,
  BedDouble,
  Bell,
  BookOpenCheck,
  CalendarRange,
  History,
  LayoutGrid,
  LogOut,
  Settings,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Wrench,
  Clock,
  X,
  type LucideIcon,
} from "lucide-react";
import { useActiveRole } from "./RoleContext";
import { useSound } from "./SoundProvider";
import { ROLE_LABELS, type StaffRole } from "@/types/pms";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: StaffRole[];
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "Asosiy",
    items: [
      {
        href: "/pms",
        label: "Boshqaruv Markazi",
        icon: LayoutGrid,
        roles: ["administrator", "resepsionist"],
      },
      {
        href: "/taqvim",
        label: "Xonalar Taqvimi",
        icon: CalendarRange,
        roles: ["administrator", "resepsionist"],
      },
      {
        href: "/bronlar",
        label: "Bronlar Ro'yxati",
        icon: BookOpenCheck,
        roles: ["administrator", "resepsionist"],
      },
      {
        href: "/xonalar",
        label: "Xonalar Fondi",
        icon: BedDouble,
        roles: ["administrator", "resepsionist"],
      },
    ],
  },
  {
    title: "Operatsiyalar",
    items: [
      {
        href: "/mehmonlar",
        label: "Mehmonlar Bazasi",
        icon: Users,
        roles: ["administrator", "resepsionist"],
      },
      {
        href: "/tozalash",
        label: "Tozalash Xizmati",
        icon: Sparkles,
        roles: ["administrator", "resepsionist", "xona_xizmatchisi"],
      },
      {
        href: "/kassa",
        label: "Kassa va Hisob-kitob",
        icon: Wallet,
        roles: ["administrator", "resepsionist"],
      },
      {
        href: "/xizmatlar",
        label: "Xizmatlar va Vazifalar",
        icon: Wrench,
        roles: ["administrator", "resepsionist", "xizmat_xodimi"],
      },
      {
        href: "/maoshlar",
        label: "Davomat va Maoshlar",
        icon: Clock,
        roles: ["administrator", "xona_xizmatchisi", "xizmat_xodimi"],
      },
    ],
  },
  {
    title: "Tizim",
    items: [
      {
        href: "/bildirishnomalar",
        label: "Bildirishnomalar",
        icon: Bell,
        roles: [
          "administrator",
          "resepsionist",
          "xona_xizmatchisi",
          "xizmat_xodimi",
        ],
      },
      {
        href: "/tarix",
        label: "Tarix",
        icon: History,
        roles: ["administrator", "resepsionist"],
      },
      {
        href: "/hisobotlar",
        label: "Hisobotlar",
        icon: BarChart3,
        roles: ["administrator"],
      },
      {
        href: "/arxiv",
        label: "Arxiv",
        icon: Archive,
        roles: ["administrator"],
      },
      {
        href: "/sozlamalar",
        label: "Sozlamalar",
        icon: Settings,
        roles: ["administrator"],
      },
    ],
  },
];

interface SidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ mobileOpen = false, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useActiveRole();
  const { enabled: soundEnabled, toggleSound } = useSound();

  const renderSidebarBody = (isMobileDrawer: boolean) => (
    <aside
      className="flex flex-col h-full px-4 py-5 border-r shrink-0 w-[256px] max-w-[85vw] lg:w-[248px]"
      style={{
        background: "var(--bg-sidebar)",
        borderColor: "var(--border-1)",
      }}
    >
      {/* Brand Mark */}
      <div
        className="flex items-center justify-between gap-2 px-2 pb-4 border-b"
        style={{ borderColor: "var(--border-1)" }}
      >
        <Link
          href="/pms"
          onClick={() => onCloseMobile?.()}
          className="flex items-center gap-3 min-w-0"
        >
          <div
            className="w-8 h-8 rounded-[8px] border flex items-center justify-center shrink-0"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-2)",
              color: "var(--text-0)",
            }}
          >
            <span
              className="text-[16px] font-semibold leading-none"
              style={{ fontFamily: "var(--font-cormorant), Georgia, serif" }}
            >
              H
            </span>
          </div>
          <div className="min-w-0">
            <div
              className="text-[18px] font-semibold leading-none tracking-[0.08em]"
              style={{
                fontFamily: "var(--font-cormorant), Georgia, serif",
                color: "var(--text-0)",
              }}
            >
              HOTELX
            </div>
            <div
              className="text-[11px] font-normal mt-1 leading-none truncate"
              style={{ color: "var(--text-3)" }}
            >
              Boshqaruv tizimi
            </div>
          </div>
        </Link>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="w-8 h-8 rounded-[7px] border flex items-center justify-center cursor-pointer shrink-0 lg:hidden"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-1)",
              color: "var(--text-2)",
            }}
            aria-label="Menyuni yopish"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Mobile Staff Profile Card */}
      {isMobileDrawer && (
        <div
          className="mt-3 p-2.5 rounded-[8px] border flex items-center justify-between gap-2 lg:hidden"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-[10.5px] font-bold border shrink-0"
              style={{
                background: "var(--primary-subtle)",
                borderColor: "var(--primary-border)",
                color: "var(--primary)",
              }}
            >
              {user.initials}
            </div>
            <div className="min-w-0">
              <div
                className="text-[11.5px] font-semibold truncate"
                style={{ color: "var(--text-0)" }}
              >
                {user.fullName}
              </div>
              <div
                className="text-[11px] truncate"
                style={{ color: "var(--text-3)" }}
              >
                {ROLE_LABELS[user.role]}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleSound}
            className="w-7 h-7 rounded-[6px] border flex items-center justify-center shrink-0 cursor-pointer"
            style={{
              background: "var(--bg-surface)",
              borderColor: "var(--border-1)",
              color: soundEnabled ? "var(--text-1)" : "var(--text-3)",
            }}
            aria-label={soundEnabled ? "Ovozni o'chirish" : "Ovozni yoqish"}
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex flex-col flex-1 overflow-y-auto pt-2">
        {NAV_GROUPS.map((group, groupIndex) => {
          const visibleItems = group.items.filter((item) =>
            item.roles.includes(user.role)
          );
          if (visibleItems.length === 0) return null;

          return (
            <div
              key={group.title}
              className={`flex flex-col gap-0.5 ${groupIndex > 0 ? "mt-5" : "mt-2"}`}
            >
              <span
                className="text-[12px] font-normal px-2.5 mb-1.5"
                style={{ color: "var(--text-3)" }}
              >
                {group.title}
              </span>
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/pms"
                    ? pathname === "/pms" || pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => onCloseMobile?.()}
                    className="h-9 flex items-center justify-between px-2.5 rounded-[8px] text-[13px] border transition-colors duration-150"
                    style={{
                      background: isActive ? "var(--bg-control)" : "transparent",
                      borderColor: isActive
                        ? "var(--border-2)"
                        : "transparent",
                      color: isActive ? "var(--text-0)" : "var(--text-2)",
                      fontWeight: isActive ? 500 : 400,
                      boxShadow: isActive
                        ? "inset 0 1px 0 rgba(255, 255, 255, 0.05)"
                        : "none",
                    }}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={16}
                        strokeWidth={1.5}
                        className="shrink-0"
                        style={{
                          color: isActive ? "var(--text-0)" : "var(--text-3)",
                        }}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className="text-[11px] font-normal tabular-nums"
                        style={{ color: "var(--text-3)" }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Mobile Logout + Footer */}
      {isMobileDrawer && (
        <button
          type="button"
          onClick={() => {
            onCloseMobile?.();
            logout();
          }}
          className="mt-3 mb-2 w-full py-2 px-3 rounded-[7px] border text-[12px] font-medium flex items-center justify-center gap-2 cursor-pointer lg:hidden"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
            color: "var(--text-1)",
          }}
        >
          <LogOut size={14} />
          <span>Tizimdan chiqish</span>
        </button>
      )}

      <div
        className="flex items-center gap-2 text-[12px] pt-3 px-2.5 border-t mt-auto"
        style={{ color: "var(--text-3)", borderColor: "var(--border-1)" }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ background: "var(--success)" }}
        />
        <span className="truncate">HotelX v2.4 · Aloqa barqaror</span>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:flex h-full shrink-0">
        {renderSidebarBody(false)}
      </div>

      {/* Mobile & Tablet slide-over drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Asosiy navigatsiya"
          className="fixed inset-0 z-50 flex lg:hidden"
          style={{ background: "var(--bg-scrim)", backdropFilter: "blur(2px)" }}
          onClick={onCloseMobile}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {renderSidebarBody(true)}
          </div>
        </div>
      )}
    </>
  );
}
