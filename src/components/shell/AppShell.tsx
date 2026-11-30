"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

interface AppShellProps {
  title: string;
  searchPlaceholder?: string;
  onSearchChange?: (val: string) => void;
  children: React.ReactNode;
}

export function AppShell({
  title,
  searchPlaceholder,
  onSearchChange,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div
      className="flex w-full min-h-screen lg:h-screen lg:overflow-hidden"
      style={{ background: "var(--bg-base)" }}
    >
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <main className="flex flex-col flex-1 min-w-0 min-h-screen lg:min-h-0 lg:h-full lg:overflow-hidden">
        <Topbar
          title={title}
          searchPlaceholder={searchPlaceholder}
          onSearchChange={onSearchChange}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />
        <div className="pms-fade-up flex-1 lg:overflow-y-auto overscroll-contain overflow-x-hidden min-w-0 px-3 py-3 sm:px-5 sm:py-4">
          {children}
        </div>
      </main>
    </div>
  );
}
