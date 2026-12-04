import React from "react";
import { ContactsView } from "@/components/public/SiteContentViews";
import { fetchSiteContent } from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function ContactsPage() {
  const record = await fetchSiteContent("contacts");
  return <ContactsView record={record} />;
}
