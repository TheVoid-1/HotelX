import React from "react";
import { FaqView } from "@/components/public/SiteContentViews";
import { fetchSiteContent } from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function FaqPage() {
  const record = await fetchSiteContent("faq");
  return <FaqView record={record} />;
}
