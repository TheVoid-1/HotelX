import React from "react";
import { PrivacyView } from "@/components/public/SiteContentViews";
import { fetchSiteContent } from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function PrivacyPage() {
  const record = await fetchSiteContent("privacy");
  return <PrivacyView record={record} />;
}
