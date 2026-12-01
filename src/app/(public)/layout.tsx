import type { Metadata } from "next";
import React from "react";
import { PublicLangProvider } from "@/components/public/PublicLangContext";
import { PublicHeader } from "@/components/public/PublicHeader";
import { PublicFooter } from "@/components/public/PublicFooter";
import { fetchSiteContent } from "@/components/public/serverPublicData";
import type { SiteContactsContent } from "@/components/public/publicData";

export const metadata: Metadata = {
  title: {
    default: "HotelX Resort — Besh Yulduzli Kurort va Mehmonxona",
    template: "%s | HotelX Resort",
  },
  description:
    "HotelX Resort: Chimyon tog'lari bag'ridagi zamonaviy kurort majmuasi, shinam xonalar, xizmatlar va onlayn bron so'rovi.",
};

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const contactsRow = await fetchSiteContent("contacts");
  const contactsUz = (contactsRow?.content_uz ?? null) as Partial<SiteContactsContent> | null;
  const contactsRu = (contactsRow?.content_ru ?? null) as Partial<SiteContactsContent> | null;

  return (
    <PublicLangProvider>
      <div className="resort-theme flex min-h-screen flex-col bg-[#FAF8F5] text-[#0D1B2A]">
        <PublicHeader contactsUz={contactsUz} contactsRu={contactsRu} />
        <main className="flex-1">{children}</main>
        <PublicFooter contactsUz={contactsUz} contactsRu={contactsRu} />
      </div>
    </PublicLangProvider>
  );
}
