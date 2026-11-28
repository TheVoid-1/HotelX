import React from "react";
import { RulesView } from "@/components/public/SiteContentViews";
import { fetchSiteContent } from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function RulesPage() {
  const record = await fetchSiteContent("rules");
  return <RulesView record={record} />;
}
