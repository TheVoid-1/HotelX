import React from "react";
import { HomeClient } from "@/components/public/HomeClient";
import {
  fetchPublicRooms,
  fetchPublicServices,
  fetchSiteContent,
} from "@/components/public/serverPublicData";
import type { SiteContactsContent } from "@/components/public/publicData";

export const revalidate = 30;

export default async function PublicHomePage() {
  const [rooms, services, contactsRow] = await Promise.all([
    fetchPublicRooms(),
    fetchPublicServices(),
    fetchSiteContent("contacts"),
  ]);

  const contactsUz = (contactsRow?.content_uz ?? null) as Partial<SiteContactsContent> | null;
  const contactsRu = (contactsRow?.content_ru ?? null) as Partial<SiteContactsContent> | null;

  return (
    <HomeClient
      rooms={rooms}
      services={services}
      contactsUz={contactsUz}
      contactsRu={contactsRu}
    />
  );
}
