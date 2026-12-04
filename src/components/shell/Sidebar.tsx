"use client";

import { Avatar } from "@/components/ui/Avatar";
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
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon,
} from "lucide-react";
import { useActiveRole } from "./RoleContext";
import { useSound } from "./SoundProvider";
import { BrandMark, useBrand } from "./BrandContext";
import { canAccessPmsPath } from "@/lib/pmsAccess";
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
        roles: [
          "administrator",
          "resepsionist",
          "xona_xizmatchisi",
          "xizmat_xodimi",
        ],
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
  /** Desktopda faqat ikonkalar ko'rinadigan tor holat */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

export function Sidebar({
  mobileOpen = false,
  onCloseMobile,
  collapsed = false,
  onToggleCollapsed,
}: SidebarProps) {
  const { brand } = useBrand();
  const pathname = usePathname();
  const { user, logout } = useActiveRole();
  const { enabled: soundEnabled, toggleSound } = useSound();

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const mini = !isMobileDrawer && collapsed;
    return (
    <aside
      className={`pms-scroll-host flex flex-col h-full py-3.5 shrink-0 transition-[width] duration-200 ease-out ${
        mini ? "px-2.5 w-[68px]" : "px-4 w-[256px] max-w-[85vw] lg:w-[248px]"
      }`}
      style={{
        background: "var(--bg-sidebar)",
        borderRight: "1px solid var(--border-chrome)",
      }}
    >
      {/* Brand Mark */}
      <div
        className={`flex items-center gap-2 pb-3 border-b ${
          mini ? "flex-col justify-center px-0" : "justify-between px-2"
        }`}
        style={{ borderColor: "var(--border-1)" }}
      >
        <Link
          href="/pms"
          onClick={() => onCloseMobile?.()}
          className="flex items-center gap-3 min-w-0"
          title={mini ? brand.hotel_name : undefined}
        >
          <div
            className="w-8 h-8 rounded-[8px] border flex items-center justify-center shrink-0"
            style={{
              background: "var(--bg-control)",
              borderColor: "var(--border-2)",
              color: "var(--text-0)",
            }}
          >
            <BrandMark size={28} fontSize={16} className="font-semibold rounded-[6px]" />
          </div>
          {!mini && (
          <div className="min-w-0">
            <div
              className="text-[18px] font-semibold leading-none tracking-[0.08em]"
              style={{
                fontFamily: "var(--font-cormorant), Georgia, serif",
                color: "var(--text-0)",
              }}
            >
              <span className="block truncate">{brand.hotel_name.toUpperCase()}</span>
            </div>
            <div
              className="text-[11px] font-normal mt-1 leading-none truncate"
              style={{ color: "var(--text-3)" }}
            >
              {brand.tagline}
            </div>
          </div>
          )}
        </Link>

        {!isMobileDrawer && onToggleCollapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="pms-icon-btn w-7 h-7 rounded-[7px] flex items-center justify-center cursor-pointer shrink-0"
            style={{ color: "var(--text-2)" }}
            aria-label={mini ? "Menyuni ochish" : "Menyuni yig'ish"}
            aria-expanded={!mini}
            title={mini ? "Menyuni ochish (Ctrl+B)" : "Menyuni yig'ish (Ctrl+B)"}
          >
            {mini ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
        )}

        {isMobileDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="pms-icon-btn w-8 h-8 rounded-[7px] flex items-center justify-center cursor-pointer shrink-0 lg:hidden"
            aria-label="Menyuni yopish"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Mobile Staff Profile Card */}
      {isMobileDrawer && (
        <div
          className="mt-2.5 p-2.5 rounded-[8px] border flex items-center justify-between gap-2 lg:hidden"
          style={{
            background: "var(--bg-control)",
            borderColor: "var(--border-1)",
          }}
        >
          <Link
            href="/profil"
            onClick={() => onCloseMobile?.()}
            className="flex items-center gap-2 min-w-0 flex-1"
          >
            <Avatar src={user.avatarUrl} initials={user.initials} size={28} fontSize={10.5} />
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
          </Link>
          <button
            type="button"
            onClick={toggleSound}
            className="pms-icon-btn w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 cursor-pointer"
            style={{ color: soundEnabled ? "var(--text-1)" : "var(--text-3)" }}
            aria-label={soundEnabled ? "Ovozni o'chirish" : "Ovozni yoqish"}
          >
            {soundEnabled ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="pms-scroll-area pms-scroll-thin flex flex-col flex-1 pt-1">
        {NAV_GROUPS.map((group, groupIndex) => {
          const visibleItems = group.items.filter((item) =>
            canAccessPmsPath(user.role, item.href)
          );
          if (visibleItems.length === 0) return null;

          return (
            <div
              key={group.title}
              className={`flex flex-col gap-0.5 ${groupIndex > 0 ? "mt-3" : "mt-1.5"}`}
            >
              {mini ? (
                groupIndex > 0 && (
                  <span
                    className="mx-2 mb-1 border-t"
                    style={{ borderColor: "var(--border-1)" }}
                    aria-hidden="true"
                  />
                )
              ) : (
                <span
                  className="text-[11.5px] font-normal px-2.5 mb-1"
                  style={{ color: "var(--text-3)" }}
                >
                  {group.title}
                </span>
              )}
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
                    data-active={isActive ? "true" : "false"}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={mini ? item.label : undefined}
                    title={mini ? item.label : undefined}
                    className={`pms-nav-item group relative h-[34px] flex items-center ${
                      mini ? "justify-center px-0" : "justify-between px-2.5"
                    } rounded-[8px] text-[13px] border transition-all duration-150 ease-out cursor-pointer active:scale-[0.98]`}
                  >
                    {isActive && (
                      <span
                        className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-4 rounded-r-full"
                        style={{ background: "var(--accent)" }}
                      />
                    )}
                    <span className="flex items-center gap-2.5 min-w-0 transition-transform duration-150 group-hover:translate-x-[0.5px]">
                      <Icon
                        size={16}
                        strokeWidth={1.5}
                        className="pms-nav-icon shrink-0 transition-colors duration-150"
                      />
                      {!mini && <span className="truncate">{item.label}</span>}
                    </span>
                    {item.badge && mini && (
                      <span
                        className="absolute top-1.5 right-1.5 w-[6px] h-[6px] rounded-full"
                        style={{ background: "var(--primary)" }}
                        aria-hidden="true"
                      />
                    )}
                    {item.badge && !mini && (
                      <span className="pms-nav-badge">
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
          className="pms-icon-btn mt-3 mb-2 w-full py-2 px-3 rounded-[7px] border text-[12px] font-medium flex items-center justify-center gap-2 cursor-pointer lg:hidden"
          style={{ color: "var(--text-1)" }}
        >
          <LogOut size={14} />
          <span>Tizimdan chiqish</span>
        </button>
      )}

      <div
        className={`flex items-center gap-2 text-[12px] pt-3 border-t mt-auto ${
          mini ? "justify-center px-0" : "px-2.5"
        }`}
        title={mini ? "Tirik ulanish · Faol" : undefined}
        style={{ color: "var(--text-3)", borderColor: "var(--border-1)" }}
      >
        <span
          className="w-[5px] h-[5px] rounded-full shrink-0"
          style={{
            background: "var(--success)",
            animation: "pmsPulse 2.5s ease-in-out infinite",
          }}
        />
        {!mini && <span className="truncate">Tirik ulanish · Faol</span>}
      </div>
    </aside>
    );
  };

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
