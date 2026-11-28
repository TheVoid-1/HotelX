import type { Metadata } from "next";
import React from "react";
import { CabinetProvider } from "@/components/kabinet/CabinetContext";

export const metadata: Metadata = {
  title: "HotelX — Mijoz Kabineti",
  description: "HotelX mehmonlari uchun shaxsiy kabinet",
};

export default function KabinetLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="resort-theme min-h-screen bg-[#FAF8F5] text-[#0D1B2A]">
      <CabinetProvider>{children}</CabinetProvider>
    </div>
  );
}
