import React from "react";
import { ServicesListClient } from "@/components/public/ServicesListClient";
import { fetchPublicServices } from "@/components/public/serverPublicData";

export const revalidate = 30;

export default async function PublicServicesPage() {
  const services = await fetchPublicServices();
  return <ServicesListClient services={services} />;
}
