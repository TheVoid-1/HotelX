import React from "react";
import { AboutView } from "@/components/public/SiteContentViews";
import { fetchSiteContent } from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function AboutPage() {
  const record = await fetchSiteContent("about");
  return <AboutView record={record} />;
}
